// My Little Promise Land — core helpers, art loading and sound.
'use strict';
const G = window.G = {};
G.TS = 16;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function mkc(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- art atlas ----------
const AT = {};          // name -> [canvas, ...]
let ATMETA = null;
async function loadAtlas() {
  const [meta, img] = await Promise.all([
    fetch('art/atlas.json').then(r => r.json()),
    new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'art/atlas.png' })
  ]);
  ATMETA = meta.meta;
  for (const k in meta.frames) {
    const out = [];
    for (const [x, y, w, h, n] of meta.frames[k]) for (let i = 0; i < n; i++) {
      const c = mkc(w, h); c.getContext('2d').drawImage(img, x + i * w, y, w, h, 0, 0, w, h); out.push(c);
    }
    AT[k] = out;
  }
}
// tint a canvas (multiply + add), returns new canvas
function tintCanvas(src, mul, add = [0, 0, 0]) {
  const c = mkc(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; for (let k = 0; k < 3; k++) a[i + k] = clamp(a[i + k] * mul[k] + add[k], 0, 255) }
  g.putImageData(d, 0, 0); return c;
}
const iconCache = {};
function iconURL(name) {
  if (iconCache[name]) return iconCache[name];
  const s = AT[name] && AT[name][0]; if (!s) return '';
  const big = Math.max(16, s.width, s.height), k = s.width <= 8 && s.height <= 8 ? 2 : 1, c = mkc(big, big); c.getContext('2d').drawImage(s, Math.round(big / 2 - s.width * k / 2), Math.round(big / 2 - s.height * k / 2), s.width * k, s.height * k);
  return iconCache[name] = c.toDataURL();
}

// ---------- sound (tiny synth, no files) ----------
let AC = null;
function ensureAudio() { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume() } catch (e) { } }
function tone(f, d = .1, type = 'sine', v = .06, delay = 0, f2) {
  if (!AC || (G.state && G.state.opts && !G.state.opts.sound)) return;
  try {
    const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + .02);
  } catch (e) { }
}
function noise(d = .1, v = .08, hp = 800, delay = 0) {
  if (!AC || (G.state && G.state.opts && !G.state.opts.sound)) return;
  try {
    const t = AC.currentTime + delay, n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = AC.createGain(); g.gain.value = v; s.connect(f); f.connect(g); g.connect(AC.destination); s.start(t);
  } catch (e) { }
}
const sfx = {
  chop: () => { noise(.1, .14, 400); tone(160, .08, 'square', .03, 0, 110) },
  rock: () => { noise(.07, .14, 2400); tone(700, .05, 'square', .02) },
  swish: () => noise(.12, .06, 3000),
  miss: () => noise(.08, .04, 1500),
  fall: () => { noise(.5, .12, 200); tone(90, .4, 'sine', .08, .1, 50) },
  pop: () => tone(880, .06, 'square', .025, 0, 1320),
  pick: () => { tone(1046, .05, 'square', .02); tone(1568, .06, 'square', .02, .05) },
  tap: () => tone(660, .04, 'square', .02),
  no: () => tone(220, .12, 'square', .03, 0, 180),
  sleep: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, .5, 'sine', .04, i * .18)) },
  dig: () => { noise(.12, .12, 250); tone(120, .08, 'triangle', .04, 0, 80) },
  water: () => { noise(.25, .05, 2600); tone(1500, .06, 'sine', .015, .05, 1200) },
  splash: () => { noise(.35, .1, 900); tone(500, .2, 'sine', .03, 0, 250) },
  plant: () => { tone(520, .06, 'triangle', .03); tone(780, .08, 'triangle', .025, .06) },
  thunder: () => { noise(1.8, .22, 30); noise(.25, .18, 60); tone(55, 1.6, 'sine', .09, 0, 32); tone(70, .9, 'triangle', .05, .15, 40) },
  bird: () => { const b = rnd(2200, 3000); tone(b, .07, 'sine', .015, 0, b * 1.3); tone(b * 1.1, .06, 'sine', .012, .1, b * 1.4) },
};

// ---------- Zombieland sounds ----------
Object.assign(sfx, {
  gate: () => { tone(300, .08, 'square', .025, 0, 220); noise(.06, .05, 1200, .05) },
  heal: () => { [660, 880, 1100].forEach((f, i) => tone(f, .12, 'triangle', .03, i * .07)) },
  eat: () => { noise(.06, .08, 1800); noise(.06, .08, 1800, .12); tone(500, .08, 'triangle', .02, .2, 700) },
  build: () => { noise(.08, .14, 600); tone(200, .06, 'square', .03, 0, 140); noise(.06, .1, 900, .12) },
  loot: () => { noise(.15, .12, 700); tone(880, .06, 'square', .02, .1); tone(1320, .08, 'square', .02, .16) },
  groan: (v = .4) => { const f = rnd(70, 95); tone(f, .9, 'sawtooth', .035 * v * 2, 0, f * .7); tone(f * 1.5, .7, 'sine', .02 * v * 2, .1, f) },
  horde: () => { sfx.groan(1); sfx.groan(.8); tone(110, 1.2, 'sawtooth', .04, .3, 70); tone(55, 1.5, 'sine', .08, 0, 40) },
  win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, .2, 'triangle', .04, i * .09)) },
  morning: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, .35, 'sine', .035, i * .14)) },
  thud: () => { noise(.08, .12, 300); tone(90, .1, 'square', .03, 0, 60) },
  crash: () => { noise(.4, .2, 250); tone(70, .3, 'square', .05, 0, 40) },
  bonk: () => { tone(260, .07, 'square', .05, 0, 120); noise(.05, .12, 1500) },
  poof: () => { noise(.3, .1, 1200); tone(500, .25, 'sine', .03, 0, 1200) },
  hurt: () => { tone(330, .15, 'square', .05, 0, 160); noise(.1, .1, 800) },
  ko: () => { tone(300, .9, 'triangle', .06, 0, 80); noise(.6, .1, 200, .2) },
});
