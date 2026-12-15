// The fight itself: fighters, moves, rules, the computer opponent and the animation, with no buttons, menus or camera.
// The game in the app (play.js) and the arena screen (arena.js) both run this same file.
// Sixty fixed steps a second. Moves come from the fighter files (Mixamo clips on Meshy bodies); when a blow lands and
// with which limb comes from moves.json, measured by tools/blender/mixamo_fighter.py (its HIT lines) or by `over`.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { Grapple, THROWS as HOLDS, wear, fade } from './grapple.js';

// ================================================================ data
// Move kinds. windup/tail: seconds of the clip kept before/after the hit; rate: playback speed; advance: metres the
// fighter steps in while winding up; hs/bs: frames of hit/block stun; push: metres the one struck slides back.
const KIND = {
  lp: { rate: 1.60, windup: .24, tail: .28, dmg: 6, hs: 17, bs: 10, push: .10, stop: 5, advance: .30, heavy: false },
  lk: { rate: 1.50, windup: .28, tail: .32, dmg: 7, hs: 18, bs: 11, push: .12, stop: 6, advance: .22, heavy: false },
  hp: { rate: 1.30, windup: .37, tail: .46, dmg: 11, hs: 28, bs: 12, push: .32, stop: 9, advance: .5, heavy: true },
  hk: { rate: 1.25, windup: .40, tail: .52, dmg: 13, hs: 30, bs: 13, push: .38, stop: 10, advance: .42, heavy: true },
  air: { rate: 1.50, windup: .20, tail: .30, dmg: 10, hs: 22, bs: 13, push: .22, stop: 7, advance: 0, heavy: false, level: 'mid' },
  sp: { rate: 1.15, windup: .42, tail: .66, dmg: 20, hs: 46, bs: 22, push: .85, stop: 14, advance: 1.5, heavy: true, active: 6, special: true, level: 'mid', knock: true },
  ctr: { rate: 1.50, windup: .30, tail: .50, dmg: 12, hs: 40, bs: 16, push: .60, stop: 14, advance: 0, heavy: true, active: 8, level: 'mid', knock: true },
  su: { rate: 1.25, windup: .42, tail: .70, dmg: 4, hs: 60, bs: 26, push: .70, stop: 10, advance: 2.4, heavy: true, active: 8, special: true, super: true, level: 'mid' },
};
// Each fighter: base moves on the four buttons, command moves (→ or ← with a button) and one special (a short
// direction sequence then punch P or kick K). → is toward the opponent.
export const FIGHTERS = {
  avsha: { name: 'AVSHA', stage: 'basement', walk: [1.9, 1.55], fx: 'fire', super: 'INFERNO', moves: [
    { id: 'lp', btn: 'lp', clip: 'spar1', kind: 'lp', name: 'Jab' },
    { id: 'hp', btn: 'hp', clip: 'spar2', kind: 'hp', name: 'Hook' },
    { id: 'lk', btn: 'lk', clip: 'spar3', kind: 'lk', name: 'Low Kick' },
    { id: 'hk', btn: 'hk', clip: 'spar4', kind: 'hk', name: 'High Kick' },
    { id: 'f_hp', dir: 6, btn: 'hp', clip: 'spar5', kind: 'hp', name: 'Rising Uppercut', advance: .4 },
    { id: 'b_hk', dir: 4, btn: 'hk', clip: 'spar6', kind: 'hk', name: 'Spinning Back Kick' },
    { id: 'b_hp', dir: 4, btn: 'hp', clip: 'spar10', kind: 'hp', name: 'Four-Punch Combo', advance: .45, dmgMul: 1.4, over: { hits: [.63, .87, 1.13, 1.37], reach: .68, up: 1.44, bone: 'RightHandMiddle1', bones: ['LeftHandMiddle1', 'RightHandMiddle1', 'LeftHandMiddle1', 'RightHandMiddle1'] } },
    { id: 'sp', motion: '66', btn: 'P', clip: 'spar7', kind: 'sp', name: 'Fire Fist', advance: 1.8 },
  ] },
  kiko: { name: 'KIKO', stage: 'alley', walk: [2.0, 1.65], fx: 'shadow', super: 'LIGHTS OUT', moves: [
    { id: 'lp', btn: 'lp', clip: 'spar1', kind: 'lp', name: 'Jab' },
    { id: 'hp', btn: 'hp', clip: 'spar2', kind: 'hp', name: 'Uppercut', advance: .35 },
    { id: 'lk', btn: 'lk', clip: 'spar3', kind: 'lk', name: 'Low Kick' },
    { id: 'hk', btn: 'hk', clip: 'spar4', kind: 'hk', name: 'Roundhouse' },
    { id: 'f_lk', dir: 6, btn: 'lk', clip: 'spar5', kind: 'hk', name: 'Thrust Kick', advance: .3 },
    { id: 'f_hp', dir: 6, btn: 'hp', clip: 'spar6', kind: 'hp', name: 'Cape Hook' },
    { id: 'b_hp', dir: 4, btn: 'hp', clip: 'spar10', kind: 'hp', name: 'Elbow-Uppercut Combo', advance: .35, dmgMul: 1.25, over: { hits: [.67, 1.3], reach: .52, up: 1.25, bone: 'RightHandMiddle1', bones: ['LeftHandMiddle1', 'RightHandMiddle1'] } },
    { id: 'sp', motion: '236', btn: 'K', clip: 'spar7', kind: 'sp', name: 'Shadow Hurricane', advance: 1.4, over: { hits: [.47, .9, 1.37], reach: .85, up: 1.0, bone: 'LeftToeBase' } },
  ] },
  idan: { name: 'IDAN', stage: 'garage', walk: [1.8, 1.45], fx: 'thunder', super: 'GROUND ZERO', moves: [
    { id: 'lp', btn: 'lp', clip: 'spar1', kind: 'lp', name: 'Jab' },
    { id: 'hp', btn: 'hp', clip: 'spar2', kind: 'hp', name: 'Cross' },
    { id: 'lk', btn: 'lk', clip: 'spar3', kind: 'lk', name: 'Low Kick' },
    { id: 'hk', btn: 'hk', clip: 'spar4', kind: 'hk', name: 'Side Kick' },
    { id: 'f_hp', dir: 6, btn: 'hp', clip: 'spar5', kind: 'hp', name: 'Flying Knee', advance: 1.1, over: { hit: .87, reach: .41, windup: .40, tail: .45, up: 1.1, bone: 'RightLeg' } },
    { id: 'b_hk', dir: 4, btn: 'hk', clip: 'spar6', kind: 'hk', name: 'Roundhouse' },
    { id: 'b_lk', dir: 4, btn: 'lk', clip: 'spar10', kind: 'hk', name: 'Muay Thai Knee', advance: .35, over: { hit: .9, reach: .5, up: .95, bone: 'RightLeg' } },
    { id: 'sp', motion: '46', btn: 'P', clip: 'spar7', kind: 'sp', name: 'Thunder Headbutt', advance: 1.6, over: { hit: .8, reach: .5, up: 1.35, bone: 'Head' } },
  ] },
  tal: { name: 'TAL', stage: 'rooftop', walk: [2.1, 1.7], fx: 'gold', super: 'TIMBER', moves: [
    { id: 'lp', btn: 'lp', clip: 'spar1', kind: 'lp', name: 'Jab' },
    { id: 'hp', btn: 'hp', clip: 'spar2', kind: 'hp', name: 'Elbow', advance: .55 },
    { id: 'lk', btn: 'lk', clip: 'spar3', kind: 'lk', name: 'Low Kick' },
    { id: 'hk', btn: 'hk', clip: 'spar4', kind: 'hk', name: 'Martelo' },
    { id: 'f_hk', dir: 6, btn: 'hk', clip: 'spar5', kind: 'hk', name: 'Spinning Martelo' },
    { id: 'b_lk', dir: 4, btn: 'lk', clip: 'spar6', kind: 'hk', name: 'Bênção Push Kick' },
    { id: 'b_hk', dir: 4, btn: 'hk', clip: 'spar10', kind: 'hk', name: 'Armada', advance: .3, over: { hit: 1.3, reach: .8, up: 1.3, bone: 'LeftToeBase' } },
    { id: 'sp', motion: '22', btn: 'K', clip: 'spar7', kind: 'sp', name: 'Plank Breaker', advance: 1.5 },
  ] },
};
export const AIR_MOVES = [
  { id: 'jp', btn: 'P', clip: 'spar1', kind: 'air', name: 'Jump Punch' },
  { id: 'jk', btn: 'K', clip: 'spar9', kind: 'air', name: 'Flying Kick', over: { hit: .43, reach: 1.0, up: 1.1, bone: 'LeftToeBase' } },
];
// everyone: a sweep from a crouch, which knocks down
export const SHARED_MOVES = [
  { id: 'd_hk', dir: 2, btn: 'hk', clip: 'spar8', kind: 'hk', name: 'Leg Sweep', level: 'low', knock: true, advance: .35, over: { hit: .87, reach: .62, up: .1, bone: 'RightToeBase' } },
];
// Throws: the two are locked together first (SEIZE frames, in which GRAB breaks it); what follows is grapple.js.
// counter: the strike that answers an attack caught with COUNTER.
export const THROWS = {
  avsha: { name: HOLDS.avsha.name, counter: { clip: 'spar5', name: 'Counter Uppercut' } },
  kiko: { name: HOLDS.kiko.name, counter: { clip: 'spar5', name: 'Counter Thrust Kick' } },
  idan: { name: HOLDS.idan.name, counter: { clip: 'spar10', name: 'Counter Knee', over: { hit: .9, reach: .5, up: .95, bone: 'RightLeg' } } },
  tal: { name: HOLDS.tal.name, counter: { clip: 'spar6', name: 'Counter Push Kick' } },
};
const GRAB = { startup: 12, active: 4, total: 42, reach: .96, advance: .42, dmg: 18 };
const SEIZE = 30, BREAK = 27;                    // frames locked together before the throw, and those in which GRAB escapes
const PARRY = { from: 2, to: 18, total: 38 };    // frames in which COUNTER catches a strike, and how long a miss leaves you open
const DASH = { dashf: { t: 14, len: 1.15 }, dashb: { t: 13, len: -.95 } };
const DOWN_FRAMES = 14;        // lying on the floor after a knockdown; any direction or button gets up sooner
const GETUP_RATE = 2.4;        // the get-up clip is long: played this much faster, and left as soon as the fighter stands
const DOWN_BOX = .95;          // the closest a fighter stands to one on the floor (a body lying down is long)
const ACTIVE = 4;              // frames an attack can connect (specials: 6)
const BODY = .18;              // half the depth of a body: where a lunge stops
const PUSHBOX = .62;           // the closest two fighters stand
const JUMP_V = .085, GRAV = .0054, JUMP_X = .040;
const FLIGHT = Math.round(2 * JUMP_V / GRAV);   // frames in the air in a jump
const BUFFER = 14;             // frames a button press is remembered while the fighter is still busy
const CHAIN = 14;              // frames after a light attack connects in which the next attack may start
export const SUPER_HP = 30, SUPER_DMG = 36;     // the super wakes at this health, once a match
// the super's film: how many frames the game takes to swing into it, and the places of its first and last picture (yaw about
// the two of them as seen when the attacker faces right, distance, height, the height looked at, upright angle at 16:9)
const LEAD = 46, FILM = 262, SHOT_IN = { yaw: .62, dist: 3.0, h: 1.02, look: 1.08, fov: 30 }, SHOT_OUT = { yaw: 0, dist: 4.1, h: 1.15, look: .9, fov: 30 };
// throwing the same move again and again: it does less, stuns less and leaves the fighter open for longer
const STALE = { dmg: [1, .8, .6, .45, .35], open: [0, 4, 9, 14, 18], stun: [0, 2, 5, 9, 12] };
const ROUND_FRAMES = 60 * 60;
export const ROUNDS_TO_WIN = 2;
const AI = [  // easy, normal, hard
  { react: 24, block: .22, aggro: .022, punish: .12, mistake: .25, special: .002, jump: .002, grab: .004, counter: .02, brk: .15, learn: .04, super: .01 },
  { react: 14, block: .5, aggro: .036, punish: .5, mistake: .1, special: .005, jump: .004, grab: .012, counter: .07, brk: .4, learn: .12, super: .03 },
  { react: 8, block: .78, aggro: .05, punish: .85, mistake: .03, special: .008, jump: .006, grab: .025, counter: .13, brk: .6, learn: .2, super: .06 },
];

const loader = new GLTFLoader(), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// Two phones in one fight each run it themselves, from the same button presses (net.js), so it must come out the same on both.
// Numbers that were measured on the body, or that a pose decides, are rounded: the last decimals of a sine differ between browsers.
const fix = x => Math.round(x * 1e4) / 1e4, fixV = v => v.set(fix(v.x), fix(v.y), fix(v.z));
const ease = u => u * u * (3 - 2 * u), lerp = (a, b, u) => a + (b - a) * u;
const lastF = A => A.hitF[A.hitF.length - 1];

// The distance between two straight pieces, seen from the side (x along the fight, y up), and the point between them.
function segDist(a, b, c, d) {
  const px = (p, q, r) => { const vx = q.x - p.x, vy = q.y - p.y, l = vx * vx + vy * vy, u = l ? Math.max(0, Math.min(1, ((r.x - p.x) * vx + (r.y - p.y) * vy) / l)) : 0, x = p.x + vx * u, y = p.y + vy * u; return [Math.hypot(r.x - x, r.y - y), (x + r.x) / 2, (y + r.y) / 2]; };
  const s = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  if (s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0) { const k = s(c, d, a) / (s(c, d, a) - s(c, d, b)); return [0, lerp(a.x, b.x, k), lerp(a.y, b.y, k)]; }
  return [px(a, b, c), px(a, b, d), px(c, d, a), px(c, d, b)].sort((m, n) => m[0] - n[0])[0];
}

// scene: where the fighters stand; fx: the Effects of fx.js; on: what the surroundings do (all optional):
//   input(f) -> {d, btn}, play, voice, roar, buzz, pop, say, flash, combo, marks, alert, over, intro, film(f, o) -> true if there is a film to show, cine(f, o, done) -> shows it, cineEnd() -> its time is up (game.sync: two phones, each runs the same fight)
//   and for a show: cheer(slot) as the winner celebrates
// opt: base (folder), V (version tag), wall (metres the floor runs each way), moves (address of moves.json), file(id) -> a fighter's address, or a promise of it
// game.free: an exhibition, as on the arena screen: both fight on their own, nobody can be knocked out, and the result comes
// from outside (game.result = { w: slot }): the winner then ends it with the super. game.show: what follows is left to the
// screen around it. game.quiet: no match is on, the two stand in their corners.
export function createEngine({ scene, fx, on = {}, opt = {} }) {
  const none = () => { }, H = new Proxy(on, { get: (t, k) => t[k] || none });
  const base = opt.base || '', V = opt.V || '', WALL = opt.wall || 4.2;
  const game = {
    on: false, paused: false, phase: 'idle', p: [], frame: 0, tick: 0, marks: [[], []], timer: ROUND_FRAMES, hitstop: 0, shake: 0, phaseT: 0, round: 1, wins: [0, 0], diff: 1, rng: 1, dummy: null,
    freeze: null, cine: null, sync: false, free: false, show: false, quiet: false, result: null, cam: { zoom: 0, yaw: 0, at: 0, lift: 0, dark: 0, film: null },
  };
  function rand() { game.rng = (game.rng * 1664525 + 1013904223) >>> 0; return game.rng / 4294967296; }

  // ================================================================ loading
  const cache = {}; let MOVES = null;
  async function loadMoves() { if (!MOVES) MOVES = await (await fetch((opt.moves || base + 'fighters/moves.json') + V)).json(); return MOVES; }
  function loadGltf(id) {
    if (!cache[id]) { cache[id] = Promise.resolve(opt.file ? opt.file(id) : `${base}fighters/${id}.glb`).then(u => loader.loadAsync(u + V)).then(g => { for (const clip of g.animations) prepare(clip, id); return g; }); cache[id].catch(() => { delete cache[id]; }); }
    return cache[id];
  }
  // the engine moves the fighters itself: take the travel across the floor out of every move but the knockdown
  function prepare(clip, id) {
    for (const tr of clip.tracks) {
      if (!/hips\.position$/i.test(tr.name)) continue;
      const v = tr.values, n = tr.times.length, x0 = v[0], z0 = v[2], y0 = v[1];
      if (clip.name === 'lose') {
        // the fall: when it starts and when the body is down, so a knockdown can skip the stagger before it
        const yEnd = v[(n - 1) * 3 + 1], span = y0 - yEnd; let land = n - 1, fall = 0;
        while (land > 0 && v[(land - 1) * 3 + 1] < yEnd + span * .15) land--;
        for (let k = 0; k < land; k++) if (v[k * 3 + 1] > yEnd + span * .85) fall = k;
        clip.userData = { fall: tr.times[fall], land: tr.times[land] };
        continue;
      }
      if (clip.name === 'getup') {
        const yEnd = v[(n - 1) * 3 + 1]; let k = 0; while (k < n - 1 && v[k * 3 + 1] < y0 + (yEnd - y0) * .86) k++;
        clip.userData = { up: tr.times[k] };   // from here the fighter stands: control returns
      }
      if (clip.name === 'jump') {
        // when the feet leave the floor and land in the clip: the flight the engine's jump is timed to
        let top = y0; for (let i = 1; i < v.length; i += 3) top = Math.max(top, v[i]);
        const thr = y0 + (top - y0) * .15; let a = -1, b = -1;
        for (let k = 0; k < n; k++) if (v[k * 3 + 1] > thr) { if (a < 0) a = tr.times[k]; b = tr.times[k]; }
        clip.userData = { takeoff: a > 0 ? a : clip.duration * .3, land: b > 0 ? b : clip.duration * .7 };
      }
      // the engine lifts the body in a jump itself: take out the clip's own rise (the squats stay, so feet stay down)
      const cap = clip.name === 'jump' || clip.name === 'spar9' ? 0 : id === 'idan' && clip.name === 'spar5' ? .25 : 9;   // the flying knee leaps higher than a head
      for (let i = 1; i < v.length; i += 3) v[i] = Math.min(v[i], y0 + cap);
      for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
    }
  }
  function frameData(def, m, dur) {
    const K = KIND[def.kind], o = def.over || {};
    // a combo strikes more than once: hits lists the clip times of each blow, and the damage is shared among them
    const hits = o.hits || [o.hit ?? m.hit], hit = hits[0], last = hits[hits.length - 1], reach = o.reach ?? m.reach, up = o.up ?? m.up;
    const rate = K.rate, windup = o.windup ?? K.windup, tail = o.tail ?? K.tail;
    const t0 = Math.max(0, hit - windup), t1 = Math.min(dur - .02, last + tail);
    const startup = Math.max(6, Math.round((hit - t0) / rate * 60)), active = K.active || ACTIVE;
    const hitF = hits.map((h, i) => i ? Math.round((h - t0) / rate * 60) : startup);
    const total = Math.max(Math.round((t1 - t0) / rate * 60), hitF[hitF.length - 1] + active + 6);
    const level = def.level || K.level || (up >= 1.3 ? 'high' : up >= .75 ? 'mid' : 'low');
    const bone = o.bone ?? m.bone, dmg = Math.round(K.dmg * (def.dmgMul || 1) / hits.length);
    return { ...K, ...def, hit, reach, up, t0, t1, rate, startup, active, total, level, hitF, advance: def.advance ?? K.advance, bone, bones: o.bones, kick: /toe|foot|leg/i.test(bone || ''), dmg };
  }
  // own: { root, group } of a fighter who stands in the scene already (the arena's); it keeps its place there
  function makeBody(gltf, id, own) {
    if (own) { if (own.root.userData.fight) return own.root.userData.fight; if (!gltf.userData.ready) { for (const c of gltf.animations) prepare(c, id); gltf.userData.ready = true; } }
    const root = own ? own.root : cloneRig(gltf.scene), bones = {};
    root.traverse(o => { if (o.isMesh || o.isSkinnedMesh) { o.castShadow = true; o.frustumCulled = false; if (opt.receive) o.receiveShadow = true; } if (o.isBone) bones[o.name] = o; });
    const group = own ? own.group : new THREE.Group(); if (own) { group.position.set(0, 0, 0); group.rotation.set(0, 0, 0); } else { group.add(root); scene.add(group); }
    const mixer = new THREE.AnimationMixer(root), clips = {}, actions = {}, M = MOVES[id], F = FIGHTERS[id], T = THROWS[id];
    for (const c of gltf.animations) { clips[c.name] = c; const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); actions[c.name] = a; }
    const moves = {}, sp = F.moves.find(m => m.motion);
    for (const def of [...F.moves, ...SHARED_MOVES, ...AIR_MOVES]) if (clips[def.clip] && M[def.clip]) moves[def.id] = frameData(def, M[def.clip], clips[def.clip].duration);
    moves.gr = { id: 'gr', kind: 'grab', name: T.name };
    moves.ct = { id: 'ct', kind: 'parry', name: 'Counter' };
    moves.ctr = frameData({ id: 'ctr', kind: 'ctr', ...T.counter }, M[T.counter.clip], clips[T.counter.clip].duration);
    const so = sp.over ? { ...sp.over, hits: undefined, hit: (sp.over.hits || [sp.over.hit])[0] } : undefined;
    moves.su = frameData({ id: 'su', kind: 'su', clip: sp.clip, name: F.super, over: so }, M[sp.clip], clips[sp.clip].duration);
    // the super's own flurry, for when there is no film to show: strikes of the fighter's own, the special last
    const rush = { segs: [], hitF: [], total: 10 };
    for (const id of ['lp', 'hp', 'hk', 'f_hp' in moves ? 'f_hp' : 'hp', 'sp']) {
      const m = moves[id], last = id === 'sp', rate = last ? 1.15 : 1.9, t0 = Math.max(0, m.hit - (last ? .40 : .24)), t1 = Math.min(clips[m.clip].duration - .02, m.hit + (last ? .6 : .1));
      rush.hitF.push(rush.total + Math.round((m.hit - t0) / rate * 60)); rush.segs.push({ clip: m.clip, at: rush.total, t0, t1, rate }); rush.total += Math.round((t1 - t0) / rate * 60);
    }
    // how far each strike really reaches, read off the body itself (the table also counts ground the clip covers, which is taken out)
    const at = (clip, t) => { for (const [n, a] of Object.entries(actions)) { a.setEffectiveWeight(n === clip ? 1 : 0); a.enabled = n === clip; if (n === clip) a.time = t; } mixer.update(0); group.updateMatrixWorld(true); }, p = V3();
    for (const m of Object.values(moves)) {
      if (!m.hitF) continue; let far = 9;
      m.hitF.forEach((h, i) => {
        const n = (m.bones ? m.bones[Math.min(i, m.bones.length - 1)] : m.bone || 'RightHandMiddle1').replace(/Foot$/, 'ToeBase'), b = bones[n] || bones[n.replace('Middle1', '')]; let best = 0; if (!b) return;
        for (let k = 0; k < m.active; k++) { at(m.clip, m.t0 + (h + k) / 60 * m.rate); best = Math.max(best, b.getWorldPosition(p).z); }
        far = Math.min(far, best);
      });
      if (far < 9) m.reach = fix(Math.max(.2, far)); if (m.bone) m.bone = m.bone.replace(/Foot$/, 'ToeBase');
    }
    const w = n => bones[n].getWorldPosition(V3()).sub(group.position), lu = clips.lose.userData; at('lose', Math.min(clips.lose.duration - .02, lu.land + .45)); const lie = fixV(w('Hips')), rest = {};
    for (const S of ['Left', 'Right']) for (const [n, m, e] of [['Arm', 'ForeArm', 'Hand'], ['UpLeg', 'Leg', 'Foot']]) rest[S + n] = [m, e].map(k => { const p = w(S + k); return fixV(V3(p.z - lie.z, Math.max(.06, p.y), lie.x - p.x)); });
    // when the body has come to rest: both feet down
    lu.rest = lu.land + .45; for (let t = lu.land + .2, best = 9; t < clips.lose.duration - .03; t += .07) { at('lose', t); const h = fix(Math.max(w('LeftFoot').y, w('RightFoot').y)); if (h < best - .03) { best = h; lu.rest = t; } if (best < .2) break; }
    at('idle', 0); const foot = S => { const a = w(S + 'Foot'), b = w(S + 'ToeBase'); return { x: fix(a.z), z: fix(-a.x), yaw: fix(Math.atan2(b.x - a.x, b.z - a.z) * 180 / Math.PI) }; }, stand = { y: fix(w('Hips').y), x: fix(w('Hips').z), L: foot('Left'), R: foot('Right') };
    const P = n => bones[n] ? bones[n].getWorldPosition(V3()) : null, hip = P('LeftUpLeg'), knee = P('LeftLeg'), ankle = P('LeftFoot');
    const legs = hip && knee && ankle ? { l1: fix(hip.distanceTo(knee)), l2: fix(knee.distanceTo(ankle)) } : null;
    const glow = new THREE.PointLight(0xff6a2a, 0, 4.5, 1.6); scene.add(glow);
    const body = { group, root, mixer, clips, actions, moves, rush, bones, legs, glow, lie, rest, stand, all: Object.values(bones), clean: null, cleanP: V3() }; fx.attach(body, scene); if (own) root.userData.fight = body;
    return body;
  }
  function dropBody(b) { if (!b.root.userData.fight) scene.remove(b.group); b.root.userData.fight = null; scene.remove(b.glow); b.mixer.stopAllAction(); fx.detach(b, scene); }
  async function fighter(slot, id, cpu) { await loadMoves(); return newFighter(slot, id, makeBody(await loadGltf(id), id), cpu); }
  function newFighter(slot, id, body, cpu) {
    return {
      slot, id, body, cpu, def: FIGHTERS[id], name: FIGHTERS[id].name, tipWas: null, recent: [], atkN: 0, superUsed: false, superAt: 0,
      ai: { plan: null, wait: 0, seen: 0 }, anim: { cur: 'idle', t: 0, prev: null, pt: 0, fade: 1, idleT: rand() * 2, walkT: 0 }, yaw: slot === 0 ? Math.PI / 2 : -Math.PI / 2, ...fresh(slot),
    };
  }
  function fresh(slot) {
    return {
      x: slot === 0 ? -1.3 : 1.3, y: 0, z: 0, spin: 0, vy: 0, vx: 0, dir: slot === 0 ? 1 : -1, hp: 100, shown: 100, state: 'idle', t: 0, atk: null, airAtk: null, airT: 0, hitDone: false, connected: false, connectHit: false, connectT: 0, hitIdx: 0,
      stun: 0, hurtClip: 'hurt1', guardLow: false, hitLow: false, recoil: 0, crouchAmt: 0, bend: 0, lean: 0, slide: 0, buffer: null, dash: null, chain: 0, combo: 0, cMoves: 0, breakAt: -1, hist: [{ d: 5, at: 0 }], dNow: 5, koFast: false, gripL: 0, gripR: 0, gr: null, last: null, lastW: 0, away: false, lie: 0, cineT: 0,
    };
  }

  // ================================================================ computer opponent
  const GROUND = ['idle', 'walkf', 'walkb', 'block', 'crouch', 'cblock', 'dashf', 'dashb'];
  const canAct = f => GROUND.includes(f.state), onFloor = f => f.state === 'down' || f.state === 'getup';
  const superReady = f => !f.superUsed && f.hp > 0 && (game.free ? game.tick - f.superAt > 1500 : f.hp <= SUPER_HP);
  function aiIntent(f, o) {
    const P = AI[game.diff], a = f.ai, d = Math.abs(o.x - f.x), want = { d: 5, btn: null, move: null };
    if (game.dummy) { want.d = game.dummy === 'block' ? 4 : game.dummy === 'lowblock' ? 1 : game.dummy === 'crouch' ? 2 : 5; return want; }
    if (game.result) return want;
    if (game.quiet) { const x = f.slot ? 1.1 : -1.1, off = (x - f.x) * f.dir; if (Math.abs(off) > .12) want.d = off > 0 ? 6 : 4; return want; }
    if (onFloor(o) || ['throw', 'rush', 'ko'].includes(o.state) || f.state === 'held') { a.plan = null; a.wait = 0; return want; }
    const oa = o.state === 'attack' ? o.atk : o.airAtk, ot = o.state === 'attack' ? o.t : o.airT, worn = o.staleN || 0;   // worn: how often they have just thrown this very move
    const threat = oa && ot < lastF(oa) + oa.active && d < oa.reach + oa.advance + BODY + .5;
    // a grab on its way: duck it, when it was seen in time
    if (o.state === 'grab' && o.t === Math.min(P.react, 9) && d < 1.3 && rand() < P.block * .6) { a.plan = 'duck'; a.wait = 14; }
    if (a.plan === 'duck' && a.wait > 0) { a.wait--; want.d = 2; return want; }
    if (threat) a.seen++; else a.seen = 0;
    if (a.plan === 'guard' && a.wait > 0) { a.wait--; want.d = a.low ? 1 : 4; return want; }
    // it learns: whoever keeps throwing the same thing meets a counter, a duck under the high ones, or a guard more and more often
    if (threat && a.seen === Math.min(P.react, Math.max(4, oa.startup - 4))) {
      if (canAct(f) && rand() < P.counter + P.learn * worn) { want.move = 'ct'; return want; }
      if (oa.level === 'high' && rand() < P.block * .35 + P.learn * worn) { a.plan = 'duck'; a.wait = lastF(oa) + oa.active - ot + 2; want.d = 2; return want; }
      if (rand() < P.block + P.learn * worn) { a.plan = 'guard'; a.low = oa.level === 'low'; a.wait = lastF(oa) + oa.active - ot + 3; want.d = a.low ? 1 : 4; return want; }
    }
    if (!canAct(f)) return want;
    const M = f.body.moves, close = M.lp.reach + M.lp.advance + BODY;
    if (superReady(f) && d < 2.4 && d > .7 && rand() < (game.free ? .004 : P.super)) { want.move = 'su'; return want; }
    // someone who only guards or waits for a counter gets grabbed
    if (d < GRAB.reach + GRAB.advance - .2 && (canAct(o) || o.state === 'parry') && rand() < P.grab * (o.dNow === 4 || o.state === 'parry' ? 4 : 1)) { want.move = 'gr'; return want; }
    // punish: once for every attack that missed or was blocked, with the hardest thing that still gets there in time
    if (oa && ot > lastF(oa) + oa.active && a.punished !== o.atkN) {
      a.punished = o.atkN;
      if (rand() < P.punish) {
        const left = oa.total + (o.extra || 0) - ot, opts = Object.values(M).filter(m => ['lp', 'lk', 'hp', 'hk', 'sp'].includes(m.kind) && m.startup < left && m.reach + m.advance + BODY >= d).sort((x, y) => y.dmg * y.hitF.length - x.dmg * x.hitF.length);
        if (opts.length) { want.move = opts[(rand() * Math.min(2, opts.length)) | 0].id; return want; }
      }
    }
    if (d < M.sp.reach + M.sp.advance + BODY && d > .75 && rand() < P.special) { want.move = 'sp'; return want; }
    if (a.wait > 0) { a.wait--; want.d = a.plan === 'in' ? 6 : a.plan === 'out' ? 4 : 5; return want; }
    if (rand() < P.jump) { want.d = d > 1.6 ? 9 : 8; return want; }
    if (d > close + .3) { a.plan = rand() < .85 ? 'in' : 'stay'; a.wait = 10 + (rand() * 20 | 0); want.d = a.plan === 'in' ? 6 : 5; if (a.plan === 'in' && d > 1.9 && rand() < .35) f.dash = { s: 'dashf', n: 4 }; return want; }
    if (rand() < P.aggro) {
      const opts = Object.values(M).filter(m => ['lp', 'lk', 'hp', 'hk'].includes(m.kind) && !f.recent.slice(-2).includes(m.id) && (m.reach + m.advance + BODY + .05 >= d || rand() < P.mistake));
      if (opts.length) { want.move = opts[(rand() * opts.length) | 0].id; return want; }
    }
    if (d < .9 && rand() < .03) { a.plan = 'out'; a.wait = 12 + (rand() * 14 | 0); want.d = 4; }
    return want;
  }

  // ================================================================ simulation
  function setState(f, s) { f.state = s; f.t = 0; }
  // how a fighter is guarding right now: holding back is enough, whatever else they were about to do
  function guardOf(f) {
    if (f.y > 0) return null;
    if (f.state === 'blockstun') return f.dNow === 1 ? 'low' : f.dNow === 4 ? 'high' : f.guardLow ? 'low' : 'high';
    if (!canAct(f) || DASH[f.state]) return null;
    return f.dNow === 4 ? 'high' : f.dNow === 1 ? 'low' : null;
  }
  // read the controls every step, also while a hit freezes the picture, so nothing pressed then is lost
  function listen(f, o) {
    const still = game.hitstop > 0 || game.freeze; let want = { d: 5, btn: null, move: null };
    if (game.phase === 'fight') want = f.cpu ? (still ? { ...want, d: f.dNow } : aiIntent(f, o)) : H.input(f) || want;
    else if (!f.cpu) H.input(f);
    if (want.d !== f.dNow) {
      f.dNow = want.d; f.hist.push({ d: want.d, at: game.tick }); if (f.hist.length > 16) f.hist.shift();
      // the same direction tapped twice: a dash
      const h = f.hist, n = h.length;
      if ((want.d === 6 || want.d === 4) && n > 2 && h[n - 2].d === 5 && h[n - 3].d === want.d && game.tick - h[n - 2].at <= 13 && h[n - 2].at - h[n - 3].at <= 16) f.dash = { s: want.d === 6 ? 'dashf' : 'dashb', n: 8 };
    }
    // the move is decided when the button goes down, not when the fighter gets round to it
    if (want.btn || want.move) f.buffer = { btn: want.btn, move: want.move || pickMove(f, want)?.id, n: BUFFER };
    return want;
  }
  function step() {
    game.tick++;
    const [a, b] = game.p, wa = listen(a, b), wb = listen(b, a);
    view();
    if (game.cine) { cineStep(); return true; }
    if (game.freeze) { if (--game.freeze.n <= 0) game.freeze = null; return true; }
    if (game.hitstop > 0) { game.hitstop--; return true; }
    game.frame++; game.phaseT++; if (game.phase === 'fight' && !game.free) game.timer--;
    think(a, b, wa); think(b, a, wb);
    for (const f of game.p) advance(f);
    for (const f of game.p) { if (f.gr && f.gr.f !== f && f.state !== 'held' && game.p[1 - f.slot].state !== 'throw') { if (f.state === 'getup' || f.gr.wV <= 0) unhand(f); else f.gr.step(); } animStep(f); if (f.lastW > 0) f.lastW = Math.max(0, f.lastW - 1 / 12); }
    const live = f => (f.state === 'attack' && f.t >= f.atk.startup - 1 && f.t < lastF(f.atk) + f.atk.active) || (f.airAtk && f.airT >= f.airAtk.startup - 1 && f.airT < f.airAtk.startup + f.airAtk.active);
    if (live(a) || live(b)) { pose(a); pose(b); }   // a strike is tested against the bodies as they stand this very step
    for (const [f, o] of [[a, b], [b, a]]) {
      if (f.state === 'attack') {
        // each blow of a combo has its own moment to connect
        const A = f.atk, F = A.hitF;
        while (f.hitIdx < F.length - 1 && f.t >= F[f.hitIdx + 1]) { f.hitIdx++; f.hitDone = false; }
        if (!f.hitDone && f.t >= F[f.hitIdx] && f.t < F[f.hitIdx] + A.active) tryHit(f, o, A);
      }
      if (f.airAtk && !f.hitDone && f.airT >= f.airAtk.startup && f.airT < f.airAtk.startup + f.airAtk.active) tryHit(f, o, f.airAtk);
      if (f.state === 'grab' && f.t >= GRAB.startup && f.t < GRAB.startup + GRAB.active) tryGrab(f, o);
      if (o.state !== 'hit') o.combo = 0;
      f.tipWas = live(f) ? tipOf(f, f.airAtk || f.atk) : null;
    }
    separate(a, b);
    for (const [f, o] of [[a, b], [b, a]]) if (canAct(f) && f.y === 0) f.dir = Math.sign(o.x - f.x) || f.dir;
    if (game.free) { for (const f of game.p) f.hp = Math.min(100, f.hp + .04); if (game.result) settle(); }
    flow(); return false;
  }
  // which move a button press makes: a special if its sequence was just entered, else a command move, else the plain one.
  // Only the first and last direction count (a thumb rarely hits the diagonal between them); the time runs from letting go
  // of the first, and the last may have been let go of just before the button. The same direction twice needs a release.
  function motionDone(f, pat) {
    const h = f.hist, now = game.tick, end = i => i + 1 < h.length ? h[i + 1].at : now;
    const from = +pat[0], to = +pat[pat.length - 1], win = pat.length === 2 ? 24 : 30;
    let i = h.length - 1; while (i >= 0 && h[i].d !== to) i--;
    if (i < 0 || now - end(i) > 10) return false;
    let ok = from !== to;
    for (i--; i >= 0 && now - end(i) <= win; i--) { if (h[i].d === 5) ok = true; if (h[i].d === from && ok) return true; }
    return false;
  }
  function pickMove(f, buf) {
    const M = f.body.moves; if (buf.move) return M[buf.move];
    const k = buf.btn, cls = k[1] === 'p' ? 'P' : 'K', D = f.dNow;
    if (k === 'su') return superReady(f) ? M.su : null;
    if (k === 'gr' || k === 'ct') return M[k];
    for (const m of Object.values(M)) if (m.motion && m.btn === cls && motionDone(f, m.motion)) return m;
    if (D === 1 || D === 2 || D === 3) for (const m of Object.values(M)) if (m.dir === 2 && m.btn === k) return m;   // from a crouch
    const h = D === 6 || D === 3 || D === 9 ? 6 : D === 4 || D === 1 || D === 7 ? 4 : 5;
    for (const m of Object.values(M)) if (m.dir && m.dir === h && m.btn === k) return m;
    return M[k];
  }
  function think(f, o, want) {
    if (f.buffer && --f.buffer.n <= 0) f.buffer = null;
    if (f.dash && --f.dash.n <= 0) f.dash = null;
    // in the air: one attack, then land
    if (f.state === 'jump') {
      const k = f.buffer?.btn;
      if (k && !f.airAtk && 'lp hp lk hk'.includes(k)) { f.airAtk = f.body.moves[k[1] === 'p' ? 'jp' : 'jk']; f.airT = 0; f.hitDone = false; f.buffer = null; H.play('whoosh', .35); }
      return;
    }
    // a light attack that connected runs straight into the next one (three lights at most); a heavy one only into the special
    if (f.state === 'attack' && f.buffer && f.connected && f.t >= f.connectT + 3 && f.t - f.connectT <= CHAIN && f.hitIdx === f.atk.hitF.length - 1) {
      const next = f.body.moves[f.buffer.move];
      if (next && next.hitF && next.kind !== 'air' && (f.atk.heavy ? next.special && f.connectHit && !f.atk.special : next.heavy || f.chain < 2)) {
        const n = f.chain + 1; startAttack(f, next); f.chain = n; f.buffer = null;
        if (next.heavy && !next.special) f.t = 6;   // the first blow already did part of the wind-up
        return;
      }
    }
    if (!canAct(f)) return;
    if (f.buffer) { const m = f.body.moves[f.buffer.move]; f.buffer = null; if (m && m.kind !== 'air' && (m.id !== 'su' || superReady(f))) { startMove(f, m); return; } }
    const d = Math.abs(o.x - f.x), D = want.d;
    const oa = o.state === 'attack' ? o.atk : o.airAtk, ot = o.state === 'attack' ? o.t : o.airT;
    const incoming = oa && ot < lastF(oa) + oa.active && d < oa.reach + oa.advance + BODY + .9;
    if (D >= 7) { setState(f, 'jump'); f.vy = JUMP_V; f.vx = (D === 9 ? 1 : D === 7 ? -1 : 0) * JUMP_X * f.dir; f.airAtk = null; f.hitDone = false; return; }
    if (f.dash) { setState(f, f.dash.s); f.dash = null; H.play('whoosh', .2, 1.3); }
    if (DASH[f.state]) {
      const K = DASH[f.state], turn = D <= 3 || (D === 4 && f.state === 'dashf');   // crouching or guarding cuts it short
      if (f.t < K.t && !turn) {
        const k = 1 - f.t / K.t, go = K.len * 2 * k / (K.t + 1), room = Math.max(0, d - PUSHBOX);
        f.x += f.dir * (go > 0 ? Math.min(go, room) : go); return;
      }
    }
    if (D === 1) { if (f.state !== 'cblock') setState(f, 'cblock'); return; }
    if (D === 2 || D === 3) { if (f.state !== 'crouch') setState(f, 'crouch'); return; }
    if (D === 4 && incoming) { if (f.state !== 'block') setState(f, 'block'); return; }
    const [wf, wb] = f.def.walk;
    if (D === 6) { if (f.state !== 'walkf') setState(f, 'walkf'); f.x += f.dir * wf / 60; }
    else if (D === 4) { if (f.state !== 'walkb') setState(f, 'walkb'); f.x -= f.dir * wb / 60; }
    else if (f.state !== 'idle') setState(f, 'idle');
  }
  function startMove(f, m) {
    if (m.kind === 'grab') { setState(f, 'grab'); H.play('whoosh', .5, .7); }
    else if (m.kind === 'parry') { setState(f, 'parry'); H.play('whoosh', .3, 1.4); }
    else startAttack(f, m);
  }
  function startAttack(f, m) {
    // the same move again and again: weaker, and a longer way back
    const n = m.kind === 'ctr' || m.super ? 0 : Math.min(4, f.recent.filter(x => x === m.id).length); f.staleN = n; f.atkN++;
    if (m.kind !== 'ctr') { f.recent.push(m.id); if (f.recent.length > 5) f.recent.shift(); }
    if (n) m = { ...m, dmg: Math.max(1, Math.round(m.dmg * STALE.dmg[n])), total: m.total + STALE.open[n], hs: m.hs - STALE.stun[n], bs: Math.max(5, m.bs - STALE.stun[n] / 2 | 0) };
    setState(f, 'attack'); f.atk = m; f.hitDone = false; f.connected = false; f.connectHit = false; f.hitIdx = 0; f.chain = 0; f.extra = 0; f.tipWas = null;
    if (m.super) {
      f.superUsed = !game.free; f.superAt = game.tick; game.freeze = { f, n: 44 };
      H.pop(m.name + '!', f, '#fb7185'); H.play('sp_' + f.id, 1, .85, .02); H.roar(); H.intro(f);
    } else if (m.special) { H.pop(m.name.toUpperCase() + '!', f, '#fdba74'); H.play('sp_' + f.id, .9, 1, .04); H.voice(f, 'vo', 1); }
    else { H.play('whoosh', m.heavy ? .45 : .3, m.heavy ? .85 : 1.1); if (n >= 3 && !f.cpu) H.pop('PREDICTABLE', f, '#94a3b8'); }
  }
  function downFrames(f) { const u = f.body.clips.lose.userData; return Math.round((u.land - u.fall + .10) * 60) + DOWN_FRAMES; }
  function advance(f) {
    const o = game.p[1 - f.slot], far = Math.abs(o.x - f.x); f.t++; slide(f);
    if (f.airAtk) f.airT++;
    if ((f.y > 0 || f.state === 'jump') && f.state !== 'held') {   // anything off the ground falls
      f.y += f.vy; f.vy -= GRAV; f.x += f.vx;
      if (f.y <= 0) { f.y = 0; f.vy = 0; f.vx = 0; f.airAtk = null; if (f.state === 'jump') setState(f, 'land'); }
    }
    if (f.state === 'land' && f.t >= 3) setState(f, 'idle');
    if (f.state === 'attack') {
      const A = f.atk, last = lastF(A), stop = Math.max(PUSHBOX, A.reach + BODY - .06);   // a lunge stops where the strike meets the body, not inside it
      if (A.hitF.length > 1 && f.connected && f.t > A.startup && f.t < last) f.x += f.dir * Math.min(.035, Math.max(0, far - stop + .04));   // the blows of a combo keep up with the one they push back
      if (A.advance && f.t <= A.startup) f.x += f.dir * Math.min(A.advance / A.startup, Math.max(0, far - stop));
      if (A.heavy && !f.connected && f.t === last + A.active) f.extra = 6;   // a heavy blow that hits nothing carries on
      if (f.t >= A.total + (f.extra || 0)) setState(f, 'idle');
    } else if ((f.state === 'hit' || f.state === 'blockstun') && f.t >= f.stun) {
      setState(f, f.state === 'blockstun' ? (f.guardLow ? 'cblock' : 'block') : f.hitLow ? 'crouch' : 'idle');
    } else if (f.state === 'down' && f.lie > 0) { f.lie--;   // left lying by a film
    } else if (f.state === 'down' && (f.t >= downFrames(f) || (f.t >= downFrames(f) - DOWN_FRAMES + 2 && (f.dNow !== 5 || f.buffer)))) {
      setState(f, 'getup');
    } else if (f.state === 'getup' && f.t >= Math.round(f.body.clips.getup.userData.up / GETUP_RATE * 60)) {
      setState(f, 'idle');   // on the feet: control is back, and so is the danger
    } else if (f.state === 'grab') {
      if (f.t <= GRAB.startup) f.x += f.dir * Math.min(GRAB.advance / GRAB.startup, Math.max(0, far - PUSHBOX));
      if (f.t >= GRAB.total) setState(f, 'idle');
    } else if (f.state === 'parry' && f.t >= PARRY.total) setState(f, 'idle');
    else if (f.state === 'throw') throwStep(f, o);
    else if (f.state === 'rush') rushStep(f, o);
    else if (f.state === 'held' && o.state !== 'throw' && o.state !== 'rush') { unhand(f); setState(f, 'idle'); f.y = f.z = f.spin = 0; }
    if (f.state !== 'held' && f.state !== 'throw') { f.z *= .8; f.spin *= .8; }
    f.x = Math.max(-WALL, Math.min(WALL, f.x));
  }

  // ================================================================ hits: a limb against a body
  const pos = (f, n) => { const b = f.body.bones[n] || f.body.bones[n.replace('Middle1', '')]; return b ? b.getWorldPosition(V3()) : null; };
  const boneOf = (f, A) => A.bones ? A.bones[Math.min(f.hitIdx, A.bones.length - 1)] : A.bone || 'RightHandMiddle1';
  const tipOf = (f, A) => A ? pos(f, boneOf(f, A)) : null;
  function limbOf(f, A) {
    const n = boneOf(f, A), tip = pos(f, n), s = /^Left/.test(n) ? 'Left' : 'Right'; if (!tip) return null;
    if (n === 'Head') { tip.y += .08; return { a: pos(f, 'Neck') || tip, b: tip, r: .13 }; }
    return { a: pos(f, /Toe|Foot/.test(n) ? s + 'Leg' : /Leg$/.test(n) ? s + 'UpLeg' : s + 'ForeArm') || tip, b: tip, r: /Leg$/.test(n) ? .11 : .08 };
  }
  // the body as the player sees it: head, trunk, upper arms, legs and feet
  function shapeOf(f) {
    const q = n => pos(f, n), out = [], add = (a, b, r) => { if (a && b) out.push({ a, b, r }); }, head = q('Head'); if (head) add(head, head.clone().add(V3(0, .13, 0)), .11);
    add(q('Hips'), q('Neck') || head, .15);
    for (const s of ['Left', 'Right']) { add(q(s + 'Arm'), q(s + 'ForeArm'), .06); add(q(s + 'UpLeg'), q(s + 'Leg'), .09); add(q(s + 'Leg'), q(s + 'Foot'), .07); add(q(s + 'Foot'), q(s + 'ToeBase'), .05); }
    return out;
  }
  // where a strike touches the other body right now, or null. The limb counts, and the path its end took since the last step.
  function touch(f, o, A) {
    const L = limbOf(f, A); if (!L) return null;
    const ways = [L]; if (f.tipWas) ways.push({ a: f.tipWas, b: L.b, r: L.r });
    let best = null;
    for (const w of ways) for (const s of shapeOf(o)) { const [d, x, y] = segDist(w.a, w.b, s.a, s.b), gap = d - w.r - s.r; if (gap <= .05 && (!best || gap < best.gap)) best = { gap, x, y, z: L.b.z }; }
    return best;
  }
  function tryHit(f, o, A) {
    if (['ko', 'held', 'throw', 'rush', 'strike', 'struck'].includes(o.state) || onFloor(o)) return;   // nobody is struck on the floor
    const oAir = o.y > .05, oLow = o.crouchAmt > .5 && !oAir, n = A.hitF.length, last = f.hitIdx === n - 1;   // in a combo, only the last blow pushes far and knocks down
    if ((A.level === 'low' && o.y > .10) || (A.level === 'high' && oLow)) return;   // under a jump, over a crouch
    if (Math.abs(o.x - f.x) > A.reach + 1) return;
    const at = touch(f, o, A); if (!at) return;        // the limb has to meet the body
    const hx = at.x, hy = Math.max(.12, at.y), hz = Math.max(.06, at.z + .04);
    if (o.state === 'parry' && o.t >= PARRY.from && o.t <= PARRY.to && !A.super) { reversal(f, o, A, hx, hy); return; }
    f.hitDone = true; f.connected = true; f.connectT = f.t;
    const guard = guardOf(o), blocked = !A.sure && (guard === 'high' ? A.level !== 'low' : guard === 'low' && A.level === 'low');
    if (blocked) {
      o.guardLow = guard === 'low'; setState(o, 'blockstun'); o.stun = A.bs; push(o, f, A.push * (last ? .8 : .15));
      if (A.super) { o.hp = Math.max(1, o.hp - 4); fx.special(f.def.fx, hx, hy, hz, f.dir, o.body, false); H.pop('BLOCKED!', o, '#93c5fd'); }
      game.hitstop = Math.max(3, A.stop - (last ? 3 : 6)); fx.impact(hx, hy, hz, 'block', A.heavy ? .6 : .3, 0); H.play('block', A.heavy ? 1 : .75);
      return;
    }
    // a super on its way goes through a blow: it hurts half as much and does not stop it
    if (o.state === 'attack' && o.atk.super && !o.connected && o.t < o.atk.startup + o.atk.active && !A.super) {
      o.hp = Math.max(1, o.hp - Math.round(A.dmg / 2)); f.connectHit = true; game.hitstop = 5; fx.impact(hx, hy, hz, 'block', .7, 0); H.play('block', .9, .8); return;
    }
    const first = !f.connectHit; f.connectHit = true;
    if (A.super) { startCine(f, o); return; }
    const counter = o.state === 'attack' && o.t < o.atk.startup;   // caught while starting a move
    if (o.state !== 'hit') { o.combo = 0; f.cMoves = 0; }          // a combo: every further attack in it does less
    if (first) f.cMoves++;
    o.combo++; H.combo(f, o.combo);
    hurt(o, Math.max(1, Math.round(A.dmg * (counter ? 1.25 : 1) * Math.max(.4, 1 - .15 * (f.cMoves - 1)))));
    o.hurtClip = hy > 1.28 ? 'hurt1' : 'hurt2'; o.hitLow = oLow; o.recoil = A.heavy ? 1 : .6;
    game.hitstop = (last ? A.stop : Math.max(4, A.stop - 5)) + (counter ? 3 : 0);
    game.shake = A.special ? (last ? .16 : .06) : A.heavy ? .07 : .025;
    if (A.special) { fx.special(f.def.fx, hx, hy, hz, f.dir, o.body, last); if (first) { H.flash(.28); H.roar(); } }
    else fx.impact(hx, hy, hz, 'hit', A.heavy ? .85 : .3, f.dir);
    H.play(A.kick ? 'kick' : 'punch', A.special || A.heavy ? 1 : .8, A.heavy ? .9 : 1.05);
    if (A.special) H.play('im_' + f.id, last ? 1 : .55, last ? 1 : 1.15, .04);
    H.buzz(A.heavy ? 28 : 12); H.hit(f, o, A);
    if (o.hp > 0) { if (A.knock && last) H.voice(o, 'fa', .9); else H.voice(o, 'hu', .8, A.heavy ? .75 : .22, A.heavy ? 30 : 60); }
    if (counter) H.pop('INTERRUPT!', f);
    if (o.hp <= 0) { knockOut(f, o, A.knock); return; }
    o.atk = null; o.airAtk = null;
    if (A.knock && last) {
      // knocked off the feet: the fall, a moment on the floor, then up again
      setState(o, 'down'); o.vx = 0; o.vy = Math.min(0, o.vy); if (A.level === 'low') H.pop('SWEEP!', f, '#fde047'); push(o, f, A.push * .5); return;
    }
    setState(o, 'hit'); o.stun = Math.max(6, A.hs + (counter ? 6 : 0));
    if (oAir) o.vx = f.dir * .03;
    push(o, f, last ? A.push : A.push * .2);
  }
  function hurt(o, n) { o.hp = Math.max(game.free ? 1 : 0, o.hp - n); }
  function knockOut(f, o, fast) {
    setState(o, 'ko'); o.koFast = !!fast; o.atk = null; o.airAtk = null; game.hitstop = 22; game.shake = .14; H.play('ko', 1); H.voice(o, 'fa', 1); H.roar(); H.ko(f, o); endRound(f.slot, 'K.O.');
  }
  // a strike met by a waiting COUNTER: the striker reels, and the answer follows by itself
  function reversal(f, o, A, hx, hy) {
    f.hitDone = true; f.atk = null; f.airAtk = null; f.vx = 0; f.buffer = null; setState(f, 'hit'); f.hurtClip = 'hurt1'; f.hitLow = false; f.recoil = .4; f.stun = 48;
    const M = o.body.moves.ctr, d = Math.abs(o.x - f.x);
    startAttack(o, { ...M, sure: true, dmg: M.dmg + Math.round(A.dmg * A.hitF.length * .4), advance: Math.max(0, Math.min(1.3, d - BODY - M.reach + .12)) });
    game.hitstop = 16; game.shake = .05; H.flash(.35); fx.impact(hx, hy, .15, 'parry', 1.2, -f.dir); fx.ring(hx, hy, .1, 'parry', 1.9, 20, .05);
    H.play('parry', 1, 1, .04); H.pop('COUNTER!', o, '#67e8f9'); H.buzz(30);
  }

  // ================================================================ grabs: caught, held, thrown
  // A grab goes through a guard and through a waiting counter, but misses anyone crouching, in the air or being struck.
  function tryGrab(f, o) {
    if (o.state === 'grab' && o.t >= GRAB.startup - 2 && o.t < GRAB.startup + GRAB.active) { letGo(f, o, 'CLASH!'); return; }
    if (!(canAct(o) || ['attack', 'parry', 'grab', 'land'].includes(o.state)) || o.y > .05 || o.crouchAmt > .5) return;
    if (Math.abs(o.x - f.x) > GRAB.reach) return;
    pose(f); pose(o); setState(f, 'throw'); setState(o, 'held'); f.gr = o.gr = new Grapple(f, o); o.atk = null; f.airAtk = o.airAtk = null; o.dash = null; f.slide = o.slide = 0; o.hurtClip = 'hurt2'; o.dir = -f.dir; f.thrown = false;
    o.breakAt = o.cpu && !game.dummy && rand() < AI[game.diff].brk ? 10 + (rand() * 14 | 0) : -1;
    game.hitstop = 9; game.shake = .05; H.play('grab', 1, .9); H.play('block', .6, .6); fx.impact(f.x + f.dir * .4, 1.3, .2, 'grab', .5, 0); H.buzz(45);
    H.pop('GRABBED!', o, '#fb923c'); H.alert(o, true);
  }
  function letGo(f, o, text) {
    for (const p of [f, o]) { unhand(p); setState(p, 'blockstun'); p.stun = 16; p.guardLow = false; p.atk = null; p.buffer = null; p.y = p.z = p.spin = 0; }
    push(o, f, .55); push(f, o, .55); game.hitstop = 8; H.play('block', 1); H.alert(o, false);
    fx.impact((f.x + o.x) / 2, 1.3, .15, 'block', .8, 0); H.pop(text, o, '#93c5fd');
  }
  // a body leaves the hold: its last pose fades into whatever it does next
  function unhand(p) { if (!p.gr) return; pose(p); const w = p.gr.f === p ? p.gr.wA : p.gr.wV; p.gr = null; let u = 1; while (u > 0 && ease(u) > w) u -= .02; p.lastW = p.last ? u : 0; }   // from as much of it as shows now
  function throwStep(f, o) {
    const g = f.gr, T = g?.T, caught = o.state === 'held'; if (!g) { setState(f, 'idle'); return; }
    if (caught) {
      o.dir = -g.dir;
      // near a wall: both move in first, so that the landing is on the floor
      const fin = g.x0 + g.dir * (T.fly ? T.fly.x + T.fly.slide + .4 : T.turn ? -1.5 : 1.6), over = Math.abs(fin) - WALL; if (over > 0 && f.t < T.hit - 10) g.x0 -= Math.sign(fin) * Math.min(.035, over);
      if (f.t <= BREAK && (o.buffer?.btn === 'gr' || f.t === o.breakAt)) { letGo(f, o, 'ESCAPED!'); return; }
      if (f.t === BREAK + 1) { H.alert(o, false); H.pop(T.name.toUpperCase() + '!', f, '#fdba74'); }
      if (f.t === T.up - 3) { H.play('whoosh', .8, .6); H.voice(o, 'hu', .8, .8); }
      if (f.t === (T.release || T.hit - 9)) H.play('whoosh', .9, .75);
    }
    if (T.turn && f.t === 48) { f.dir = -g.dir; f.yaw = f.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }   // he has turned his back
    g.step(f.t);
    f.x = fix(g.hips(g.A).x); if (o.gr) o.x = fix(g.hips(g.V).x);
    if (caught && f.t >= T.hit) {
      const side = T.turn ? -g.dir : g.dir, L = o.body.lie, at = g.hips(g.V);   // land: whether the one on the floor faces the thrower or away
      hurt(o, GRAB.dmg); o.buffer = null; o.combo = 1; f.thrown = true; o.y = o.z = o.spin = 0; o.dir = side * T.land; o.away = T.land > 0; o.yaw = o.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      fx.slam(at.x, f.def.fx); game.hitstop = 9; game.shake = .2; H.play('ko', .8, 1.25); H.play('kick', 1, .6); H.buzz(60); H.flash(.14); H.hit(f, o, null);
      const lose = o.body.clips.lose.userData;
      if (o.hp <= 0) { knockOut(f, o, true); o.t = Math.round((lose.land - lose.fall + .1) * 60); } else { H.voice(o, 'fa', .9); setState(o, 'down'); o.t = downFrames(o) - DOWN_FRAMES - 10; }   // already on the floor
    }
    if (o.gr && o.state !== 'held') { o.x = fix(g.hips(g.V).x - o.dir * o.body.lie.z); if (g.wV <= 0) o.gr = null; }
    if (f.t >= T.out) { f.x = fix(g.hips(g.A).x - (T.turn ? -1 : 1) * g.dir * f.body.stand.x); f.dir = T.turn ? -g.dir : g.dir; f.yaw = f.dir > 0 ? Math.PI / 2 : -Math.PI / 2; unhand(f); setState(f, 'idle'); }
  }

  // ================================================================ the super: a film where there is one, a flurry where not
  // The film grows out of the fight: as the blow lands, time slows, the stage goes dark and the camera swings round to the
  // place from which the film's first picture was taken (the two in exactly this pose: the films were made from it). Its last
  // picture is again one of the game: the winner on guard, the other on the floor, seen from the side the winner stands left on. The fight goes on from there.
  function startCine(f, o) {
    const su = f.body.moves.su;
    f.slide = o.slide = 0; o.atk = o.airAtk = null; o.y = 0; o.vy = 0; f.atk = null; f.buffer = o.buffer = null; o.dir = -f.dir; o.hurtClip = su.up > 1.28 ? 'hurt1' : 'hurt2';
    game.shake = .16; H.flash(.45); H.play('kick', 1, .8); H.play('ko', .7, .7); H.buzz(60);
    if (!H.film(f, o)) { flurry(f, o); return; }
    const at = tipOf(f, su); if (at) fx.impact(at.x, at.y, at.z, 'hit', 1, f.dir);
    const c = { f, o, t: 0, lead: true, x: (f.x + o.x) / 2, d: Math.abs(o.x - f.x), from: f.anim.t }; setState(f, 'strike'); setState(o, 'struck'); f.cineT = c.from; o.cineT = 0; game.cine = c;
    H.play('whoosh', .9, .45);
  }
  function flurry(f, o) { setState(o, 'held'); setState(f, 'rush'); game.hitstop = 10; H.voice(f, 'su', 1); }
  const filmGap = f => Math.max(PUSHBOX, f.body.moves.su.reach + BODY - .04);
  function cineStep() {
    const c = game.cine, { f, o } = c; c.t++;
    if (c.lead) {
      // the blow has landed: a moment of stillness, then slow motion up to the pose the film starts from
      const u = Math.min(1, c.t / LEAD), k = ease(Math.max(0, (u - .12) / .88)), su = f.body.moves.su, gap = lerp(c.d, filmGap(f), ease(Math.min(1, c.t / 14)));
      f.x = c.x - f.dir * gap / 2; o.x = c.x + f.dir * gap / 2; f.z = o.z = f.spin = o.spin = 0; f.cineT = lerp(c.from, su.hit + .02, u); o.cineT = .2 * ease(u); for (const p of [f, o]) { p.recoil = 0; animStep(p); }
      game.cam.film = { ...SHOT_IN, yaw: SHOT_IN.yaw - (f.dir < 0 ? Math.PI : 0), x: c.x, w: k, turn: f.dir < 0 ? -Math.PI : 0, fx: f.def.fx };
      if (c.t >= LEAD && game.sync) { c.lead = false; c.t = 0; H.cine(f, o, none); }
      else if (c.t >= LEAD) { c.lead = false; c.t = 0; if (!H.cine(f, o, ok => { if (game.cine !== c) return; game.cine = null; if (ok === false) { game.cam.film = null; flurry(f, o); } else afterFilm(f, o); })) { game.cine = null; game.cam.film = null; flurry(f, o); } }
    } else if (c.t > (game.sync ? FILM : 60 * 9)) { game.cine = null; H.cineEnd(); afterFilm(f, o); }   // two phones: after the same time on both. One: a film that never ends
  }
  // where the film leaves them: each on their own side, the winner on guard, the other lying there
  function pose0(f, o) {
    const mid = Math.max(-WALL + 1.6, Math.min(WALL - 1.6, (f.x + o.x) / 4)), lose = o.body.clips.lose.userData;
    const s = f.dir; o.dir = -s; f.yaw = s * Math.PI / 2; o.yaw = -f.yaw; f.x = mid - s * .78; o.x = mid + s * .62; for (const p of [f, o]) { p.y = p.z = p.spin = p.slide = p.bend = p.lean = p.vy = p.vx = 0; p.lastW = 0; p.anim.fade = 1; p.anim.prev = null; }
    setState(f, 'idle'); f.anim.idleT = 0; f.anim.cur = 'idle'; f.anim.t = 0; setState(o, 'down'); o.t = Math.round((lose.rest - lose.fall) * 60); o.lie = 26; o.anim.cur = 'lose'; o.anim.t = lose.fall + o.t / 60; o.away = false;
    game.cam.film = { ...SHOT_OUT, yaw: s < 0 ? -Math.PI : 0, x: mid, w: 1, turn: s < 0 ? -Math.PI : 0, fx: f.def.fx, out: true };
  }
  function afterFilm(f, o) {
    pose0(f, o); hurt(o, SUPER_DMG); H.combo(f, 10); H.hit(f, o, null); H.roar(); game.hitstop = 10;
    if (o.hp <= 0) { const t = o.t; knockOut(f, o, true); o.t = t; game.hitstop = 14; game.shake = 0; }
  }
  function rushStep(f, o) {
    const R = f.body.rush, i = R.hitF.indexOf(f.t);
    if (o.state === 'held') {
      o.dir = -f.dir; const want = f.x + f.dir * .74; if (Math.abs(want) > WALL) { o.x = Math.sign(want) * WALL; f.x = o.x - f.dir * .74; } else o.x += (want - o.x) * .3;
      if (i >= 0 && i < R.hitF.length - 1) {
        fx.impact(f.x + f.dir * .5, 1 + (i % 3) * .2, .15, 'hit', .9, f.dir); game.hitstop = 5; game.shake = .07; H.play(i % 2 ? 'kick' : 'punch', 1, .95); H.combo(f, i + 1); H.voice(o, 'hu', .8, .5); H.hit(f, o, null);
        o.hurtClip = o.hurtClip === 'hurt1' ? 'hurt2' : 'hurt1'; setState(o, 'held');
      } else if (i >= 0) { finishSuper(f, o); return; }
    }
    if (f.t >= R.total) setState(f, 'idle');
  }
  function finishSuper(f, o) {   // the last blow of the flurry
    hurt(o, SUPER_DMG); o.z = o.spin = 0; H.combo(f, 10);
    fx.special(f.def.fx, o.x - f.dir * .15, 1.15, .1, f.dir, o.body, true); game.hitstop = 8; game.shake = .24; H.flash(.5); H.play('im_' + f.id, 1, 1, .02); H.roar(); H.buzz(80); H.hit(f, o, null);
    if (o.hp <= 0) { knockOut(f, o, true); push(o, f, 1.3); return; }
    setState(o, 'down'); push(o, f, 1.3); H.voice(o, 'fa', 1);
  }

  // the one struck slides back over the next frames, so the impact itself shows the strike touching;
  // against the wall the striker is pushed away instead
  function push(o, f, amount) { o.slide = f.dir * amount; if (f.dir === o.dir && f.state === 'blockstun') o.slide = -o.dir * amount; }
  function slide(f) {
    if (!f.slide) return;
    const s = f.slide * .22; f.slide -= s; if (Math.abs(f.slide) < .004) f.slide = 0;
    const nx = f.x + s;
    if (Math.abs(nx) > WALL) { f.x = Math.sign(nx) * WALL; game.p[1 - f.slot].x -= Math.sign(nx) * (Math.abs(nx) - WALL); } else f.x = nx;
  }
  function separate(a, b) {
    if ([a, b].some(f => ['ko', 'throw', 'rush'].includes(f.state))) return;
    // one lying on the floor takes more room; the one standing steps off it over a few frames, and the body on the floor stays put
    const fa = onFloor(a), fb = onFloor(b), box = fa || fb ? DOWN_BOX : PUSHBOX, d = b.x - a.x, gap = Math.abs(d);
    if (gap >= box) return;
    const s = Math.sign(d) || (a.slot === 0 ? 1 : -1); let over = box - gap;
    if (fa || fb) over = Math.max(Math.min(over, .03), PUSHBOX - gap);
    const wa = fa === fb ? .5 : fa ? 0 : 1; a.x -= s * over * wa; b.x += s * over * (1 - wa);
    for (const [p, q] of [[a, b], [b, a]]) if (Math.abs(p.x) > WALL) { const e = Math.abs(p.x) - WALL; p.x = Math.sign(p.x) * WALL; q.x -= Math.sign(p.x) * e; }
  }

  // ================================================================ rounds
  function flow() {
    if (game.show) {
      if (game.phase === 'end' && game.phaseT === 64) { const w = game.p[game.winner]; setState(w, 'win'); w.y = 0; H.cheer(game.winner); }
      if (game.phase === 'end' && game.phaseT === 330) H.over();
      return;
    }
    if (game.free) return;
    if (game.phase === 'intro') {
      if (game.phaseT === 1) H.say(`ROUND ${game.round}`, opt.place ? opt.place() : '');
      if (game.phaseT === 70) H.say('FIGHT!');
      if (game.phaseT === 110) { H.say(''); game.phase = 'fight'; }
    } else if (game.phase === 'fight' && game.timer <= 0) {
      const [a, b] = game.p; endRound(a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1, 'TIME');
    } else if (game.phase === 'end') {
      const perfect = game.winner >= 0 && game.marks[game.winner].at(-1) === '★';
      if (perfect && game.phaseT === 58) { const w = game.p[game.winner]; H.say('PERFECT!', `${w.name} WINS WITHOUT A SCRATCH`, 'perfect'); H.play('perfect', 1, 1, 0); H.roar(); H.flash(.4); for (let i = 0; i < 3; i++) fx.sparks(w.x + (i - 1) * .6, 1.4 + i * .2, -.2, 'gold', 34, .085, 0, { life: 55, grav: .0014, h: .02 }); }
      if (game.phaseT === 70 && game.winner >= 0) { const w = game.p[game.winner]; if (w.state !== 'ko') { setState(w, 'win'); w.y = 0; } }
      if (game.phaseT === (perfect ? 250 : 210)) { if (game.wins[0] >= ROUNDS_TO_WIN || game.wins[1] >= ROUNDS_TO_WIN) H.over(); else { game.round++; startRound(); } }
    }
  }
  function endRound(winner, text) {
    if (game.phase !== 'fight' || game.free) return;
    game.phase = 'end'; game.phaseT = 0; game.winner = winner; if (game.show) return;
    if (winner >= 0) { game.wins[winner]++; game.marks[winner].push(game.p[winner].hp >= 100 ? '★' : '●'); }
    H.say(text, winner >= 0 ? `${game.p[winner].name} WINS THE ROUND` : 'DRAW'); H.marks();
  }
  function startRound() {
    for (const f of game.p) { Object.assign(f, fresh(f.slot)); f.recent = []; f.ai = { plan: null, wait: 0, seen: 0 }; }
    game.timer = ROUND_FRAMES; game.phase = game.free ? 'fight' : 'intro'; game.phaseT = 0; game.hitstop = 0; game.freeze = game.cine = null; game.cam.film = null;
  }
  // seed: given when two phones fight, the same on both
  function startMatch(seed) {
    game.wins = [0, 0]; game.marks = [[], []]; game.round = 1; game.rng = (seed ?? (Date.now() & 0xffff)) + 1; game.paused = false; game.result = null; game.tick = game.frame = 0;
    for (const f of game.p) { f.superUsed = false; f.superAt = f.atkN = f.staleN = f.extra = f.chain = 0; f.tipWas = null; f.yaw = f.slot === 0 ? Math.PI / 2 : -Math.PI / 2; f.anim = { cur: 'idle', t: 0, prev: null, pt: 0, fade: 1, idleT: f.slot ? .9 : .2, walkT: 0 }; }
    startRound(); H.marks(); game.on = true; }
  // ================================================================ two phones: is it still the same fight, and what it takes to make it so again
  const plain = () => !game.cine && !game.freeze && game.p.every(f => !f.gr && !f.lastW && !['throw', 'held', 'rush', 'strike', 'struck'].includes(f.state));
  // one number for everything that matters right now
  function sum() {
    let h = 2166136261; const add = v => { h = Math.imul(h ^ (v | 0), 16777619) >>> 0; };
    for (const f of game.p) { for (const v of [f.x * 500, f.y * 500, f.hp, f.t, f.dir, f.stun, f.combo]) add(Math.round(v)); for (const c of f.state) add(c.charCodeAt(0)); } add(game.timer); add(game.hitstop); add(game.rng); return h;
  }
  const SKIP = new Set(['slot', 'id', 'body', 'cpu', 'def', 'name', 'ai', 'gr', 'last', 'tipWas', 'voiceAt', 'voiceSrc', 'fxKind']), OF_GAME = ['phase', 'frame', 'tick', 'timer', 'hitstop', 'phaseT', 'round', 'wins', 'marks', 'rng', 'winner'];
  // the whole fight as plain data, or null in the middle of a throw or a super
  function save() { if (!plain()) return null; return JSON.parse(JSON.stringify({ g: Object.fromEntries(OF_GAME.map(k => [k, game[k]])), p: game.p.map(f => Object.fromEntries(Object.entries(f).filter(([k]) => !SKIP.has(k)))) })); }
  function load(s) { Object.assign(game, structuredClone(s.g)); game.cine = game.freeze = null; game.cam.film = null; game.p.forEach((f, i) => { f.gr = f.last = f.tipWas = null; Object.assign(f, structuredClone(s.p[i])); }); H.marks(); }
  // an exhibition begins, or goes on with a new opponent
  function exhibit(a, b) { game.p = [a, b]; game.show = game.free = game.on = true; game.result = null; game.diff = 2; startRound(); }
  // the arena: the result comes from outside. The winner finishes the loser with the super, wherever the two are.
  function settle() {
    const { w } = game.result, f = game.p[w], o = game.p[1 - w];
    if (game.result.done || game.hitstop || game.freeze || !(canAct(f) || f.state === 'getup') || ['throw', 'rush', 'held', 'down', 'getup'].includes(o.state) || o.y > 0) return;
    game.result.done = true; f.dir = Math.sign(o.x - f.x) || f.dir; setState(f, 'idle'); setState(o, 'idle'); o.buffer = null; game.free = false; game.phase = 'fight'; o.hp = 1; f.hp = Math.max(f.hp, 40); o.dNow = 5;
    startAttack(f, { ...f.body.moves.su, sure: true, advance: Math.max(0, Math.abs(o.x - f.x) - BODY - f.body.moves.su.reach + .2) });
  }

  // ================================================================ animation (driven by the simulation's clock)
  const FADE = 6;
  function animTarget(f) {
    const B = f.body, dur = n => B.clips[n].duration, lose = B.clips.lose.userData, o = game.p[1 - f.slot];
    const low = () => { f.anim.idleT += 1 / 60; return ['crouch', f.anim.idleT % dur('crouch')]; };
    if (f.airAtk) return [f.airAtk.clip, Math.min(f.airAtk.t0 + f.airT / 60 * f.airAtk.rate, f.airAtk.t1)];
    switch (f.state) {
      case 'attack': { const A = f.atk, t = f.t > A.total - 4 || !f.extra ? f.t : Math.max(lastF(A) + A.active, f.t - f.extra); return [A.clip, Math.min(A.t0 + t / 60 * A.rate, A.t1)]; }
      case 'hit': return f.hitLow ? low() : [f.hurtClip, Math.min(f.t / 60 * 1.25, dur(f.hurtClip) - .02)];
      case 'block': return ['block1', Math.min(f.t / 60 * 1.8, dur('block1') * .3)];
      case 'blockstun': return f.guardLow ? low() : ['block1', dur('block1') * .3];
      case 'crouch': case 'cblock': return low();
      case 'jump': { const u = B.clips.jump.userData; return ['jump', u.takeoff + (u.land - u.takeoff) * Math.min(1, f.t / FLIGHT)]; }
      case 'dashf': case 'dashb': return [f.state, Math.min(1, f.t / DASH[f.state].t) * (dur(f.state) - .02)];
      case 'grab': return ['dashf', Math.min(1, f.t / (GRAB.startup + 4)) * dur('dashf') * .55];
      case 'parry': return ['block1', Math.min(f.t / 60 * 2.6, dur('block1') * .3)];
      case 'throw': f.anim.idleT += 1 / 60; return f.t < 8 ? ['dashf', dur('dashf') * .55] : ['idle', f.anim.idleT % dur('idle')];
      case 'rush': { const g = B.rush.segs.findLast(g => f.t >= g.at); return g ? [g.clip, Math.min(g.t0 + (f.t - g.at) / 60 * g.rate, g.t1)] : ['dashf', dur('dashf') * .5]; }
      case 'strike': return [B.moves.su.clip, f.cineT];
      case 'struck': return [f.hurtClip, f.cineT];
      case 'held': return [f.hurtClip, Math.min(f.t / 60 * 1.25, .3)];
      case 'land': return ['jump', Math.min(B.clips.jump.userData.land + f.t / 60 * 1.4, dur('jump') - .02)];
      case 'down': return ['lose', Math.min(lose.fall + f.t / 60, dur('lose') - .02)];
      case 'getup': return ['getup', Math.min(f.t / 60 * GETUP_RATE, dur('getup') - .02)];
      case 'walkf': f.anim.walkT += 1 / 60 * 1.6; return ['walkf', f.anim.walkT % dur('walkf')];
      case 'walkb': f.anim.walkT += 1 / 60 * 1.6; return ['walkb', f.anim.walkT % dur('walkb')];
      case 'ko': return ['lose', Math.min((f.koFast ? lose.fall : 0) + f.t / 60, dur('lose') - .02)];
      case 'win': return ['win', Math.min(f.t / 60, dur('win') - .02)];
      default: f.anim.idleT += 1 / 60; return ['idle', f.anim.idleT % dur('idle')];
    }
  }
  function animStep(f) {
    const [name, t] = animTarget(f), A = f.anim;
    // a new move fades in over the last one. Cut short while it is still coming in, the one that shows most stays as the start.
    if (name !== A.cur) { if (A.fade > .5 || !A.prev) { A.prev = A.cur; A.pt = A.t; A.fade = 0; } else A.fade = 1 - A.fade > .9 ? 0 : A.fade * .5; if (A.prev === name) { A.prev = A.cur; A.pt = A.t; A.fade = 0; } A.cur = name; }
    A.t = t; A.fade = Math.min(1, A.fade + 1 / (name === 'getup' || A.prev === 'getup' ? 12 : f.state === 'attack' || f.airAtk ? 4 : name === 'crouch' || A.prev === 'crouch' ? 8 : FADE));
    // crouchAmt: how low the body is, which decides whether a high attack passes over it
    const low = f.state === 'crouch' || f.state === 'cblock' || (f.state === 'blockstun' && f.guardLow) || (f.state === 'hit' && f.hitLow);
    f.crouchAmt += ((low ? 1 : 0) - f.crouchAmt) * .3;
    // struck or blocking while low, the body stays in its crouch: it folds over the blow and comes back
    if (f.state !== 'hit' && f.state !== 'blockstun') f.recoil *= .8; else f.recoil *= .93;
    const bend = f.state === 'blockstun' && f.guardLow ? .25 * f.recoil : f.state === 'hit' && f.hitLow ? .3 * f.recoil : 0;
    const lean = f.state === 'hit' && f.hitLow ? (f.hurtClip === 'hurt1' ? -.55 : .6) * f.recoil : f.state === 'blockstun' && f.guardLow ? .3 * f.recoil : 0;
    f.bend += (bend - f.bend) * .3; f.lean += (lean - f.lean) * .35;
    const won = f.state === 'win', want = (f.dir > 0 ? Math.PI / 2 : -Math.PI / 2) * (won ? .3 : 1); f.yaw += (want - f.yaw) * (won ? .07 : .35);   // the winner turns to the camera
    // thrown down facing away: they turn round while getting up
    if (f.away) { const n = f.body.clips.getup.userData.up / GETUP_RATE * 60; if (f.state === 'getup') f.yaw = want * (1 - 2 * ease(Math.max(0, Math.min(1, (f.t / n - .3) / .7)))); else if (f.state !== 'down' && f.state !== 'ko') { f.away = false; f.dir = -f.dir; f.yaw = -want; } }
  }
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _ax = V3(), XAX = V3(1, 0, 0);
  function turnWorld(bone, q) {
    bone.parent.updateWorldMatrix(true, false); bone.updateWorldMatrix(false, false);
    bone.getWorldQuaternion(_qb); bone.parent.getWorldQuaternion(_qc).invert();
    bone.quaternion.copy(_qc.multiply(_qa.copy(q).multiply(_qb))); bone.updateWorldMatrix(false, true);
  }
  const _t = new THREE.Quaternion();
  function turnBone(bone, gq, ang) { if (bone) turnWorld(bone, _t.setFromAxisAngle(_ax.copy(XAX).applyQuaternion(gq).normalize(), ang)); }
  // bend the legs on top of whatever clip plays: thighs forward, shins back, feet flat, the hips lowered to keep the feet down
  function bendLegs(f, amt) {
    const B = f.body, b = B.bones; if (!B.legs || amt < .01) return 0;
    const a = amt * THREE.MathUtils.degToRad(58), gq = B.group.getWorldQuaternion(new THREE.Quaternion());
    turnBone(b.Spine02 || b.Spine, gq, a * .35);
    for (const s of ['Left', 'Right']) { turnBone(b[s + 'UpLeg'], gq, -a); turnBone(b[s + 'Leg'], gq, 2 * a); turnBone(b[s + 'Foot'], gq, -a); }
    return (B.legs.l1 + B.legs.l2) * (1 - Math.cos(a));
  }
  // put the body where the simulation says it is
  function pose(f) {
    const A = f.anim, B = f.body;
    // the mixer writes a bone only when its own value changes, so what was bent on top last time is taken back first
    if (B.clean) { for (let i = 0; i < B.all.length; i++) B.all[i].quaternion.copy(B.clean[i]); B.bones.Hips.position.copy(B.cleanP); }
    for (const [n, a] of Object.entries(B.actions)) {
      const w = n === A.cur ? A.fade : n === A.prev ? 1 - A.fade : 0;
      a.setEffectiveWeight(w); a.enabled = w > 0;
      if (n === A.cur) a.time = A.t; else if (n === A.prev) a.time = A.pt;
    }
    B.mixer.update(0);
    if (!B.clean) B.clean = B.all.map(b => b.quaternion.clone()); else for (let i = 0; i < B.all.length; i++) B.clean[i].copy(B.all[i].quaternion); B.cleanP.copy(B.bones.Hips.position);
    const g = B.group; g.rotation.y = f.yaw + f.spin; g.position.set(f.x, 0, f.z); g.updateMatrixWorld(true);
    const drop = bendLegs(f, f.bend);
    if (Math.abs(f.lean) > .01) { const gq = g.getWorldQuaternion(new THREE.Quaternion()), b = B.bones; turnBone(b.Spine, gq, f.lean * .5); turnBone(b.Spine01 || b.Spine1, gq, f.lean * .3); turnBone(b.Spine02 || b.Spine2, gq, f.lean * .3); }
    g.position.y = f.y - drop; g.updateMatrixWorld(true);
    if (f.gr) { const own = f.gr.f === f, w = own ? f.gr.wA : f.gr.wV; f.last = wear(B, f.gr, own ? f.gr.A : f.gr.V, w); if (w < .99) f.lastW = 0; }
    else if (f.lastW > 0 && f.last) fade(B, f.last, ease(f.lastW));
    if (onFloor(f) || f.state === 'ko') for (const S of ['Left', 'Right']) {   // hands and feet rest on the floor, not in it
      const h = B.bones[S + 'Hand'].getWorldPosition(V3()); if (h.y < .05) { h.y = .05; reachFor(f, S, h, 1); }
      const u = B.bones[S + 'UpLeg'], a = u.getWorldPosition(V3()), e = B.bones[S + 'Foot'].getWorldPosition(V3()), low = Math.min(e.y - .07, B.bones[S + 'ToeBase'].getWorldPosition(V3()).y - .03);
      if (low < 0) { const d = e.clone().sub(a).normalize(); e.y -= low; turnWorld(u, _q.setFromUnitVectors(d, e.sub(a).normalize())); }
    }
  }
  // put a hand on a point: bend the elbow to the right distance, then swing the whole arm onto it
  const _s = V3(), _e = V3(), _h = V3(), _u = V3(), _w = V3(), _q = new THREE.Quaternion(), _a2 = V3();
  function reachFor(f, side, target, w) {
    const b = f.body.bones, arm = b[side + 'Arm'], fore = b[side + 'ForeArm'], hand = b[side + 'Hand']; if (!arm || !fore || !hand || w < .02) return;
    arm.getWorldPosition(_s); fore.getWorldPosition(_e); hand.getWorldPosition(_h);
    const T = _h.clone().lerp(target, w), l1 = _s.distanceTo(_e), l2 = _e.distanceTo(_h), d = THREE.MathUtils.clamp(_s.distanceTo(T), Math.abs(l1 - l2) + .02, (l1 + l2) * .985);
    _u.subVectors(_s, _e).normalize(); _w.subVectors(_h, _e).normalize();
    const now = Math.acos(THREE.MathUtils.clamp(_u.dot(_w), -1, 1)), want = Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    _a2.crossVectors(_u, _w); if (_a2.lengthSq() < 1e-6) _a2.set(0, 0, 1); _a2.normalize();
    turnWorld(fore, _q.setFromAxisAngle(_a2, want - now));
    hand.getWorldPosition(_h); _u.subVectors(_h, _s).normalize(); _w.subVectors(T, _s).normalize(); turnWorld(arm, _q.setFromUnitVectors(_u, _w));
  }
  // the hands that go for a grab (from the moment it holds, grapple.js moves the whole body)
  function hands(f) {
    const reach = f.state === 'grab' && f.t <= GRAB.startup + GRAB.active + 4;
    for (const [k, side, z] of [['gripL', 'Left', -1], ['gripR', 'Right', 1]]) {
      f[k] = f.gr ? 0 : f[k] + ((reach ? 1 : 0) - f[k]) * (game.paused ? 0 : .3); if (f[k] < .03) continue;
      reachFor(f, side, V3(f.x + f.dir * .66, 1.34, z * f.dir * .14), f[k]);
    }
  }
  // what comes off the body this step: the special's element while it winds up and strikes, the counter's light while it waits,
  // the glow of the hands that go for a grab
  function streamFx(f) {
    const ice = game.freeze && game.freeze.f === f, m = (f.state === 'attack' && f.atk.special) ? f.atk : f.state === 'strike' ? f.body.moves.su : f.state === 'rush' ? f.body.moves.sp : null, end = m ? lastF(m) + m.active : 0;
    const kind = f.state === 'parry' && f.t >= PARRY.from && f.t <= PARRY.to ? 'parry' : (f.state === 'grab' && f.t <= GRAB.startup + GRAB.active) || (f.state === 'throw' && f.t < SEIZE) ? 'grab' : '';
    const on = f.state === 'rush' ? 1 : f.state === 'strike' ? (game.cine?.lead ? { fire: .7, shadow: .5, thunder: .28, gold: .45 }[f.def.fx] : 0) : m ? (f.t <= end + 4 ? Math.min(1, Math.max(ice ? 1 : 0, f.t / (m.startup * .45))) : 0) : kind ? 1 : 0;
    if (kind) f.fxKind = kind; else if (m) f.fxKind = '';
    fx.stream(f, on, m?.bone, m && f.state !== 'rush' && f.t < m.startup - 7, f.fxKind || '', (m?.super && f.state !== 'strike') || f.state === 'rush');
  }
  // what the camera should care about: closer and from an angle for grabs and specials, face to face for a super
  function view() {
    const c = game.cam, [a, b] = game.p, who = [a, b].find(f => ['throw', 'rush'].includes(f.state)) || [a, b].find(f => f.state === 'attack' && f.atk.special); let z = 0, y = 0, at = 0, dark = 0, lift = 0;
    if (c.film && c.film.out) { c.film.k = (c.film.k ?? 1) - 1 / 44; c.film.w = ease(Math.max(0, Math.min(1, c.film.k))); if (c.film.k <= 0) c.film = null; }
    if (game.cine) { dark = 1; z = c.zoom; y = c.yaw; at = c.at; lift = c.lift; }
    else if (game.freeze) { const f = game.freeze.f; z = 1; y = -.62 * f.dir; at = f.x - (a.x + b.x) / 2 + f.dir * .1; dark = 1; lift = .28; }
    else if (who) { const th = who.state === 'throw'; z = who.state === 'rush' ? .5 : th ? (who.t < SEIZE - 2 ? .42 : -.07) : .2; y = (who.state === 'rush' ? Math.sin(who.t * .035) * .5 : th ? .2 : -.26) * (who.gr ? who.gr.dir : who.dir); dark = who.state === 'rush' ? .6 : 0; lift = th && who.gr && who.t > who.gr.T.up - 6 && who.t < who.gr.T.hit - 16 && !who.gr.T.fly ? .22 : 0; }
    const k = game.freeze ? .22 : .09; c.zoom += (z - c.zoom) * k; c.yaw += (y - c.yaw) * k; c.at += (at - c.at) * k; c.dark += (dark - c.dark) * .12; c.lift += (lift - c.lift) * k;
  }
  // one sixtieth of a second of everything that moves
  function tick() { const frozen = step(), slow = game.cine && game.cine.lead && game.tick % 3; if (!slow) fx.tick(); if (!frozen) for (const f of game.p) streamFx(f); else if (game.freeze) streamFx(game.freeze.f); else if (game.cine && !slow) streamFx(game.cine.f); }   // slow motion while the super swings into its film
  function apply() { for (const f of game.p) pose(f); hands(game.p[0]); hands(game.p[1]); fx.draw(game.p); }

  return { game, on, tick, apply, startMatch, startRound, fighter, makeBody, newFighter, exhibit, dropBody, loadMoves, loadGltf, superReady, setState, touch, pose, sum, save, load, pose0, filmGap, SHOT_IN, SHOT_OUT, LEAD, sim(n = 1) { while (n-- > 0) { tick(); for (const f of game.p) pose(f); hands(game.p[0]); hands(game.p[1]); } } };
}
