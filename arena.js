// The arena screen: the night on a big screen (a PC or a TV next to the game), drawn with what a desktop graphics
// card can do and a phone cannot: real shadows, a mirror floor, glow, a crowd, moving cameras and slow motion.
// It wraps the duel stage of fighter3d.js, which still owns the fighters and their moves; this file builds the room
// around them, has the two fight while a match is on, and directs the camera. The fight is the fighting game itself
// (game/engine.js): the two fight freely, nobody can win it, and the result still comes from the phones; then the winner
// ends it with their super. Loaded only when the arena is opened.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createStage } from './fighter3d.js';
import { newFx, wearFx } from './fx.js';
import { createEngine, FIGHTERS as GAME } from './game/engine.js';
import { Effects } from './game/fx.js';
import { createSound } from './game/sound.js';
import { open } from './vault.js';

const RING = 3.2;                   // radius of the ring, in metres
const TURN = 1.25;                  // how far a fighter is turned from facing the camera towards the other one
const RIM = 260;                    // strength of the coloured light behind each corner
const SLOW = .25;                   // how fast time runs as a fight is decided
const G = './game/';                 // the game's files: moves, effects, films, sounds, the fighters' home stages
const FONT = 'Anton,Karantina,Impact,sans-serif';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const rnd = (a, b) => a + Math.random() * (b - a);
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
    x.fillStyle = 'rgba(9,10,14,.8)'; x.beginPath(); x.arc(m, m, 350, 0, 7); x.fill(); ring(350, 10, '#e6b52e'); ring(322, 3, 'rgba(230,181,46,.5)');
    x.fillStyle = '#e6b52e'; x.font = '400 168px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('FIGHT', m, m - 88); x.fillText('NIGHT', m, m + 96);
  });
}
function beamTex() {
  return canvasTex(8, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
}
// The walls: slate brick, darker toward the floor and the ceiling, with one lamp and its pool of light per repeat.
function brickTex() {
  return canvasTex(1024, 1024, (x, w, h) => {
    let sd = 11; const rand = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    x.fillStyle = '#090a0c'; x.fillRect(0, 0, w, h);
    const bw = 64, bh = 26;
    for (let j = 0; j * bh < h; j++) for (let i = -1; i * bw < w; i++) { const v = .55 + rand() * .6; x.fillStyle = `rgb(${32 * v | 0},${36 * v | 0},${46 * v | 0})`; const at = i * bw + (j % 2) * bw / 2; x.fillRect(at + 2, j * bh + 2, bw - 4, bh - 4); if (i < 0) x.fillRect(at + w + 2, j * bh + 2, bw - 4, bh - 4); }
    const dark = x.createLinearGradient(0, 0, 0, h); dark.addColorStop(0, 'rgba(0,0,0,.96)'); dark.addColorStop(.3, 'rgba(0,0,0,.6)'); dark.addColorStop(.65, 'rgba(0,0,0,.66)'); dark.addColorStop(1, 'rgba(0,0,0,.93)'); x.fillStyle = dark; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    const lamp = x.createRadialGradient(w / 2, h * .36, 4, w / 2, h * .5, h * .42); lamp.addColorStop(0, 'rgba(255,226,170,.55)'); lamp.addColorStop(.12, 'rgba(140,156,190,.26)'); lamp.addColorStop(1, 'rgba(20,28,50,0)'); x.fillStyle = lamp; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#15161a'; x.fillRect(w / 2 - 34, h * .325, 68, 12); x.fillStyle = '#ffe0b0'; x.fillRect(w / 2 - 26, h * .337, 52, 8);
  });
}
// The lit boards between the floor and the first row: the night's name, all the way round.
function boardTex() {
  return canvasTex(1024, 128, (x, w, h) => {
    x.fillStyle = '#06070b'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#e6b52e'; x.font = '400 86px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('FIGHT NIGHT', w * .5, h * .56);
    x.fillRect(0, 6, w, 5); x.fillRect(0, h - 11, w, 5);
    for (const u of [.06, .94]) { x.beginPath(); x.arc(w * u, h * .5, 13, 0, 7); x.fill(); }
  });
}

// The people around the ring: groups of seven, each a curved strip that faces the ring and shows one sheet of 24 pictures
// (game/crowd: 0-8 they watch, 9-14 the arms go up, 15-23 they cheer). The light comes from the ring: faces and shoulders
// catch some, in their corner's colour toward the sides, the back rows and the legs stay in the dark. A strike that lands
// lights them up for a moment.
const PEOPLE_VS = `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PEOPLE_FS = `
uniform sampler2D map; uniform vec3 cell; uniform float flip; uniform float flash; uniform float fogD; uniform float row;
varying vec2 vUv; varying vec3 vW;
vec4 at(float f) { vec2 u = vec2(flip > .5 ? 1. - vUv.x : vUv.x, clamp(vUv.y, .004, .996)); return texture2D(map, vec2((mod(f, 4.) + clamp(u.x, .003, .997)) / 4., 1. - (floor(f / 4.) + 1. - u.y) / 6.)); }
void main() {
  vec4 a = at(cell.x), b = at(cell.y); float al = mix(a.a, b.a, cell.z); if (al < .35) discard;
  vec3 c = mix(a.rgb * a.a, b.rgb * b.a, cell.z) / max(al, .01);
  float legs = smoothstep(.0, .42, vUv.y), side = smoothstep(-6., 6., vW.x), far = 1. - row * .24;
  vec3 tint = mix(vec3(.62, .78, 1.25), vec3(1.25, .74, .62), side);
  c *= mix(vec3(1.05, .95, .85), tint, .6) * far * (.04 + .96 * legs) * (.21 + flash * .34);
  float d = length(cameraPosition - vW); gl_FragColor = vec4(mix(vec3(.0012, .0014, .003), c, exp(-fogD * fogD * d * d)), 1.);
}`;

// What the night has done to a fighter shows on the fighter: fire for a run of wins, bruises for the losses. That is
// fx.js, which the phones use as well. Here the fire also lights the ring and whoever stands near.
export function createArena(canvas, opt = {}) {
  let ctx = null, composer = null, bloom = null, mirror = null, wallTex = null;
  let K = null, enter = null, flash = 0, jolt = 0, cheer = 0, bump = 0, buzz = 0, lastWall = 0, cut = true, stakes = 0;
  const fx = { l: { heat: 0, hot: 0, flames: null, light: null }, r: { heat: 0, hot: 0, flames: null, light: null } };
  const said = {};
  const own = [], twinkle = { time: { value: 0 }, boost: { value: 0 }, scale: { value: 1000 } }, rim = { l: null, r: null }, beams = [];
  const crowdU = { flash: { value: 0 }, fogD: { value: .028 } }, groups = [], mood = { fans: 0 };   // fans: the winner's side of the room, -1 blue .. 1 red
  // what the people do: they watch, and as it gets loud the arms go up, group by group, each in their own time
  function people(d) {
    for (const g of groups) {
      const mine = !mood.fans || g.side * mood.fans > .1 ? 1 : .25; g.lone -= d * (.4 + buzz); if (g.lone < -1.6) g.lone = 9 + Math.random() * 26;
      const e = cheer * mine + bump * (.25 + .7 * g.seed) + (g.lone < 0 ? .7 : 0), want = e > .5 + g.seed * .12 ? 1 : 0;
      g.up = Math.max(0, Math.min(1, g.up + (want ? d * (2.6 + g.seed) : -d * 1.5)));
      g.at += d * (g.up > .98 ? 11 + g.seed * 4 : 4.5 + g.seed * 2 + buzz * 3);
      let f; if (g.up > .98) { const p = g.at % 16; f = 15 + (p < 8 ? p : 16 - p); } else if (g.up > .02) f = 8.5 + g.up * 6.5; else { const p = g.at % 16; f = p < 8 ? p : 16 - p; }
      g.u.cell.value.set(Math.floor(f), Math.min(23, Math.floor(f) + 1), f % 1);
    }
  }
  const GLOW = { fire: 0xff7a2a, shadow: 0x9a5cff, thunder: 0x5aa8ff, gold: 0xffb52e }, tint = new THREE.Color(), night = {}, eyeAt = V(0, 1.6, 6);   // night: what darkens the room for a film
  const look = V(0, 1.05, 0), wantP = V(0, 1.6, 6), wantL = V(0, 1.05, 0), tmp = V(0, 0, 0);
  const add = o => { ctx.scene.add(o); own.push(o); return o; };
  const tell = (kind, d) => { if (opt.onEvent) try { opt.onEvent(kind, d || {}); } catch (e) {} };

  function build() {
    const { R, scene, cam, hemi, sun } = ctx;
    begin();
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
    scene.background = new THREE.Color(0x04050a); scene.fog = new THREE.FogExp2(0x04050a, .028);
    scene.environmentIntensity = .5; hemi.intensity = .22; sun.intensity = 0;
    cam.fov = 30; cam.near = .2; cam.far = 140;

    // lights: one white key light that casts the shadows, and a rim light in each corner's colour
    const key = new THREE.SpotLight(0xfff0dc, 230, 40, .5, .7, 2);
    key.position.set(3.6, 7.6, 3.6); key.target.position.set(0, .9, 0); key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096); key.shadow.camera.near = 4; key.shadow.camera.far = 16; key.shadow.bias = -.0005; key.shadow.normalBias = .02;
    add(key); add(key.target); night.key = key;
    const rimOf = (col, x) => { const s = new THREE.SpotLight(col, RIM, 30, .55, .8, 2); s.position.set(x, 5.2, -4.6); s.target.position.set(x * .12, 1.1, 0); add(s); add(s.target); return s; };
    rim.l = rimOf(0x3f80ff, -5.2); rim.r = rimOf(0xff4a38, 5.2);
    const fill = night.fill = new THREE.PointLight(0xffe6c4, 18, 12, 2); fill.position.set(0, 1.4, 4.2); add(fill);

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
      m.rotation.x = Math.PI / 2; g.add(m); g.rotation.y = turn; g.position.y = -.02; add(g); (night.edges ||= []).push([m.material, m.material.color.clone()]);
    };
    edge(0x2f6dff, -Math.PI / 2); edge(0xff3b2b, Math.PI / 2);
    const floor = add(new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0x06070b, roughness: .4, metalness: .6, envMapIntensity: .25 })));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -.7;

    // the big screen behind the ring, on a frame
    wallTex = canvasTex(2048, 512, () => {}); wallTex.anisotropy = 8;
    const wall = add(new THREE.Mesh(new THREE.PlaneGeometry(10.4, 2.6), new THREE.MeshBasicMaterial({ map: wallTex, toneMapped: false })));
    wall.position.set(0, 3.45, -9.6);
    const steel = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: .4, metalness: .9, envMapIntensity: .3 });
    for (const [w, h, x, y] of [[10.9, .14, 0, 4.82], [10.9, .14, 0, 2.08], [.14, 5.6, -5.4, 2.05], [.14, 5.6, 5.4, 2.05]]) { const b = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, .14), steel)); b.position.set(x, y, -9.65); }
    drawWall('');

    crowd();
    // the dark the super's film comes out of: a black dome and a black floor that close around the two
    const black = () => new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, side: THREE.DoubleSide, fog: false, toneMapped: false, depthWrite: false });
    night.dome = add(new THREE.Mesh(new THREE.SphereGeometry(6.3, 32, 20), black())); night.floor = add(new THREE.Mesh(new THREE.CircleGeometry(6.28, 64), black())); night.floor.rotation.x = -Math.PI / 2; night.floor.position.y = .009;
    night.dome.renderOrder = 3; night.floor.renderOrder = 4; night.dome.visible = night.floor.visible = false;

    // beams of light through the haze, from the rig above
    const bt = beamTex();
    for (const [x, z, c] of [[-4.6, -3.4, 0x4a86ff], [4.6, -3.4, 0xff5040], [-3.2, 3.6, 0xffffff], [3.2, 3.6, 0xffffff]]) {
      const geo = new THREE.ConeGeometry(1.15, 6.6, 40, 1, true); geo.translate(0, -3.3, 0);
      const b = add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, map: bt, transparent: true, opacity: .07, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })));
      b.position.set(x * 1.15, 5.75, z * 1.15); b.userData = { to: V(x * .1, 0, z * .1), sway: beams.length * 1.7 }; beams.push(b);
      const lamp = add(new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(5), toneMapped: false }))); lamp.position.copy(b.position);
    }
    // a fighter on a run of wins burns: flames that climb them (fx.js), and their light
    for (const n of ['l', 'r']) {
      const f = Object.assign(fx[n], newFx(twinkle.scale, 280));
      add(f.flames); f.light = add(new THREE.PointLight(0xff7a1f, 0, 5, 2));
    }
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(R, rt); composer.setPixelRatio(R.getPixelRatio());
    composer.addPass(new RenderPass(scene, cam));
    bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .75, .92); composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // The room around the ring: a small fight club under the city. Lit boards, brick walls with a few lamps, pipes under the
  // ceiling, and standing around the ring 27 groups of seven people in three staggered rows.
  function crowd() {
    const R0 = 7.15, RUN = .82, Y0 = -.7, WALL_R = 11.2, HIGH = 6.6;
    let sd = 7; const rand = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const bt = boardTex(); bt.wrapS = THREE.RepeatWrapping; bt.repeat.x = -7; bt.anisotropy = 8;   // seen from inside: turned round to read
    const boards = add(new THREE.Mesh(new THREE.CylinderGeometry(R0 - .6, R0 - .6, .7, 128, 1, true), new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide, toneMapped: false, color: 0xb0b0b0 })));
    boards.position.y = -.35;
    const brick = brickTex(); brick.wrapS = THREE.RepeatWrapping; brick.repeat.x = 8; brick.anisotropy = 4;
    const room = add(new THREE.Mesh(new THREE.CylinderGeometry(WALL_R, WALL_R, HIGH, 64, 1, true), new THREE.MeshBasicMaterial({ map: brick, side: THREE.BackSide, fog: false })));
    room.position.y = Y0 + HIGH / 2;
    const top = add(new THREE.Mesh(new THREE.CircleGeometry(WALL_R, 48), new THREE.MeshBasicMaterial({ color: 0x050608, fog: false }))); top.rotation.x = Math.PI / 2; top.position.y = Y0 + HIGH;
    const pipe = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: .5, metalness: .8, envMapIntensity: .35 });
    for (const [x, r] of [[-5.2, .09], [-4.8, .05], [3.9, .11], [5.6, .06]]) { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 20, 10), pipe)); m.rotation.x = Math.PI / 2; m.position.set(x, Y0 + HIGH - .35 - r, 0); }
    for (const z of [-5, 0, 5]) { const m = add(new THREE.Mesh(new THREE.BoxGeometry(21, .28, .2), pipe)); m.position.set(0, Y0 + HIGH - .16, z); }

    const lightsAt = [], seeds = [], sheets = [1, 2, 3].map(n => { const t = new THREE.TextureLoader().load(`${G}crowd/people_${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; });
    const WIDE = 3.3, TALL = WIDE * 311 / 640, FROM = Y0 + .6; let order = 0;   // one group: metres across, down to the thighs
    for (let k = 0; k < 3; k++) {
      const r = R0 + k * RUN, arc = WIDE / r, n = 9;
      const geo = new THREE.CylinderGeometry(r, r, TALL, 10, 1, true, -arc / 2, arc);
      for (let i = 0; i < n; i++) {
        const u = { map: { value: sheets[(order * 2 + k) % 3] }, cell: { value: V(0, 1, 0) }, flip: { value: (order + k) % 2 }, flash: crowdU.flash, fogD: crowdU.fogD, row: { value: k } }; order++;
        const a = (i + k / 3 + (rand() - .5) * .16) / n * Math.PI * 2, m = add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: PEOPLE_VS, fragmentShader: PEOPLE_FS, side: THREE.BackSide })));
        m.rotation.y = a; m.position.y = FROM + TALL / 2 + (rand() - .5) * .08 + k * .06; m.frustumCulled = false;
        groups.push({ u, side: Math.sin(a), seed: rand(), at: rand() * 8, up: 0, lone: 4 + rand() * 20 });
        if (rand() < .5) { const b = a + (rand() - .5) * arc * .8; lightsAt.push(Math.sin(b) * (r - .12), FROM + 1.0, Math.cos(b) * (r - .12)); seeds.push(rand()); }
      }
    }
    // cameras going off among them
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(lightsAt, 3)); pg.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));
    add(new THREE.Points(pg, new THREE.ShaderMaterial({
      uniforms: twinkle, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float seed; uniform float time; uniform float boost; uniform float scale; varying float a; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float w = sin(time * (.7 + seed * 2.3) + seed * 61.); a = clamp(smoothstep(.8 - boost, 1., w) + boost * .6, 0., 1.); gl_PointSize = (.06 + .05 * seed) * (.4 + a) * scale / -mv.z; }',
      fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float g = smoothstep(1., 0., d); gl_FragColor = vec4(vec3(1.7, 1.85, 2.2) * g * g, g * a); }'
    })));
  }

  // The screen behind the ring: each fighter's home ground on their side, in their corner's colour, and all of the
  // winner's colour while they celebrate. It carries no words: those are in the scoreboard that lies over the picture.
  const home = {}, shown = { l: '', r: '' };
  function homeOf(n, id) {
    const k = (GAME[id] || {}).stage || ''; if (shown[n] === k) return; shown[n] = k;
    if (k && !home[k]) { const im = home[k] = new Image(); im.onload = () => drawWall(K && K.hero ? K.w : ''); im.src = G + 'stages/' + k + '.jpg'; }
    drawWall(K && K.hero ? K.w : '');
  }
  function drawWall(win) {
    if (!wallTex) return;
    const c = wallTex.image, x = c.getContext('2d'), w = c.width, h = c.height;
    const wash = (x0, x1, col) => { const g = x.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), h); };
    x.fillStyle = '#05060a'; x.fillRect(0, 0, w, h);
    const put = (n, x0, wd) => { const im = home[shown[n]]; if (!im || !im.naturalWidth) return; const k = Math.max(wd / im.naturalWidth, h * 1.25 / im.naturalHeight), sw = wd / k, sh = h / k; x.globalAlpha = .8; x.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) * .3, sw, sh, x0, 0, wd, h); x.globalAlpha = 1; };
    if (win) { put(win, 0, w); x.fillStyle = win === 'l' ? 'rgba(29,88,207,.55)' : 'rgba(212,42,31,.55)'; x.fillRect(0, 0, w, h); }
    else { put('l', 0, w / 2); put('r', w / 2, w / 2); wash(0, w * .5, 'rgba(29,88,207,.7)'); wash(w, w * .5, 'rgba(212,42,31,.7)'); x.fillStyle = 'rgba(0,0,0,.8)'; x.fillRect(w / 2 - 5, 0, 10, h); }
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

  // ---- the fight ----
  // While a match is on the two fight: the fighting game's own computer players, at their best, with every move, grab,
  // counter, special and super of the game. Nobody can be knocked out, and nothing is decided here. When the result comes
  // in, both finish what they are doing, and the winner ends it with their super: its film where there is one, the fall,
  // and the winner's celebration. With no match on they stand in their corners.
  const sp = { on: false, seq: 0, shot: 0, side: 1, cutAt: 0 }, sound = createSound(G);
  let E = null, gfx = null, acc = 0, film = null, posed = 0;
  const pair = { l: null, r: null }, want = {};   // the fighters of the game who stand in the ring; want: who comes next, while a knockout plays
  const other = n => n === 'l' ? 'r' : 'l', name = f => f.slot ? 'r' : 'l';
  const ready = () => !!(E && pair.l && pair.r);
  const jump = (f, j, b) => { flash = Math.max(flash, f); jolt = Math.max(jolt, j); bump = Math.max(bump, b); };
  function begin() {
    gfx = new Effects(ctx.scene, '', G);
    E = createEngine({
      scene: ctx.scene, fx: gfx, opt: { wall: RING - .75, moves: G + 'moves.json', receive: true },
      on: {
        play: sound.play, voice: sound.voice, roar() { sound.roar(); bump = 1; }, flash(a) { flash = Math.max(flash, a); },
        hit(f, o, A) { const big = !A || A.heavy; jump(big ? .3 : .12, big ? .45 : .12, big ? 1 : .4); },
        film: (f, o) => filmReady(f, o), cine: (f, o, done) => show(f, o, done),
        ko(f, o) { if (!K) return; K.hit = ctx.now(); cut = true; if (E.game.cam.film) jump(.1, .15, 1); else jump(1, 1, 1); tell('hit', { w: K.w, l: K.l }); },
        cheer() { if (!K) return; K.hero = ctx.now(); cut = true; cheer = 1; drawWall(K.w); tell('cheer', { w: K.w }); },
        over() { over(); }
      }
    });
    E.loadMoves().then(meet).catch(() => {});
  }
  // both corners have their model: they become the game's fighters, on the bodies that stand there
  function meet() {
    if (!E || K) return;
    const s = ['l', 'r'].map(n => ctx.slots[n]);
    if (!s.every(x => x && x.model && x.gltf && x.spec && GAME[x.spec.id])) return;
    E.loadMoves().then(() => {
      if (K || !s.every(x => x.model)) return;
      const f = s.map((x, i) => { x.pose.scale.setScalar(1); x.pose.position.set(0, 0, 0); const b = E.makeBody(x.gltf, x.spec.id, { root: x.model, group: x.g }); x.driven = true; return E.newFighter(i, x.spec.id, b, true); });
      pair.l = f[0]; pair.r = f[1]; fetchFilm(f[0].id, f[1].id); fetchFilm(f[1].id, f[0].id); E.exhibit(f[0], f[1]); E.game.quiet = !sp.on; acc = 0; cut = true;
    }).catch(() => {});
  }
  function part() { for (const n of ['l', 'r']) { pair[n] = null; if (ctx.slots[n]) ctx.slots[n].driven = false; } if (E) E.game.on = false; }
  // a result came in
  function decide(w) {
    const l = other(w);
    K = { t: ctx.now(), w, l, hit: 0, hero: 0 }; enter = null; tell('ko', { w, l });
    if (ready()) { E.game.quiet = false; E.game.result = { w: w === 'l' ? 0 : 1 }; return; }
    // no model in one of the corners: the result is shown without a fight
    K.hit = K.hero = ctx.now(); cut = true; jump(1, 1, 1); cheer = 1; drawWall(w); tell('hit', { w, l }); setTimeout(() => { if (K) tell('cheer', { w }); }, 900); setTimeout(over, 4200);
  }
  function over() {
    if (!K) return; K = null; drawWall(''); cut = true;
    for (const n of ['l', 'r']) if (n in want) { const v = want[n]; delete want[n]; stage0.set(n, v); }
    if (ready()) { E.exhibit(pair.l, pair.r); E.game.quiet = !sp.on; } else meet();
    tell('over');
  }
  // The film of a super, over the picture: who does it to whom. It is fetched as soon as the two have met, and its first
  // picture is ready when the game swings into it. Without one the game plays its own flurry.
  const reel = {};
  function fetchFilm(a, b) {
    const k = a + '_' + b; if (a === b || reel[k]) return; const r = reel[k] = { ok: false }, src = `${G}cine/super_${k}`;
    Promise.all([open(src + '.mp4', 'video/mp4'), open(src + '.m4a', 'audio/mp4')]).then(([v, m]) => {
      const el = document.createElement('video'); el.className = 'ar-film'; el.muted = true; el.playsInline = true; el.preload = 'auto'; el.oncanplay = () => { r.ok = true; }; el.onerror = () => { delete reel[k]; }; el.src = v; r.el = el; r.sound = m;
    }).catch(() => { delete reel[k]; });
  }
  function filmReady(f, o) { const r = reel[f.id + '_' + o.id]; return !!(K && r && r.ok && canvas.parentNode); }   // only the one that ends a match: the others stay in the ring
  function show(f, o, done) {
    if (!filmReady(f, o)) return false;
    const r = reel[f.id + '_' + o.id], v = r.el, snd = sound.on ? new Audio(r.sound) : null; let ended = false;
    const end = ok => { if (ended) return; ended = true; clearTimeout(guard); v.classList.remove('on'); setTimeout(() => { v.pause(); v.remove(); try { v.currentTime = 0; } catch (e) {} if (snd) snd.pause(); }, 260); film = null; done(ok); };
    const guard = setTimeout(() => end(v.currentTime > 1), 7500); film = { end };
    v.onended = () => end(true); v.currentTime = 0;
    canvas.after(v); v.play().then(() => { const on = () => { if (!ended) v.classList.add('on'); }; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(on); setTimeout(on, 140); if (snd) snd.play().catch(() => {}); }).catch(() => end(false));
    return true;
  }
  function act(T, d) {
    if (!ready()) return;
    const slow = K && K.hit && T - K.hit < .16 ? SLOW : 1;
    acc = Math.min(acc + d * slow, .12);
    while (acc >= 1 / 60) { acc -= 1 / 60; E.tick(); }
    E.apply(); posed++;
    for (const [n, i] of [['l', 0], ['r', 1]]) if (pair[n] && E.game.p[i].state === 'win' && !K && E.game.p[i].t > 200) E.setState(E.game.p[i], 'idle');
  }

  // Each picture, once the fighters stand where they stand: how hot and how hurt each one looks (fx.js), and the
  // light of a fighter who burns, which falls on the other one and on the ring.
  function wear(n, d, wall) {
    const s = ctx.slots[n], f = fx[n];
    wearFx(f, s, d, wall, { gain: 1.7 });
    f.light.intensity = f.heat > .05 ? f.heat * (1 + .25 * Math.sin(wall * 11.3) + .15 * Math.sin(wall * 17.7)) : 0;
    if (s && s.model && s.hips) f.light.position.set(f.flames.position.x + fwd(n) * .25, 1.1, f.flames.position.z + .9);
  }

  // The camera: a slow walk around the front of the ring; a look at a fighter who walks in; while the two fight it
  // follows them, leans in for a grab or a special, and now and then cuts to the ringside or looks down from above; and
  // for a result it is face to face with the winner as the super wakes, follows the fall, and then shows the winner from below.
  function direct(T, d) {
    const cam = ctx.cam, wide = Math.max(1, Math.min(1.3, 1.6 / cam.aspect));   // a tall window stands further back
    const px = n => ctx.slots[n] ? ctx.slots[n].g.position.x : 0, m = (px('l') + px('r')) / 2, c = E ? E.game.cam : null;
    let k = 2.2;
    if (K && K.hero) {
      const x = px(K.w), a = (T - K.hero) * .22 * -Math.sign(x || 1);
      wantP.set(x + Math.sin(a) * 3.5, .6, Math.cos(a) * 3.5 * wide); wantL.set(x, 1.3, 0); k = 3;
    } else if (K && K.hit) { bodyOf(K.l, 1); wantL.set(m + (tmp.x - m) * .75, Math.max(.6, tmp.y), 0); wantP.set(m + (K.w === 'l' ? .9 : -.9), 1.05, 4.5 * wide); k = 2.6; }
    else if (E && ready() && E.game.freeze) {
      // the super wakes: face to face with the one who throws it
      const f = E.game.freeze.f; wantP.set(f.x + f.dir * 1.15, 1.42, 1.75 * wide); wantL.set(f.x + f.dir * .12, 1.36, 0); k = 9;
    } else if (enter && T - enter.t < 2.4) { const x = enter.name === 'l' ? -1 : 1; wantP.set(x * 1.9, 1.35, 4.5 * wide); wantL.set(x * .55, 1.08, 0); k = 2.6; }
    else if ((sp.on || K) && ready()) {
      const far = Math.max(0, Math.abs(px('l') - px('r')) - 1.6) * .8;
      if (T > sp.cutAt && c.zoom < .08 && !K) { sp.seq++; sp.shot = sp.seq % 2 ? 0 : sp.seq % 4 ? 1 : 2; sp.side = Math.random() < .5 ? -1 : 1; sp.cutAt = T + (sp.shot ? rnd(4, 6) : rnd(8, 13)); cut = true; }
      if (c.zoom > .08) { const z = (4.5 + far) * (1 - c.zoom * .42) * wide; wantP.set(m + Math.sin(c.yaw) * z, 1.25 + c.lift, Math.cos(c.yaw) * z); wantL.set(m, 1.08 + c.lift * .5, 0); k = 4.5; sp.shot = 0; }   // a grab, a throw, a special: closer
      else if (sp.shot === 1) { wantP.set(m + sp.side * 2.9, .8, (3.3 + far) * wide); wantL.set(m - sp.side * .2, 1.12, 0); }        // from the ringside, low
      else if (sp.shot === 2) { wantP.set(m * .6 + sp.side * 1.2, 3.1, (5.3 + far) * wide); wantL.set(m, .95, 0); }           // from above
      else { const a = Math.sin(T * .16) * .42; wantP.set(m * .8 + Math.sin(a) * (4.5 + far) * wide, 1.4 + Math.sin(T * .17) * .12, Math.cos(a) * (4.5 + far) * wide); wantL.set(m, 1.08, 0); }
      if (k < 4) k = 3;
    }
    else { const a = Math.sin(T * .11) * .42; wantP.set(Math.sin(a) * 5.6 * wide, 1.5 + Math.sin(T * .17) * .14, Math.cos(a) * 5.6 * wide); wantL.set(0, 1.05, 0); }
    const f = cut ? 1 : 1 - Math.exp(-d * k); cut = false;
    eyeAt.lerp(wantP, f); look.lerp(wantL, f); cam.position.copy(eyeAt);
    swing(c && c.film, wide); if (c && c.film) return;
    if (jolt > 0) { const j = jolt * .07; cam.position.x += (Math.random() - .5) * j; cam.position.y += (Math.random() - .5) * j; }
    cam.lookAt(look);
  }

  // Into a film and out of it: the camera goes round to where the film's own picture was taken, the room goes dark, and the
  // lights turn with the camera and take the colour of the super, so that the film starts from the picture on the screen.
  let dimmed = false;
  function swing(F, wide) {
    const cam = ctx.cam, w = F ? F.w : 0; if (!F && !dimmed) return; dimmed = !!F;
    const a = F ? F.turn * w : 0, turn = (o, x, y, z) => o.position.set(Math.cos(a) * x + Math.sin(a) * z + (F ? F.x * w : 0), y, -Math.sin(a) * x + Math.cos(a) * z);
    turn(night.key, 3.6, 7.6, 3.6); turn(rim.l, -5.2, 5.2, -4.6); turn(rim.r, 5.2, 5.2, -4.6); turn(night.fill, 0, 1.4, 4.2);
    rim.l.color.setHex(0x3f80ff); rim.r.color.setHex(0xff4a38); if (F) { tint.setHex(GLOW[F.fx]); rim.l.color.lerp(tint, w); rim.r.color.lerp(tint, w); }
    night.key.intensity = 230 * (1 - .35 * w); night.fill.intensity = 18 * (1 - .6 * w);
    for (const n of ['dome', 'floor']) { night[n].visible = w > .01; night[n].material.opacity = Math.min(1, w * 1.06) * (n === 'floor' ? .97 : 1); }
    for (const [m, c] of night.edges) m.color.copy(c).multiplyScalar(1 - w);
    night.dim = w;
    const fov = 30 + ((F ? 2 * Math.atan(Math.tan(F.fov * Math.PI / 360) * Math.min(1, (16 / 9) / cam.aspect)) * 180 / Math.PI : 30) - 30) * w; if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (!F) return;
    const x = eyeAt.x - F.x, yaw = Math.atan2(x, eyeAt.z), r = Math.hypot(x, eyeAt.z), mix = (p, q) => p + (q - p) * w, y = mix(yaw, F.yaw), q = mix(r, F.dist);
    cam.position.set(F.x + Math.sin(y) * q, mix(eyeAt.y, F.h), Math.cos(y) * q); cam.lookAt(mix(look.x, F.x), mix(look.y, F.look), 0);
  }

  const hooks = {
    apart: .9, turn: TURN,
    init(c) { ctx = c; build(); },
    layout(w, h) {
      if (!composer) return;
      const pr = ctx.R.getPixelRatio();
      composer.setSize(w, h); bloom.resolution.set(w * pr, h * pr);
      mirror.getRenderTarget().setSize(Math.round(w * pr), Math.round(h * pr));
      twinkle.scale.value = h * pr / (2 * Math.tan(ctx.cam.fov * Math.PI / 360));
    },
    act,
    mount(s, gltf) { s.gltf = gltf; homeOf(s.name, s.spec && s.spec.id); if (pair[s.name]) part(); meet(); },
    unmount(s) { s.gltf = null; s.driven = false; if (E && s.model && s.model.userData.fight) E.dropBody(s.model.userData.fight); part(); },
    frame(T) {
      const wall = performance.now() / 1000, d = Math.min(.1, lastWall ? wall - lastWall : .016); lastWall = wall;
      flash = Math.max(0, flash - d * 3.2); jolt = Math.max(0, jolt - d * 2.4); bump = Math.max(0, bump - d * 1.6);
      cheer = K && K.hero ? 1 : Math.max(0, cheer - d * .45);
      // the hall is livelier the more there is at stake in the fight, and for a fighter who burns
      buzz += ((sp.on && !K && ready() ? .2 + .22 * stakes + .12 * Math.max(fx.l.heat, fx.r.heat) : .03) - buzz) * Math.min(1, d * 1.5);
      direct(T, d);
      wear('l', d, wall); wear('r', d, wall);
      twinkle.time.value = wall; twinkle.boost.value = Math.min(.5, flash * .5 + cheer * .35);
      crowdU.flash.value = flash + cheer * .25; if (K && K.hero) mood.fans = K.w === 'l' ? -1 : 1; else if (cheer <= 0) mood.fans = 0;
      people(d);
      bloom.strength = .5 + flash * .5; ctx.R.toneMappingExposure = 1.1 + flash * .25;
      for (const b of beams) { const u = b.userData, a = wall * .23 + u.sway; tmp.set(u.to.x + Math.sin(a) * 1.3, 0, u.to.z + Math.cos(a * 1.3) * 1.1).sub(b.position).normalize(); b.quaternion.setFromUnitVectors(V(0, -1, 0), tmp); b.material.opacity = (.07 + cheer * .02) * (1 - (night.dim || 0)); }
      for (const n of ['l', 'r']) rim[n].intensity = RIM * (K && K.hero && K.w === n ? 2 : 1) + (enter && enter.name === n ? Math.max(0, 1 - (T - enter.t) / 1.6) * RIM * 3 : 0);
    },
    render() { composer.render(); },
    event(kind, d) {
      const T = ctx.now();
      if (kind === 'enter') { homeOf(d.name, d.id); if (d.id && said[d.name] !== d.id && T > 1 && !K) enter = { t: T, name: d.name }; said[d.name] = d.id; }
    },
    dispose() {
      wallTex = null; if (film) film.end(true); sound.dispose(); E = null;
      for (const o of own) { ctx.scene.remove(o); o.traverse && o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
      if (mirror) mirror.dispose();
      if (composer) composer.dispose();
    }
  };

  const stage = createStage(canvas, { mode: 'duel', arena: hooks, onLost: opt.onLost }), stage0 = { set: stage.set };
  // who stands in a corner. While a knockout plays out, a new fighter waits for its end.
  stage.set = (n, spec) => { const s = ctx.slots[n]; if (K && (spec ? spec.id : null) !== (s && s.spec ? s.spec.id : null)) { want[n] = spec; return; } delete want[n]; stage0.set(n, spec); };
  // a result: w and l are the corners of the winner and the loser
  stage.ko = w => { if (!K) decide(w); };
  // a night that is over: the champion celebrates, last place goes down
  stage.react = (n, kind) => { const f = pair[n]; if (f) { E.setState(f, kind === 'win' ? 'win' : 'ko'); if (kind === 'win') { cheer = 1; mood.fans = 0; } } };
  // spar(true): a match is on, and the two fight it out until the result comes in. spar(false): they stand in their corners.
  stage.spar = on => { on = !!on; if (on && !sp.on) sp.cutAt = ctx.now() + rnd(6, 10); sp.on = on; if (E && !K) E.game.quiet = !on; };
  stage.sound = v => sound.set(v);
  // stakes(k): how much is at stake in the fight that is on, 0 to 1 (a tie-breaker, a nemesis, a streak on the line).
  stage.stakes = k => { stakes = Math.max(0, Math.min(1, +k || 0)); };
  return stage;
}
