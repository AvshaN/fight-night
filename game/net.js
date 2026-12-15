// Two phones, one fight. The phones talk to each other directly (WebRTC); the crew's data only introduces them.
//   Meeting   an invitation everybody in the crew sees, and the one who takes it (documents in groups/<crew>/duels)
//   Link      the line between the two: one channel where everything arrives in order, one where only speed counts
//   Lockstep  both phones run the whole fight themselves (engine.js), from the same button presses. Every press takes effect
//             a few sixtieths of a second later on both, which gives it the time to reach the other phone. Nobody is
//             the host of the fight, so nobody has the advantage.
// There is no relay server: two networks that will not let the phones reach each other end in a clear message.
export const NET = 1;                              // both phones must speak the same version of this, and of the fight
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
export const FRESH = 150e3, BEAT = 40e3;          // an invitation is old after this long; the one who waits renews it this often
const CONNECT = 15e3, SILENT = 7e3;               // milliseconds to get through, and without a word before the line counts as lost
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), x => x.toString(36).padStart(2, '0')).join('').slice(0, 14);

// ================================================================ the line
export class Link {
  constructor() {
    const pc = this.pc = new RTCPeerConnection({ iceServers: ICE }); this.dead = false; this.rtt = 0; this.times = []; this.heard = performance.now(); this.onmsg = this.onfast = this.onlost = null; this.queue = []; this.patience = SILENT;
    this.ctl = pc.createDataChannel('ctl', { negotiated: true, id: 0 }); this.fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }); this.fast.binaryType = 'arraybuffer';
    this.open = new Promise((ok, bad) => { let n = 0; const up = () => { if (++n === 2) ok(this); }; this.ctl.onopen = this.fast.onopen = up; this.fail = bad; }); this.open.catch(() => { });
    this.ctl.onmessage = e => {
      this.heard = performance.now(); let m = null; try { m = JSON.parse(e.data); } catch { return; }
      if (m.k === 'ping') { this.say({ k: 'pong', t: m.t }); return; } if (m.k === 'pong') { this.times.push(performance.now() - m.t); if (this.times.length > 7) this.times.shift(); this.rtt = [...this.times].sort((a, b) => a - b)[this.times.length >> 1]; return; }
      if (this.onmsg) this.onmsg(m); else this.queue.push(m);
    };
    this.fast.onmessage = e => { this.heard = performance.now(); this.onfast?.(e.data); };
    const gone = () => this.lost(); this.ctl.onclose = gone; pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) gone(); };
    this.beat = setInterval(() => { this.say({ k: 'ping', t: performance.now() }); if (this.ctl.readyState === 'open' && performance.now() - this.heard > this.patience && !document.hidden) gone(); }, 1000);
  }
  listen(f) { this.onmsg = f; for (const m of this.queue.splice(0)) f(m); }
  say(m) { if (this.ctl.readyState === 'open') try { this.ctl.send(JSON.stringify(m)); } catch { } }
  shoot(b) { if (this.fast.readyState === 'open' && this.fast.bufferedAmount < 4000) try { this.fast.send(b); } catch { } }
  // everything the other side has to know in one piece: the addresses are gathered first (briefly)
  async gathered() {
    const pc = this.pc; if (pc.iceGatheringState !== 'complete') await new Promise(r => { const t = setTimeout(r, 2500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }; });
    return { type: pc.localDescription.type, sdp: pc.localDescription.sdp };
  }
  async offer() { await this.pc.setLocalDescription(await this.pc.createOffer()); return this.gathered(); }
  async answer(o) { await this.pc.setRemoteDescription(o); await this.pc.setLocalDescription(await this.pc.createAnswer()); return this.gathered(); }
  async accept(a) { await this.pc.setRemoteDescription(a); }
  // the first few answers tell how far apart the two are
  async measure() { for (let i = 0; i < 6; i++) { this.say({ k: 'ping', t: performance.now() }); await new Promise(r => setTimeout(r, 60)); } return this.rtt; }
  lost() { if (this.dead) return; this.close(); this.fail(new Error('lost')); this.onlost?.(); }
  close() { if (this.dead) return; this.dead = true; clearInterval(this.beat); this.ctl.onclose = null; this.pc.onconnectionstatechange = null; setTimeout(() => { try { this.pc.close(); } catch { } }, 150); }   // a last word still gets out
}

// ================================================================ finding each other
// db: { me, put(id, d), patch(id, d), del(id), take(id, d) -> false when somebody was faster, watch(id, f) -> stop }
const within = (p, ms) => Promise.race([p, new Promise((_, bad) => setTimeout(() => bad(new Error('time')), ms))]);
export class Meeting {
  constructor(db) { this.db = db; this.id = null; this.stop = null; this.timer = 0; this.link = null; this.over = false; }
  // put up an invitation and wait for whoever takes it: { link, slot: 0, other }. busy(other) is called when somebody has.
  async host(busy) {
    const { db } = this; this.id = id(); const put = () => db.put(this.id, { by: db.me, t: Date.now(), state: 'open', v: NET }); await put();
    this.timer = setInterval(() => { if (!this.link) db.patch(this.id, { t: Date.now() }); }, BEAT);
    for (; ;) {
      const d = await new Promise(ok => { this.stop = db.watch(this.id, x => { if (x && x.state === 'joined' && x.offer && x.by === db.me) { this.stop?.(); ok(x); } }); this.quit = () => ok(null); }); if (!d || this.over) return null;
      busy?.(d.taker); const link = this.link = new Link();
      try { const answer = await link.answer(d.offer); if (this.over) { link.close(); return null; } await db.patch(this.id, { answer }); await within(link.open, CONNECT); this.end(false); return { link, slot: 0, other: d.taker }; }
      catch (e) { link.close(); this.link = null; if (this.over) return null; busy?.(null); await put(); }   // it did not work out: the invitation stands
    }
  }
  // take somebody's invitation: { link, slot: 1, other }
  async join(inv) {
    const { db } = this, link = this.link = new Link(); this.id = inv.id; this.guest = true;
    try {
      const offer = await link.offer(); if (this.over) throw new Error('off'); if (!await db.take(inv.id, { state: 'joined', taker: db.me, offer, answer: null })) throw new Error('taken');
      // the first look may be an old one, from before we took it: only what comes after that counts
      let ours = false; const answer = await within(new Promise((ok, bad) => { this.stop = db.watch(inv.id, x => { if (!x) { if (ours) bad(new Error('gone')); } else if (x.state === 'joined') { if (x.taker !== db.me) bad(new Error('taken')); else { ours = true; if (x.answer) ok(x.answer); } } else if (ours) bad(new Error('gone')); }); }), CONNECT); this.stop?.(); this.stop = null;
      await link.accept(answer); await within(link.open, CONNECT); return { link, slot: 1, other: inv.by };
    } catch (e) { this.stop?.(); this.stop = null; link.close(); throw e; }
  }
  // take the invitation down; all: and the line with it
  end(all = true) { this.over = true; clearInterval(this.timer); this.stop?.(); this.stop = null; this.quit?.(); if (this.id && !this.guest) this.db.del(this.id); this.id = null; if (all) this.link?.close(); }
}

// ================================================================ the same fight on both
// A press is two bytes: what the thumb holds (4 bits) and what was pressed (7 bits). Every packet repeats all that the other has
// not confirmed, so a lost one does no harm.
const FRAME = 1000 / 60, HEAD = 25;
export class Lockstep {
  constructor(link, slot) { this.link = link; this.slot = slot; this.gen = 0; this.jit = 2; link.onfast = b => this.hear(b); this.start(0); }
  // a new match: gen tells its packets from those of the one before
  start(gen) {
    Object.assign(this, { gen, n: 0, mine: [], theirs: [], got: 0, acked: 0, skip: 0, rn: 0, rnAt: 0, radv: 0, adv: 0, stalls: 0, calm: 0, sent: 0, stuck: 0, since: performance.now(), held: 0, sums: new Map(), checked: 0 });
    this.lag = Math.max(2, Math.min(8, Math.ceil(this.link.rtt / 2 / FRAME) + 2));
  }
  get ready() { return this.theirs[this.n] !== undefined && this.mine.length > this.n; }
  // the presses of this step, for either fighter
  input(slot) { return (slot === this.slot ? this.mine : this.theirs)[this.n] || 0; }
  // before the first step and after every one: what this thumb does now counts lag steps from here
  sample(read) { let first = true; while (this.mine.length < this.n + this.lag) { if (first) { this.held = read(); this.mine.push(this.held); first = false; } else this.mine.push(this.held & 15); } }
  done(sum) { if (sum !== undefined) { this.sums.set(this.n, sum); if (this.sums.size > 12) this.sums.delete(this.sums.keys().next().value); } this.n++; }
  // once per picture: send, and keep the two clocks together
  beat(now, want) {
    const stalled = want && !this.ready; if (stalled) { if (!this.stuck) this.stuck = now; this.stalls++; } else if (this.ready) this.stuck = 0;
    if (now - this.sent >= (stalled ? 24 : 7)) { this.sent = now; this.send(now); }
    if (now - this.since > 1000) {   // how much room a press needs on its way, looked at once a second
      const need = Math.max(2, Math.min(9, Math.ceil((this.link.rtt / 2 + this.jit * 2) / FRAME) + 1));
      if (this.stalls > 2 && this.lag < 10) { this.lag++; this.calm = 0; } else if (this.stalls === 0 && ++this.calm > 5 && this.lag > need) { this.lag--; this.calm = 0; }
      this.stalls = 0; this.since = now;
      // whoever runs ahead waits a step, so that both have the same room
      const est = this.rn + (this.link.rtt / 2 + now - this.rnAt) / FRAME; this.adv = this.rnAt ? this.n - est : 0; if ((this.adv - this.radv) / 2 > .8) this.skip = 1;
    }
  }
  send(now) {
    const from = this.acked, k = Math.min(120, this.mine.length - from), b = new DataView(new ArrayBuffer(HEAD + Math.max(0, k) * 2)), last = [...this.sums.entries()].at(-1) || [0, 0];
    b.setUint8(0, this.gen); b.setUint32(1, this.n); b.setUint32(5, this.got); b.setUint32(9, from); b.setInt16(13, Math.max(-999, Math.min(999, Math.round(this.adv * 8)))); b.setUint32(15, last[0]); b.setUint32(19, last[1]); b.setUint16(23, Math.max(0, k));
    for (let i = 0; i < k; i++) b.setUint16(HEAD + i * 2, this.mine[from + i]); this.link.shoot(b.buffer);
  }
  hear(buf) {
    const b = new DataView(buf); if (b.byteLength < HEAD || b.getUint8(0) !== this.gen) return; const now = performance.now(), rn = b.getUint32(1), from = b.getUint32(9), k = b.getUint16(23);
    if (rn > this.rn || !this.rnAt) { if (this.rnAt) { const late = Math.abs((now - this.rnAt) - (rn - this.rn) * FRAME); this.jit += (Math.min(60, late) - this.jit) * .06; } this.rn = rn; this.rnAt = now; this.radv = b.getInt16(13) / 8; }
    this.acked = Math.max(this.acked, b.getUint32(5));
    for (let i = 0; i < k; i++) { const at = from + i; if (this.theirs[at] === undefined) this.theirs[at] = b.getUint16(HEAD + i * 2); } while (this.theirs[this.got] !== undefined) this.got++;
    const at = b.getUint32(15); if (at > this.checked && this.sums.has(at)) { this.checked = at; if (this.sums.get(at) !== b.getUint32(19)) this.ondiff?.(at); }
  }
}
