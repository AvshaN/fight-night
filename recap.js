// Draws the night recap as a picture (1080 x 1350) that can be shared to the group chat.
// Loaded on demand from index.html; everything it shows is passed in, nothing is read from the page.
const W = 1080, HT = 1350, RED = '#d42a1f', BLUE = '#1d58cf', SUN = '#ffd24a', INK = '#111214', MUTE = '#a2a5ac';
const DISP = 'Anton,Karantina,Impact,sans-serif', TEXT = 'Barlow,Heebo,system-ui,sans-serif';

const img = src => new Promise(r => {
  if (!src) return r(null);
  const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src;
});
function fonts() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const all = Promise.all([
    document.fonts.load('400 80px Anton', 'A'), document.fonts.load('700 80px Karantina', 'א'),
    document.fonts.load('600 40px Barlow', 'A'), document.fonts.load('700 40px Barlow', 'A'),
    document.fonts.load('600 40px Heebo', 'א'), document.fonts.load('700 40px Heebo', 'א')
  ]).catch(() => {});
  return Promise.race([all, new Promise(r => setTimeout(r, 2500))]);
}
// Shrinks the font until the text fits, then cuts it with an ellipsis as a last resort.
function fit(x, text, weight, size, family, maxW, min) {
  let s = size; text = String(text);
  for (;;) { x.font = `${weight} ${s}px ${family}`; if (x.measureText(text).width <= maxW || s <= min) break; s -= 2; }
  if (x.measureText(text).width > maxW) { while (text.length > 1 && x.measureText(text + '…').width > maxW) text = text.slice(0, -1); text += '…'; }
  return text;
}
function face(x, im, p, cx, cy, r, ring, ringW) {
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.closePath(); x.fillStyle = p.color || '#666'; x.fill(); x.clip();
  if (im) { const s = Math.max(2 * r / im.width, 2 * r / im.height); x.drawImage(im, cx - im.width * s / 2, cy - im.height * s / 2, im.width * s, im.height * s); }
  else { x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'ltr'; x.font = `400 ${Math.round(r * 1.15)}px ${DISP}`; x.fillText(String(p.name || '?').trim().slice(0, 1).toUpperCase(), cx, cy + r * .07); }
  x.restore();
  x.lineWidth = ringW; x.strokeStyle = ring; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
}

export async function drawRecap(d) {
  const people = [d.champ, ...d.rows];
  const [pics] = await Promise.all([Promise.all(people.map(p => img(p.photo))), fonts()]);
  const c = document.createElement('canvas'); c.width = W; c.height = HT;
  const x = c.getContext('2d'), rtl = !!d.rtl, dir = rtl ? 'rtl' : 'ltr', X = v => rtl ? W - v : v;
  const start = (v, y, s) => { x.direction = dir; x.textAlign = 'start'; x.textBaseline = 'alphabetic'; x.fillText(s, X(v), y); };
  const end = (v, y, s) => { x.direction = dir; x.textAlign = 'end'; x.textBaseline = 'alphabetic'; x.fillText(s, X(W - v), y); };
  const mid = (cx, y, s) => { x.direction = dir; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(s, cx, y); };

  x.fillStyle = INK; x.fillRect(0, 0, W, HT);
  // the two corners: blue (1P) on the left, red (2P) on the right
  x.fillStyle = BLUE; x.beginPath(); x.moveTo(0, 0); x.lineTo(610, 0); x.lineTo(490, 400); x.lineTo(0, 400); x.fill();
  x.fillStyle = RED; x.beginPath(); x.moveTo(610, 0); x.lineTo(W, 0); x.lineTo(W, 400); x.lineTo(490, 400); x.fill();
  const shade = x.createLinearGradient(0, 250, 0, 400); shade.addColorStop(0, 'rgba(17,18,20,0)'); shade.addColorStop(1, 'rgba(17,18,20,.55)');
  x.fillStyle = shade; x.fillRect(0, 250, W, 150);

  x.fillStyle = '#fff';
  start(56, 92, fit(x, d.title, 400, rtl ? 68 : 58, DISP, 520, 34));
  end(56, 88, fit(x, d.date, 600, 34, TEXT, 380, 22));

  // champion
  face(x, pics[0], d.champ, 540, 222, 142, '#fff', 12);
  const big = rtl ? 1.25 : 1;                       // the Hebrew display face runs small
  const lbl = fit(x, d.topLbl, 400, 40 * big, DISP, 620, 26), lw = x.measureText(lbl).width + 56;
  x.save(); x.translate(540, 376); x.rotate(-.045);
  x.fillStyle = SUN; x.fillRect(-lw / 2, -34, lw, 68); x.lineWidth = 5; x.strokeStyle = '#221a00'; x.strokeRect(-lw / 2, -34, lw, 68);
  x.fillStyle = '#221a00'; x.direction = dir; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lbl, 0, 4);
  x.restore();
  x.fillStyle = '#fff'; mid(540, 532, fit(x, d.champ.name, 400, 124, DISP, 960, 60));
  x.fillStyle = SUN; mid(540, 592, fit(x, `${d.champ.rec}  ·  ${d.sub}`, 700, 40, TEXT, 900, 26));

  // awards, one line each
  const rows = d.awards.slice(0, 6);
  if (d.quote && rows.length < 6) rows.push([d.quote.label, `“${d.quote.text}” — ${d.quote.from}`]);
  const top = 640, room = 1096 - top, rh = Math.min(82, room / Math.max(rows.length, 1));
  x.font = `400 ${32 * big}px ${DISP}`;
  const colW = Math.min(340, Math.max(170, ...rows.map(r => x.measureText(r[0]).width)) + 28);
  rows.forEach((r, i) => {
    const y = top + rh * i + rh * .66;
    x.fillStyle = SUN; start(64, y, fit(x, r[0], 400, 32 * big, DISP, colW - 20, 20));
    x.fillStyle = '#fff'; start(64 + colW, y, fit(x, r[1], 600, 42, TEXT, W - 128 - colW, 26));
    if (i < rows.length - 1) { x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(64, top + rh * (i + 1), W - 128, 2); }
  });

  // standings
  x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(64, 1104, W - 128, 2);
  const n = d.rows.length, cell = (W - 128) / Math.max(n, 1);
  d.rows.forEach((p, i) => {
    const cx = X(64 + cell * (i + .5)), cy = 1166;
    face(x, pics[i + 1], p, cx, cy, 40, i === 0 ? SUN : 'rgba(255,255,255,.75)', i === 0 ? 6 : 4);
    x.fillStyle = '#fff'; mid(cx, 1244, fit(x, p.name, 600, 28, TEXT, cell - 16, 18));
    x.fillStyle = MUTE; mid(cx, 1278, fit(x, p.rec, 500, 26, TEXT, cell - 16, 18));
  });
  x.fillStyle = MUTE; x.direction = 'ltr'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = `600 22px ${TEXT}`; x.fillText(String(d.foot || '').toUpperCase().split('').join(' '), 540, 1324);
  return c;
}
