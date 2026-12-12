// The arena screen: the night on a big screen (a PC or a TV next to the game), drawn with what a desktop graphics
// card can do and a phone cannot: real shadows, a mirror floor, glow, a crowd, moving cameras and slow motion.
// It wraps the duel stage of fighter3d.js, which still owns the fighters and their moves; this file builds the room
// around them, has the two spar while a match is on, and directs the camera. Loaded only when the arena is opened.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createStage } from './fighter3d.js';
import { newFx, wearFx } from './fx.js';

const SUN = 0xffd24a;
const RING = 3.2;                   // radius of the ring, in metres
const TURN = 1.25;                  // how far a fighter is turned from facing the camera towards the other one
const RIM = 260;                    // strength of the coloured light behind each corner
const SLOW = .2;                    // how fast time runs while a strike lands
const FONT = 'Anton,Karantina,Impact,sans-serif';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const rnd = (a, b) => a + Math.random() * (b - a);
const any = a => a[Math.floor(Math.random() * a.length)];
const other = n => n === 'l' ? 'r' : 'l';
const fwd = n => n === 'l' ? 1 : -1;   // towards the other corner

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// The mat: blue towards the left corner, red towards the right, the emblem in the middle.
function matTex() {
  return canvasTex(2048, 2048, (x, w) => {
    const m = w / 2, ring = (r, lw, col) => { x.lineWidth = lw; x.strokeStyle = col; x.beginPath(); x.arc(m, m, r, 0, 7); x.stroke(); };
    x.fillStyle = '#171a21'; x.fillRect(0, 0, w, w);
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(29,88,207,.7)'); g.addColorStop(.4, 'rgba(29,88,207,0)'); g.addColorStop(.6, 'rgba(212,42,31,0)'); g.addColorStop(1, 'rgba(212,42,31,.7)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
    ring(990, 16, 'rgba(255,255,255,.55)'); ring(930, 5, 'rgba(255,255,255,.3)'); ring(640, 3, 'rgba(255,255,255,.16)');
    x.fillStyle = 'rgba(9,10,14,.8)'; x.beginPath(); x.arc(m, m, 350, 0, 7); x.fill(); ring(350, 10, '#b98f24'); ring(322, 3, 'rgba(185,143,36,.5)');
    x.fillStyle = '#b98f24'; x.font = '400 168px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('FIGHT', m, m - 88); x.fillText('NIGHT', m, m + 96);
  });
}
function glowTex() {
  return canvasTex(128, 128, x => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
}
function beamTex() {
  return canvasTex(8, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
}
// The lit boards between the floor and the first row: the night's name, all the way round.
function boardTex() {
  return canvasTex(1024, 128, (x, w, h) => {
    x.fillStyle = '#06070b'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#c79a27'; x.font = '400 86px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('FIGHT NIGHT', w * .5, h * .56);
    x.fillRect(0, 6, w, 5); x.fillRect(0, h - 11, w, 5);
    for (const u of [.06, .94]) { x.beginPath(); x.arc(w * u, h * .5, 13, 0, 7); x.fill(); }
  });
}

// One spectator, standing and facing +z: legs, trunk, head, hair, two arms that turn at the shoulder and bend at
// the elbow, and something to hold up in the right hand.
// part: 0 the body, 1 and 2 the left and right upper arm, 3 and 4 the left and right forearm with its hand.
// tone: 0 shirt, 1 skin, 2 hair, 3 trousers, 4 what the hand holds.
function fanGeo() {
  const parts = [];
  const put = (g, part, tone) => {
    const n = g.attributes.position.count;
    g.deleteAttribute('uv');
    g.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
    g.setAttribute('tone', new THREE.Float32BufferAttribute(new Float32Array(n).fill(tone), 1));
    parts.push(g); return g;
  };
  const at = (g, x, y, z, sx = 1, sy = 1, sz = 1) => g.scale(sx, sy, sz).translate(x, y, z);
  for (const sd of [-1, 1]) put(at(new THREE.CylinderGeometry(.078, .06, .86, 6), sd * .088, .43, 0), 0, 3);
  put(at(new THREE.SphereGeometry(.17, 8, 5), 0, .88, 0, 1, .55, .68), 0, 3);
  put(at(new THREE.CylinderGeometry(.195, .15, .5, 10), 0, 1.12, 0, 1, 1, .62), 0, 0);
  put(at(new THREE.SphereGeometry(.2, 10, 6), 0, 1.37, 0, 1.03, .3, .64), 0, 0);
  put(at(new THREE.CylinderGeometry(.045, .05, .1, 6), 0, 1.48, 0), 0, 1);
  put(at(new THREE.SphereGeometry(.105, 10, 7), 0, 1.6, 0, .92, 1.1, 1), 0, 1);
  put(at(new THREE.SphereGeometry(.113, 10, 5, 0, Math.PI * 2, 0, Math.PI * .56), 0, 1.612, -.014, .94, 1.08, 1.02), 0, 2);
  for (const sd of [-1, 1]) {
    const k = sd < 0 ? 1 : 2;
    put(at(new THREE.CapsuleGeometry(.05, .2, 2, 6), sd * .235, 1.24, 0), k, 0);        // the sleeve
    put(at(new THREE.CapsuleGeometry(.042, .2, 2, 6), sd * .235, .96, 0), k + 2, 1);
    put(at(new THREE.SphereGeometry(.05, 6, 4), sd * .235, .8, 0), k + 2, 1);
  }
  put(at(new THREE.CylinderGeometry(.02, .02, .36, 6), .235, .62, .03), 4, 4);
  return mergeGeometries(parts);
}
// The crowd is drawn in one go, and moved on the graphics card: everybody sways, arms go up and people jump as the
// hall gets louder (cheer: for a winner, bump: as a strike lands, buzz: while a match is on), each in their own time.
const CROWD_VS = `
attribute float part; attribute float tone; attribute vec4 who; attribute vec3 shirt;
uniform float time; uniform float cheer; uniform float bump; uniform float buzz; uniform float fans;
varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vGlow; varying float vH;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
void main() {
  // who: a number of their own, how dark their skin is, which corner they stand behind (-1 blue .. 1 red),
  // and what they hold up (0 nothing, 1 a glow stick in their corner's colour, 2 a phone)
  float seed = who.x, ph = seed * 44., held = who.w;
  vec3 p = position, n = normal;
  float mine = fans == 0. ? 1. : (who.z * fans > .1 ? 1. : .15);          // the winner's side of the hall is the loud one
  float alone = smoothstep(.9, 1., sin(time * (.19 + seed * .23) + ph)) * .7;   // now and then somebody gets going alone
  float e = clamp(cheer * mine + bump * (.3 + .7 * fract(seed * 13.7)) + alone + buzz * fract(seed * 5.3), 0., 1.);
  if (part > .5) {
    float right = mod(part, 2.) < .5 ? 1. : 0., sd = right * 2. - 1., t1 = fract(seed * 3.1 + right * .37) * .75;
    float up = smoothstep(t1, t1 + .25, e), wv = sin(time * (4. + seed * 4.) + ph + right * 1.7), a, b, bnd;
    if (right > .5 && held > 1.5) { a = 1.2; bnd = 1.5 + .06 * wv; b = -.2; }                                   // filming: the phone in front of the face
    else if (right > .5 && held > .5) { a = 2.45 + .3 * wv; bnd = .3; b = .22; }                              // a glow stick, waved overhead
    else if (fract(seed * 7.7) > .62) { a = up * 1.05; bnd = .25 + up * 1.2; b = -(.2 + .2 * sin(time * 11. + ph)) * up; }   // clapping
    else { a = up * (2.45 + .3 * wv); bnd = .25 + up * (.5 + .5 * sin(time * (5. + seed * 3.) + ph)); b = .3 * up; }   // arms up, pumping
    b *= sd;
    if (tone > 3.5) { if (held < .5) p = vec3(.235, .8, 0.); else if (held > 1.5) p.y = .8 - (.8 - p.y) * .4; }
    vec3 el = vec3(sd * .235, 1.1, 0.), sh = vec3(sd * .235, 1.36, 0.);
    if (part > 2.5) { p -= el; p.yz = rot(bnd) * p.yz; p += el; n.yz = rot(bnd) * n.yz; }
    p -= sh; p.yz = rot(a) * p.yz; p.xy = rot(b) * p.xy; p += sh;
    n.yz = rot(a) * n.yz; n.xy = rot(b) * n.xy;
  }
  p.xy = rot(sin(time * (1.1 + seed) + ph) * (.025 + .05 * e)) * p.xy;
  p.y += abs(sin(time * (4.6 + seed * 2.2) + ph)) * .22 * smoothstep(.45, .9, e * (.55 + fract(seed * 9.1))) + sin(time * 2.3 + ph) * .01;
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
  vN = mat3(modelMatrix) * mat3(instanceMatrix) * n; vW = w.xyz; vH = p.y;
  vec3 skin = mix(vec3(.6, .4, .3), vec3(.2, .12, .08), who.y);
  vec3 hair = fract(seed * 17.3) < .1 ? skin : fract(seed * 23.1) < .16 ? shirt * .7 : mix(vec3(.015, .012, .01), vec3(.32, .2, .09), pow(fract(seed * 29.7), 3.));   // bald, a cap, or hair
  vec3 legs = mix(vec3(.015, .02, .035), vec3(.07, .08, .11), fract(seed * 41.));
  vec3 lit = held > 1.5 ? vec3(.8, .9, 1.) : who.z < 0. ? vec3(.2, .45, 1.) : vec3(1., .25, .18);
  vCol = tone < .5 ? mix(vec3(dot(shirt, vec3(.3, .6, .1))), shirt, .75) : tone < 1.5 ? skin : tone < 2.5 ? hair : tone < 3.5 ? legs : lit;
  vGlow = tone > 3.5 ? (held > 1.5 ? 2. : 2.8) : 0.;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
// A crowd in the dark: what light there is comes from the ring, so the front rows catch some on their faces and
// shoulders, edged in their corner's colour, and the back rows fade into the dark and the haze. A strike that
// lands lights the hall up for a moment.
const CROWD_FS = `
uniform float flash; uniform float fogD; uniform vec3 fogCol;
varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vGlow; varying float vH;
void main() {
  vec3 N = normalize(vN), toRing = normalize(vec3(0., 3.2, 0.) - vW), eye = normalize(cameraPosition - vW);
  float d = max(dot(N, toRing), 0.), r = length(vW.xz), near = 1. / (1. + pow(max(r - 8., 0.) * .2, 2.));
  float high = .35 + .65 * smoothstep(.5, 1.6, vH), edge = pow(1. - max(dot(N, eye), 0.), 3.);
  vec3 side = mix(vec3(.2, .42, 1.), vec3(1., .28, .2), smoothstep(-5., 5., vW.x));
  vec3 light = vec3(1., .92, .82) * d * near * high * (.16 + flash * .7) + side * near * (.012 + .05 * edge) + vec3(.004, .0045, .006);
  vec3 c = vCol * light + vCol * vGlow;
  float dist = length(cameraPosition - vW), f = 1. - exp(-fogD * fogD * dist * dist);
  gl_FragColor = vec4(mix(c, fogCol, f), 1.);
}`;

// What the night has done to a fighter shows on the fighter: fire for a run of wins, bruises for the losses. That is
// fx.js, which the phones use as well. Here the fire also lights the ring and whoever stands near.
export function createArena(canvas, opt = {}) {
  let ctx = null, composer = null, bloom = null, mirror = null, wallTex = null, spark = null;
  let ko = null, enter = null, flash = 0, jolt = 0, cheer = 0, bump = 0, buzz = 0, sparkK = 1, lastWall = 0, shots = 0, cut = true, stakes = 0;
  const fx = { l: { heat: 0, hot: 0, flames: null, light: null }, r: { heat: 0, hot: 0, flames: null, light: null } };
  const said = {};
  const own = [], twinkle = { time: { value: 0 }, boost: { value: 0 }, scale: { value: 1000 } }, rim = { l: null, r: null }, beams = [];
  const crowdU = { time: { value: 0 }, cheer: { value: 0 }, bump: { value: 0 }, buzz: { value: 0 }, fans: { value: 0 }, flash: { value: 0 }, fogD: { value: .028 }, fogCol: { value: new THREE.Color(0x04050a) } };
  const look = V(0, 1.05, 0), wantP = V(0, 1.6, 6), wantL = V(0, 1.05, 0), tmp = V(0, 0, 0);
  const add = o => { ctx.scene.add(o); own.push(o); return o; };
  const tell = (kind, d) => { if (opt.onEvent) try { opt.onEvent(kind, d || {}); } catch (e) {} };

  function build() {
    const { R, scene, cam, hemi, sun } = ctx;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
    scene.background = new THREE.Color(0x04050a); scene.fog = new THREE.FogExp2(0x04050a, .028);
    scene.environmentIntensity = .5; hemi.intensity = .22; sun.intensity = 0;
    cam.fov = 30; cam.near = .2; cam.far = 140;

    // lights: one white key light that casts the shadows, and a rim light in each corner's colour
    const key = new THREE.SpotLight(0xfff0dc, 230, 40, .5, .7, 2);
    key.position.set(3.6, 7.6, 3.6); key.target.position.set(0, .9, 0); key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096); key.shadow.camera.near = 4; key.shadow.camera.far = 16; key.shadow.bias = -.0005; key.shadow.normalBias = .02;
    add(key); add(key.target);
    const rimOf = (col, x) => { const s = new THREE.SpotLight(col, RIM, 30, .55, .8, 2); s.position.set(x, 5.2, -4.6); s.target.position.set(x * .12, 1.1, 0); add(s); add(s.target); return s; };
    rim.l = rimOf(0x3f80ff, -5.2); rim.r = rimOf(0xff4a38, 5.2);
    const fill = new THREE.PointLight(0xffe6c4, 18, 12, 2); fill.position.set(0, 1.4, 4.2); add(fill);

    // the ring: a mirror under a mat that lets some of it through, on a dark drum with a lit edge
    const drum = add(new THREE.Mesh(new THREE.CylinderGeometry(RING, RING * 1.05, .7, 96), new THREE.MeshStandardMaterial({ color: 0x0b0c11, roughness: .5, metalness: .5 })));
    drum.position.y = -.352;
    mirror = add(new Reflector(new THREE.CircleGeometry(RING, 96), { textureWidth: 1024, textureHeight: 1024, color: 0x8a8f99, clipBias: .003 }));
    mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0;
    const tex = matTex(); tex.anisotropy = R.capabilities.getMaxAnisotropy();
    const mat = add(new THREE.Mesh(new THREE.CircleGeometry(RING, 96), new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: .8, roughness: .6, metalness: .05, envMapIntensity: .3 })));
    mat.rotation.x = -Math.PI / 2; mat.position.y = .004; mat.receiveShadow = true;
    const edge = (col, turn) => {
      const g = new THREE.Group(), m = new THREE.Mesh(new THREE.TorusGeometry(RING + .03, .04, 12, 96, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(4), toneMapped: false }));
      m.rotation.x = Math.PI / 2; g.add(m); g.rotation.y = turn; g.position.y = -.02; add(g);
    };
    edge(0x2f6dff, -Math.PI / 2); edge(0xff3b2b, Math.PI / 2);
    const floor = add(new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0x06070b, roughness: .4, metalness: .6, envMapIntensity: .25 })));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -.7;

    // the big screen behind the ring, on a frame
    wallTex = canvasTex(2048, 512, () => {}); wallTex.anisotropy = 8;
    const wall = add(new THREE.Mesh(new THREE.PlaneGeometry(10.4, 2.6), new THREE.MeshBasicMaterial({ map: wallTex, toneMapped: false })));
    wall.position.set(0, 3.5, -6.6);
    const steel = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: .4, metalness: .9, envMapIntensity: .3 });
    for (const [w, h, x, y] of [[10.9, .14, 0, 4.87], [10.9, .14, 0, 2.13], [.14, 5.6, -5.4, 2.1], [.14, 5.6, 5.4, 2.1]]) { const b = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, .14), steel)); b.position.set(x, y, -6.65); }
    drawWall('');

    crowd();

    // beams of light through the haze, from the rig above
    const bt = beamTex();
    for (const [x, z, c] of [[-4.6, -3.4, 0x4a86ff], [4.6, -3.4, 0xff5040], [-3.2, 3.6, 0xffffff], [3.2, 3.6, 0xffffff]]) {
      const geo = new THREE.ConeGeometry(1.9, 10, 40, 1, true); geo.translate(0, -5, 0);
      const b = add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, map: bt, transparent: true, opacity: .09, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })));
      b.position.set(x, 8.6, z); b.userData = { to: V(x * .1, 0, z * .1), sway: beams.length * 1.7 }; beams.push(b);
      const lamp = add(new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(5), toneMapped: false }))); lamp.position.copy(b.position);
    }
    // a fighter on a run of wins burns: flames that climb them (fx.js), and their light
    for (const n of ['l', 'r']) {
      const f = Object.assign(fx[n], newFx(twinkle.scale, 280));
      add(f.flames); f.light = add(new THREE.PointLight(0xff7a1f, 0, 5, 2));
    }
    // the flash where a strike lands
    spark = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(SUN).multiplyScalar(1.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false })));
    spark.visible = false;

    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(R, rt); composer.setPixelRatio(R.getPixelRatio());
    composer.addPass(new RenderPass(scene, cam));
    bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .75, .92); composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // The hall around the ring: lit boards, steps all the way round, and on them a standing crowd. Many wear the colour
  // of the corner they stand behind; some wave a glow stick in that colour, some hold up a phone.
  function crowd() {
    const ROWS = 13, R0 = 8.5, RUN = .85, RISE = .52, Y0 = -.62;
    let sd = 7; const rand = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const bt = boardTex(); bt.wrapS = THREE.RepeatWrapping; bt.repeat.x = -8; bt.anisotropy = 8;   // seen from inside: turned round to read
    const boards = add(new THREE.Mesh(new THREE.CylinderGeometry(R0 - .75, R0 - .75, .8, 128, 1, true), new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide, toneMapped: false, color: 0xd8d8d8 })));
    boards.position.y = -.3;
    const prof = [new THREE.Vector2(R0 - .75, -.7), new THREE.Vector2(R0 - RUN / 2, -.7)];
    for (let k = 0; k < ROWS; k++) prof.push(new THREE.Vector2(R0 + (k - .5) * RUN, Y0 + k * RISE), new THREE.Vector2(R0 + (k + .5) * RUN, Y0 + k * RISE));
    prof.push(new THREE.Vector2(R0 + (ROWS - .5) * RUN, Y0 + ROWS * RISE + 2));
    add(new THREE.Mesh(new THREE.LatheGeometry(prof, 96), new THREE.MeshBasicMaterial({ color: 0x030408, side: THREE.DoubleSide })));

    const seats = [];
    for (let k = 0; k < ROWS; k++) {
      const r = R0 + k * RUN, n = Math.floor(2 * Math.PI * r / .58);
      for (let i = 0; i < n; i++) { const a = (i + (k % 2) * .5 + (rand() - .5) * .3) / n * Math.PI * 2, rr = r + (rand() - .5) * .22; seats.push([Math.sin(a) * rr, Y0 + k * RISE, Math.cos(a) * rr, a]); }
    }
    const SHIRTS = [[.75, .75, .78], [.06, .06, .07], [.5, .08, .06], [.07, .16, .5], [.55, .42, .08], [.1, .32, .14], [.3, .1, .4], [.4, .4, .42], [.6, .3, .1], [.12, .3, .38]];
    const geo = fanGeo(), N = seats.length, who = new Float32Array(N * 4), shirt = new Float32Array(N * 3), lightsAt = [], seeds = [];
    const people = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: crowdU, vertexShader: CROWD_VS, fragmentShader: CROWD_FS }), N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
    seats.forEach((s, i) => {
      const h = .92 + rand() * .16, w = .9 + rand() * .25, sideX = s[0] / Math.hypot(s[0], s[2]);
      q.setFromAxisAngle(up, s[3] + Math.PI + (rand() - .5) * .3); m4.compose(V(s[0], s[1], s[2]), q, V(w, h, w)); people.setMatrixAt(i, m4);
      const c = rand() < .08 + .38 * Math.abs(sideX) ? (sideX < 0 ? [.05, .16, .62] : [.62, .07, .05]) : SHIRTS[Math.floor(rand() * SHIRTS.length)], j = .75 + rand() * .5, u = rand();
      shirt.set([c[0] * j, c[1] * j, c[2] * j], i * 3);
      who.set([rand(), rand(), sideX, u < .1 ? 1 : u < .17 ? 2 : 0], i * 4);
      if (rand() < .07) { lightsAt.push(s[0] * .99, s[1] + 1.5 * h, s[2] * .99); seeds.push(rand()); }
    });
    geo.setAttribute('who', new THREE.InstancedBufferAttribute(who, 4)); geo.setAttribute('shirt', new THREE.InstancedBufferAttribute(shirt, 3));
    people.instanceMatrix.needsUpdate = true; people.frustumCulled = false;
    add(people);
    // cameras going off among them
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(lightsAt, 3)); pg.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));
    add(new THREE.Points(pg, new THREE.ShaderMaterial({
      uniforms: twinkle, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float seed; uniform float time; uniform float boost; uniform float scale; varying float a; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float w = sin(time * (.7 + seed * 2.3) + seed * 61.); a = clamp(smoothstep(.8 - boost, 1., w) + boost * .6, 0., 1.); gl_PointSize = (.06 + .05 * seed) * (.4 + a) * scale / -mv.z; }',
      fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float g = smoothstep(1., 0., d); gl_FragColor = vec4(vec3(1.7, 1.85, 2.2) * g * g, g * a); }'
    })));
  }

  // The screen behind the ring: blue on the left corner's side and red on the right's, and all of the winner's colour
  // while they celebrate. It carries no words: those are in the scoreboard that lies over the picture.
  function drawWall(win) {
    if (!wallTex) return;
    const c = wallTex.image, x = c.getContext('2d'), w = c.width, h = c.height;
    const wash = (x0, x1, col) => { const g = x.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), h); };
    x.fillStyle = '#05060a'; x.fillRect(0, 0, w, h);
    if (win) { x.fillStyle = win === 'l' ? '#1d58cf' : '#d42a1f'; x.fillRect(0, 0, w, h); }
    else { wash(0, w * .5, 'rgba(29,88,207,.95)'); wash(w, w * .5, 'rgba(212,42,31,.95)'); }
    x.fillStyle = 'rgba(0,0,0,.4)';   // the seams between its panels
    for (let i = 0; i < w; i += 64) x.fillRect(i, 0, 3, h);
    for (let j = 0; j < h; j += 64) x.fillRect(0, j, w, 3);
    wallTex.needsUpdate = true;
  }

  // Where a fighter's body is right now (the hips), for the camera to follow.
  function bodyOf(name, y) {
    const s = ctx.slots[name]; if (!s) return tmp.set(0, y, 0);
    if (s.hips) { s.hips.getWorldPosition(tmp); tmp.y = Math.max(.35, tmp.y) + (y - 1); return tmp; }
    return tmp.set(s.g.position.x, y, 0);
  }

  // ---- sparring ----
  // While a match is on the two do not stand and wait: they move about, and trade punches and kicks until the result
  // comes in. Nothing is decided here. Each exchange is one strike (the model's strike or one of its spar clips), and
  // the arena picks how it ends: it lands, it is blocked, or the other one gets out of its way. The one struck answers
  // with a move of their own where their model has one (clips named hurt.., block.., dodge..), and by leaning where not.
  // A strike that lands low is taken on the body (hurt2), a high one on the head (hurt1). One that lands may be
  // followed by another from the same side, up to three in a row; one that misses is answered at once.
  // They get about on their feet: a fighter is moved by whole steps (clips named step..), each as far as the step
  // itself travels, so that a planted foot stays where it is. Where they stand is therefore only near where they
  // were sent (goal), and a strike is thrown from within a step or two of its range.
  const sp = { on: false, next: 0, last: 'r', row: 0, force: '', chain: false, ex: null, roamAt: 0, used: {}, seq: 0, shot: 0, side: 1, cutAt: 0 };
  const mk = () => ({ goal: 0, slide: 0, fast: 0, back: 0, stun: 0, walk: null, lean: 0, vel: 0, to: 0, hold: 0, yaw: 0, yv: 0 });
  const body = { l: mk(), r: mk() };
  const ready = () => { const a = ctx.slots.l, b = ctx.slots.r; return !!(a && b && a.spec && b.spec && a.model && b.model && !a.react && !b.react); };
  const xOf = n => ctx.base(ctx.slots[n]);
  const at = n => ctx.slots[n].shove || 0;
  const keysOf = (n, pre) => Object.keys(ctx.slots[n].acts).filter(k => k.startsWith(pre));
  const ALONG = Math.sin(TURN);   // a metre walked the way a fighter faces is this much across the picture
  // nobody leaves the mat, and they do not walk into each other
  const keep = (n, g) => { const h = n === 'l' ? -hooks.apart : hooks.apart, lim = RING - .9; return Math.max(-lim, Math.min(lim, h + g)) - h; };
  function tidy() {
    const A = hooks.apart, lim = RING - .9;
    let xl = Math.max(-lim, Math.min(lim, body.l.goal - A)), xr = Math.max(-lim, Math.min(lim, body.r.goal + A));
    if (xr - xl < 1.4) { const m = (xl + xr) / 2; xl = m - .7; xr = m + .7; }
    body.l.goal = xl + A; body.r.goal = xr - A;
  }
  // The steps a fighter's model has, and how far each takes them across the picture (forwards is more than nothing).
  function stepsOf(n) {
    const s = ctx.slots[n], m = s && s.model; if (!m) return [];
    if (!m.userData.steps) m.userData.steps = keysOf(n, 'step').map(key => ({ key, c: ctx.travel(n, key) })).filter(o => o.c && Math.abs(o.c.end) > .1).map(o => ({ key: o.key, c: o.c, x: o.c.end * ALONG }));
    return m.userData.steps;
  }
  // A move that carries the fighter starts (a step, or a dodge back): from here they are moved by what it travels.
  function carry(n, key, c, fade, rate, step) {
    const s = ctx.slots[n], a = s.acts[key];
    ctx.settle(n); if (fade >= 0) ctx.play(n, key, fade, true);   // fade under nothing: it is playing already
    a.timeScale = rate;
    if (step) a.time = Math.max(0, c.from - .03);   // a step starts where its travelling does
    body[n].walk = { a, c, step, from: at(n), f0: c.at(a.time) };
    body[n].slide = 0;
  }
  // The step that takes a fighter nearest to want metres forwards of where they stand: none if that is less than
  // most of a step away, or if it would bring the two too close.
  function pick(n, want) {
    const far = Math.abs(xOf('r') - xOf('l')); let best = null;
    for (const o of stepsOf(n)) {
      if (o.x * want <= 0 || Math.abs(want) < Math.abs(o.x) * .55 || (o.x > 0 && far - o.x < .95)) continue;
      if (!best || Math.abs(Math.abs(o.x) - Math.abs(want)) < Math.abs(Math.abs(best.x) - Math.abs(want))) best = o;
    }
    return best;
  }
  // One step towards where the fighter was sent, if there is one to take.
  function stride(n, T, want = (body[n].goal - at(n)) * fwd(n), fade = .14) {
    const o = pick(n, want);
    if (o) carry(n, o.key, o.c, fade, T < body[n].fast ? 1.55 : 1.2, true);
    return !!o;
  }
  // where the step a fighter is taking ends: they are sent no further
  const halt = n => { const b = body[n], w = b.walk; b.goal = w ? w.from + fwd(n) * ALONG * (w.c.end - w.f0) : at(n); };
  // The two keep to the middle of the ring. A fighter moves the way they face, which is a little towards the camera:
  // were the pair to wander off to one side, one would end up in front of the other. middle: how far off they are.
  const middle = () => (xOf('l') + xOf('r')) / 2;
  function roam(T) {
    sp.roamAt = T + rnd(1.3, 2.8);
    const mid = rnd(-.3, .3), gap = rnd(1.3, 2.05);
    body.l.goal = mid - gap / 2 + hooks.apart; body.r.goal = mid + gap / 2 - hooks.apart; tidy();
  }
  function answer(n, pre, T, want) {
    const ks = keysOf(n, pre); if (!ks.length) return '';
    const k = ks.includes(want) ? want : any(ks); ctx.play(n, k, .08, true); body[n].walk = null;
    body[n].back = T + Math.max(.3, Math.min(1.2, ctx.slots[n].acts[k].getClip().duration - .15)); return k;
  }
  function begin(T) {
    // off to one side, it is mostly the one with less room behind them who comes forward
    const m = middle(), cornered = Math.abs(m) > .3 ? (m > 0 ? 'r' : 'l') : '';
    const att = sp.force || (cornered && Math.random() < .8 ? cornered : Math.random() < .7 ? other(sp.last) : sp.last), def = other(att), s = ctx.slots[att];
    const chain = sp.chain && att === sp.last; sp.force = ''; sp.chain = false;
    if (T < body[att].stun) { sp.next = T + .1; return; }   // still taking the last one
    ctx.settle(att); ctx.settle(def);                       // the tail of the last strike is over
    const moves = ['strike', ...Object.keys(s.spec.spar || {})].filter(k => s.acts[k]);
    if (!moves.length) { sp.next = T + 2; return; }
    let key = any(moves); if (key === sp.used[att] && moves.length > 1) key = moves[(moves.indexOf(key) + 1) % moves.length];
    sp.used[att] = key; sp.row = att === sp.last ? sp.row + 1 : 1; sp.last = att;
    const mv = key === 'strike' ? s.spec : s.spec.spar[key], far = Math.abs(xOf(def) - xOf(att)), up = mv.up || 1.3, u = Math.random();
    // the striker walks to where the strike reaches: with steps to walk with, to just short of it, so that the strike
    // itself carries them a hand's breadth only; without, as far as a long lunge still covers
    const walks = stepsOf(att).length > 0, range = Math.hypot(mv.reach || .9, mv.side || 0) + hooks.gap, want = walks ? range + .15 : Math.min(far, range + .7);
    if (!chain) { body[att].goal = keep(att, at(att) + fwd(att) * (far - want)); body[att].fast = T + 2; }
    halt(def);
    // a low kick goes under a guard: it lands, or the other one steps out of it
    sp.ex = { att, def, key, phase: 0, t: T, want, up, out: u < .45 ? 'hit' : u < .65 ? (up < .95 ? 'hit' : 'block') : 'dodge' };
    if (chain) launch(T);   // straight out of the last one
  }
  function launch(T) {
    const ex = sp.ex, r = ctx.lunge(ex.att, ex.key);
    if (!r) { sp.ex = null; sp.next = T + 1; return; }
    body[ex.att].walk = null; body[ex.att].goal = at(ex.att);
    if (r.short > .12) ex.out = 'miss';   // thrown from too far away: it falls short, and nobody has to do anything about it
    ex.phase = 1; ex.tHit = T + r.hit; ex.tEnd = T + Math.min(r.len, r.hit + .6);
  }
  function land(ex, T) {
    const d = body[ex.def], away = -fwd(ex.def);
    if (ex.out === 'miss') return;
    if (ex.out === 'dodge') { bump = Math.max(bump, .25); return; }
    const hard = ex.out === 'hit';
    if (hard) {
      if (answer(ex.def, 'hurt', T, ex.up < 1 || (ex.up < 1.3 && Math.random() < .25) ? 'hurt2' : 'hurt1')) d.stun = T + .6;
      else { d.vel += 5.5; d.yv += 7; }
    } else if (!ex.braced) d.vel += 2;
    if (sp.row < 3 && Math.random() < (hard ? .45 : .3)) { ex.more = true; ex.tEnd = Math.min(ex.tEnd, T + .34); }   // and another
    // it knocks them back a little: the one push across the floor that is not a step
    if (!d.walk) { ctx.settle(ex.def); const p = at(ex.def); d.goal = keep(ex.def, p + away * (hard ? rnd(.12, .22) : .06)); d.slide = d.goal - p; }
    flash = Math.max(flash, hard ? .45 : .2); jolt = Math.max(jolt, hard ? .5 : .2); bump = Math.max(bump, hard ? 1 : .45);
    bodyOf(ex.def, 1.38); spark.position.set(tmp.x - away * .18, Math.max(.45, Math.min(1.5, ex.up)), tmp.z + .25);
    spark.material.color.set(hard ? SUN : 0xdfe8ff).multiplyScalar(1.6); sparkK = hard ? .7 : .45; spark.visible = true;
  }
  // The one struck at gets out of the way: ducks back under a high one, steps back out of a low one.
  function evade(ex, T) {
    const n = ex.def, b = body[n], low = ex.up < .95, k = low ? '' : answer(n, 'dodge', T), c = k ? ctx.travel(n, k) : null;
    b.fast = T + .6;
    if (c) { carry(n, k, c, -1, 1, false); b.goal = keep(n, at(n) + fwd(n) * ALONG * (c.end - b.walk.f0)); return; }
    if (!k && !b.back && !b.walk && T >= b.stun && stride(n, T, -.45, .1)) { b.goal = at(n) + fwd(n) * b.walk.c.end * ALONG; return; }
    if (b.walk) return;                                                                      // already on their way out of it
    if (!k) { b.to = low ? .12 : .32; b.hold = ex.tHit + .25; }                                // nothing to do it with: they lean out of it,
    ctx.settle(n); const p = at(n); b.goal = keep(n, p - fwd(n) * .45); b.slide = b.goal - p;                 // and are moved back
  }
  function finish(T) {
    const ex = sp.ex, s = ctx.slots[ex.att];
    sp.ex = null; sp.roamAt = T + rnd(.2, .9);
    if (ex.more) { sp.force = ex.att; sp.chain = true; sp.next = T; return; }                         // one more from the same side, out of this one
    ctx.settle(ex.att);                                                                            // they stay where the strike carried them
    if (s && !s.react) ctx.play(ex.att, 'idle', .3);
    if ((ex.out === 'dodge' || ex.out === 'miss') && Math.random() < .6) { sp.force = ex.def; sp.next = T + .1; }      // a miss is answered at once
    else if (Math.abs(middle()) > .3) { sp.next = T + rnd(.9, 1.5); roam(T); }                     // off to one side: they step back to the middle first
    else sp.next = T + rnd(.3, 1.3);
  }
  function act(T, d) {
    const live = sp.on && !ko && ready() && !(enter && T - enter.t < 2.2), ex = sp.ex;
    if (!live) {
      sp.ex = null; sp.force = ''; sp.chain = false;
      if (!ko) { body.l.goal = body.r.goal = 0; sp.next = Math.max(sp.next, T + .9); }   // back to their corners (a knockout is played out where they stand)
    } else if (ex) {
      if (!ex.phase) {
        // the striker walks up, a step at a time, for as long as the strike would fall short from where they stand
        const a = body[ex.att];
        if (T > ex.t && !a.walk) {
          const need = Math.abs(xOf(ex.def) - xOf(ex.att)) - ex.want;
          a.goal = keep(ex.att, at(ex.att) + fwd(ex.att) * need);
          if (!pick(ex.att, (a.goal - at(ex.att)) * fwd(ex.att)) || T > ex.t + 2.6) launch(T);
        }
      }
      else {
        const b = body[ex.def];
        if (!ex.braced && (ex.out === 'block' || ex.out === 'dodge') && T >= ex.tHit - (ex.out === 'dodge' ? .36 : .3)) {
          ex.braced = true;
          if (ex.out === 'dodge') evade(ex, T);
          else if (!answer(ex.def, 'block', T)) { b.to = -.14; b.hold = ex.tHit + .2; }
        }
        if (!ex.landed && T >= ex.tHit) { ex.landed = true; land(ex, T); }
        if (T >= ex.tEnd) finish(T);
      }
    } else {
      if (T >= sp.roamAt) roam(T);   // they keep moving: a step in, a step out, a little to one side of the ring and the other
      if (T >= sp.next) begin(T);
    }
    for (const n of ['l', 'r']) {
      const s = ctx.slots[n], b = body[n]; if (!s) continue;
      const w = b.walk, free = !!s.model && !s.react && !s.strike;
      if (w) {
        if (s.cur !== w.a || !free) b.walk = null;   // something else took over (a strike, a hit, a result): they stay where the step got them
        else if (w.a.time >= Math.min(w.c.to + .03, w.c.len - .02)) { b.walk = null; if (w.step && !stride(n, T)) ctx.play(n, 'idle', .22); }   // it is done: the next step, if there is still some way to go
      } else if (b.slide) { const v = Math.max(-2.4 * d, Math.min(2.4 * d, b.slide)); s.shove = at(n) + v; b.slide = Math.abs(b.slide - v) < 1e-4 ? 0 : b.slide - v; }
      else if (s.model && !stepsOf(n).length) { const v = (T < b.fast ? 2.4 : .5) * d; s.shove = at(n) + Math.max(-v, Math.min(v, b.goal - at(n))); }   // a model with no steps is moved as it stands
      else if (free && !b.back && T >= b.stun && s.cur === s.acts.idle) stride(n, T);
      if (b.back && T >= b.back) { b.back = 0; if (!s.react && s.model && !(b.walk && b.walk.step) && !(sp.ex && sp.ex.att === n && sp.ex.phase)) ctx.play(n, 'idle', .25); }
      if (T > b.hold) b.to = 0;
      b.vel += ((b.to - b.lean) * 120 - b.vel * 14) * d; b.lean += b.vel * d;
      b.yv += (-b.yaw * 90 - b.yv * 11) * d; b.yaw += b.yv * d;
    }
  }
  // Called for each fighter once their move has been moved on for the picture.
  // A body that has no move of its own for being hit leans away from it, and its head turns: on top of whatever
  // move is playing, and measured in the room, so it works whichever way the model's bones lie.
  const AXZ = V(0, 0, 1), AXY = V(0, 1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const turnBone = (bone, axis, ang) => { bone.parent.getWorldQuaternion(qa); qb.setFromAxisAngle(axis, ang); bone.quaternion.premultiply(qa.clone().invert().multiply(qb).multiply(qa)); };
  function bend(s) {
    const b = body[s.name]; if (!b) return;
    // a fighter who is stepping stands where the step has carried them: read here, after the step has been moved on
    // for this picture, so that the floor and the feet agree
    const w = b.walk; if (w && s.cur === w.a) s.shove = w.from + fwd(s.name) * ALONG * (w.c.at(w.a.time) - w.f0);
    if (Math.abs(b.lean) < .003 && Math.abs(b.yaw) < .003) return;
    let f = s.model.userData.bend;
    if (!f) { f = s.model.userData.bend = {}; s.model.traverse(o => { if (o.isBone && !f.spine && /spine/i.test(o.name)) f.spine = o; }); }   // the first spine bone met is the lowest
    const sd = s.name === 'l' ? 1 : -1;
    if (f.spine) turnBone(f.spine, AXZ, b.lean * sd);
    if (s.head) { turnBone(s.head, AXZ, b.lean * .4 * sd); turnBone(s.head, AXY, -b.yaw * sd); }
  }

  // Each picture, once the fighters stand where they stand: how hot and how hurt each one looks (fx.js), and the
  // light of a fighter who burns, which falls on the other one and on the ring.
  function wear(n, d, wall) {
    const s = ctx.slots[n], f = fx[n];
    wearFx(f, s, d, wall, { gain: 1.7 });
    f.light.intensity = f.heat > .05 ? f.heat * (1 + .25 * Math.sin(wall * 11.3) + .15 * Math.sin(wall * 17.7)) : 0;
    if (s && s.model && s.hips) f.light.position.set(f.flames.position.x + fwd(n) * .25, 1.1, f.flames.position.z + .9);
  }

  // The camera: a slow walk around the front of the ring; a look at a fighter who walks in; while the two spar it
  // follows them, and now and then cuts to the ringside or looks down from above; and for a result a close shot of
  // the strike, the fall, and then the winner from below.
  function direct(T, d) {
    const cam = ctx.cam, wide = Math.max(1, Math.min(1.3, 1.6 / cam.aspect));   // a tall window stands further back
    let k = 2.2;
    if (ko) {
      const u = T - ko.t, c = ko.cam, m = ko.mid, wx = ctx.slots[ko.w] ? ctx.slots[ko.w].g.position.x : 0;
      if (u >= ko.until) { ko = null; ctx.setSpeed(1); drawWall(''); tell('over'); }
      else if (u < ko.hit + .3) {
        const p = ease(u / Math.max(.2, ko.hit));
        wantP.set(m + c * (1.5 - .5 * p), 1.32, (3.9 - .7 * p) * wide); wantL.set(m, 1.12, 0); k = 5;
        ctx.setSpeed(ko.hit > 0 && u > ko.hit - .17 && u < ko.hit + .13 ? SLOW : 1);
      } else if (u < Math.max(ko.len + .7, ko.hit + 1.6)) {
        ctx.setSpeed(1);
        bodyOf(ko.l, 1); wantL.set(m + (tmp.x - m) * .75, Math.max(.75, tmp.y), 0); wantP.set(m + c * 2.1, 1.05, 4.7 * wide); k = 2.6;
      } else {
        if (!ko.hero) { ko.hero = T; cut = true; cheer = 1; drawWall(ko.w); tell('cheer', { w: ko.w }); }
        const a = (T - ko.hero) * .22 * -Math.sign(wx || 1);
        wantP.set(wx * .35 + Math.sin(a) * 3.5, .6, Math.cos(a) * 3.5 * wide); wantL.set(wx, 1.3, 0); k = 3;
      }
    }
    if (!ko) {
      if (enter && T - enter.t < 2.4) { const x = enter.name === 'l' ? -1 : 1; wantP.set(x * 1.9, 1.35, 4.5 * wide); wantL.set(x * .55, 1.08, 0); k = 2.6; }
      else if (sp.on && ready()) {
        const m = (ctx.slots.l.g.position.x + ctx.slots.r.g.position.x) / 2;
        if (T > sp.cutAt && !sp.ex) {
          sp.seq++; sp.shot = sp.seq % 2 ? 0 : sp.seq % 4 ? 1 : 2; sp.side = Math.random() < .5 ? -1 : 1;
          sp.cutAt = T + (sp.shot ? rnd(4, 6) : rnd(8, 13)); cut = true;
        }
        if (sp.shot === 1) { wantP.set(m + sp.side * 2.9, .8, 3.3 * wide); wantL.set(m - sp.side * .2, 1.12, 0); }        // from the ringside, low
        else if (sp.shot === 2) { wantP.set(m * .6 + sp.side * 1.2, 3.1, 5.3 * wide); wantL.set(m, .95, 0); }           // from above
        else { const a = Math.sin(T * .16) * .5; wantP.set(m * .7 + Math.sin(a) * 5 * wide, 1.45 + Math.sin(T * .17) * .12, Math.cos(a) * 5 * wide); wantL.set(m, 1.08, 0); }
        k = 3;
      }
      else { const a = Math.sin(T * .11) * .42; wantP.set(Math.sin(a) * 5.6 * wide, 1.5 + Math.sin(T * .17) * .14, Math.cos(a) * 5.6 * wide); wantL.set(0, 1.05, 0); }
    }
    const f = cut ? 1 : 1 - Math.exp(-d * k); cut = false;
    cam.position.lerp(wantP, f); look.lerp(wantL, f);
    if (jolt > 0) { const j = jolt * .07; cam.position.x += (Math.random() - .5) * j; cam.position.y += (Math.random() - .5) * j; }
    cam.lookAt(look);
  }

  const hooks = {
    apart: .9, turn: TURN, gap: .1, fwd: .85, back: .3, reach: .45, ease: .2, hold: 4.4,   // fwd, back: the most a strike carries the striker at a result; reach, ease: while sparring
    init(c) { ctx = c; build(); },
    layout(w, h) {
      if (!composer) return;
      const pr = ctx.R.getPixelRatio();
      composer.setSize(w, h); bloom.resolution.set(w * pr, h * pr);
      mirror.getRenderTarget().setSize(Math.round(w * pr), Math.round(h * pr));
      twinkle.scale.value = h * pr / (2 * Math.tan(ctx.cam.fov * Math.PI / 360));
    },
    act, bend,
    frame(T) {
      const wall = performance.now() / 1000, d = Math.min(.1, lastWall ? wall - lastWall : .016); lastWall = wall;
      flash = Math.max(0, flash - d * 3.2); jolt = Math.max(0, jolt - d * 2.4); bump = Math.max(0, bump - d * 1.6);
      cheer = ko && ko.hero ? 1 : Math.max(0, cheer - d * .45);
      // the hall is livelier the more there is at stake in the fight, and for a fighter who burns
      buzz += ((sp.on && !ko && ready() ? .2 + .22 * stakes + .12 * Math.max(fx.l.heat, fx.r.heat) : .03) - buzz) * Math.min(1, d * 1.5);
      direct(T, d);
      wear('l', d, wall); wear('r', d, wall);
      twinkle.time.value = wall; twinkle.boost.value = Math.min(.5, flash * .5 + cheer * .35);
      crowdU.time.value = wall; crowdU.cheer.value = cheer; crowdU.bump.value = bump; crowdU.buzz.value = buzz; crowdU.flash.value = flash;
      if (ko && ko.hero) crowdU.fans.value = ko.w === 'l' ? -1 : 1; else if (cheer <= 0) crowdU.fans.value = 0;
      bloom.strength = .5 + flash * .5; ctx.R.toneMappingExposure = 1.1 + flash * .25;
      for (const b of beams) { const u = b.userData, a = wall * .23 + u.sway; tmp.set(u.to.x + Math.sin(a) * 1.3, 0, u.to.z + Math.cos(a * 1.3) * 1.1).sub(b.position).normalize(); b.quaternion.setFromUnitVectors(V(0, -1, 0), tmp); b.material.opacity = .08 + cheer * .06; }
      for (const n of ['l', 'r']) rim[n].intensity = RIM * (ko && ko.hero && ko.w === n ? 2 : 1) + (enter && enter.name === n ? Math.max(0, 1 - (T - enter.t) / 1.6) * RIM * 3 : 0);
      if (spark.visible) { const u = 1 - flash; spark.scale.setScalar((.25 + u * .9) * sparkK); spark.material.opacity = flash * .8; if (flash <= 0) spark.visible = false; }
    },
    render() { composer.render(); },
    event(kind, d) {
      const T = ctx.now(), S = ctx.slots;
      if (kind === 'ko') {
        // a result: whatever the two were doing ends here, and the knockout is played out where they stand
        sp.ex = null; sp.force = ''; sp.chain = false;
        for (const n of ['l', 'r']) { const b = body[n]; b.goal = S[n] ? S[n].shove || 0 : 0; b.back = 0; b.stun = 0; b.to = 0; b.fast = 0; b.slide = 0; b.walk = null; }
        const mid = S.l && S.r ? (ctx.base(S.l) + ctx.base(S.r)) / 2 : 0;
        ko = { t: T, w: d.w, l: d.l, hit: d.hit, len: d.len, until: d.until, cam: shots++ % 2 ? -1 : 1, hero: 0, there: d.there, mid };
        enter = null; cut = true; bump = 1; tell('ko', { w: d.w, l: d.l });
        if (!d.hit) { flash = .6; cheer = 1; }
      } else if (kind === 'hit') {
        flash = 1; jolt = 1; bump = 1;
        if (ko) { bodyOf(ko.l, 1.42); spark.position.set(tmp.x + fwd(ko.l) * .2, Math.max(1, tmp.y), tmp.z + .25); spark.material.color.set(SUN).multiplyScalar(1.6); sparkK = 1; spark.visible = true; }
        tell('hit', ko ? { w: ko.w, l: ko.l } : {});
      } else if (kind === 'enter') {
        Object.assign(body[d.name] || {}, mk());
        if (d.id && said[d.name] !== d.id && T > 1 && !ko) { enter = { t: T, name: d.name }; sp.next = Math.max(sp.next, T + 2.6); }
        said[d.name] = d.id;
      }
    },
    dispose() {
      wallTex = null;
      for (const o of own) { ctx.scene.remove(o); o.traverse && o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
      if (mirror) mirror.dispose();
      if (composer) composer.dispose();
    }
  };

  const stage = createStage(canvas, { mode: 'duel', arena: hooks, onLost: opt.onLost });
  // spar(true): a match is on, and the two fight it out until the result comes in. spar(false): they stand in their corners.
  stage.spar = on => { on = !!on; if (on && !sp.on) { sp.next = ctx.now() + 1.2; sp.cutAt = ctx.now() + rnd(6, 10); } sp.on = on; };
  // stakes(k): how much is at stake in the fight that is on, 0 to 1 (a tie-breaker, a nemesis, a streak on the line).
  stage.stakes = k => { stakes = Math.max(0, Math.min(1, +k || 0)); };
  return stage;
}
