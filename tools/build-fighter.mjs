// Packs a fighter into one web-sized GLB.
//   node build-fighter.mjs <fighter.glb> <out.glb> <tmpDir>
//     <fighter.glb> already holds its clips (what blender/mixamo_fighter.py writes): they are kept.
//   node build-fighter.mjs <rigged.glb> <out.glb> <tmpDir> idle=anim.glb win=anim.glb lose=anim.glb
//     a Meshy rig and Meshy's own animation files, one clip each: they are merged in by bone name.
//   --tex=512 makes the textures smaller (default 1024): enough for a prop from blender/worn_prop.py.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune, dedup, resample, quantize } from '@gltf-transform/functions';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2), flag = k => (args.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const [rigged, out, tmp, ...pairs] = args.filter(a => !a.startsWith('--'));
const TEX = Number(flag('tex') || 1024);   // the longest side of the colour texture
const TRAVEL = 0.35;   // share of a knockdown's sideways travel that is kept
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const base = await io.read(rigged);
const root = base.getRoot(), buffer = root.listBuffers()[0];
if (pairs.length) root.listAnimations().forEach(a => { a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(s => s.dispose()); a.dispose(); });
else for (const a of root.listAnimations()) {
  // only turns, and the hips' travel, are animated: the rest of what Blender writes repeats the rig
  let kept = 0, dropped = 0;
  for (const ch of a.listChannels()) {
    const p = ch.getTargetPath(), tn = ch.getTargetNode();
    if (p === 'rotation' || (p === 'translation' && tn && tn.getName() === 'Hips')) { kept++; continue; }
    const sm = ch.getSampler(); ch.dispose(); if (sm) sm.dispose(); dropped++;
  }
  console.log(a.getName(), 'channels kept', kept, 'dropped', dropped);
}
const byName = new Map(root.listNodes().map(n => [n.getName(), n]));

for (const pair of pairs) {
  const [name, file] = pair.split('=');
  const doc = await io.read(file), src = doc.getRoot().listAnimations()[0];
  const anim = base.createAnimation(name);
  let kept = 0, skipped = 0;
  for (const ch of src.listChannels()) {
    const tn = ch.getTargetNode(), target = tn && byName.get(tn.getName()), s = ch.getSampler(), p = ch.getTargetPath();
    if (!target) { skipped++; continue; }
    const o = s.getOutput(), arr = o.getArray(), n = o.getElementSize(), cnt = o.getCount();
    // constant scale and constant non-root translations add nothing: the rig already holds them
    let constant = true;
    for (let i = n; i < arr.length && constant; i++) if (Math.abs(arr[i] - arr[i % n]) > 1e-4) constant = false;
    if (constant && (p === 'scale' || (p === 'translation' && target.getName() !== 'Hips'))) { skipped++; continue; }
    if (p === 'translation' && target.getName() === 'Hips') {
      const x0 = arr[0], z0 = arr[2];
      // a clip that starts away from the spot would make the fighter jump there: bring its first frame back over the feet
      if (Math.hypot(x0, z0) > 20) {
        for (let i = 0; i < cnt; i++) { arr[i * 3] -= x0; arr[i * 3 + 2] -= z0; }
        console.log(name, 'rebased by', x0.toFixed(1), z0.toFixed(1));
      }
      // a knockdown travels a metre or so, which carries the fighter out of their corner: keep most of it on the spot
      if (name === 'lose') {
        const a0 = arr[0], c0 = arr[2];
        for (let i = 0; i < cnt; i++) { arr[i * 3] = a0 + (arr[i * 3] - a0) * TRAVEL; arr[i * 3 + 2] = c0 + (arr[i * 3 + 2] - c0) * TRAVEL; }
      }
    }
    const input = base.createAccessor().setType('SCALAR').setArray(s.getInput().getArray().slice()).setBuffer(buffer);
    const output = base.createAccessor().setType(o.getType()).setArray(arr.slice()).setBuffer(buffer);
    const ns = base.createAnimationSampler().setInput(input).setOutput(output).setInterpolation(s.getInterpolation());
    anim.addSampler(ns).addChannel(base.createAnimationChannel().setTargetNode(target).setTargetPath(p).setSampler(ns));
    kept++;
    if (p === 'translation' && target.getName() === 'Hips') {
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < cnt; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], arr[i * 3 + k]); mx[k] = Math.max(mx[k], arr[i * 3 + k]); }
      console.log(name, 'hips range', mn.map(v => v.toFixed(1)), mx.map(v => v.toFixed(1)), 'first', [...arr.slice(0, 3)].map(v => v.toFixed(1)), 'last', [...arr.slice(-3)].map(v => v.toFixed(1)));
    }
  }
  console.log(name, 'channels kept', kept, 'dropped', skipped);
}

// textures: smaller, WebP
fs.mkdirSync(tmp, { recursive: true });
const webp = base.createExtension(EXTTextureWebP).setRequired(true);
const mat = root.listMaterials()[0];
const slots = !mat ? [] : [['base', mat.getBaseColorTexture(), TEX, 84], ['normal', mat.getNormalTexture(), TEX, 80], ['mr', mat.getMetallicRoughnessTexture(), TEX / 2, 80]];
for (const [k, tex, size, q] of slots) {
  if (!tex) continue;
  const src = path.join(tmp, k + '.png'), dst = path.join(tmp, k + '.webp');
  fs.writeFileSync(src, tex.getImage());
  execFileSync('python', ['-I', path.join(here, 'tex.py'), src, dst, String(size), String(q)]);
  tex.setImage(fs.readFileSync(dst)).setMimeType('image/webp');
  console.log(k, 'texture', fs.statSync(src).size, '->', fs.statSync(dst).size);
}
for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) prim.setAttribute('TANGENT', null);

await base.transform(resample(), dedup(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
// turns as 16-bit numbers: half the size, and far finer than the eye
const done = new Set();
for (const a of root.listAnimations()) for (const sm of a.listSamplers()) {
  const o = sm.getOutput();
  if (!o || done.has(o) || o.getType() !== 'VEC4' || !(o.getArray() instanceof Float32Array)) continue;
  const f = o.getArray(), q = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) q[i] = Math.round(Math.max(-1, Math.min(1, f[i])) * 32767);
  o.setArray(q).setNormalized(true); done.add(o);
}
for (const a of root.listAnimations()) {
  let keys = 0, bytes = 0;
  for (const sm of a.listSamplers()) { keys += sm.getInput().getCount(); bytes += sm.getInput().getByteLength() + sm.getOutput().getByteLength(); }
  console.log('clip', a.getName(), a.listChannels().length, 'channels', keys, 'keys', bytes, 'bytes');
}
await io.write(out, base);
console.log('wrote', out, fs.statSync(out).size);
