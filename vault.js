// What shows the crew's faces (the fighters, their cards in the game, the films of the supers and the crew's own films) is in this public repository only locked:
// <file>.bin, encrypted with AES-256-GCM by tools/lock.mjs. The key is not in the repository. A phone gets it from its
// crew's data once it has joined with the crew code (index.html, "the key to the fighters"), and keeps it.
// Without the key the app shows photos or initials instead, as it does for a fighter without a model.
// On the PC that holds the files themselves (not in git either) they are used as they are when there is no key.
const KEY = 'fnr.look', files = new Map();
let keyText = null, key = null;
const look = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
function theKey() { const k = look(); if (k !== keyText) { keyText = k; key = k && crypto.subtle ? crypto.subtle.importKey('raw', bytes(k), 'AES-GCM', false, ['decrypt']) : null; } return key; }
export const isLocked = url => /(^|\/)(fighters\/(hq\/)?[a-z]+\.glb|game\/cine\/[\w]+\.(mp4|m4a)|game\/faces\/[a-z]+\.webp|films\/[\w-]+\.(mp4|webp))$/.test(url);
// an address the browser can load: of the file itself, or of its unlocked copy in memory
// opt, for something big: onBytes(n) as it comes in, signal to give up on it
export function open(url, type = 'model/gltf-binary', opt) {
  if (!isLocked(url)) return Promise.resolve(url);
  const id = url + '|' + look(); let p = files.get(id);
  if (!p) { p = unlock(url, type, opt); files.set(id, p); p.catch(() => files.delete(id)); }
  return p;
}
// lets go of an unlocked copy: a film is too big to keep in a phone's memory once it has been watched
export function close(url) { for (const [id, p] of files) if (id.startsWith(url + '|')) { files.delete(id); p.then(u => { if (u.startsWith('blob:')) URL.revokeObjectURL(u); }, () => {}); } }
async function unlock(url, type, { onBytes, signal } = {}) {
  const k = await theKey(); if (!k) return url;
  const r = await fetch(url + '.bin', { signal }); if (!r.ok) throw new Error(url + '.bin: ' + r.status);
  let b;
  if (onBytes && r.body) {
    const parts = [], rd = r.body.getReader(); let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); onBytes(n += value.length); }
    b = new Uint8Array(n); n = 0; for (const x of parts) { b.set(x, n); n += x.length; }
  } else b = new Uint8Array(await r.arrayBuffer());
  return URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, k, b.subarray(12))], { type }));
}
