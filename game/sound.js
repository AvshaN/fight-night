// The fight's sounds (sfx/, made with MiniMax H3), for the arena screen. Off until somebody turns them on there: the room
// has the real game's sound already.
export function createSound(base) {
  let ctx = null, out = null, hall = null, on = false, ready = null; const S = {};
  async function load() {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = .7; out.connect(ctx.destination);
    const list = await (await fetch(base + 'sfx/sfx.json')).json();
    await Promise.all(Object.entries(list).map(async ([k, files]) => { S[k] = (await Promise.all(files.map(f => fetch(base + 'sfx/' + f).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).catch(() => null)))).filter(Boolean); }));
    if (S.crowd && S.crowd[0]) { hall = ctx.createGain(); hall.gain.value = .22; hall.connect(out); const s = ctx.createBufferSource(); s.buffer = S.crowd[0]; s.loop = true; s.connect(hall); s.start(); }
  }
  const any = a => a[Math.floor(Math.random() * a.length)];
  function play(kind, vol = 1, rate = 1, vary = .12) {
    if (!on || !ctx || !S[kind] || !S[kind].length) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = any(S[kind]); s.playbackRate.value = rate * (1 + (Math.random() - .5) * vary); g.gain.value = vol; s.connect(g); g.connect(out); s.start(); return s;
  }
  const last = {};
  return {
    play,
    voice(f, kind, vol = 1, chance = 1, gap = 0) { const t = performance.now() / 16.7; if (vol < .05 || Math.random() > chance || t - (last[f.id] || -999) < gap) return; last[f.id] = t; play(kind + '_' + f.id, vol, 1, .04); },
    // a small room of people reacts, one reaction at a time
    roar() { if (!on || !ctx || ctx.currentTime - (last.room || -9) < 2.2) return; last.room = ctx.currentTime; play('cheer', .5, 1, .06); },
    get on() { return on; },
    async set(v) { on = !!v; if (on && !ready) ready = load().catch(() => { on = false; }); if (ready) await ready; if (ctx) { if (on) await ctx.resume().catch(() => {}); else await ctx.suspend().catch(() => {}); } return on; },
    dispose() { on = false; if (ctx) ctx.close().catch(() => {}); }
  };
}
