// Fire and bruises: what the night has done to a fighter, shown on the fighter.
// Used by the stage of the phones (fighter3d.js) and by the arena screen (arena.js). Loaded with fighter3d.js.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// What the night has done to a fighter shows on the fighter (the scoreboard sends two numbers with each one: heat, the
// wins in a row, and hurt, the losses tonight). On the phones (the stage of fighter3d.js) and on the arena screen
// (arena.js), which adds firelight of its own.
// heat: from two in a row their edges glow, from three they burn: flames climb them and the glow licks upwards.
// It grows with every win until six, and yellows a little beyond that (not to white: the fighter must still be seen).
// hurt: every loss leaves a mark, and the marks stay for the night: a red cheek, a black eye, a bloody nose, a cut, a
// graze, a bruised jaw, the other eye, a split lip; scuffs on the body besides. Nothing that is stuck on (the owner
// had a bandage and a plaster taken off: they looked like stripes of paint). They are painted in the fighter's
// own material, at places found once on the model as it was made (its rest pose, before any move bends it), so a mark
// stays on the same patch of skin whatever the fighter does: on the head by where a point lies as seen from the middle
// of the face (so a mark sits on the face whatever the face is shaped like), on the body by small balls at places
// along the bones. And on bare skin only: the colour of the fighter's skin is read from the face in their own
// texture, and from it which parts of the model are bare skin (skinOf); hair, cloth and gloves stay clean.
// at: left, up and front of the middle of the face, which is a ball with the tip of the nose on it, straight ahead
// and a little down (the eyes are about .37 to the side and .15 up, the mouth .45 down, the chin .75 down).
// r: how big. from: losses. col: for a bruise (skin: true) what the colour of the skin under it is multiplied by, so
// that the skin still shows through; for blood the colour itself.
// long: a mark that is a streak: which way it runs (to the left, up) and how many times thinner it is across.
const MARKS = [
  { at: [-.48, -.2, .86], r: .27, col: [1.05, .46, .46], a: .75, from: 1, skin: true },   // a red cheek
  { at: [.38, .13, .92], r: .23, col: [.4, .25, .5], a: .9, from: 2, skin: true },        // a black eye
  { at: [.06, -.31, .94], r: .13, col: [.36, .01, .01], a: .95, from: 3, long: [0, 1, 2.6] },    // a bloody nose
  { at: [-.62, .46, .63], r: .11, col: [.34, .01, .01], a: .92, from: 4, long: [.8, .6, 3.2] },  // a cut beside the other eye
  { at: [.5, -.13, .84], r: .17, col: [.95, .4, .36], a: .88, from: 4, skin: true, long: [.85, .5, 2.2] },   // a graze on the cheekbone
  { at: [.42, -.62, .66], r: .27, col: [.55, .33, .56], a: .8, from: 5, skin: true },     // a bruised jaw
  { at: [-.38, .13, .92], r: .23, col: [.45, .28, .52], a: .88, from: 6, skin: true },    // the other eye
  { at: [.04, -.5, .87], r: .08, col: [.36, .02, .03], a: .85, from: 6, long: [0, 1, 1.8] }      // a split lip
];
// from one bone towards another (how far along), then how far in front of that, to the fighter's left of it and above
// it (metres), how big, and from how many losses. Only those that land on bare skin show.
const SCUFFS = [
  ['spine', 'spine', 0, .12, .08, .04, .12, 2], ['leftarm', 'leftforearm', .45, .02, .01, 0, .1, 3],
  ['spine01', 'spine01', 0, .1, -.11, 0, .13, 3], ['rightforearm', 'righthand', .4, .02, 0, 0, .085, 4],
  ['leftupleg', 'leftleg', .55, .06, 0, 0, .1, 4], ['rightarm', 'rightarm', 0, .03, -.02, .03, .11, 5],
  ['rightleg', 'rightfoot', .4, .05, 0, 0, .085, 5], ['spine', 'spine', 0, .12, -.09, .1, .11, 6]
];
const FX_VARS = `
varying vec3 fxPos; varying vec3 fxRest; varying float fxBare;
uniform vec3 fxHeadC; uniform mat3 fxHeadR; uniform float fxHeadS; uniform vec4 fxSkin;
uniform vec4 fxMark[${MARKS.length}]; uniform vec4 fxTint[${MARKS.length}]; uniform vec4 fxLong[${MARKS.length}];
uniform vec4 fxScuff[${SCUFFS.length}]; uniform float fxScuffA[${SCUFFS.length}];
uniform float fxHeat; uniform float fxHot; uniform float fxTime; uniform float fxGain; uniform float fxRim; uniform float fxAny;`;
const FX_SKIN = `
if (fxAny > 0.) {     // a fighter without a mark costs nothing
  // how much this spot is the fighter's bare skin: in a patch of skin (fxBare, known for every point of the model), and
  // itself near the colour of skin and not much darker or lighter (so the brows, the eyes and the nostrils stay clean)
  float fxS = smoothstep(.4, .62, fxBare), fxT = 1.;
  if (fxSkin.w > 0. && fxS > 0.) {
    float fb = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)), fr = fb / fxSkin.w;
    fxT = smoothstep(.42, .26, distance(diffuseColor.rgb / max(fb, .003), fxSkin.rgb)) * smoothstep(.1, .24, fr) * smoothstep(3.6, 2.8, fr);
    fxS *= fxT;
  }
  if (fxHeadS > 0. && fxS > 0.) {
    vec3 fq = fxHeadR * (fxRest - fxHeadC) * fxHeadS; float fl = length(fq);
    if (fl > .45 && fl < 1.32) {
      vec3 fd = fq / fl;
      fxS *= smoothstep(1.32, 1.16, fl);                                 // hair that hangs in front of the face is further out
      float rag = 1. + .16 * sin(fd.x * 19. + fd.y * 7.) * sin(fd.y * 23. - fd.x * 5.);     // a ragged edge, not a round stamp
      for (int i = 0; i < ${MARKS.length}; i++) {
        float fa = fxTint[i].a; if (fa <= 0.) continue;
        float fr = fxMark[i].w; vec3 fo = fd - fxMark[i].xyz;
        float fk = length(vec3(dot(fo.xy, fxLong[i].xy), dot(fo.xy, vec2(-fxLong[i].y, fxLong[i].x)) * fxLong[i].z, fo.z));
        float on = smoothstep(fr, fr * .35, fk * rag);
        diffuseColor.rgb = mix(diffuseColor.rgb, fxLong[i].w > 0. ? diffuseColor.rgb * fxTint[i].rgb : fxTint[i].rgb, on * fa * fxS);
      }
    }
  }
  fxS = smoothstep(.4, .62, fxBare) * fxT;
  for (int i = 0; i < ${SCUFFS.length}; i++) {
    float fa = fxScuffA[i] * fxS; if (fa <= 0.) continue;
    float on = smoothstep(1., .45, distance(fxRest, fxScuff[i].xyz) / fxScuff[i].w) * fa;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.42, .2, .3) + vec3(.03, 0., .012), on);
  }
}`;
const FX_GLOW = `
if (fxHeat > 0.) {
  float edge = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), fxRim);
  float lick = .6 + .4 * sin(fxPos.y * 13. - fxTime * 8. + sin(fxPos.x * 11. + fxTime * 2.3) * 2. + sin(fxPos.z * 9. - fxTime * 1.7) * 2.);
  vec3 fire = mix(vec3(1., .2, .02), vec3(1., .5, .1), lick * .6 + fxHot * .15);
  totalEmissiveRadiance += fire * fxHeat * (edge * (.7 + 1.1 * lick) + .07 * lick * smoothstep(1.2, 0., fxPos.y)) * fxGain;
}`;
const FLAME_VS = `
attribute vec3 seed; uniform float time; uniform float heat; uniform float scale; uniform float big; uniform float least; uniform float solid;
varying float life; varying float lit; varying float spark;
void main() {
  float many = least + (1. - least) * heat;                           // more of them the hotter it is
  spark = solid > 0. ? step(.55, fract(seed.x * 13.7)) : 0.;          // on a phone some of them are sparks (see below)
  life = fract(time * (.5 + seed.z * .55) * (1. + .5 * spark) + seed.x * 7.31);
  lit = step(seed.y, many) * sin(life * 3.1416);
  float a = seed.x * 6.2832 + life * 1.6 * (seed.z - .5), r = (.2 + .2 * seed.y) * (1. - life * .6);
  vec3 p = vec3(sin(a) * r, .03 + life * (.55 + 1.35 * heat) * (.55 + .45 * seed.z) * (1. + .45 * spark), cos(a) * r);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = seed.y > many ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;   // one that is not lit is not drawn at all
  gl_PointSize = (.09 + .1 * heat) * mix(big, .3, spark) * (1. - life * .6) * scale / -mv.z;
}`;
// The arena (solid 0): light added to the picture, which its bloom spreads into fire. A phone has no bloom, and the page
// shows through its picture, blue or red. There (solid more than 0) the flames are a soft haze of fire that also covers
// a little of what is behind it, and small bright sparks that rise out of it.
const FLAME_FS = `
uniform float hot; uniform float solid; varying float life; varying float lit; varying float spark;
void main() {
  float d = length(gl_PointCoord - .5) * 2., g = smoothstep(1., 0., d);
  if (solid > 0.) {
    vec3 c = spark > .5 ? mix(vec3(1., .8, .3), vec3(1., .42, .08), life) : mix(vec3(1., .62, .1), vec3(.95, .22, .03), smoothstep(0., .7, life));
    float a = spark > .5 ? smoothstep(1., .15, d) * lit : g * g * lit * .46;
    gl_FragColor = vec4(c * a, a * solid);
  } else {
    vec3 c = mix(mix(vec3(1.7, .8, .16), vec3(1.3, .2, .02), smoothstep(0., .6, life)), vec3(1.8, 1.4, .8), hot * (1. - life) * .4);
    gl_FragColor = vec4(c * g * g * g * lit * .85, 0.);
  }
}`;

// A device whose graphics chip refuses the extended material shows the fighters as they come (see fxFail).
let off = false;
export function fxFail() { off = true; }

// Where a fighter is bare skin. The colour of their skin is read from their own texture where the mesh is the cheeks
// and the nose (under the eyes, over the mouth: no fringe, no beard, no glasses), four places in every triangle
// there, and of those the middle ones by brightness. Then every point of the mesh is skin or not by its own colour,
// and that is smoothed over the surface: a light strand among hair is not skin, a tan sleeve mostly is not, and a
// brow or a shadow in the middle of a face is. The mesh keeps it as fxBareAt. c, l, u, f, k: the middle of the
// face, its left, top and front, and one over its size. Gives the colour over its brightness, and the brightness;
// nothing when the texture cannot be read (then all of it is bare).
function skinOf(mesh, c, l, u, f, k) {
  const g = mesh.geometry, P = g.attributes.position, T = g.attributes.uv, map = mesh.material.map, img = map && map.image, N = 512, n = P ? P.count : 0;
  if (g.userData.fxSkin !== undefined) return g.userData.fxSkin;
  const bare = new Float32Array(n).fill(1), give = ref => { g.setAttribute('fxBareAt', new THREE.BufferAttribute(bare, 1)); return g.userData.fxSkin = ref; };
  if (!P || !T || !img) return give(null);
  let px;
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const c2 = cv.getContext('2d', { willReadFrequently: true }); c2.drawImage(img, 0, 0, N, N); px = c2.getImageData(0, 0, N, N).data;
  } catch (e) { return give(null); }
  // the colour at a place in the texture: red, green, blue, and how bright
  const lin = x => Math.pow(x / 255, 2.2), fr = x => x - Math.floor(x);
  const tex = (tu, tv, out, o) => {
    const ty = fr(tv), i = (Math.min(N - 1, Math.floor((map.flipY ? 1 - ty : ty) * N)) * N + Math.min(N - 1, Math.floor(fr(tu) * N))) * 4;
    const r = lin(px[i]), gr = lin(px[i + 1]), b = lin(px[i + 2]);
    out[o] = r; out[o + 1] = gr; out[o + 2] = b; out[o + 3] = .2126 * r + .7152 * gr + .0722 * b;
  };
  const col = new Float32Array(n * 4), ix = g.index, m = ix ? ix.count : n;
  for (let i = 0; i < n; i++) tex(T.getX(i), T.getY(i), col, i * 4);
  const pa = V(0, 0, 0), pb = V(0, 0, 0), pc = V(0, 0, 0), got = [], W = [[1 / 3, 1 / 3, 1 / 3], [2 / 3, 1 / 6, 1 / 6], [1 / 6, 2 / 3, 1 / 6], [1 / 6, 1 / 6, 2 / 3]];
  for (let t = 0; t + 2 < m; t += 3) {
    const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, d = ix ? ix.getX(t + 2) : t + 2;
    pa.fromBufferAttribute(P, a).add(pb.fromBufferAttribute(P, b)).add(pc.fromBufferAttribute(P, d)).multiplyScalar(1 / 3).sub(c);
    const x = pa.dot(l) * k, y = pa.dot(u) * k, z = pa.dot(f) * k, q = Math.hypot(x, y, z);
    if (q < .7 || q > 1.15 || z / q < .72 || Math.abs(x / q) > .5 || y / q < -.3 || y / q > .08) continue;
    for (const w of W) { const s = [0, 0, 0, 0]; tex(T.getX(a) * w[0] + T.getX(b) * w[1] + T.getX(d) * w[2], T.getY(a) * w[0] + T.getY(b) * w[1] + T.getY(d) * w[2], s, 0); got.push(s); }
  }
  if (got.length < 12) return give(null);
  got.sort((a, b) => a[3] - b[3]);
  const top = got[Math.floor(got.length * .9)][3], lit = got.filter(s => s[3] > top * .3);
  const part = lit.slice(Math.floor(lit.length * .3), Math.ceil(lit.length * .85)), sum = [0, 0, 0, 0];
  part.forEach(s => { for (let j = 0; j < 4; j++) sum[j] += s[j]; });
  const br = sum[3] / (part.length || 1);
  if (!(br > .004)) return give(null);
  const ref = new THREE.Vector4(sum[0] / part.length / br, sum[1] / part.length / br, sum[2] / part.length / br, br);
  // each point by its own colour; points at one place (a seam in the texture splits them) are one point
  const at = new Map(), one = new Int32Array(n), cur = new Float32Array(n), acc = new Float32Array(n), cnt = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const b = col[i * 4 + 3], q = Math.max(b, .003), lr = b / br;
    const is = lr > .35 && lr < 3 && Math.hypot(col[i * 4] / q - ref.x, col[i * 4 + 1] / q - ref.y, col[i * 4 + 2] / q - ref.z) < .22 ? 1 : 0;
    const key = Math.round(P.getX(i) * 4096) + ',' + Math.round(P.getY(i) * 4096) + ',' + Math.round(P.getZ(i) * 4096), j = at.get(key);
    if (j === undefined) { at.set(key, i); one[i] = i; } else one[i] = j;
    acc[one[i]] += is; cnt[one[i]]++;
  }
  for (let i = 0; i < n; i++) if (cnt[i]) cur[i] = acc[i] / cnt[i];
  // smoothed over the surface: each point takes the mean of itself and the points it shares a triangle with
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < n; i++) { acc[i] = cur[i]; cnt[i] = one[i] === i ? 1 : 0; }
    for (let t = 0; t + 2 < m; t += 3) {
      const a = one[ix ? ix.getX(t) : t], b = one[ix ? ix.getX(t + 1) : t + 1], d = one[ix ? ix.getX(t + 2) : t + 2];
      acc[a] += cur[b] + cur[d]; acc[b] += cur[a] + cur[d]; acc[d] += cur[a] + cur[b]; cnt[a] += 2; cnt[b] += 2; cnt[d] += 2;
    }
    for (let i = 0; i < n; i++) if (cnt[i]) cur[i] = acc[i] / cnt[i];
  }
  for (let i = 0; i < n; i++) bare[i] = cur[one[i]];
  return give(ref);
}
// A fighter on a stage gets a material of their own that can show heat and hurt (a copy of the model's, with the same
// pictures: the same fighter can stand on two stages at once, the match card and their own sheet), and where this
// fighter's marks go is found on the model as it was made. undress() gives the model its own material back.
function dress(s) {
  const m = s.model; if (m.userData.fx !== undefined) return m.userData.fx;
  let mesh = null;
  if (!off) m.traverse(o => { if (!mesh && o.isSkinnedMesh && o.skeleton && o.material && o.material.isMeshStandardMaterial) mesh = o; });
  if (!mesh) return m.userData.fx = null;
  const was = mesh.material, mat = was.clone();
  let U;
  {
    const v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
    U = { fxHeadC: { value: V(0, 0, 0) }, fxHeadR: { value: new THREE.Matrix3() }, fxHeadS: { value: 0 }, fxSkin: { value: new THREE.Vector4() }, fxMark: { value: v4(MARKS.length) }, fxTint: { value: v4(MARKS.length) }, fxLong: { value: MARKS.map(() => new THREE.Vector4(1, 0, 1, 0)) },
      fxScuff: { value: v4(SCUFFS.length) }, fxScuffA: { value: SCUFFS.map(() => 0) }, fxHeat: { value: 0 }, fxHot: { value: 0 }, fxTime: { value: 0 }, fxGain: { value: 1 }, fxRim: { value: 3 }, fxAny: { value: 0 } };
    const more = was.userData.extended ? was.onBeforeCompile : null;   // the arena's fight makes its fighters glow from inside: both show
    mat.onBeforeCompile = (sh, r) => {
      if (more) more(sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float fxBareAt; varying vec3 fxPos; varying vec3 fxRest; varying float fxBare;').replace('#include <project_vertex>', '#include <project_vertex>\nfxPos = (modelMatrix * vec4(transformed, 1.0)).xyz; fxRest = position; fxBare = fxBareAt;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FX_VARS).replace('#include <map_fragment>', '#include <map_fragment>' + FX_SKIN).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + FX_GLOW);
    };
    mat.customProgramCacheKey = () => more ? 'fnr-fx-fight' : 'fnr-fx';
    mesh.material = mat;
  }
  // each fighter is marked on their own side: the same fighter always the same way
  let h = 0; for (const c of String((s.spec || {}).id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const flip = h & 1 ? -1 : 1;
  MARKS.forEach((k, i) => { const l = Math.hypot(k.at[0], k.at[1], k.at[2]); U.fxMark.value[i].set(k.at[0] * flip / l, k.at[1] / l, k.at[2] / l, k.r); U.fxTint.value[i].set(k.col[0], k.col[1], k.col[2], 0); const g = k.long || [1, 0, 1]; U.fxLong.value[i].set(g[0] * flip, g[1], g[2], k.skin ? 1 : 0); });
  U.fxScuffA.value.fill(0); U.fxHeadS.value = 0; U.fxSkin.value.set(0, 0, 0, 0);
  // where the bones are in the rest pose, in the mesh's own space (the space its points are stored in)
  const R = {}, sk = mesh.skeleton, un = new THREE.Matrix4().copy(mesh.bindMatrix).invert(), tm = new THREE.Matrix4();
  sk.bones.forEach((b, i) => { const k = b.name.toLowerCase(); if (!R[k] && sk.boneInverses[i]) R[k] = V(0, 0, 0).setFromMatrixPosition(tm.copy(sk.boneInverses[i]).invert()).applyMatrix4(un); });
  const on = SCUFFS.map(() => false);
  if (R.head && R.head_end && R.headfront) {
    const up = R.head_end.clone().sub(R.head), len = up.length();
    if (len > 1e-5) {
      // which way is the head's top, its face and its left
      up.normalize();
      const f = R.headfront.clone().sub(R.head); f.addScaledVector(up, -f.dot(up)).normalize();
      const l = V(0, 0, 0).crossVectors(up, f);
      // the body: its own upright, and a metre in the mesh's measure (a fighter stands about 1.7 m tall)
      const bu = R.hips && R.spine ? R.spine.clone().sub(R.hips).normalize() : up, bf = f.clone().addScaledVector(bu, -f.dot(bu)).normalize(), bl = V(0, 0, 0).crossVectors(bu, bf);
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const size = mesh.geometry.boundingBox.getSize(V(0, 0, 0)), mt = (Math.abs(bu.x) * size.x + Math.abs(bu.y) * size.y + Math.abs(bu.z) * size.z) / 1.7;
      // The face is measured from the nose, so that the hair has no say in it (the bone that ends the head sits on
      // top of the hair, however tall). The bone of the head sits at the height of the chin; the tip of the nose is
      // the frontmost point near the middle, 3 to 9.5 cm above it. The face is a ball of 11.5 cm with the nose on it.
      const P = mesh.geometry.attributes.position, v = V(0, 0, 0);
      let zn = -1e9, hn = 0;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).sub(R.head);
        const h = v.dot(up);
        if (h > .03 * mt && h < .095 * mt && Math.abs(v.dot(l)) < .015 * mt) { const z = v.dot(f); if (z > zn) { zn = z; hn = h; } }
      }
      let r = .115 * mt, c;
      if (zn > -1e8) c = R.head.clone().addScaledVector(up, hn + .012 * mt).addScaledVector(f, zn - r);
      else { r = len * .54; c = R.head.clone().addScaledVector(up, len * .5); }                    // no nose: the middle of the head
      U.fxHeadC.value.copy(c); U.fxHeadR.value.set(l.x, l.y, l.z, up.x, up.y, up.z, f.x, f.y, f.z); U.fxHeadS.value = 1 / r;
      const skin = skinOf(mesh, c, l, up, f, 1 / r);
      if (skin) U.fxSkin.value.copy(skin);
      const side = n => flip < 0 ? n.replace(/^(left|right)/, x => x === 'left' ? 'right' : 'left') : n;
      // without a skin colour to go by there are no scuffs: they would land on cloth
      if (skin && mt > 0) SCUFFS.forEach((q, i) => {
        const a = R[side(q[0])], b = R[side(q[1])]; if (!a || !b) return;
        const p = a.clone().lerp(b, q[2]).addScaledVector(bf, q[3] * mt).addScaledVector(bl, q[4] * flip * mt).addScaledVector(bu, q[5] * mt);
        U.fxScuff.value[i].set(p.x, p.y, p.z, q[6] * mt); on[i] = true;
      });
    }
  }
  return m.userData.fx = { U, on, mesh, mat, was, fresh: true };
}
// The model gets the material back that it came with (its fighter leaves the stage, or the stage is closed).
export function undress(model) {
  const k = model && model.userData.fx; if (!k) return;
  k.mesh.material = k.was; k.mat.dispose(); model.userData.fx = off ? null : undefined;
}

// What one corner of a stage needs for its fighter's fire: how hot it is by now (heat, 0 to 1; hot: past six wins),
// and the flames, which the stage puts in its scene. scale: { value }, the height of the picture in pixels over
// twice the tangent of half the camera's angle (so that a flame is as big as it should be). n: how many flames.
// o.big: how many times bigger a flame is; o.least: the share of the flames that burn from the start; o.solid: how much
// a flame covers what is behind it (see the flames' shader).
export function newFx(scale, n = 280, o = {}) {
  const seed = new Float32Array(n * 3), g = new THREE.BufferGeometry();
  for (let i = 0; i < n * 3; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3));
  const flames = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, heat: { value: 0 }, hot: { value: 0 }, scale, big: { value: o.big || 1 }, least: { value: o.least || 0 }, solid: { value: o.solid || 0 } }, vertexShader: FLAME_VS, fragmentShader: FLAME_FS,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  flames.frustumCulled = false; flames.visible = false;
  return { heat: 0, hot: 0, flames };
}
const va = V(0, 0, 0);
// Each picture, once the fighter stands where they stand: how hot and how hurt they look. f: from newFx; s: the
// stage's corner (model, spec with heat and hurt, hips); d: seconds since the last picture; wall: the time.
// o.gain: how strong the glow is; o.rim: how thin the glowing edge is (3 in the arena; less is wider); o.snap: at once,
// without easing in (less motion was asked for); o.calm: no flames.
export function wearFx(f, s, d, wall, o = {}) {
  const sp = s && s.model && s.spec ? s.spec : {}, cur = sp.heat || 0, lost = sp.hurt || 0, snap = !!o.snap;
  const want = cur < 2 ? 0 : cur === 2 ? .22 : Math.min(1, .5 + (cur - 3) * .17);
  f.heat += (want - f.heat) * (snap ? 1 : Math.min(1, d * 1.6)); if (!want && f.heat < .004) f.heat = 0;
  f.hot += ((cur > 6 ? Math.min(1, (cur - 6) / 4) : 0) - f.hot) * (snap ? 1 : Math.min(1, d));
  const k = s && s.model ? dress(s) : null;
  const burn = k && !o.calm ? Math.max(0, (f.heat - .3) / .7) : 0, fu = f.flames.material.uniforms;
  f.flames.visible = burn > 0; fu.time.value = wall; fu.heat.value = burn; fu.hot.value = f.hot;
  if (!k) return;
  const U = k.U, e = snap || k.fresh ? 1 : Math.min(1, d * 1.2);     // a fighter who walks in has their marks already
  k.fresh = false;
  if (s.hips) { s.hips.getWorldPosition(va); f.flames.position.set(va.x, 0, va.z); }
  U.fxHeat.value = f.heat; U.fxHot.value = f.hot; U.fxTime.value = wall; U.fxGain.value = o.gain || 1; U.fxRim.value = o.rim || 3;
  // how strong each mark is by now (where they are was settled in dress)
  let any = 0;
  MARKS.forEach((m, i) => { const t = U.fxTint.value[i], to = lost >= m.from ? m.a * Math.min(1, .78 + .11 * (lost - m.from)) : 0; t.w += (to - t.w) * e; any = Math.max(any, t.w); });
  SCUFFS.forEach((c, i) => { const a = U.fxScuffA.value; a[i] += ((k.on[i] && lost >= c[7] ? Math.min(1, .7 + .1 * (lost - c[7])) : 0) - a[i]) * e; any = Math.max(any, a[i]); });
  U.fxAny.value = any > .002 ? 1 : 0;
}
