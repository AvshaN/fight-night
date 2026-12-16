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
  pend: s.pend ? s.pend.w + '>' + s.pend.l : null, need: s.pend ? s.pend.need : null, brk: s.brk ? s.brk.w : null, cur: Object.keys(s.rec).filter(p => s.rec[p].cur).map(p => p + ':' + s.rec[p].cur).join(' '), matches: s.matches.map(m => m.w + '>' + m.l + ':' + m.how).join(' '),
  end: s.end ? Object.keys(s.end.by).sort().join(',') : null, endOk: s.endOk, bench: s.bench.join(','),
  pf: s.matches.map(m => m.pf).join(','), lf: s.matches.map(m => m.lf).join(','), end0: s.re ? s.re.t : null,
  sw: Object.keys(s.rec).filter(p => s.rec[p].sw).map(p => p + ':' + s.rec[p].sw).join(' '), tag: Object.keys(s.rec).filter(p => s.rec[p].sb || s.rec[p].cb || s.rec[p].oh).map(p => p + ':' + [s.rec[p].sb, s.rec[p].cb, s.rec[p].oh].join('/')).join(' '),
  perfs: Object.keys(s.rec).filter(p => s.rec[p].pd || s.rec[p].pt).sort().map(p => p + ':' + s.rec[p].pd + '/' + s.rec[p].pt).join(' '), asks: Object.values(s.asks || {}).map(a => a.status).join(',')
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
  fold(night(ev.concat([E({ k: 'perf', of: w1.id, n: 1, bp: 'idan' })]))), { ...before, pf: '1,0', perfs: 'idan:1/0 kiko:0/1' });
const closed = ev.concat([E({ k: 'end', p: 'tal', bp: 'tal' }), E({ k: 'end', p: 'kiko', bp: 'kiko' })]);
const shut = view(fold(night(closed)));
const late = closed.concat([E({ k: 'perf', of: w1.id, n: 2, bp: 'avsha' })]);
expect('a perfect added after the night ended counts and the night stays ended', fold(night(late)), { ...shut, pf: '2,0', perfs: 'idan:2/0 kiko:0/2' });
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
// 4.7: a perfect is a request that two other fighters approve (all of them when fewer are in)
const in4 = ['idan', 'kiko', 'avsha', 'tal'].map(p => E({ k: 'in', p, bp: p }));
const pw = E({ k: 'win', side: 1, m: 1, w: 'idan', l: 'kiko', p1: 'idan', p2: 'kiko', bp: 'kiko' });
const p5 = [E({ k: 'start', order: ['idan', 'kiko', 'avsha', 'tal'], bp: 'tal' }), ...in4, pw];
const n5 = evs => night(evs, 5);
expect('a plain perfect does not count on a 4.7 night', fold(n5(p5.concat([E({ k: 'perf', of: pw.id, n: 1, bp: 'idan' })]))), { pf: '0' });
const ask = E({ k: 'perfask', of: pw.id, n: 1, p: 'idan', bp: 'idan', voters: ['kiko', 'avsha', 'tal', 'idan'] });
const asked = p5.concat([ask, E({ k: 'pvote', of: ask.id, p: 'avsha', yes: true, bp: 'avsha' })]);
expect('one approval is not enough, and the asker is not a voter', fold(n5(asked)), { pf: '0', asks: 'open' });
expect('nobody can approve for someone else', fold(n5(asked.concat([E({ k: 'pvote', of: ask.id, p: 'tal', yes: true, bp: 'avsha' })]))), { pf: '0', asks: 'open' });
expect('two approvals: the perfect counts', fold(n5(asked.concat([E({ k: 'pvote', of: ask.id, p: 'tal', yes: true, bp: 'tal' })]))), { pf: '1', asks: 'ok' });
const no2 = asked.concat([E({ k: 'pvote', of: ask.id, p: 'kiko', yes: false, bp: 'kiko' }), E({ k: 'pvote', of: ask.id, p: 'tal', yes: false, bp: 'tal' })]);
expect('two rejections out of three: the request fails', fold(n5(no2.concat([E({ k: 'pvote', of: ask.id, p: 'avsha', yes: true, bp: 'avsha' })]))), { pf: '0', asks: 'no' });
expect('a second request while one is open is ignored', fold(n5(asked.concat([E({ k: 'perfask', of: pw.id, n: 2, p: 'tal', bp: 'tal', voters: ['kiko', 'avsha', 'idan'] })]))), { asks: 'open' });
const back5 = asked.concat([E({ k: 'pcancel', of: ask.id, bp: 'kiko' }), E({ k: 'pcancel', of: ask.id, bp: 'idan' })]);
expect('only the asker can take a request back', fold(n5(back5)), { pf: '0', asks: 'back' });
const two = [E({ k: 'start', order: ['idan', 'kiko'], bp: 'idan' }), E({ k: 'in', p: 'kiko', bp: 'kiko' }), pw];
const ask2 = E({ k: 'perfask', of: pw.id, n: 1, p: 'idan', bp: 'idan', voters: ['kiko'] });
expect('with two fighters in, the other one approves alone', fold(n5(two.concat([ask2, E({ k: 'pvote', of: ask2.id, p: 'kiko', yes: true, bp: 'kiko' })]))), { pf: '1', asks: 'ok' });
const old4 = p5.concat([E({ k: 'end', p: 'tal', bp: 'tal' }), E({ k: 'end', p: 'kiko', bp: 'kiko' })]);
expect('a plain perfect written after 4.7 came out counts on no night', fold(night(old4.concat([E({ k: 'perf', of: pw.id, n: 1, bp: 'idan', t: Date.now() })]))), { pf: '0' });
const ask4 = E({ k: 'perfask', of: pw.id, n: 1, p: 'avsha', bp: 'avsha', voters: ['idan', 'kiko', 'tal'] });
expect('an older night that ended takes approved requests', fold(night(old4.concat([ask4, E({ k: 'pvote', of: ask4.id, p: 'idan', yes: true, bp: 'idan' }), E({ k: 'pvote', of: ask4.id, p: 'tal', yes: true, bp: 'tal' })]))), { pf: '1', endOk: true });

// 5.3: the one who lost the match can have won a round of it perfect
const L3 = E({ k: 'lperfask', of: pw.id, n: 3, p: 'avsha', bp: 'avsha', voters: ['idan', 'kiko', 'tal'] });
const okBy = (a, ...who) => who.map(p => E({ k: 'pvote', of: a.id, p, yes: true, bp: p }));
expect('the loser of the match gets a perfect once two approve, two rounds at most', fold(n5(p5.concat([L3, ...okBy(L3, 'idan', 'tal')]))), { pf: '0', lf: '2', perfs: 'idan:0/2 kiko:2/0' });
expect('a perfect of the loser waits for its approvals too', fold(n5(p5.concat([L3, ...okBy(L3, 'idan')]))), { lf: '0', perfs: '', asks: 'open' });
const ask5 = E({ k: 'perfask', of: pw.id, n: 1, p: 'idan', bp: 'idan', voters: ['kiko', 'avsha', 'tal'] });
expect('both fighters of a match can have one, asked for at the same time', fold(n5(p5.concat([ask5, L3, ...okBy(ask5, 'kiko', 'tal'), ...okBy(L3, 'idan', 'kiko')]))), { pf: '1', lf: '2', asks: 'ok,ok', perfs: 'idan:1/2 kiko:2/1' });
const over5 = p5.concat([E({ k: 'end', p: 'tal', bp: 'tal' }), E({ k: 'end', p: 'kiko', bp: 'kiko' })]), endAt = over5[over5.length - 1].t;
expect('and on a night that is over', fold(n5(over5.concat([L3, ...okBy(L3, 'idan', 'tal')]))), { lf: '2', endOk: true });

// 5.3: a night opened again by mistake is closed by the one who opened it, alone, as long as nothing was played
const again = over5.concat([E({ k: 'reopen', bp: 'avsha' })]);
expect('a night that is opened again is open', fold(n5(again)), { end: null, endOk: false });
expect('the one who opened it closes it alone, at the time it really ended', fold(n5(again.concat([E({ k: 'end', p: 'avsha', bp: 'avsha' })]))), { end: 'avsha', endOk: true, end0: endAt });
expect('somebody else still needs a second fighter', fold(n5(again.concat([E({ k: 'end', p: 'tal', bp: 'tal' })]))), { end: 'tal', endOk: false });
const more = again.concat([E({ k: 'win', side: 1, m: 2, w: 'idan', l: 'avsha', p1: 'idan', p2: 'avsha', bp: 'avsha' })]);
expect('after another match it takes two again', fold(n5(more.concat([E({ k: 'end', p: 'avsha', bp: 'avsha' })]))), { end: 'avsha', endOk: false, end0: null });
const wait5 = again.concat([E({ k: 'win', side: 1, m: 2, w: 'idan', l: 'avsha', p1: 'idan', p2: 'avsha', bp: 'idan' })]);
expect('also while that match waits for its loser', fold(n5(wait5.concat([E({ k: 'end', p: 'avsha', bp: 'avsha' })]))), { endOk: false });

// 5.6: a fight goes through stages, and nothing moves on before the one it is in is over
const n6 = (evs, f = fold) => f(night(evs, 6)), all = ['idan', 'kiko', 'avsha', 'tal'];
const s6 = () => [E({ k: 'start', order: all, bp: 'idan' }), ...all.slice(1).map(p => E({ k: 'in', p, bp: p }))];
const win6 = (m, w, l, p1, p2, bp, x = {}) => E({ k: 'win', side: w === p1 ? 1 : 2, m, w, l, p1, p2, bp, ...x });
const ok6 = (w, p, x = {}) => E({ k: 'confirm', of: w.id, p, bp: p, ...x }), go6 = (m, bp) => E({ k: 'go', m, bp });
const a6 = s6(), r1 = win6(1, 'idan', 'kiko', 'idan', 'kiko', 'idan', { pf: 1 }); a6.push(r1);
expect('the winner reports a perfect with the win: both wait for the loser, and nothing moves', n6(a6), { pend: 'idan>kiko', need: 'kiko', matches: '', p1: 'idan', p2: 'kiko', perfs: '' });
expect('a perfect cannot be asked for on another match meanwhile: there is none yet', n6(a6.concat([E({ k: 'perfask', of: 'nothing', n: 1, p: 'idan', bp: 'idan', voters: ['kiko', 'avsha', 'tal'] })])), { asks: '', pend: 'idan>kiko' });
const a7 = a6.concat([ok6(r1, 'kiko')]);
expect('the loser agrees: the win and its perfect count, and the break is on', n6(a7), { matches: 'idan>kiko:conf', pf: '1', perfs: 'idan:1/0 kiko:0/1', brk: 'idan', p1: 'idan', p2: 'avsha' });
expect('the loser agrees to the loss only', n6(a6.concat([ok6(r1, 'kiko', { np: 1 })])), { matches: 'idan>kiko:conf', pf: '0', brk: 'idan' });
expect('a report during the break counts for nothing', n6(a7.concat([win6(2, 'idan', 'avsha', 'idan', 'avsha', 'idan')])), { matches: 'idan>kiko:conf', pend: null, brk: 'idan' });
const a8 = a7.concat([win6(2, 'idan', 'avsha', 'idan', 'avsha', 'idan'), go6(2, 'idan')]);
expect('the winner stays: the next fight is on, and the early report does not block it', n6(a8.concat([win6(2, 'avsha', 'idan', 'idan', 'avsha', 'avsha')].flatMap(w => [w, ok6(w, 'idan')]))), { matches: 'idan>kiko:conf avsha>idan:conf', brk: 'avsha', cur: 'avsha:1' });
expect('a second tap on the same thing changes nothing', n6(a8.concat([go6(2, 'avsha')])), { brk: null, p1: 'idan', p2: 'avsha', matches: 'idan>kiko:conf' });
expect('both fighters report the same: agreed', n6(s6().concat([win6(1, 'idan', 'kiko', 'idan', 'kiko', 'idan', { pf: 1 }), win6(1, 'idan', 'kiko', 'idan', 'kiko', 'kiko', { pf: 1 })])), { matches: 'idan>kiko:conf', pf: '1', brk: 'idan' });
expect('both report, but not the same perfects: the loser still has to answer', n6(s6().concat([win6(1, 'idan', 'kiko', 'idan', 'kiko', 'idan', { pf: 1 }), win6(1, 'idan', 'kiko', 'idan', 'kiko', 'kiko')])), { matches: '', pend: 'idan>kiko', need: 'kiko' });
const l6 = win6(1, 'idan', 'kiko', 'idan', 'kiko', 'kiko', { pf: 2 });
expect('"I lost" waits for the winner, also from the loser\'s own phone', n6(s6().concat([l6])), { matches: '', pend: 'idan>kiko', need: 'idan', p1: 'idan', p2: 'kiko' });
expect('the winner agrees: it counts, with the perfects the loser owned up to', n6(s6().concat([l6, ok6(l6, 'idan')])), { matches: 'idan>kiko:conf', pf: '2', brk: 'idan' });
expect('the loser first, then the winner with the same report: agreed', n6(s6().concat([win6(1, 'idan', 'kiko', 'idan', 'kiko', 'kiko'), win6(1, 'idan', 'kiko', 'idan', 'kiko', 'idan')])), { matches: 'idan>kiko:conf', pf: '0', brk: 'idan' });
expect('somebody who was not in the fight can answer for the winner', n6(s6().concat([l6, E({ k: 'confirm', of: l6.id, p: 'idan', bp: 'tal' })])), { matches: 'idan>kiko:wit' });
const lw = win6(1, 'idan', 'kiko', 'idan', 'kiko', 'kiko', { lf: 1 });
expect('"I lost, but one round was my perfect" waits for the winner', n6(s6().concat([lw])), { matches: '', pend: 'idan>kiko', need: 'idan' });
expect('and the loser cannot confirm it alone', n6(s6().concat([lw, ok6(lw, 'kiko')])), { matches: '', need: 'idan' });
expect('the winner agrees', n6(s6().concat([lw, ok6(lw, 'idan')])), { matches: 'idan>kiko:conf', lf: '1', perfs: 'idan:0/1 kiko:1/0' });
expect('the winner agrees without that perfect', n6(s6().concat([lw, ok6(lw, 'idan', { np: 1 })])), { matches: 'idan>kiko:conf', lf: '0', perfs: '' });
expect('at most two perfect rounds for the winner and one for the loser', n6(s6().concat([win6(1, 'idan', 'kiko', 'idan', 'kiko', 'avsha', { pf: 3, lf: 3 })].flatMap(w => [w, ok6(w, 'kiko')]))), { pf: '2', lf: '1' });
const w26 = win6(2, 'idan', 'avsha', 'idan', 'avsha', 'avsha'), b6 = [...a8, w26, ok6(w26, 'idan')];
expect('two in a row', n6(b6), { brk: 'idan', cur: 'idan:2', p1: 'idan', p2: 'tal', queue: 'kiko,avsha' });
const out6 = E({ k: 'bench', p: 'idan', bp: 'idan' });
expect('the winner sits out: the streak ends and the next two fight', n6(b6.concat([out6])), { brk: null, cur: '', p1: 'kiko', p2: 'tal', queue: 'avsha', bench: 'idan' });
expect('taking that back brings the streak and the break back', n6(b6.concat([out6, E({ k: 'undo', of: out6.id, bp: 'idan' })])), { brk: 'idan', cur: 'idan:2', bench: '' });
expect('back in line: at the end, from nought', n6(b6.concat([out6, E({ k: 'back', p: 'idan', bp: 'idan' })])), { queue: 'avsha,idan', cur: '', bench: '' });
const q6 = E({ k: 'perfask', of: r1.id, n: 2, p: 'idan', bp: 'idan', voters: ['kiko', 'avsha', 'tal'] }), yes6 = (a, p, yes = true) => E({ k: 'pvote', of: a.id, p, yes, bp: p });
expect('a perfect that is asked for in the break holds the next fight', n6(a7.concat([q6, go6(2, 'idan')])), { brk: 'idan', asks: 'open', pf: '1' });
expect('the one it was scored against says yes: it counts at once', n6(a7.concat([q6, yes6(q6, 'kiko'), go6(2, 'idan')])), { brk: null, asks: 'ok', pf: '2' });
expect('without them it takes two', n6(a7.concat([q6, yes6(q6, 'avsha')])), { asks: 'open', pf: '1' });
expect('and two are enough', n6(a7.concat([q6, yes6(q6, 'kiko', false), yes6(q6, 'avsha'), yes6(q6, 'tal')])), { asks: 'ok', pf: '2' });
expect('"they had a perfect against me" needs nobody else', n6(a7.concat([E({ k: 'perfask', of: r1.id, n: 2, p: 'kiko', bp: 'kiko', voters: ['idan', 'avsha', 'tal'] })])), { asks: 'ok', pf: '2' });
expect('giving a perfect back needs nobody else either', n6(a7.concat([E({ k: 'perfask', of: r1.id, n: 0, p: 'idan', bp: 'idan', voters: ['kiko', 'avsha', 'tal'] })])), { asks: 'ok', pf: '0' });
const c6 = E({ k: 'contest', of: r1.id, claim: 'flip', p: 'kiko', bp: 'kiko', voters: ['idan', 'avsha', 'tal'] }), v6 = p => E({ k: 'vote', of: c6.id, p, yes: true, bp: p });
expect('the jury turns a result around: its perfects go with it, and the other one is in the ring', n6(a6.concat([c6, v6('avsha'), v6('tal')])), { matches: 'kiko>idan:jury', pf: '0', brk: 'kiko', p1: 'avsha', p2: 'kiko' });
expect('the next fight does not start while the jury is out', n6(a7.concat([c6, go6(2, 'idan')])), { brk: 'idan' });
expect('a 5.5 night has no break', fold(n5([...s6(), win6(1, 'idan', 'kiko', 'idan', 'kiko', 'kiko')])), { brk: null, p1: 'idan', p2: 'avsha', matches: 'idan>kiko:self' });

// 5.7: no break. An agreed result puts the next fight on at once, and the winner can sit out until that one is reported
const n7 = (evs, f = fold) => f(night(evs, 7)), r7 = win6(1, 'idan', 'kiko', 'idan', 'kiko', 'idan', { pf: 1 }), a1 = [...s6(), r7], a2 = a1.concat([ok6(r7, 'kiko')]), out7 = E({ k: 'bench', p: 'idan', bp: 'idan' });
expect('5.7: a win and its perfect still wait for the loser, and nothing moves', n7(a1), { pend: 'idan>kiko', need: 'kiko', matches: '', p1: 'idan', p2: 'kiko' });
expect('agreed: the next fight is on at once', n7(a2), { matches: 'idan>kiko:conf', pf: '1', brk: null, pend: null, p1: 'idan', p2: 'avsha', cur: 'idan:1' });
expect('"I lost" still waits for the winner', n7(s6().concat([win6(1, 'idan', 'kiko', 'idan', 'kiko', 'kiko')])), { matches: '', need: 'idan', p1: 'idan', p2: 'kiko' });
expect('the winner sits out: the next in line takes that corner, against the same opponent', n7(a2.concat([out7])), { p1: 'tal', p2: 'avsha', queue: 'kiko', bench: 'idan', cur: '' });
expect('the same from the other corner', n7([...a2, win6(2, 'avsha', 'idan', 'idan', 'avsha', 'avsha')].flatMap(w => w.m === 2 ? [w, ok6(w, 'idan'), E({ k: 'bench', p: 'avsha', bp: 'avsha' })] : [w])), { p1: 'tal', p2: 'kiko', queue: 'idan', bench: 'avsha' });
expect('taking that back puts everything where it was, the streak too', n7(a2.concat([out7, E({ k: 'undo', of: out7.id, bp: 'idan' })])), { p1: 'idan', p2: 'avsha', queue: 'tal,kiko', bench: '', cur: 'idan:1' });
const n2 = win6(2, 'avsha', 'idan', 'idan', 'avsha', 'avsha');
expect('once the next fight is reported it is too late to sit out', n7(a2.concat([n2, out7])), { pend: 'avsha>idan', bench: '', p1: 'idan', p2: 'avsha' });
expect('a report of the fight that is off counts for nothing, and does not block the one that is on', n7(a2.concat([out7, n2, win6(2, 'avsha', 'tal', 'tal', 'avsha', 'avsha')].flatMap(w => w.l === 'tal' ? [w, ok6(w, 'tal')] : [w]))), { matches: 'idan>kiko:conf avsha>tal:conf' });
expect('with two fighters left a winner who sits out waits for nobody: the corner is empty', n7([E({ k: 'start', order: ['idan', 'kiko'], bp: 'idan' }), E({ k: 'in', p: 'kiko', bp: 'kiko' }), r7, ok6(r7, 'kiko'), out7]), { p1: null, p2: 'kiko' });
const c7 = E({ k: 'contest', of: r7.id, claim: 'flip', p: 'kiko', bp: 'kiko', voters: ['idan', 'avsha', 'tal'] });
expect('contested with the next fight on: turned around, the other one is in the ring', n7(a2.concat([c7, ...['avsha', 'tal'].map(p => E({ k: 'vote', of: c7.id, p, yes: true, bp: p }))])), { matches: 'kiko>idan:conf', p1: 'avsha', p2: 'kiko', queue: 'tal,idan' });

// 5.7: sweeps, and what the tags count. run7: who wins each fight, winner stays and the other one goes to the end of the line
const run7 = (wins, order = all, v = 7, mix = {}) => {
  const ev = [E({ k: 'start', order, bp: order[0] }), ...order.slice(1).map(p => E({ k: 'in', p, bp: p }))];
  wins.forEach((w, i) => { const s = fold(night(ev, v)), l = s.p1 === w ? s.p2 : s.p1, r = win6(s.matchNo, w, l, s.p1, s.p2, w); ev.push(r, ok6(r, l)); if (mix[i + 1]) ev.push(...mix[i + 1]); });
  return fold(night(ev, v));
};
const x = (p, k) => Array(k).fill(p);
expect('11 wins in a row against three others are 3 sweeps', run7(x('idan', 11)), { sw: 'idan:3', cur: 'idan:11' });
expect('three in a row are one, two are none', run7(x('idan', 3)), { sw: 'idan:1' }); expect('two are none', run7(x('idan', 2)), { sw: '' });
expect('a loss starts it over', run7(['idan', 'idan', 'tal', 'tal', 'tal']), { sw: 'tal:1' });
expect('also on an older night', run7(x('idan', 6), all, 4), { sw: 'idan:2' });
expect('with one opponent there is nothing to sweep', run7(x('idan', 5), ['idan', 'kiko']), { sw: '' });
expect('with two others it takes two', run7(x('idan', 4), ['idan', 'kiko', 'tal']), { sw: 'idan:2' });
expect('somebody who sits out still has to be beaten', run7(x('idan', 4), all, 7, { 1: [E({ k: 'bench', p: 'tal', bp: 'tal' })] }), { sw: '' });
expect('and completes it when they are back', run7(x('idan', 5), all, 7, { 1: [E({ k: 'bench', p: 'tal', bp: 'tal' })], 2: [E({ k: 'back', p: 'tal', bp: 'tal' })] }), { sw: 'idan:1' });
expect('somebody who left does not', run7(x('idan', 3), all, 7, { 1: [E({ k: 'leave', p: 'tal', bp: 'tal' })] }), { sw: 'idan:1' });
expect('sitting out ends the run', run7(['idan', 'idan', 'avsha'], all, 7, { 2: [E({ k: 'bench', p: 'idan', bp: 'idan' }), E({ k: 'back', p: 'idan', bp: 'idan' })] }), { sw: '', bench: '' });
expect('a run of three ended, and lost right after a single win', run7(['idan', 'idan', 'idan', 'kiko', 'avsha']), { sw: 'idan:1', tag: 'kiko:1/0/1' });
expect('a win after three losses in a row', run7([...x('idan', 9), 'kiko']), { sw: 'idan:3', tag: 'kiko:1/1/0' });

// 5.6.1: the owner's correction, on a night of any version
const fx = (of, pf, lf = 0, p = 'avsha', x = {}) => E({ k: 'perffix', of: of.id, pf, lf, p, bp: p, ...x });
const had = p5.concat([ask, ...okBy(ask, 'avsha', 'tal')]), st5 = view(fold(n5(had)));
expect('a correction takes a perfect off an older night and changes nothing else', fold(n5(had.concat([fx(pw, 0)]))), { ...st5, pf: '0', perfs: '' });
expect('and puts one on', fold(n5(p5.concat([fx(pw, 1)]))), { pf: '1', perfs: 'idan:1/0 kiko:0/1' });
expect('also after the night ended, and on a 4.2 night', fold(night(over5.concat([fx(pw, 1)]))), { pf: '1', endOk: true });
expect('on a 5.6 night too', n6(a7.concat([fx(r1, 0)])), { pf: '0', brk: 'idan' });
expect('what the crew approves after a correction counts', n6(a7.concat([fx(r1, 0), E({ k: 'perfask', of: r1.id, n: 1, p: 'kiko', bp: 'kiko', voters: ['idan', 'avsha', 'tal'] })])), { pf: '1' });
expect('a correction in somebody else\'s name counts for nothing', fold(n5(had.concat([fx(pw, 0, 0, 'avsha', { bp: 'kiko' })]))), { pf: '1' });

// One shared phone without Firebase: everyone is in from the start
expect('without Firebase everyone is checked in', foldLocal(night([E({ k: 'start', order: ['idan', 'kiko', 'tal'], bp: 'tal' })])), { here: 'idan,kiko,tal' });

console.log(fails ? `\n${fails} of ${n} checks failed` : `\nall ${n} checks passed`);
process.exit(fails ? 1 : 0);
