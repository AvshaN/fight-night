// The crew's fighting game, playable: one phone against the computer, or two phones against each other (net.js). index.html opens it on top of the app (openPlay) and
// throws it away again. This file is the front end: menus, buttons, camera, sound and films. The fight itself is engine.js,
// which the arena screen runs as well. Nothing that happens here counts for the night or the table.
// The game is always sideways. A phone that is held upright, or whose screen does not turn, gets the picture turned for it.
// Everything lives in a shadow tree, so the app's styles and the game's do not meet. Words come from the app (t).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Effects } from './fx.js';
import { createEngine, FIGHTERS, SHARED_MOVES, AIR_MOVES, THROWS, SUPER_HP, ROUNDS_TO_WIN } from './engine.js';
import { createSound } from './sound.js';
import { open } from '../vault.js';
import { Link, Lockstep, Meeting, NET } from './net.js';

const G = './game/', ORDER = ['avsha', 'kiko', 'idan', 'tal'];
const STAGES = {
  basement: { name: 'The Basement', fog: 0x140d0b, key: 0xffd9b0, rim1: 0x3b82f6, rim2: 0xef4444, hemi: 0x7a6a60, dim: .85 },
  alley: { name: 'Red Alley', fog: 0x0d0709, key: 0xffd6d6, rim1: 0xff2a2a, rim2: 0x3b6bff, hemi: 0x705060, dim: .85 },
  garage: { name: 'Parking Level -3', fog: 0x080c13, key: 0xe2ecff, rim1: 0x60a5fa, rim2: 0xef4444, hemi: 0x6a7a90, dim: .9 },
  rooftop: { name: 'Sunset Rooftop', fog: 0x2b1a10, key: 0xffc98a, rim1: 0xffb347, rim2: 0xff6a3d, hemi: 0x9a7050, dim: .95 },
};
const GLOW = { fire: 0xff7a2a, shadow: 0x9a5cff, thunder: 0x5aa8ff, gold: 0xffb52e };
const ROOM = .3;                                  // how loud the people around the fight murmur
const QUALITY = [[2, 1024], [1.5, 1024], [1.15, 512], [.85, 512]];   // sharpness and shadows, from a fast phone to a slow one
const KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyJ: 'lp', KeyK: 'hp', KeyU: 'lk', KeyI: 'hk', KeyL: 'gr', KeyO: 'ct', Space: 'su', KeyP: 'su' };
const ARROW = { 6: '→', 4: '←', 2: '↓', 8: '↑', 3: '↘', 1: '↙', 9: '↗', 7: '↖' };
const saved = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };
const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const CSS = `
:host{position:fixed;inset:0;z-index:60;background:#07080b;color:#f3f1ea;font:15px/1.4 Barlow,Heebo,"Segoe UI",system-ui,sans-serif;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;--p1:#3f80ff;--p2:#ff4a38;--sun:#ffd24a;--ui:rgba(10,12,18,.46);--disp:Anton,Karantina,Impact,sans-serif}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
[hidden]{display:none!important}
button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--sun);outline-offset:2px}
.frame{position:absolute;left:0;top:0;transform-origin:0 0;overflow:hidden;container-type:size;direction:ltr;--l:max(14px,env(safe-area-inset-left));--r:max(14px,env(safe-area-inset-right));--t:max(8px,env(safe-area-inset-top));--b:max(10px,env(safe-area-inset-bottom))}
.frame.turned{--l:max(14px,env(safe-area-inset-top));--r:max(14px,env(safe-area-inset-bottom));--t:max(8px,env(safe-area-inset-right));--b:max(10px,env(safe-area-inset-left))}
#view,#flash,#pad,#cine,.screen,#notice{position:absolute;inset:0}
canvas{display:block}
#flash{background:#fff;opacity:0;pointer-events:none}
/* over the fight */
#hud{position:absolute;left:0;right:0;top:0;padding:var(--t) var(--r) 0 var(--l);display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:start;pointer-events:none}
.side{display:flex;flex-direction:column;gap:3px}
.side.r{align-items:flex-end}
.name{font:400 15px/1.1 var(--disp);letter-spacing:.06em;text-shadow:0 1px 3px #000}
.bar{width:100%;height:13px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.35);border-radius:3px;overflow:hidden;position:relative}
.bar i,.bar b{position:absolute;top:0;bottom:0}
.bar i{background:#fbbf24;opacity:.8}
#b1 b,#b1 i{right:0}#b2 b,#b2 i{left:0}
#b1 b{background:linear-gradient(90deg,#1d58cf,var(--p1))}#b2 b{background:linear-gradient(90deg,var(--p2),#a51c12)}
.bar.super{border-color:#fb7185;box-shadow:0 0 12px #f43f5e;animation:super .5s infinite alternate}
.mid{display:flex;flex-direction:column;align-items:center;gap:2px}
#timer{font:400 26px/1 var(--disp);min-width:44px;text-align:center;text-shadow:0 2px 4px #000}
#pauseBtn{pointer-events:auto;position:relative;width:38px;height:28px;border-radius:7px;background:var(--ui);border:1px solid rgba(255,255,255,.35);font-weight:900;font-size:12px;letter-spacing:1px}
#pauseBtn::before{content:"";position:absolute;inset:-8px}
.cmb{font:italic 400 18px/1.1 var(--disp);color:#fdba74;text-shadow:0 2px 4px #000;opacity:0;transition:opacity .2s;height:20px}
#msg{position:absolute;left:0;right:0;top:32%;text-align:center;font:400 clamp(36px,13cqh,84px)/1.05 var(--disp);letter-spacing:.05em;text-shadow:0 0 18px rgba(0,0,0,.9),0 3px 0 #000;pointer-events:none;opacity:0;transition:opacity .15s}
#msg.on{opacity:1}
#msg small{display:block;font-size:.34em;letter-spacing:.1em;margin-top:6px}
#msg.perfect{color:#fde047;text-shadow:0 0 26px rgba(250,204,21,.8),0 3px 0 #713f12}
#msg.super{font-style:italic;font-size:clamp(46px,19cqh,120px);text-shadow:0 0 30px #f43f5e,0 4px 0 #881337;transform:skewX(-8deg)}
#pop{position:absolute;top:24%;font:400 20px/1 var(--disp);letter-spacing:.04em;color:#fde047;text-shadow:0 2px 4px #000;pointer-events:none;opacity:0;transition:opacity .2s;white-space:nowrap}
#hint{position:absolute;left:0;right:0;top:24%;text-align:center;font:400 24px/1.1 var(--disp);color:#fdba74;text-shadow:0 2px 6px #000;pointer-events:none}
/* the buttons */
#pad{pointer-events:none}
#dpad{position:absolute;left:var(--l);bottom:var(--b);width:162px;height:162px;pointer-events:auto;touch-action:none}
#dpad::before{content:"";position:absolute;inset:-22px -26px -14px -16px}   /* a thumb slightly off the pad still counts */
.arm{position:absolute;pointer-events:none;width:54px;height:54px;background:var(--ui);border:2px solid rgba(255,255,255,.28);display:grid;place-items:center;align-content:center;font-size:19px;line-height:1;font-weight:900}
.arm small{display:block;font-size:9px;font-weight:700;opacity:.85;margin-top:2px}
.n{left:54px;top:0;border-radius:13px 13px 0 0;border-bottom:0}.s{left:54px;bottom:0;border-radius:0 0 13px 13px;border-top:0}
.w{left:0;top:54px;border-radius:13px 0 0 13px;border-right:0}.e{right:0;top:54px;border-radius:0 13px 13px 0;border-left:0}
.c0{position:absolute;left:54px;top:54px;width:54px;height:54px;background:var(--ui);pointer-events:none}
.x{width:40px;height:40px;font-size:14px;background:rgba(10,12,18,.3);border-color:rgba(255,255,255,.14)}
.nw{left:11px;top:11px;border-radius:22px 6px 2px 6px}.ne{right:11px;top:11px;border-radius:6px 22px 6px 2px}.sw{left:11px;bottom:11px;border-radius:6px 2px 6px 22px}.se{right:11px;bottom:11px;border-radius:2px 6px 22px 6px}
.arm.on{background:rgba(255,255,255,.36);border-color:#fff}
.btn{position:absolute;pointer-events:auto;width:60px;height:60px;border-radius:50%;background:var(--ui);border:2px solid rgba(255,255,255,.28);display:grid;place-items:center;align-content:center;font-weight:800;font-size:11.5px;line-height:1.05;text-align:center;touch-action:none}
.btn small{display:block;font-size:9.5px;font-weight:600;opacity:.8}
.btn.down{background:rgba(255,255,255,.3);border-color:#fff}
#bLP,#bLK{right:calc(var(--r) + 126px);border-color:rgba(147,197,253,.6)}#bHP,#bHK{right:calc(var(--r) + 63px);border-color:rgba(252,165,165,.7)}#bGR,#bCT{right:var(--r)}
#bLP{bottom:calc(var(--b) + 61px)}#bHP{bottom:calc(var(--b) + 71px)}#bGR{bottom:calc(var(--b) + 65px);border-color:rgba(253,186,116,.9)}#bLK{bottom:calc(var(--b) - 2px)}#bHK{bottom:calc(var(--b) + 8px)}#bCT{bottom:calc(var(--b) + 2px);border-color:rgba(103,232,249,.9);font-size:10.5px}
#bGR.alert{animation:alert .28s infinite alternate}
#bSU{right:calc(var(--r) + 24px);bottom:calc(var(--b) + 140px);width:140px;height:44px;border-radius:22px;font:italic 400 19px/1 var(--disp);letter-spacing:.08em;border:2px solid #fecdd3;background:linear-gradient(90deg,#9f1239,#f43f5e,#f59e0b);display:none}
#bSU.on{display:grid;animation:super .5s infinite alternate}
@keyframes alert{from{background:rgba(249,115,22,.35)}to{background:#f97316;transform:scale(1.22);box-shadow:0 0 22px #f97316}}
@keyframes super{from{box-shadow:0 0 8px #f43f5e}to{box-shadow:0 0 26px #fb7185}}
/* the film of a super */
#cine{z-index:4;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .2s,visibility .2s}
#cine.on{opacity:1;visibility:visible;pointer-events:auto;transition:opacity .07s}
#film{width:100%;height:100%;object-fit:cover;display:block}
#cine span{position:absolute;right:var(--r);bottom:12px;font-size:12px;opacity:.6}
/* menus: the fight card of the app, blue corner against red corner */
.screen{z-index:5;display:flex;flex-direction:column;gap:clamp(6px,2.4cqh,14px);padding:var(--t) var(--r) var(--b) var(--l);background:linear-gradient(90deg,rgba(29,88,207,.34),rgba(7,8,11,.2) 38%,rgba(7,8,11,.2) 62%,rgba(212,42,31,.34)),#0a0b10}
.top{display:flex;align-items:center;gap:8px;flex:none}
.top h1{flex:1;min-width:0;margin:0;font:400 clamp(20px,7.4cqh,34px)/1.1 var(--disp);letter-spacing:.03em;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.line{border:1.5px solid rgba(255,255,255,.28);background:rgba(0,0,0,.25);border-radius:6px;min-height:40px;padding:0 14px;font-weight:700;font-size:14px;white-space:nowrap}
.line[aria-pressed=true]{background:#f3f1ea;color:#14161b;border-color:#f3f1ea}
.big{border:0;border-radius:6px;min-height:48px;padding:0 28px;background:var(--sun);color:#221a00;font:400 clamp(18px,6.4cqh,26px)/1.1 var(--disp);letter-spacing:.04em}
.big:disabled{opacity:.4}
#roster{flex:1;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(6px,1.4cqw,14px);max-width:900px;width:100%;margin:0 auto}
.card{position:relative;min-height:0;padding:0;border:2px solid rgba(255,255,255,.16);border-radius:8px;overflow:hidden;background:#101218;text-align:start}
.card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 14%;transition:transform .2s ease-out}
.card .ini{position:absolute;inset:0;display:grid;place-items:center;font:400 22cqh/1 var(--disp);opacity:.3}
.card b{position:absolute;left:0;right:0;bottom:0;padding:22px 10px 5px;font:400 clamp(17px,6.4cqh,27px)/1.05 var(--disp);background:linear-gradient(transparent,rgba(5,6,9,.9))}
.card .tag{position:absolute;top:0;left:0;display:flex;flex-direction:column;align-items:flex-start;gap:0;font-weight:800;font-size:12.5px}
.card .tag i{font-style:normal;padding:2px 9px}
.card .tag .p1{background:#1d58cf}.card .tag .p2{background:#d42a1f}
.card.one{border-color:var(--p1)}.card.two{border-color:var(--p2)}.card.one.two{border-image:linear-gradient(90deg,var(--p1) 50%,var(--p2) 50%) 1}
.card.one img,.card.two img{transform:scale(1.05)}
.foot{flex:none;display:flex;align-items:center;justify-content:center;gap:clamp(8px,2cqw,22px)}
.seg{display:flex}
.seg .line{border-radius:0;margin-inline-start:-1.5px;padding:0 clamp(8px,1.6cqw,16px)}
.seg .line:first-child{border-start-start-radius:6px;border-end-start-radius:6px;margin-inline-start:0}.seg .line:last-child{border-start-end-radius:6px;border-end-end-radius:6px}
.slot{display:grid;line-height:1.15;text-align:start;align-content:center;min-height:46px}
.slot small{font-size:11.5px;font-weight:600;opacity:.75}
#slot1[aria-pressed=true]{background:#1d58cf;border-color:var(--p1);color:#fff}#slot2[aria-pressed=true]{background:#d42a1f;border-color:var(--p2);color:#fff}
#mode{flex:1;justify-content:center;min-width:0}
#mode .line{font:400 clamp(16px,5cqh,21px)/1.1 var(--disp);letter-spacing:.03em;padding:0 clamp(12px,2.4cqw,26px)}
#meet{flex:1;min-height:0;overflow-y:auto;touch-action:pan-y;display:grid;align-content:center;justify-items:center;gap:clamp(8px,3cqh,16px);text-align:center;padding:4px 8px}
#meet h2{margin:0;font:400 clamp(22px,9cqh,40px)/1.08 var(--disp);letter-spacing:.02em;max-width:22em}
#meet p{margin:0;max-width:34em;color:#c9c5ba}
#meet .err{color:#ffb4a8;font-weight:600}
#meet ul{list-style:none;margin:0;padding:0;display:grid;gap:8px;width:min(440px,100%)}
#meet li{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 8px 8px 16px;border-radius:8px;background:rgba(255,255,255,.08);font-weight:700}
#meet li .big{min-height:42px;padding:0 20px}
.pulse{animation:pulse 1.2s ease-in-out infinite alternate}@keyframes pulse{from{opacity:.55}}
#other{font-weight:700;min-width:0}
#other small{display:block;font-size:12px;font-weight:600;opacity:.75}
#load{position:absolute;inset:0;z-index:2;display:grid;place-content:center;justify-items:center;gap:14px;background:rgba(7,8,11,.86);text-align:center;padding:24px}
#load p{margin:0;max-width:34em;font-size:16px}
#load .meter{width:min(300px,60cqw);height:6px;border-radius:3px;background:rgba(255,255,255,.16);overflow:hidden}
#load .meter i{display:block;height:100%;width:100%;background:var(--sun);transform:scaleX(0);transform-origin:0 0;transition:transform .35s ease-out}
.center{align-items:center;justify-content:center;text-align:center;background:rgba(5,6,10,.62)}
.center h2{margin:0;font:400 clamp(38px,17cqh,86px)/1 var(--disp);letter-spacing:.02em}
.center p{margin:0;color:#c9c5ba;font-size:16px}
.acts{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px}
.acts .line{min-height:48px}
#pause{background:rgba(5,6,10,.93)}
.scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-x pan-y;width:100%;max-width:900px;margin:0 auto}
#moves{display:grid;grid-template-columns:1fr 1fr;column-gap:28px;margin:0;padding:0;list-style:none;font-size:14px}
#moves li{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:33px;border-bottom:1px solid rgba(255,255,255,.1)}
#moves li.wide{grid-column:1/-1;color:#fde68a;font-weight:700}#moves li.su{color:#fda4af}
#moves .in{direction:ltr;white-space:nowrap;color:#f3f1ea}
.k{display:inline-block;min-width:26px;padding:2px 7px;margin-inline-start:4px;border-radius:5px;background:#1d2130;border:1px solid #3a4054;font-weight:800;font-size:12px;text-align:center}
.k.p{border-color:#60a5fa}.k.kk{border-color:#f87171}.k.g{border-color:#fdba74}.k.c{border-color:#67e8f9}.k.su{border-color:#fb7185;background:#9f1239}
.help{margin:10px 0 4px;font-size:13.5px;color:#c9c5ba;line-height:1.5}
#notice{z-index:7;pointer-events:none;display:grid;place-items:start center;padding-top:calc(var(--t) + 6px)}
#notice div{pointer-events:auto;display:flex;align-items:center;gap:12px;max-width:min(94cqw,640px);padding:10px 12px 10px 16px;border-radius:8px;background:var(--sun);color:#221a00;font-weight:700;box-shadow:0 8px 30px rgba(0,0,0,.6)}
#notice button{border:1.5px solid #221a00;background:transparent;border-radius:6px;min-height:40px;padding:0 12px;font-weight:700;white-space:nowrap}
#notice button:first-of-type{background:#221a00;color:var(--sun)}
#turn{position:absolute;left:50%;bottom:20%;transform:translateX(-50%);z-index:6;pointer-events:none;background:rgba(0,0,0,.8);border-radius:8px;padding:8px 16px;font-weight:700;white-space:nowrap;animation:gone .5s 3s forwards}
@keyframes gone{to{opacity:0}}
@media (prefers-reduced-motion:reduce){.card img,#load .meter i{transition:none}#bSU.on,.bar.super{animation:none}}
`;

// host: an empty element on top of the page. opt: t (words), lang, me (the fighter of whoever holds the phone), name(id), onExit()
export function createGame(host, opt) {
  const t = opt.t, he = opt.lang === 'he', off = new AbortController(), on = (el, ev, f, o) => el.addEventListener(ev, f, { signal: off.signal, ...o });
  const root = host.attachShadow({ mode: 'open' }), $ = id => root.getElementById(id), menuDir = he ? 'rtl' : 'ltr';
  const arm = (cls, h, v, x) => `<div class="arm ${cls}" data-h="${h}" data-v="${v}">${x}</div>`, btn = (id, k, label, sub) => `<div class="btn" id="${id}" data-k="${k}">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
  root.innerHTML = `<style>${CSS}</style><div class="frame" id="g" lang="${opt.lang}">
  <div id="view"></div><div id="flash"></div>
  <div id="hud" hidden><div class="side"><div class="name" id="n1"></div><div class="bar" id="b1"><i></i><b></b></div><div class="cmb" id="c1"></div></div>
    <div class="mid"><div id="timer">60</div><button type="button" id="pauseBtn" aria-label="${esc(t('gmPause'))}">II</button></div>
    <div class="side r"><div class="name" id="n2"></div><div class="bar" id="b2"><i></i><b></b></div><div class="cmb" id="c2"></div></div></div>
  <div id="msg"></div><div id="pop"></div><div id="hint" dir="${menuDir}"></div>
  <div id="cine"><video id="film" playsinline muted preload="auto"></video><span dir="${menuDir}">${esc(t('gmSkip'))}</span></div>
  <div id="pad" hidden><div id="dpad"><div class="c0"></div>${arm('x nw', -1, 1, '↖')}${arm('x ne', 1, 1, '↗')}${arm('x sw', -1, -1, '↙')}${arm('x se', 1, -1, '↘')}${arm('n', 0, 1, `▲<small>${esc(t('gmJump'))}</small>`)}${arm('w', -1, 0, '◀')}${arm('e', 1, 0, '▶')}${arm('s', 0, -1, `▼<small>${esc(t('gmCrouch'))}</small>`)}</div>
    ${btn('bLP', 'lp', t('gmPunch'), t('gmLight'))}${btn('bHP', 'hp', t('gmPunch'), t('gmHeavy'))}${btn('bLK', 'lk', t('gmKick'), t('gmLight'))}${btn('bHK', 'hk', t('gmKick'), t('gmHeavy'))}${btn('bSU', 'su', t('gmSuper'))}${btn('bGR', 'gr', t('gmGrab'))}${btn('bCT', 'ct', t('gmCounter'))}</div>
  <section class="screen" id="select" dir="${menuDir}">
    <div class="top"><button type="button" class="line" id="exit">${esc(t('gmClose'))}</button><div class="seg" id="mode" role="group" aria-label="${esc(t('gmTitle'))}"><button type="button" class="line" data-m="cpu">${esc(t('gmVsCpu'))}</button><button type="button" class="line" data-m="duel">${esc(t('gmVsFriend'))}</button></div><button type="button" class="line" id="movesBtn">${esc(t('gmMoves'))}</button><button type="button" class="line snd"></button></div>
    <div id="roster"></div><div id="meet" hidden></div>
    <div class="foot" id="footDuel" hidden><div id="other"></div><button type="button" class="big" id="set"></button></div>
    <div class="foot" id="footCpu"><div class="seg"><button type="button" class="line slot" id="slot1"></button><button type="button" class="line slot" id="slot2"></button></div>
      <div class="seg" id="diff">${['gmEasy', 'gmNormal', 'gmHard'].map((k, i) => `<button type="button" class="line" data-d="${i}">${esc(t(k))}</button>`).join('')}</div>
      <button type="button" class="big" id="go">${esc(t('gmFight'))}</button></div>
    <div id="load" hidden><p></p><div class="meter"><i></i></div><button type="button" class="line" id="loadBack" hidden>${esc(t('gmBack'))}</button></div>
  </section>
  <section class="screen center" id="over" dir="${menuDir}" hidden><h2 id="overTitle"></h2><p id="overSub"></p><p id="overNote" class="pulse"></p><div class="acts"><button type="button" class="big" id="again">${esc(t('gmAgain'))}</button><button type="button" class="line" id="back">${esc(t('gmChange'))}</button><button type="button" class="line exit">${esc(t('gmClose'))}</button></div></section>
  <section class="screen" id="pause" dir="${menuDir}" hidden><div class="top"><button type="button" class="big" id="resume"></button><h1 id="pauseTitle"></h1><button type="button" class="line snd"></button><button type="button" class="line" id="quit">${esc(t('gmQuit'))}</button></div>
    <div class="seg" id="tabs" style="justify-content:center"></div><div class="scroll"><ul id="moves"></ul><p class="help">${esc(t('gmHelp'))}</p></div></section>
  <div id="notice" dir="${menuDir}" hidden></div>
</div>`;

  // ================================================================ which way up
  // The picture is as large as what the phone shows. An iPhone can zoom a page whatever the page says: then the picture is made
  // smaller by as much and moved to the part that shows, so it looks the same as without the zoom.
  let W = 0, H = 0, turned = false, camera = null, renderer = null; const eye = window.visualViewport;
  function layout() {
    const zoom = eye && eye.scale > 1.005 ? eye.scale : 1, iw = Math.round(eye ? eye.width * eye.scale : window.innerWidth), ih = Math.round(eye ? eye.height * eye.scale : window.innerHeight), w = W, h = H;
    if (iw < 50 || ih < 50) return; turned = ih > iw; W = turned ? ih : iw; H = turned ? iw : ih;
    const g = $('g'); g.classList.toggle('turned', turned); g.style.width = W + 'px'; g.style.height = H + 'px';
    g.style.transform = (zoom > 1 ? `translate(${eye.offsetLeft}px,${eye.offsetTop}px) scale(${1 / zoom}) ` : '') + (turned ? `translateX(${iw}px) rotate(90deg)` : '') || 'none';
    if (camera && (w !== W || h !== H)) { renderer?.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); game.redraw = true; }
  }
  on(window, 'resize', layout); on(window, 'orientationchange', () => { for (const ms of [300, 900]) setTimeout(() => dead || layout(), ms); }); if (eye) { on(eye, 'resize', layout); on(eye, 'scroll', layout); } layout();
  if (turned && matchMedia('(pointer: coarse)').matches) { const d = document.createElement('div'); d.id = 'turn'; d.dir = menuDir; d.textContent = t('gmTurn'); $('g').appendChild(d); setTimeout(() => d.remove(), 3800); }

  // ================================================================ the picture
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c12); scene.fog = new THREE.Fog(0x0b0c12, 10, 26);
  camera = new THREE.PerspectiveCamera(30, W / H, .1, 80);
  let key = null, rim1 = null, rim2 = null, hemi = null, backdrop = null, floorMat = null, stageNow = null, lit = false; const texLoader = new THREE.TextureLoader(), _c = new THREE.Color();
  function build() {   // only once somebody fights: the menu needs no 3D
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.domElement.addEventListener('webglcontextlost', () => { if (!dead) opt.onExit('lost'); });
    $('view').appendChild(renderer.domElement);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55; pm.dispose();
    hemi = new THREE.HemisphereLight(0x8090b0, 0x201814, .75); scene.add(hemi);
    key = new THREE.DirectionalLight(0xfff1e0, 2.3); key.position.set(1.5, 6, 4); key.castShadow = true; Object.assign(key.shadow.camera, { left: -6, right: 6, top: 4, bottom: -1, near: .5, far: 15 }); scene.add(key);
    rim1 = new THREE.PointLight(0x3b82f6, 16, 10); rim1.position.set(-4, 2.6, -2.5); scene.add(rim1);
    rim2 = new THREE.PointLight(0xef4444, 16, 10); rim2.position.set(4, 2.6, -2.5); scene.add(rim2);
    backdrop = new THREE.Mesh(new THREE.PlaneGeometry(36, 15.5), new THREE.MeshBasicMaterial({ color: 0x222222, fog: false })); backdrop.position.set(0, 15.5 / 2 - 6.2, -11); scene.add(backdrop);
    floorMat = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: .8, metalness: .05 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 26), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.z = -3; floor.receiveShadow = true; scene.add(floor);
    setQuality(perf.level); layout();
  }
  const texture = url => texLoader.loadAsync(url).then(x => { x.colorSpace = THREE.SRGBColorSpace; return x; });
  async function setStage(id) {
    if (stageNow === id) return; const S = STAGES[id], [bg, fl] = await Promise.all([texture(`${G}stages/bg_${id}.webp`), texture(`${G}stages/fl_${id}.webp`)]); if (dead) return;
    stageNow = id; backdrop.material.map?.dispose(); floorMat.map?.dispose();
    backdrop.material.map = bg; backdrop.material.needsUpdate = true; fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.repeat.set(9, 5.3); fl.anisotropy = 8; floorMat.map = fl; floorMat.needsUpdate = true;
    scene.fog.color.setHex(S.fog); scene.background.setHex(S.fog); key.color.setHex(S.key); rim1.color.setHex(S.rim1); rim2.color.setHex(S.rim2); hemi.color.setHex(S.hemi);
  }
  const fx = new Effects(scene, '', G), sound = createSound(G, .9);

  // ================================================================ the fight
  const buzz = ms => { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch { } };
  const engine = createEngine({
    scene, fx, opt: { moves: G + 'moves.json', file: id => open(`fighters/hq/${id}.glb`), place: () => STAGES[stageNow].name.toUpperCase() },
    on: {
      input: f => decode(duel ? duel.lock.input(f.slot) : raw(), f), play: (...a) => mute || sound.play(...a), voice: (...a) => mute || sound.voice(...a), roar: () => mute || sound.roar(), buzz: ms => mute || buzz(ms), pop: (...a) => mute || pop(...a), say, flash, combo: showCombo, marks: drawRounds, alert: alertGrab, over: matchOver,
      film: filmReady, cine: film, cineEnd: () => showing?.end(true), intro: f => { say(f.def.super, f.name, 'super'); superSay = true; },
    },
  });
  const game = engine.game;

  // the films of the supers, one for each pair, fetched while the fight goes on
  const films = {}; let showing = null, dead = false, duel = null, mute = false;   // duel: the fight against another phone (below)
  const mine = () => duel ? duel.slot : 0;
  function fetchFilm(a, b) {
    const k = a + '_' + b; if (a === b) return Promise.resolve(false); if (films[k]) return films[k].got; const r = films[k] = { ok: false }, src = `${G}cine/super_${k}`;
    open(src + '.m4a', 'audio/mp4').then(u => { r.snd = u; return sound.clip(u); }).then(b => { r.sound = b; }).catch(() => { });
    return r.got = open(src + '.mp4', 'video/mp4').then(u => fetch(u)).then(x => x.ok ? x.blob() : Promise.reject()).then(b => { r.url = URL.createObjectURL(b); return r.ok = true; }).catch(() => { delete films[k]; return false; });
  }
  // there is a film for these two: have its first picture ready while the game swings into it
  function filmReady(f, o) { const c = films[f.id + '_' + o.id], v = $('film'); if (duel && !duel.films) return false; if (!c || !c.ok || showing) return !!duel; if (v.src !== c.url) v.src = c.url; v.currentTime = 0; v.load(); return true; }   // two phones: what they agreed on, whatever this one can show
  function film(f, o, done) {
    const c = films[f.id + '_' + o.id]; if (!c || !c.ok || showing) return false;
    const box = $('cine'), v = $('film'); let stop = null; box.querySelector('span').hidden = !!duel;
    const end = ok => { if (!showing) return; showing = null; clearTimeout(guard); box.classList.remove('on'); setTimeout(() => { if (!showing) v.pause(); }, 220); stop?.(); sound.room(ROOM); if (!duel) done(ok); };
    const guard = setTimeout(() => end(true), 7000); showing = { end, at: performance.now() }; v.onended = () => { if (!duel) end(true); }; sound.room(.05);   // two phones: the fight says when its time is up
    v.play().then(() => { if (!showing) return; const show = () => showing && box.classList.add('on'); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(show); setTimeout(show, 140); stop = sound.start(c.sound, v.currentTime); }).catch(() => end(false));   // a phone saving power may refuse: then the flurry plays
    return true;
  }
  on($('cine'), 'pointerdown', () => { if (showing && !duel && performance.now() - showing.at > 700) showing.end(true); });

  // ================================================================ thumbs and keys
  const held = new Set(), pressed = new Set();   // pressed also keeps a tap shorter than a frame
  on(window, 'keydown', e => {
    if (e.code === 'Escape') { e.preventDefault(); if (game.on) togglePause(); else if (!$('pause').hidden) closePause(); return; }
    const k = KEYS[e.code]; if (!k || !game.on || game.paused) return; e.preventDefault(); if (!held.has(k)) pressed.add(k); held.add(k);
  });
  on(window, 'keyup', e => { const k = KEYS[e.code]; if (k) held.delete(k); });
  on(window, 'blur', () => { held.clear(); pressed.clear(); });
  on(document, 'visibilitychange', () => { if (duel) {   // the other phone is told, waits, and is patient meanwhile
      if (document.hidden) { duel.link.say({ k: 'away' }); sound.pause(true); } else { duel.link.heard = performance.now(); duel.link.say({ k: 'back' }); sound.pause(!!duel.held.me); last = performance.now(); acc = 0; }
    } else if (document.hidden && game.on && !game.paused) togglePause();
  });
  on(host, 'contextmenu', e => e.preventDefault());
  // Two thumbs that tap fast are a double tap or a pinch to an iPhone, which then zooms the page or shows its magnifier. It does not
  // go by touch-action alone, so the touches themselves are taken away from it, except on buttons and where a list scrolls.
  const theirs = e => e.composedPath().some(x => x.matches?.('button,.scroll,#meet')), keep = { passive: false };
  for (const n of ['touchstart', 'touchmove', 'touchend']) on(host, n, e => { if (e.cancelable && !theirs(e)) e.preventDefault(); }, keep);
  for (const n of ['gesturestart', 'gesturechange', 'gestureend']) on(document, n, e => e.preventDefault(), keep);
  on(host, 'dblclick', e => e.preventDefault());
  for (const b of root.querySelectorAll('.btn')) {
    const k = b.dataset.k, up = e => { e.preventDefault(); held.delete(k); b.classList.remove('down'); };
    on(b, 'pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } if (!held.has(k)) pressed.add(k); held.add(k); b.classList.add('down'); buzz(8); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(b, n, up);
  }
  // the pad: a cross whose arms meet in the middle, with the diagonals in its corners. The angle of the thumb decides.
  const dpad = $('dpad'), DIRS = ['up', 'down', 'left', 'right']; let dpadId = null, dirNow = [0, 0];
  function dpadShow(h, v) { for (const el of dpad.querySelectorAll('.arm')) el.classList.toggle('on', !!(h || v) && +el.dataset.h === h && +el.dataset.v === v); }
  function dpadRead(e) {
    const r = dpad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), x = turned ? dy : dx, y = turned ? dx : -dy; let h = 0, v = 0;
    if (Math.hypot(x, y) > 9) {
      const a = Math.atan2(y, x) * 180 / Math.PI, near = c => Math.abs(((a - c + 540) % 360) - 180);
      // the four straight directions are the widest, and the one held now is a little stickier, so a thumb that wavers stays put
      let best = 99; for (const [c, dh, dv] of [[0, 1, 0], [45, 1, 1], [90, 0, 1], [135, -1, 1], [180, -1, 0], [-135, -1, -1], [-90, 0, -1], [-45, 1, -1]]) { const d = near(c) - (c % 90 ? 0 : 5) - (dh === dirNow[0] && dv === dirNow[1] ? 4 : 0); if (d < best) { best = d; h = dh; v = dv; } }
    }
    const want = { right: h > 0, left: h < 0, up: v > 0, down: v < 0 }; let changed = false;
    for (const d of DIRS) if (want[d]) { if (!held.has(d)) { pressed.add(d); changed = true; } held.add(d); } else held.delete(d);
    if (changed) buzz(5); dirNow = [h, v]; dpadShow(h, v);
  }
  on(dpad, 'pointerdown', e => { e.preventDefault(); dpadId = e.pointerId; try { dpad.setPointerCapture(e.pointerId); } catch { } dpadRead(e); });
  on(dpad, 'pointermove', e => { if (e.pointerId === dpadId) dpadRead(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(dpad, n, e => { if (e.pointerId !== dpadId) return; dpadId = null; for (const d of DIRS) held.delete(d); dirNow = [0, 0]; dpadShow(0, 0); });
  // what the thumbs do now, as one number: four directions that are held, seven buttons that were pressed. It is read against the
  // fighter only when it takes effect, because by then the two may have changed sides.
  const SIDES = ['left', 'right', 'up', 'down'], BUTTONS = ['lp', 'hp', 'lk', 'hk', 'gr', 'ct', 'su'];
  function raw() { let b = 0; SIDES.forEach((k, i) => { if (held.has(k) || pressed.has(k)) b |= 1 << i; }); BUTTONS.forEach((k, i) => { if (pressed.has(k)) b |= 16 << i; }); pressed.clear(); return b; }
  function decode(b, f) {
    const L = b & 1, R = b >> 1 & 1, h = f.dir > 0 ? R - L : L - R, v = (b >> 2 & 1) - (b >> 3 & 1), is = k => b & 16 << BUTTONS.indexOf(k);
    let p = null; for (const k of ['lk', 'lp', 'hk', 'hp', 'ct', 'gr', 'su']) if (is(k)) p = k;
    if (is('lp') && is('lk')) p = 'gr';   // both light buttons together also grab
    if (is('hp') && is('hk') && engine.superReady(f)) p = 'su';   // both heavy buttons: the super
    return { d: 5 + h + v * 3, btn: p };
  }

  // ================================================================ over the fight
  let popT = 0, flashA = 0, superSay = false; const comboT = [0, 0];
  function say(text, sub, cls = '') { const m = $('msg'); m.className = cls; m.innerHTML = text ? `${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ''}` : ''; m.classList.toggle('on', !!text); }
  function pop(text, f, color) { const p = $('pop'); p.textContent = text; p.style.color = color || '#fde047'; p.style.opacity = 1; p.style.left = f.slot === 0 ? '8%' : 'auto'; p.style.right = f.slot === 1 ? '8%' : 'auto'; popT = 60; }
  function flash(a) { flashA = a; }
  function showCombo(f, n) { if (n < 2) return; const c = $(`c${f.slot + 1}`); c.textContent = `${n} HITS`; c.style.opacity = 1; comboT[f.slot] = 70; }
  function alertGrab(f, v) { if (f.slot === mine()) { $('bGR').classList.toggle('alert', v); $('hint').textContent = v ? t('gmEscape') : ''; } }
  function drawRounds() { for (const s of [0, 1]) $(`n${s + 1}`).textContent = game.p[s].name + ' ' + game.marks[s].join('') + '○'.repeat(Math.max(0, ROUNDS_TO_WIN - game.wins[s])); }
  function hud() {
    for (const s of [0, 1]) {
      const f = game.p[s], bar = $(`b${s + 1}`); bar.querySelector('b').style.width = f.hp + '%'; f.shown += (f.hp - f.shown) * (game.hitstop || game.paused ? 0 : .04); bar.querySelector('i').style.width = f.shown + '%';
      bar.classList.toggle('super', engine.superReady(f)); if (comboT[s] > 0 && !game.paused && --comboT[s] === 0) $(`c${s + 1}`).style.opacity = 0;
    }
    $('timer').textContent = Math.max(0, Math.ceil(game.timer / 60)); $('bSU').classList.toggle('on', engine.superReady(game.p[mine()]) && game.phase === 'fight');
    if (superSay && !game.freeze) { superSay = false; say(''); }
    if (popT > 0 && !game.paused && --popT === 0) $('pop').style.opacity = 0;
    if (flashA > 0) { $('flash').style.opacity = flashA; flashA = Math.max(0, flashA - .05); }
  }
  // the camera: close, following both; it leans in for grabs, specials and the super
  function frameCamera() {
    const [a, b] = game.p, c = game.cam, m = (a.x + b.x) / 2, span = Math.abs(a.x - b.x) + 1.7, mid = m + c.at * c.zoom, base = W / H < 1.2 ? 44 : 30;
    const vfov = THREE.MathUtils.degToRad(base), hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect), wide = Math.max(3.0, (span / 2) / Math.tan(hfov / 2), 1.02 / Math.tan(vfov / 2)), dist = wide + (1.95 - wide) * c.zoom * (game.freeze ? 1 : .75);
    const lift = Math.max(a.y, b.y) * .5 * (1 - c.zoom * .4) + c.lift, F = c.film, w = F ? F.w : 0, mix = (p, q) => p + (q - p) * w, sh = game.paused || w > .6 ? 0 : game.shake, sx = (Math.random() - .5) * sh, sy = (Math.random() - .5) * sh;
    // into a film and out of it: the camera goes to where the film's own picture was taken, with the picture as wide as the film fills the screen
    const fov = mix(base, F ? 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(F.fov) / 2) * Math.min(1, (16 / 9) / camera.aspect)) * 180 / Math.PI : base); if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const yaw = mix(c.yaw, F ? F.yaw : 0), r = mix(dist, F ? F.dist : 0), x = mix(mid, F ? F.x : 0), eye = mix(1.18 + lift, F ? F.h : 0), look = mix(.97 + lift, F ? F.look : 0);
    camera.position.set(x + Math.sin(yaw) * r + sx, eye + sy, Math.cos(yaw) * r); camera.lookAt(x, look, 0); if (!game.paused) game.shake *= .86;
    const S = STAGES[stageNow], k = (1 - c.dark * .85) * (1 - w), q = F ? F.turn * w : 0;
    backdrop.material.color.setScalar(S.dim * k); floorMat.color.setScalar(.8 * (1 - c.dark * .6) * (1 - w * .985)); floorMat.envMapIntensity = 1 - w; hemi.intensity = .75 * (1 - c.dark * .5) * (1 - w * .5); scene.environmentIntensity = .55 * (1 - c.dark * .4) * (1 - w * .35);
    // the lights turn with the camera, so that the first picture is the same from either side, and take the colour of the super
    const spin = (l, lx, ly, lz) => l.position.set(Math.cos(q) * lx + Math.sin(q) * lz + (F ? F.x * w : 0), ly, -Math.sin(q) * lx + Math.cos(q) * lz); spin(key, 1.5, 6, 4); spin(rim1, -4, 2.6, -2.5); spin(rim2, 4, 2.6, -2.5); key.target.position.x = F ? F.x * w : 0; key.target.updateMatrixWorld();
    if (F || lit) { lit = !!F; key.color.setHex(S.key); rim1.color.setHex(S.rim1); rim2.color.setHex(S.rim2); if (F) { key.color.lerp(_c.setHex(0xfff1e0), w); rim1.color.lerp(_c.setHex(GLOW[F.fx]), w); rim2.color.lerp(_c.setHex(GLOW[F.fx]), w); } rim1.intensity = rim2.intensity = 16 + 14 * w; scene.background.setHex(S.fog).multiplyScalar(1 - w); scene.fog.color.copy(scene.background); }
  }

  // ================================================================ the clock
  // slow phones: give up picture sharpness before smoothness, because a late picture feels like a late punch
  const perf = { level: 0, ms: 16.7, slow: 0, was: 0, check: 0, done: false };
  function setQuality(n) { perf.level = n; const [ratio, shadow] = QUALITY[n]; renderer.setPixelRatio(Math.min(devicePixelRatio, ratio)); renderer.setSize(W, H); if (key.shadow.mapSize.x !== shadow) { key.shadow.mapSize.set(shadow, shadow); key.shadow.map?.dispose(); key.shadow.map = null; } }
  function watchSpeed(ms) {
    if (game.paused || ms > 200 || document.hidden) return;
    perf.ms += (ms - perf.ms) * .05; perf.slow = perf.ms > 20.5 ? perf.slow + 1 : 0;
    // a drop that made nothing faster is undone: then the screen itself is the limit (a phone saving power shows 30 a second)
    if (perf.check && --perf.check === 0 && perf.ms > perf.was * .88) { setQuality(perf.level - 1); perf.done = true; }
    if (perf.slow > 45 && !perf.check && !perf.done && perf.level < QUALITY.length - 1) { perf.was = perf.ms; setQuality(perf.level + 1); perf.slow = 0; perf.check = 90; }
  }
  let raf = 0, last = 0, acc = 0;
  const draw = () => renderer.render(scene, camera);
  function loop(now) {
    raf = 0; if (dead || !game.on) return; raf = requestAnimationFrame(loop);
    let dt = Math.min(.1, (now - last) / 1000); watchSpeed(now - last); last = now; if (Math.abs(dt - 1 / 60) < .003) dt = 1 / 60;   // a 60 Hz screen: exactly one step a picture, no stutter
    if (duel) duelSteps(now, dt);
    else { if (game.paused && !game.redraw) return; game.redraw = false; acc = game.paused || game.hold ? 0 : acc + dt; while (acc >= 1 / 60) { acc -= 1 / 60; engine.tick(); } }
    if (game.on) { engine.apply(); frameCamera(); hud(); draw(); }
  }
  function run() { if (!raf && !dead) { last = performance.now(); acc = 0; raf = requestAnimationFrame(loop); } }

  // ================================================================ menus
  const pick = [FIGHTERS[opt.me] ? opt.me : 'avsha', null]; pick[1] = ORDER.filter(x => x !== pick[0])[(Math.random() * 3) | 0];
  let slot = 1, level = Math.max(0, Math.min(2, +(saved.get('fnr.play.level') ?? 1))), loud = saved.get('fnr.play.sound') !== '0', want = null; game.diff = level;
  const name = id => opt.name?.(id) || FIGHTERS[id].name;
  for (const id of ORDER) {
    const c = document.createElement('button'); c.type = 'button'; c.className = 'card'; c.dataset.id = id; c.innerHTML = `<span class="ini">${esc(name(id).slice(0, 1))}</span><b dir="auto">${esc(name(id))}</b><span class="tag"></span>`;
    c.onclick = () => { if (duel) { choose(id); return; } pick[slot] = id; slot = 1; drawPick(); }; $('roster').appendChild(c);
    open(`${G}faces/${id}.webp`, 'image/webp').then(u => { const im = new Image(); im.alt = ''; im.onload = () => c.querySelector('.ini').replaceWith(im); im.src = u; }).catch(() => { });
  }
  let mode = 'cpu';   // against the computer, or against another phone
  function drawPick() {
    const who = duel ? duel.picks : pick, tags = duel ? [0, 1].map(s => s === duel.slot ? t('gmYou') : duel.name) : [t('gmYou'), t('gmCpu')], meeting = mode === 'duel' && !duel;
    for (const c of $('roster').children) { const one = who[0] === c.dataset.id, two = who[1] === c.dataset.id; c.classList.toggle('one', one); c.classList.toggle('two', two); c.querySelector('.tag').innerHTML = (one ? `<i class="p1">${esc(tags[0])}</i>` : '') + (two ? `<i class="p2">${esc(tags[1])}</i>` : ''); }
    for (const b of $('mode').children) { b.setAttribute('aria-pressed', String(b.dataset.m === mode)); b.disabled = !!duel; }
    $('roster').hidden = meeting; $('meet').hidden = !meeting; $('footCpu').hidden = mode !== 'cpu'; $('footDuel').hidden = !duel; if (meeting) drawMeet(); if (duel) drawLobby();
    for (const s of [0, 1]) { const b = $(`slot${s + 1}`); b.innerHTML = `<small>${esc(t(s ? 'gmPickOpp' : 'gmPickYou'))}</small><span dir="auto">${esc(name(pick[s]))}</span>`; b.setAttribute('aria-pressed', String(slot === s)); }
    for (const b of $('diff').children) b.setAttribute('aria-pressed', String(+b.dataset.d === level));
    for (const b of root.querySelectorAll('.snd')) { b.textContent = t(loud ? 'gmSndOff' : 'gmSndOn'); }
  }
  $('slot1').onclick = () => { slot = 0; drawPick(); }; $('slot2').onclick = () => { slot = 1; drawPick(); };
  for (const b of $('diff').children) b.onclick = () => { level = game.diff = +b.dataset.d; saved.set('fnr.play.level', level); drawPick(); };
  for (const b of root.querySelectorAll('.snd')) b.onclick = () => { loud = !loud; saved.set('fnr.play.sound', loud ? '1' : '0'); if (want) sound.set(loud).then(again => { if (loud) for (const f of Object.values(films)) if (f.snd && !f.sound) sound.clip(f.snd).then(x => { f.sound = x; }); if (loud && game.on && !game.paused) sound.room(ROOM); if (game.paused) sound.pause(true); }); drawPick(); };
  const show = id => { for (const s of ['select', 'over', 'pause']) $(s).hidden = s !== id; $('again').disabled = false; $('again').textContent = t('gmAgain'); $('overNote').textContent = ''; $('hud').hidden = $('pad').hidden = !game.on; };
  const loading = (text, k, back) => { const l = $('load'); l.hidden = !text; l.querySelector('p').textContent = text || ''; l.querySelector('i').style.transform = `scaleX(${k || 0})`; l.querySelector('.meter').hidden = !!back; $('loadBack').hidden = !back; };
  $('loadBack').onclick = () => loading('');
  // whoever will surely fight is fetched while the menu is still open
  engine.loadMoves().catch(() => { }); engine.loadGltf(pick[0]).catch(() => { });
  async function enter(a, b, cpu) { for (const f of game.p) engine.dropBody(f.body); game.p = []; const one = await engine.fighter(0, a, false), two = await engine.fighter(1, b, cpu); if (dead) return false; game.p = [one, two]; return true; }
  $('go').onclick = async () => {
    opt.onFight?.(); want = true; const snd = loud ? sound.set(true).catch(() => { }) : null; let k = 0, going = true; const part = p => Promise.resolve(p).then(x => { if (going) loading(t('gmLoading'), ++k / 5); return x; });
    loading(t('gmLoading'), .04);
    try {
      build(); const [a, b] = pick;
      await Promise.all([part(engine.loadGltf(a)), part(engine.loadGltf(b)), part(setStage(FIGHTERS[b].stage)), part(snd), part(engine.loadMoves())]); if (dead) return;   // the computer's fighter is at home
      if (!await enter(a, b, true)) return;
      fetchFilm(a, b); fetchFilm(b, a);
    } catch (e) { going = false; console.warn('game:', e); if (!dead) loading(t(saved.get('fnr.look') ? 'gmFail' : 'gmLocked'), 0, true); return; }
    loading(''); begin();
  };
  function begin(seed) { held.clear(); pressed.clear(); engine.startMatch(typeof seed === 'number' ? seed : undefined); game.diff = level; drawRounds(); $('pop').style.opacity = 0; $('hint').textContent = ''; show(null); sound.pause(false); sound.room(ROOM); run(); }
  function matchOver() {
    if (duel) { duel.phase = 'over'; const L = duel.lock; for (let i = 1; i < 30; i++) setTimeout(() => { if (duel?.lock === L && duel.phase === 'over') L.send(performance.now()); }, i * 50); }   // the other phone still needs the last presses
    game.on = false; say(''); sound.room(0); const w = game.wins[0] > game.wins[1] ? 0 : 1, stars = game.marks[w].filter(m => m === '★').length;
    $('overTitle').textContent = t(w === mine() ? 'gmWin' : 'gmLose'); $('overSub').textContent = t('gmScore', duel && game.p[0].id === game.p[1].id ? (w === duel.slot ? t('gmYou') : duel.name) : name(game.p[w].id), game.wins[w], game.wins[1 - w], stars); show('over');
  }
  $('again').onclick = () => duel ? again() : begin(); $('back').onclick = () => { if (duel) { duel.link.say({ k: 'lobby' }); lobby(); return; } drawPick(); show('select'); };
  $('exit').onclick = () => opt.onExit(); root.querySelector('#over .exit').onclick = () => opt.onExit();
  const cap = b => `<span class="k ${b[1] === 'p' || b === 'P' ? 'p' : 'kk'}">${b.toUpperCase()}</span>`, keyOf = (cls, label) => `<span class="k ${cls}">${esc(label)}</span>`;
  function drawMoves(id) {
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', String(b.dataset.id === id));
    const F = FIGHTERS[id], T = THROWS[id], sp = F.moves.find(m => m.motion), inp = m => `${m.motion ? [...m.motion].map(d => ARROW[d]).join(' ') + ' + ' : m.dir ? ARROW[m.dir] + ' + ' : ''}${cap(m.btn)}`, row = (text, input, cls) => `<li class="${cls || ''}"><span>${esc(text)}</span><span class="in">${input}</span></li>`;
    $('moves').innerHTML = [row(t('gmMvSuper', F.super, SUPER_HP), keyOf('su', t('gmSuper')), 'wide su'), row(t('gmMvSpecial', sp.name), inp(sp), 'wide'),
      ...F.moves.filter(m => !m.motion).map(m => row(m.name + (m.over?.hits ? ' · ' + t('gmMvHits', m.over.hits.length) : ''), inp(m))), ...SHARED_MOVES.map(m => row(t('gmMvSweep', m.name), inp(m))), ...AIR_MOVES.map(m => row(m.name, `↑ ${cap(m.btn)}`)),
      row(T.name, keyOf('g', t('gmGrab'))), row(t('gmMvEscape'), keyOf('g', t('gmGrab'))), row(T.counter.name, keyOf('c', t('gmCounter'))), row(t('gmMvGuard'), '←'), row(t('gmMvGuardLow'), '↙'), row(t('gmMvDash'), '→ → / ← ←')].join('');
  }
  for (const id of ORDER) { const b = document.createElement('button'); b.type = 'button'; b.className = 'line'; b.dir = 'auto'; b.textContent = name(id); b.dataset.id = id; b.onclick = () => drawMoves(id); $('tabs').appendChild(b); }
  function openPause(id, title, resume, quit) { drawMoves(id); $('pauseTitle').textContent = title; $('resume').textContent = resume; $('quit').hidden = !quit; $('pause').hidden = false; }
  function closePause() { $('pause').hidden = true; if (duel) { if (duel.held.me) { duel.held.me = false; duel.link.say({ k: 'resume' }); sound.pause(false); } return; } if (game.on && game.paused) { game.paused = false; sound.pause(false); last = performance.now(); } }
  function togglePause() { if (!game.on) return; if (duel) { if (duel.held.me) { closePause(); return; } duel.held.me = true; duel.link.say({ k: 'pause' }); held.clear(); pressed.clear(); sound.pause(true); openPause(duel.picks[duel.slot], t('gmPause'), t('gmResume'), true); $('quit').textContent = t('gmLeave'); return; } $('quit').textContent = t('gmQuit'); if (game.paused) { closePause(); return; } held.clear(); pressed.clear(); game.paused = true; sound.pause(true); openPause(game.p[0].id, t('gmPause'), t('gmResume'), true); }
  $('pauseBtn').onclick = togglePause; $('resume').onclick = closePause;
  $('movesBtn').onclick = () => openPause(pick[0], t('gmMoves'), t('gmBack'), false);
  $('quit').onclick = () => { if (duel) { leave(); return; } if (showing) showing.end(true); game.on = false; game.paused = false; say(''); sound.pause(false); sound.room(0); drawPick(); show('select'); };

  // ================================================================ two phones
  // Finding each other (opt.duels: the crew's invitations), choosing a fighter each, and the fight that both run.
  const db = opt.duels, who = pid => opt.name?.(pid) || pid; let meeting = null, calls = [], stopCalls = null, meetErr = '', joining = ''; const seenCalls = new Set();
  for (const b of $('mode').children) b.onclick = () => { if (duel || mode === b.dataset.m) return; mode = b.dataset.m; meetErr = ''; if (mode === 'cpu') stopMeeting(); drawPick(); };
  if (db) stopCalls = db.watchAll(l => { calls = l; if (mode === 'duel' && !duel && !meeting) drawPick(); else if (mode === 'cpu' && l.length && !duel && !seenCalls.has(l[0].id)) { seenCalls.add(l[0].id); notice(t('gmWants', who(l[0].by)), t('gmTake'), t('gmKeep'), () => { $('notice').hidden = true; if (game.on) $('quit').click(); mode = 'duel'; take(l[0]); }); } });
  on(window, 'pagehide', () => stopMeeting());
  function stopMeeting() { meeting?.end(); meeting = null; joining = ''; }
  function drawMeet() {
    const m = $('meet'), note = k => `<p>${esc(t(k))}</p>`, err = meetErr ? `<p class="err" role="alert">${esc(t(meetErr))}</p>` : '';
    if (!db || !db.me) { m.innerHTML = `<h2>${esc(t('gmDuelH'))}</h2>${note(db ? 'gmNeedMe' : 'gmDuelOff')}`; return; }
    if (joining) m.innerHTML = `<h2 class="pulse">${esc(t('gmConnecting', joining))}</h2><button type="button" class="line" id="mCancel">${esc(t('gmCancel'))}</button>`;
    else if (meeting) m.innerHTML = `<h2 class="pulse">${esc(t('gmWaiting'))}</h2>${note('gmWaitNote')}<button type="button" class="line" id="mCancel">${esc(t('gmCancel'))}</button>`;
    else m.innerHTML = `<h2>${esc(t('gmDuelH'))}</h2>${err || note('gmDuelNote')}${calls.length ? `<ul>${calls.map((c, i) => `<li><span>${esc(t('gmWants', who(c.by)))}</span><button type="button" class="big" data-i="${i}"${c.v === NET ? '' : ' disabled'}>${esc(t('gmTake'))}</button></li>`).join('')}</ul>${calls.some(c => c.v !== NET) ? note('gmOldVersion') : ''}` : ''}<button type="button" class="${calls.length ? 'line' : 'big'}" id="mCall">${esc(t('gmLook'))}</button>`;
    m.querySelector('#mCall')?.addEventListener('click', look); m.querySelector('#mCancel')?.addEventListener('click', () => { stopMeeting(); drawPick(); }); for (const b of m.querySelectorAll('[data-i]')) b.onclick = () => take(calls[+b.dataset.i]);
  }
  function look() {
    opt.onFight?.(); wake(); meetErr = ''; const m = meeting = new Meeting(db); drawPick();
    m.host(pid => { joining = pid ? who(pid) : ''; drawPick(); }).then(r => { if (r && meeting === m) meet(r); }).catch(() => { if (meeting === m) { stopMeeting(); meetErr = 'gmNoConn'; drawPick(); } });
  }
  function take(c) {
    opt.onFight?.(); wake(); meetErr = ''; const m = meeting = new Meeting(db); joining = who(c.by); mode = 'duel'; show('select'); drawPick();
    m.join(c).then(r => { if (meeting === m) meet(r); else r.link.close(); }).catch(e => { if (meeting !== m) return; stopMeeting(); meetErr = e.message === 'taken' || e.message === 'gone' ? 'gmTaken' : 'gmNoConn'; drawPick(); });
  }
  function wake() { want = true; if (loud) sound.set(true).catch(() => { }); }   // a browser starts sound only from a tap
  function meet({ link, slot, other }) {
    meeting = null; joining = ''; meetErr = ''; buzz([60, 40, 60]);
    duel = { link, slot, name: who(other), lock: new Lockstep(link, slot), picks: [null, null], set: [false, false], loaded: [null, null], again: [false, false], held: { me: false, them: false, away: false }, count: 0, films: false, fix: null, resend: false, phase: 'lobby' };
    duel.picks[slot] = pick[0]; duel.lock.ondiff = () => { if (slot === 0) duel.resend = true; else link.say({ k: 'diff' }); };
    link.onlost = () => parted('gmLost'); link.listen(hear); link.say({ k: 'pick', f: pick[0] }); link.measure(); lobby();
  }
  function lobby() { duel.phase = 'lobby'; duel.set = [false, false]; duel.loaded = [null, null]; duel.again = [false, false]; game.on = false; say(''); sound.room(0); loading(''); $('notice').hidden = true; show('select'); drawPick(); }
  function choose(id) { if (duel.phase !== 'lobby' || duel.set[duel.slot]) return; duel.picks[duel.slot] = pick[0] = id; duel.link.say({ k: 'pick', f: id }); drawPick(); engine.loadGltf(id).catch(() => { }); }
  function drawLobby() {
    const o = 1 - duel.slot, mineSet = duel.set[duel.slot]; $('other').innerHTML = `<span dir="auto">${esc(duel.name)}</span><small>${esc(t(duel.set[o] ? 'gmOtherReady' : 'gmOtherPicks'))}</small>`;
    const b = $('set'); b.textContent = t(mineSet ? 'gmNotReady' : 'gmReady'); b.onclick = () => { opt.onFight?.(); wake(); duel.set[duel.slot] = !duel.set[duel.slot]; duel.link.say({ k: 'set', v: duel.set[duel.slot] }); drawPick(); bothSet(); };
  }
  // both are ready: each phone gets everything the fight needs, the films included, so that nobody has to wait later
  async function bothSet() {
    const d = duel; if (!d || d.phase !== 'lobby' || !d.set[0] || !d.set[1]) return; d.phase = 'load'; const [a, b] = d.picks; let k = 0; const part = p => Promise.resolve(p).then(x => { if (duel === d) loading(t('gmLoading'), ++k / 5); return x; }); loading(t('gmLoading'), .04);
    try {
      build(); const [, , , , films] = await Promise.all([part(engine.loadGltf(a)), part(engine.loadGltf(b)), part(setStage(FIGHTERS[d.picks[1 - d.count % 2]].stage)), part(engine.loadMoves()), part(Promise.race([Promise.all([fetchFilm(a, b), fetchFilm(b, a)]), new Promise(r => setTimeout(() => r([false]), 20e3))]))]);
      if (dead || duel !== d || !await enter(a, b, false)) return; d.loaded[d.slot] = { films: films.every(Boolean) }; d.link.say({ k: 'loaded', films: films.every(Boolean) }); loading(t('gmHold', d.name), 1); bothLoaded();
    } catch (e) { console.warn('game:', e); if (duel === d) { d.link.say({ k: 'bye' }); drop(); loading(t(saved.get('fnr.look') ? 'gmFail' : 'gmLocked'), 0, true); } }
  }
  function bothLoaded() { const d = duel; if (d.slot === 0 && d.phase === 'load' && d.loaded[0] && d.loaded[1]) start(); }
  // the one who was waiting says when: a number that both matches grow from
  function start() { const d = duel, m = { k: 'go', seed: (Math.random() * 65536) | 0, gen: (d.lock.gen + 1) % 250, films: d.loaded[0].films && d.loaded[1].films }; d.link.say(m); go(m); }
  function go(m) { const d = duel; d.phase = 'fight'; d.films = m.films; d.count++; d.again = [false, false]; d.fix = null; d.resend = false; d.lock.start(m.gen); game.sync = true; loading(''); begin(m.seed); d.lock.sample(raw); acc = 0; }
  function again() { const d = duel; d.again[d.slot] = true; d.link.say({ k: 'again' }); $('again').disabled = true; $('overNote').textContent = t('gmAsked'); bothAgain(); }
  function bothAgain() { const d = duel; if (d.again[0] && d.again[1] && d.slot === 0) start(); }
  // one picture's worth of steps. A step is taken only when both phones' presses for it are here.
  function duelSteps(now, dt) {
    const d = duel, L = d.lock, stopped = d.held.me || d.held.them || d.held.away; acc = stopped ? 0 : Math.min(acc + dt, 4 / 60);
    if (d.fix && L.n >= d.fix.n) {   // the two had drifted apart: take over the other's fight, and catch up with what was pressed since
      const to = L.n; engine.load(d.fix.s); L.n = d.fix.n; d.fix = null; mute = true; while (L.n < to) { engine.tick(); L.done(); } mute = false; L.sums.clear();
    }
    while (acc >= 1 / 60) {
      if (L.skip > 0) { L.skip--; acc -= 1 / 60; continue; } if (!L.ready) break;
      acc -= 1 / 60; engine.tick(); L.done((L.n + 1) % 20 === 0 ? engine.sum() : undefined); if (duel !== d || !game.on) return; L.sample(raw);
    }
    if (d.resend) { const s = engine.save(); if (s) { d.resend = false; L.sums.clear(); d.link.say({ k: 'state', n: L.n, s }); } }
    L.beat(now, acc >= 1 / 60);
    const wait = L.stuck && now - L.stuck > 500; if (wait !== !!d.waiting) { d.waiting = wait; if (!stopped) hold(wait ? t('gmHold', d.name) : ''); }
  }
  // a bar over the fight while the other phone holds it up
  function hold(text) { if (!text) { $('notice').hidden = true; return; } notice(text, t('gmLeave'), null, leave); }
  function hear(m) {
    const d = duel, o = 1 - (d?.slot ?? 0); if (!d) return;
    if (m.k === 'pick') { if (FIGHTERS[m.f]) { d.picks[o] = m.f; engine.loadGltf(m.f).catch(() => { }); if (d.phase === 'lobby') drawPick(); } }
    else if (m.k === 'set') { d.set[o] = !!m.v; if (d.phase === 'lobby') drawPick(); bothSet(); }
    else if (m.k === 'loaded') { d.loaded[o] = { films: !!m.films }; bothLoaded(); }
    else if (m.k === 'go') go(m);
    else if (m.k === 'again') { d.again[o] = true; if (!d.again[d.slot]) { $('overNote').textContent = t('gmWantsAgain', d.name); buzz(40); } bothAgain(); }
    else if (m.k === 'lobby') lobby();
    else if (m.k === 'pause' || m.k === 'resume') { d.held.them = m.k === 'pause'; hold(d.held.them && game.on ? t('gmOtherPaused', d.name) : ''); }
    else if (m.k === 'away' || m.k === 'back') { d.held.away = m.k === 'away'; d.link.patience = d.held.away ? 60e3 : 7e3; if (game.on) hold(d.held.away ? t('gmHold', d.name) : d.held.them ? t('gmOtherPaused', d.name) : ''); }
    else if (m.k === 'diff') d.resend = true;
    else if (m.k === 'state') d.fix = m;
    else if (m.k === 'bye') parted('gmLeft');
  }
  function drop() { const d = duel; if (!d) return; duel = null; game.sync = false; game.on = false; d.link.onlost = null; d.link.close(); showing?.end(true); say(''); sound.pause(false); sound.room(0); $('notice').hidden = true; $('pause').hidden = true; }
  function leave() { duel?.link.say({ k: 'bye' }); drop(); drawPick(); show('select'); }
  // the other one is gone, for whatever reason
  function parted(why) { const d = duel; if (!d) return; const text = t(why, d.name); drop(); loading(''); drawPick(); show('select'); notice(text, t('gmOk'), null, () => { $('notice').hidden = true; }); }
  function notice(text, yes, no, f) {
    const n = $('notice'); n.innerHTML = `<div role="alert"><span>${esc(text)}</span><button type="button">${esc(yes)}</button>${no ? `<button type="button">${esc(no)}</button>` : ''}</div>`; n.hidden = false; const [a, b] = n.querySelectorAll('button'); a.onclick = f; if (b) b.onclick = () => { n.hidden = true; };
  }
  drawPick(); if (opt.join && db) take(opt.join); else if (opt.mode === 'duel') { mode = 'duel'; drawPick(); }

  return {
    game, engine, get duel() { return duel; }, shot: () => { fx.draw(game.p); frameCamera(); hud(); draw(); return renderer.domElement; },   // for tests: game.hold = true, then engine.sim(n)
    // the phone's back button: a fight is paused first; true if that is what happened
    back() { if (game.on && !(duel ? duel.held.me : game.paused)) { togglePause(); return true; } if (!$('pause').hidden && !game.on) { $('pause').hidden = true; return true; } return false; },
    // the night wants something from this phone: the fight stops, and a bar says so. null: it has been seen to
    call(text, go, keep) {
      if (!text) { $('notice').hidden = true; return; } if (game.on && !(duel ? duel.held.me : game.paused)) togglePause(); buzz([90, 60, 90]); notice(text, go, keep, () => opt.onExit('night'));
    },
    dispose() {
      showing?.end(true); stopMeeting(); stopCalls?.(); if (duel) { duel.link.say({ k: 'bye' }); drop(); } dead = true; off.abort(); cancelAnimationFrame(raf); game.on = false; sound.dispose(); for (const f of Object.values(films)) if (f.url) URL.revokeObjectURL(f.url);
      scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } }); scene.environment?.dispose();
      if (renderer) { renderer.dispose(); renderer.forceContextLoss(); } root.innerHTML = '';
    },
  };
}
