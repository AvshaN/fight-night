// Checks the night rules (roll call, loser confirms, two votes to end) by replaying made-up nights through the
// app's own fold() from index.html, the way a phone on a real night sees them. Run before every release that
// touches fold() or the events: node tools/check-rules.mjs  (from the repository root)
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const a = src.indexOf('\nfunction fold(n){');
const b = src.indexOf('\n}\n', src.indexOf('\nfunction fold1(', a)) + 3;
if (a < 0 || b < 3) { console.error('fold() / fold1() not found in index.html'); process.exit(2); }
const um = src.match(/UNDOABLE=\{[^}]*\}/);
if (!um) { console.error('UNDOABLE not found in index.html'); process.exit(2); }

// fold() needs a few helpers from the app; plain stand-ins are enough for the rules
const make = mode => new Function(`
  const mode = ${JSON.stringify(mode)}; const verified = () => mode === 'fb';
  const ${um[0]};
  const nm = p => p, sc = (w, l) => w + '-' + l, pick = x => Array.isArray(x) ? x[0] : x;
  const t = (k, ...a) => k === 'stMil' ? {} : k + ':' + a.join(',');
  ${src.slice(a, b)}
  return fold;`)();
const fold = make('fb'), foldLocal = make('local');

let T = 1000, k = 0, fails = 0, n = 0;
const E = o => ({ id: 'e' + (++k), t: (T += 1000), by: 'dev-' + (o.bp || 'x'), ...o });
const night = (evs, v = 4) => ({ id: 'sim', v, events: evs });
const view = s => ({
  p1: s.p1, p2: s.p2, queue: s.queue.join(','), here: Object.keys(s.here).sort().join(','),
  pend: s.pend ? s.pend.w + '>' + s.pend.l : null, matches: s.matches.map(m => m.w + '>' + m.l + ':' + m.how).join(' '),
  end: s.end ? Object.keys(s.end.by).sort().join(',') : null, endOk: s.endOk, bench: s.bench.join(','),
  pf: s.matches.map(m => m.pf).join(',')
});
function expect(name, s, want) {
  n++;
  const got = view(s), bad = Object.keys(want).filter(key => got[key] !== want[key]);
  if (bad.length) { fails++; console.log('FAIL ' + name); bad.forEach(key => console.log(`     ${key}: expected ${JSON.stringify(want[key])}, got ${JSON.stringify(got[key])}`)); }
  else console.log('ok   ' + name);
}

// A real night (v4): Tal starts it with Idan, Kiko, Avsha and Tal
const ev = [E({ k: 'start', order: ['idan', 'kiko', 'avsha', 'tal'], bp: 'tal' })];
expect('only the one who started is in', fold(night(ev)), { here: 'tal', p1: 'idan', p2: 'kiko' });
ev.push(E({ k: 'in', p: 'idan', bp: 'kiko' }));
expect('nobody can check someone else in', fold(night(ev)), { here: 'tal' });
ev.push(E({ k: 'in', p: 'idan', bp: 'idan' }));
ev.push(E({ k: 'win', side: 1, m: 1, w: 'idan', l: 'kiko', p1: 'idan', p2: 'kiko', bp: 'tal' }));
expect('no result while a fighter is not checked in', fold(night(ev)), { matches: '', pend: null });
ev.push(E({ k: 'in', p: 'kiko', bp: 'kiko' }));
const w1 = E({ k: 'win', side: 1, m: 1, w: 'idan', l: 'kiko', p1: 'idan', p2: 'kiko', bp: 'tal' }); ev.push(w1);
const waiting = ev.slice();
expect('a result reported by a bystander waits for the loser', fold(night(ev)), { pend: 'idan>kiko', matches: '', p1: 'idan', p2: 'kiko' });
ev.push(E({ k: 'confirm', of: w1.id, p: 'kiko', bp: 'idan' }));
expect('the winner cannot confirm', fold(night(ev)), { pend: 'idan>kiko' });
ev.push(E({ k: 'bench', p: 'kiko', bp: 'tal' }));
expect('a fighter whose result is waiting cannot be sat out', fold(night(ev)), { bench: '', pend: 'idan>kiko' });
ev.push(E({ k: 'confirm', of: w1.id, p: 'kiko', bp: 'kiko' }));
expect('the loser confirms: the line moves', fold(night(ev)), { pend: null, matches: 'idan>kiko:conf', p1: 'idan', p2: 'avsha' });
ev.push(E({ k: 'win', side: 2, m: 2, w: 'avsha', l: 'idan', p1: 'idan', p2: 'avsha', bp: 'idan' }));
expect('no result for Avsha before Avsha checks in', fold(night(ev)), { matches: 'idan>kiko:conf' });
ev.push(E({ k: 'in', p: 'avsha', bp: 'avsha' }));
ev.push(E({ k: 'win', side: 2, m: 2, w: 'avsha', l: 'idan', p1: 'idan', p2: 'avsha', bp: 'idan' }));
expect('"I lost" from the loser\'s own phone counts at once', fold(night(ev)), { matches: 'idan>kiko:conf avsha>idan:self', pend: null });
ev.push(E({ k: 'end', p: 'tal', bp: 'tal' }), E({ k: 'end', p: 'kiko', bp: 'tal' }));
expect('one vote is not enough, and a phone votes only for its own fighter', fold(night(ev)), { end: 'tal', endOk: false });
ev.push(E({ k: 'end', p: 'tal', bp: 'tal' }));
expect('the same fighter asking twice is still one vote', fold(night(ev)), { endOk: false });
ev.push(E({ k: 'end', p: 'kiko', bp: 'kiko' }));
expect('two fighters ask: the night can end', fold(night(ev)), { end: 'kiko,tal', endOk: true });
ev.push(E({ k: 'stay', bp: 'idan' }));
expect('"Keep playing" cancels the request', fold(night(ev)), { end: null });

// A perfect can be marked on an earlier match, and after the night ended; it changes nothing else
const before = view(fold(night(ev)));
expect('a perfect on an earlier match counts on that match and changes nothing else',
  fold(night(ev.concat([E({ k: 'perf', of: w1.id, n: 1, bp: 'idan' })]))), { ...before, pf: '1,0' });
const closed = ev.concat([E({ k: 'end', p: 'tal', bp: 'tal' }), E({ k: 'end', p: 'kiko', bp: 'kiko' })]);
const shut = view(fold(night(closed)));
const late = closed.concat([E({ k: 'perf', of: w1.id, n: 2, bp: 'avsha' })]);
expect('a perfect added after the night ended counts and the night stays ended', fold(night(late)), { ...shut, pf: '2,0' });
expect('taking a perfect back sets it to nought', fold(night(late.concat([E({ k: 'perf', of: w1.id, n: 0, bp: 'idan' })]))), { ...shut, pf: '0,0' });

const wit = waiting.concat([E({ k: 'confirm', of: w1.id, p: 'kiko', bp: 'avsha' })]);
expect('a checked-in witness who is not the winner can confirm', fold(night(wit)), { matches: 'idan>kiko:wit', pend: null });
const back = waiting.concat([E({ k: 'undo', of: w1.id, bp: 'tal' })]);
expect('the reporter can take a waiting result back', fold(night(back)), { matches: '', pend: null, p1: 'idan', p2: 'kiko' });

// Two phones at the same moment: a report made with the old corners must not block the real result of that match
const race = [E({ k: 'start', order: ['idan', 'kiko', 'tal'], bp: 'tal' }), E({ k: 'in', p: 'idan', bp: 'idan' }), E({ k: 'in', p: 'kiko', bp: 'kiko' }),
  E({ k: 'win', side: 1, m: 1, w: 'idan', l: 'tal', p1: 'idan', p2: 'tal', bp: 'idan' }),
  E({ k: 'win', side: 1, m: 1, w: 'idan', l: 'kiko', p1: 'idan', p2: 'kiko', bp: 'kiko' })];
expect('a stale report does not block the match number', fold(night(race)), { matches: 'idan>kiko:self' });

// Older nights keep the old rules: one phone taps for everyone, results count at once
const old = [E({ k: 'start', order: ['idan', 'kiko', 'tal'], bp: 'tal' }), E({ k: 'win', side: 1, m: 1, w: 'idan', l: 'kiko', p1: 'idan', p2: 'kiko', bp: 'tal' })];
expect('a night started before 4.2 keeps the old rules', fold(night(old, 3)), { matches: 'idan>kiko:', here: 'idan,kiko,tal' });
// One shared phone without Firebase: everyone is in from the start
expect('without Firebase everyone is checked in', foldLocal(night([E({ k: 'start', order: ['idan', 'kiko', 'tal'], bp: 'tal' })])), { here: 'idan,kiko,tal' });

console.log(fails ? `\n${fails} of ${n} checks failed` : `\nall ${n} checks passed`);
process.exit(fails ? 1 : 0);
