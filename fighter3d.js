// 3D fighters for the match card ("duel") and the fighter sheet ("solo").
// Loaded on demand, and only when a fighter on screen has a model in fighters/fighters.js.
// The app works without this file: if anything here fails, the photos stay.
// The arena screen (arena.js) uses the duel stage too: it passes opt.arena, and builds its room, lights and camera
// work around the two fighters. Everything marked "big" below is for that screen only.
// A fighter shows what the night has done to them: fire for a run of wins, bruises for the losses (fx.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { newFx, wearFx, undress, fxFail } from './fx.js';

const H = 1.7;                      // every fighter is scaled to this height
const DISC = .36, DISC_Y = 1.3;      // the round photo shown for a fighter without a model
const HOLD = 3.2;                   // seconds a win / lose reaction stays on screen
const TURN = .8;                    // how far a fighter in a corner is turned towards the other one
// A strike is aimed: the winner steps and turns so that the fist or foot is seen on the loser as it lands.
const FACE = .32, AWAY = .3;        // the most a striker turns further towards the loser, and away (a long kick in a narrow picture)
const FWD = .5, BACK = .15;         // the most a striker steps towards the loser, and back, in metres
const GAP = .15;                    // the strike lands this far short of the middle of the loser
const LEAD = .1;                    // the knockdown starts this long before the strike is at its furthest
// Phones: how a fighter on a run of wins burns. There is no bloom here as in the arena, so the glowing edge is wider
// and the flames are a haze with sparks in it, laid over the picture (the page's blue or red shows through it).
const GLOW = 1.15, RIM = 2.4, FLAMES = { n: 170, big: 2.6, least: .45, solid: .92 };
const loader = new GLTFLoader(), files = new Map();
const load = url => {
  let p = files.get(url);
  if (!p) { p = loader.loadAsync(url); files.set(url, p); p.catch(() => files.delete(url)); }
  return p;
};
// How clips inside a model are recognised when fighters.js does not name them.
const CLIP = {
  idle: /idle|stand|breath|stance/i,
  win: /win|victory|cheer|celebrat|dance|thumb|flex/i,
  lose: /lose|defeat|death|dying|die|knock|fall|sad/i,
  strike: /strike|attack|punch|kick/i
};
const isFile = v => typeof v === 'string' && /\.glb($|\?)/i.test(v);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const easeBack = u => 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2);

function emojiTex(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const ONCE = /^(spar|hurt|block|dodge|step)/;   // clips of the arena's sparring: played once, like a strike
const ROOT = /^(step|dodge)/;                   // those of them that carry the fighter across the floor
const travels = new WeakMap();                  // what unroot() took out of such a clip
let shadowT = null;
function shadowTex() {
  if (shadowT) return shadowT;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return shadowT = new THREE.CanvasTexture(c);
}
// A round photo (or a coloured disc with the initial) for fighters that have no model yet.
function discTex(spec, done) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const base = () => { x.clearRect(0, 0, 256, 256); x.fillStyle = spec.color || '#666'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); };
  const ring = () => { x.lineWidth = 10; x.strokeStyle = '#fff'; x.beginPath(); x.arc(128, 128, 119, 0, 7); x.stroke(); };
  base(); x.fillStyle = '#fff'; x.font = '400 130px Anton,Karantina,Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(spec.initial || '?', 128, 138); ring();
  if (spec.photo) {
    const im = new Image();
    im.onload = () => {
      base(); x.save(); x.beginPath(); x.arc(128, 128, 119, 0, 7); x.clip();
      const s = Math.max(238 / im.width, 238 / im.height);
      x.drawImage(im, 128 - im.width * s / 2, 128 - im.height * s / 2, im.width * s, im.height * s);
      x.restore(); ring(); t.needsUpdate = true; done();
    };
    im.src = spec.photo;
  }
  return t;
}
// Things worn around the hips. Each is made to measure: its opening is one unit across and one deep, and it is
// stretched to the outline of the fighter who wears it (see girth). A model in fighters/gear, cut to that
// pattern by tools/blender/worn_prop.py, replaces the stand-in drawn here once it has loaded.
//   up    metres above the hip joint       band   half the height of the strip of body it goes around
//   pad   room left between body and prop
const WORN = {
  belt: { glb: 'fighters/gear/belt.glb', up: .05, band: .05, pad: .006 },
  skirt: { glb: 'fighters/gear/skirt.glb', up: .03, band: .03, pad: 0 }
};
// The all-time trophy stands on the floor next to whoever holds it. The model (fighters/gear/trophy.glb) is one unit
// tall with its foot at the origin; a plain gold cup stands in until it has loaded.
const CUP = { glb: 'fighters/gear/trophy.glb', h: .8 };
function cupMesh() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2b90f, metalness: 1, roughness: .3 });
  const side = [[0, .2], [.13, .2], [.15, .26], [.05, .32], [.045, .44], [.12, .5], [.2, .66], [.23, .86], [.22, 1], [.19, 1], [.2, .86], [.17, .68], [.1, .54], [0, .5]].map(q => new THREE.Vector2(q[0], q[1]));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(side, 28), gold));
  const base = new THREE.Mesh(new THREE.BoxGeometry(.4, .2, .4), new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: .2, roughness: .35 }));
  base.position.y = .1; g.add(base);
  return g;
}
function beltMesh() {
  const g = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x17171b, metalness: .1, roughness: .55 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2b90f, metalness: 1, roughness: .28 });
  const side = [[1, -.27], [1.07, -.27], [1.07, .27], [1, .27], [1, -.27]].map(p => new THREE.Vector2(p[0], p[1]));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(side, 48), leather));
  for (const y of [-.27, .27]) { const t = new THREE.Mesh(new THREE.TorusGeometry(1.07, .022, 6, 48), gold); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
  // the plates stand a little proud of the strap, each facing straight out from the body
  const plate = (deg, r) => {
    const pivot = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .1, 32), gold);
    m.rotation.x = Math.PI / 2; m.position.z = 1.09; pivot.add(m); pivot.rotation.y = deg * Math.PI / 180; g.add(pivot); return pivot;
  };
  plate(0, .5).scale.x = 1.15; plate(52, .27); plate(-52, .27);
  const gem = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd42a1f, metalness: .2, roughness: .25 }));
  gem.position.z = 1.15; gem.scale.z = .6; g.add(gem);
  return g;
}

export function createStage(canvas, opt = {}) {
  const solo = opt.mode === 'solo', big = opt.arena || null, turn = big ? big.turn : TURN;
  const R = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: big ? 'high-performance' : 'low-power' });
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 60);
  const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x2c2f36, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(1.5, 4, 5); scene.add(sun);

  // Fire and bruises (fx.js) extend the fighters' material. A phone whose graphics chip refuses that shows them plain.
  const fxScale = { value: 1000 }; let fxBad = false;
  R.debug.onShaderError = (gl, prog, vs, fs) => { fxBad = true; try { console.error('fighter3d: a shader was refused. ' + (gl.getProgramInfoLog(prog) || '') + ' ' + (gl.getShaderInfoLog(vs) || '') + ' ' + (gl.getShaderInfoLog(fs) || '')); } catch (e) {} };

  const slots = {}, v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  let raf = 0, lastMs = 0, clock = 0, paused = false, dead = false, gone = false, need = 0, yaw = 0, auto = true, drag = null, W = 2.4;
  let camY = 1, camZ = 5, shake = 0;
  // The stage's own clock, in seconds: reactions are timed by it, so a strike and the knockdown it causes cannot drift
  // apart on a slow phone, and the arena can slow both down together (speed).
  let T = 0, speed = 1, seen = 0;
  const lit = o => { if (big) o.traverse(m => { if (m.isMesh) m.castShadow = true; }); return o; };
  const home = s => s.name === 'l' ? -W * .25 : s.name === 'r' ? W * .25 : 0;   // where a fighter stands
  // How far to step (towards the loser) and how far to turn, for a strike that lands reach metres in front of the
  // fighter and side metres to their left: seen from the camera, it is then on the loser. dir: 1 from the left corner.
  function aim(s, dir, mv, far, deep = 0, most = big ? big.fwd : 0, least = big ? big.back : 0) {
    const sp = mv || s.spec, r = sp.reach > 0 ? sp.reach : .9, sd = sp.side || 0, x0 = home(s), goal = -x0 - dir * GAP;
    if (big) {
      // big: the fighters stand further apart and the camera moves, so the strike is put on the other fighter in the room
      // itself. far, deep: how far away the other one stands right now, across the picture and towards the camera
      // (they move about while they spar). The striker is carried the way they face, like a step, until the strike
      // reaches (most, least: the furthest, forwards and back), and turns the rest of the way. short: what is missing.
      const lean = Math.atan2(r, sd), R = big.gap + Math.hypot(r, sd), fx = Math.sin(turn), fz = Math.cos(turn);
      const along = far * fx + deep * fz, disc = along * along - far * far - deep * deep + R * R;
      const c = Math.max(-least, Math.min(most, disc >= 0 ? along - Math.sqrt(disc) : along)), dx = far - c * fx, dz = deep - c * fz;
      return { step: c * fx, turn: (dir > 0 ? lean : Math.PI - lean) - turn - Math.atan2(dz, dx), short: Math.max(0, Math.hypot(dx, dz) - R) };
    }
    let best = null;
    for (let th = TURN + FACE; th >= TURN - AWAY - 1e-6; th -= .03) {
      const f = dir * th, z = r * Math.cos(f) - sd * Math.sin(f);
      const need = dir * (goal * (camZ - z) / camZ - x0 - sd * Math.cos(f) - r * Math.sin(f));
      const step = Math.max(-BACK, Math.min(FWD, need)), off = Math.abs(need - step);
      if (!best || off < best.off - 1e-4) best = { step, turn: th - TURN, off };
      if (off < 1e-4) break;
    }
    return best;
  }
  const kick = (n = 4) => { need = Math.max(need, n); if (!raf && !paused && !dead && !gone) raf = requestAnimationFrame(frame); };
  // How far along its strike a fighter is: how much of its step they have been carried, and how far they have turned,
  // each 0 to 1. On a phone the striker is back in place when the strike is over; in the arena they stay where it
  // carried them (stay), and walk on from there.
  function swing(k, now) {
    const u = (now - k.t) / k.len; if (u < 0) return [0, 0];
    const e = u >= 1 ? 0 : Math.max(0, u < k.at ? u / k.at : (1 - u) / (1 - k.at)), m = e * e * (3 - 2 * e);
    return [k.stay && u >= k.at ? 1 : m, m];
  }
  // big: where a fighter stands while sparring. shove: metres from their spot, across the picture; off: the same with
  // what a strike is carrying them by. A fighter does not face the other one squarely but is turned a little to the
  // camera, and moves the way they face: so one who has come forward also stands nearer the camera (depth).
  const off = s => (s.shove || 0) + (s.strike ? swing(s.strike, T)[0] * s.strike.step : 0);
  const base = s => home(s) + off(s);
  const depth = s => (s.name === 'l' ? 1 : -1) * off(s) / Math.tan(turn);
  // a strike is broken off, or over: the fighter goes on from where they are, and turns back from how they stood (faced)
  const settle = s => { const k = s && s.strike; if (!k) return; const [c, m] = swing(k, T); s.shove = (s.shove || 0) + k.step * c; s.faced = (s.faced || 0) + k.turn * m; s.strike = null; };
  // big: a move that carries the fighter across the floor (a step, a dodge back). What it travels, forwards, is taken
  // out of the move and kept: the arena then moves the fighter by exactly that much as the move plays, so a foot that
  // is planted stays where it is. Done once for a clip, however often its fighter walks in.
  function unroot(s, clip) {
    if (travels.has(clip) || !s.hips || !s.hips.parent) return;
    const tr = clip.tracks.find(x => x.name === s.hips.name + '.position'), n = tr ? tr.times.length : 0;
    if (n < 2 || tr.values.length !== n * 3) return;
    s.g.updateMatrixWorld(true);
    const M = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().copy(s.pose.matrixWorld).invert().multiply(s.hips.parent.matrixWorld)), Mi = M.clone().invert();
    const v = tr.values, f = new Float32Array(n), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      p.set(v[i * 3] - v[0], v[i * 3 + 1] - v[1], v[i * 3 + 2] - v[2]).applyMatrix3(M); f[i] = p.z;   // metres towards where the fighter faces
      p.set(0, 0, f[i]).applyMatrix3(Mi); v[i * 3] -= p.x; v[i * 3 + 1] -= p.y; v[i * 3 + 2] -= p.z;
    }
    // where the travelling starts and ends within the move
    const end = f[n - 1], near = Math.abs(end) * .04; let a = 0, b = n - 1;
    while (a < n - 2 && Math.abs(f[a + 1]) <= near) a++;
    while (b > a + 1 && Math.abs(f[b - 1] - end) <= near) b--;
    travels.set(clip, { t: tr.times, f, end, from: tr.times[a], to: tr.times[b], len: clip.duration });
  }
  // how far along a travelling move is, in metres forwards, at time t of it
  function travelled(c, t) {
    const a = c.t, f = c.f, n = a.length - 1; if (t <= a[0]) return f[0]; if (t >= a[n]) return f[n];
    let i = 1; while (a[i] < t) i++;
    return f[i - 1] + (f[i] - f[i - 1]) * (t - a[i - 1]) / (a[i] - a[i - 1]);
  }
  // big: a punch or a kick thrown while sparring. key: strike, or one of the model's spar clips. Nothing comes of it
  // here: the arena decides whether it lands. Returns when it lands and how long it takes, or null.
  function lunge(name, key) {
    const a = slots[name], b = slots[name === 'l' ? 'r' : 'l'], st = a && a.model && !a.react ? a.acts[key] : null;
    if (!st || !b || !b.spec) return null;
    const mv = key === 'strike' ? a.spec : (a.spec.spar || {})[key] || {}, len = st.getClip().duration, dir = name === 'l' ? 1 : -1;
    settle(a);
    const hit = Math.min(len * .9, mv.hit > 0 ? mv.hit : len * .45), to = aim(a, dir, mv, Math.abs(base(b) - base(a)), depth(b) - depth(a), big.reach, big.ease);
    a.strike = { t: T, len, at: hit / len, step: dir * to.step, turn: dir * to.turn, stay: true };
    play(a, key, .1, true);
    return { hit, len, short: to.short };
  }
  // big: what a travelling move of this fighter carries them (see unroot), or null. at(t): metres forwards at time t.
  const travel = (name, key) => { const s = slots[name], a = s && s.acts[key], c = a ? travels.get(a.getClip()) : null; return c ? { end: c.end, from: c.from, to: c.to, len: c.len, at: t => travelled(c, t) } : null; };
  if (big) big.init({ R, scene, cam, slots, hemi, sun, kick, lunge, base, travel, settle: name => settle(slots[name]), setSpeed: v => { speed = v; }, now: () => T, play: (name, key, fade, again) => !!slots[name] && play(slots[name], key, fade, again) });

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); cam.aspect = w / h;
    if (big) { cam.updateProjectionMatrix(); W = big.apart * 4; }   // a fighter stands big.apart from the middle
    else {
      const view = solo ? 2.25 : 2.35, mid = solo ? .93 : 1.0, d = view / 2 / Math.tan(cam.fov * Math.PI / 360);
      camY = mid; camZ = d;
      cam.position.set(0, mid, d); cam.lookAt(0, mid, 0); cam.updateProjectionMatrix();
      W = view * cam.aspect;
    }
    fxScale.value = h * R.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360));   // a flame's size in the picture
    for (const k in slots) slots[k].g.position.x = home(slots[k]);
    if (big && big.layout) big.layout(w, h);
    kick();
  }
  const ro = new ResizeObserver(layout); ro.observe(canvas);

  function slot(name) {
    let s = slots[name]; if (s) return s;
    const g = new THREE.Group(), pose = new THREE.Group(); g.add(pose); scene.add(g);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.6, 32), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .004; shadow.visible = false; g.add(shadow);
    s = slots[name] = { name, g, pose, shadow, spec: null, key: '', ticket: 0, body: null, model: null, disc: null, mixer: null, acts: {}, cur: null, hips: null, head: null, girth: null, belt: null, worn: null, gear: null, gearCh: '', fire: null, fx: null, cup: null, react: '', t0: 0, until: 0, wait: 0, strike: null, next: undefined, born: 0 };
    layout(); return s;
  }

  function dropBody(s) {
    if (s.model) undress(s.model);
    if (s.mixer) s.mixer.stopAllAction();
    if (s.body) s.pose.remove(s.body);
    if (s.disc) { s.disc.material.map.dispose(); s.disc.material.dispose(); s.disc.geometry.dispose(); }
    s.body = s.model = s.disc = s.mixer = s.cur = s.hips = s.hips0 = s.head = s.girth = s.mix = null; s.acts = {};
  }
  function standee(s, spec) {
    dropBody(s);
    const m = new THREE.Mesh(new THREE.CircleGeometry(DISC, 48), new THREE.MeshBasicMaterial({ map: discTex(spec, () => kick()), transparent: true }));
    m.position.y = DISC_Y; s.body = s.disc = m; s.pose.add(m);
    s.g.rotation.y = 0; s.born = clock;
  }
  function mount(s, spec, gltf) {
    dropBody(s);
    const model = cloneRig(gltf.scene), fit = new THREE.Group(), front = new THREE.Group();
    fit.add(model); front.add(fit); model.updateMatrixWorld(true);
    let box; try { box = new THREE.Box3().setFromObject(model, true); } catch (e) { box = new THREE.Box3().setFromObject(model); }
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), k = H / (size.y || 1);
    fit.scale.setScalar(k); fit.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    front.rotation.y = (spec.turn || 0) * Math.PI / 180;
    model.traverse(o => {
      if (o.isMesh) { o.frustumCulled = false; if (big) o.castShadow = o.receiveShadow = true; }
      if (o.isBone) {
        if (!s.hips && /hips|pelvis/i.test(o.name)) s.hips = o;
        if (!s.head && /head/i.test(o.name) && !/end|top|nub|front/i.test(o.name)) s.head = o;
      }
    });
    s.body = front; s.model = model; s.pose.add(front);
    s.g.rotation.y = solo ? yaw : s.name === 'l' ? turn : -turn;
    // how the hips sit at rest, so the belt can turn and tip with them later
    s.hips0 = null;
    if (s.hips) { s.g.updateMatrixWorld(true); s.g.getWorldQuaternion(q2).invert(); s.hips0 = s.hips.getWorldQuaternion(new THREE.Quaternion()).premultiply(q2).invert(); }
    s.girth = s.hips ? girth(s) : null;
    s.mixer = new THREE.AnimationMixer(model);
    const clips = gltf.animations || [], want = spec.clips || {}, my = s.ticket;
    for (const key of ['idle', 'win', 'lose', 'strike']) {
      const w = want[key];
      if (isFile(w)) { load(w).then(x => { if (s.ticket === my && !dead && x.animations[0]) { act(s, key, x.animations[0]); if (key === 'idle' && !s.react) play(s, 'idle'); kick(); } }).catch(() => {}); continue; }
      const clip = (w && clips.find(a => a.name === w)) || clips.find(a => CLIP[key].test(a.name)) || (key === 'idle' && clips.length === 1 && !isFile(want.idle) ? clips[0] : null);
      if (clip) act(s, key, clip);
    }
    // big: the punches and kicks traded while a match is on, and what the one struck answers with
    if (big) for (const c of clips) if (ONCE.test(c.name)) { if (ROOT.test(c.name)) unroot(s, c); act(s, c.name, c); }
    play(s, 'idle', 0);
    s.born = clock; decorate(s); kick(30);
  }
  // The body's outline around the hips, taken once while it stands at rest: what a belt or a skirt has to go
  // around. Arms and hands hanging beside the hips are left out.
  function girth(s) {
    s.g.updateMatrixWorld(true);
    const hp = s.hips.getWorldPosition(new THREE.Vector3()), p = new THREE.Vector3(), out = {};
    s.g.worldToLocal(hp);
    for (const k in WORN) out[k] = { x0: 9, x1: -9, z0: 9, z1: -9, n: 0 };
    s.model.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const at = o.geometry.attributes, pos = at.position, si = at.skinIndex, sw = at.skinWeight; if (!pos || !si || !sw) return;
      const arm = o.skeleton.bones.map(b => /arm|hand|shoulder/i.test(b.name));
      for (let i = 0; i < pos.count; i++) {
        o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld); s.g.worldToLocal(p);
        const dy = p.y - hp.y; if (dy < -.2 || dy > .3 || Math.abs(p.x - hp.x) > .36) continue;
        let w = 0; for (let j = 0; j < 4; j++) if (arm[si.getComponent(i, j)]) w += sw.getComponent(i, j);
        if (w > .3) continue;
        for (const k in WORN) {
          const d = WORN[k], m = out[k]; if (Math.abs(dy - d.up) > d.band) continue;
          m.n++; if (p.x < m.x0) m.x0 = p.x; if (p.x > m.x1) m.x1 = p.x; if (p.z < m.z0) m.z0 = p.z; if (p.z > m.z1) m.z1 = p.z;
        }
      }
    });
    for (const k in out) { const m = out[k]; out[k] = m.n > 8 ? { a: (m.x1 - m.x0) / 2, b: (m.z1 - m.z0) / 2, cx: (m.x0 + m.x1) / 2 - hp.x, cz: (m.z0 + m.z1) / 2 - hp.z } : null; }
    return out;
  }
  // Something worn around the hips: the stand-in at once (if there is one), the model once it has loaded.
  function wear(s, key, standin) {
    const d = WORN[key], m = (s.girth && s.girth[key]) || { a: .17, b: .13, cx: 0, cz: 0 }, o = new THREE.Group();
    o.userData = { key, rig: true, real: false, off: new THREE.Vector3(m.cx, d.up, m.cz) };
    o.scale.set(m.a + d.pad, (m.a + m.b) / 2 + d.pad, m.b + d.pad);
    o.position.set(0, H * .56, 0);
    if (standin) o.add(standin);
    s.g.add(o);
    if (d.glb) load(d.glb).then(g => { if (dead || !o.parent) return; o.clear(); o.add(lit(g.scene.clone(true))); o.userData.real = true; decorate(s); }).catch(() => {});
    return o;
  }
  function act(s, key, clip) {
    const a = s.mixer.clipAction(clip); s.acts[key] = a;
    if (key === 'lose' || key === 'strike' || ONCE.test(key)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    // a win move is not cut off half way through a repeat: it plays as many whole times as fit, then holds its last pose
    else if (key === 'win') { a.setLoop(THREE.LoopRepeat, Math.max(1, Math.floor(HOLD / clip.duration))); a.clampWhenFinished = true; }
    return a;
  }
  function play(s, key, fade = .25, again) {
    const a = s.acts[key]; if (!a) return false;
    if (s.cur === a) { if (again) { a.stopFading(); a.reset().play(); } return true; }   // again: from its start, when it is already the one playing
    if (big) {
      // the arena blends the moves itself (see blend): every move that is playing goes out, this one comes in
      const m = s.mix || (s.mix = new Map()), f = Math.max(fade, .001);
      let e = m.get(a), any = false;
      for (const [o, x] of m) if (o !== a) { x.to = 0; x.rate = Math.max(x.w, .01) / f; any = any || x.w > 0; }
      if (!(e && e.w > 0 && key === 'idle')) a.reset();   // the stance, coming back while it is still going out, carries on from where it is
      if (!e) m.set(a, e = { w: any ? 0 : 1, to: 1, rate: 0 });
      e.to = 1; e.rate = Math.max(1 - e.w, .01) / f;
      a.play(); s.cur = a; return true;
    }
    const p = s.cur;
    a.reset().fadeIn(fade).play(); if (p) p.fadeOut(fade); s.cur = a; return true;
  }
  // The arena's moves follow one another fast, and one is often cut short while it is still coming in (a step straight
  // after a strike; a stop and a step in the same picture). Three's own fades each start from full weight and know
  // nothing of one another, so the body jumped. Here each move has a weight that only ever changes smoothly, and the
  // weights are shared out so that they add up to one (less than one would let the rest pose show through).
  function blend(s, d) {
    const m = s.mix; if (!m) return;
    let sum = 0;
    for (const e of m.values()) { e.w = e.to > e.w ? Math.min(e.to, e.w + e.rate * d) : Math.max(e.to, e.w - e.rate * d); sum += e.w; }
    for (const [a, e] of m) { if (e.w <= 0 && !e.to) { a.stop(); m.delete(a); } else a.setEffectiveWeight(sum > 0 ? e.w / sum : 1); }
  }

  // Belt, shame gear and the streak ring follow what the scoreboard says.
  function decorate(s) {
    const sp = s.spec || {};
    s.shadow.visible = !!s.model && !big;   // big: the lights cast real shadows
    if (sp.belt && !s.belt) {
      if (s.model) s.belt = wear(s, 'belt', beltMesh());
      else { s.belt = new THREE.Mesh(new THREE.TorusGeometry(DISC + .05, .035, 10, 56), new THREE.MeshStandardMaterial({ color: 0xf2b90f, metalness: 1, roughness: .3 })); s.belt.userData.rig = false; s.belt.position.set(0, DISC_Y, 0); s.pose.add(s.belt); }
    }
    if (s.belt && (!sp.belt || s.belt.userData.rig !== !!s.model)) { s.belt.parent.remove(s.belt); s.belt = null; if (sp.belt) return decorate(s); }
    // shame gear with a model of its own is worn; the rest floats over the head as a picture
    const wk = s.model && sp.gearKey && WORN[sp.gearKey] && WORN[sp.gearKey].glb ? sp.gearKey : '';
    if (s.worn && s.worn.userData.key !== wk) { s.g.remove(s.worn); s.worn = null; }
    if (wk && !s.worn) s.worn = wear(s, wk, null);
    const pic = s.worn && s.worn.userData.real ? '' : sp.gear || '';
    if (s.gear && s.gearCh !== pic) { s.g.remove(s.gear); s.gear.material.map.dispose(); s.gear.material.dispose(); s.gear = null; }
    if (pic && !s.gear) {
      s.gear = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(pic), transparent: true, depthTest: false }));
      s.gear.scale.setScalar(.44); s.gear.renderOrder = 5; s.gearCh = pic; s.g.add(s.gear);
    }
    if (sp.fire && !s.fire) {
      s.fire = new THREE.Mesh(new THREE.RingGeometry(.52, .66, 48), new THREE.MeshBasicMaterial({ color: 0xffb300, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      s.fire.rotation.x = -Math.PI / 2; s.fire.position.y = .01; s.g.add(s.fire);
    }
    if (!sp.fire && s.fire) { s.g.remove(s.fire); s.fire.geometry.dispose(); s.fire.material.dispose(); s.fire = null; }
    if (sp.cup && !s.cup) {
      const o = s.cup = new THREE.Group(); o.add(cupMesh()); scene.add(o);
      load(CUP.glb).then(g => { if (dead || s.cup !== o) return; o.clear(); o.add(lit(g.scene.clone(true))); kick(); }).catch(() => {});
    }
    if (!sp.cup && s.cup) { scene.remove(s.cup); s.cup = null; }
    kick();
  }

  function build(s, spec) {
    const my = ++s.ticket; s.spec = spec;
    if (big) big.event('enter', { name: s.name, id: spec ? spec.id : null });
    if (!spec) { dropBody(s); decorate(s); return; }
    if (big && spec.glb) dropBody(s); else standee(s, spec);   // big: no round photo while the model loads, the corner stays empty for that moment
    decorate(s);
    if (!spec.glb) return;
    load(spec.glb).then(g => { if (s.ticket === my && !dead) mount(s, spec, g); }).catch(() => { if (big && s.ticket === my && !dead) standee(s, spec); });
  }
  function apply(s, spec) {
    const key = spec ? spec.id + '|' + (spec.glb || '') + '|' + (spec.photo || '').length : '';
    if (key !== s.key) { s.key = key; s.shove = 0; s.faced = 0; build(s, spec); }
    else if (spec) { s.spec = spec; decorate(s); }
  }

  function pose(s, now) {
    const t = clock - s.born, p = s.pose; let y = 0, rx = 0, rz = 0, sc = 1;
    const clip = k => !!(s.model && s.acts[k]);
    const live = s.react && now >= s.t0;   // a loser waits for the strike to land, a winner celebrates once the strike is over
    if (live && s.react === 'win' && !clip('win')) { const u = now - s.t0; y = Math.abs(Math.sin(u * 7)) * (s.model ? .2 : .16); rz = Math.sin(u * 14) * .07; }
    else if (live && s.react === 'lose' && !clip('lose')) {
      const u = Math.min(1, (now - s.t0) / .65), e = u * u * (3 - 2 * u);
      if (s.model) { rx = -e * 1.5; y = e * .06; } else { rz = (s.name === 'r' ? -1 : 1) * e * .7; y = -e * .32; sc = 1 - e * .12; }
    }
    else if (!live && !clip('idle')) { y = Math.sin(t * 2.2) * .012; sc = 1 + Math.sin(t * 2.2) * .01; rz = Math.sin(t * 1.1) * .012; }
    sc *= .82 + .18 * easeBack(Math.min(1, t / .32));
    p.position.y = y; p.rotation.x = rx; p.rotation.z = rz; p.scale.setScalar(sc);
    if (!solo) {
      // a striker steps towards the other corner and turns to face it, and is back in place when the strike is over
      // (big: stays where it carried them)
      let step = 0, face = big ? s.faced || 0 : 0;
      const k = s.strike;
      if (k) {
        if (now >= k.t + k.len || !s.model) { if (k.stay && s.model) settle(s); else s.strike = null; }
        else { const [c, m] = swing(k, now); step = k.step * c; face += k.turn * m; }
      }
      const x = (s.shove || 0) + step;
      s.g.position.x = home(s) + x;
      if (big) s.g.position.z = (s.name === 'l' ? 1 : -1) * x / Math.tan(turn);
      if (s.model) s.g.rotation.y = (s.name === 'l' ? turn : -turn) + face;
    }
    if (s.model && (s.belt || s.worn || s.gear)) {
      s.g.updateMatrixWorld(true);
      if ((s.belt || s.worn) && s.hips && s.hips0) {
        // how far the hips have turned and tipped from standing at rest, and where they are
        s.g.getWorldQuaternion(q2).invert(); q1.copy(s.hips.getWorldQuaternion(q1).premultiply(q2)).multiply(s.hips0);
        s.hips.getWorldPosition(v3); s.g.worldToLocal(v3);
        for (const o of [s.belt, s.worn]) if (o && o.userData.off) { o.quaternion.copy(q1); o.position.copy(o.userData.off).applyQuaternion(q1).add(v3); }
      }
      if (s.gear) {
        if (s.head) { s.head.getWorldPosition(v3); s.g.worldToLocal(v3); s.gear.position.set(v3.x, v3.y + .36, v3.z); }
        else s.gear.position.set(0, H + .24, 0);
      }
    } else if (s.gear) s.gear.position.set(DISC * .75, DISC_Y + DISC * .8 + y, .05);
    if (s.fire) s.fire.material.opacity = .55 + .35 * Math.sin(clock * 5);
    if (s.cup) {
      // on the floor, on the side of the fighter that faces the middle of the picture; under the round photo when there is no model
      const side = s.name === 'l' ? 1 : s.name === 'r' ? -1 : 0, o = s.cup;
      if (solo) { o.position.set(Math.min(.7, W / 2 - .26), 0, .15); o.rotation.y = -.3; o.scale.setScalar(CUP.h); }
      else if (big) { o.position.set(-side * 2.2, 0, -1.7); o.rotation.y = side * .45; o.scale.setScalar(CUP.h); }   // at the back of the ring on its holder's side, clear of the fight
      else if (s.model) { o.position.set(home(s) + side * .47, 0, .34); o.rotation.y = -side * .22; o.scale.setScalar(CUP.h); }
      else { o.position.set(home(s), 0, .1); o.rotation.y = 0; o.scale.setScalar(CUP.h * .86); }
    }
  }

  function frame(ms) {
    raf = 0; if (dead || paused || gone) return;
    raf = requestAnimationFrame(frame);
    if (ms - lastMs < (big ? 4 : 30)) return;        // 30 frames a second is plenty on a phone and easier on the battery
    // big: the arena is opened to be watched, so it moves even where less motion is asked for
    const real = Math.min(.1, (ms - lastMs) / 1000) * speed, calm = still.matches && !big; lastMs = ms;
    if (seen && ms - seen > 2000) T += (ms - seen) / 1000;   // the stage was away (another tab, a sleeping phone): what was going on is over
    seen = ms;
    if (calm && need <= 0) { cancelAnimationFrame(raf); raf = 0; return; }
    const dt = calm ? 0 : real;                      // a phone that asks for less motion: nothing moves, but reactions still end
    need--; clock += dt; T += real;
    const now = T;
    if (fxBad) { fxBad = false; fxFail(); for (const k in slots) if (slots[k].model) undress(slots[k].model); }
    if (big) big.act(T, real);
    for (const k in slots) {
      const s = slots[k];
      if (s.wait && now >= s.wait) { s.wait = 0; play(s, s.react, .1); }   // the strike lands (the loser), or is over (the winner)
      if (s.react && now > s.until) {
        s.react = '';
        if (s.next !== undefined) { const n = s.next; s.next = undefined; apply(s, n); }
        else if (!play(s, 'idle')) kick();
      }
      if (big && s.mixer) blend(s, dt * s.mixer.timeScale);
      if (s.mixer) s.mixer.update(dt);
      if (big && s.faced) s.faced = Math.abs(s.faced) < .002 ? 0 : s.faced * Math.exp(-real * 9);   // turning back from a strike that was broken off
      if (big && s.model) big.bend(s);   // the arena moves a fighter who is stepping, and leans a body that is hit or ducks away, on top of its move
      pose(s, now);
    }
    if (solo && slots.c) { if (auto && !calm) yaw += dt * .45; if (slots.c.model) slots.c.g.rotation.y = yaw; }
    // what the night has done to each fighter (the arena does this itself, and adds its firelight). Where less motion
    // is asked for the glow and the marks are there at once, and there are no flames.
    if (!big) for (const k in slots) {
      const s = slots[k];
      if (!s.fx) { s.fx = newFx(fxScale, FLAMES.n, FLAMES); scene.add(s.fx.flames); }
      wearFx(s.fx, s, dt, clock, { gain: GLOW, rim: RIM, snap: calm, calm });
    }
    if (shake) {
      // the picture jolts as a strike lands
      const q = now - shake, a = .03 * (1 - q / .3);
      if (big) { if (q >= 0) { shake = 0; big.event('hit', {}); } }
      else if (q > .3) { shake = 0; cam.position.set(0, camY, camZ); }
      else if (q >= 0) cam.position.set(a * Math.sin(q * 80), camY + a * Math.cos(q * 67), camZ);
    }
    if (big) { big.frame(T, real); big.render(); }
    else R.render(scene, cam);
  }

  if (solo) {
    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, r: yaw }; auto = false; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} });
    canvas.addEventListener('pointermove', e => { if (drag) { yaw = drag.r + (e.clientX - drag.x) * .012; kick(); } });
    for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => { drag = null; });
  }
  // The browser can take the picture away while the phone sleeps. It does not come back by itself:
  // the app is told, and builds a new stage on a new canvas.
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); if (dead || gone) return;
    gone = true; cancelAnimationFrame(raf); raf = 0;
    if (opt.onLost) setTimeout(opt.onLost, 0);
  });
  layout(); kick(10);

  function react(name, kind) {
    const s = slots[name]; if (!s || !s.spec) return;
    s.react = kind; s.t0 = T; s.until = s.t0 + HOLD; s.wait = 0; s.strike = null; s.next = undefined;
    play(s, kind, .15); kick(120);
  }

  return {
    // spec: {id, glb, clips, turn, hit, reach, side, photo, color, initial, belt, cup, gear, gearKey, fire, heat, hurt} or null for an empty corner
    // (heat: wins in a row, hurt: losses tonight; fx.js shows them on the fighter)
    // (hit: seconds into the fighter's strike at which it lands; reach, side: where, in metres in front of the fighter and to their left)
    // (gear is the picture of the shame gear, gearKey its name: gear named in WORN is worn, the rest is shown as the picture)
    set(name, spec) {
      const s = slot(name);
      const same = spec && s.key.startsWith(spec.id + '|' + (spec.glb || '') + '|');
      if (s.react && !same) { s.next = spec; return; }   // let the loser finish falling before the next one walks in
      apply(s, spec);
    },
    react,
    // A result: the winner strikes, the loser goes down as the strike lands, and then the winner celebrates.
    // Both react at once, as react() has them do, when the winner's model has no strike or the phone asks for less motion.
    ko(w, l) {
      const a = slots[w], b = slots[l], st = a && a.spec && a.model && (big || !still.matches) ? a.acts.strike : null;
      if (!st) { react(w, 'win'); react(l, 'lose'); if (big) big.event('ko', { w, l, hit: 0, len: 0, until: HOLD, there: !!(b && b.spec) }); return; }
      const now = T, len = st.getClip().duration, sp = a.spec, dir = w === 'l' ? 1 : -1, hold = big ? big.hold : HOLD;
      if (big) { settle(a); settle(b); }   // mid-strike while sparring: stay there
      const hit = Math.min(len * .9, sp.hit > 0 ? sp.hit : len * .45), there = !!(b && b.spec), to = there ? (big ? aim(a, dir, sp, Math.abs(base(b) - base(a)), depth(b) - depth(a)) : aim(a, dir, sp, 0)) : { step: 0, turn: 0 };
      a.react = 'win'; a.t0 = a.wait = now + len - .2; a.until = a.t0 + hold; a.next = undefined;
      a.strike = { t: now, len, at: hit / len, step: dir * to.step, turn: dir * to.turn, stay: !!big };
      play(a, 'strike', .12, true);
      if (there) { b.react = 'lose'; b.t0 = b.wait = now + hit - LEAD; b.until = big ? a.until : b.t0 + HOLD; b.strike = null; b.next = undefined; shake = now + hit; }
      if (big) big.event('ko', { w, l, hit, len, until: a.until - now, there });
      kick(180);
    },
    pause(b) { paused = !!b; if (!paused) { lastMs = 0; kick(); } },
    warm(urls) { for (const u of urls) if (u) load(u).catch(() => {}); },   // fetch models ahead, so the next fighter is there at once
    lost() { if (dead) return false; if (gone) return true; try { return R.getContext().isContextLost(); } catch (e) { return true; } },
    refresh() { lastMs = 0; layout(); kick(10); },
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); if (big && big.dispose) big.dispose();
      for (const k in slots) { const s = slots[k]; dropBody(s); if (s.cup) scene.remove(s.cup); if (s.fx) { scene.remove(s.fx.flames); s.fx.flames.geometry.dispose(); s.fx.flames.material.dispose(); } }
      R.dispose(); try { R.forceContextLoss(); } catch (e) {}
    }
  };
}
