// What shows the crew's faces (the fighters, their cards in the game and the films of the supers) is in this public repository only locked:
// <file>.bin, encrypted with AES-256-GCM by tools/lock.mjs. The key is not in the repository. A phone gets it from its
// crew's data once it has joined with the crew code (index.html, "the key to the fighters"), and keeps it.
// Without the key the app shows photos or initials instead, as it does for a fighter without a model.
// On the PC that holds the files themselves (not in git either) they are used as they are when there is no key.
const KEY = 'fnr.look', files = new Map();
let keyText = null, key = null;
const look = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
function theKey() { const k = look(); if (k !== keyText) { keyText = k; key = k && crypto.subtle ? crypto.subtle.importKey('raw', bytes(k), 'AES-GCM', false, ['decrypt']) : null; } return key; }
export const isLocked = url => /(^|\/)(fighters\/(hq\/)?[a-z]+\.glb|game\/cine\/[\w]+\.(mp4|m4a)|game\/faces\/[a-z]+\.webp)$/.test(url);
// an address the browser can load: of the file itself, or of its unlocked copy in memory
export function open(url, type = 'model/gltf-binary') {
  if (!isLocked(url)) return Promise.resolve(url);
  const id = url + '|' + look(); let p = files.get(id);
  if (!p) { p = unlock(url, type); files.set(id, p); p.catch(() => files.delete(id)); }
  return p;
}
async function unlock(url, type) {
  const k = await theKey(); if (!k) return url;
  const r = await fetch(url + '.bin'); if (!r.ok) throw new Error(url + '.bin: ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  return URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, k, b.subarray(12))], { type }));
}
