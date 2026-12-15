// Throws with weight. Two bodies share one choreography: the thrower steps, loads the hips, lifts and follows through with
// the feet planted on the floor and the hands really on the other body; the one thrown is carried by the trunk, while the
// arms, legs, head and the free half of the spine are simulated (gravity, inertia, joints that bend one way, the floor).
// All of it runs in the throw's own frame: the thrower starts at 0 facing +x, the other faces them; y is up, +z is the
// thrower's right. One step is one sixtieth of a second.
import * as THREE from 'three';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Qt = () => new THREE.Quaternion();
const DEG = Math.PI / 180, UP = V3(0, 1, 0), X = V3(1, 0, 0), Z = V3(0, 0, 1), clamp = THREE.MathUtils.clamp, ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const G = 9.81 / 3600;   // metres per step per step
const SPINE = ['Spine02', 'Spine01', 'Spine'];   // from the hips up (the bodies number them this way round)

// ================================================================ keys
// A track is [[frame, value], ...]; the curve runs smoothly through its keys. A third entry marks a hard stop: an impact.
function at(K, t, def = 0) {
  if (!K) return def; const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1];
  let i = 0; while (t >= K[i + 1][0]) i++;
  const [a, b] = [K[i], K[i + 1]], h = b[0] - a[0], u = (t - a[0]) / h, s = (b[1] - a[1]) / h;
  const slope = (j, side) => {   // the speed at key j: flat at the ends and where the direction turns, so nothing overshoots
    const p = K[j - 1], k = K[j], q = K[j + 1]; if (k[2]) return side < 0 ? s * 1.9 : s * 1.2; if (!p || !q) return 0;
    const l = (k[1] - p[1]) / (k[0] - p[0]), r = (q[1] - k[1]) / (q[0] - k[0]); if (l * r <= 0) return 0;
    const m = (q[1] - p[1]) / (q[0] - p[0]), c = 2.6 * Math.min(Math.abs(l), Math.abs(r)); return clamp(m, -c, c);
  };
  const m0 = slope(i, 1) * h, m1 = slope(i + 1, -1) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[1] + (u3 - u2) * m1;
}

// ================================================================ the choreography
// A: the thrower, V: the one thrown. x y z: where the hips are (metres); yaw: which way they face (0 = +x); p: the hips lean
// forward, r: to their right; tw: turn about the body's own length; sp ss st: the spine on top of that, forward, sideways, twisted; hp: head.
// feet: [side, from frame, frames, x, z, yaw]: steps. hands: [from frame, left, right]: what each hand holds (see GRIPS), '' = free.
// V.up: frame in which the feet leave the floor; V.hold: until when their hands hang on to the thrower; V.by: which half the
// thrower holds ('C' chest, 'P' hips), the other half hangs from it. hit: the impact. out: the thrower is back on guard.
// land: which way the fallen one faces (-1 the thrower, 1 away); turn: the thrower ends up facing the other way.
const CLINCH = {
  A: { x: [[0, 0], [6, .05], [14, .0], [22, .07], [30, .04]], y: [[0, .80], [8, .84], [15, .80], [23, .85], [30, .80]], z: [[0, 0], [10, .025], [20, -.025], [30, 0]], yaw: [[0, 0], [8, -9], [18, 9], [28, 0]], p: [[0, 14], [7, 9], [15, 15], [24, 10], [30, 14]], ss: [[0, 0], [9, 13], [19, 4], [29, 9]], sp: [[0, 12], [7, 4], [15, 10], [24, 4], [30, 10]], st: [[0, 0], [8, -9], [18, 10], [28, 0]] },
  V: { x: [[0, .66], [5, .59], [13, .68], [21, .60], [30, .63]], y: [[0, .86], [6, .83], [14, .87], [23, .82], [30, .86]], z: [[0, 0], [11, .03], [21, -.03], [30, 0]], yaw: [[0, 180], [9, 172], [19, 188], [29, 180]], p: [[0, 0], [5, 16], [13, 3], [21, 14], [30, 8]], ss: [[0, 0], [10, 5], [20, 13], [30, 8]], sp: [[0, 0], [5, 10], [13, 0], [21, 12], [30, 6]], st: [[0, 0], [9, 8], [19, -9], [29, 0]] },
  feetA: [['R', 5, 8, -.24, .20, 24], ['L', 15, 7, .26, -.19, -6]],
  feetV: [['R', 2, 7, .40, -.17, 172], ['L', 11, 8, .80, .19, 200], ['R', 20, 6, .36, -.18, 176]],
};
const after = (base, keys) => { const out = { ...base }; for (const [n, k] of Object.entries(keys)) out[n] = Array.isArray(k) ? [...(base[n] || [[0, 0], [28, 0]]).filter(q => q[0] < k[0][0]), ...k] : k; return out; };

export const THROWS = {
  // under the arms, up over the shoulder, and down with the whole weight behind it
  avsha: {
    name: 'Basement Slam', hit: 72, out: 104, land: -1, by: 'P', up: 43, hold: 46,
    A: after(CLINCH.A, { x: [[30, .04], [38, .16], [46, .16], [56, .08], [61, .10], [72, .52], [84, .48], [104, -.06]], y: [[30, .80], [39, .57], [48, .84], [56, .99], [61, .98], [72, .50, 1], [76, .45], [84, .48], [104, .84]], z: [[30, 0], [39, .05], [56, .03], [72, .02], [104, 0]],
      yaw: [[30, 0], [40, 8], [56, -4], [72, 4], [104, 0]], p: [[30, 14], [39, 42], [48, 20], [57, -7], [62, -4], [72, 44], [77, 50], [86, 42], [104, 8]], sp: [[30, 12], [39, 26], [50, 8], [58, -12], [63, 0], [72, 30], [78, 34], [88, 24], [104, 6]], ss: [[30, 0], [39, -8], [56, -6], [72, 0]], st: [[30, 0], [40, -6], [56, 4], [72, 0]] }),
    V: after(CLINCH.V, { x: [[30, .63], [39, .46], [48, .34], [57, .26], [61, .28], [72, .98, 1], [80, 1.04], [100, 1.06]], y: [[30, .86], [39, .86], [48, 1.16], [57, 1.46], [61, 1.47], [72, .15, 1], [76, .22], [81, .14], [100, .13]], z: [[30, 0], [40, -.02], [57, -.05], [72, 0]],
      yaw: [[30, 180]], p: [[30, 8], [39, 16], [48, 30], [57, 46], [61, 38], [72, -84, 1], [78, -90], [100, -90]], sp: [[30, 6], [39, 22], [48, 30], [57, 34], [62, 22], [72, 14, 1], [77, -6], [84, 2]], ss: [[30, 0], [57, -8], [72, 0]], st: [[30, 0]] }),
    feetA: [...CLINCH.feetA, ['R', 32, 6, .10, .24, 22], ['L', 33, 6, .34, -.24, -8], ['L', 62, 8, .86, -.31, -4], ['R', 63, 9, .12, .26, 14], ['R', 80, 9, -.30, .24, 14], ['L', 88, 9, .30, -.2, -6], ['R', 95, 8, 'end'], ['L', 98, 6, 'end']], feetV: [...CLINCH.feetV, ['L', 31, 6, .62, .2, 190]],
    hands: [[0, 'collarR', 'collarL'], [31, 'thighR', 'thighL'], [43, 'seatR', 'seatL'], [66, 'ribR', 'ribL'], [75, 'floorL', 'ribL'], [84, '', '']],
  },
  // once round by the collar, feet off the ground, and away
  kiko: {
    name: 'Midnight Swing', hit: 88, out: 104, land: 1, by: 'C', up: 44, hold: 52, release: 63,
    A: after(CLINCH.A, { x: [[30, .04], [38, .02], [52, 0], [63, .04], [74, .10], [90, .06], [104, .04]], y: [[30, .80], [38, .76], [50, .80], [62, .84], [72, .76], [84, .80], [104, .85]], z: [[30, 0], [50, -.03], [63, .04], [76, .02], [104, 0]],
      yaw: [[30, 0], [37, 16], [45, -34], [54, -142], [63, -262], [71, -336], [80, -372], [92, -362], [104, -360]], p: [[30, 14], [38, 8], [48, -8], [60, -10], [70, 16], [80, 18], [104, 8]], sp: [[30, 12], [38, 10], [48, -6], [60, -8], [70, 18], [80, 16], [104, 6]], ss: [[30, 0], [50, 8], [62, 8], [72, -6], [90, 0]], st: [[30, 0], [38, 14], [48, -16], [60, -22], [70, -26], [80, -10], [100, 0]] }),
    V: after(CLINCH.V, { x: [[30, .63], [38, .64]], y: [[30, .86], [38, .84], [48, .90], [56, 1.0], [63, 1.06]], z: [[30, 0]], yaw: [[30, 180]], p: [[30, 8], [38, 6], [48, 28], [56, 48], [63, 58]], sp: [[30, 6], [38, 10], [50, 10], [63, 6]], ss: [[30, 0]], st: [[30, 0]] }),
    orbit: [[37, .64], [46, .70], [54, .80], [63, .86]],   // how far the hips swing out
    fly: { x: 2.05, y: .17, yaw: [-82, -180], p: [58, 88], tw: [0, 150], slide: .42, rest: .13 },
    feetA: [...CLINCH.feetA, ['R', 33, 6, -.16, .20, 8], ['L', 41, 7, .02, .22, -90], ['R', 47, 7, -.20, -.02, -150], ['L', 54, 7, -.06, -.22, -235], ['R', 60, 8, .02, .22, -300], ['L', 69, 8, .30, -.14, -372], ['R', 82, 9, 'end'], ['L', 92, 8, 'end']], feetV: [...CLINCH.feetV, ['L', 33, 7, .66, .18, 190], ['R', 39, 6, .52, .10, 160]],
    hands: [[0, 'collarR', 'collarL'], [32, 'armR', 'napeL'], [64, 'trailL', 'trailR'], [78, '', '']],
  },
  // one hand on the throat, off the floor, and straight down
  idan: {
    name: 'Choke Slam', hit: 82, out: 112, land: -1, by: 'C', up: 46, hold: 79, kick: [50, 70],
    A: after(CLINCH.A, { x: [[30, .04], [39, .04], [52, .10], [66, .06], [71, .10], [82, .62], [94, .56], [112, -.10]], y: [[30, .80], [40, .70], [53, .97], [60, .99], [68, .99], [82, .50, 1], [86, .45], [94, .48], [112, .85]], z: [[30, 0], [52, -.03], [82, -.06], [112, 0]],
      yaw: [[30, 0], [40, -20], [52, 16], [68, 18], [82, 6], [112, 0]], p: [[30, 14], [40, 20], [52, 2], [60, -5], [68, -8], [82, 50], [87, 55], [96, 46], [112, 8]], sp: [[30, 12], [40, 14], [52, -2], [61, -9], [69, -12], [82, 30], [88, 34], [98, 24], [112, 6]], ss: [[30, 0], [42, 6], [54, -9], [68, -9], [82, 4], [100, 0]], st: [[30, 0], [40, -16], [52, 16], [68, 18], [82, 10], [104, 0]] }),
    V: after(CLINCH.V, { x: [[30, .63], [39, .52], [52, .52], [60, .50], [69, .46], [82, .80, 1], [90, .84], [110, .85]], y: [[30, .86], [39, .86], [52, 1.20], [59, 1.27], [69, 1.30], [82, .15, 1], [86, .21], [91, .14], [110, .13]], z: [[30, 0], [52, .03], [82, 0]],
      yaw: [[30, 180], [52, 176], [68, 182], [82, 180]], p: [[30, 8], [39, -4], [52, -10], [61, -4], [69, 4], [82, -86, 1], [88, -90], [110, -90]], sp: [[30, 6], [39, -6], [52, 4], [69, 8], [82, 14, 1], [87, -6], [94, 2]], ss: [[30, 0]], st: [[30, 0], [44, 5], [56, -6], [68, 5], [82, 0]] }),
    feetA: [...CLINCH.feetA, ['R', 32, 7, -.22, .24, 30], ['L', 34, 6, .28, -.22, -4], ['L', 72, 9, .92, -.33, -4], ['R', 74, 9, .16, .28, 14], ['R', 89, 9, -.26, .24, 14], ['L', 96, 9, .34, -.2, -6], ['R', 103, 8, 'end'], ['L', 106, 6, 'end']], feetV: [...CLINCH.feetV, ['L', 32, 7, .66, .18, 190]],
    hands: [[0, 'collarR', 'collarL'], [31, 'beltR', 'throat'], [58, 'wide', 'throat'], [74, 'beltR', 'throat'], [92, '', '']],
  },
  // turns in under the arm, hips below hips, and over the back
  tal: {
    name: 'Rasteira Shoulder Throw', hit: 64, out: 96, land: 1, turn: true, by: 'C', up: 43, hold: 41,
    A: after(CLINCH.A, { x: [[30, .04], [41, .20], [50, .12], [64, -.02], [76, -.04], [96, -.02]], y: [[30, .80], [41, .60], [50, .74], [58, .80], [64, .72], [72, .68], [80, .72], [96, .88]], z: [[30, 0], [41, 0], [64, 0]],
      yaw: [[30, 0], [35, 50], [42, 168], [50, 184], [64, 190], [96, 180]], p: [[30, 14], [36, 10], [42, 26], [50, 52], [58, 66], [64, 62], [74, 50], [96, 8]], sp: [[30, 12], [42, 22], [50, 34], [58, 40], [64, 42], [74, 34], [96, 6]], ss: [[30, 0], [42, 4], [52, -8], [64, -4], [80, 0]], st: [[30, 0], [36, 20], [42, 6], [52, 14], [64, 22], [80, 6], [96, 0]] }),
    V: after(CLINCH.V, { x: [[30, .63], [41, .50], [48, .32], [54, -.10], [59, -.62], [64, -1.0, 1], [72, -1.06], [94, -1.08]], y: [[30, .86], [41, .88], [48, 1.10], [54, 1.26], [59, .92], [64, .15, 1], [68, .22], [73, .14], [94, .13]], z: [[30, 0], [64, 0]],
      yaw: [[30, 180]], p: [[30, 8], [41, 26], [48, 74], [54, 146], [59, 212], [64, 266, 1], [70, 270], [94, 270]], sp: [[30, 6], [41, 16], [50, 34], [58, 22], [64, 10, 1], [69, -8], [76, 2]], ss: [[30, 0]], st: [[30, 0]] }),
    feetA: [...CLINCH.feetA, ['R', 31, 6, .30, .06, 80], ['L', 36, 7, .22, .20, 176], ['R', 38, 5, .22, -.18, 186], ['L', 74, 9, 'end'], ['R', 84, 9, 'end']], feetV: [...CLINCH.feetV, ['L', 32, 8, .62, .16, 186]],
    hands: [[0, 'collarR', 'collarL'], [31, 'wristR', 'pitR'], [66, 'wristR', 'wide'], [78, '', '']],
  },
};

// where a hand can take hold of the other body: bone, and how far from it (forward, up, to their right)
const GRIPS = {
  collarR: ['Spine', .13, .00, .13], collarL: ['Spine', .13, .00, -.13], armR: ['RightArm', 0, -.12, .05], napeL: ['Spine', -.06, .10, -.08],
  thighR: ['RightUpLeg', -.10, -.16, .04], thighL: ['LeftUpLeg', -.10, -.16, -.04], seatR: ['Hips', -.13, -.10, .12], seatL: ['Hips', -.13, -.10, -.12], ribR: ['Spine01', .10, 0, .15], ribL: ['Spine01', .10, 0, -.15],
  throat: ['neck', .07, -.01, 0], beltR: ['Hips', .12, .08, .12], wristR: ['RightForeArm', 0, -.18, 0], pitR: ['RightArm', .03, -.08, -.02],
};
// places for a free hand, in the frame of the thrower's own chest (forward, up, to the right)
const FREE = { wide: [.18, .06, .52], floorL: [.50, -.50, .16], trailL: [.42, -.10, .16], trailR: [.40, .02, .22] };

// ================================================================ a body made of directions
// The rest pose comes from the skin's bind pose, turned to face +x. Every bone is then "its rest turned by D".
function rigOf(body) {
  if (body.rig) return body.rig;
  let sk = null; body.root.traverse(o => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; });
  const turn = Qt().setFromAxisAngle(UP, Math.PI / 2), rest = {}, p = V3(), q = Qt(), s = V3();
  sk.bones.forEach((b, i) => { sk.boneInverses[i].clone().invert().decompose(p, q, s); rest[b.name] = { p: p.clone().applyQuaternion(turn), q: turn.clone().multiply(q).normalize() }; });
  const b = body.bones, wl = (m, n) => b[m].getWorldPosition(V3()).distanceTo(b[n].getWorldPosition(V3())), scale = Math.round(wl('LeftUpLeg', 'LeftLeg') / rest.LeftUpLeg.p.distanceTo(rest.LeftLeg.p) * 1e4) / 1e4;
  const off = (a, c) => rest[c].p.clone().sub(rest[a].p).multiplyScalar(scale), R = { rest, scale, off: {}, limb: {} };
  for (const [a, c] of [['Hips', 'Spine02'], ['Spine02', 'Spine01'], ['Spine01', 'Spine'], ['Spine', 'neck'], ['neck', 'Head'], ...['Left', 'Right'].flatMap(S => [['Spine', S + 'Shoulder'], [S + 'Shoulder', S + 'Arm'], ['Hips', S + 'UpLeg'], [S + 'Foot', S + 'ToeBase']])]) R.off[c] = off(a, c);
  const limb = (S, up, mid, end, hinge) => {
    const u = off(S + up, S + mid), l = off(S + mid, S + end), l1 = u.length(), l2 = l.length(); u.normalize(); l.normalize();
    const n = hinge ? hinge.clone() : V3().crossVectors(u, l); n.addScaledVector(u, -n.dot(u)).normalize();
    R.limb[S + up] = { names: [S + up, S + mid, S + end], l1, l2, u, l, n, inv1: basis(u, n).invert(), inv2: basis(l, n).invert() };
  };
  for (const S of ['Left', 'Right']) { limb(S, 'Arm', 'ForeArm', 'Hand'); limb(S, 'UpLeg', 'Leg', 'Foot', V3(0, 0, -1)); }
  R.ankle = (rest.LeftFoot.p.y - rest.LeftToeBase.p.y) * scale + .03;
  return body.rig = R;
}
const _m = new THREE.Matrix4(), _a = V3(), _b = V3(), _c = V3(), _d = V3(), _e = V3(), _q = Qt(), _r = Qt();
function basis(u, n) { const y = _a.copy(n).addScaledVector(u, -n.dot(u)).normalize(), z = _b.crossVectors(u, y); return Qt().setFromRotationMatrix(_m.makeBasis(u, y, z)); }
const bend = (p, s, t, out = Qt()) => out.setFromAxisAngle(UP, t * DEG).multiply(_q.setFromAxisAngle(Z, -p * DEG)).multiply(_r.setFromAxisAngle(X, s * DEG));
// hips turned by qp and standing at P, chest turned by qc: the spine between them, neck, head and the roots of the limbs
function trunk(rig, P, qp, qc, qh) {
  const D = { Hips: qp.clone() }, J = { Hips: P.clone() }, put = (n, from) => { J[n] = rig.off[n].clone().applyQuaternion(D[from]).add(J[from]); };
  let prev = 'Hips'; SPINE.forEach((n, i) => { put(n, prev); D[n] = qp.clone().slerp(qc, [.3, .65, 1][i]); prev = n; });
  put('neck', 'Spine'); D.neck = qc.clone().slerp(qh, .45); put('Head', 'neck'); D.Head = qh.clone();
  for (const S of ['Left', 'Right']) { put(S + 'Shoulder', 'Spine'); D[S + 'Shoulder'] = qc.clone(); put(S + 'Arm', S + 'Shoulder'); put(S + 'UpLeg', 'Hips'); }
  return { D, J };
}
// raise the collar bone with an arm that goes up
function shrug(rig, B, S, target) {
  const sh = B.J[S + 'Shoulder'], k = clamp(_c.copy(target).sub(B.J[S + 'Arm']).normalize().dot(_d.copy(UP).applyQuaternion(B.D.Spine)) + .15, 0, 1) * 24 * DEG;
  B.D[S + 'Shoulder'] = B.D.Spine.clone().multiply(_q.setFromAxisAngle(X, S === 'Left' ? k : -k)); B.J[S + 'Arm'] = rig.off[S + 'Arm'].clone().applyQuaternion(B.D[S + 'Shoulder']).add(sh);
}
// the joint in the middle of a limb that ends at T, bent toward pole
function middle(root, T, l1, l2, pole) {
  const d = _c.subVectors(T, root), len = clamp(d.length(), Math.abs(l1 - l2) + .02, (l1 + l2) * .995); d.normalize();
  const a = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), s = _d.copy(pole).addScaledVector(d, -pole.dot(d)); if (s.lengthSq() < 1e-6) s.set(0, 0, 1); s.normalize();
  return [root.clone().addScaledVector(d, a).addScaledVector(s, h), root.clone().addScaledVector(d, len)];
}
// which way the hinge of a limb points when its upper half runs along u: the rest hinge, carried along
function hingeOf(L, dp, u) { const v = _e.copy(u).applyQuaternion(_q.copy(dp).invert()); return L.n.clone().applyQuaternion(_r.setFromUnitVectors(L.u, v)).applyQuaternion(dp); }
function limbTo(rig, B, name, M, E, parent) {
  const L = rig.limb[name], [a, b, c] = L.names, u = M.clone().sub(B.J[a]).normalize(), l = E.clone().sub(M).normalize(), n = V3().crossVectors(u, l), pref = hingeOf(L, B.D[parent], u);
  const bent = n.length(); n.addScaledVector(pref, Math.max(.02, .3 - bent)).normalize();
  B.D[a] = basis(u, n).multiply(L.inv1); B.D[b] = basis(l, n).multiply(L.inv2); B.J[b] = M.clone(); B.J[c] = E.clone(); B.D[c] = B.D[b].clone();
}

// ================================================================ the feet: planted, stepping, up on the toes when the leg is too short
function footAt(F, side, t) {
  let p = F[side]; for (const [s, t0, n, x, z, yaw] of F.steps) {
    if (s !== side || t < t0) continue; if (t >= t0 + n) { p = { x, z, yaw, h: 0 }; continue; }
    const u = (t - t0) / n, k = ease(u), d = Math.hypot(x - p.x, z - p.z); let dy = yaw - p.yaw; p = { x: p.x + (x - p.x) * k, z: p.z + (z - p.z) * k, yaw: p.yaw + dy * k, h: Math.sin(Math.PI * u) * Math.min(.16, .045 + d * .16) };
  }
  return p;
}
function legs(rig, B, F, t) {
  for (const S of ['Left', 'Right']) {
    const f = footAt(F, S[0], t), q = Qt().setFromAxisAngle(UP, f.yaw * DEG), toe = rig.off[S + 'ToeBase'], root = B.J[S + 'UpLeg'], L = rig.limb[S + 'UpLeg'], ball = V3(f.x, rig.ankle + f.h, f.z).add(toe.clone().applyQuaternion(q)); let A = null, dq = null;
    for (let h = f.h > .01 ? 14 : 0; h <= 66; h += 6) { dq = q.clone().multiply(_q.setFromAxisAngle(Z, -h * DEG)); A = ball.clone().sub(toe.clone().applyQuaternion(dq)); if (A.distanceTo(root) < (L.l1 + L.l2) * .985) break; }
    const pole = V3(1, .12, S === 'Left' ? -.16 : .16).applyQuaternion(q).lerp(V3(1, 0, 0).applyQuaternion(B.D.Hips), .35), [M, E] = middle(root, A, L.l1, L.l2, pole); if (M.y < .07) M.y = .07;
    limbTo(rig, B, S + 'UpLeg', M, E, 'Hips'); B.D[S + 'Foot'] = dq; B.D[S + 'ToeBase'] = q;
  }
}

// ================================================================ limp limbs
class Limb {
  constructor(name) { this.name = name; this.m = null; }
  hold(M, E) { if (this.m) { this.vm = M.clone().sub(this.m); this.ve = E.clone().sub(this.e); } else { this.vm = V3(); this.ve = V3(); } this.m = M.clone(); this.e = E.clone(); }
  // aim: where the muscles still pull the two halves (in the frame of the parent); tone: how hard, 0 limp
  step(rig, B, parent, aim, tone, floor) {
    const L = rig.limb[this.name], root = B.J[this.name], dp = B.D[parent], m0 = this.m.clone(), e0 = this.e.clone(), leg = /Leg/.test(this.name);
    this.m.addScaledVector(this.vm, .985); this.e.addScaledVector(this.ve, .985); this.m.y -= G; this.e.y -= G;
    if (tone > 0) { const u = V3(...aim[0]).normalize().applyQuaternion(dp), l = V3(...aim[1]).normalize().applyQuaternion(dp), M = root.clone().addScaledVector(u, L.l1); this.m.lerp(M, tone); this.e.lerp(M.addScaledVector(l, L.l2), tone); }
    for (let k = 0; k < 5; k++) {
      const u = this.m.clone().sub(root); if (leg) { const back = V3(-1, 0, 0).applyQuaternion(dp), b = u.dot(back) / (u.length() || 1); if (b > .35) u.addScaledVector(back, -(b - .35) * L.l1); const inn = V3(0, 0, this.name[0] === 'L' ? 1 : -1).applyQuaternion(dp), c = u.dot(inn) / L.l1; if (c > .12) u.addScaledVector(inn, -(c - .12) * L.l1); const top = V3(0, 1, 0).applyQuaternion(dp), w = u.dot(top) / L.l1; if (w > .1) u.addScaledVector(top, -(w - .1) * L.l1); if (c < -.7) u.addScaledVector(inn, -(c + .7) * L.l1); }
      else { const inn = V3(0, 0, this.name[0] === 'L' ? 1 : -1).applyQuaternion(dp), c = u.dot(inn) / L.l1; if (c > .25) u.addScaledVector(inn, -(c - .25) * L.l1); }
      u.normalize(); this.m.copy(root).addScaledVector(u, L.l1);
      const l = this.e.clone().sub(this.m), n = hingeOf(L, dp, u), b = V3().crossVectors(n, u), len = l.length() || 1, open = l.dot(b) / len; l.addScaledVector(n, -l.dot(n) * (leg ? .7 : .25));   // hinges bend one way only
      if (open < .05) l.addScaledVector(b, (.05 - open) * len); if (l.dot(u) / len < -.8) l.addScaledVector(u, (-.8 - l.dot(u) / len) * len);
      l.normalize(); this.e.copy(this.m).addScaledVector(l, L.l2);
      if (floor) { const r1 = .07, r2 = leg ? .08 : .05; if (this.m.y < r1) this.m.y = r1; if (this.e.y < r2) this.e.y = r2; }
    }
    this.vm = this.m.clone().sub(m0); this.ve = this.e.clone().sub(e0);
    if (floor) for (const [p, v, r] of [[this.m, this.vm, .09], [this.e, this.ve, .10]]) if (p.y < r) { v.x *= .55; v.z *= .55; if (v.y < 0) v.y *= -.22; }
    const cap = v => { const n = v.length(); if (n > .30) v.multiplyScalar(.30 / n); }; cap(this.vm); cap(this.ve);
  }
}
// the loose half of a body: it lags behind what carries it, swings and comes back
class Lag {
  constructor(w, c, len, max) { Object.assign(this, { w, c, len, max, a: V3(), v: V3() }); }
  step(dir, acc) { const t = V3().crossVectors(dir, acc.clone().negate()).multiplyScalar(1 / this.len), w = this.w / 60; this.v.add(t).addScaledVector(this.a, -w * w).multiplyScalar(1 - this.c); this.a.add(this.v); const n = this.a.length(); if (n > this.max) { this.a.multiplyScalar(this.max / n); this.v.multiplyScalar(.6); } }
  on(q) { const n = this.a.length(); return n < 1e-4 ? q.clone() : Qt().setFromAxisAngle(_a.copy(this.a).divideScalar(n), n).multiply(q); }
}
const soft = (p0, p1, p2) => p0.clone().addScaledVector(p1, -2).add(p2);   // acceleration over three steps

// ================================================================ one throw
export class Grapple {
  // f throws o. now(f): the body as it stands (already posed), so that the hold grows out of whatever both were doing
  constructor(f, o) {
    this.f = f; this.o = o; this.T = THROWS[f.id]; this.dir = f.dir; this.x0 = f.x; this.t = 0; this.W = Qt().setFromAxisAngle(UP, f.dir > 0 ? 0 : Math.PI);
    this.ra = rigOf(f.body); this.rv = rigOf(o.body); const local = b => { const p = b.getWorldPosition(V3()); return V3((p.x - this.x0) * this.dir, p.y, p.z * this.dir); };
    const foot = (body, S, back) => { const a = local(body.bones[S + 'Foot']), b = local(body.bones[S + 'ToeBase']), r = body.rig.off[S + 'ToeBase']; return { x: a.x, z: a.z, yaw: Math.atan2(-(b.z - a.z), b.x - a.x) / DEG + Math.atan2(r.z, r.x) / DEG + (back && Math.atan2(-(b.z - a.z), b.x - a.x) < -.2 ? 360 : 0), h: 0 }; };
    // the last steps and the last height are those of the fighter's own guard, so that nothing slides when the hold is over
    const T = this.T, S = f.body.stand, end = at(T.A.yaw, T.out) * DEG, ex = at(T.A.x, T.out), own = k => { const p = S[k], x = p.x - S.x; return [ex + x * Math.cos(end) + p.z * Math.sin(end), -x * Math.sin(end) + p.z * Math.cos(end), at(T.A.yaw, T.out) + p.yaw]; };
    this.KA = { ...T.A, y: [...T.A.y.slice(0, -1), [T.out, S.y]] };
    this.FA = { L: foot(f.body, 'Left'), R: foot(f.body, 'Right'), steps: T.feetA.map(q => q[3] === 'end' ? [q[0], q[1], q[2], ...own(q[0])] : q) }; this.FV = { L: foot(o.body, 'Left', true), R: foot(o.body, 'Right', true), steps: this.T.feetV };
    const ha = local(f.body.bones.Hips), hv = local(o.body.bones.Hips); this.da = ha.sub(V3(at(this.T.A.x, 0), at(this.T.A.y, 0), 0)); this.dv = hv.sub(V3(at(this.T.V.x, 0), at(this.T.V.y, 0), 0));
    this.limbs = { LeftArm: new Limb('LeftArm'), RightArm: new Limb('RightArm'), LeftUpLeg: new Limb('LeftUpLeg'), RightUpLeg: new Limb('RightUpLeg') };
    this.lagT = new Lag(13, .13, .5, .75); this.lagH = new Lag(17, .12, .22, .8); this.lagA = new Lag(16, .16, .6, .3); this.was = []; this.wasC = []; this.wasA = []; this.grip = { L: null, R: null }; this.shift = V3(); this.A = this.V = null; this.wA = this.wV = 0; this.step(0);
  }
  orient(K, t) { return Qt().setFromAxisAngle(UP, at(K.yaw, t) * DEG).multiply(Qt().setFromAxisAngle(Z, -at(K.p, t) * DEG)).multiply(Qt().setFromAxisAngle(X, at(K.r, t) * DEG)).multiply(Qt().setFromAxisAngle(UP, at(K.tw, t) * DEG)); }
  world(v) { return V3(this.x0 + this.dir * v.x, v.y, this.dir * v.z); }
  // where the hips of the one thrown are, and how they are turned
  victim(t) {
    const T = this.T, K = T.V; let P = V3(at(K.x, t), at(K.y, t), at(K.z, t)), q = null, sp = [at(K.sp, t), at(K.ss, t), at(K.st, t)];
    if (T.orbit && t > 37) {
      const A = T.A, fly = T.fly, go = s => { const yaw = at(A.yaw, s), r = at(T.orbit, s), k = ease((s - 37) / 5), a = -yaw * DEG * k; return V3(at(A.x, s) + Math.cos(a) * r, at(K.y, s), at(A.z, s) + Math.sin(a) * r); };
      if (t <= T.release) { P = go(t); const y = at(A.yaw, t) * ease((t - 37) / 5) + 180; q = Qt().setFromAxisAngle(UP, y * DEG).multiply(Qt().setFromAxisAngle(Z, -at(K.p, t) * DEG)); }
      else {   // in the air: a straight line for the hips across the floor, a falling curve in height; then a slide
        const a = go(T.release), n = T.hit - T.release, u = Math.min(1, (t - T.release) / n), s = t - T.hit, vy = (fly.y - a.y + G * n * n / 2) / n, h = Math.min(t - T.release, n);
        P = V3(a.x + (fly.x - a.x) * u, a.y + vy * h - G * h * h / 2, a.z * (1 - ease(u))); const L = (r, w) => r[0] + (r[1] - r[0]) * w;
        let p = L(fly.p, u), tw = L(fly.tw, u); if (s > 0) { const d = 1 - Math.pow(.88, s); P.x += fly.slide * d; P.y = fly.rest + (fly.y - fly.rest) * Math.exp(-s / 4) + Math.abs(Math.sin(s * .33)) * .07 * Math.exp(-s / 6); p = 88 + 2 * d; tw = fly.tw[1] + (180 - fly.tw[1]) * d; sp = [2, 0, 0]; }
        q = Qt().setFromAxisAngle(UP, L(fly.yaw, u) * DEG).multiply(Qt().setFromAxisAngle(Z, -p * DEG)).multiply(Qt().setFromAxisAngle(UP, tw * DEG));
      }
    }
    return { P, q: q || this.orient(K, t), sp };
  }
  holds(t) { let h = null; for (const k of this.T.hands) if (t >= k[0]) h = k; return h; }
  point(B, name, side) {
    const g = GRIPS[name]; if (g) {
      const now = this.V, p = V3(g[1], g[2], g[3]); if (now.D[g[0]]) return p.applyQuaternion(now.D[g[0]]).add(now.J[g[0]]);
      const b = this.V0; if (!b) return p.applyQuaternion(now.D.Spine).add(now.J.RightArm);   // an arm is placed later in the step: where it was, carried along with the chest
      return p.applyQuaternion(b.D[g[0]]).add(b.J[g[0]]).sub(b.J.Spine).applyQuaternion(b.D.Spine.clone().invert()).applyQuaternion(now.D.Spine).add(now.J.Spine);
    }
    const w = FREE[name] || [.30, -.02, .14], s = side === 'L' ? -1 : 1; return V3(w[0], w[1], w[2] * s).applyQuaternion(B.D.Spine).add(B.J.Spine);
  }
  step(t = this.t + 1) {
    this.t = t; const T = this.T, { ra, rv } = this, k0 = 1 - ease(t / 9), K = this.KA;
    // the thrower: hips and spine from the keys; the chest gives a little under the weight
    const PA = V3(at(K.x, t), at(K.y, t), at(K.z, t)).addScaledVector(this.da, k0), qa = this.orient(K, t); this.wasA.push(PA.clone()); if (this.wasA.length > 3) this.wasA.shift();
    if (this.wasA.length === 3) this.lagA.step(UP.clone().applyQuaternion(qa), soft(...this.wasA).multiplyScalar(.5));
    const ca = this.lagA.on(qa.clone().multiply(bend(at(K.sp, t), at(K.ss, t), at(K.st, t)))), look = (at(K.p, t) + at(K.sp, t)) * -.55 + at(K.hp, t), A = trunk(ra, PA, qa, ca, ca.clone().multiply(bend(look, 0, -at(K.st, t) * .5)));
    // the legs must reach the floor: otherwise the hips come down to them
    for (let i = 0; i < 3; i++) for (const S of ['Left', 'Right']) { const f = footAt(this.FA, S[0], t), L = ra.limb[S + 'UpLeg'], v = V3(f.x, ra.ankle + .10, f.z).sub(A.J[S + 'UpLeg']), over = v.length() - (L.l1 + L.l2) * .97; if (over > 0 && f.h < .02) { v.normalize().multiplyScalar(over * .6); for (const j of Object.values(A.J)) j.add(v); } }
    legs(ra, A, this.FA, t);
    // the one thrown
    const v = this.victim(t), PV = v.P.addScaledVector(this.dv, k0).add(this.shift), qc0 = v.q.clone().multiply(bend(...v.sp)), key = trunk(rv, PV, v.q, qc0, qc0), held = T.by === 'C' && t < (T.release || T.hit), root = held ? key.J.Spine : key.J.Hips;
    this.was.push(root.clone()); if (this.was.length > 3) this.was.shift();
    if (this.was.length === 3) this.lagT.step(UP.clone().applyQuaternion(v.q).multiplyScalar(held ? -1 : 1), soft(...this.was));
    let qp = v.q, qc = qc0; if (held) qp = this.lagT.on(v.q); else qc = this.lagT.on(qc0);
    const probe = trunk(rv, V3(), qp, qc, qc), P = held ? key.J.Spine.clone().sub(probe.J.Spine) : PV; let low = trunk(rv, P, qp, qc, qc);
    this.wasC.push(low.J.neck.clone()); if (this.wasC.length > 3) this.wasC.shift(); if (this.wasC.length === 3) this.lagH.step(UP.clone().applyQuaternion(qc), soft(...this.wasC));
    let qh = this.lagH.on(qc); if (T.kick && t > 34 && t < T.hit) qh = qh.multiply(bend(-22 * ease((t - 34) / 6), 0, 0));
    let V = trunk(rv, P, qp, qc, qh);
    if (t > T.hit - 4) {   // the floor holds up the shoulders, then the head
      const lift = (a, b, min) => { const d = V.J[b].clone().sub(V.J[a]), y = min - V.J[b].y; if (y <= 0) return null; const n = V3().crossVectors(d, UP); return n.lengthSq() < 1e-6 ? null : Qt().setFromAxisAngle(n.normalize(), Math.min(.9, y / d.length())); };
      for (let i = 0; i < 2; i++) { const r = lift('Hips', 'neck', .12); if (r) { qc = r.clone().multiply(qc); qh = r.multiply(qh); V = trunk(rv, P, qp, qc, qh); } const h = lift('neck', 'Head', .10); if (h) { qh = h.multiply(qh); V = trunk(rv, P, qp, qc, qh); } }
    }
    this.V = V;
    // hands: each moves from what it held to what it takes hold of next, and the body carried comes along if an arm is too short
    const H = this.holds(t), pull = V3(); let n = 0;
    for (const [side, S, name] of [['L', 'Left', H[1]], ['R', 'Right', H[2]]]) {
      let goal = this.point(A, name, side); const L = ra.limb[S + 'Arm']; shrug(ra, A, S, goal);
      if (GRIPS[name] && t >= T.up && t < T.hit) { const d = A.J[S + 'Arm'].clone().sub(goal), over = d.length() - (L.l1 + L.l2) * .97; if (over > 0) { pull.add(d.normalize().multiplyScalar(over)); n++; } }
      const g = this.grip; if (g[side + 'n'] !== name) { g[side + 'n'] = name; g[side + 't'] = t; g[side + '0'] = g[side] ? g[side].clone().sub(A.J.Spine) : null; } const from = g[side + '0'] ? g[side + '0'].clone().add(A.J.Spine) : goal.clone(); goal = from.lerp(goal, ease((t - g[side + 't']) / (GRIPS[name] ? 6 : 11))); g[side] = goal.clone();
      const out = side === 'L' ? -1 : 1, pole = V3(-.35, -.8, .55 * out).applyQuaternion(A.D.Spine), [M, E] = middle(A.J[S + 'Arm'], goal, L.l1, L.l2, pole); limbTo(ra, A, S + 'Arm', M, E, S + 'Shoulder');
    }
    if (n) this.shift.add(pull.multiplyScalar(.5 / n)); else this.shift.multiplyScalar(.86); const sl = this.shift.length(); if (sl > .3) this.shift.multiplyScalar(.3 / sl);
    // the limbs of the one thrown: feet on the floor and hands on the thrower at first, then loose
    const up = t >= T.up, floor = t > T.up + 3; if (!up) { legs(rv, V, this.FV, t); for (const S of ['Left', 'Right']) this.limbs[S + 'UpLeg'].hold(V.J[S + 'Leg'], V.J[S + 'Foot']); }
    // lying there, the limbs come to rest where the fall of the fighter's own clip leaves them, so the two join without a jump
    const settle = .24 * ease((t - T.hit - 3) / 18), s0 = (T.turn ? -1 : 1) * T.land, lay = (L, name) => { if (settle <= 0) return; const [m, e] = this.o.body.rest[name], to = v => V3(V.J.Hips.x + s0 * v.x, v.y, V.J.Hips.z + s0 * v.z); L.m.lerp(to(m), settle); L.e.lerp(to(e), settle); };
    if (t === T.hit) for (const L of Object.values(this.limbs)) if (L.vm) { L.vm.multiplyScalar(.45); L.ve.multiplyScalar(.55); }
    const fall = t >= T.hit, kick = T.kick ? ease((t - T.kick[0]) / 6) * (1 - ease((t - T.kick[1]) / 6)) : 0;
    for (const [S, sg] of [['Left', -1], ['Right', 1]]) {
      if (up) {
        const sw = Math.sin(t * .42 + (sg > 0 ? Math.PI : 0)) * kick, L = this.limbs[S + 'UpLeg']; lay(L, S + 'UpLeg'); L.step(rv, V, 'Hips', [[.32 + sw * .55, -1, .14 * sg], [-.30 - Math.max(0, -sw) * .9, -1, .10 * sg]], fall ? .012 : .05 + kick * .12, floor);
        limbTo(rv, V, S + 'UpLeg', L.m, L.e, 'Hips'); V.D[S + 'Foot'] = V.D[S + 'Leg'].clone().multiply(_q.setFromAxisAngle(Z, -24 * DEG * ease((t - T.up) / 8))); V.D[S + 'ToeBase'] = V.D[S + 'Foot'];
      }
      const L = this.limbs[S + 'Arm'], R = rv.limb[S + 'Arm'];
      if (t < T.hold) {
        // left holds right: the two face each other. In a choke both hands go for the wrist at the throat
        const choke = T.kick && t > 33, elbow = A.J[(choke ? 'Right' : S === 'Left' ? 'Right' : 'Left') + 'ForeArm'], wrist = A.J[(choke ? 'Right' : S === 'Left' ? 'Right' : 'Left') + 'Hand'], goal = wrist.clone().lerp(elbow, choke ? (sg > 0 ? .25 : .5) : 1.05); goal.y += choke ? 0 : .05; goal.z += choke ? sg * -.05 : 0; shrug(rv, V, S, goal);
        const g = this.grip, k = 'v' + S; g[k] = g[k] ? g[k].lerp(goal, t < 6 ? .45 : .6) : goal.clone(); const [M, E] = middle(V.J[S + 'Arm'], g[k], R.l1, R.l2, V3(-.3, -.8, .6 * sg).applyQuaternion(V.D.Spine)); limbTo(rv, V, S + 'Arm', M, E, S + 'Shoulder'); L.hold(M, E);
      } else { lay(L, S + 'Arm'); L.step(rv, V, S + 'Shoulder', [[.35, -.35, .8 * sg], [.75, .25, .45 * sg]], fall ? .008 : .035, floor); limbTo(rv, V, S + 'Arm', L.m, L.e, S + 'Shoulder'); }
    }
    this.V0 = V; this.A = A; this.wA = ease(t / 6); this.wV = ease(t / 5); if (t > T.hit + 9) this.wV = 1 - ease((t - T.hit - 9) / 20);
  }
  hips(B) { return this.world(B.J.Hips); }
}

// put a body into the pose B (from a Grapple), w: how much of it shows over the clip the body plays
const ORDER = ['Hips', ...SPINE, 'neck', 'Head', ...['Left', 'Right'].flatMap(S => [S + 'Shoulder', S + 'Arm', S + 'ForeArm', S + 'Hand', S + 'UpLeg', S + 'Leg', S + 'Foot', S + 'ToeBase'])];
export function wear(body, g, B, w) {
  const rig = body.rig, b = body.bones, wq = {}, hip = b.Hips, pq = hip.parent.getWorldQuaternion(Qt()), snap = { q: {}, p: V3() };
  for (const n of ORDER) { if (!b[n] || !B.D[n]) continue; wq[n] = g.W.clone().multiply(B.D[n]).multiply(rig.rest[n].q); const up = n === 'Hips' ? pq : wq[b[n].parent.name]; const q = up.clone().invert().multiply(wq[n]); snap.q[n] = q; b[n].quaternion.slerp(q, w); }
  hip.parent.worldToLocal(snap.p.copy(g.hips(B))); hip.position.lerp(snap.p, w); body.root.updateMatrixWorld(true);
  return snap;
}
// the last pose of a throw fades into whatever comes next
export function fade(body, snap, w) { const b = body.bones; for (const [n, q] of Object.entries(snap.q)) b[n].quaternion.slerp(q, w); b.Hips.position.lerp(snap.p, w); body.root.updateMatrixWorld(true); }
