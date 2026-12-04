// 3D fighters for the match card ("duel") and the fighter sheet ("solo").
// Loaded on demand, and only when a fighter on screen has a model in fighters/fighters.js.
// The app works without this file: if anything here fails, the photos stay.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const H = 1.7;                      // every fighter is scaled to this height
const DISC = .36, DISC_Y = 1.3;      // the round photo shown for a fighter without a model
const HOLD = 2.6;                   // seconds a win / lose reaction stays on screen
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
  lose: /lose|defeat|death|dying|die|knock|fall|sad/i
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
function beltMesh() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2b90f, metalness: 1, roughness: .3 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(1, .15, 10, 40), gold);
  band.rotation.x = Math.PI / 2; band.scale.set(1, 1, 2);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .16, 28), gold);
  plate.rotation.x = Math.PI / 2; plate.position.z = 1.03;
  const gem = new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd42a1f, metalness: .2, roughness: .25 }));
  gem.position.z = 1.12;
  g.add(band, plate, gem);
  return g;
}

export function createStage(canvas, opt = {}) {
  const solo = opt.mode === 'solo';
  const R = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 60);
  const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2c2f36, 1.0));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(1.5, 4, 5); scene.add(sun);

  const slots = {}, v3 = new THREE.Vector3();
  let raf = 0, lastMs = 0, clock = 0, paused = false, dead = false, need = 0, yaw = 0, auto = true, drag = null;
  const kick = (n = 4) => { need = Math.max(need, n); if (!raf && !paused && !dead) raf = requestAnimationFrame(frame); };

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); cam.aspect = w / h;
    const view = solo ? 2.25 : 2.35, mid = solo ? .93 : 1.0, d = view / 2 / Math.tan(cam.fov * Math.PI / 360);
    cam.position.set(0, mid, d); cam.lookAt(0, mid, 0); cam.updateProjectionMatrix();
    const W = view * cam.aspect;
    if (slots.l) slots.l.g.position.x = -W * .25;
    if (slots.r) slots.r.g.position.x = W * .25;
    kick();
  }
  const ro = new ResizeObserver(layout); ro.observe(canvas);

  function slot(name) {
    let s = slots[name]; if (s) return s;
    const g = new THREE.Group(), pose = new THREE.Group(); g.add(pose); scene.add(g);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.6, 32), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .004; shadow.visible = false; g.add(shadow);
    s = slots[name] = { name, g, pose, shadow, spec: null, key: '', ticket: 0, body: null, model: null, disc: null, mixer: null, acts: {}, cur: null, hips: null, head: null, belt: null, gear: null, gearCh: '', fire: null, react: '', t0: 0, until: 0, next: undefined, born: 0 };
    layout(); return s;
  }

  function dropBody(s) {
    if (s.mixer) s.mixer.stopAllAction();
    if (s.body) s.pose.remove(s.body);
    if (s.disc) { s.disc.material.map.dispose(); s.disc.material.dispose(); s.disc.geometry.dispose(); }
    s.body = s.model = s.disc = s.mixer = s.cur = s.hips = s.head = null; s.acts = {};
  }
  function standee(s, spec) {
    dropBody(s);
    const m = new THREE.Mesh(new THREE.CircleGeometry(DISC, 48), new THREE.MeshBasicMaterial({ map: discTex(spec, () => kick()), transparent: true }));
    m.position.y = DISC_Y; s.body = s.disc = m; s.pose.add(m);
    s.g.rotation.y = 0; s.born = clock;
  }
  function mount(s, spec, gltf) {
    dropBody(s);
    const model = cloneRig(gltf.scene), fit = new THREE.Group(), turn = new THREE.Group();
    fit.add(model); turn.add(fit); model.updateMatrixWorld(true);
    let box; try { box = new THREE.Box3().setFromObject(model, true); } catch (e) { box = new THREE.Box3().setFromObject(model); }
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), k = H / (size.y || 1);
    fit.scale.setScalar(k); fit.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    turn.rotation.y = (spec.turn || 0) * Math.PI / 180;
    model.traverse(o => {
      if (o.isMesh) o.frustumCulled = false;
      if (o.isBone) {
        if (!s.hips && /hips|pelvis/i.test(o.name)) s.hips = o;
        if (!s.head && /head/i.test(o.name) && !/end|top|nub|front/i.test(o.name)) s.head = o;
      }
    });
    s.body = turn; s.model = model; s.pose.add(turn);
    s.g.rotation.y = solo ? yaw : s.name === 'l' ? .8 : -.8;
    s.mixer = new THREE.AnimationMixer(model);
    const clips = gltf.animations || [], want = spec.clips || {}, my = s.ticket;
    for (const key of ['idle', 'win', 'lose']) {
      const w = want[key];
      if (isFile(w)) { load(w).then(x => { if (s.ticket === my && !dead && x.animations[0]) { act(s, key, x.animations[0]); if (key === 'idle' && !s.react) play(s, 'idle'); kick(); } }).catch(() => {}); continue; }
      const clip = (w && clips.find(a => a.name === w)) || clips.find(a => CLIP[key].test(a.name)) || (key === 'idle' && clips.length === 1 && !isFile(want.idle) ? clips[0] : null);
      if (clip) act(s, key, clip);
    }
    play(s, 'idle', 0);
    s.born = clock; decorate(s); kick(30);
  }
  function act(s, key, clip) {
    const a = s.mixer.clipAction(clip); s.acts[key] = a;
    if (key === 'lose') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    return a;
  }
  function play(s, key, fade = .25) {
    const a = s.acts[key]; if (!a) return false;
    if (s.cur === a) return true;
    a.reset().fadeIn(fade).play(); if (s.cur) s.cur.fadeOut(fade); s.cur = a; return true;
  }

  // Belt, shame gear and the streak ring follow what the scoreboard says.
  function decorate(s) {
    const sp = s.spec || {};
    s.shadow.visible = !!s.model;
    if (sp.belt && !s.belt) { s.belt = s.model ? beltMesh() : new THREE.Mesh(new THREE.TorusGeometry(DISC + .05, .035, 10, 56), new THREE.MeshStandardMaterial({ color: 0xf2b90f, metalness: 1, roughness: .3 })); s.belt.userData.rig = !!s.model; (s.model ? s.g : s.pose).add(s.belt); }
    if (s.belt && (!sp.belt || s.belt.userData.rig !== !!s.model)) { s.belt.parent.remove(s.belt); s.belt = null; if (sp.belt) return decorate(s); }
    if (s.belt) { if (s.model) { s.belt.scale.setScalar(sp.waist || .2); s.belt.position.set(0, H * .56, 0); } else s.belt.position.set(0, DISC_Y, 0); }
    if (s.gear && s.gearCh !== (sp.gear || '')) { s.g.remove(s.gear); s.gear.material.map.dispose(); s.gear.material.dispose(); s.gear = null; }
    if (sp.gear && !s.gear) {
      s.gear = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(sp.gear), transparent: true, depthTest: false }));
      s.gear.scale.setScalar(.44); s.gear.renderOrder = 5; s.gearCh = sp.gear; s.g.add(s.gear);
    }
    if (sp.fire && !s.fire) {
      s.fire = new THREE.Mesh(new THREE.RingGeometry(.52, .66, 48), new THREE.MeshBasicMaterial({ color: 0xffb300, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      s.fire.rotation.x = -Math.PI / 2; s.fire.position.y = .01; s.g.add(s.fire);
    }
    if (!sp.fire && s.fire) { s.g.remove(s.fire); s.fire.geometry.dispose(); s.fire.material.dispose(); s.fire = null; }
    kick();
  }

  function build(s, spec) {
    const my = ++s.ticket; s.spec = spec;
    if (!spec) { dropBody(s); decorate(s); return; }
    standee(s, spec); decorate(s);
    if (!spec.glb) return;
    load(spec.glb).then(g => { if (s.ticket === my && !dead) mount(s, spec, g); }).catch(() => {});
  }
  function apply(s, spec) {
    const key = spec ? spec.id + '|' + (spec.glb || '') + '|' + (spec.photo || '').length : '';
    if (key !== s.key) { s.key = key; build(s, spec); }
    else if (spec) { s.spec = spec; decorate(s); }
  }

  function pose(s, now) {
    const t = clock - s.born, p = s.pose; let y = 0, rx = 0, rz = 0, sc = 1;
    const clip = k => !!(s.model && s.acts[k]);
    if (s.react === 'win' && !clip('win')) { const u = now - s.t0; y = Math.abs(Math.sin(u * 7)) * (s.model ? .2 : .16); rz = Math.sin(u * 14) * .07; }
    else if (s.react === 'lose' && !clip('lose')) {
      const u = Math.min(1, (now - s.t0) / .65), e = u * u * (3 - 2 * u);
      if (s.model) { rx = -e * 1.5; y = e * .06; } else { rz = (s.name === 'r' ? -1 : 1) * e * .7; y = -e * .32; sc = 1 - e * .12; }
    }
    else if (!s.react && !clip('idle')) { y = Math.sin(t * 2.2) * .012; sc = 1 + Math.sin(t * 2.2) * .01; rz = Math.sin(t * 1.1) * .012; }
    sc *= .82 + .18 * easeBack(Math.min(1, t / .32));
    p.position.y = y; p.rotation.x = rx; p.rotation.z = rz; p.scale.setScalar(sc);
    if (s.model && (s.belt || s.gear)) {
      s.g.updateMatrixWorld(true);
      if (s.belt && s.hips) { s.hips.getWorldPosition(v3); s.g.worldToLocal(v3); s.belt.position.copy(v3); }
      if (s.gear) {
        if (s.head) { s.head.getWorldPosition(v3); s.g.worldToLocal(v3); s.gear.position.set(v3.x, v3.y + .36, v3.z); }
        else s.gear.position.set(0, H + .24, 0);
      }
    } else if (s.gear) s.gear.position.set(DISC * .75, DISC_Y + DISC * .8 + y, .05);
    if (s.fire) s.fire.material.opacity = .55 + .35 * Math.sin(clock * 5);
  }

  function frame(ms) {
    raf = 0; if (dead || paused) return;
    raf = requestAnimationFrame(frame);
    if (ms - lastMs < 30) return;                    // 30 frames a second is plenty and easier on the battery
    let dt = Math.min(.1, (ms - lastMs) / 1000); lastMs = ms;
    const now = ms / 1000, calm = still.matches;
    if (calm) { if (need <= 0) { cancelAnimationFrame(raf); raf = 0; return; } dt = 0; }
    need--; clock += dt;
    for (const k in slots) {
      const s = slots[k];
      if (s.react && now > s.until) {
        s.react = '';
        if (s.next !== undefined) { const n = s.next; s.next = undefined; apply(s, n); }
        else if (!play(s, 'idle')) kick();
      }
      if (s.mixer) s.mixer.update(dt);
      pose(s, now);
    }
    if (solo && slots.c) { if (auto && !calm) yaw += dt * .45; if (slots.c.model) slots.c.g.rotation.y = yaw; }
    R.render(scene, cam);
  }

  if (solo) {
    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, r: yaw }; auto = false; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} });
    canvas.addEventListener('pointermove', e => { if (drag) { yaw = drag.r + (e.clientX - drag.x) * .012; kick(); } });
    for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => { drag = null; });
  }
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  layout(); kick(10);

  return {
    // spec: {id, glb, clips, turn, waist, photo, color, initial, belt, gear, fire} or null for an empty corner
    set(name, spec) {
      const s = slot(name);
      const same = spec && s.key.startsWith(spec.id + '|' + (spec.glb || '') + '|');
      if (s.react && !same) { s.next = spec; return; }   // let the loser finish falling before the next one walks in
      apply(s, spec);
    },
    react(name, kind) {
      const s = slots[name]; if (!s || !s.spec) return;
      s.react = kind; s.t0 = performance.now() / 1000; s.until = s.t0 + HOLD; s.next = undefined;
      if (kind === 'lose' && s.belt) { s.belt.parent.remove(s.belt); s.belt = null; }
      play(s, kind, .15); kick(120);
    },
    pause(b) { paused = !!b; if (!paused) { lastMs = 0; kick(); } },
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect();
      for (const k in slots) dropBody(slots[k]);
      R.dispose(); try { R.forceContextLoss(); } catch (e) {}
    }
  };
}
