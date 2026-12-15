// Checks the English and Hebrew text tables in index.html: every key the app uses exists in English, and every
// English key has a Hebrew one. Run before every release that adds text: node tools/check-strings.mjs
import { readFileSync } from 'node:fs';

const s = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const a = s.indexOf('const STR={'), b = s.indexOf('\n}};', a) + 4;
if (a < 0) { console.error('STR not found in index.html'); process.exit(2); }
const STR = new Function('const le=x=>x;' + s.slice(a, b) + ' return STR;')();
const used = new Set(), game = readFileSync(new URL('../game/play.js', import.meta.url), 'utf8');
for (const m of game.matchAll(/'(gm[A-Z][A-Za-z0-9]*)'/g)) used.add(m[1]);   // the game's words come from the same tables
for (const m of s.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)) used.add(m[1]);
for (const m of s.matchAll(/data-t[apt]?="([A-Za-z0-9_]+)"/g)) used.add(m[1]);
for (const m of s.matchAll(/(?<![\w.$])t\([^()]*\?'([A-Za-z0-9_]+)':'([A-Za-z0-9_]+)'\)/g)) { used.add(m[1]); used.add(m[2]); }
const en = Object.keys(STR.en), he = Object.keys(STR.he);
const missEn = [...used].filter(k => !(k in STR.en)), missHe = en.filter(k => !(k in STR.he));
console.log('used but missing in English:', missEn.join(' ') || '-');
console.log('missing in Hebrew:', missHe.join(' ') || '-');
console.log('only in Hebrew:', he.filter(k => !(k in STR.en)).join(' ') || '-');
console.log('never used (may be built from a variable):', en.filter(k => !used.has(k)).join(' ') || '-');
process.exit(missEn.length || missHe.length ? 1 : 0);
