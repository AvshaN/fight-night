// node tools/lock.mjs : locks what shows the crew's faces, so that the public repository holds no readable copy.
// The crew's films (films/films.js) are locked straight from the private folder, ../fight-night-private/films/.
// fighters/*.glb, fighters/hq/*.glb, game/cine/* and game/faces/* become <file>.bin (AES-256-GCM: 12 bytes of IV, then the data). Only the
// .bin files go into git (.gitignore). The key is made once and lives in the owner's private folder, next to the clone:
// ../fight-night-private/look-key.txt. Never commit or print it. Run this after changing any of those files.
import { createCipheriv, createHmac, randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// next to the clone, or next to the clone this worktree belongs to
let home = join(root, '..', 'fight-night-private'); for (let d = root; !existsSync(home) && d !== dirname(d);) { d = dirname(d); if (existsSync(join(d, 'fight-night-private'))) home = join(d, 'fight-night-private'); }
const keyFile = join(home, 'look-key.txt');
if (!existsSync(home)) { console.error('The private folder is not next to this clone: ' + home); process.exit(1); }
if (!existsSync(keyFile)) { writeFileSync(keyFile, randomBytes(32).toString('base64url') + '\n'); console.log('A new key was made: ' + keyFile); }
const key = Buffer.from(readFileSync(keyFile, 'utf8').trim(), 'base64url'); if (key.length !== 32) { console.error('The key file does not hold a key'); process.exit(1); }
let n = 0, size = 0, same = 0;
for (const [dir, ext, from = join(root, dir)] of [['fighters', /\.glb$/], ['fighters/hq', /\.glb$/], ['game/cine', /\.(mp4|m4a)$/], ['game/faces', /\.webp$/], ['films', /\.(mp4|webp)$/, join(home, 'films')]]) {
  const all = readdirSync(join(root, dir)), plain = existsSync(from) ? readdirSync(from).filter(f => ext.test(f)) : [];
  if (!plain.length) { console.log(`${dir}: no readable files here, the locked ones stay as they are`); continue; }   // a fresh clone or a worktree
  for (const f of plain) {
    const data = readFileSync(join(from, f)), iv = createHmac('sha256', key).update(`${dir}/${f}\n`).update(data).digest().subarray(0, 12);   // the same file gives the same .bin
    const c = createCipheriv('aes-256-gcm', key, iv), out = Buffer.concat([iv, c.update(data), c.final(), c.getAuthTag()]), to = join(root, dir, f + '.bin');
    if (existsSync(to) && readFileSync(to).equals(out)) same++; else writeFileSync(to, out); n++; size += out.length;
    if (dir === 'films' && f.endsWith('.mp4')) console.log(`films/${f}: size ${out.length}`);
  }
  for (const f of all) if (f.endsWith('.bin') && !plain.includes(f.slice(0, -4))) { rmSync(join(root, dir, f)); console.log('removed ' + dir + '/' + f); }
}
console.log(`${n} files locked, ${(size / 1e6).toFixed(1)} MB (${same} unchanged)`);
