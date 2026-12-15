// My Little Zombieland — the game: player, bat, zombies, building, crops, day & night, HUD, saving, main loop.
'use strict';
const SAVE_KEY = 'mlz_save_v1';
const DAY_START = 6 * 60, HORDE_AT = 21 * 60, EVENING = 18 * 60;
// crops grow in real time, even while the game is closed. Watering makes them grow twice as fast.
const CROPS = {
  radish: { n: 'Radish', pl: 'Radishes', min: 3, food: 18 },
  carrot: { n: 'Carrot', pl: 'Carrots', min: 6, food: 26 },
  cabbage: { n: 'Cabbage', pl: 'Cabbages', min: 15, food: 42 },
};
const BARREL_CAP = 6, BARREL_MIN = 2;   // a rain barrel holds 6 buckets and fills one every 2 minutes
const ITEMS = {
  bat: { n: 'Baseball Bat', icon: 'ic_bat', tool: 'bat', dmg: 1, d: 'Bonk zombies and clear weeds. Hold the button to keep swinging.' },
  nailbat: { n: 'Nail Bat', icon: 'ic_nailbat', tool: 'bat', dmg: 2, d: 'A bat with nails in it. Hits twice as hard.' },
  axe: { n: 'Axe', icon: 'ic_axe', tool: 'axe', d: 'Chops trees and stumps. Also picks up fences, gates, torches and barrels you have built.' },
  pick: { n: 'Pickaxe', icon: 'ic_pick', tool: 'pick', d: 'Breaks rocks and boulders for stone.' },
  hoe: { n: 'Hoe', icon: 'ic_hoe', tool: 'hoe', d: 'Digs up the ground so you can plant seeds.' },
  wood: { n: 'Wood', icon: 'ic_wood', d: 'For building fences and gates. Chop trees to get more.' },
  stone: { n: 'Stone', icon: 'ic_stone', d: 'For stone walls. Break rocks with the pickaxe.' },
  fiber: { n: 'Fiber', icon: 'ic_fiber', d: 'Plant fibers from weeds. Used for bandages and torches.' },
  scrap: { n: 'Scrap', icon: 'ic_scrap', d: 'Bits of metal from old crates and zombies. Used for better gear.' },
  water: { n: 'Water', icon: 'ic_water', water: 1, d: 'From your rain barrel. Pour it on a crop to make it grow twice as fast.' },
  bandage: { n: 'Bandage', icon: 'ic_bandage', heal: 30, d: 'Heals 30 health.' },
  fence: { n: 'Wood Fence', icon: 'ic_fence', put: { t: 'fence', hp: 12 }, d: 'Zombies have to break through it. Fences join up with their neighbors. Pick up with the axe.' },
  wall: { n: 'Stone Wall', icon: 'ic_wall', put: { t: 'sfence', hp: 30 }, d: 'Much tougher than a wood fence. Pick up with the axe.' },
  gate: { n: 'Gate', icon: 'ic_gate', put: { t: 'gate', hp: 16, open: false }, d: 'A door in your fence. Press the button beside it to open or close it.' },
  torch: { n: 'Torch', icon: 'ic_torch', put: { t: 'torch' }, d: 'Lights up the night around it.' },
  rainbarrel: { n: 'Rain Barrel', icon: 'ic_barrel', put: { t: 'barrel' }, d: `Fills with rainwater over time, even when you're away. Holds ${BARREL_CAP} buckets.` },
};
for (const k in CROPS) {
  const c = CROPS[k];
  ITEMS['seed_' + k] = { n: c.n + ' Seeds', icon: 'seed_' + k, seed: k, d: `Plant in dug soil. Ready in ${c.min} minutes (half that if watered), even while you're away.` };
  ITEMS[k] = { n: c.n, icon: 'item_' + k, food: c.food, d: `Eat it for ${c.food} food.` };
}
const RECIPES = [
  { id: 'fence', n: 2, need: { wood: 3 } },
  { id: 'gate', n: 1, need: { wood: 5 } },
  { id: 'wall', n: 2, need: { stone: 4 } },
  { id: 'torch', n: 1, need: { wood: 1, fiber: 2 } },
  { id: 'bandage', n: 1, need: { fiber: 4 } },
  { id: 'rainbarrel', n: 1, need: { wood: 8, scrap: 2 } },
  { id: 'nailbat', n: 1, need: { wood: 4, scrap: 6 }, once: 1 },
];
const GOALS = [
  ['Chop a tree with the axe for wood', () => state.stats.chopped >= 1],
  ['Build fences to fill the holes in your camp fence (Bag → Build)', () => campHoles() === 0],
  ['Dig soil with the hoe and plant seeds', () => state.stats.planted >= 1],
  ['Survive your first night', () => state.stats.nights >= 1],
  ['Collect water from your rain barrel', () => state.stats.water >= 1],
  ['Water a crop, then harvest it and eat it', () => state.stats.eaten >= 1],
  ['Bonk 10 zombies', () => state.stats.kills >= 10],
  ['Make a Nail Bat from scrap', () => !!state.nailbat],
  ['Build a Stone Wall', () => state.stats.walls >= 1],
  ['Survive 5 nights', () => state.stats.nights >= 5],
];
const INV_SIZE = 16, HOTBAR = 8, STACK = 99, CHEST_SIZE = 24;
const TOOL_ANIM = { bat: 'attack', axe: 'axe', pick: 'mining', hoe: 'dig' }, TOOL_SPEED = { dig: 24, attack: 22 };

let state = null, player = null, look = null, drops = [], parts = [], notes = [], falling = [], zombies = [], floats = [];
let GT = 0, paused = true, sleeping = false, mode = 'title';
const keys = {};
G.state = null;

function freshState(lk, seed) {
  const inv = new Array(INV_SIZE).fill(null);
  [['bat', 1], ['axe', 1], ['pick', 1], ['hoe', 1], ['seed_radish', 6], ['seed_carrot', 3]].forEach(([id, n], i) => inv[i] = { id, n });
  const chest = new Array(CHEST_SIZE).fill(null); chest[0] = { id: 'bandage', n: 1 };
  return { v: 1, look: lk, seed, day: 1, time: DAY_START, health: 100, food: 60, inv, chest, sel: 0, px: World.TENT.x + .5, py: World.TENT.y + 1.7, opts: { sound: true },
    horde: null, goal: 0, last: Date.now(), stats: { chopped: 0, rocks: 0, kills: 0, nights: 0, planted: 0, harvested: 0, eaten: 0, water: 0, walls: 0, built: 0, knockouts: 0 } };
}
const fmtTime = m => { m = m % 1440; let h = Math.floor(m / 60), mm = m % 60, am = h < 12; h = h % 12 || 12; return h + ':' + String(mm).padStart(2, '0') + (am ? ' am' : ' pm') };
const isNight = () => state.time >= HORDE_AT || state.time < DAY_START;

// ---------- inventory ----------
function addItem(id, n, keep) {
  const tool = ITEMS[id].tool;
  if (!tool) for (const s of state.inv) if (s && s.id === id && s.n < STACK) { const k = Math.min(n, STACK - s.n); s.n += k; n -= k; if (!n) return 0 }
  while (n > 0) { const i = state.inv.indexOf(null); if (i < 0) break; const k = tool ? 1 : Math.min(n, STACK); state.inv[i] = { id, n: k }; n -= k }
  if (n > 0 && !keep) { const c = state.chest; for (const s of c) if (s && s.id === id && s.n < STACK) { const k = Math.min(n, STACK - s.n); s.n += k; n -= k } if (n > 0 && c.indexOf(null) >= 0) { c[c.indexOf(null)] = { id, n }; n = 0 } bagFullToast(true); return 0 }
  return n;
}
const canTake = id => state.inv.includes(null) || (!ITEMS[id].tool && state.inv.some(s => s && s.id === id && s.n < STACK));
let bagFullT = 0; function bagFullToast(chest) { if (performance.now() - bagFullT > 4000) { bagFullT = performance.now(); toast(chest ? 'Bag full: the rest went in your crate.' : 'Your bag is full!'); sfx.no() } }
function count(id) { return state.inv.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0) }
function take(id, n) { for (let i = 0; i < state.inv.length && n > 0; i++) { const s = state.inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) state.inv[i] = null } } }
const selItem = () => state.inv[state.sel];
function useOne(slot) { const s = state.inv[slot]; s.n--; if (s.n <= 0) state.inv[slot] = null }

// ---------- messages ----------
function note(id, n) {
  const e = notes.find(q => q.id === id && q.t > 0);
  if (e) { e.n += n; e.t = 3; e.el.querySelector('b').textContent = '+' + e.n; e.el.classList.remove('in'); void e.el.offsetWidth; e.el.classList.add('in'); return }
  const el = document.createElement('div'); el.className = 'note in';
  el.innerHTML = `<img src="${iconURL(ITEMS[id].icon)}"><span>${ITEMS[id].n}</span><b>+${n}</b>`; $('#notes').appendChild(el);
  notes.push({ id, n, t: 3, el });
}
function toast(msg) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; $('#toasts').appendChild(el); setTimeout(() => el.remove(), 2800) }
function banner(txt, red) { const b = $('#banner'); b.textContent = txt; b.classList.toggle('red', !!red); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on') }
let dlgOpen = false;
function say(text, choices) {
  return new Promise(res => {
    dlgOpen = true; const d = $('#dialog'); d.querySelector('.dt').textContent = text; const ch = d.querySelector('.dch'); ch.innerHTML = '';
    const done = v => { dlgOpen = false; d.classList.remove('on'); res(v) };
    if (choices) choices.forEach(([lab, v]) => { const b = document.createElement('button'); b.className = 'btn' + (v ? '' : ' alt'); b.textContent = lab; b.onclick = e => { e.stopPropagation(); sfx.tap(); done(v) }; ch.appendChild(b) });
    d.onclick = () => { if (!choices) done(true) };
    d.classList.add('on');
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- player ----------
function mkPlayer(x, y) { return { x, y, dir: 's', side: 1, moving: false, at: 0, act: null, inv: 0, kx: 0, ky: 0 } }
function faceVec() { return { s: [0, 1], n: [0, -1], l: [-1, 0], r: [1, 0] }[player.dir] }
function facingCell() { const [dx, dy] = faceVec(); return [Math.floor(player.x + dx * .8), Math.floor(player.y - .25 + dy * .8)] }
function faceToward(x, y) { const vx = x + .5 - player.x, vy = y + .5 - player.y; if (Math.abs(vx) > Math.abs(vy)) { player.dir = vx < 0 ? 'l' : 'r'; player.side = vx < 0 ? -1 : 1 } else player.dir = vy < 0 ? 'n' : 's' }
const toolOk = (tool, o) => !!(o && OBJ[o.t] && (OBJ[o.t].tool === tool || (tool === 'axe' && OBJ[o.t].pickup)));
// the best thing to hit with this tool: what's in front first, then anything close by in that direction
function findTarget(tool) {
  const [fx, fy] = facingCell(), ok = (x, y) => { const r = World.owner(x, y); return r && toolOk(tool, r.o) ? r : null };
  const f = ok(fx, fy); if (f) return f;
  let best = null, bd = 1.45; const [dx, dy] = faceVec();
  for (let y = Math.floor(player.y) - 2; y <= Math.floor(player.y) + 1; y++) for (let x = Math.floor(player.x) - 2; x <= Math.floor(player.x) + 2; x++) {
    const r = ok(x, y); if (!r) continue; const vx = x + .5 - player.x, vy = y + .55 - player.y, d = Math.hypot(vx, vy);
    const ahead = (vx * dx + vy * dy) / (d || 1); if (ahead < .3) continue;
    const score = d - ahead * .45; if (d < 1.6 && score < bd) { bd = score; best = r }
  }
  return best;
}
function findCell(ok) {
  const [fx, fy] = facingCell(); if (ok(fx, fy)) return { x: fx, y: fy };
  let best = null, bd = 1.3; const [dx, dy] = faceVec();
  for (let y = Math.floor(player.y) - 2; y <= Math.floor(player.y) + 1; y++) for (let x = Math.floor(player.x) - 2; x <= Math.floor(player.x) + 2; x++) {
    if (!ok(x, y)) continue; const vx = x + .5 - player.x, vy = y + .55 - player.y, d = Math.hypot(vx, vy);
    const ahead = (vx * dx + vy * dy) / (d || 1); if (ahead < .3) continue;
    const score = d - ahead * .45; if (d < 1.5 && score < bd) { bd = score; best = { x, y } }
  }
  return best;
}
const wallHurt = o => isWall(o) && (o.hp === undefined ? OBJ[o.t].wall : o.hp) < OBJ[o.t].wall;
function interactTarget() {
  const [fx, fy] = facingCell(), s = selItem(), tool = s && ITEMS[s.id].tool;
  for (const [x, y] of [[fx, fy], [Math.floor(player.x), Math.floor(player.y - 1)]]) {
    const r = World.owner(x, y); if (!r) continue; const t = r.o.t;
    if (['tent', 'crate', 'campfire'].includes(t)) return r;
    if (t === 'barrel' && tool !== 'axe') return r;
    if (t === 'gate' && tool !== 'axe') return r;
    if (wallHurt(r.o) && tool !== 'axe' && tool !== 'pick') return r;
  }
  return null;
}
// zombies in reach of a swing, in front of you
function zombiesInReach() {
  const [dx, dy] = faceVec();
  return zombies.filter(z => { if (z.dead) return false; const vx = z.x - player.x, vy = (z.y - .3) - (player.y - .3), d = Math.hypot(vx, vy); return d < .6 || (d < 1.6 && (vx * dx + vy * dy) / d > .1) });
}
async function action() {
  if (GM === 'rounds') return rAction();
  if (player.act || dlgOpen || sleeping || paused || state.health <= 0) return;
  const s = selItem(), item = s && ITEMS[s.id];
  if (item && item.tool === 'bat' && zombiesInReach().length) return swing('bat');
  const it = interactTarget();
  if (it) {
    const t = it.o.t;
    if (t === 'tent') return tentAction();
    if (t === 'crate') return openChest();
    if (t === 'campfire') return say(state.stats.nights ? 'The campfire crackles. Zombies hate the light, but they hate fences more. Keep your fence fixed!' : 'The campfire crackles. When night falls, the zombies will come looking for you. Stay close to camp.');
    if (t === 'barrel') return collectWater(it.o);
    if (wallHurt(it.o) && (t !== 'gate' || count(t === 'sfence' ? 'stone' : 'wood'))) return repair(it);
    if (t === 'gate') { it.o.open = !it.o.open; sfx.gate(); FF.dirty = 1; save(); return }
  }
  const hv = findCell(isReady); if (hv) { faceToward(hv.x, hv.y); return harvest(hv) }
  if (!item) { sfx.no(); return }
  if (item.food) return eat(state.sel);
  if (item.heal) { if (state.health >= 100) { toast('You are already at full health.'); sfx.no(); return } state.health = Math.min(100, state.health + item.heal); useOne(state.sel); sfx.heal(); toast(`+${item.heal} health`); return }
  if (item.put) return placeItem(state.sel);
  if (item.seed) { const c = findCell(canPlant); if (c) { faceToward(c.x, c.y); plant(c, state.sel) } else { toast('Dig soil with the hoe first, then plant seeds in it.'); sfx.no() } return }
  if (item.water) { const c = findCell(needsWater); if (c) { faceToward(c.x, c.y); waterCrop(c, state.sel) } else { toast('Stand by a growing crop that hasn’t been watered yet.'); sfx.no() } return }
  if (item.tool) return swing(item.tool);
  sfx.no();
}
let batReady = 0;   // the bat can't be swung again until this time, however fast you tap
function swing(tool) {
  if (tool === 'bat' && (player.act || GT < batReady)) return;
  if (player.dir === 'l' || player.dir === 'r') player.side = player.dir === 'l' ? -1 : 1;
  let cell = null; if (tool === 'hoe') cell = findCell(canTill);
  const anim = TOOL_ANIM[tool], n = ATMETA.char.counts[anim];
  player.act = { anim, t: 0, dur: n / (TOOL_SPEED[anim] || 16), hitAt: tool === 'bat' ? .38 : .55, hit: false, tool, cell };
  if (tool === 'bat') { sfx.swish(); batReady = GT + player.act.dur + (GM === 'rounds' && state.inv[0] && state.inv[0].id === 'machete' ? .12 : .3) }
  if (tool === 'axe' || tool === 'pick' || tool === 'hoe') state.food = Math.max(0, state.food - .15);
}
function hit(tool, act) {
  if (tool === 'hoe') { if (act.cell && canTill(act.cell.x, act.cell.y)) till(act.cell); else sfx.miss(); return }
  if (tool === 'bat') {
    const zs = zombiesInReach(), dmg = GM === 'rounds' ? (state.inv[0] && state.inv[0].id === 'machete' ? 10 + R.round * 1.5 : 3 + Math.floor(R.round / 3)) * (R.meleeMul || 1) : ITEMS[selItem() ? selItem().id : 'bat'].dmg || 1;
    if (zs.length) { for (const z of zs) hurtZombie(z, dmg, true); return }
    if (GM === 'rounds') { if (R.map === 'bay' && bayDig()) return; if (curMap() && curMap().melee && curMap().melee()) return; sfx.miss(); return }
    const [dx, dy] = faceVec(), [fx, fy] = facingCell(); const cells = [[fx, fy], [fx + dy, fy + dx], [fx - dy, fy - dx]];
    const t = findTarget('bat'); if (t) cells.push([t.x, t.y]);
    const seen = new Set(); let any = false;
    for (const [x, y] of cells) { const r = World.owner(x, y), k = x + ',' + y; if (r && !seen.has(k) && toolOk('bat', r.o)) { seen.add(k); damage(r, 1); any = true } }
    if (!any) sfx.miss(); return;
  }
  const r = findTarget(tool); if (!r) { sfx.miss(); return }
  if (tool === 'axe' && OBJ[r.o.t].pickup) return pickUp(r);
  damage(r, 1);
}
function damage(r, dmg) {
  const { o, x, y } = r; if (o.hp === undefined || !o.hit) { o.hp = objHp(o); o.hit = 1 } o.hp -= dmg; o.shake = .25;
  const cx = x + .5, cy = y + .5;
  if (OBJ[o.t].tree) { sfx.chop(); leaves(cx, cy - 1.2, 6) } else if (o.t === 'stump' || o.t === 'twig') { sfx.chop(); chips(cx, cy, '#a0703f', 4) }
  else if (o.t === 'rock' || o.t === 'boulder') { sfx.rock(); chips(cx, cy, '#9a978f', 5) } else if (o.t === 'loot') { sfx.chop(); chips(cx, cy, '#a89a8a', 6) } else { sfx.swish(); chips(cx, cy, '#5aa83a', 6) }
  if (o.hp > 0) return;
  World.place(x, y, null); FF.dirty = 1;
  switch (o.t) {
    case 'oak': case 'olive': World.place(x, y, { t: 'stump' }); falling.push({ o, x, y, t: 0, side: player.x < cx ? 1 : -1 }); sfx.fall(); state.stats.chopped++; break;
    case 'stump': drop('wood', ri(2, 3), cx, cy); break;
    case 'twig': drop('wood', 1, cx, cy); break;
    case 'rock': drop('stone', o.v ? 1 : ri(2, 3), cx, cy); state.stats.rocks++; break;
    case 'boulder': drop('stone', ri(5, 8), cx, cy); state.stats.rocks++; break;
    case 'weed': if (Math.random() < .6) drop('fiber', 1, cx, cy); if (Math.random() < .06) drop('seed_radish', 1, cx, cy); break;
    case 'grass': if (Math.random() < .15) drop('fiber', 1, cx, cy); break;
    case 'loot': sfx.loot(); drop('scrap', ri(1, 2), cx, cy); if (Math.random() < .45) drop(Math.random() < .2 ? 'seed_cabbage' : pick(['seed_radish', 'seed_carrot']), ri(1, 3), cx, cy); if (Math.random() < .35) drop('wood', ri(1, 3), cx, cy); if (Math.random() < .15) drop('bandage', 1, cx, cy); break;
  }
}
function pickUp(r) {
  const { o, x, y } = r, id = OBJ[o.t].pickup;
  if (o.t === 'barrel' && barrelWater(o) >= 1) collectWater(o);
  if (World.objs.filter(q => q && q.t === 'barrel').length === 1 && o.t === 'barrel') { toast('Keep at least one rain barrel.'); sfx.no(); return }
  if (!canTake(id)) { bagFullToast(); return }
  World.place(x, y, null); FF.dirty = 1; addItem(id, 1); note(id, 1); sfx.chop(); chips(x + .5, y + .6, o.t === 'sfence' ? '#b4ac9f' : '#b86f50', 7); save();
}
function placeItem(slot) {
  const it = ITEMS[state.inv[slot].id], [x, y] = facingCell();
  if (!inb(x, y) || World.ground[idx(x, y)] === WATER || World.objs[idx(x, y)] || World.soil[idx(x, y)]) { toast('Face an empty spot to build there.'); sfx.no(); return }
  const overlap = (px, py) => px > x - .3 && px < x + 1.3 && py > y - .2 && py < y + 1.25;
  if (overlap(player.x, player.y)) { toast('Step back a little first.'); sfx.no(); return }
  if (zombies.some(z => !z.dead && overlap(z.x, z.y))) { toast('A zombie is in the way!'); sfx.no(); return }
  const o = Object.assign({}, it.put); if (o.t === 'barrel') { o.w = 0; o.lt = Date.now() }
  World.place(x, y, o); FF.dirty = 1; useOne(slot); sfx.build(); chips(x + .5, y + .7, '#b86f50', 5); state.stats.built++; if (o.t === 'sfence') state.stats.walls++; save();
}
function repair(r) {
  const mat = r.o.t === 'sfence' ? 'stone' : 'wood';
  if (!count(mat)) { toast(`You need 1 ${ITEMS[mat].n.toLowerCase()} to fix this.`); sfx.no(); return }
  take(mat, 1); r.o.hp = OBJ[r.o.t].wall; r.o.shake = .3; sfx.build(); chips(r.x + .5, r.y + .6, mat === 'stone' ? '#b4ac9f' : '#e4a672', 6); toast('Fixed!'); save();
}
function eat(slot) {
  const it = ITEMS[state.inv[slot].id];
  if (state.food >= 100) { toast('You’re full.'); sfx.no(); return }
  state.food = Math.min(100, state.food + it.food); state.health = Math.min(100, state.health + Math.round(it.food / 4)); useOne(slot); sfx.eat(); state.stats.eaten++; toast(`Yum! +${it.food} food`);
}

// ---------- tent, sleep, nights ----------
async function tentAction() {
  const zl = zombies.filter(z => !z.dead).length;
  if (state.time >= DAY_START && state.time < EVENING) { say('Your old tent. It’s too early to sleep — you can rest here once it gets dark.'); return }
  if (zl) { say('You can’t sleep with zombies around! Deal with them first.'); return }
  if (state.time >= EVENING && state.time < HORDE_AT) { say('Not yet. The horde comes at 9 pm. Get your fence ready and defend your camp first.'); return }
  if (state.horde && !state.horde.done) { say('More zombies are still coming tonight. Stay alert!'); return }
  const v = await say('Your tent. Sleep until morning?', [['Sleep', 1], ['Not yet', 0]]); if (v) goSleep();
}
async function goSleep() { if (sleeping) return; sleeping = true; sfx.sleep(); await fadeOut(); const kills = state.horde ? state.horde.killed : 0; nightEnd(); newDay(); await nightScreen(`Night ${state.day - 1} survived!`, `You fought off ${kills} zombie${kills === 1 ? '' : 's'}. Day ${state.day} begins.`); sleeping = false }
function nightEnd() { if (state.horde && state.horde.done) state.stats.nights++ }
function newDay() {
  state.day++; state.time = DAY_START; minuteAcc = 0; state.horde = null; zombies = []; roamT = 15;
  state.health = Math.min(100, state.health + 40);
  player.x = World.TENT.x + .5; player.y = World.TENT.y + 1.7; player.dir = 's'; player.act = null;
  save();
}
// dawn while you're still up: the zombies shuffle back into the woods
function dawn() {
  for (const z of zombies) if (!z.dead) { z.dead = 1; z.fade = 1; poof(z.x, z.y) }
  if (state.horde && state.horde.done) state.stats.nights++;
  state.day++; state.horde = null; roamT = 15; banner(`Day ${state.day}`); sfx.morning(); toast('The sun is up. The zombies shuffle back into the woods.'); save();
}
async function knockedOut() {
  if (sleeping) return; sleeping = true; player.act = null; sfx.ko(); await fadeOut();
  // you lose a share of what you're carrying (never your tools)
  const lost = {};
  state.inv.forEach((s, i) => { if (!s || ITEMS[s.id].tool) return; let k = Math.floor(s.n * .4); if (!k && Math.random() < .4) k = 1; if (!k) return; s.n -= k; lost[s.id] = (lost[s.id] || 0) + k; if (!s.n) state.inv[i] = null });
  drops = []; zombies = []; state.stats.knockouts++;
  if (state.horde && state.horde.done) state.stats.nights++;
  state.day++; state.time = DAY_START; minuteAcc = 0; state.horde = null; roamT = 20; state.health = 60; state.food = Math.max(state.food, 30);
  player.x = World.TENT.x + .5; player.y = World.TENT.y + 1.7; player.dir = 's'; player.inv = 0; save();
  const ids = Object.keys(lost);
  await nightScreen('You were knocked out…', ids.length ? 'You crawled back to your tent, but dropped some things on the way:' : 'You crawled back to your tent. Luckily you weren’t carrying much.', ids.map(id => ({ id, n: lost[id] })));
  sleeping = false;
}
const fadeOut = () => new Promise(r => { $('#fade').classList.add('on'); setTimeout(r, 900) });
function nightScreen(t1, t2, lostList) {
  return new Promise(async r => {
    const el = $('#night'), st = el.querySelector('.stars');
    if (!st.children.length) for (let k = 0; k < 60; k++) { const d = document.createElement('i'); d.style.left = (Math.random() * 100) + '%'; d.style.top = (Math.random() * 70) + '%'; d.style.animationDelay = (Math.random() * 3) + 's'; if (Math.random() < .2) d.className = 'big'; st.appendChild(d) }
    el.querySelector('.n1').textContent = t1; el.querySelector('.n2').textContent = t2;
    const box = el.querySelector('.n3'), go = $('#nGo'); box.innerHTML = ''; go.classList.remove('show');
    if (lostList && lostList.length) { const card = document.createElement('div'); card.className = 'report paper show'; card.innerHTML = '<div class="rt">Lost</div><div class="lostrow">' + lostList.map(q => `<span title="${ITEMS[q.id].n}"><img src="${iconURL(ITEMS[q.id].icon)}"><b>−${q.n}</b></span>`).join('') + '</div>'; box.appendChild(card) }
    const sv = document.createElement('div'); sv.className = 'saved'; sv.textContent = 'Your camp has been saved.'; box.appendChild(sv);
    el.classList.add('on'); await wait(700); go.classList.add('show');
    go.onclick = () => { sfx.tap(); el.classList.remove('on'); $('#fade').classList.remove('on'); snapCam(); banner(`Day ${state.day}`); sfx.morning(); r() };
  });
}

// ---------- time ----------
let minuteAcc = 0, roamT = 40;
function tickTime(dt) {
  minuteAcc += dt; const step = isNight() ? 4.5 : 7;   // nights pass a bit faster
  while (minuteAcc >= step) {
    minuteAcc -= step; const before = state.time; state.time += 10; if (state.time >= 1440) state.time -= 1440;
    state.food = Math.max(0, state.food - .45);
    if (state.food <= 0) { state.health -= 1; if (Math.random() < .2) toast('You’re starving! Eat something.') } else if (state.food > 60 && state.health < 100) state.health = Math.min(100, state.health + .5);
    if (before < EVENING && state.time >= EVENING) toast('The sun is setting. The horde comes at 9 pm!');
    if (before < 20 * 60 + 30 && state.time >= 20 * 60 + 30) { toast('You hear groaning in the woods…'); sfx.groan(.6) }
    if (before < HORDE_AT && state.time >= HORDE_AT) startHorde();
    if (before < DAY_START && state.time >= DAY_START) dawn();
  }
}

// ================= zombies =================
// Zombies are the same little people, recolored: green skin, torn and faded clothes.
const ZLOOKS = [];
let ZFR = [], ZFRR = [];
function makeZombies() {
  const zs = [[[150, 196, 122], [118, 162, 98], [88, 128, 76]], [[170, 190, 130], [136, 156, 104], [104, 122, 82]], [[136, 180, 140], [104, 146, 112], [78, 112, 88]]];
  const shirts = [[[150, 140, 116], [110, 100, 82]], [[150, 84, 84], [108, 58, 62]], [[90, 116, 140], [62, 80, 100]], [[118, 134, 88], [82, 96, 60]], [[140, 110, 150], [98, 74, 108]]];
  const pants = [[[80, 74, 66], [56, 52, 46]], [[60, 70, 96], [42, 48, 68]], [[110, 96, 76], [80, 68, 52]]];
  const hairs = ['short', 'mop', 'spikey', 'long', 'bowl'];
  // same color rules as the character creator, with zombie colors
  const bodyZ = (sk, sh, pa) => (r, g, b) => {
    if (r < 40 && g < 40 && b < 50) return null;
    if (r >= 180 && g >= 95 && g <= 190 && b >= 70 && b <= 140 && r - b >= 60) { const l = lumOf(r, g, b); return l >= 175 ? sk[0] : l >= 138 ? sk[1] : sk[2] }
    if (r >= 150 && g < 70 && b < 85) return r >= 200 ? sh[0] : sh[1];
    if (b > r + 25 && r < 70 && b < 120) return lumOf(r, g, b) >= 58 ? pa[0] : pa[1];
    return null;
  };
  const hairZ = (style, hc, sk) => { const ramp = hairRamp(style); return (r, g, b) => { if (r < 40 && g < 40 && b < 50) return null; if (r === 232 && g === 172) return sk[0]; const k = ramp.get((r << 16) | (g << 8) | b); return k === undefined ? null : hc[k] } };
  for (let v = 0; v < 6; v++) {
    const lk = { hair: hairs[v % hairs.length] }, sk = zs[v % zs.length];
    const bf = bodyZ(sk, shirts[v % shirts.length], pants[v % pants.length]), hf = hairZ(lk.hair, LOOK.hairCols[[0, 6, 1, 2, 6, 0][v]], sk), fr = {}, rr = mulberry(v * 31 + 7);
    for (const anim of ['walk', 'walk_n', 'walk_s', 'idle', 'idle_n', 'idle_s']) {
      fr[anim] = AT['ch_body_' + anim].map((b, i) => {
        const c = mkc(b.width, b.height), g = c.getContext('2d'); g.drawImage(recolor(b, bf), 0, 0);
        const hair = AT['ch_hair_' + lk.hair + '_' + anim]; if (hair && hair[i]) g.drawImage(recolor(hair[i], hf), 0, 0);
        // a couple of rips in the clothes, the same on every frame
        const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
        for (let k = 0; k < a.length; k += 4) { if (!a[k + 3]) continue; const px = (k / 4) % c.width, py = Math.floor(k / 4 / c.width); if (hash(px * 3 + v, py * 5) < .07 && a[k] + a[k + 1] + a[k + 2] > 150) { a[k] *= .55; a[k + 1] *= .55; a[k + 2] *= .5 } }
        g.putImageData(d, 0, 0); return c;
      });
    }
    ZFR.push(fr); ZLOOKS.push(lk); void rr;
    const fr2 = {}; for (const a in fr) fr2[a] = fr[a].map(c => tintCanvas(c, [1.15, .8, .75], [18, 0, 0])); ZFRR.push(fr2);
  }
}
const whiteC = new WeakMap(), frostC = new WeakMap();   // frozen zombies turn icy blue
const whiteOf = c => { let w = whiteC.get(c); if (!w) { w = tintCanvas(c, [0, 0, 0], [255, 255, 255]); whiteC.set(c, w) } return w };

// --- path-finding: a distance map toward the player, where breaking a fence counts as a long way round ---
const FF = { field: null, t: 0, dirty: 1, tx: -1, ty: -1 };
function zCost(x, y) {
  if (!inb(x, y) || World.ground[idx(x, y)] === WATER) return Infinity;
  const o = World.objs[idx(x, y)]; if (!o) return 1;
  if (o.t === 'gate' && o.open) return 1;
  if (o.t === 'win' && o.hp <= 0) return 1;   // an empty window frame: climb right through
  if (isWall(o)) return 5 + (o.hp === undefined ? OBJ[o.t].wall : o.hp) * .6;
  if (OBJ[o.t] && OBJ[o.t].solid) return Infinity; return 1;
}
function buildField(tx, ty) {
  const N = W * H, dist = new Float64Array(N).fill(Infinity), heap = [];   // 64-bit: a 32-bit array rounds and makes the stale-entry check skip real ones
  const push = (d, i) => { heap.push([d, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break;[heap[m], heap[k]] = [heap[k], heap[m]]; k = m } } return top };
  const costs = new Float32Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) costs[idx(x, y)] = zCost(x, y);
  const s = idx(clamp(tx, 0, W - 1), clamp(ty, 0, H - 1)); dist[s] = 0; push(0, s);
  while (heap.length) {
    const [d, i] = pop(); if (d > dist[i]) continue; const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const ni = idx(nx, ny), c = costs[ni]; if (c === Infinity) continue;
      if (dx && dy && (costs[idx(x + dx, y)] !== 1 || costs[idx(x, y + dy)] !== 1 || c !== 1)) continue;   // no squeezing past corners
      // a zombie standing on ni steps into i; stepping into a fence means chewing through it first
      const nd = d + (dx && dy ? 1.41 : 1) + (i !== s && costs[i] > 1 ? costs[i] - 1 : 0);
      if (nd < dist[ni]) { dist[ni] = nd; push(nd, ni) }
    }
  }
  return dist;
}
function updateField(dt) {
  const ft = GM === 'rounds' && curMap() && curMap().fieldTarget ? curMap().fieldTarget() : null;
  FF.t -= dt; const tx = ft ? ft[0] : Math.floor(player.x), ty = ft ? ft[1] : Math.floor(player.y - .2);
  if (FF.dirty || FF.t <= 0 || ((tx !== FF.tx || ty !== FF.ty) && FF.t < .25)) { FF.field = buildField(tx, ty); FF.tx = tx; FF.ty = ty; FF.t = .6; FF.dirty = 0 }
}
// a zombie in cell i steps to the neighbor that is closest to the player; that cell might be a fence to break
function nextStep(cx, cy) {
  const f = FF.field, here = f[idx(cx, cy)]; let best = null, bd = here;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue;
    if (dx && dy && (World.solid(cx + dx, cy) || World.solid(cx, cy + dy))) continue;
    const d = f[idx(nx, ny)]; if (d < bd) { bd = d; best = { x: nx, y: ny } }
  }
  return best;
}
function spawnSpot(minDist) {
  for (let k = 0; k < 300; k++) {
    const x = ri(3, W - 4), y = ri(3, H - 4), e = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (e > 5 || World.solid(x, y) || World.inCamp(x, y)) continue;
    if (Math.hypot(x + .5 - player.x, y + .5 - player.y) < minDist) continue;
    if (FF.field && !(FF.field[idx(x, y)] < 1e6)) continue;
    return { x: x + .5, y: y + .8 };
  }
  return null;
}
function spawnZombie(kind) {
  const p = spawnSpot(kind === 'horde' ? 8 : 9); if (!p) return null;
  const night = kind === 'horde', v = ri(0, ZFR.length - 1), d = state.day;
  // runners: fast but fragile. They show up in hordes from night 2 and in the daytime from day 3
  const run = night ? d >= 2 && Math.random() < Math.min(.15 + d * .04, .4) : d >= 3 && Math.random() < .15;
  const hp = run ? 2 : 3 + (d >= 3 && night ? 1 : 0) + (d >= 6 ? 1 : 0);
  const z = { x: p.x, y: p.y, v, kind, run, hp, max: hp, sp: (run ? (night ? 2.1 : 1.7) : night ? 1.35 : 1.05) * rnd(.9, 1.12), dir: 's', side: 1, at: rnd(0, 5), moving: false,
    st: night ? 'chase' : 'wander', wt: 0, wx: p.x, wy: p.y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: rnd(3, 9), spawn: .8, dmg: run ? 9 : night ? 13 : 11 };
  zombies.push(z); return z;
}
function startHorde() {
  const n = Math.min(8 + state.day * 3, 45);   // night 1: 11, night 2: 14, night 5: 23 …
  state.horde = { n, spawned: 0, killed: 0, done: false, t: 0 };
  banner('The horde is coming!', true); sfx.horde();
}
function updateHorde(dt) {
  const h = state.horde; if (!h || h.done) return;
  h.t -= dt; if (h.spawned < h.n && h.t <= 0) { if (spawnZombie('horde')) h.spawned++; h.t = rnd(.35, 1.3) }
  if (h.spawned >= h.n && !zombies.some(z => !z.dead && z.kind === 'horde')) { h.done = true; banner('Horde defeated!'); sfx.win(); setTimeout(() => toast('You can sleep in your tent now.'), 1800); save() }
}
function updateRoamers(dt) {
  if (isNight() || state.time >= HORDE_AT - 30) return;
  roamT -= dt; if (roamT > 0) return; roamT = rnd(9, 16);
  const max = Math.min(5 + state.day, 14), have = zombies.filter(z => !z.dead && z.kind === 'roam').length;
  if (have < max) { const k = Math.min(max - have, ri(1, 3)); for (let i = 0; i < k; i++) spawnZombie('roam') }   // they come in little groups
}
function zBlocked(x, y) { const r = .22; World.zm = 1; const b = [[x - r, y - .12], [x + r, y - .12], [x - r, y + .16], [x + r, y + .16]].some(([a, b]) => World.blocks(a, b)); World.zm = 0; return b }
function zMove(z, mx, my, dt) {
  const l = Math.hypot(mx, my); if (l < .001) { z.moving = false; return } mx /= l; my /= l;
  const sp = z.sp * bayMoveMul(z.x, z.y, true) * (z.slow > 0 ? .35 : 1) * (GM === 'rounds' && R ? 1 + Math.min(.3, R.round * .02) : 1), nx = z.x + mx * sp * dt, ny = z.y + my * sp * dt;
  let moved = false; if (!zBlocked(nx, z.y)) { z.x = nx; moved = true } if (!zBlocked(z.x, ny)) { z.y = ny; moved = true }
  z.moving = moved; z.at += dt;
  if (Math.abs(mx) > Math.abs(my) * 1.1) { z.dir = mx < 0 ? 'l' : 'r'; z.side = mx < 0 ? -1 : 1 } else z.dir = my < 0 ? 'n' : 's';
  return moved;
}
function updateZombies(dt) {
  const anyChase = zombies.some(z => !z.dead && z.st === 'chase'); if (anyChase || !FF.field) updateField(dt);
  for (const z of zombies) {
    if (z.dead) { z.fade = (z.fade || 1) - dt * (z.dvx !== undefined ? 1.4 : 2); continue }
    if (z.spawn > 0) { z.spawn -= dt; continue }
    z.flash = Math.max(0, z.flash - dt); if (z.slow) z.slow = Math.max(0, z.slow - dt);
    // knockback
    if (z.kx || z.ky) { const nx = z.x + z.kx * dt * 8, ny = z.y + z.ky * dt * 8; if (!zBlocked(nx, z.y)) z.x = nx; if (!zBlocked(z.x, ny)) z.y = ny; z.kx *= Math.pow(.02, dt); z.ky *= Math.pow(.02, dt); if (Math.abs(z.kx) + Math.abs(z.ky) < .02) z.kx = z.ky = 0 }
    if (z.dummy) { z.moving = false; z.x += (z.hx - z.x) * Math.min(1, dt * 5); z.y += (z.hy - z.y) * Math.min(1, dt * 5); z.dir = 's'; continue }   // practice zombies stay put
    if (z.stun > 0) { z.stun -= dt; z.moving = false; continue }
    if (z.ai && z.wind <= 0 && z.ai(z, dt)) continue;
    z.groan -= dt; if (z.groan <= 0) { z.groan = rnd(5, 12); if (Math.hypot(z.x - player.x, z.y - player.y) < 9) sfx.groan(.35) }
    const dx = player.x - z.x, dy = player.y - z.y, dp = Math.hypot(dx, dy);
    // wandering zombies notice you when you get close, and lose interest when you get away
    if (z.kind === 'roam') { if (z.st === 'wander' && dp < 9) { z.st = 'chase'; sfx.groan(.5) } else if (z.st === 'chase' && dp > 20) z.st = 'wander' }
    // biting: wind up, then lunge
    if (z.wind > 0) { z.wind -= dt; z.moving = false; if (z.wind <= 0) { if (dp < 1.2 && (player.inv <= 0 || GM === 'rounds') && state.health > 0) hurtPlayer(z); z.atk = .75 } continue }
    z.atk = Math.max(0, z.atk - dt);
    if (z.st === 'chase' && dp < .9 && z.atk <= 0) { z.wind = z.run ? .2 : .27; if (Math.abs(dx) > Math.abs(dy)) { z.dir = dx < 0 ? 'l' : 'r'; z.side = dx < 0 ? -1 : 1 } else z.dir = dy < 0 ? 'n' : 's'; continue }
    if (z.st === 'wander') {
      z.wt -= dt; if (z.wt <= 0 || Math.hypot(z.wx - z.x, z.wy - z.y) < .3) { z.wt = rnd(2, 5); if (Math.random() < .35) { z.wx = z.x; z.wy = z.y } else { z.wx = clamp(z.x + rnd(-4, 4), 3, W - 3); z.wy = clamp(z.y + rnd(-4, 4), 3, H - 3) } }
      const sp = z.sp; z.sp = sp * .55; if (!zMove(z, z.wx - z.x, z.wy - z.y, dt) && z.moving === false) z.wt = 0; z.sp = sp; continue;
    }
    // chasing: follow the distance map; if the next step is a fence, chew on it
    const cx = Math.floor(z.x), cy = Math.floor(z.y - .1);
    if (dp < 1.3) { zMove(z, dx, dy, dt); continue }
    const st = FF.field && nextStep(cx, cy);
    if (!st) { zMove(z, dx, dy, dt); continue }
    const o = World.objs[idx(st.x, st.y)];
    if (isWall(o) && !(o.t === 'gate' && o.open)) {
      const vx = st.x + .5 - z.x, vy = st.y + .7 - z.y, d = Math.hypot(vx, vy);
      if (d > .95 && zMove(z, vx, vy, dt)) continue;
      z.moving = false; if (Math.abs(vx) > Math.abs(vy)) { z.dir = vx < 0 ? 'l' : 'r'; z.side = vx < 0 ? -1 : 1 } else z.dir = vy < 0 ? 'n' : 's';
      z.atk -= dt; if (z.atk <= 0) { z.atk = GM === 'rounds' ? 1.05 : .8; z.lunge = .25; hitWall(st.x, st.y, o) }
      continue;
    }
    zMove(z, st.x + .5 - z.x, st.y + .65 - z.y, dt);
  }
  // keep them from stacking on top of each other
  for (let i = 0; i < zombies.length; i++) for (let j = i + 1; j < zombies.length; j++) {
    const a = zombies[i], b = zombies[j]; if (a.dead || b.dead) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < .5 && d > .001) { const p = (.5 - d) / 2, ux = dx / d * p, uy = dy / d * p; if (!zBlocked(a.x - ux, a.y - uy)) { a.x -= ux; a.y -= uy } if (!zBlocked(b.x + ux, b.y + uy)) { b.x += ux; b.y += uy } }
  }
  for (const z of zombies) if (z.lunge) z.lunge = Math.max(0, z.lunge - dt);
  zombies = zombies.filter(z => !z.dead || z.fade > 0);
}
function hitWall(x, y, o) {
  if (o.hp === undefined) o.hp = OBJ[o.t].wall; o.hp -= 1; o.shake = .3; sfx.thud(); chips(x + .5, y + .6, o.t === 'sfence' ? '#b4ac9f' : '#b86f50', 4); FF.dirty = 1;
  if (o.t === 'win') { if (o.hp <= 0) { o.hp = 0; sfx.crash(); chips(x + .5, y + .6, '#733e39', 8) } return }
  if (o.hp <= 0) { World.place(x, y, null); sfx.crash(); chips(x + .5, y + .6, o.t === 'sfence' ? '#8e867c' : '#733e39', 12); if (!hitWall.warned || GT - hitWall.warned > 8) { hitWall.warned = GT; toast(o.t === 'gate' ? 'They broke your gate!' : 'A zombie broke through your fence!') } }
  else if (o.hp === Math.floor(OBJ[o.t].wall * .5) && (!hitWall.w2 || GT - hitWall.w2 > 10)) { hitWall.w2 = GT; toast('Your fence is cracking! Fix it with wood.') }
}
function hurtZombie(z, dmg, melee) {
  if (z.dead) return; if (GM === 'rounds') { if (R.insta > 0 && !z.captain && !z.boss) dmg = z.hp; rOnHit(z, dmg, melee) }
  const quiet = GM === 'rounds' && R.quietHit;
  z.hp -= dmg; z.flash = .18; if (quiet) z.flash = .06; else z.stun = z.boss ? 0 : z.run ? .1 : .15; const d = Math.hypot(z.x - player.x, z.y - player.y) || 1; if (!quiet) { z.kx = (z.x - player.x) / d * .2; z.ky = (z.y - player.y) / d * .2 }
  if (z.kind === 'roam') z.st = 'chase'; if (!quiet) { sfx.bonk(); chips(z.x, z.y - .4, '#8fd06a', 5); shake(.12) }
  if (!quiet) floats.push({ x: z.x, y: z.y - 1.4, t: 0, txt: '-' + Math.max(1, Math.round(dmg)) });
  if (z.hp <= 0) {
    z.dead = 1; z.fade = 1; killFx(z, melee, dmg); state.stats.kills++; sfx.poof();
    if (GM === 'rounds') { rOnKill(z, melee); return }
    if (z.kind === 'horde' && state.horde) state.horde.killed++;
    if (Math.random() < .5) drop('scrap', 1, z.x, z.y - .2); if (Math.random() < .14) drop(Math.random() < .25 ? 'seed_cabbage' : pick(['seed_radish', 'seed_carrot']), 1, z.x, z.y - .2); if (Math.random() < .25) drop('fiber', 1, z.x, z.y - .2);
  }
}
function hurtPlayer(z) {
  if (GM === 'rounds') return rHurtPlayer(z);
  state.health = Math.max(0, state.health - z.dmg); player.inv = .6; sfx.hurt(); shake(.25); $('#hurt').classList.remove('on'); void $('#hurt').offsetWidth; $('#hurt').classList.add('on');
  const d = Math.hypot(player.x - z.x, player.y - z.y) || 1; player.kx = (player.x - z.x) / d * .5; player.ky = (player.y - z.y) / d * .5; z.lunge = .3;
  if (state.health <= 0) knockedOut();
}
function poof(x, y) { for (let k = 0; k < 14; k++) parts.push({ x: x + rnd(-.3, .3), y, z: rnd(.2, 1), vx: rnd(-1, 1), vy: rnd(-.4, .4), vz: rnd(.5, 2), col: pick(['#a8d88a', '#7cbf5a', '#d8f0c0', '#5a8a4a']), life: rnd(.4, .9), smoke: 1 }) }
// ---------- kill effects: the zombie gets knocked flying, tips over and splats ----------
const KFX = { rings: [], splats: [], combo: 0, last: -9 };
function killFx(z, melee, dmg) {
  const d = Math.hypot(z.x - player.x, z.y - player.y) || 1, hard = melee || dmg >= (z.max || 1) * .8;
  z.dvx = (z.x - player.x) / d * (hard ? 1.3 : 1); z.dvy = (z.y - player.y) / d * (hard ? 1.3 : 1); z.spin = z.dvx >= 0 ? 1 : -1; z.fade = 1; z.flash = 0; z.stun = 0;
  const gc = z.tank || z.boss ? ['#5a8a3a', '#3a6a2a', '#a8d88a'] : ['#8fd06a', '#5aa83a', '#c8f0a0', '#3a7a2a'];
  for (let k = 0; k < (z.big ? 30 : 18); k++) { const a = Math.atan2(z.dvy, z.dvx) + rnd(-1.3, 1.3), sp = rnd(1, 4.2); parts.push({ x: z.x + rnd(-.2, .2), y: z.y - .1, z: rnd(.3, .9), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .6, vz: rnd(1, 3.5), col: k % 7 === 0 ? '#f4efe4' : pick(gc), life: rnd(.35, .8) }) }
  KFX.rings.push({ x: z.x, y: z.y - .45, t0: GT, big: !!z.big || hard });
  const n = ri(4, 7), blobs = []; for (let k = 0; k < n; k++) { const a = Math.atan2(z.dvy, z.dvx) + rnd(-1, 1), r = rnd(0, 1.1); blobs.push([Math.cos(a) * r * 9, Math.sin(a) * r * 5, rnd(2, 4.5)]) }
  KFX.splats.push({ x: z.x + z.dvx * .5, y: z.y + z.dvy * .3, t0: GT, b: blobs, s: z.big || 1, col: z.tank || z.boss ? '58,96,40' : '78,128,52' }); if (KFX.splats.length > 40) KFX.splats.shift();
  if (GM === 'rounds') { KFX.combo = GT - KFX.last < .8 ? KFX.combo + 1 : 1; KFX.last = GT; if (KFX.combo >= 2) floats.push({ x: player.x, y: player.y - 2.2, t: 0, txt: ['', '', 'Double!', 'Triple!', 'Quad!', 'Rampage!'][Math.min(5, KFX.combo)] + (KFX.combo > 5 ? ' x' + KFX.combo : '') }) }
  if (hard) shake(.18);
}
function drawKillFx(g) {
  KFX.splats = KFX.splats.filter(s => GT - s.t0 < 12); KFX.rings = KFX.rings.filter(r => GT - r.t0 < .35);
  for (const s of KFX.splats) { const age = GT - s.t0, grow = Math.min(1, age / .15), a = .55 * Math.min(1, (12 - age) / 3); g.fillStyle = `rgba(${s.col},${a})`;
    for (const [bx, by, r] of s.b) { g.beginPath(); g.ellipse(s.x * 16 + bx * grow * s.s, s.y * 16 + by * grow * s.s, r * grow * s.s, r * .6 * grow * s.s, 0, 0, 7); g.fill() } }
  for (const r of KFX.rings) { const k = (GT - r.t0) / .35, rad = (r.big ? 16 : 11) * (.3 + k); g.strokeStyle = `rgba(255,255,235,${.9 * (1 - k)})`; g.lineWidth = 2.5 * (1 - k) + .5; g.beginPath(); g.ellipse(r.x * 16, r.y * 16, rad, rad * .75, 0, 0, 7); g.stroke();
    if (k < .5) { g.fillStyle = `rgba(255,255,220,${.6 * (1 - k * 2)})`; for (let q = 0; q < 6; q++) { const a = q * 1.047 + r.t0, l = rad * 1.3; g.fillRect(Math.round(r.x * 16 + Math.cos(a) * l) - 1, Math.round(r.y * 16 + Math.sin(a) * l * .75) - 1, 2, 2) } } }
}
const TOPC = new WeakMap();
function spriteTop(c) { let t = TOPC.get(c); if (t !== undefined) return t; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; t = 0; outer: for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { t = y; break outer } TOPC.set(c, t); return t }
function drawZombie(g, z) {
  const fx = z.x * 16, fy = z.y * 16, dying = z.dead && z.dvx !== undefined, dp = dying ? clamp(1 - z.fade, 0, 1) : 0, alpha = dying ? clamp(z.fade * 3, 0, 1) : z.dead ? clamp(z.fade, 0, 1) : z.spawn > 0 ? 1 - z.spawn / .8 : 1;
  g.globalAlpha = alpha; if (z.big) { g.save(); g.translate(fx, fy); g.scale(z.big, z.big); g.translate(-fx, -fy) }
  g.fillStyle = 'rgba(30,20,10,.25)'; g.beginPath(); g.ellipse(fx, fy, 5, 2, 0, 0, 7); g.fill();
  const fr = (z.run ? ZFRR : ZFR)[z.v]; let anim, i;
  const ln = z.lunge ? Math.sin(z.lunge / .3 * Math.PI) * 3 : 0, [ldx, ldy] = { s: [0, 1], n: [0, -1], l: [-1, 0], r: [1, 0] }[z.dir];
  if (z.moving) { anim = z.dir === 'n' ? 'walk_n' : z.dir === 's' ? 'walk_s' : 'walk'; i = Math.floor(z.at * (z.run ? 13 : 7)) }
  else { anim = z.dir === 'n' ? 'idle_n' : z.dir === 's' ? 'idle_s' : 'idle'; i = Math.floor(GT * 4 + z.v) }
  const flip = z.dir === 'l', wob = z.wind > 0 ? Math.round(Math.sin(GT * 40)) : 0, sp = z.spawn > 0 ? Math.round(z.spawn * 10) : 0;
  const frames = fr[anim], c = frames[((i % frames.length) + frames.length) % frames.length];
  const m = ATMETA.char, a = m.anims[anim], dx = m.feetX - a.ox, dy = m.feetY - a.oy, X = Math.round(fx + ldx * ln + wob), Y = Math.round(fy + ldy * ln + sp);
  if (sp) { g.save(); g.beginPath(); g.rect(X - 20, Y - 40, 40, 40); g.clip() }
  if (dying) { const fl = Math.min(1, dp * 1.6), hop = Math.sin(fl * Math.PI) * 10, ang = z.spin * Math.min(1, dp * 1.8) * 1.55, sy = dp > .6 ? 1 - (dp - .6) * .8 : 1; g.save(); g.translate(X + z.dvx * fl * 16, Y + z.dvy * fl * 8 - hop); g.rotate(ang); g.scale(1, sy); g.translate(-X, -Y) }
  const img = ((z.flash > 0 && !z.dead) || (dying && dp < .07)) ? whiteOf(c) : z.tf ? z.tf(c) : z.captain ? capOf(c) : z.boss ? bossOf(c) : z.slow > 0 ? (frostC.get(c) || (frostC.set(c, tintCanvas(c, [.6, .8, 1.3], [20, 40, 70])), frostC.get(c))) : c;
  if (z.gear) z.ht = spriteTop(c) - dy;   // where the top of this zombie's head is, so hats sit on it
  const flipped = fn => { if (flip) { g.save(); g.translate(X, 0); g.scale(-1, 1); g.translate(-X, 0); fn(); g.restore() } else fn() };
  if (z.gearB) flipped(() => z.gearB(g, z, X, Y));
  if (flip) { g.save(); g.translate(X, 0); g.scale(-1, 1); g.drawImage(img, -dx, Y - dy); g.restore() } else g.drawImage(img, X - dx, Y - dy);
  if (z.captain) drawCapHat(g, X, Y); if (z.gear) flipped(() => z.gear(g, z, X, Y)); else if (z.boss && typeof drawBossGear === 'function') drawBossGear(g, z, X, Y);
  if (z.gearF) flipped(() => z.gearF(g, z, X, Y));
  if (dying) g.restore();
  if (sp) g.restore();
  // little glowing eyes at night
  if (!z.dead && dayLight()[0] > .4 && z.dir !== 'n') { g.fillStyle = '#e8ff7a'; const ex = z.dir === 's' ? [X - 2, X + 1] : z.dir === 'l' ? [X - 3] : [X + 2]; for (const e of ex) g.fillRect(e, Y - 13, 1, 1) }
  if (!z.dead && z.hp < z.max) { const w = 12, x0 = Math.round(fx - w / 2), y0 = Math.round(fy - 24); g.fillStyle = INK; g.fillRect(x0 - 1, y0 - 1, w + 2, 4); g.fillStyle = '#5a2020'; g.fillRect(x0, y0, w, 2); g.fillStyle = '#ef5a3c'; g.fillRect(x0, y0, Math.round(w * z.hp / z.max), 2) }
  if (z.big) g.restore();
  g.globalAlpha = 1;
}

// ---------- crops & rain barrels (real time) ----------
const canTill = (x, y) => inb(x, y) && World.ground[idx(x, y)] !== WATER && !World.objs[idx(x, y)] && !World.soil[idx(x, y)];
const soilAt = (x, y) => inb(x, y) ? World.soil[idx(x, y)] : null;
const canPlant = (x, y) => { const s = soilAt(x, y); return s && !s.c };
const cropFrac = c => clamp(c.p / (CROPS[c.id].min * 60000), 0, 1);
const isReady = (x, y) => { const s = soilAt(x, y); return s && s.c && cropFrac(growCrop(s.c)) >= 1 };
const needsWater = (x, y) => { const s = soilAt(x, y); return s && s.c && !s.c.w && cropFrac(s.c) < 1 };
function growCrop(c) { const now = Date.now(), dt = Math.max(0, now - (c.lt || now)); c.p = (c.p || 0) + dt * (c.w ? 2 : 1); c.lt = now; return c }
function till(c) { World.soil[idx(c.x, c.y)] = { c: null }; sfx.dig(); chips(c.x + .5, c.y + .6, '#9a6a3e', 6) }
function plant(c, slot) { World.soil[idx(c.x, c.y)].c = { id: ITEMS[state.inv[slot].id].seed, p: 0, lt: Date.now(), w: 0 }; useOne(slot); sfx.plant(); state.stats.planted++; save() }
function waterCrop(c, slot) { const s = soilAt(c.x, c.y); growCrop(s.c); s.c.w = 1; useOne(slot); sfx.water(); for (let k = 0; k < 6; k++) parts.push({ x: c.x + .5 + rnd(-.3, .3), y: c.y + .6, z: .6, vx: rnd(-.4, .4), vy: rnd(-.2, .2), vz: rnd(.5, 1.5), col: '#7ec8f2', life: rnd(.3, .6) }); state.stats.watered = (state.stats.watered || 0) + 1; save() }
function harvest(c) {
  const s = soilAt(c.x, c.y), cr = s.c; s.c = null;
  drop(cr.id, Math.random() < .25 ? 2 : 1, c.x + .5, c.y + .6); if (Math.random() < .7) drop('seed_' + cr.id, Math.random() < .3 ? 2 : 1, c.x + .5, c.y + .6);
  sfx.pop(); leaves(c.x + .5, c.y + .3, 4); state.stats.harvested++; save();
}
function barrelWater(o) { const now = Date.now(); o.w = Math.min(BARREL_CAP, (o.w || 0) + Math.max(0, now - (o.lt || now)) / (BARREL_MIN * 60000)); o.lt = now; return o.w }
function collectWater(o) {
  const n = Math.floor(barrelWater(o));
  if (!n) { const left = Math.ceil((1 - o.w) * BARREL_MIN * 60); say(`The rain barrel is filling up. The next bucket of water is ready in about ${left >= 60 ? Math.ceil(left / 60) + ' minute' + (left > 60 ? 's' : '') : left + ' seconds'}. It keeps filling even while you're away.`); return }
  const left = addItem('water', n, true), got = n - left; if (!got) { bagFullToast(); return }
  o.w -= got; note('water', got); sfx.splash(); state.stats.water += got; save();
}
function drawCrop(g, s, x, y, t) {
  const c = s.c, fr = AT['crop_' + c.id], f = cropFrac(c), ready = f >= 1, stage = ready ? 3 : Math.min(2, Math.floor(f * 3));
  const spr = fr[stage], sway = ready ? Math.round(Math.sin(t * 2 + x * 1.3) * .6) : 0;
  g.drawImage(spr, Math.round(x * 16 + 8 - spr.width / 2 + sway), Math.round(y * 16 + 14 - spr.height));
  if (ready && AT.glint && Math.sin(t * 1.7 + x * 2.1 + y) > .82) { const gl = AT.glint[Math.floor(t * 10) % AT.glint.length]; g.drawImage(gl, x * 16 + 8 - gl.width / 2, y * 16 - gl.height / 2) }
  if (c.w && !ready && Math.sin(t * 2 + x + y * 3) > .9) { g.fillStyle = 'rgba(150,210,250,.8)'; g.fillRect(x * 16 + 4, y * 16 + 12, 1, 1) }
}
const campHoles = () => { const C = World.CAMP; let n = 0; for (let x = C.x0; x <= C.x1; x++) for (const y of [C.y0, C.y1]) if (!isWall(World.get(x, y))) n++; for (let y = C.y0 + 1; y < C.y1; y++) for (const x of [C.x0, C.x1]) if (!isWall(World.get(x, y))) n++; return n };

// ---------- particles & drops ----------
function chips(x, y, col, n) { for (let k = 0; k < n; k++) parts.push({ x, y, z: .3, vx: rnd(-1.5, 1.5), vy: rnd(-.6, .6), vz: rnd(1.5, 3), col, life: rnd(.4, .8) }) }
function leaves(x, y, n) { for (let k = 0; k < n; k++) parts.push({ x: x + rnd(-.6, .6), y, z: 1.2, vx: rnd(-.6, .6), vy: rnd(-.2, .2), vz: rnd(-.2, .6), col: pick(['#5aa83a', '#7cc04a', '#3f8a3e']), life: rnd(.8, 1.4), leaf: 1 }) }
function drop(id, n, x, y) { for (let k = 0; k < n; k++) drops.push({ id, x, y, z: .2, vx: rnd(-1.4, 1.4), vy: rnd(-1, 1), vz: rnd(2, 3.5), t: 0 }) }
function updateDrops(dt) {
  for (const d of drops) {
    d.t += dt; d.vz -= 9 * dt; d.z += d.vz * dt; if (d.z < 0) { d.z = 0; d.vz = -d.vz * .35; d.vx *= .6; d.vy *= .6; if (Math.abs(d.vz) < .5) d.vz = 0 }
    const nx = d.x + d.vx * dt, ny = d.y + d.vy * dt; if (!World.solid(Math.floor(nx), Math.floor(ny))) { d.x = nx; d.y = ny } d.vx *= Math.pow(.2, dt); d.vy *= Math.pow(.2, dt);
    const dx = player.x - d.x, dy = player.y - .3 - d.y, dist = Math.hypot(dx, dy), room = canTake(d.id);
    if (room && d.t > .45 && dist < 2.2) { const sp = 9 / Math.max(.4, dist); d.x += dx / dist * sp * dt * .6; d.y += dy / dist * sp * dt * .6 }
    if (d.t > .45 && dist < .35) { if (room && addItem(d.id, 1, true) === 0) { d.gone = 1; note(d.id, 1); sfx.pick() } else if (!room && dist < .3) bagFullToast() }
  }
  drops = drops.filter(d => !d.gone);
}
let shakeT = 0; function shake(t) { shakeT = Math.max(shakeT, t) }

// ---------- saving ----------
function b64e(u) { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s) }
function b64d(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u }
function save() {
  if (!state || mode !== 'play' || GM === 'rounds') return; state.px = player.x; state.py = player.y; state.last = Date.now();
  if (state.horde && !state.horde.done) state.horde.alive = zombies.filter(z => !z.dead && z.kind === 'horde').length;
  const o = []; World.objs.forEach((q, i) => { if (q && q.t !== 'part') { const c = Object.assign({}, q); delete c.shake; delete c.hit; if (!isWall(q)) delete c.hp; o.push([i, c]) } });
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, st: state, g: b64e(World.ground), o, soil: World.soil, drops: drops.map(d => [d.id, d.x, d.y]) })) } catch (e) { console.warn(e) }
}
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY) } catch (e) { return false } }
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY)); state = G.state = d.st;
    genHome(state.seed); World.ground = b64d(d.g); const objs = World.objs; for (let i = 0; i < objs.length; i++) if (objs[i] && objs[i].t !== 'part') objs[i] = null;
    for (const [i, q] of d.o) objs[i] = q; World.soil = d.soil || {};
    player = mkPlayer(state.px, state.py); drops = []; (d.drops || []).forEach(([id, x, y]) => drops.push({ id, x, y, z: 0, vx: 0, vy: 0, vz: 0, t: 1 }));
    zombies = [];
    if (state.horde && !state.horde.done) state.horde.spawned = Math.max(0, state.horde.n - (state.horde.n - state.horde.killed));   // the rest come back
    look = buildCharacter(state.look); return true;
  } catch (e) { console.warn(e); return false }
}
// what happened while the game was closed
function awayReport() {
  const away = Date.now() - (state.last || Date.now()); if (away < 90 * 1000) return;
  let ready = 0, growing = 0; for (const i in World.soil) { const s = World.soil[i]; if (s.c) { growCrop(s.c); if (cropFrac(s.c) >= 1) ready++; else growing++ } }
  let water = 0; World.objs.forEach(o => { if (o && o.t === 'barrel') water += Math.floor(barrelWater(o)) });
  const mins = Math.round(away / 60000), tm = mins >= 120 ? Math.round(mins / 60) + ' hours' : mins + ' minute' + (mins === 1 ? '' : 's');
  const bits = []; if (ready) bits.push(`${ready} crop${ready > 1 ? 's are' : ' is'} ready to harvest`); if (growing) bits.push(`${growing} still growing`); if (water) bits.push(`${water} bucket${water > 1 ? 's' : ''} of water in your rain barrel${water > 1 ? 's' : ''}`);
  setTimeout(() => say(`Welcome back! You were away for ${tm}. ` + (bits.length ? 'While you were gone: ' + bits.join(', ') + '.' : 'Plant some crops and they’ll keep growing while you’re away.')), 900);
}

// ---------- HUD ----------
const hbBase = () => Math.floor(Math.min(state.sel || 0, state.inv.length - 1) / HOTBAR) * HOTBAR;
// upgraded guns (Town Rounds) have their own shiny icon
const iconOf = s => (s.lv > 1 && AT[ITEMS[s.id].icon + '_up']) ? ITEMS[s.id].icon + '_up' : ITEMS[s.id].icon;
function renderHotbar() {
  if (GM === 'rounds') return rRenderHotbar();
  const hb = $('#hotbar'); if (hb.children.length !== HOTBAR) { hb.innerHTML = ''; for (let i = 0; i < HOTBAR; i++) { const s = document.createElement('div'); s.className = 'slot'; s.innerHTML = '<img><span class="n"></span>'; s.addEventListener('pointerdown', e => { e.stopPropagation(); ensureAudio(); state.sel = hbBase() + i; sfx.tap(); renderHotbar() }); hb.appendChild(s) } }
  const base = hbBase(), rows = Math.ceil(state.inv.length / HOTBAR); hb.dataset.row = base ? `Row ${base / HOTBAR + 1} of ${rows}` : '';
  [...hb.children].forEach((el, k) => { const i = base + k, s = state.inv[i]; el.classList.toggle('sel', i === state.sel); const img = el.querySelector('img'); if (s) { img.src = iconURL(iconOf(s)); img.style.visibility = 'visible' } else img.style.visibility = 'hidden'; el.querySelector('.n').textContent = s && s.n > 1 ? s.n : '' });
  const s = selItem(); $('#btnA img').src = s ? iconURL(iconOf(s)) : ''; $('#btnA img').style.visibility = s ? 'visible' : 'hidden';
}
let hudSig = '';
function updateHUD() {
  if (GM === 'rounds') return rHUD();
  $('#btnA').classList.toggle('talk', !!interactTarget());
  const zl = zombies.filter(z => !z.dead).length;
  // goals: show the first one you haven't done yet
  while (state.goal < GOALS.length && GOALS[state.goal][1]()) { state.goal++; if (mode === 'play') { toast('Goal complete! ✔'); sfx.win() } }
  const goal = state.goal < GOALS.length ? GOALS[state.goal][0] : 'Keep your camp safe. More to explore soon!';
  const status = state.horde && !state.horde.done ? `🧟 Horde: ${zl} here` : zl ? `🧟 ${zl} nearby` : state.time < HORDE_AT && state.time >= DAY_START ? 'Horde at 9:00 pm' : 'Quiet night';
  const sig = [state.time, state.day, Math.round(state.health), Math.round(state.food), state.sel, status, goal, JSON.stringify(state.inv.slice(hbBase(), hbBase() + HOTBAR))].join('|');
  if (sig === hudSig) return; hudSig = sig;
  $('#cDay').textContent = `Day ${state.day}`; $('#cTime').textContent = fmtTime(state.time); $('#cStatus').textContent = status; $('#cStatus').classList.toggle('alert', !!zl);
  $('#goal').innerHTML = `<b>Goal</b> ${esc(goal)}`;
  const h = clamp(state.health, 0, 100) / 100, f = clamp(state.food, 0, 100) / 100;
  $('#hpF').style.height = (h * 100) + '%'; $('#hpF').style.background = h > .5 ? '#ef5a3c' : h > .25 ? '#e8402a' : '#b81e10'; $('#meters').classList.toggle('low', h <= .25);
  $('#fdF').style.height = (f * 100) + '%'; $('#fdF').style.background = f > .3 ? '#f2a03c' : '#d9381e';
  renderHotbar();
}

// ---------- menu: bag, build, camp, options ----------
let menuOpen = false, bagSel = null, menuTab = 'bag';
function openMenu(tab = 'bag') { menuOpen = true; $('#menu').classList.add('on'); menuTab = tab; $$('#menu .tab').forEach(t => t.classList.toggle('on', t.dataset.tab === tab)); renderMenu(tab) }
function closeMenu() { menuOpen = false; bagSel = null; $('#menu').classList.remove('on'); renderHotbar(); save() }
const slotHTML = (s, attr, i, cls = '') => `<div class="slot ${cls}" ${attr}="${i}">${s ? `<img src="${iconURL(ITEMS[s.id].icon)}"><span class="n">${s.n > 1 ? s.n : ''}</span>` : ''}</div>`;
function renderMenu(tab) {
  const b = $('#menu .mbody'); menuTab = tab;
  if (tab === 'bag') {
    let h = '<div class="grid">'; state.inv.forEach((s, i) => h += slotHTML(s, 'data-i', i, (i === bagSel ? 'pick ' : '') + (i >= hbBase() && i < hbBase() + HOTBAR ? 'hb' : ''))); h += '</div>';
    const s = bagSel !== null && state.inv[bagSel];
    h += s ? `<div class="detail"><img src="${iconURL(ITEMS[s.id].icon)}"><div><b>${ITEMS[s.id].n}</b><div class="muted">${ITEMS[s.id].d}</div></div></div>` : '<p class="muted">Tap an item to read about it. Tap two slots to swap them.</p>';
    b.innerHTML = h;
    b.querySelectorAll('[data-i]').forEach(el => el.onclick = () => { const i = +el.dataset.i; sfx.tap(); if (bagSel === null || bagSel === i || !state.inv[bagSel]) bagSel = bagSel === i ? null : i; else { const t = state.inv[i]; state.inv[i] = state.inv[bagSel]; state.inv[bagSel] = t; bagSel = null } renderMenu('bag') });
  } else if (tab === 'build') {
    let h = '<p class="muted" style="margin:0 0 8px">Make things from what you’ve gathered. Then pick it in your toolbar and press the big button to place it in front of you.</p>';
    for (const r of RECIPES) {
      if (r.once && (state.nailbat || count(r.id))) continue;
      const ok = Object.entries(r.need).every(([id, n]) => count(id) >= n), it = ITEMS[r.id];
      h += `<div class="recipe ${ok ? '' : 'no'}"><img src="${iconURL(it.icon)}"><div class="rinfo"><b>${it.n}${r.n > 1 ? ' ×' + r.n : ''}</b><div class="need">${Object.entries(r.need).map(([id, n]) => `<span class="${count(id) >= n ? '' : 'miss'}"><img src="${iconURL(ITEMS[id].icon)}">${count(id)}/${n}</span>`).join('')}</div></div><button class="btn ${ok ? '' : 'alt'}" data-r="${r.id}">Make</button></div>`;
    }
    b.innerHTML = h;
    b.querySelectorAll('[data-r]').forEach(el => el.onclick = () => craft(RECIPES.find(r => r.id === el.dataset.r)));
  } else if (tab === 'camp') {
    const st = state.stats, rows = [['Day', state.day], ['Nights survived', st.nights], ['Zombies bonked', st.kills], ['Trees chopped', st.chopped], ['Crops harvested', st.harvested], ['Things built', st.built], ['Times knocked out', st.knockouts]];
    b.innerHTML = `<div class="farmcard"><canvas id="mPort" width="128" height="128"></canvas><div style="flex:1"><div class="big">${esc(state.look.name)}</div><div class="muted">${esc(state.look.farm)}</div>${rows.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div></div>
      <div class="h3">Goals</div>${GOALS.map(([t], i) => `<div class="goalrow ${i < state.goal ? 'done' : i === state.goal ? 'now' : ''}">${i < state.goal ? '✔' : i === state.goal ? '➜' : '•'} ${esc(t)}</div>`).join('')}`;
    const c = $('#mPort').getContext('2d'); c.imageSmoothingEnabled = false; c.scale(4, 4); drawChar(c, look, 'idle_s', 0, 16, 29, false);
  } else {
    b.innerHTML = `<div class="row"><span>Sound</span><button class="btn alt" id="oSnd">${state.opts.sound ? 'On' : 'Off'}</button></div><div class="row"><span>Save now</span><button class="btn alt" id="oSave">Save</button></div><div class="row"><span>Start a new camp<div class="muted">Erases this one.</div></span><button class="btn alt" id="oNew">New camp</button></div>
      <p class="muted">Drag on the left side of the screen to walk. The big button swings your bat or uses whatever you're holding; it also opens gates, fixes fences and talks to things when a ! shows. The small ⇄ button switches items. On a keyboard: WASD to walk, Space to use, 1–8 to pick items, I for the bag.</p>
      <p class="muted">Crops and rain barrels keep going in real time, even when the game is closed. Zombies only come while you're playing.</p><p class="muted">Art: Sunnyside World by danieldiggle.</p>`;
    $('#oSnd').onclick = () => { state.opts.sound = !state.opts.sound; renderMenu('opts') };
    $('#oSave').onclick = () => { save(); toast('Saved.') };
    $('#oNew').onclick = e => { if (e.target.dataset.c) { localStorage.removeItem(SAVE_KEY); location.reload() } else { e.target.dataset.c = 1; e.target.textContent = 'Tap again' } };
  }
}
function craft(r) {
  if (!Object.entries(r.need).every(([id, n]) => count(id) >= n)) { toast('You need more materials.'); sfx.no(); return }
  if (r.id === 'nailbat') { for (const [id, n] of Object.entries(r.need)) take(id, n); const i = state.inv.findIndex(s => s && s.id === 'bat'); if (i >= 0) state.inv[i] = { id: 'nailbat', n: 1 }; else addItem('nailbat', 1); state.nailbat = 1; sfx.win(); toast('You made a Nail Bat! It hits twice as hard.'); renderMenu('build'); return }
  if (!canTake(r.id)) { bagFullToast(); return }
  for (const [id, n] of Object.entries(r.need)) take(id, n);
  addItem(r.id, r.n); sfx.build(); toast(`Made ${ITEMS[r.id].n}${r.n > 1 ? ' ×' + r.n : ''}`); renderMenu('build');
}
// ---------- storage crate ----------
function openChest() { menuOpen = true; $('#binM .ttl').textContent = 'Storage Crate'; $('#binM').classList.add('on'); sfx.tap(); renderChest() }
function moveStack(from, i, to) {
  const s = from[i]; if (!s) return false; let moved = false;
  if (!ITEMS[s.id].tool) for (const m of to) if (m && m.id === s.id && m.n < STACK) { const k = Math.min(s.n, STACK - m.n); m.n += k; s.n -= k; moved = true; if (!s.n) { from[i] = null; return true } }
  const e = to.indexOf(null); if (e < 0) return moved; to[e] = s; from[i] = null; return true;
}
function renderChest() {
  const b = $('#binM .mbody'), box = state.chest;
  let h = '<p class="muted" style="margin:0 0 6px">Tap something in your bag to store it. Tap something in the crate to take it.</p><div class="grid binrow">';
  box.forEach((s, i) => h += slotHTML(s, 'data-c', i)); h += '</div><div class="h3">Your bag</div><div class="grid">';
  state.inv.forEach((s, i) => h += slotHTML(s, 'data-i', i)); h += '</div>'; b.innerHTML = h;
  b.querySelectorAll('[data-c]').forEach(el => el.onclick = () => { if (!box[+el.dataset.c]) return; if (moveStack(box, +el.dataset.c, state.inv)) sfx.pick(); else { toast('Your bag is full.'); sfx.no() } renderChest() });
  b.querySelectorAll('[data-i]').forEach(el => el.onclick = () => { if (!state.inv[+el.dataset.i]) return; if (moveStack(state.inv, +el.dataset.i, box)) sfx.pick(); else { toast('The crate is full.'); sfx.no() } renderChest() });
}
function closeChest() { menuOpen = false; if (!state.inv[state.sel]) state.sel = Math.max(0, state.inv.findIndex(s => s)); $('#binM').classList.remove('on'); renderHotbar(); save() }

// ---------- input ----------
let joy = null;
function setupInput() {
  const cv = $('#c');
  cv.addEventListener('pointerdown', e => {
    ensureAudio(); if (mode !== 'play' || dlgOpen || menuOpen) return;
    if (!joy && e.clientX < innerWidth * .62) { joy = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 }; const J = $('#joy'); J.style.left = (e.clientX - 55) + 'px'; J.style.top = (e.clientY - 55) + 'px'; J.classList.add('on'); $('#knob').style.transform = '' }
  });
  addEventListener('pointermove', e => {
    if (!joy || e.pointerId !== joy.id) return; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy), m = 42;
    if (l > m) { joy.ox += dx / l * (l - m); joy.oy += dy / l * (l - m); dx = dx / l * m; dy = dy / l * m; const J = $('#joy'); J.style.left = (joy.ox - 55) + 'px'; J.style.top = (joy.oy - 55) + 'px' }
    joy.dx = dx / m; joy.dy = dy / m; $('#knob').style.transform = `translate(${dx}px,${dy}px)`;
  });
  const up = e => { if (joy && e.pointerId === joy.id) { joy = null; $('#joy').classList.remove('on') } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  let holdA = null;
  $('#btnA').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ensureAudio(); $('#btnA').classList.add('dn'); aHeld = true; action(); clearInterval(holdA); holdA = setInterval(() => { if (GM === 'rounds') { if (selItem() && ITEMS[selItem().id].tool === 'bat' && !rTarget()) action(); return } if (!interactTarget() && !dlgOpen) action() }, 120) });
  const upA = () => { $('#btnA').classList.remove('dn'); clearInterval(holdA); aHeld = false }; $('#btnA').addEventListener('pointerup', upA); $('#btnA').addEventListener('pointercancel', upA); $('#btnA').addEventListener('pointerleave', upA);
  $('#btnB').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ensureAudio(); if (GM === 'rounds') rCycle(); else cycleItem(); sfx.tap(); renderHotbar() });
  $('#btnMenu').onclick = async () => { ensureAudio(); sfx.tap(); if (GM === 'rounds') { aHeld = false; const v = await say(R.range ? 'Paused · Shooting Range' : curMap() && curMap().pauseLabel ? curMap().pauseLabel() : `Paused · Round ${R.round} · ${R.points} points`, [['Keep playing', 0], ['Quit to title', 1]]); if (v) endRounds(); return } openMenu('bag') };
  $('#btnBuild').onclick = () => { ensureAudio(); sfx.tap(); openMenu('build') };
  $('#binM .x').onclick = closeChest; $('#binM').addEventListener('pointerdown', e => { if (e.target.id === 'binM') closeChest() });
  $('#menu .x').onclick = closeMenu; $('#menu').addEventListener('pointerdown', e => { if (e.target.id === 'menu') closeMenu() });
  $$('#menu .tab').forEach(t => t.onclick = () => { sfx.tap(); $$('#menu .tab').forEach(q => q.classList.toggle('on', q === t)); renderMenu(t.dataset.tab) });
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); keys[k] = true; ensureAudio();
    if (mode !== 'play') return;
    if (dlgOpen) { if (k === ' ' || k === 'enter' || k === 'e') { const b = $('#dialog .dch button'); if (b) b.click(); else $('#dialog').click() } return }
    if (k === ' ' || k === 'e' || k === 'enter') { e.preventDefault(); if (!e.repeat) { aHeld = true; action() } }
    if (GM === 'rounds' && (k === 'b' || k === 'i')) return;
    if (/^[1-8]$/.test(k)) { if (GM === 'rounds') { if (k < 3 && state.inv[+k]) { state.sel = +k; R.relT = 0; hudSig = '' } } else state.sel = hbBase() + (+k - 1); renderHotbar() }
    if (k === 'r' && GM === 'rounds') manualReload();
    if ((k === 'f' || k === 'v') && GM === 'rounds') rMelee();
    if (k === 'q') { if (GM === 'rounds') rCycle(); else cycleItem(); renderHotbar() }
    if (k === 'b') menuOpen ? closeMenu() : openMenu('build');
    if (k === 'i' || k === 'escape') { if ($('#binM').classList.contains('on')) closeChest(); else menuOpen ? closeMenu() : openMenu('bag') }
  });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === ' ' || k === 'e' || k === 'enter') aHeld = false });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') save() });
  document.addEventListener('gesturestart', e => e.preventDefault());
}
function cycleItem() { const n = state.inv.length; for (let k = 1; k <= n; k++) { const j = (state.sel + k) % n; if (state.inv[j]) { state.sel = j; return } } }

// ---------- update ----------
let saveT = 30;
function update(dt) {
  GT += dt;
  for (const p of parts) { p.life -= dt; p.vz -= (p.leaf ? 1.5 : p.smoke ? -1 : 9) * dt; p.z += p.vz * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.z < 0) { p.z = 0; p.vx *= .5; p.vy *= .5; p.vz = 0 } if (p.leaf) p.vx = Math.sin(GT * 3 + p.y * 9) * .6 }
  parts = parts.filter(p => p.life > 0);
  for (const f of floats) f.t += dt; floats = floats.filter(f => f.t < .8);
  for (const f of falling) f.t += dt; for (const f of falling) if (f.t > .9 && !f.done) { f.done = 1; drop('wood', ri(5, 8), f.x + .5 + f.side * 1.2, f.y); leaves(f.x + .5 + f.side * 1.4, f.y, 10); sfx.rock() } falling = falling.filter(f => f.t < 1.3);
  for (const n of notes) { n.t -= dt; if (n.t <= 0 && !n.gone) { n.gone = 1; n.el.classList.add('out'); setTimeout(() => n.el.remove(), 400) } } notes = notes.filter(n => !n.gone || n.t > -1);
  shakeT = Math.max(0, shakeT - dt);
  if (mode !== 'play' || !state) return;
  if (dlgOpen || menuOpen || sleeping) { player.moving = false; return }
  if (GM === 'rounds') rUpdate(dt);
  else { tickTime(dt); updateHorde(dt); updateRoamers(dt); saveT -= dt; if (saveT <= 0) { saveT = 30; save() } }
  player.inv = Math.max(0, player.inv - dt);
  if (player.kx || player.ky) { const nx = player.x + player.kx * dt * 8, ny = player.y + player.ky * dt * 8; if (!pBlocked(nx, player.y)) player.x = nx; if (!pBlocked(player.x, ny)) player.y = ny; player.kx *= Math.pow(.02, dt); player.ky *= Math.pow(.02, dt); if (Math.abs(player.kx) + Math.abs(player.ky) < .02) player.kx = player.ky = 0 }
  let mx = 0, my = 0;
  if (keys.a || keys.arrowleft) mx--; if (keys.d || keys.arrowright) mx++; if (keys.w || keys.arrowup) my--; if (keys.s || keys.arrowdown) my++;
  if (joy && Math.hypot(joy.dx, joy.dy) > .18) { mx = joy.dx; my = joy.dy }
  const act = player.act;
  if (act) {
    act.t += dt; if (!act.hit && act.t >= act.dur * act.hitAt) { act.hit = true; hit(act.tool, act) } if (act.t >= act.dur) player.act = null;
    if (act.tool === 'bat' && (mx || my)) movePlayer(mx, my, dt, .45);   // you can shuffle a little while swinging
  } else if (mx || my) movePlayer(mx, my, dt, 1);
  else player.moving = false;
  updateDrops(dt); updateZombies(dt);
  camFollow(dt);
}
function pBlocked(x, y) { const r = .28; return [[x - r, y - .15], [x + r, y - .15], [x - r, y + .2], [x + r, y + .2]].some(([a, b]) => World.blocks(a, b)) }
function movePlayer(mx, my, dt, k) {
  if (GM === 'rounds' && R && R.riding) return;   // riding the raft
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l }
  const slow = (state.food <= 0 ? .75 : 1) * bayMoveMul(player.x, player.y, false) * (GM === 'rounds' && R && R.spd ? R.spd : 1), sp = 4 * k * slow * (World.ground[idx(Math.floor(player.x), Math.floor(player.y))] === DIRT ? 1.05 : 1);
  const r = .28, pts = (x, y) => [[x - r, y - .15], [x + r, y - .15], [x - r, y + .2], [x + r, y + .2]], key = ([x, y]) => Math.floor(x) + ',' + Math.floor(y);
  const stuck = new Set(pts(player.x, player.y).filter(([x, y]) => World.blocks(x, y)).map(key));
  const col = (x, y) => pts(x, y).some(p => World.blocks(p[0], p[1]) && !stuck.has(key(p)));
  const nx = player.x + mx * sp * dt, ny = player.y + my * sp * dt;
  if (!col(nx, player.y)) player.x = nx; if (!col(player.x, ny)) player.y = ny;
  player.moving = !player.act; player.at += dt;
  if (!player.act) { if (Math.abs(mx) > Math.abs(my) * 1.1) { player.dir = mx < 0 ? 'l' : 'r'; player.side = mx < 0 ? -1 : 1 } else player.dir = my < 0 ? 'n' : 's' }
  const o = World.get(Math.floor(player.x), Math.floor(player.y)); if (o && o.t === 'grass') o.shake = .15;
}

// ---------- render ----------
let cv, ctx, buf, bx, buf2, bx2, SC = 5, camX = 0, camY = 0, dpr = 1, light, lx, viewW = 1, viewH = 1;
function resize() {
  dpr = Math.min(3, devicePixelRatio || 1); cv.width = Math.floor(innerWidth * dpr); cv.height = Math.floor(innerHeight * dpr);
  SC = Math.max(2, Math.round(Math.min(cv.width / (16 * 13), cv.height / (16 * 11.5))));
  viewW = cv.width / SC; viewH = cv.height / SC;
  for (const c of [buf, buf2, light]) { c.width = Math.ceil(viewW) + 2; c.height = Math.ceil(viewH) + 2 }
  bx.imageSmoothingEnabled = false; bx2.imageSmoothingEnabled = false; ctx.imageSmoothingEnabled = false;
  if (player && mode === 'play') snapCam();
}
function camFollow(dt) { const tx = player.x * 16 - viewW / 2, ty = (player.y - .5) * 16 - viewH / 2, k = 1 - Math.exp(-dt * 14); camX += (tx - camX) * k; camY += (ty - camY) * k }
function snapCam() { camX = player.x * 16 - viewW / 2; camY = (player.y - .5) * 16 - viewH / 2 }
function dayLight() { // [darkness 0..1, sunset warmth 0..1]
  if (GM === 'rounds' && R && R.range) return [.12, 0];
  if (GM === 'rounds' && R && R.dark !== undefined) return [R.dark, 0];
  if (GM === 'rounds') return [R && R.power ? .7 - .14 * clamp((GT - R.powerT) / 3, 0, 1) : .7, 0];
  const m = state ? state.time : 1080; if (m < DAY_START) return [.78, 0]; if (m < 7 * 60) return [.3 * (7 * 60 - m) / 60, 0]; if (m < 17 * 60) return [0, 0];
  if (m < 19 * 60) return [(m - 17 * 60) / 120 * .22, (m - 17 * 60) / 120];
  if (m < HORDE_AT) return [.22 + (m - 19 * 60) / 120 * .56, 1 - (m - 19 * 60) / 120];
  return [.78, 0];
}
function render() {
  const bw = buf.width, bh = buf.height;
  let sx = 0, sy = 0; if (shakeT > 0) { sx = rnd(-1, 1) * shakeT * 10; sy = rnd(-1, 1) * shakeT * 10 }
  const cxf = clamp(camX, -16, W * 16 - viewW + 16) + sx, cyf = clamp(camY, -16, H * 16 - viewH + 16) + sy;
  const cx = Math.floor(cxf), cy = Math.floor(cyf), ox = (cxf - cx) * SC, oy = (cyf - cy) * SC;
  bx.setTransform(1, 0, 0, 1, 0, 0); bx.fillStyle = '#3a8fd0'; bx.fillRect(0, 0, bw, bh);
  bx2.setTransform(1, 0, 0, 1, 0, 0); bx2.clearRect(0, 0, bw, bh);
  if (!World.ground) return;
  bx.translate(-cx, -cy); bx2.translate(-cx, -cy);
  const x0 = Math.floor(cx / 16) - 1, y0 = Math.floor(cy / 16) - 1, x1 = Math.ceil((cx + bw) / 16) + 1, y1 = Math.ceil((cy + bh) / 16) + 2;
  const MMap = curMap(); if (MMap && MMap.drawGround) MMap.drawGround(bx, x0, y0, x1, y1, GT); else { drawTerrain(bx, x0, y0, x1, y1, GT); drawSoil(bx, x0, y0, x1, y1) } drawKillFx(bx);
  if (GM === 'rounds' && R && R.map === 'bay') bayDrawGround(bx, x0, y0, x1, y1, GT);
  const showPlayer = player && mode === 'play';
  if (showPlayer && !player.act && !dlgOpen && GM !== 'rounds') {
    const s = selItem(), it = s && ITEMS[s.id], tool = it && it.tool;
    let t = interactTarget() || findCell(isReady);
    if (!t && it) t = it.seed ? findCell(canPlant) : it.water ? findCell(needsWater) : tool === 'hoe' ? findCell(canTill) : it.put ? (() => { const [x, y] = facingCell(); return canTill(x, y) ? { x, y } : null })() : tool && tool !== 'bat' ? findTarget(tool) : null;
    if (t) { bx.strokeStyle = `rgba(255,255,255,${.45 + .2 * Math.sin(GT * 6)})`; bx.lineWidth = 1; bx.strokeRect(t.x * 16 + .5, t.y * 16 + .5, 15, 15) }
  }
  const D = [];
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1 + 2); y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(W - 1, x1 + 1); x++) { const o = World.objs[idx(x, y)]; if (o && o.t !== 'part') D.push([y + (o.t === 'grass' ? .4 : .9), 0, o, x, y]) }
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1 + 1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) { const so = World.soil[idx(x, y)]; if (so && so.c) D.push([y + .7, 4, so, x, y]) }
  for (const d of drops) D.push([d.y, 1, d]);
  for (const f of falling) D.push([f.y + .95, 2, f]);
  for (const z of zombies) D.push([z.y, 3, z]);
  D.sort((a, b) => a[0] - b[0]);
  const py = showPlayer ? player.y : -1e9;
  for (const d of D) {
    const g = d[0] <= py ? bx : bx2;
    if (d[1] === 0) drawObject(g, d[2], d[3], d[4], GT);
    else if (d[1] === 4) drawCrop(g, d[2], d[3], d[4], GT);
    else if (d[1] === 3) drawZombie(g, d[2]);
    else if (d[1] === 1) { const q = d[2], s = AT[ITEMS[q.id].icon][0]; g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(Math.round(q.x * 16 - 3), Math.round(q.y * 16), 6, 2); g.drawImage(s, Math.round(q.x * 16 - s.width / 2), Math.round(q.y * 16 - s.height - q.z * 10 + Math.sin(GT * 4 + q.x) * (q.vz ? 0 : 1))) }
    else { const f = d[2], s = treeSprite(f.o, 0, f.x, f.y), k = Math.min(1, f.t / .9), a = f.side * k * k * 1.45; g.save(); g.globalAlpha = f.t > .9 ? 1 - (f.t - .9) / .4 : 1; g.translate(f.x * 16 + 8, f.y * 16 + 16); g.rotate(a); g.drawImage(s, -s.width / 2, -s.height + 3); g.restore() }
  }
  // fence health bars for anything cracked near you or under attack
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
    const o = World.objs[idx(x, y)]; if (!wallHurt(o) || !showPlayer) continue; if (Math.hypot(x + .5 - player.x, y + .5 - player.y) > 4 && !(o.shake > 0)) continue;
    const w = 12, X = x * 16 + 2, Y = y * 16 - 4, f = o.hp / OBJ[o.t].wall; bx2.fillStyle = INK; bx2.fillRect(X - 1, Y - 1, w + 2, 4); bx2.fillStyle = '#4a3a20'; bx2.fillRect(X, Y, w, 2); bx2.fillStyle = f > .5 ? '#f2c94c' : '#ef8a3c'; bx2.fillRect(X, Y, Math.round(w * f), 2);
  }
  if (GM === 'rounds' && R) rDrawWorld(bx2, GT);
  for (const p of parts) { bx2.globalAlpha = clamp(p.life * 2, 0, 1); bx2.fillStyle = p.col; const sz = p.smoke ? 2 : 1; bx2.fillRect(Math.round(p.x * 16), Math.round(p.y * 16 - p.z * 16), p.leaf || p.smoke ? 2 : 1, sz) } bx2.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, -ox, -oy, bw * SC, bh * SC);
  if (showPlayer) { ctx.setTransform(SC, 0, 0, SC, -cxf * SC, -cyf * SC); drawPlayer(ctx); ctx.setTransform(1, 0, 0, 1, 0, 0) }
  ctx.drawImage(buf2, -ox, -oy, bw * SC, bh * SC);
  // floating damage numbers
  ctx.font = `800 ${Math.round(7 * SC)}px Nunito, sans-serif`; ctx.textAlign = 'center';
  if (GM === 'rounds' && R && showPlayer) rDrawLabels(ctx, cxf, cyf);
  for (const f of floats) { const X = (f.x * 16 - cxf) * SC, Y = (f.y * 16 - f.t * 10 - cyf) * SC; ctx.globalAlpha = 1 - f.t / .8; ctx.fillStyle = '#3a1e08'; ctx.fillText(f.txt, X + SC * .6, Y + SC * .6); ctx.fillStyle = '#fff3d0'; ctx.fillText(f.txt, X, Y) } ctx.globalAlpha = 1;
  // light & night
  const [dark, warm] = dayLight();
  if (warm > 0) { ctx.fillStyle = `rgba(255,140,60,${.16 * warm})`; ctx.fillRect(0, 0, cv.width, cv.height) }
  if (dark > 0) {
    lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, bw, bh); lx.fillStyle = `rgba(10,16,40,${dark})`; lx.fillRect(0, 0, bw, bh);
    lx.globalCompositeOperation = 'destination-out';
    const lamp = (wx, wy, r, a) => { const sx = wx * 16 - cx, sy = wy * 16 - cy; const gr = lx.createRadialGradient(sx, sy, 2, sx, sy, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); lx.fillStyle = gr; lx.fillRect(sx - r, sy - r, r * 2, r * 2) };
    for (let y = Math.max(0, y0 - 5); y <= Math.min(H - 1, y1 + 5); y++) for (let x = Math.max(0, x0 - 5); x <= Math.min(W - 1, x1 + 5); x++) { const o = World.objs[idx(x, y)]; if (!o) continue; if (o.t === 'campfire') lamp(x + .5, y + .2, 46 + Math.sin(GT * 7) * 3, .92); else if (o.t === 'torch') lamp(x + .5, y - .6, (GM === 'rounds' ? 56 : 38) + Math.sin(GT * 6 + x) * 2, .88); else if (o.t === 'perk' && (R.power || o.k === 'second')) lamp(x + .5, y - .4, 26, .8); else if (o.t === 'box') lamp(x + .5, y - .5, 30, .7); else if (o.t === 'rwall' && o.buy) lamp(x + .5, y - .2, 26, .8); else if (o.t === 'pap' && R.power) lamp(x + .5, y - .4, 34, .85); else if (o.t === 'slamp' && lampOn(x, y)) lamp(x + .5, y - .9, 62, .92); else if (o.t === 'bld' && GM === 'rounds' && lampOn(x + 2, y)) lamp(x + o.w / 2, y - .3, 30 + o.w * 4, .45) }
    if (GM === 'rounds' && R && R.map === 'bay') bayLights(lamp, lx, cx, cy);
    if (MMap && MMap.lights) MMap.lights(lamp, x0, y0, x1, y1);
    if (showPlayer) lamp(player.x, player.y - .5, GM === 'rounds' ? 44 : 30, GM === 'rounds' ? .7 : .5);
    ctx.drawImage(light, -ox, -oy, bw * SC, bh * SC);
    if (dark > .3) { ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 10; k++) { const fx = (hash(k, 1) * W * 16 + Math.sin(GT * .4 + k) * 20 - cxf) * SC, fy = (hash(k, 2) * H * 16 + Math.cos(GT * .3 + k) * 14 - cyf) * SC; if (fx < 0 || fy < 0 || fx > cv.width || fy > cv.height) continue; ctx.fillStyle = `rgba(200,255,150,${.4 + .4 * Math.sin(GT * 3 + k * 2)})`; ctx.fillRect(Math.round(fx), Math.round(fy), SC, SC) } ctx.globalCompositeOperation = 'source-over' }
  }
}
function drawPlayer(g) {
  const p = player, fx = p.x * 16, fy = p.y * 16;
  if (p.inv > 0 && Math.floor(p.inv * 14) % 2) return;   // blink after getting bitten
  g.fillStyle = 'rgba(30,20,10,.25)'; g.beginPath(); g.ellipse(fx, fy, 5, 2, 0, 0, 7); g.fill();
  let anim, fr = 0, flip = false;
  if (p.act) { anim = p.act.anim; const ns = (p.dir === 'n' || p.dir === 's') && ATMETA.char.counts[anim + '_' + p.dir]; if (ns) anim += '_' + p.dir; fr = Math.min(ATMETA.char.counts[anim] - 1, Math.floor(p.act.t / p.act.dur * ATMETA.char.counts[anim])); flip = ns ? false : p.side < 0 }
  else if (p.moving) { anim = p.dir === 'n' ? 'walk_n' : p.dir === 's' ? 'walk_s' : 'walk'; fr = Math.floor(p.at * 12); flip = p.dir === 'l' }
  else { anim = p.dir === 'n' ? 'idle_n' : p.dir === 's' ? 'idle_s' : 'idle'; fr = Math.floor(GT * 6); flip = p.dir === 'l' }
  if (GM === 'rounds') rDrawGun(g, true);
  drawChar(g, look, anim, fr, fx, fy, flip, true);
  if (GM === 'rounds') rDrawGun(g, false);
}

// ---------- art made at load time ----------
// the sword in the swing animation becomes a wooden baseball bat; a few new icons
function makeArt() {
  // steel blue-greys become wood (the swoosh turns a pale tan); the red grip becomes dark tape
  const MAP = [[[191, 203, 219], [238, 204, 146]], [[137, 155, 178], [200, 138, 82]], [[88, 106, 135], [150, 92, 52]], [[56, 69, 101], [98, 58, 38]],
    [[194, 69, 50], [84, 74, 84]], [[117, 61, 58], [60, 52, 60]], [[63, 39, 49], [40, 34, 40]]];
  for (const k of ['ch_tool_attack', 'ch_tool_attack_s', 'ch_toolr_attack_n']) if (AT[k]) AT[k] = AT[k].map(c => recolor(c, (r, g, b) => {
    for (const [f, t] of MAP) if (Math.abs(r - f[0]) + Math.abs(g - f[1]) + Math.abs(b - f[2]) < 8) return t;
    if (b > r + 15 && r > 40) { const l = lumOf(r, g, b); return l > 170 ? [238, 204, 146] : l > 130 ? [200, 138, 82] : [150, 92, 52] } return null;
  }));
  const mk = (k, f) => { const c = mkc(16, 16), g = c.getContext('2d'), R = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h) }; f(R, g); AT[k] = [c] };
  const bat = (R, nails) => {
    for (let i = 0; i < 12; i++) { const x = 2 + i, y = 13 - i, w = i > 6 ? 3 : 2; R(INK, x - 1, y - 1, w + 2, w + 2) }
    for (let i = 0; i < 12; i++) { const x = 2 + i, y = 13 - i, w = i > 6 ? 3 : 2; R(i < 4 ? '#4a3a4a' : '#c88a50', x, y, w, w); if (i >= 4) R('#e8b878', x, y, 1, 1) }
    if (nails) for (const [x, y] of [[10, 2], [13, 5], [12, 1], [9, 6], [14, 3]]) { R('#d8dce0', x, y, 1, 1) }
  };
  mk('ic_bat', R => bat(R, 0)); mk('ic_nailbat', R => bat(R, 1));
  mk('ic_scrap', R => { R(INK, 2, 6, 8, 7); R('#9aa0a8', 3, 7, 6, 5); R('#c8ccd2', 3, 7, 6, 1); R('#6a7078', 4, 10, 4, 1); R(INK, 8, 3, 6, 6); R('#b8865a', 9, 4, 4, 4); R('#d8a878', 9, 4, 4, 1); R(INK, 6, 11, 8, 4); R('#7a8088', 7, 12, 6, 2); R('#a8aeb6', 7, 12, 3, 1); R(INK, 11, 9, 2, 2) });
  mk('ic_bandage', R => { R(INK, 2, 4, 12, 9); R('#f4efe4', 3, 5, 10, 7); R('#d8d0c0', 3, 10, 10, 1); R(INK, 10, 4, 4, 9); R('#e4dccc', 11, 5, 2, 7); R('#e04a3a', 5, 6, 2, 5); R('#e04a3a', 4, 7, 4, 3) });
  mk('ic_water', R => { R(INK, 3, 4, 10, 11); R('#8a8e96', 4, 5, 8, 9); R('#a8aeb6', 4, 5, 2, 9); R('#4fa4e8', 4, 5, 8, 2); R('#8ad0ff', 5, 5, 3, 1); R(INK, 2, 2, 12, 1); R(INK, 2, 2, 1, 3); R(INK, 13, 2, 1, 3) });
  mk('ic_fence', R => { for (const yy of [5, 10]) { R(INK, 0, yy - 1, 16, 3); R(WD[1], 0, yy, 16, 1) } for (const x of [2, 11]) { R(INK, x, 1, 4, 15); R(WD[1], x + 1, 2, 2, 13); R(WD[2], x + 1, 2, 1, 13); R(WD[3], x + 1, 2, 2, 1) } });
  mk('ic_wall', R => { R(INK, 0, 4, 16, 12); R(ST[1], 1, 5, 14, 10); for (const [yy, off] of [[5, 0], [9, 3], [13, 0]]) { R(ST[3], 1, yy, 14, 1); for (let xx = 3 + off; xx < 15; xx += 6) R(ST[0], xx, yy + 1, 1, 3) } R(INK, 0, 3, 16, 2); R(ST[2], 1, 3, 14, 1) });
  mk('ic_gate', R => { const P = (c, a, b, w = 1, h = 1) => R(c, a + 8, b + 15, w, h); drawGate(P, false, false, false, false) });
  AT.ic_torch = AT.torch; AT.ic_barrel = AT.barrel;
  makeTent(); makeZombies();
}

// ---------- title / start ----------
function showTitle() {
  mode = 'title'; $('#title').classList.add('on'); $('#hud').classList.remove('on');
  const tb = $('#tbtns'); tb.innerHTML = ''; const mk = (t, fn, alt) => { const b = document.createElement('button'); b.className = 'btn big' + (alt ? ' alt' : ''); b.textContent = t; b.onclick = () => { ensureAudio(); sfx.tap(); fn(b) }; tb.appendChild(b) };
  mk('Campaign · 50 levels', () => campaignFromTitle());
  mk('Shooting Range', () => rangeFromTitle(), true);
  mk(`Town Rounds${+(localStorage.getItem(BEST_KEY) || 0) ? ' · best ' + localStorage.getItem(BEST_KEY) : ''}`, () => roundsFromTitle(), true);
}
function newGame() {
  $('#title').classList.remove('on'); zombies = [];
  openCreator(lk => { const seed = ri(1, 1e9); genHome(seed); state = G.state = freshState(lk, seed); player = mkPlayer(state.px, state.py); look = buildCharacter(lk); drops = []; FF.dirty = 1; startPlay(true); save() });
}
function startPlay(fresh) {
  mode = 'play'; paused = false; $('#title').classList.remove('on'); $('#hud').classList.add('on'); snapCam(); hudSig = ''; zombies = []; FF.dirty = 1; roamT = fresh ? 25 : 15;
  if (!fresh && state.horde && !state.horde.done) { state.horde.spawned = state.horde.killed; state.horde.t = 2 }
  updateHUD();
  if (fresh) { banner(state.look.farm); setTimeout(() => say(`Welcome to ${state.look.farm}, ${state.look.name}. The woods are crawling with zombies, and at 9 every night a horde comes looking for you, bigger each night. Your old fence has holes in it. Chop a tree for wood, then open your Bag → Build to make fences and patch the gaps. Dig soil with the hoe and plant your seeds so you’ll have food. When the horde comes, grab your bat and defend your camp!`), 900) }
  else { banner(`Day ${state.day}`); awayReport() }
}
let last = 0, hudT = 0;
function loop(t) {
  const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
  try {
    update(dt);
    if (mode === 'title') { camX = 24 * 16 + Math.sin(GT * .05) * 120 - viewW / 2; camY = 18 * 16 + Math.cos(GT * .04) * 60 - viewH / 2 }
    render(); hudT -= dt; if (hudT <= 0 && mode === 'play' && state) { hudT = .1; updateHUD() }
  } catch (e) { console.error(e) }
  requestAnimationFrame(loop);
}
async function boot() {
  cv = $('#c'); ctx = cv.getContext('2d'); buf = mkc(10, 10); bx = buf.getContext('2d'); buf2 = mkc(10, 10); bx2 = buf2.getContext('2d'); light = mkc(10, 10); lx = light.getContext('2d');
  resize(); addEventListener('resize', resize);
  await loadAtlas(); bakeTerrain(); makeArt(); makeRoundsArt(); genHome(4242);
  $('#loading').remove(); setupInput(); showTitle(); requestAnimationFrame(loop);
  try { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { }) } catch (e) { }
  window.ZL = { get state() { return state }, get player() { return player }, get zombies() { return zombies }, World, action, addItem, save, load, spawnZombie, startHorde, newDay, FF, hurtZombie };
}
