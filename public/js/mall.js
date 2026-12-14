// My Little Zombieland — DEAD MALL: a big (90 x 64) Town Rounds map in an abandoned shopping mall.
// Eight areas, the Mall Express train around the atrium (it runs zombies over), three traps in the corridors,
// a Mall Cop boss every few rounds, and a hidden way out (spoilers in the README).
'use strict';
(() => {
const MW = 90, MH = 64;
// floor kinds (only used for drawing; every walkable cell is DIRT underneath)
const F = { lot: 0, grass: 1, wall: 2, hall: 3, dept: 4, arcade: 5, toys: 6, cinema: 7, sports: 8, food: 9, dock: 10, sec: 11 };
const MZ = { food: 'Food Court', hall: 'Grand Atrium', dept: 'Department Store', arcade: 'Arcade', toys: 'Toy Store', cinema: 'Cinema', sports: 'Sports Shop', dock: 'Loading Dock', sec: 'Security Office' };
Object.assign(ZONES, MZ);
Object.assign(OBJ, { mwall: { solid: 1 }, md: { solid: 1 }, manq: { solid: 1 }, tstop: { solid: 1 }, mtrap: { solid: 1 }, prize: { solid: 1 }, sdoor: { solid: 1 }, truck: { solid: 1 }, gdoor: { solid: 1 }, fountain: { solid: 1 }, mpick: { solid: 0 } });
Object.assign(PARTS, { card: 'Security Keycard', keys: 'Truck Keys', batt: 'Truck Battery' });
const TRAPS = {
  zap: { n: 'Turnstile Zapper', cost: 750, dur: 20, cd: 45 },
  fire: { n: 'Popcorn Furnace', cost: 1000, dur: 20, cd: 50 },
  spin: { n: 'Revolving Blades', cost: 750, dur: 20, cd: 45 },
};
let BAKE = null, TRACK = [], STOPS = [];

function gen() {
  makeMallArt();
  const g = World.ground = new Uint8Array(W * H).fill(DIRT), o = World.objs = new Array(W * H).fill(null), fl = R.fl = new Uint8Array(W * H).fill(F.lot);
  World.soil = {}; if (!World.CAMP0) World.CAMP0 = World.CAMP; World.CAMP = { x0: -99, y0: -99, x1: -98, y1: -98 };
  const put = (x, y, ob) => { o[idx(x, y)] = ob };
  const rect = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { fl[idx(x, y)] = f; o[idx(x, y)] = null } };
  // the parking lot all around, with a strip of trees at the very edge
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 2) { fl[idx(x, y)] = F.grass; put(x, y, { t: 'wild', k: pick(['oak', 'tree2']), v: ri(0, 3) }) }
  // the mall: one solid block of wall, then the shops and halls are carved out of it
  for (let y = 8; y <= 55; y++) for (let x = 7; x <= 82; x++) { fl[idx(x, y)] = F.wall; put(x, y, { t: 'mwall' }) }
  rect(32, 45, 57, 54, F.food); rect(22, 26, 67, 37, F.hall); rect(8, 9, 17, 37, F.dept); rect(23, 9, 43, 23, F.arcade); rect(46, 9, 66, 23, F.toys);
  rect(72, 9, 81, 37, F.cinema); rect(8, 45, 28, 54, F.sports); rect(61, 45, 81, 54, F.dock); rect(62, 40, 68, 43, F.sec);
  // corridors between areas (three of them have traps in them)
  rect(18, 31, 21, 32, F.hall); rect(68, 31, 71, 32, F.hall); rect(44, 38, 45, 44, F.hall); rect(32, 24, 33, 25, F.hall); rect(56, 24, 57, 25, F.hall);
  rect(44, 15, 45, 16, F.arcade); rect(29, 49, 31, 50, F.food); rect(12, 38, 13, 44, F.dept); rect(58, 49, 60, 50, F.food); rect(18, 19, 22, 20, F.dept); rect(67, 19, 71, 20, F.toys); rect(76, 38, 77, 44, F.cinema);
  // doors you buy (security shutters), two tiles wide
  const door = (cells, cost, to2, id) => cells.forEach(([x, y]) => put(x, y, { t: 'door', cost, to2, id }));
  door([[44, 44], [45, 44]], 750, ['food', 'hall'], 'd1');
  door([[18, 31], [18, 32]], 1000, ['dept', 'hall'], 'd2');
  door([[71, 31], [71, 32]], 1000, ['cinema', 'hall'], 'd3');
  door([[32, 24], [33, 24]], 1250, ['arcade', 'hall'], 'd4');
  door([[56, 24], [57, 24]], 1250, ['toys', 'hall'], 'd5');
  door([[44, 15], [44, 16]], 1000, ['arcade', 'toys'], 'd6');
  door([[29, 49], [29, 50]], 1000, ['sports', 'food'], 'd7');
  door([[12, 38], [13, 38]], 1000, ['dept', 'sports'], 'd8');
  door([[60, 49], [60, 50]], 1250, ['dock', 'food'], 'd9');
  door([[76, 38], [77, 38]], 1250, ['cinema', 'dock'], 'd10');
  door([[22, 19], [22, 20]], 1000, ['arcade', 'dept'], 'd11');
  door([[71, 19], [71, 20]], 1000, ['cinema', 'toys'], 'd12');
  put(65, 44, { t: 'sdoor' }); fl[idx(65, 44)] = F.sec;
  // which area every floor cell belongs to (doors are the borders)
  const zm = R.zm = new Array(W * H).fill(null), seeds = { food: [44, 50], hall: [30, 31], dept: [12, 20], arcade: [33, 15], toys: [55, 15], cinema: [76, 20], sports: [18, 50], dock: [70, 48], sec: [65, 41] };
  for (const z in seeds) { const st = [idx(...seeds[z])]; zm[st[0]] = z; while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (!inb(a, b)) continue; const j = idx(a, b), q = o[j]; if (zm[j] || fl[j] < F.hall || (q && (q.t === 'door' || q.t === 'sdoor' || q.t === 'mwall'))) continue; zm[j] = z; st.push(j) } } }
  // boarded-up glass doors on the outside walls; zombies climb in through these
  const win = (x, y, ox, oy) => { const zone = zm[idx(x - ox, y - oy)]; put(x, y, { t: 'win', hp: 6, zone, ox, oy }) };
  for (const y of [14, 23, 32]) win(7, y, -1, 0); win(12, 8, 0, -1);
  win(28, 8, 0, -1); win(40, 8, 0, -1); win(50, 8, 0, -1); win(62, 8, 0, -1); win(76, 8, 0, -1);
  for (const y of [14, 24, 33]) win(82, y, 1, 0);
  win(7, 48, -1, 0); win(7, 52, -1, 0); win(14, 55, 0, 1); win(24, 55, 0, 1);
  win(36, 55, 0, 1); win(47, 55, 0, 1); win(54, 55, 0, 1);
  win(64, 55, 0, 1); win(78, 55, 0, 1); win(82, 48, 1, 0); win(82, 52, 1, 0);
  // wall guns, the power switch, the loading dock's roll-up door
  const buy = (x, y, k) => put(x, y, { t: 'rwall', buy: k });
  buy(41, 55, 'pistol'); buy(35, 44, 'shotgun'); buy(53, 44, 'machete'); buy(27, 25, 'smg'); buy(7, 27, 'rifle');
  put(79, 8, { t: 'power' });
  for (let x = 70; x <= 74; x++) put(x, 55, { t: 'gdoor' });
  const foot = (x0, yb, w, h, ob) => { for (let y = yb - h + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) put(x, y, (x === x0 && y === yb) ? ob : { t: 'part', ox: x0, oy: yb }) };
  foot(70, 53, 5, 3, { t: 'truck', w: 5 });
  foot(42, 33, 6, 4, { t: 'fountain', w: 6 });
  // perks, the Upgrade Anvil, the Mystery Box
  put(56, 46, { t: 'perk', k: 'second' }); put(9, 10, { t: 'perk', k: 'tough' }); put(24, 10, { t: 'perk', k: 'quick' }); put(80, 46, { t: 'perk', k: 'fizz' });
  put(60, 10, { t: 'pap' }); R.papAt = [60.5, 10.4];
  R.boxSpots = [[30, 29], [15, 36], [25, 47], [64, 21], [79, 36], [80, 53]]; R.boxAt = ri(0, 2); placeBox();
  // the Mall Express: a loop of track around the atrium with four stops
  TRACK = []; for (let x = 23; x <= 66; x++) TRACK.push([x, 27]); for (let y = 28; y <= 36; y++) TRACK.push([66, y]); for (let x = 65; x >= 23; x--) TRACK.push([x, 36]); for (let y = 35; y >= 28; y--) TRACK.push([23, y]);
  const ti = (x, y) => TRACK.findIndex(c => c[0] === x && c[1] === y);
  STOPS = [{ n: 'North', i: ti(44, 27), sign: [44, 26] }, { n: 'East', i: ti(66, 34), sign: [67, 34] }, { n: 'South', i: ti(42, 36), sign: [42, 37] }, { n: 'West', i: ti(23, 34), sign: [22, 34] }];
  STOPS.forEach((s, k) => put(s.sign[0], s.sign[1], { t: 'tstop', st: k }));
  R.tr = { s: STOPS[2].i, at: 2, goal: 2, moving: false, hitCD: new WeakMap() };
  // traps: the cells that get dangerous, and a switch at each end
  R.traps = [
    { id: 'zap', cells: [], sw: [[46, 37], [46, 45]], t: 0, cdT: 0 },
    { id: 'fire', cells: [], sw: [[67, 30], [72, 30]], t: 0, cdT: 0 },
    { id: 'spin', cells: [], sw: [[22, 30], [17, 30]], t: 0, cdT: 0 },
  ];
  for (let y = 38; y <= 43; y++) for (const x of [44, 45]) R.traps[0].cells.push([x, y]);
  for (let x = 68; x <= 70; x++) for (const y of [31, 32]) R.traps[1].cells.push([x, y]);
  for (let x = 19; x <= 21; x++) for (const y of [31, 32]) R.traps[2].cells.push([x, y]);
  R.traps.forEach((tp, k) => tp.sw.forEach(([x, y]) => put(x, y, { t: 'mtrap', k })));
  // hidden things
  put(14, 12, { t: 'manq', k: 0 }); put(26, 46, { t: 'manq', k: 1 }); put(63, 12, { t: 'manq', k: 2 });
  foot(23, 12, 3, 1, { t: 'prize', w: 3 });
  // ---- furniture, shop by shop (all placed by hand) ----
  const md = (x, y, k) => { if (!o[idx(x, y)]) put(x, y, { t: 'md', k }) };
  for (const y of [15, 19, 23, 28]) for (const x of [10, 11, 14, 15]) md(x, y, 'rack');                  // department store: clothes racks
  for (const x of [30, 32, 34, 36]) md(x, 9, 'cab'); for (const x of [27, 29, 31, 35, 37, 39]) md(x, 18, 'cab'); for (const x of [30, 32, 34, 36, 38]) md(x, 13, 'cab'); md(43, 9, 'cab'); md(43, 22, 'cab');   // arcade
  for (const x of [49, 50, 51, 52, 59, 62]) { md(x, 13, 'shelf'); md(x, 17, 'shelf') } foot(53, 21, 2, 2, { t: 'md', k: 'teddy', w: 2 });   // toy store
  for (const y of [13, 16, 19, 22, 25]) for (const x of [73, 74, 75, 78, 79, 80]) md(x, y, 'seat');          // cinema seats (the screen is on the wall)
  for (const y of [48, 51]) for (const x of [14, 15, 16, 17, 20, 21, 22, 23]) md(x, y, 'rack2');            // sports shop
  for (const [x, y] of [[36, 48], [40, 48], [50, 48], [54, 48], [36, 51], [40, 51], [50, 51], [54, 51]]) md(x, y, 'table');   // food court
  foot(37, 45, 3, 1, { t: 'md', k: 'stand', w: 3, v: 0 }); foot(49, 45, 3, 1, { t: 'md', k: 'stand', w: 3, v: 1 });
  for (const [x, y] of [[62, 46], [63, 46], [62, 47], [62, 52], [68, 46], [69, 46]]) md(x, y, 'crate');      // loading dock
  md(66, 49, 'fork');
  for (const [x, y] of [[28, 29], [61, 29], [28, 34], [61, 34], [26, 37], [63, 37], [36, 26], [52, 26]]) md(x, y, 'plant');   // atrium
  md(35, 31, 'bench'); md(54, 32, 'bench'); md(37, 29, 'kiosk'); md(52, 34, 'kiosk');
  for (const [x, y] of [[63, 41], [67, 41]]) md(x, y, 'monitor');
  // department store: a perfume counter island, fitting rooms, palms
  foot(11, 33, 4, 2, { t: 'md', k: 'counter', w: 4 }); for (const y of [17, 18, 19, 20]) md(8, y, 'fit'); md(16, 10, 'palm'); md(9, 36, 'palm'); md(16, 24, 'trash');
  // arcade: air hockey, a claw machine
  foot(25, 16, 2, 1, { t: 'md', k: 'airh', w: 2 }); foot(39, 21, 2, 1, { t: 'md', k: 'airh', w: 2 }); md(42, 17, 'claw'); md(23, 22, 'trash');
  // toy store: a ball pit and a toy castle
  foot(58, 21, 3, 2, { t: 'md', k: 'ballpit', w: 3 }); foot(47, 11, 2, 2, { t: 'md', k: 'castle', w: 2 });
  // cinema lobby: concession stand, popcorn machine
  foot(78, 32, 3, 1, { t: 'md', k: 'concess', w: 3 }); md(81, 31, 'popcorn'); md(73, 36, 'palm'); md(75, 28, 'trash');
  // sports shop: basketball hoop, treadmills, a kayak
  md(10, 45, 'hoop'); for (const x of [17, 19, 21]) md(x, 54, 'tread'); foot(25, 51, 2, 1, { t: 'md', k: 'kayak', w: 2 });
  // food court: a burger stand, bins, palms
  foot(55, 45, 3, 1, { t: 'md', k: 'stand', w: 3, v: 2 }); md(43, 47, 'trash'); md(46, 52, 'trash'); md(32, 45, 'palm'); md(57, 54, 'palm');
  // loading dock: a conveyor, pallets, boxes
  foot(76, 50, 4, 1, { t: 'md', k: 'conv', w: 4 }); for (const [x, y] of [[64, 50], [65, 50], [66, 53], [67, 53], [68, 53]]) md(x, y, (x + y) % 2 ? 'pallet' : 'boxes');
  // atrium: escalators, the mall directory, bins
  foot(31, 33, 2, 3, { t: 'md', k: 'escal', w: 2 }); foot(57, 32, 2, 3, { t: 'md', k: 'escal', w: 2 }); md(30, 26, 'dir'); md(59, 37, 'dir'); md(48, 26, 'trash'); md(38, 37, 'trash');
  // shopping carts left lying around
  for (const [x, y] of [[50, 53], [34, 49], [20, 46], [12, 26], [36, 11], [64, 15], [79, 21], [72, 47], [40, 31], [62, 27 + 1]]) md(x, y, 'cart');                                             // security office
  // ceiling vents (zombies drop out of these) and ceiling lights
  R.vents = [[25, 30], [64, 32], [36, 34], [53, 29], [34, 53], [56, 49], [10, 21], [16, 33], [26, 21], [42, 12], [48, 21], [65, 13], [74, 20], [80, 28], [9, 47], [27, 53], [63, 53], [79, 48]];
  R.lights = []; for (let y = 9; y < 55; y++) for (let x = 8; x < 82; x++) { const f = fl[idx(x, y)]; if (f >= F.hall && (x % 5 === 2) && (y % 5 === 1)) R.lights.push([x + .5, y + .5, ((x * 7 + y * 3) % 3) === 0]) }
  R.sky = [[30, 31], [38, 28], [51, 35], [59, 30]];
  R.start = [44.5, 50.7]; R.open = { food: 1 }; R.parts = {}; R.escape = null; R.riding = false; R.nextBoss = 6; R.bossQ = [];
  R.escName = 'Truck'; R.escMsg = 'The truck is ready! Get in!';
  R.ee = { heads: {}, chime: 0, tickets: 0, card: false, open: false, keys: false, batt: false, battBoss: false };
  bakeMall();
}

// ---------- where things are ----------
const zone = (x, y) => (R.zm && inb(x, y) && R.zm[idx(x, y)]) || 'out';
const pathPos = s => { const L = TRACK.length, i = Math.floor(((s % L) + L) % L), f = (((s % L) + L) % L) - i, a = TRACK[i], b = TRACK[(i + 1) % L]; return [a[0] + .5 + (b[0] - a[0]) * f, a[1] + .5 + (b[1] - a[1]) * f] };
const carPos = k => pathPos(R.tr.s - k * 1.35);

// ---------- zombies: through the boarded doors, or down from the ceiling vents ----------
function spawn() {
  const wins = [], vents = R.vents.filter(([x, y]) => R.open[zone(x, y)] && Math.hypot(x + .5 - player.x, y + .5 - player.y) > 7 && !World.solid(x, y));
  World.objs.forEach((o, i) => { if (o && o.t === 'win' && R.open[o.zone]) wins.push([i % W, (i / W) | 0, o]) });
  const r = R.round, sprint = r >= 4 && Math.random() < Math.min(.16 * (r - 3), .8), jog = !sprint && r >= 2 && Math.random() < Math.min(.25 * (r - 1), .9), hp = zHp(r);
  const mk = (x, y) => zombies.push({ x: x + .5, y: y + .8, v: ri(0, ZFR.length - 1), kind: 'horde', run: sprint, hp, max: hp, sp: (sprint ? 2.2 : jog ? 1.45 : r === 1 ? .8 : .9) * rnd(.92, 1.1), dir: 's', side: 1, at: rnd(0, 5), moving: false,
    st: 'chase', wt: 0, wx: x, wy: y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: rnd(2, 8), spawn: .8, dmg: 50 });
  if (vents.length && (Math.random() < .35 || !wins.length)) { const [x, y] = pick(vents); mk(x, y); R.ventPuff = { x, y, t: 0 }; return true }
  for (let k = 0; k < 20 && wins.length; k++) {
    const [wx, wy, o] = pick(wins), x = wx + o.ox * ri(2, 3) + (o.oy ? ri(-2, 2) : 0), y = wy + o.oy * ri(2, 3) + (o.ox ? ri(-2, 2) : 0);
    if (!inb(x, y) || World.solid(x, y)) continue; mk(x, y); return true;
  }
  return false;
}
// the Mall Cop: a big, tough boss. One of them (late in the hidden quest) carries the truck's battery.
function spawnBoss(batt) {
  const opts = [];
  World.objs.forEach((o, i) => { if (o && o.t === 'win' && R.open[o.zone]) { const x = (i % W) + o.ox * 3, y = ((i / W) | 0) + o.oy * 3; if (inb(x, y) && !World.solid(x, y) && Math.hypot(x - player.x, y - player.y) > 9) opts.push([x, y]) } });
  for (const [x, y] of R.vents) if (R.open[zone(x, y)] && Math.hypot(x - player.x, y - player.y) > 9 && !World.solid(x, y)) opts.push([x, y]);
  if (!opts.length) return false;
  const [x, y] = pick(opts), hp = 150 + 12 * R.round;
  zombies.push({ x: x + .5, y: y + .8, v: ri(0, ZFR.length - 1), kind: 'boss', boss: true, big: 1.55, batt: !!batt, run: false, hp, max: hp, sp: 1.2, dir: 's', side: 1, at: 0, moving: false,
    st: 'chase', wt: 0, wx: x, wy: y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: 1, spawn: .8, dmg: 75 });
  banner('The Mall Cop is here!', true); sfx.horde(); sfx.whistle();
  return true;
}
function nextRound() {
  if (R.round >= R.nextBoss) { R.bossQ.push({ t: 8, batt: false }); R.nextBoss += 4 }
  if (R.ee.keys && !R.ee.batt && !R.ee.battBoss) { R.ee.battBoss = true; R.bossQ.push({ t: 5, batt: true }) }
}
function died(z) {
  if (!z.boss) return;
  addPoints(500); R.pws.push({ k: 'ammo', x: z.x, y: z.y - .2, t: 0 });
  if (z.batt) { const c = freeNear(z.x, z.y); if (c) World.place(c[0], c[1], { t: 'mpick', k: 'batt' }); toast('He dropped something heavy…') }
}
function freeNear(fx, fy) { let best = null, bd = 1e9; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (World.objs[idx(x, y)] || R.fl[idx(x, y)] < F.hall) continue; const d = Math.hypot(x + .5 - fx, y + .5 - fy); if (d < bd) { bd = d; best = [x, y] } } return best }
function killBy(z, how) {
  z.dead = 1; z.fade = 1; poof(z.x, z.y); if (z.kind === 'horde') R.killed++; rOnKill(z, false);
  if (how === 'train' && R.ee.chime && !R.ee.card) { R.ee.tickets++; floats.push({ x: z.x, y: z.y - 1.4, t: 0, txt: '+1 ticket' }); if (R.ee.tickets === 20) sfx.boxDone() }
}

// ---------- every frame ----------
function update(dt) {
  // boss queue
  for (const b of R.bossQ) { b.t -= dt; if (b.t <= 0 && R.phase === 'active' && spawnBoss(b.batt)) b.done = 1 }
  R.bossQ = R.bossQ.filter(b => !b.done);
  if (R.bossLost) { R.bossLost = 0; const lostBatt = R.ee.battBoss && !R.ee.batt && !zombies.some(z => z.batt && !z.dead); R.bossQ.push({ t: 3, batt: lostBatt }) }
  // the train
  const T = R.tr, L = TRACK.length;
  if (T.moving) {
    const goalS = STOPS[T.goal].i, rem = ((goalS - T.s) % L + L) % L, step = 5 * dt;
    if (rem <= step) { T.s = goalS; T.moving = false; T.at = T.goal; sfx.bell2(); if (R.riding) { R.riding = false; const [x, y] = carPos(0); player.x = x; player.y = y + .2 } }
    else T.s = (T.s + step) % L;
    if (R.riding) { const [x, y] = carPos(0); player.x = x; player.y = y + .2 }
    if (Math.random() < dt * 3) sfx.chug();
    for (const z of zombies) { if (z.dead || z.spawn > 0) continue; for (let k = 0; k < 3; k++) { const [cx, cy] = carPos(k); if (Math.hypot(z.x - cx, z.y - .2 - cy) < .75) {
      if (z.boss) { if (!(T.hitCD.get(z) > GT)) { T.hitCD.set(z, GT + .6); hurtZombie(z, 40, false); z.kx = (z.x - cx) * .6; z.ky = (z.y - cy) * .6 } }
      else { killBy(z, 'train'); sfx.bonk(); shake(.15) } break } } }
  }
  // traps
  const px = Math.floor(player.x), py = Math.floor(player.y - .1);
  for (const tp of R.traps) {
    tp.cdT = Math.max(0, tp.cdT - dt); if (tp.t <= 0) continue; tp.t -= dt;
    if (tp.id === 'zap' && Math.random() < dt * 10) sfx.zap2(); if (tp.id === 'fire' && Math.random() < dt * 6) sfx.flame(); if (tp.id === 'spin' && Math.random() < dt * 8) sfx.whir();
    const inT = (x, y) => tp.cells.some(c => c[0] === Math.floor(x) && c[1] === Math.floor(y - .1));
    for (const z of zombies) { if (z.dead || z.spawn > 0 || !inT(z.x, z.y)) continue; if (z.boss) { R.quietHit = true; hurtZombie(z, 60 * dt, false); R.quietHit = false } else killBy(z, 'trap') }
    if (!R.riding && inT(player.x, player.y) && player.inv <= 0) rHurtPlayer({ dmg: 50, x: player.x, y: player.y + 1 });
    if (tp.id === 'fire' && Math.random() < dt * 30) { const [x, y] = pick(tp.cells); parts.push({ x: x + rnd(.1, .9), y: y + rnd(.3, 1), z: .1, vx: rnd(-.3, .3), vy: 0, vz: rnd(1.5, 3), col: pick(['#ffb03a', '#ffe86a', '#ef5a3c']), life: rnd(.2, .45) }) }
  }
  if (R.ventPuff) { R.ventPuff.t += dt; if (R.ventPuff.t > .6) R.ventPuff = null }
  if (R.ee.chime && R.ee.chime < 4) R.ee.chime += dt * .5;
  if (R.escape && !R.escape.ready) { R.escape.t -= dt; if (R.escape.t <= 0) { R.escape.ready = true; banner('The truck is ready! Get in!'); sfx.powerup(); sfx.crash() } }
  void px; void py;
}

// ---------- things to press ----------
function targetAt(o, x, y) {
  if (o.t === 'tstop') { const T = R.tr; if (T.moving) return { kind: 'info', label: 'The Mall Express is on its way…' }; if (T.at === o.st) return { kind: 'map_ride', o, x, y, label: `Ride the Mall Express to the ${STOPS[(o.st + 1) % 4].n} stop`, cost: 250 }; return { kind: 'map_call', o, x, y, label: 'Call the Mall Express' } }
  if (o.t === 'mtrap') { const tp = R.traps[o.k], d = TRAPS[tp.id]; if (!R.power) return { kind: 'info', label: `${d.n} — needs the power on` }; if (tp.t > 0) return { kind: 'info', label: `The ${d.n} is on!` }; if (tp.cdT > 0) return { kind: 'info', label: `${d.n} recharging (${Math.ceil(tp.cdT)}s)` }; return { kind: 'map_trap', o, x, y, label: `${d.n}: turn on for ${d.dur}s`, cost: d.cost } }
  if (o.t === 'prize') { const E = R.ee; if (E.card) return null; if (E.chime < 1) return { kind: 'info', label: 'The prize counter is closed.' }; if (E.tickets < 20) return { kind: 'info', label: `Prize counter: ${E.tickets} / 20 tickets` }; return { kind: 'map_card', o, x, y, label: 'Trade 20 tickets for the Security Keycard' } }
  if (o.t === 'sdoor') { if (!R.ee.card) return { kind: 'info', label: 'Security Office. It’s locked.' }; return { kind: 'map_sdoor', o, x, y, label: 'Swipe the Security Keycard' } }
  if (o.t === 'mpick') return { kind: 'map_pick', o, x, y, label: `Take the ${PARTS[o.k]}` };
  if (o.t === 'truck') { const E = R.ee;
    if (R.escape && R.escape.ready) return { kind: 'map_escape', o, x, y, label: 'ESCAPE! Drive out of the mall' };
    if (R.escape) return { kind: 'info', label: `Opening the dock door… hold out ${Math.ceil(R.escape.t)}s` };
    if (!E.keys || !E.batt) return { kind: 'info', label: 'A delivery truck. It won’t start.' };
    return { kind: 'map_truck', o, x, y, label: 'Start the truck (then hold out 90 seconds)' } }
  if (o.t === 'manq') return null;
  return null;
}
function act(t) {
  const T = R.tr;
  if (t.kind === 'map_ride') { if (!spend(250)) return; R.riding = true; T.goal = (T.at + 1) % 4; T.moving = true; sfx.bell2(); const [x, y] = carPos(0); player.x = x; player.y = y + .2; return }
  if (t.kind === 'map_call') { T.goal = t.o.st; T.moving = true; sfx.bell2(); toast('The Mall Express is coming.'); return }
  if (t.kind === 'map_trap') { const tp = R.traps[t.o.k], d = TRAPS[tp.id]; if (!spend(d.cost)) return; tp.t = d.dur; tp.cdT = d.cd + d.dur; sfx.power(); banner(d.n); return }
  if (t.kind === 'map_card') { R.ee.card = true; R.parts.card = 1; banner('Security Keycard'); sfx.powerup(); hudSig = ''; return }
  if (t.kind === 'map_sdoor') { World.place(t.x, t.y, null); FF.dirty = 1; R.ee.open = true; R.open.sec = 1; delete R.parts.card; World.place(64, 42, { t: 'mpick', k: 'keys' }); sfx.clang(); toast('The door clicks open.'); hudSig = ''; return }
  if (t.kind === 'map_pick') { R.parts[t.o.k] = 1; if (t.o.k === 'keys') R.ee.keys = true; if (t.o.k === 'batt') R.ee.batt = true; World.place(t.x, t.y, null); banner(PARTS[t.o.k]); sfx.powerup(); hudSig = ''; return }
  if (t.kind === 'map_truck') { R.escape = { t: 90, ready: false }; banner('Hold out for 90 seconds!', true); sfx.roundStart(); if (R.phase === 'break') R.t = 0; return }
  if (t.kind === 'map_escape') { win(); return }
}
function win() {
  sleeping = true; sfx.win(); setTimeout(() => sfx.morning(), 600);
  let n = 0; try { n = +(localStorage.getItem('mlz_escapes_mall') || 0) + 1; localStorage.setItem('mlz_escapes_mall', n) } catch (e) { }
  const el = $('#over'); el.querySelector('.otitle').textContent = 'You escaped!';
  el.querySelector('.o1').textContent = `You drove out of the Dead Mall in round ${R.round}.`;
  el.querySelector('.o2').innerHTML = `<div class="kv"><span>Zombies bonked</span><b>${R.kills}</b></div><div class="kv"><span>Points earned</span><b>${R.earned}</b></div><div class="kv"><span>Times escaped</span><b>${n}</b></div>`;
  setTimeout(() => el.classList.add('on'), 700);
  $('#oAgain').onclick = () => { sfx.tap(); el.classList.remove('on'); sleeping = false; startRounds(state.look, false, 'mall') };
  $('#oQuit').onclick = () => { sfx.tap(); sleeping = false; endRounds() };
}
// hidden: shoot the heads off the three mannequins (once the power is on)
function bulletEnd(ox, oy, dx, dy, end) {
  if (!R.power) return;
  World.objs.forEach((o, i) => {
    if (!o || o.t !== 'manq' || R.ee.heads[o.k]) return; const x = i % W, y = (i / W) | 0, vx = x + .5 - ox, vy = y + .3 - oy, along = vx * dx + vy * dy;
    if (along < 0 || along > end + .9 || Math.abs(vx * dy - vy * dx) > .55) return;
    R.ee.heads[o.k] = 1; sfx.pop(); for (let k = 0; k < 8; k++) parts.push({ x: x + .5, y: y + .4, z: 1.1, vx: rnd(-1.5, 1.5), vy: rnd(-1, 1), vz: rnd(1, 3), col: pick(['#f0d8c0', '#d8b898', '#ffffff']), life: rnd(.3, .6) });
    if (Object.keys(R.ee.heads).length === 3) setTimeout(() => { R.ee.chime = 1; sfx.chime(); toast('Somewhere in the mall, a clock is chiming.') }, 700);
  });
}

// ---------- drawing ----------
const FCOL = { [F.lot]: ['#4a4a52', '#55555e'], [F.grass]: ['#4a7a3a', '#558a42'], [F.hall]: ['#d8d0c0', '#c8c0b0'], [F.dept]: ['#6a7ab0', '#7484bc'], [F.arcade]: ['#3a2a5a', '#44326a'], [F.toys]: ['#ead48a', '#a4cfda'],
  [F.cinema]: ['#8a2a2a', '#7a2424'], [F.sports]: ['#b88a58', '#a87a4a'], [F.food]: ['#efe6d2', '#c9b89a'], [F.dock]: ['#8a8a8a', '#7e7e80'], [F.sec]: ['#5a6070', '#54596a'] };
function bakeMall() {
  BAKE = mkc(W * 16, H * 16); const g = BAKE.getContext('2d'), fl = R.fl, P = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = fl[idx(x, y)], X = x * 16, Y = y * 16, h = hash(x, y);
    if (f === F.wall) continue;
    const [a, b] = FCOL[f];
    if (f === F.food || f === F.toys) { for (let k = 0; k < 4; k++) P(((k + (k >> 1)) % 2) ? b : a, X + (k % 2) * 8, Y + (k >> 1) * 8, 8, 8) }
    else if (f === F.hall) { P(a, X, Y, 16, 16); P(b, X, Y + 15, 16, 1); P(b, X + 15, Y, 1, 16); if (h < .15) P('#e8e2d4', X + 3, Y + 3, 4, 2) }
    else if (f === F.sports) { P(a, X, Y, 16, 16); for (let k = 0; k < 4; k++) P(b, X, Y + k * 4 + 3, 16, 1); P(b, X + ((y * 5) % 16), Y, 1, 16) }
    else if (f === F.arcade) { P(a, X, Y, 16, 16); for (let k = 0; k < 3; k++) P(pick(['#ff5ad8', '#5af0ff', '#ffe85a', '#7cf07c']), X + Math.floor(hash(x + k, y) * 15), Y + Math.floor(hash(x, y + k) * 15), 1, 1) }
    else if (f === F.lot) { P(h < .5 ? a : b, X, Y, 16, 16); if (h > .93) P('#3e3e46', X + 4, Y + 6, 5, 3) }
    else { P(h < .5 ? a : b, X, Y, 16, 16); if (f === F.cinema && h < .3) P('#c8a040', X + 7, Y + 7, 2, 2); if (f === F.dept && h < .2) P('#8a9ad0', X + 4, Y + 9, 6, 1); if (f === F.dock && h < .12) P('#6a6a6e', X + 2, Y + 4, 9, 6) }
  }
  // parking spaces in the lot
  for (const [x0, x1, y] of [[3, 86, 4], [3, 86, 59]]) for (let x = x0; x <= x1; x += 3) P('#e8e0b0', x * 16, y * 16 - 8, 2, 30);
  for (const [y0, y1, x] of [[10, 54, 4], [10, 54, 85]]) for (let y = y0; y <= y1; y += 3) P('#e8e0b0', x * 16 - 8, y * 16, 30, 2);
  // walls: a dark top, and a cream face wherever the floor is in front of them
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (fl[idx(x, y)] !== F.wall) continue; const X = x * 16, Y = y * 16, below = y + 1 < H && fl[idx(x, y + 1)] !== F.wall, outside = y + 1 < H && fl[idx(x, y + 1)] <= F.grass;
    P('#3a3442', X, Y, 16, 16); P('#4a4454', X + 1, Y + 1, 14, 2);
    if (below) { P(outside ? '#c8b89a' : '#ece2cc', X, Y + 5, 16, 11); P(outside ? '#a8987a' : '#d4c8ae', X, Y + 14, 16, 2); P(INK, X, Y + 4, 16, 1); if (!outside && (x * 3 + y) % 7 === 0) P('#7cc0d8', X + 4, Y + 8, 8, 3) }
  }
  // the cinema screen, store signs over the doors
  P(INK, 73 * 16, 8 * 16 + 3, 9 * 16, 13); P('#f4f4ff', 73 * 16 + 2, 8 * 16 + 5, 9 * 16 - 4, 9);
  const sign = (x, y, w, col, txt) => { P(INK, x * 16, y * 16 + 4, w * 16, 9); P(col, x * 16 + 1, y * 16 + 5, w * 16 - 2, 7); g.fillStyle = '#fff'; g.font = 'bold 7px monospace'; g.textAlign = 'center'; g.fillText(txt, x * 16 + w * 8, y * 16 + 11) };
  sign(30, 23, 6, '#7a3ac8', 'ARCADE'); sign(54, 23, 6, '#e8413a', 'TOYS'); sign(19, 29, 3, '#3a6ac8', 'DEPT'); sign(68, 29, 4, '#8a2a2a', 'CINEMA');
  sign(42, 43, 6, '#e8913a', 'FOOD COURT'); sign(26, 48, 3, '#2a8a3a', 'SPORT'); sign(58, 47, 3, '#6a6a6e', 'DOCK');
  // the track
  for (const [x, y] of TRACK) { const X = x * 16, Y = y * 16; P('rgba(60,40,30,.25)', X, Y, 16, 16); }
  for (let k = 0; k < TRACK.length; k++) { const [x, y] = TRACK[k], [nx, ny] = TRACK[(k + 1) % TRACK.length], X = x * 16 + 8, Y = y * 16 + 8;
    if (ny === y) { P('#6a4a2e', Math.min(X, nx * 16 + 8) - 1, Y - 6, 18, 2); P('#6a4a2e', Math.min(X, nx * 16 + 8) - 1, Y + 4, 18, 2); for (const o of [0, 8]) P('#5a3a22', Math.min(X, nx * 16 + 8) + o, Y - 7, 3, 14) }
    else { P('#6a4a2e', X - 6, Math.min(Y, ny * 16 + 8) - 1, 2, 18); P('#6a4a2e', X + 4, Math.min(Y, ny * 16 + 8) - 1, 2, 18); for (const o of [0, 8]) P('#5a3a22', X - 7, Math.min(Y, ny * 16 + 8) + o, 14, 3) }
    P('#c8ccd2', ny === y ? Math.min(X, nx * 16 + 8) : X - 5, ny === y ? Y - 5 : Math.min(Y, ny * 16 + 8), ny === y ? 17 : 1, ny === y ? 1 : 17);
    P('#c8ccd2', ny === y ? Math.min(X, nx * 16 + 8) : X + 4, ny === y ? Y + 4 : Math.min(Y, ny * 16 + 8), ny === y ? 17 : 1, ny === y ? 1 : 17) }
  // trap floors: warning stripes
  for (const tp of R.traps) for (const [x, y] of tp.cells) { const X = x * 16, Y = y * 16; for (let k = 0; k < 16; k += 4) { P('#f2c94c', X + k, Y, 2, 2); P('#f2c94c', X + k, Y + 14, 2, 2) } if (tp.id === 'zap') { P('#6a6e78', X + 2, Y + 4, 12, 8); P('#8a909c', X + 3, Y + 5, 10, 1) } if (tp.id === 'fire') { P('#3a3a44', X + 3, Y + 3, 10, 10); for (let k = 0; k < 3; k++) P('#1a1a20', X + 4 + k * 3, Y + 4, 2, 8) } if (tp.id === 'spin') { P('#5a5e68', X + 5, Y + 5, 6, 6); P('#2a2a30', X + 7, Y + 7, 2, 2) } }
  // shopfronts along the atrium: shop windows with little displays and striped awnings
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) { if (fl[idx(x, y)] !== F.wall || R.zm[idx(x, y + 1)] !== 'hall' || World.objs[idx(x, y)] && World.objs[idx(x, y)].t !== 'mwall') continue;
    const X = x * 16, Y = y * 16, sh = Math.floor(x / 4), col = ['#e8413a', '#3a8ad8', '#2a8a3a', '#e8913a', '#7a3ac8'][sh % 5];
    P('#2a3a4a', X, Y + 6, 16, 9); P('rgba(140,200,230,.35)', X + 1, Y + 7, 6, 2); for (let k = 0; k < 2; k++) P(['#f2c94c', '#ff8ad8', '#7cf07c', '#c8a8ff'][(x + k) & 3], X + 3 + k * 7, Y + 10, 4, 5); P(INK, X, Y + 5, 16, 1);
    for (let k = 0; k < 4; k++) P(k % 2 ? '#f4efe4' : col, X + k * 4, Y + 1, 4, 4); P(INK, X, Y + 5, 16, 1) }
  // cinema posters on the lobby walls
  for (const [x, y, c] of [[72, 8, '#3a8ad8'], [81, 8, '#e8913a']]) { P(INK, x * 16 + 3, y * 16 + 5, 10, 11); P(c, x * 16 + 4, y * 16 + 6, 8, 9); P('#f4efe4', x * 16 + 5, y * 16 + 12, 6, 1) }
  // sports shop: a painted half court; arcade: a dance pad; toy store: a toy train ring
  g.strokeStyle = '#f4efe4'; g.lineWidth = 1; g.strokeRect(8 * 16 + 3, 46 * 16 + .5, 6 * 16, 6 * 16); g.beginPath(); g.arc(11 * 16 + 3, 52 * 16 + .5, 32, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(11 * 16 + 3, 46 * 16 + .5, 14, 0, Math.PI); g.stroke();
  for (let k = 0; k < 9; k++) P(['#ff5ad8', '#5af0ff', '#ffe85a', '#7cf07c'][k & 3], 34 * 16 + 2 + (k % 3) * 9, 21 * 16 + 2 + Math.floor(k / 3) * 9, 8, 8);
  g.strokeStyle = '#6a4a2e'; g.lineWidth = 3; g.beginPath(); g.ellipse(54 * 16, 20.5 * 16, 40, 30, 0, 0, 7); g.stroke(); g.strokeStyle = '#c8ccd2'; g.lineWidth = 1; g.beginPath(); g.ellipse(54 * 16, 20.5 * 16, 40, 30, 0, 0, 7); g.stroke();
  // welcome mats inside the boarded doors
  World.objs.forEach((q, i) => { if (!q || q.t !== 'win') return; const x = (i % W) - q.ox, y = ((i / W) | 0) - q.oy; P('#5a3a2a', x * 16 + 2, y * 16 + 3, 12, 10); P('#7a5a3a', x * 16 + 3, y * 16 + 4, 10, 8) });
  // mess everywhere: papers, dirt, broken glass, dead leaves, spilled soda
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = fl[idx(x, y)]; if (f < F.hall) continue; const h = hash(x * 13, y * 7), X = x * 16, Y = y * 16; if (h > .22) continue;
    const kind = Math.floor(hash(x, y * 3) * 6), ax = X + 2 + Math.floor(hash(x, y) * 9), ay = Y + 2 + Math.floor(hash(y, x) * 9);
    if (kind === 0) { P('#f4efe4', ax, ay, 4, 3); P('#c8c0b0', ax, ay + 2, 4, 1) }
    else if (kind === 1) { g.fillStyle = 'rgba(60,40,20,.18)'; g.beginPath(); g.ellipse(ax + 3, ay + 3, 6, 3, 0, 0, 7); g.fill() }
    else if (kind === 2) { for (let k = 0; k < 4; k++) P('rgba(200,235,255,.8)', ax + Math.floor(hash(k, x) * 6), ay + Math.floor(hash(y, k) * 5), 1, 1) }
    else if (kind === 3) { P('#8a6a2a', ax, ay, 2, 1); P('#6a8a3a', ax + 4, ay + 3, 2, 1); P('#9a5a2a', ax + 1, ay + 5, 2, 1) }
    else if (kind === 4 && f !== F.cinema) { g.fillStyle = 'rgba(120,40,30,.25)'; g.beginPath(); g.ellipse(ax + 3, ay + 3, 5, 2.5, .4, 0, 7); g.fill() }
    else { P('rgba(0,0,0,.12)', ax, ay, 7, 1); P('rgba(0,0,0,.12)', ax + 3, ay + 1, 1, 4) } }
  // vents
  for (const [x, y] of R.vents) { const X = x * 16, Y = y * 16; P(INK, X + 2, Y + 3, 12, 10); P('#8a909c', X + 3, Y + 4, 10, 8); for (let k = 0; k < 4; k++) P('#3a3e48', X + 4, Y + 5 + k * 2, 8, 1) }
}
function drawGround(g, x0, y0, x1, y1, t) {
  g.fillStyle = '#2a2a30'; g.fillRect(x0 * 16, y0 * 16, (x1 - x0 + 1) * 16, (y1 - y0 + 1) * 16);
  const sx = Math.max(0, x0 * 16), sy = Math.max(0, y0 * 16), sw = Math.min(W * 16, (x1 + 1) * 16) - sx, sh = Math.min(H * 16, (y1 + 1) * 16) - sy;
  if (sw > 0 && sh > 0) g.drawImage(BAKE, sx, sy, sw, sh, sx, sy, sw, sh);
  // traps in action
  for (const tp of R.traps) { if (tp.t <= 0) continue; for (const [x, y] of tp.cells) { const X = x * 16, Y = y * 16;
    if (tp.id === 'zap') { if (Math.random() < .5) { g.strokeStyle = `rgba(170,230,255,${rnd(.5, 1)})`; g.lineWidth = 1; g.beginPath(); let a = X + rnd(0, 16), b = Y; g.moveTo(a, b); for (let k = 0; k < 4; k++) { a += rnd(-4, 4); b += 4; g.lineTo(a, b) } g.stroke() } }
    else if (tp.id === 'fire') { g.fillStyle = `rgba(255,140,40,${.35 + .2 * Math.sin(t * 20 + x)})`; g.fillRect(X + 1, Y + 1, 14, 14) }
    else { g.save(); g.translate(X + 8, Y + 8); g.rotate(t * 18 + x); g.fillStyle = '#c8ccd2'; g.fillRect(-7, -1, 14, 2); g.fillRect(-1, -7, 2, 14); g.fillStyle = INK; g.fillRect(-1, -1, 2, 2); g.restore() } } }
  // vent puff when a zombie drops in
  if (R.ventPuff) { const v = R.ventPuff; g.fillStyle = `rgba(200,200,210,${.6 * (1 - v.t / .6)})`; g.beginPath(); g.arc(v.x * 16 + 8, v.y * 16 + 8, 6 + v.t * 14, 0, 7); g.fill() }
  // the Mall Express (drawn flat, so you ride on top of it)
  for (let k = 2; k >= 0; k--) { const [cx, cy] = carPos(k), [nx, ny] = carPos(k - .3), ang = Math.atan2(ny - cy, nx - cx); g.save(); g.translate(Math.round(cx * 16), Math.round(cy * 16)); g.rotate(ang);
    g.fillStyle = 'rgba(20,20,30,.3)'; g.fillRect(-10, -6, 20, 14); g.fillStyle = INK; g.fillRect(-10, -8, 20, 16);
    g.fillStyle = k === 0 ? '#e8413a' : k === 1 ? '#3a8ad8' : '#f2c94c'; g.fillRect(-9, -7, 18, 14); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-9, -7, 18, 2);
    if (k === 0) { g.fillStyle = INK; g.fillRect(6, -5, 3, 10); g.fillStyle = R.power ? '#ffe86a' : '#8a8a6a'; g.fillRect(8, -4, 2, 3); g.fillRect(8, 1, 2, 3) } else { g.fillStyle = '#5a3a22'; g.fillRect(-6, -4, 12, 8) }
    g.restore() }
}
function lights(lamp, x0, y0, x1, y1) {
  for (const [x, y, emerg] of R.lights) { if (x < x0 - 5 || x > x1 + 5 || y < y0 - 5 || y > y1 + 5) continue; if (R.power) lamp(x, y, 60, .8); else if (emerg && Math.sin(GT * 23 + x * 3.1 + y) > -.85) lamp(x, y, 26, .45) }
  for (const [x, y] of R.sky) lamp(x + .5, y + .5, 46, R.power ? .3 : .55);
  if (R.tr.moving || R.riding) { const [x, y] = carPos(0); lamp(x, y, 40, .7) }
  for (const tp of R.traps) if (tp.t > 0) { const [x, y] = tp.cells[Math.floor(tp.cells.length / 2)]; lamp(x + .5, y + .5, 50, .9) }
  if (R.ee.chime >= 1) lamp(44.5, 30.5, 50, .8);
}
// map object drawing: walls are baked into the floor, so most of these just draw the thing itself
function drawObj(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) };
  const shadow = w => { g.fillStyle = 'rgba(20,16,10,.25)'; g.beginPath(); g.ellipse(cx, by - 1, w, w * .35, 0, 0, 7); g.fill() };
  switch (o.t) {
    case 'mwall': return true;
    case 'win': { const sh = o.shake ? Math.round(Math.sin(t * 60) * o.shake * 5) : 0; P(INK, -7 + sh, -13, 14, 13); P('#1e2838', -6 + sh, -12, 12, 11); P('#4a6a8a', -6 + sh, -12, 3, 11); P('#c8ccd2', -1 + sh, -12, 1, 11);
      for (let k = 0; k < o.hp; k++) { const yy = Math.round(-12 + k * 1.7); P(INK, -7 + sh, yy, 14, 2); P(k % 2 ? WD[2] : WD[1], -6 + sh, yy, 12, 1) } return true }
    case 'door': { P(INK, -8, -15, 16, 15); P('#8a909c', -7, -14, 14, 13); for (let k = 0; k < 6; k++) P('#5a5e68', -7, -13 + k * 2, 14, 1); P('#c8321e', -2, -4, 4, 2); return true }
    case 'gdoor': { const open = R.escape && R.escape.ready; P(INK, -8, -15, 16, 15); if (open) { P('#1a1418', -7, -14, 16, 13); P('#8a909c', -7, -14, 16, 3) } else { P('#a8aeb6', -7, -14, 16, 13); for (let k = 0; k < 6; k++) P('#7a808a', -7, -13 + k * 2, 16, 1); if (x === 72) { P('#f2c94c', -3, -6, 6, 2) } } return true }
    case 'sdoor': if (R.ee.open) return true; P(INK, -7, -15, 14, 15); P('#5a6070', -6, -14, 12, 14); P('#8a909c', -6, -14, 12, 1); P(INK, 3, -9, 3, 4); P(R.ee.card ? '#7cf07c' : '#ef5a3c', 4, -8, 1, 1); return true;
    case 'rwall': { if (!o.buy) return true; const it = GUNS[o.buy] || MELEE[o.buy], locked = !R.range && Math.max(1, R.round) < (it.unlock || 1), pulse = .5 + .5 * Math.sin(t * 3 + x);
      if (!locked) { g.fillStyle = `rgba(255,220,120,${.18 + .17 * pulse})`; g.fillRect(cx - 11, by - 14, 22, 15) }
      P(INK, -10, -13, 20, 14); P(locked ? '#5a4a3a' : '#f2c94c', -9, -12, 18, 12); P(locked ? '#3a2e24' : '#7a4a2a', -8, -11, 16, 10);
      g.globalAlpha = locked ? .35 : 1; g.drawImage(AT['ic_' + o.buy][0], cx - 8, by - 14); g.globalAlpha = 1; return true }
    case 'power': P(INK, -6, -14, 12, 13); P('#6a6e78', -5, -13, 10, 11); P('#f2c94c', -5, -13, 10, 2); P(R.power ? '#7cf07c' : '#ef5a3c', 2, -10, 2, 2); P(INK, -3, R.power ? -12 : -7, 2, 6); P('#c8321e', -4, R.power ? -13 : -2, 4, 2); return true;
    case 'fountain': { const X = x * 16 + 48, Y = by; g.fillStyle = 'rgba(20,16,10,.25)'; g.beginPath(); g.ellipse(X, Y - 30, 50, 34, 0, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.ellipse(X, Y - 32, 46, 30, 0, 0, 7); g.fill(); g.fillStyle = '#d8d0c0'; g.beginPath(); g.ellipse(X, Y - 33, 44, 28, 0, 0, 7); g.fill();
      g.fillStyle = R.power ? '#5ab0e8' : '#3a6a8a'; g.beginPath(); g.ellipse(X, Y - 33, 39, 23, 0, 0, 7); g.fill();
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(Math.round(X - 30 + ((t * 9 + k * 13) % 60)), Math.round(Y - 40 + (k * 7) % 16), 4, 1) }
      // the clock tower in the middle
      const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }, ch = R.ee.chime >= 1;
      Q(INK, -5, -76, 10, 46); Q('#b8a888', -4, -75, 8, 44); Q(INK, -10, -92, 20, 18); Q('#d8c8a0', -9, -91, 18, 16); Q(INK, -8, -90, 16, 14); Q(ch ? '#a8ffb0' : '#f4efe4', -7, -89, 14, 12);
      const hr = ch ? t * 4 : -1.2, mn = ch ? t * 9 : 1.9; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(X, Y - 83); g.lineTo(X + Math.cos(hr) * 3, Y - 83 + Math.sin(hr) * 3); g.moveTo(X, Y - 83); g.lineTo(X + Math.cos(mn) * 5, Y - 83 + Math.sin(mn) * 5); g.stroke();
      Q(INK, -11, -95, 22, 4); Q('#c8321e', -10, -94, 20, 2); if (R.power) { const sp = Math.round(Math.sin(t * 5) * 2); Q('#8ad0ff', -1, -40 + sp, 2, 10) }
      return true }
    case 'truck': { const X = x * 16, Y = by, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; g.fillStyle = 'rgba(20,16,10,.3)'; g.fillRect(X + 2, Y - 6, 78, 8);
      Q(INK, 0, -46, 58, 42); Q('#f4efe4', 1, -45, 56, 40); Q('#e8413a', 1, -26, 56, 4); Q(INK, 57, -36, 22, 32); Q('#3a8ad8', 58, -35, 20, 30); Q('#8ad0ff', 66, -33, 10, 9); Q(INK, 6, -6, 12, 6); Q(INK, 60, -6, 12, 6); Q('#5a5e68', 8, -5, 8, 4); Q('#5a5e68', 62, -5, 8, 4);
      g.fillStyle = '#e8413a'; g.font = 'bold 8px monospace'; g.textAlign = 'center'; g.fillText('MEGA MART', X + 29, Y - 31); if (R.escape && R.escape.ready) Q('#ffe86a', 77, -14, 3, 3); return true }
    case 'tstop': shadow(5); P(INK, -1, -22, 2, 22); P(INK, -7, -30, 14, 10); P('#e8413a', -6, -29, 12, 8); P('#fff', -4, -27, 8, 1); P('#fff', -4, -24, 8, 1); return true;
    case 'mtrap': { const tp = R.traps[o.k]; shadow(6); P(INK, -6, -15, 12, 15); P('#4a5a6a', -5, -14, 10, 13); P(tp.t > 0 ? (tp.id === 'fire' ? '#ffb03a' : '#8af0ff') : R.power && tp.cdT <= 0 ? '#7cf07c' : R.power ? '#f2c94c' : '#3a3a44', -3, -12, 6, 3); P('#ffe86a', -1, -7, 2, 4); return true }
    case 'prize': { const X = x * 16, Y = by, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; Q(INK, 0, -18, 48, 18); Q('#7a3ac8', 1, -17, 46, 16); Q('#c8a8ff', 1, -17, 46, 3); for (let k = 0; k < 5; k++) { Q(pick(['#ff5ad8', '#5af0ff', '#ffe85a']), 5 + k * 9, -12, 4, 4) } Q(INK, 2, -30, 44, 10); Q(R.ee.chime >= 1 && !R.ee.card ? '#ffe86a' : '#5a4a7a', 3, -29, 42, 8); g.fillStyle = INK; g.font = 'bold 7px monospace'; g.textAlign = 'center'; g.fillText('PRIZES', X + 24, Y - 23); return true }
    case 'manq': { shadow(5); const off = R.ee.heads[o.k]; P(INK, -1, -6, 2, 6); P(INK, -5, -20, 10, 14); P(['#e8413a', '#3a8ad8', '#f2c94c'][o.k], -4, -19, 8, 12); P(INK, -7, -18, 2, 9); P(INK, 5, -18, 2, 9); P('#e0c8b0', -6, -17, 1, 7); P('#e0c8b0', 6, -17, 1, 7);
      if (!off) { P(INK, -3, -27, 6, 7); P('#f0dcc8', -2, -26, 4, 5) } else { P('#c8a888', -1, -21, 2, 1) } return true }
    case 'mpick': { const s = AT['bp_' + o.k][0], yy = by - 18 + Math.round(Math.sin(t * 3 + x) * 2); g.fillStyle = `rgba(255,230,140,${.25 + .15 * Math.sin(t * 4)})`; g.beginPath(); g.ellipse(cx, by - 4, 9, 3, 0, 0, 7); g.fill(); g.drawImage(s, cx - 8, yy); return true }
    case 'md': drawDeco(g, o, x, y, t, P, shadow); return true;
  }
  return false;
}
function drawDeco(g, o, x, y, t, P, shadow) {
  switch (o.k) {
    case 'rack': shadow(7); P(INK, -7, -16, 14, 2); P(INK, -6, -15, 1, 15); P(INK, 5, -15, 1, 15); for (let k = 0; k < 5; k++) { const c = ['#e8413a', '#3a8ad8', '#f2c94c', '#7cf07c', '#c8a8ff'][(x + y + k) % 5]; P(INK, -6 + k * 2.4, -14, 3, 10); P(c, -5 + k * 2.4, -13, 1.5, 8) } break;
    case 'rack2': shadow(7); P(INK, -7, -12, 14, 12); P('#8a6a4a', -6, -11, 12, 10); for (let k = 0; k < 3; k++) { P(INK, -5 + k * 4, -16, 3, 4); P(['#e8413a', '#ffffff', '#3a8ad8'][(x + k) % 3], -4 + k * 4, -15, 1, 3) } break;
    case 'cab': { shadow(7); P(INK, -7, -26, 14, 26); P(['#7a3ac8', '#e8413a', '#3a8ad8'][(x + y) % 3], -6, -25, 12, 24); P(INK, -5, -22, 10, 8); const on = R.power ? `hsl(${(t * 80 + x * 40) % 360},80%,60%)` : '#1a1a28'; P(on, -4, -21, 8, 6); P('#f2c94c', -3, -11, 2, 2); P('#e8413a', 1, -11, 2, 2); break }
    case 'shelf': shadow(7); P(INK, -7, -20, 14, 20); P('#c8a070', -6, -19, 12, 18); for (const yy of [-19, -13, -7]) { P('#8a6a4a', -6, yy + 5, 12, 1); for (let k = 0; k < 3; k++) P(['#e8413a', '#7cf07c', '#3a8ad8', '#f2c94c'][(x + yy + k) & 3], -5 + k * 4, yy + 1, 3, 4) } break;
    case 'teddy': { const X = x * 16 + 16, Y = y * 16 + 16, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; g.fillStyle = 'rgba(20,16,10,.25)'; g.beginPath(); g.ellipse(X, Y - 2, 15, 5, 0, 0, 7); g.fill();
      Q(INK, -12, -24, 24, 22); Q('#b88a58', -11, -23, 22, 20); Q('#e4c8a0', -6, -16, 12, 10); Q(INK, -10, -40, 20, 17); Q('#b88a58', -9, -39, 18, 15); Q(INK, -12, -44, 7, 7); Q(INK, 5, -44, 7, 7); Q('#b88a58', -11, -43, 5, 5); Q('#b88a58', 6, -43, 5, 5); Q(INK, -5, -34, 2, 2); Q(INK, 3, -34, 2, 2); Q(INK, -1, -30, 2, 2); Q('#e8413a', -4, -24, 8, 3); break }
    case 'seat': shadow(7); P(INK, -7, -12, 14, 12); P('#a83232', -6, -11, 12, 10); P('#c84242', -6, -11, 12, 3); P(INK, -1, -11, 1, 10); break;
    case 'table': shadow(8); P(INK, -7, -11, 14, 6); P('#f4efe4', -6, -10, 12, 4); P(INK, -1, -5, 2, 5); P(INK, -9, -7, 3, 7); P('#e8413a', -8, -6, 1, 5); P(INK, 6, -7, 3, 7); P('#e8413a', 7, -6, 1, 5); break;
    case 'stand': { const X = x * 16, Y = y * 16 + 16, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; Q(INK, 0, -16, 48, 16); Q('#f4efe4', 1, -15, 46, 14); Q(['#e8913a', '#2a8a3a', '#c8321e'][o.v], 1, -15, 46, 4); Q(INK, 2, -30, 44, 12); Q(['#ffe08a', '#7cf07c', '#ffb0a0'][o.v], 3, -29, 42, 10); g.fillStyle = INK; g.font = 'bold 7px monospace'; g.textAlign = 'center'; g.fillText(['PIZZA', 'TACOS', 'BURGERS'][o.v], X + 24, Y - 21); break }
    case 'crate': shadow(7); g.drawImage(AT.crate[0], x * 16, y * 16 + 16 - AT.crate[0].height); break;
    case 'fork': shadow(8); P(INK, -7, -16, 12, 14); P('#f2c94c', -6, -15, 10, 12); P(INK, -6, -20, 8, 5); P('#8ad0ff', -5, -19, 6, 3); P(INK, 5, -12, 3, 1); P(INK, 5, -6, 3, 1); P(INK, -6, -3, 4, 3); P(INK, 2, -3, 4, 3); break;
    case 'plant': shadow(6); P(INK, -5, -8, 10, 8); P('#c8a070', -4, -7, 8, 6); for (const [a, b] of [[-6, -18], [-2, -22], [2, -19], [-4, -14], [1, -14]]) { P(INK, a, b, 5, 7); P('#4a9a3a', a + 1, b + 1, 3, 5) } break;
    case 'bench': shadow(8); P(INK, -8, -9, 16, 5); P('#8a6a4a', -7, -8, 14, 3); P(INK, -7, -4, 2, 4); P(INK, 5, -4, 2, 4); break;
    case 'kiosk': shadow(8); P(INK, -8, -18, 16, 18); P('#3a8ad8', -7, -17, 14, 16); P(INK, -6, -24, 12, 6); P('#f2c94c', -5, -23, 10, 4); P('#f4efe4', -6, -10, 12, 2); break;
    case 'counter': { const X = x * 16, Y = y * 16 + 16, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; g.fillStyle = 'rgba(20,16,10,.25)'; g.fillRect(X + 2, Y - 4, 62, 5);
      Q(INK, 0, -30, 64, 30); Q('#f4efe4', 1, -29, 62, 28); Q('#c8a8d8', 1, -29, 62, 5); Q('#8ad0ff', 4, -22, 56, 8); for (let k = 0; k < 7; k++) { const c = ['#e8413a', '#f2c94c', '#c8a8ff', '#7cf07c'][k & 3]; Q(INK, 7 + k * 8, -21, 4, 6); Q(c, 8 + k * 8, -20, 2, 4) } break }
    case 'fit': P(INK, -8, -24, 16, 24); P('#5a3a6a', -7, -23, 14, 22); for (let k = 0; k < 4; k++) P('#7a5a8a', -6 + k * 4, -22, 2, 20); P('#c8ccd2', -8, -24, 16, 2); break;
    case 'palm': shadow(6); P(INK, -5, -8, 10, 8); P('#8a6a4a', -4, -7, 8, 6); P(INK, -1, -22, 3, 15); P('#8a6a4a', 0, -21, 1, 13); for (const [a, b, w] of [[-10, -26, 9], [1, -26, 9], [-7, -30, 6], [1, -30, 6], [-3, -32, 6]]) { P(INK, a, b, w, 4); P('#4a9a3a', a + 1, b + 1, w - 2, 2) } break;
    case 'trash': shadow(5); P(INK, -4, -12, 8, 12); P('#6a6e78', -3, -11, 6, 10); P('#8a909c', -3, -11, 6, 2); P('#f4efe4', -2, -13, 2, 2); P('#7cbf5a', 1, -13, 2, 1); break;
    case 'airh': { const X = x * 16, Y = y * 16 + 16, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; g.fillStyle = 'rgba(20,16,10,.25)'; g.fillRect(X + 2, Y - 3, 28, 4);
      Q(INK, 0, -14, 32, 10); Q('#3a8ad8', 1, -13, 30, 8); Q('#d8f0ff', 3, -12, 26, 6); Q('#e8413a', 15, -12, 1, 6); Q('#e8413a', 6, -10, 2, 2); Q('#3a8ad8', 24, -10, 2, 2); Q(INK, 3, -4, 2, 4); Q(INK, 27, -4, 2, 4); break }
    case 'claw': shadow(7); P(INK, -7, -28, 14, 28); P('#e8413a', -6, -27, 12, 26); P('#d8f0ff', -5, -24, 10, 12); for (const [a, b, c] of [[-4, -15, '#f2c94c'], [-1, -15, '#7cf07c'], [2, -15, '#c8a8ff'], [-2, -17, '#ff8ad8']]) P(c, a, b, 2, 2); P(INK, 0, -24, 1, 4 + Math.round(Math.sin(t * 2) * 2)); P('#c8ccd2', -1, -20 + Math.round(Math.sin(t * 2) * 2), 3, 1); break;
    case 'ballpit': { const X = x * 16, Y = y * 16 + 16, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; Q(INK, 0, -32, 48, 32); Q('#3a8ad8', 1, -31, 46, 30); Q('#e8e0cc', 3, -29, 42, 24);
      for (let k = 0; k < 60; k++) Q(['#e8413a', '#f2c94c', '#3a8ad8', '#7cf07c', '#ff8ad8'][k % 5], 4 + Math.floor(hash(k, 3) * 39), -28 + Math.floor(hash(k, 7) * 21), 2, 2); break }
    case 'castle': { const X = x * 16, Y = y * 16 + 16, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; g.fillStyle = 'rgba(20,16,10,.25)'; g.fillRect(X + 2, Y - 4, 30, 5);
      Q(INK, 2, -30, 28, 28); Q('#c8ccd2', 3, -29, 26, 26); for (const a of [2, 12, 22]) { Q(INK, a, -38, 8, 10); Q('#e8e0cc', a + 1, -37, 6, 8); Q('#e8413a', a + 2, -42, 4, 5) } Q(INK, 12, -14, 8, 12); Q('#5a3a22', 13, -13, 6, 11); break }
    case 'concess': { const X = x * 16, Y = y * 16 + 16, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; Q(INK, 0, -16, 48, 16); Q('#e8413a', 1, -15, 46, 14); for (let k = 0; k < 6; k++) Q('#f4efe4', 2 + k * 8, -15, 4, 14); Q(INK, 2, -32, 44, 13); Q('#2a1a3a', 3, -31, 42, 11); g.fillStyle = '#ffe86a'; g.font = 'bold 7px monospace'; g.textAlign = 'center'; g.fillText('SNACKS', X + 24, Y - 23); break }
    case 'popcorn': shadow(6); P(INK, -6, -24, 12, 24); P('#e8413a', -5, -23, 10, 22); P('#d8f0ff', -4, -21, 8, 9); for (let k = 0; k < 8; k++) P('#ffe8a0', -4 + Math.floor(hash(k, x) * 7), -16 + Math.floor(hash(x, k) * 3), 2, 2); break;
    case 'hoop': P(INK, -1, -30, 3, 30); P('#c8ccd2', 0, -29, 1, 28); P(INK, -8, -40, 16, 11); P('#f4efe4', -7, -39, 14, 9); P('#e8413a', -3, -37, 6, 5); P('#f4efe4', -2, -36, 4, 3); P('#e8913a', -4, -30, 8, 1); P('rgba(240,240,240,.6)', -3, -29, 6, 4); break;
    case 'tread': shadow(7); P(INK, -7, -10, 14, 10); P('#3a3a44', -6, -9, 12, 8); for (let k = 0; k < 4; k++) P('#5a5e68', -6, -8 + k * 2, 12, 1); P(INK, -6, -20, 2, 11); P(INK, 4, -20, 2, 11); P(INK, -6, -21, 12, 3); P('#3a8ad8', -5, -20, 10, 1); break;
    case 'kayak': { const X = x * 16, Y = y * 16 + 16; g.fillStyle = INK; g.beginPath(); g.ellipse(X + 16, Y - 8, 16, 5, 0, 0, 7); g.fill(); g.fillStyle = '#e8913a'; g.beginPath(); g.ellipse(X + 16, Y - 8, 15, 4, 0, 0, 7); g.fill(); g.fillStyle = INK; g.fillRect(X + 13, Y - 10, 6, 4); g.fillStyle = '#c8ccd2'; g.fillRect(X + 2, Y - 14, 28, 1); break }
    case 'conv': { const X = x * 16, Y = y * 16 + 16, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; Q(INK, 0, -12, 64, 10); Q('#3a3a44', 1, -11, 62, 8); for (let k = 0; k < 16; k++) Q('#5a5e68', 1 + ((k * 4 + Math.floor(R.power ? t * 12 : 0)) % 62), -11, 1, 8);
      for (const a of [6, 30, 48]) { Q(INK, a, -20, 10, 9); Q('#c8a070', a + 1, -19, 8, 7); Q('#8a6a4a', a + 1, -16, 8, 1) } Q(INK, 2, -2, 2, 2); Q(INK, 60, -2, 2, 2); break }
    case 'pallet': shadow(7); P(INK, -7, -5, 14, 5); P('#b88a58', -6, -4, 12, 1); P('#b88a58', -6, -2, 12, 1); break;
    case 'boxes': shadow(7); P(INK, -7, -12, 9, 12); P('#c8a070', -6, -11, 7, 10); P('#8a6a4a', -6, -7, 7, 1); P(INK, -1, -18, 8, 8); P('#d8b080', 0, -17, 6, 6); P('#a07a50', 0, -14, 6, 1); break;
    case 'escal': { const X = x * 16, Y = y * 16 + 16, Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; g.fillStyle = 'rgba(20,16,10,.3)'; g.fillRect(X + 2, Y - 46, 30, 46);
      Q(INK, 0, -48, 32, 48); Q('#8a909c', 1, -47, 30, 46); Q('#3a3a44', 4, -45, 24, 42); for (let k = 0; k < 10; k++) Q('#6a6e78', 5, -44 + ((k * 4 + Math.floor(R.power ? t * 8 : 0)) % 40), 22, 1); Q('#2a1e18', 1, -47, 3, 46); Q('#2a1e18', 28, -47, 3, 46); break }
    case 'dir': shadow(6); P(INK, -7, -28, 14, 22); P('#3a8ad8', -6, -27, 12, 20); P('#f4efe4', -5, -26, 10, 3); for (const [a, b, c] of [[-5, -21, '#e8413a'], [0, -21, '#f2c94c'], [-5, -16, '#7cf07c'], [0, -16, '#c8a8ff']]) P(c, a, b, 4, 4); P(INK, -2, -6, 4, 6); break;
    case 'cart': { const fl = (x * 3 + y) % 2; shadow(6); P(INK, -6, -11, 12, 8); P('#c8ccd2', -5, -10, 10, 6); for (let k = 0; k < 3; k++) P('#8a909c', -4 + k * 3, -10, 1, 6); P(INK, fl ? 5 : -7, -14, 2, 4); P(INK, -5, -3, 2, 2); P(INK, 3, -3, 2, 2); break }
    case 'monitor': shadow(7); P(INK, -7, -16, 14, 16); P('#3a3e48', -6, -15, 12, 14); for (const [a, b] of [[-5, -14], [1, -14], [-5, -8], [1, -8]]) P(R.power ? (Math.sin(t * 7 + a + b + x) > .7 ? '#c8ffc8' : '#5a8a6a') : '#1a1a20', a, b, 4, 4); break;
  }
}
function label(o) {
  if (o.t === 'tstop') { const T = R.tr; return ['Mall Express', T.moving ? '…' : T.at === o.st ? 250 : 'Call', 34] }
  if (o.t === 'mtrap') { const tp = R.traps[o.k], d = TRAPS[tp.id]; return [d.n, R.power ? (tp.t > 0 ? 'ON' : tp.cdT > 0 ? `${Math.ceil(tp.cdT)}s` : d.cost) : 'Power', 24, !R.power] }
  if (o.t === 'mpick') return [PARTS[o.k], 'Take', 24];
  if (o.t === 'truck' && R.escape) return ['Truck', R.escape.ready ? 'GO!' : `${Math.ceil(R.escape.t)}s`, 52];
  return null;
}
function drawWorld(g, t) { }

// ---------- the Mall Cop ----------
const bossC = new WeakMap();
window.bossOf = c => { let w = bossC.get(c); if (!w) { w = tintCanvas(c, [.75, .8, 1.15], [10, 10, 30]); bossC.set(c, w) } return w };
window.drawBossGear = (g, z, X, Y) => {
  const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) };
  Q(INK, -5, -19, 11, 5); Q('#1e2a44', -4, -18, 9, 3); Q('#f2c94c', 0, -17, 2, 1); Q(INK, -6, -15, 13, 2); Q('#1e2a44', -5, -15, 11, 1);   // cap
  Q('#f2c94c', 2, -9, 2, 2);   // badge
  if (z.batt) { Q(INK, -9, -12, 6, 8); Q('#3a3a44', -8, -11, 4, 6); Q('#e8413a', -8, -12, 1, 1); Q('#7cf07c', -5, -12, 1, 1); if (Math.sin(GT * 6) > 0) Q('#ffe86a', -7, -9, 2, 2) }
};
function makeMallArt() {
  if (AT.bp_card) return;
  const mk = (k, f) => { const c = mkc(16, 16), g = c.getContext('2d'), P = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h) }; f(P); AT[k] = [c] };
  mk('bp_card', P => { P(INK, 1, 4, 14, 9); P('#f4efe4', 2, 5, 12, 7); P('#3a8ad8', 2, 5, 12, 2); P('#f2c94c', 3, 8, 3, 3); P(INK, 8, 9, 5, 1) });
  mk('bp_keys', P => { P(INK, 2, 2, 7, 7); P('#f2c94c', 3, 3, 5, 5); P(INK, 5, 5, 1, 1); P(INK, 7, 7, 7, 3); P('#d8a83a', 8, 8, 5, 1); P(INK, 12, 9, 1, 3); P(INK, 10, 9, 1, 2) });
  mk('bp_batt', P => { P(INK, 1, 4, 14, 10); P('#3a3a44', 2, 5, 12, 8); P('#f2c94c', 2, 8, 12, 2); P(INK, 3, 2, 3, 3); P('#e8413a', 4, 3, 1, 1); P(INK, 10, 2, 3, 3); P('#7cf07c', 11, 3, 1, 1) });
}
Object.assign(sfx, {
  bell2: () => { [988, 1319].forEach((f, i) => tone(f, .3, 'triangle', .04, i * .15)) },
  chug: () => noise(.05, .025, 600),
  zap2: () => { tone(rnd(900, 1800), .05, 'sawtooth', .025, 0, 300); noise(.04, .04, 3500) },
  flame: () => noise(.15, .04, 900),
  whir: () => tone(rnd(200, 260), .08, 'sawtooth', .02, 0, 180),
  pop: () => { tone(900, .06, 'square', .04, 0, 300); noise(.06, .05, 2500) },
  chime: () => { [784, 659, 698, 523, 523, 698, 784, 659].forEach((f, i) => tone(f, .7, 'sine', .05, i * .45, f)) },
  whistle: () => { tone(2200, .15, 'square', .03, 0, 2400); tone(2200, .3, 'square', .03, .2, 2000) },
});

MAPS.mall = { W: MW, H: MH, name: 'Dead Mall', bestKey: 'mlz_best_mall', tip: 'Zombies break in through the boarded doors and drop out of the ceiling vents. Hold the button at a door to board it up.',
  gen, zone, spawn, update, nextRound, died, targetAt, act, bulletEnd, drawGround, lights, drawObj, label, drawWorld, dbg: () => ({ TRACK, STOPS, carPos, spawnBoss }) };
})();
