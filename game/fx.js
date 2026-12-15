// Effects for Fight Night: Fight. Everything starts from a fighter's own bones:
//  - heat: the body's material glows from inside around a bone (embers in the skin, electric veins, violet or gold light)
//  - flipbooks: real fire, explosion, smoke and dust (MiniMax H3 clips on black, fx/*.webp) that stream off the moving limb
//  - ribbon: the surface a limb sweeps through the air
//  - bolts: sharp lightning between bones, the floor and the sky
//  - streaks, stars, rings: crisp sparks and impacts; splinters: real tumbling pieces of wood
//  - the aura: the fighter's own body drawn again in thin layers that peel off the skin, hottest at the body and thinning
//    outwards, dragged behind the limb: it has depth from every side, because it is the body's shape
//  - blasts: explosions as volumes, and rings that run over the floor
// One tick is one sixtieth of a second, the same as the fight.
import * as THREE from 'three';

const R = Math.random, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const NOISE = `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

// ---------------------------------------------------------------- camera-facing quads, drawn in one go per kind
// blending is premultiplied: color is added, and "solid" hides what is behind, so fire has body instead of being a haze
class Quads {
  constructor(scene, max, tex, soft = .16) {
    this.max = max; this.list = []; this.tex = tex;
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = { pos: at('iPos', 4), size: at('iSize', 4), col: at('iCol', 4), kind: at('iKind', 4) };
    g.instanceCount = 0; this.g = g;
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, soft: { value: soft } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: `attribute vec4 iPos, iSize, iCol, iKind; varying vec2 vUv; varying vec4 vCol, vKind;
        void main(){ vUv = uv; vCol = iCol; vKind = iKind; vec4 mv = viewMatrix * vec4(iPos.xyz, 1.);
          vec2 p = position.xy * iSize.xy; float c = cos(iSize.z), s = sin(iSize.z);
          mv.xy += vec2(p.x * c - p.y * s, p.x * s + p.y * c); mv.z += iSize.w; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: tex ? `uniform sampler2D map; uniform float soft; varying vec2 vUv; varying vec4 vCol, vKind;
        vec3 cell(float f){ f = mod(f, 32.); vec2 uv = clamp(vUv, .01, .99); return texture2D(map, vec2((mod(f, 8.) + uv.x) / 8., 1. - (floor(f / 8.) + 1. - uv.y) / 4.)).rgb; }
        void main(){ float f = floor(vKind.x); vec3 t = mix(cell(f), cell(f + 1.), vKind.x - f);
          // burns away from the dark parts inward instead of fading to a haze
          float l = max(t.r, max(t.g, t.b)), cut = (1. - vCol.a) * .9; t *= smoothstep(cut, cut + soft, l + .02) * (.55 + .45 * vCol.a); l = max(t.r, max(t.g, t.b)); vec3 c = vKind.z > .5 ? vCol.rgb * l : t * vCol.rgb;
          gl_FragColor = vec4(c, clamp(l * vKind.y, 0., 1.));
          #include <colorspace_fragment>
        }` : NOISE + `varying vec2 vUv; varying vec4 vCol, vKind;
        void main(){ vec2 p = vUv * 2. - 1.; float a = 0., k = vKind.x;
          if (k < .5) { float w = (1. - abs(p.y)) * (.25 + .75 * vUv.x); a = smoothstep(0., .55, w - abs(p.y) * .2) * smoothstep(0., .5, vUv.x) * smoothstep(1., .9, vUv.x); a *= step(abs(p.y), w); }   // streak, head at +x
          else if (k < 1.5) { float r = length(p), g = atan(p.y, p.x) + vKind.w; float sp = pow(abs(cos(g * 2.)), 18.) + .55 * pow(abs(cos(g * 3. + 1.)), 26.); a = smoothstep(1., .0, r / (.16 + .84 * sp)); a = a * a + smoothstep(.2, .05, r); }   // star
          else { float r = length(p), n = vnoise(vec3(p * 5., vKind.w)); float e = .9 - .07 * n; a = (smoothstep(e - vKind.y * .35 - .012, e - .008, r) + .1 * smoothstep(e - vKind.y * 2., e, r)) * smoothstep(e + .012, e, r) * smoothstep(.18, .55, n + vCol.a * .5); }   // ring
          a *= vCol.a; gl_FragColor = vec4(mix(vCol.rgb, vec3(1.), clamp(a * a * .6, 0., 1.)) * a, a * .35);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
  }
  add(p) { if (this.list.length >= this.max) this.list.shift(); p.age = 0; this.list.push(p); return p; }
  tick() {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.age++; if (p.age >= p.life) { this.list.splice(i, 1); continue; }
      if (p.on) { p.x += p.on.x * p.hold; p.y += p.on.y * p.hold; p.z += p.on.z * p.hold; }   // rides on the limb it came from
      p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vy -= p.grav || 0; const k = p.drag ?? 1; p.vx *= k; p.vy *= k; p.vz *= k;
      if (p.bounce && p.y < .02) { p.y = .02; p.vy = Math.abs(p.vy) * .4; p.vx *= .6; }
    }
  }
  draw() {
    const { pos, size, col, kind } = this.a; let i = 0;
    for (const p of this.list) {
      const k = p.age / p.life, s = p.grow ? p.grow(k) : 1;
      let w = p.w * s, h = p.h * s, rot = p.rot || 0;
      if (p.streak) { const v = Math.hypot(p.vx, p.vy); rot = Math.atan2(p.vy, p.vx); w = Math.max(p.h * 2.5, v * p.streak); h = p.h * (1 - k * .6); }
      pos.setXYZW(i, p.x, p.y, p.z, 0); size.setXYZW(i, w, h, rot, p.bias || 0);
      const a = p.fade ? p.fade(k) : 1 - k; col.setXYZW(i, p.c[0], p.c[1], p.c[2], a);
      kind.setXYZW(i, this.tex ? p.f0 + p.age * p.fps : p.kind, this.tex ? p.solid ?? .5 : p.thin ?? .05, p.flat ? 1 : 0, p.seed || 0); i++;
    }
    this.g.instanceCount = i; for (const a of Object.values(this.a)) { a.clearUpdateRanges(); a.addUpdateRange(0, i * a.itemSize); a.needsUpdate = true; }
    this.mesh.visible = i > 0;
  }
}

// ---------------------------------------------------------------- the surface a limb sweeps through
const RN = 16, SUB = 3;
class Ribbon {
  constructor(scene) {
    this.pts = []; const n = (RN - 1) * SUB + 1; this.n = n;
    const g = this.g = new THREE.BufferGeometry(), idx = [];
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos);
    const uv = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { uv.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.u = { hot: { value: V3(1, 1, 1) }, cool: { value: V3(1, .3, 0) }, t: { value: 0 }, amt: { value: 0 }, len: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: NOISE + `uniform vec3 hot, cool; uniform float t, amt, len; varying vec2 vUv;
        void main(){ float age = vUv.x, v = vUv.y;   // v: 0 at the fist or foot, 1 up the limb
          float n = vnoise(vec3(age * 7. * len - t * .22, v * 7., t * .05)) * .65 + vnoise(vec3(age * 16. * len - t * .4, v * 18., 3.)) * .35;
          float body = (1. - age) * 1.25 - n * (.35 + age * .9) - v * .35; float a = smoothstep(0., .13, body) * amt;
          float edge = smoothstep(.16, .0, v) * (1. - age); vec3 c = mix(cool, hot, clamp(body * 1.5 + edge, 0., 1.)); c += edge * .7 * hot;
          gl_FragColor = vec4(c * a, a * .45) * .6;
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh);
  }
  push(tip, base) { this.pts.unshift([tip.clone(), base.clone()]); if (this.pts.length > RN) this.pts.length = RN; }
  tick(on) { this.u.t.value++; this.u.amt.value += ((on ? 1 : 0) - this.u.amt.value) * (on ? .4 : .16); if (!on && this.pts.length > 1) this.pts.pop(); if (this.u.amt.value < .02 && !on) this.pts.length = 0; }
  draw() {
    const P = this.pts; this.mesh.visible = P.length > 2 && this.u.amt.value > .02; if (!this.mesh.visible) return;
    const at = (i, s) => P[Math.max(0, Math.min(P.length - 1, i))][s], o = V3(); let len = 0;
    for (let i = 0; i < this.n; i++) {
      const f = i / (this.n - 1) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)), u = f - k, u2 = u * u, u3 = u2 * u;
      for (const s of [0, 1]) {
        const a = at(k - 1, s), b = at(k, s), c = at(k + 1, s), d = at(k + 2, s);
        for (const x of ['x', 'y', 'z']) o[x] = .5 * (2 * b[x] + (c[x] - a[x]) * u + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * u2 + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * u3);
        this.pos.setXYZ(i * 2 + s, o.x, o.y, o.z);
      }
    }
    for (let i = 1; i < P.length; i++) len += P[i][0].distanceTo(P[i - 1][0]);
    this.u.len.value = Math.max(.25, len); this.pos.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- lightning
const BN = 12, BMAX = 18;
class Bolts {
  constructor(scene) {
    this.list = []; const g = this.g = new THREE.BufferGeometry(), idx = [], uv = new Float32Array(BMAX * BN * 4);
    this.pos = new THREE.BufferAttribute(new Float32Array(BMAX * BN * 6), 3).setUsage(THREE.DynamicDrawUsage); this.col = new THREE.BufferAttribute(new Float32Array(BMAX * BN * 8), 4).setUsage(THREE.DynamicDrawUsage);
    for (let b = 0; b < BMAX; b++) for (let i = 0; i < BN; i++) { const k = (b * BN + i) * 2; uv.set([i / (BN - 1), -1, i / (BN - 1), 1], k * 2); if (i < BN - 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setAttribute('position', this.pos); g.setAttribute('color', this.col); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 color; varying vec2 vUv; varying vec4 vC; void main(){ vUv = uv; vC = color; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vUv; varying vec4 vC; void main(){ float v = abs(vUv.y); float core = smoothstep(.2, .1, v), halo = exp(-v * 5.) * (1. - v); vec3 c = vec3(1.) * core + vC.rgb * halo; gl_FragColor = vec4(c * vC.a, core * vC.a * .8);
        #include <colorspace_fragment>
      }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; scene.add(this.mesh);
  }
  // a and b are points; jag: how far it strays, as a part of its length
  add(a, b, o = {}) { if (this.list.length >= BMAX) this.list.shift(); const B = { a: a.clone(), b: b.clone(), life: o.life || 4, age: 0, w: o.w || .05, jag: o.jag ?? .16, c: o.c || [.35, .6, 1], pts: [] }; this.shape(B); this.list.push(B); return B; }
  shape(B) {
    const L = B.a.distanceTo(B.b), p = new Array(BN).fill(null); p[0] = B.a.clone(); p[BN - 1] = B.b.clone();
    const split = (i, j, amp) => { if (j - i < 2) return; const m = (i + j) >> 1; p[m] = p[i].clone().lerp(p[j], (m - i) / (j - i)); p[m].x += (R() - .5) * amp; p[m].y += (R() - .5) * amp; p[m].z += (R() - .5) * amp * .6; split(i, m, amp * .55); split(m, j, amp * .55); };
    split(0, BN - 1, L * B.jag * 2); B.pts = p;
  }
  tick() { for (let i = this.list.length - 1; i >= 0; i--) { const B = this.list[i]; if (++B.age >= B.life) this.list.splice(i, 1); else if (B.age % 2 === 0) this.shape(B); } }
  draw() {
    let k = 0;
    for (const B of this.list) {
      const a = B.age === 0 ? 1 : (1 - B.age / B.life) * (.6 + R() * .4);
      for (let i = 0; i < BN; i++, k++) {
        const p = B.pts[i], q = B.pts[Math.min(BN - 1, i + 1)], r = B.pts[Math.max(0, i - 1)], dx = q.x - r.x, dy = q.y - r.y, l = Math.hypot(dx, dy) || 1, w = B.w * (i === BN - 1 ? .3 : 1);
        this.pos.setXYZ(k * 2, p.x - dy / l * w, p.y + dx / l * w, p.z); this.pos.setXYZ(k * 2 + 1, p.x + dy / l * w, p.y - dx / l * w, p.z);
        this.col.setXYZW(k * 2, ...B.c, a); this.col.setXYZW(k * 2 + 1, ...B.c, a);
      }
    }
    this.g.setDrawRange(0, this.list.length * (BN - 1) * 6); this.mesh.visible = k > 0; this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- pieces of wood
class Splinters {
  constructor(scene, n = 44) {
    this.n = n; this.list = []; this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .85 }), n);
    this.m.castShadow = true; this.m.frustumCulled = false; this.m.count = 0; scene.add(this.m); this.o = new THREE.Object3D(); this.c = new THREE.Color();
  }
  add(x, y, z, dir, count) {
    for (let i = 0; i < count; i++) {
      if (this.list.length >= this.n) this.list.shift(); const big = i < count * .25, a = R() * 6.28;
      this.list.push({ x, y: y + (R() - .5) * .4, z: z + (R() - .5) * .3, vx: dir * (.02 + R() * .07) + Math.cos(a) * .02, vy: .02 + R() * .065, vz: (R() - .4) * .05, rx: R() * 6, ry: R() * 6, rz: R() * 6, wx: (R() - .5) * .5, wy: (R() - .5) * .4, wz: (R() - .5) * .5,
        s: big ? [.16 + R() * .16, .022, .07 + R() * .04] : [.05 + R() * .1, .012, .014 + R() * .02], c: [0xb8824a, 0xd9a866, 0x8a5a2e, 0xe8c48c][(R() * 4) | 0], age: 0, life: 70 + R() * 50 });
    }
  }
  tick() { for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]; if (++p.age >= p.life) { this.list.splice(i, 1); continue; } p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vy -= .0042; p.rx += p.wx; p.ry += p.wy; p.rz += p.wz; if (p.y < .02) { p.y = .02; p.vy = p.vy < -.02 ? -p.vy * .35 : 0; p.vx *= .55; p.vz *= .55; p.wx *= .4; p.wy *= .4; p.wz *= .4; } } }
  draw() {
    this.list.forEach((p, i) => { const k = Math.min(1, (p.life - p.age) / 14); this.o.position.set(p.x, p.y, p.z); this.o.rotation.set(p.rx, p.ry, p.rz); this.o.scale.set(p.s[0] * k, p.s[1] * k, p.s[2] * k); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); this.m.setColorAt(i, this.c.setHex(p.c)); });
    this.m.count = this.list.length; this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the glow inside a fighter's own material
// slots: 0 and 1 follow the striking limbs, 2 is where a special hit this fighter
export function heatMaterials(root) {
  const u = { uHeat: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -9, 0, .3)) }, uHeatCol: { value: [0, 1, 2].map(() => V3(1, .3, .05)) }, uHeatAmt: { value: V3() }, uHeatVein: { value: V3() }, uHeatT: { value: 0 }, uBind: { value: 1 } };
  root.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const s = o.geometry.boundingBox.getSize(V3()); u.uBind.value = 1.75 / Math.max(s.x, s.y, s.z);
    const wrap = m0 => {
      const m = m0.clone(); m.userData.extended = true;
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = 'varying vec3 vHeatP, vBindP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vHeatP = (modelMatrix * vec4(transformed, 1.)).xyz; vBindP = position;');
        sh.fragmentShader = 'varying vec3 vHeatP, vBindP; uniform vec4 uHeat[3]; uniform vec3 uHeatCol[3]; uniform vec3 uHeatAmt, uHeatVein; uniform float uHeatT, uBind;\n' + NOISE + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (uHeatAmt.x + uHeatAmt.y + uHeatAmt.z > .01) { vec3 q = vBindP * uBind;
            float n = vnoise(q * 26. + vec3(0., -uHeatT * .05, uHeatT * .02)), r = 1. - abs(2. * vnoise(q * 34. + vec3(uHeatT * .03, 0., 0.)) - 1.), e = 1. - abs(2. * vnoise(q * 15. + vec3(floor(uHeatT * .5) * 1.7)) - 1.);
            for (int i = 0; i < 3; i++) { float amt = i == 0 ? uHeatAmt.x : i == 1 ? uHeatAmt.y : uHeatAmt.z, ve = i == 0 ? uHeatVein.x : i == 1 ? uHeatVein.y : uHeatVein.z; if (amt < .01) continue;
              float g = smoothstep(uHeat[i].w, uHeat[i].w * .12, distance(vHeatP, uHeat[i].xyz) + (n - .5) * uHeat[i].w * .55) * amt;
              float ember = g * g * (.35 + .9 * n) + pow(r, 9.) * g * 1.6;                      // glowing from inside, with burning cracks
              float elec = pow(e, 48.) * g * 4.2 * smoothstep(.3, .62, n) + pow(e, 9.) * g * .16;                                     // thin arcs crawling over the body
              totalEmissiveRadiance += uHeatCol[i] * mix(ember * 1.05, elec * 2.2, ve) + vec3(1., .8, .45) * pow(g, 6.) * (1. - ve) * .12 * uHeatCol[i].r * (i == 2 ? 0. : 1.);
              diffuseColor.rgb *= 1. - .55 * g * (1. - ve);
            } }`);
      };
      m.customProgramCacheKey = () => 'heat'; return m;
    };
    o.material = Array.isArray(o.material) ? o.material.map(wrap) : wrap(o.material);
  });
  return u;
}

// ---------------------------------------------------------------- the aura: layers of the body's own surface
const LAYERS = 7;
const AURA_VS = `
#include <common>
#include <skinning_pars_vertex>
uniform float k, uT, uBind; uniform vec4 uA[3]; uniform vec3 uB[3], uDrift[3], uHot[3], uCool[3]; uniform vec3 uAmt, uLen;
varying float vM; varying vec3 vP, vHot, vCool;
${NOISE}
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec3 w = (modelMatrix * vec4(transformed, 1.)).xyz, n = normalize(mat3(modelMatrix) * objectNormal), drift = vec3(0.);
  float sum = 1e-4, len = 0.; vM = 0.; vHot = vec3(0.); vCool = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float amt = i == 0 ? uAmt.x : i == 1 ? uAmt.y : uAmt.z; if (amt < .01) continue;
    vec3 a = uA[i].xyz, d = uB[i] - a; float u = clamp(dot(w - a, d) / max(dot(d, d), 1e-5), 0., 1.);
    float g = smoothstep(uA[i].w, uA[i].w * .25, distance(w, a + d * u)) * amt;
    sum += g; vM = max(vM, g); len += g * (i == 0 ? uLen.x : i == 1 ? uLen.y : uLen.z); drift += uDrift[i] * g; vHot += uHot[i] * g; vCool += uCool[i] * g;
  }
  len /= sum; drift /= sum; vHot /= sum; vCool /= sum; vP = position * uBind;
  float lick = vnoise(vP * 8. + vec3(0., -uT * .11, uT * .03));
  w += n * (.006 + k * len * (.3 + 1.1 * lick)) * vM;                       // off the skin
  w += (drift + vec3(0., len * 1.5, 0.)) * k * k * vM * (.35 + lick);       // then up and behind, the further out the more
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
const AURA_FS = `
uniform float k, uT; varying float vM; varying vec3 vP, vHot, vCool;
${NOISE}
void main() {
  if (vM < .02) discard;
  float n = vnoise(vP * 13. + vec3(0., -uT * .16, 0.)) * .62 + vnoise(vP * 31. + vec3(uT * .05, -uT * .3, 0.)) * .38;
  float a = smoothstep(k * .62, k * .62 + .30, n * (.45 + .75 * vM) + (1. - k) * .22) * smoothstep(.0, .35, vM);
  vec3 c = mix(vHot, vCool, clamp(k * 1.5 + (.5 - n) * .7, 0., 1.)) * mix(.17, .10, k);   // each layer adds a little: bright only where many lie over each other
  gl_FragColor = vec4(c * a, a * .16 * (1. - k * .6));
  #include <colorspace_fragment>
}`;
class Aura {
  constructor(root, bind) {
    const v = (x, y, z) => [0, 1, 2].map(() => V3(x, y, z));
    this.u = { uT: { value: 0 }, uBind: bind, uA: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -9, 0, .3)) }, uB: { value: v(0, -9, 0) }, uDrift: { value: v(0, 0, 0) }, uHot: { value: v(1, 1, 1) }, uCool: { value: v(1, .2, 0) }, uAmt: { value: V3() }, uLen: { value: V3(.2, .2, .2) } };
    this.layers = []; const skins = []; root.traverse(o => { if (o.isSkinnedMesh) skins.push(o); });
    for (const o of skins) for (let i = 1; i <= LAYERS; i++) {
      const m = new THREE.ShaderMaterial({ uniforms: { ...this.u, k: { value: i / LAYERS } }, vertexShader: AURA_VS, fragmentShader: AURA_FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
      const s = new THREE.SkinnedMesh(o.geometry, m); s.position.copy(o.position); s.quaternion.copy(o.quaternion); s.scale.copy(o.scale); s.bind(o.skeleton, o.bindMatrix);
      s.frustumCulled = false; s.renderOrder = 3; s.visible = false; o.parent.add(s); this.layers.push(s);
    }
  }
  slot(i, a, b, r, amt, len, E, drift) {
    const u = this.u; u.uA.value[i].set(a.x, a.y, a.z, r); u.uB.value[i].copy(b); u.uAmt.value.setComponent(i, amt); u.uLen.value.setComponent(i, len); u.uHot.value[i].set(...(E.core || E.hot)); u.uCool.value[i].set(...E.cool); if (drift) u.uDrift.value[i].lerp(drift, .35); else u.uDrift.value[i].set(0, 0, 0);
  }
  draw(t) { const a = this.u.uAmt.value, on = a.x + a.y + a.z > .02; this.u.uT.value = t; for (const s of this.layers) s.visible = on; }
}

// ---------------------------------------------------------------- explosions with a volume, and rings over the floor
class Blasts {
  constructor(scene) {
    this.pool = []; this.rings = []; const geo = new THREE.IcosahedronGeometry(1, 9);
    for (let j = 0; j < 3; j++) {
      const u = { uT: { value: 0 }, uL: { value: 1 }, uR: { value: 1 }, seed: { value: 0 }, hot: { value: V3(1, 1, 1) }, cool: { value: V3(1, .2, 0) } }, g = new THREE.Group(); g.visible = false; scene.add(g);
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
          uniforms: { ...u, k: { value: i / 5 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
          vertexShader: `uniform float k, uT, uL, uR, seed; varying vec3 vP; varying float vF; ${NOISE}
            void main(){ vec3 p = normalize(position); float n = vnoise(p * 2.4 + seed + uT * .035) * .6 + vnoise(p * 5.5 + seed - uT * .05) * .4;
              vec3 w = (modelMatrix * vec4(p * uR * (.35 + .65 * k) * (.55 + .95 * n), 1.)).xyz; w.y += uL * uR * .25 * k; vP = p; vec3 N = normalize(mat3(modelMatrix) * p); vF = abs(dot(N, normalize(cameraPosition - w))); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
          fragmentShader: `uniform float k, uT, uL, seed; uniform vec3 hot, cool; varying vec3 vP; varying float vF; ${NOISE}
            void main(){ float n = vnoise(vP * 5. + seed + vec3(0., -uT * .07, 0.)) * .6 + vnoise(vP * 12. + seed - uT * .1) * .4;
              float a = smoothstep(uL * .85 + k * .18, uL * .85 + k * .18 + .25, n * 1.25) * smoothstep(.0, .55, vF) * (1. - uL * uL);
              vec3 c = mix(hot, cool, clamp(k * 1.1 + uL * 1.1 + (.5 - n) * .9, 0., 1.)) * mix(.42, .17, k); gl_FragColor = vec4(c * a, a * .30);
              #include <colorspace_fragment>
            }`,
        })); m.frustumCulled = false; m.renderOrder = 5; g.add(m);
      }
      this.pool.push({ g, u, life: 0, age: 1 });
      const ru = { uL: { value: 1 }, seed: { value: 0 }, col: { value: V3(1, 1, 1) } }, r = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: ru, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float uL, seed; uniform vec3 col; varying vec2 vUv; ${NOISE}
          void main(){ float r = length(vUv), g = atan(vUv.y, vUv.x), e = .12 + .84 * (1. - pow(1. - uL, 3.)), n = vnoise(vec3(cos(g) * 3., sin(g) * 3., seed) + r * 4.);
            float ring = smoothstep(e - .30, e, r) * smoothstep(e + .015, e, r) * (.35 + n); float crack = pow(1. - abs(2. * vnoise(vec3(cos(g) * 7., sin(g) * 7., seed + r * 1.5)) - 1.), 14.) * smoothstep(e, e * .2, r) * step(r, e);
            float a = (ring + crack * .7) * pow(1. - uL, 1.3); gl_FragColor = vec4(col * a, a * .3);
            #include <colorspace_fragment>
          }` }));
      r.rotation.x = -Math.PI / 2; r.position.y = .014; r.visible = false; r.renderOrder = 2; scene.add(r); this.rings.push({ m: r, u: ru, life: 0, age: 1, size: 1 });
    }
  }
  fire(x, y, z, E, size, life = 34) { const b = this.pool.reduce((m, p) => p.age / (p.life || 1) > m.age / (m.life || 1) ? p : m); b.age = 0; b.life = life; b.size = size; b.g.position.set(x, y, z); b.g.visible = true; b.u.seed.value = R() * 40; b.u.hot.value.set(...(E.core || E.hot)); b.u.cool.value.set(...E.cool); }
  floor(x, z, col, size, life = 30) { const b = this.rings.reduce((m, p) => p.age / (p.life || 1) > m.age / (m.life || 1) ? p : m); b.age = 0; b.life = life; b.m.position.set(x, .014, z); b.m.scale.setScalar(size); b.m.visible = true; b.u.seed.value = R() * 40; b.u.col.value.set(...col); }
  tick() { for (const b of this.pool) if (b.age < b.life) b.age++; for (const b of this.rings) if (b.age < b.life) b.age++; }
  draw() {
    for (const b of this.pool) { const l = b.age / (b.life || 1); b.g.visible = b.age < b.life; b.u.uL.value = l; b.u.uT.value = b.age; b.u.uR.value = b.size * (.3 + .7 * Math.sqrt(l)); }
    for (const b of this.rings) { b.m.visible = b.age < b.life; b.u.uL.value = b.age / (b.life || 1); }
  }
}

// ---------------------------------------------------------------- elements: what each fighter's special is made of
const EL = {
  fire: { heat: [1, .24, .03], r: .42, hot: [1, .86, .45], cool: [1, .2, .015], sparks: [0xfff0b8, 0xffa238, 0xff5a14], light: 0xff7a2a, limbs: b => [limb(b)], len: .20, wide: .26, core: [1, .56, .13] },
  shadow: { heat: [.5, .1, 1], r: .46, hot: [.86, .62, 1], cool: [.26, .03, .72], sparks: [0xe9d5ff, 0xa855f7, 0x6d28d9], light: 0x9b4dff, limbs: () => [['LeftToeBase', 'LeftLeg'], ['RightToeBase', 'RightLeg']], len: .22, wide: .28, core: [.46, .17, .95] },
  thunder: { heat: [.3, .62, 1], r: 1.5, vein: 1, hot: [.85, .95, 1], cool: [.08, .3, 1], sparks: [0xffffff, 0x93c5fd, 0x3b82f6], light: 0x7ab8ff, limbs: () => [['Head', 'Spine02']], len: .07, wide: .55, core: [.42, .7, 1] },
  gold: { heat: [1, .6, .08], r: .46, hot: [1, .93, .55], cool: [.95, .45, .03], sparks: [0xfff3b0, 0xfacc15, 0xd98a1c], light: 0xffc04a, limbs: b => [limb(b)], len: .14, wide: .28, core: [1, .68, .16] },
  parry: { heat: [.1, .8, 1], r: .5, vein: 1, hot: [.8, 1, 1], cool: [.02, .5, .9], sparks: [0xffffff, 0xa5f3fc, 0x22d3ee], len: .06, wide: .24 },
  grab: { heat: [1, .42, .05], r: .3, hot: [1, .8, .5], cool: [.9, .3, .02], sparks: [0xffedd5, 0xfdba74, 0xf97316], len: .08, wide: .2 },
  hit: { sparks: [0xffffff, 0xffe2a0, 0xffa050] }, block: { sparks: [0xeaf4ff, 0x9cc7ff, 0x5b9bff] },
};
for (const e of Object.values(EL)) e.sc = e.sparks.map(rgb);
function limb(bone) { const s = /^Left/.test(bone) ? 'Left' : 'Right'; return /toe|foot|leg/i.test(bone) ? [s + 'ToeBase', s + 'Leg'] : [s + 'HandMiddle1', s + 'ForeArm']; }
const ARCS = [['LeftHand', 'Head'], ['RightHand', 'Head'], ['LeftHand', 'LeftArm'], ['RightHand', 'RightArm'], ['LeftLeg', 'LeftHand'], ['RightLeg', 'RightHand'], ['LeftFoot', 'LeftUpLeg'], ['RightFoot', 'RightUpLeg'], ['Head', 'Spine02']];

export class Effects {
  constructor(scene, version, base = '') {
    const tl = new THREE.TextureLoader(), tex = n => { const t = tl.load(`${base}fx/${n}.webp${version}`); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
    this.smoke = new Quads(scene, 48, tex('smoke'), .6); this.dust = new Quads(scene, 24, tex('dust'), .4); this.flame = new Quads(scene, 110, tex('flame')); this.boom = new Quads(scene, 8, tex('boom'));
    this.lines = new Quads(scene, 220, null); this.bolts = new Bolts(scene); this.wood = new Splinters(scene); this.blasts = new Blasts(scene); this.lamp = new THREE.PointLight(0xffffff, 0, 7, 1.6); scene.add(this.lamp);
    this.all = [this.smoke, this.dust, this.flame, this.boom, this.lines, this.bolts, this.wood, this.blasts]; this.t = 0;
  }
  attach(body, scene) { body.heat = heatMaterials(body.root); body.aura = new Aura(body.root, body.heat.uBind); body.ribbons = [new Ribbon(scene), new Ribbon(scene)]; body.fx = { amt: 0, burn: 0, burnBone: null, last: [null, null], vel: [V3(), V3()] }; }
  detach(body, scene) { for (const r of body.ribbons || []) { scene.remove(r.mesh); r.g.dispose(); r.mesh.material.dispose(); } }

  // sharp sparks thrown from a point; dir: which way most of them fly (0: all around)
  sparks(x, y, z, kind, n, speed = .06, dir = 0, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, v = speed * (.35 + R() * .9);
      this.lines.add({ kind: 0, x, y, z, vx: Math.cos(a) * v + dir * speed * .55, vy: Math.sin(a) * v + speed * .18, vz: (R() - .3) * v * .7, grav: o.grav ?? .0022, drag: .965, bounce: true, streak: o.streak || 3.4, w: .1, h: (o.h || .02) * (.7 + R() * .7), life: (o.life || 18) * (.6 + R() * .7), c: EL[kind].sc[(R() * 3) | 0], fade: k => 1 - k * k });
    }
  }
  star(x, y, z, kind, size, life = 7) { this.lines.add({ kind: 1, x, y, z, vx: 0, vy: 0, vz: 0, w: size, h: size, bias: .35, seed: R() * 6, rot: R() * 6, life, c: EL[kind].sc[1], grow: k => .55 + .6 * Math.sqrt(k), fade: k => 1 - k * k }); }
  ring(x, y, z, kind, size, life = 14, thin = .07) { this.lines.add({ kind: 2, x, y, z, vx: 0, vy: 0, vz: 0, w: size, h: size, bias: .2, thin, seed: R() * 50, life, c: EL[kind].sc[1], grow: k => .25 + .75 * (1 - (1 - k) ** 3), fade: k => (1 - k) ** 1.4 }); }

  // an ordinary strike, block, counter or grab
  impact(x, y, z, kind, power, dir) {
    this.star(x, y, z, kind, .28 + power * .42, 5 + power * 3 | 0); this.sparks(x, y, z, kind, 6 + power * 14 | 0, .035 + power * .045, dir, { h: .014 + power * .01 });
    if (power > .55 || kind !== 'hit') this.ring(x, y, z, kind, .35 + power * .5, 9, .04);
  }
  flare(x, y, z, hex, power) { this.lamp.color.setHex(hex); this.lamp.position.set(x, y, z + .5); this.lamp.intensity = Math.max(this.lamp.intensity, power); }
  // a body thrown on the floor: a ring that runs outwards, cracks, dust
  slam(x, fxName) {
    const E = EL[fxName] || EL.hit; this.blasts.floor(x, 0, [1, .82, .6], 1.7, 34); this.blasts.floor(x, 0, E.cool || [1, .5, .2], 1.1, 24); this.sparks(x, .08, .1, 'hit', 26, .075, 0, { life: 26, h: .018 }); this.flare(x, .5, 0, 0xffd9a0, 7);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, c = Math.cos(a), q = Math.sin(a); this.smoke.add({ x: x + c * .3, y: .12 + R() * .1, z: q * .3, vx: c * .028, vy: .004 + R() * .004, vz: q * .02, drag: .93, w: .55, h: .42, rot: R() * 6, bias: q > 0 ? .1 : -.1, f0: R() * 31, fps: .5, life: 30 + R() * 14, solid: .5, flat: true, c: [.2, .185, .17], grow: k => .6 + .9 * k, fade: k => (1 - k) * .9 }); }
  }
  // a special landing: the element bursts at the point of contact and marks the one it hit
  special(fxName, x, y, z, dir, victim, last) {
    const E = EL[fxName], S = last ? 1 : .6;
    this.blasts.fire(x, y, z, E, last ? .95 : .55, last ? 36 : 22); if (last) this.blasts.floor(x, z * .5, E.cool, 1.9, 30); this.flare(x, y, z, E.light || 0xffffff, last ? 14 : 6);
    victim.fx.burn = last ? .85 : .5; victim.fx.el = E; victim.fx.burnBone = y > 1.25 ? 'Head' : 'Spine02';
    this.star(x, y, z, fxName, 1.15 * S, 8); this.ring(x, y, z, fxName, 2.0 * S, 15, .05); this.sparks(x, y, z, fxName, 34 * S | 0, .11 * S + .02, dir, { life: 30, streak: 3.8, h: .024 });
    if (fxName === 'fire') for (let i = 0; i < (last ? 2 : 1); i++) this.boom.add({ x: x + dir * i * .14, y: y + (i ? (R() - .4) * .3 : 0), z: z + (i ? -.12 : .06), vx: dir * .012, vy: .004, vz: 0, drag: .94, w: 1.25 - i * .25, h: 1.25 - i * .25, rot: i * 2 + R(), bias: -.15 - i * .1, f0: i * 2, fps: 1.05, life: 28, solid: .75, c: [1.25, 1.1, 1], grow: k => .45 + .75 * Math.sqrt(k), fade: k => 1 - k ** 2.2 });
    if (fxName === 'shadow') for (let i = 0; i < (last ? 8 : 4); i++) { const a = i / 8 * 6.28; this.puff(x, y, z, Math.cos(a) * .02 + dir * .012, Math.sin(a) * .02, .85 * S, 30, i % 2); }
    if (fxName === 'thunder') { const top = V3(x + dir * .3, 4.6, z - .5), at = V3(x, y, z); for (let i = 0; i < 3; i++) this.bolts.add(i ? top.clone().add(V3((R() - .5) * 1.6, 0, 0)) : top, at, { life: 9 - i * 2, w: i ? .06 : .13, jag: .12 }); for (let i = 0; i < 6; i++) this.bolts.add(at, V3(x + (R() - .5) * 2.2, .02, z + (R() - .5) * .9), { life: 7 + R() * 5 | 0, w: .045, jag: .22 }); }
    if (fxName === 'gold') { this.wood.add(x, y, z, dir, last ? 34 : 14); for (let i = 0; i < 3; i++) this.dust.add({ x: x + dir * i * .12, y: y + (R() - .5) * .2, z: z - .05 * i, vx: dir * .01, vy: .002, vz: 0, drag: .95, w: 1.7 - i * .3, h: 1.7 - i * .3, rot: R() * 6, f0: 1 + i, fps: .8, life: 34, solid: .4, c: [1.2, 1.05, .8], grow: k => .5 + .7 * Math.sqrt(k), fade: k => 1 - k ** 2 }); }
  }
  puff(x, y, z, vx, vy, size, life, dark) {
    this.smoke.add({ x, y, z, vx, vy, vz: 0, drag: .95, w: size, h: size, rot: R() * 6.28, bias: dark ? -.06 : .06, f0: R() * 31, fps: .55, life: life * (.8 + R() * .4), solid: dark ? .95 : .5, flat: dark, c: dark ? [.02, .004, .05] : [.34, .2, .62], grow: k => .6 + .6 * k, fade: k => 1 - k * k });
  }

  // every tick, per fighter: what streams off the limbs. on: 0..1 wanted strength, bone: the striking bone, charging: before the strike
  stream(f, want, bone, charging, kind, whole) {
    const parry = !!kind, B = f.body, X = B.fx, E = EL[kind] || EL[f.def.fx], H = B.heat, W = B.aura; X.amt += (want - X.amt) * (want > X.amt ? .22 : .1); if (X.amt < .01) X.amt = 0;
    H.uHeatT.value = this.t; const limbs = parry ? [['LeftHand', 'LeftForeArm'], ['RightHand', 'RightForeArm']] : E.limbs(bone || 'RightHand'), on = want > 0;
    const A = [0, 0];
    limbs.forEach(([tipN, baseN], i) => {
      const tb = B.bones[tipN] || B.bones[tipN.replace('Middle1', '')], bb = B.bones[baseN]; if (!tb || !bb) return;
      const tip = tb.getWorldPosition(V3()), base = bb.getWorldPosition(V3()), was = X.last[i] || tip, v = tip.clone().sub(was), sp = v.length(); X.last[i] = tip.clone(); X.vel[i].copy(sp < .6 ? v : V3());
      A[i] = X.amt * (kind === 'grab' ? .45 : 1); H.uHeat.value[i].set(tip.x, tip.y, tip.z, E.r * (.55 + .45 * X.amt) * (E.vein ? 1 : .9 + R() * .12)); H.uHeatCol.value[i].set(...E.heat); H.uHeatVein.value.setComponent(i, E.vein || 0);
      if (kind === 'grab') W.u.uAmt.value.setComponent(i, 0); else W.slot(i, tip, tip.clone().lerp(base, E.vein ? 1 : .9), E.wide * (.6 + .4 * X.amt), X.amt, E.len * (charging ? .7 : 1), E, v.clone().multiplyScalar(sp < .6 ? -2.6 : 0).clampLength(0, .42));
      if (parry) return;
      const rb = B.ribbons[i]; if (on && sp < .6) { rb.u.hot.value.set(...E.hot); rb.u.cool.value.set(...E.cool); if (E === EL.shadow) rb.push(tip.clone().add(V3(0, .15, 0)), tip.clone().lerp(base, .3).add(V3(0, -.15, 0))); else rb.push(tip, tip.clone().lerp(base, .8)); }   // a flat spin is seen edge-on, so its ribbon stands up rb.tick(on && !charging);
      if (!on || sp > .6) return;
      const back = v.clone().multiplyScalar(-1).add(V3(0, .014, 0)), ang = Math.atan2(back.y, back.x) - Math.PI / 2, fast = Math.min(1, sp / .07);
      if (f.def.fx === 'fire') {
        const n = charging ? 1 : 2;
        for (let k = 0; k < n; k++) {
          const u = R() ** 1.4 * .8, p = tip.clone().lerp(base, u).addScaledVector(v, -R()), sz = (.3 + R() * .2) * (1 - u * .4) * (charging ? .6 + .4 * want : 1), st = 1 + fast * .7;
          const rot = ang + (R() - .5) * (.9 - fast * .55), off = sz * st * .36;   // the foot of the flame sits on the skin, its tip trails behind
          this.flame.add({ x: p.x - Math.sin(rot) * off + (R() - .5) * .05, y: p.y + Math.cos(rot) * off + (R() - .5) * .05, z: p.z + (R() - .5) * .07, vx: v.x * .18 - Math.sin(rot) * .006, vy: v.y * .18 + Math.cos(rot) * .006 + .003, vz: 0, drag: .93, on: X.vel[i], hold: charging ? .95 : .6, w: sz * .62, h: sz * st, rot, bias: k % 2 ? .09 : -.07, f0: R() * 31, fps: .9, life: 9 + R() * 8, solid: .85, c: [.8, .7, .6], grow: k => .7 + .5 * k, fade: k => 1 - k ** 1.8 });
        }
        if (R() < .7) this.sparks(tip.x, tip.y, tip.z, 'fire', 1, .02, 0, { grav: -.0004, life: 26, h: .012, streak: 2.2 });
      } else if (f.def.fx === 'shadow') {
        if (this.t % 2 === i) this.puff(tip.x, tip.y, tip.z, v.x * .15, v.y * .15 + .002, .42 + R() * .2, 20, R() < .45);
        if (R() < .35) this.sparks(tip.x, tip.y, tip.z, 'shadow', 1, .025, 0, { grav: 0, life: 18, h: .012 });
      } else if (f.def.fx === 'thunder') {
        for (let k = 0; k < (charging ? 1 : 2); k++) { const [p, q] = ARCS[(R() * ARCS.length) | 0]; if (B.bones[p] && B.bones[q]) this.bolts.add(B.bones[p].getWorldPosition(V3()), B.bones[q].getWorldPosition(V3()), { life: 4, w: .032, jag: .26 }); }
        if (R() < .3) { const s = R() < .5 ? 'LeftFoot' : 'RightFoot', p = B.bones[s].getWorldPosition(V3()); this.bolts.add(p, V3(p.x + (R() - .5) * 1.1, .02, p.z + (R() - .5) * .5), { life: 5, w: .035, jag: .24 }); }
        if (R() < .5) this.sparks(tip.x, tip.y, tip.z, 'thunder', 1, .04, 0, { life: 12, h: .012 });
      } else {
        if (R() < .8) this.sparks(tip.x, tip.y, tip.z, 'gold', 1, .022, 0, { grav: .0008, life: 24, h: .013, streak: 2.4 });
        if (this.t % 4 === 0) this.dust.add({ x: tip.x, y: tip.y, z: tip.z, vx: v.x * .15, vy: v.y * .15, vz: 0, drag: .94, w: .5, h: .5, rot: R() * 6, f0: 18 + R() * 8, fps: .6, life: 18, solid: .25, c: [1.1, .95, .7], grow: k => .6 + .7 * k, fade: k => (1 - k) * .8 });
      }
    });
    for (let i = limbs.length; i < 2; i++) { B.ribbons[i].tick(false); W.u.uAmt.value.setComponent(i, 0); }
    X.whole = (X.whole || 0) + ((whole && on ? 1 : 0) - (X.whole || 0)) * .1;   // the super: the whole body burns
    if (X.whole > .02 && limbs.length < 2 && B.bones.Hips && B.bones.Head) { const a = B.bones.Head.getWorldPosition(V3()), b = B.bones.Hips.getWorldPosition(V3()); b.y -= .5; W.slot(1, a, b, .62, X.whole * .06, E.len * .9, E, null); }
    if (!on) X.last = [null, null];
    X.burn *= .955; if (X.burn < .02) X.burn = 0;
    if (X.burn && B.bones[X.burnBone]) {
      const p = B.bones[X.burnBone].getWorldPosition(V3()); H.uHeat.value[2].set(p.x, p.y, p.z, X.el.vein ? 1.4 : .5); H.uHeatCol.value[2].set(...X.el.heat); H.uHeatVein.value.setComponent(2, X.el.vein || 0);
      if (X.el === EL.fire && R() < X.burn * .6) this.flame.add({ x: p.x + (R() - .5) * .22, y: p.y + .08 + (R() - .5) * .2, z: p.z + (R() - .5) * .2, vx: 0, vy: .006, vz: 0, w: .2, h: .36, rot: (R() - .5) * .5, bias: R() < .5 ? .12 : -.05, f0: R() * 31, fps: .9, life: 15, solid: .7, c: [1.2, 1.05, .95], fade: k => 1 - k * k });
      if (X.el === EL.thunder && R() < X.burn * .5) { const [a, b] = ARCS[(R() * ARCS.length) | 0]; if (B.bones[a] && B.bones[b]) this.bolts.add(B.bones[a].getWorldPosition(V3()), B.bones[b].getWorldPosition(V3()), { life: 4, w: .03, jag: .26 }); }
      if (X.el === EL.shadow && R() < X.burn * .35) this.puff(p.x + (R() - .5) * .3, p.y, p.z, 0, .006, .4, 22, R() < .5);
    }
    H.uHeatAmt.value.set(A[0], A[1], X.burn);
    if (X.burn && B.bones.Hips && B.bones.Neck) W.slot(2, B.bones.Neck.getWorldPosition(V3()), B.bones.Hips.getWorldPosition(V3()), X.el.vein ? .8 : .42, X.burn, X.el.len * .9, X.el, null); else W.u.uAmt.value.setComponent(2, 0);
    W.draw(this.t);
    // the same light falls on the floor and on the other fighter
    const g = B.glow, tip = H.uHeat.value[0]; if (!parry && X.amt > .01) { g.color.setHex(E.light); g.position.set(tip.x - f.dir * .15, tip.y + .1, tip.z + .5); g.intensity = X.amt * (f.def.fx === 'thunder' ? (R() < .3 ? 7 : 3) : 3 + R() * 1.6); } else g.intensity = 0;
  }
  tick() { this.t++; this.lamp.intensity *= .86; for (const p of this.all) p.tick(); }
  draw(fighters) { for (const p of this.all) p.draw(); for (const f of fighters) for (const r of f.body.ribbons || []) r.draw(); }
}
