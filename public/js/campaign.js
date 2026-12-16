// My Little Zombieland — CAMPAIGN: 50 levels that get harder, with a shop between levels.
// You keep the coins you earn even when you lose, so you can upgrade and try again.
// Every level: kill a set number of zombies. Every 10th level is a boss. Five small arenas.
// Zombie health stays low; each level sends more zombies, more at once and faster, so you need better guns, bigger mags and faster reloads.
'use strict';
const CMP = { level: 1, sel: 1, tab: 'guns', last: null };
(() => {
const AW = 40, AH = 30, SAVE = 'mlz_campaign';
// ---------- the save ----------
let CP = null;
function loadCP() { try { CP = JSON.parse(localStorage.getItem(SAVE) || 'null') } catch (e) { } if (!CP) CP = { max: 1, coins: 0, cleared: {}, guns: { pistol: 1 }, load: ['pistol', null], perks: {}, char: {}, gad: { grenade: 2 } }; return CP }
function saveCP() { try { localStorage.setItem(SAVE, JSON.stringify(CP)) } catch (e) { } }

// ---------- the shop ----------
const GSHOP = [['pistol', 0], ['revolver', 150], ['shotgun', 250], ['smg', 400], ['nailgun', 600], ['pump', 800], ['ranger', 1100], ['burst', 1400], ['rifle', 1700], ['blunder', 2000], ['warhawk', 2400], ['lmg', 3000], ['crossbow', 3600], ['sniper', 4200], ['flamer', 5000], ['frost', 5500], ['minigun', 7000], ['raygun', 9000], ['boomtube', 10000], ['zapper', 12000]];
const GMAX = 6, gunUp = (id, k) => { const p = Math.max(150, GSHOP.find(g => g[0] === id)[1]); return Math.round(p * .5 * k / 10) * 10 };
const gunMul = lv => ({ cm: 1 + .3 * (lv - 1), cmm: 1 + .15 * (lv - 1), crl: Math.pow(.92, lv - 1) });
const PERK_C = [
  { k: 'reload', n: 'Quick Hands', d: 'Reload 12% faster per level', c: [300, 600, 1000, 1600] },
  { k: 'rof', n: 'Trigger Finger', d: 'Shoot 8% faster per level', c: [400, 800, 1400, 2200] },
  { k: 'scav', n: 'Scavenger', d: 'Earn 15% more coins per level', c: [300, 700, 1300, 2000] },
  { k: 'luck', n: 'Lucky Charm', d: 'Power-ups drop more often', c: [350, 900, 1800] },
  { k: 'medic', n: 'Medic', d: 'Heal faster and sooner after getting bitten', c: [300, 800, 1500] },
  { k: 'second', n: 'Second Wind', d: 'Get back up once per level', c: [2500] },
];
const CHAR_C = [
  { k: 'hp', n: 'Max Health', d: '+25 health per level', c: [200, 400, 700, 1100, 1600, 2200] },
  { k: 'armor', n: 'Armor', d: 'Take 7% less damage per level', c: [300, 650, 1100, 1700, 2500] },
  { k: 'speed', n: 'Running Shoes', d: 'Run 5% faster per level', c: [250, 600, 1100, 1800] },
  { k: 'melee', n: 'Heavy Hitter', d: 'Your bat hits 40% harder per level', c: [150, 400, 800, 1400] },
];
const GAD_C = [
  { k: 'grenade', n: 'Grenade', d: 'Throw it at the zombies in front of you. Boom.', c: 60, max: 9 },
  { k: 'turret', n: 'Turret', d: 'Shoots zombies for you for 25 seconds', c: 200, max: 5 },
  { k: 'barricade', n: 'Barricade', d: 'A short fence zombies have to chew through', c: 90, max: 5 },
  { k: 'airstrike', n: 'Airstrike', d: 'Six big explosions on the biggest crowd', c: 400, max: 3 },
];

// ---------- levels ----------
const ARENAS = ['Maple Street', 'Gas Station', 'Schoolyard', 'Junkyard', 'Hospital'];
const SEQ = ['kill', 'escort', 'survive', 'fuel', 'kill', 'defend', 'escort', 'survive', 'fuel'];
const BOSSES = {
  10: { n: 'Big Bertie', mul: [1.35, .72, .68], add: [30, 0, 0], sp: 1, sk: ['charge'], gear: 'butcher' },
  20: { n: 'Grease Monkey', mul: [.62, .62, .72], add: [0, 0, 12], sp: 1.1, sk: ['slam', 'charge'], gear: 'grease' },
  30: { n: 'Coach Krunch', mul: [.8, 1.2, .8], add: [0, 10, 0], sp: 1.05, sk: ['summon', 'charge'], gear: 'coach' },
  40: { n: 'Scrap King', mul: [1.2, .95, .6], add: [20, 10, 0], sp: 1, sk: ['slam', 'summon', 'charge'], gear: 'king' },
  50: { n: 'Patient Zero', mul: [1.1, .7, 1.35], add: [20, 0, 40], sp: 1.15, sk: ['charge', 'slam', 'summon'], gear: 'zero' },
};
function levelDef(L) {
  const p = (L - 1) % 10, d = Math.floor((L - 1) / 10), type = p === 9 ? 'boss' : 'kill';
  const D = { L, arena: Math.min(4, d), type, n: 0, T: 0 };
  if (type === 'kill') D.n = Math.round(24 + L * 4.6);   // 29 on level 1, about 70 by level 10, 250 by level 49
  if (type === 'survive') D.T = Math.round(55 + L * 1.4);
  if (type === 'escort') D.n = 1 + Math.floor(L / 14);
  if (type === 'fuel') D.n = 3 + Math.floor(L / 12);
  if (type === 'defend') D.T = Math.round(45 + L * .9);
  if (type === 'boss') D.boss = BOSSES[L];
  D.goal = type === 'kill' ? `Kill ${D.n} zombies` : type === 'survive' ? `Survive for ${fmtT(D.T)}` : type === 'escort' ? `Free ${D.n === 1 ? 'the survivor' : D.n + ' survivors'} and get ${D.n === 1 ? 'them' : 'them all'} to the van` : type === 'fuel' ? `Bring ${D.n} gas cans to the van` : type === 'defend' ? `Defend the radio for ${fmtT(D.T)}` : `Boss: ${D.boss.n}`;
  return D;
}
// survivors look like regular people: random hair, skin and clothes
const SURVC = {};
function survFrames(seed) {
  const hairs = ATMETA.char.hairs, look = { hair: hairs[seed % hairs.length], hairCol: (seed * 3 + 1) % LOOK.hairCols.length, skin: (seed * 7 + 2) % LOOK.skins.length, shirt: (seed * 5 + 3) % LOOK.shirts.length, pants: (seed * 2 + 1) % LOOK.pants.length }, key = JSON.stringify(look);
  if (SURVC[key]) return SURVC[key]; const bf = bodyFn(look), hf = hairFn(look), out = {};
  for (const anim of ['idle_s', 'walk']) { const body = AT['ch_body_' + anim]; if (!body) continue; const hair = AT['ch_hair_' + look.hair + '_' + anim] || [];
    out[anim] = body.map((b, i) => { const c = mkc(b.width, b.height), g = c.getContext('2d'); g.drawImage(recolor(b, bf), 0, 0); if (hair[i]) g.drawImage(recolor(hair[i], hf), 0, 0); return c }) }
  return SURVC[key] = out;
}
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`;
const zhp = L => Math.min(32, Math.round(9 + L * .6));   // stays low: levels get harder through numbers, not bullet sponges

// ---------- arenas ----------
const GR = { grass: 0, road: 1, walk: 2, lot: 3, dirt: 4, court: 5, pad: 6, tile: 7, sand: 8 };
let BAKE = null;
function genArena(D) {
  const g = World.ground = new Uint8Array(W * H).fill(DIRT), o = World.objs = new Array(W * H).fill(null), gt = R.gt = new Uint8Array(W * H).fill(GR.grass);
  World.soil = {}; if (!World.CAMP0) World.CAMP0 = World.CAMP; World.CAMP = { x0: -99, y0: -99, x1: -98, y1: -98 };
  const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inb(x, y)) gt[idx(x, y)] = c };
  const put = (x, y, ob) => { if (inb(x, y) && !o[idx(x, y)]) o[idx(x, y)] = ob };
  const foot = (x0, yb, w, h, ob) => { for (let y = yb - h + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) if (o[idx(x, y)]) return false; for (let y = yb - h + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) o[idx(x, y)] = (x === x0 && y === yb) ? ob : { t: 'part', ox: x0, oy: yb }; return true };
  const bld = (k, x0, yb) => { const s = AT[k][0], w = Math.ceil(s.width / 16); foot(x0, yb, w, Math.max(2, Math.round(s.height / 16 * .55)), { t: 'bld', k, w }) };
  const md = (x, y, k, ex) => put(x, y, Object.assign({ t: 'md', k }, ex));
  const big = (x0, yb, w, h, k, ex) => foot(x0, yb, w, h, Object.assign({ t: 'md', k, w }, ex));
  const tree = (x, y) => put(x, y, { t: 'wild', k: pick(['oak', 'tree2']), v: ri(0, 3) });
  const fence = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, { t: 'fence' }) };
  const junk = (x, y, k) => put(x, y, { t: 'junk', k });
  const gates = R.gates = [], gate = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === 0 || y === 0 || x === W - 1 || y === H - 1) gates.push([x, y]); R.gateRects.push([x0, y0, x1, y1]) };
  R.gateRects = []; R.lamps = [];
  const inGate = (x, y) => R.gateRects.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
  const border = () => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 2 && !inGate(x, y)) { o[idx(x, y)] = null; tree(x, y) } };
  const lamp = (x, y) => { md(x, y, 'lpole'); R.lamps.push([x + .5, y - 1.9]) };
  if (D.arena === 0) {   // ---- Maple Street: a suburban street with houses on both sides
    fill(0, 13, 39, 16, GR.road); fill(0, 12, 39, 12, GR.walk); fill(0, 17, 39, 17, GR.walk);
    for (const x of [5, 13, 21, 28, 35]) fill(x, 10, x + 1, 11, GR.walk); for (const x of [6, 14, 23, 31]) fill(x, 18, x + 1, 22, GR.walk);
    fill(22, 2, 24, 11, GR.walk); fill(25, 18, 27, 29, GR.walk);
    gate(0, 13, 1, 16); gate(38, 13, 39, 16); gate(22, 0, 24, 1); gate(25, 28, 27, 29); border();
    bld('bld_houseA', 3, 9); bld('bld_houseB', 11, 9); bld('bld_houseD', 18, 9); bld('bld_houseC', 26, 9); bld('bld_houseE', 34, 9);
    bld('bld_houseF', 4, 25); bld('bld_houseA', 12, 25); bld('bld_houseB', 19, 25); bld('bld_houseE', 30, 25); bld('bld_houseD', 35, 25);
    fence(9, 6, 9, 10); fence(17, 6, 17, 10); fence(31, 6, 31, 10); fence(10, 21, 10, 24); fence(18, 21, 18, 24); fence(29, 21, 29, 24);
    for (const [x, y] of [[7, 4], [15, 4], [30, 3], [37, 5], [3, 21], [16, 20], [34, 21], [12, 3], [20, 21]]) tree(x, y);
    for (const [x, y] of [[6, 14], [17, 15], [29, 13]]) big(x, y, 2, 1, 'car', { v: (x + y) % 5 }); big(34, 15, 2, 1, 'car', { v: 2 });
    for (const [x, y] of [[8, 12], [20, 12], [33, 12], [3, 17], [16, 17], [37, 17]]) lamp(x, y);
    md(12, 11, 'trash'); md(25, 18, 'trash'); md(4, 18, 'mailbox'); md(21, 18, 'mailbox'); md(27, 11, 'mailbox'); md(36, 11, 'hydrant'); md(11, 18, 'hydrant');
    R.start = [20.5, 15.7];
  } else if (D.arena === 1) {   // ---- Gas Station: pumps under a canopy, the shop, the road out front
    fill(0, 0, 39, 29, GR.lot); fill(9, 7, 31, 20, GR.pad); fill(0, 23, 39, 26, GR.road); fill(0, 22, 39, 22, GR.walk); fill(0, 27, 39, 27, GR.walk);
    gate(0, 23, 1, 26); gate(38, 23, 39, 26); gate(5, 0, 7, 1); gate(32, 0, 34, 1); gate(0, 8, 1, 10); gate(38, 8, 39, 10); border();
    bld('bld_carpenter', 17, 8); md(22, 8, 'ice'); md(16, 8, 'boxes'); md(23, 8, 'atm');
    for (const x of [15, 20, 25]) { md(x, 14, 'pump'); md(x, 16, 'pump') }
    R.canopy = [13, 12, 28, 18]; for (const [x, y] of [[13, 15], [28, 15]]) md(x, y, 'cpost');
    big(17, 15, 2, 1, 'car', { v: 1 }); big(22, 13, 2, 1, 'car', { v: 3 });
    for (const [x, y] of [[30, 8], [32, 8]]) md(x, y, 'dump'); for (const [x, y] of [[8, 10], [9, 18], [32, 18], [33, 12]]) md(x, y, 'tires');
    for (const [x, y] of [[5, 5], [35, 5], [5, 20], [35, 20], [12, 22], [28, 22]]) lamp(x, y);
    for (const [x, y] of [[4, 13], [36, 15]]) big(x, y, 2, 1, 'car', { v: (x * 3) % 5 }); big(10, 25, 2, 1, 'car', { v: 4 }); big(27, 24, 2, 1, 'car', { v: 0 });
    for (const [x, y] of [[3, 3], [36, 3], [3, 17], [37, 18]]) tree(x, y);
    R.start = [20.5, 19.7];
  } else if (D.arena === 2) {   // ---- Schoolyard: the school, a basketball court, a playground, bleachers
    fill(2, 12, 37, 13, GR.walk); fill(19, 9, 20, 13, GR.walk); fill(4, 16, 15, 25, GR.court); fill(25, 16, 35, 25, GR.sand); fill(18, 28, 21, 29, GR.walk);
    gate(0, 12, 1, 13); gate(38, 12, 39, 13); gate(18, 28, 21, 29); gate(2, 0, 4, 1); gate(35, 0, 37, 1); border();
    big(14, 8, 12, 3, 'school'); md(9, 16, 'hoop'); md(9, 25, 'hoopS');
    fence(3, 15, 3, 21); fence(3, 23, 3, 26); fence(4, 26, 9, 26); fence(12, 26, 16, 26); fence(16, 15, 16, 19);
    big(27, 18, 3, 1, 'swing'); md(32, 18, 'slide'); md(28, 22, 'mgr'); md(33, 23, 'slide');
    big(18, 19, 4, 1, 'bleach'); big(18, 23, 4, 1, 'bleach');
    for (const [x, y] of [[6, 6], [32, 6], [36, 9], [3, 9], [24, 26], [37, 21], [13, 3], [27, 3]]) tree(x, y);
    for (const [x, y] of [[5, 11], [15, 11], [24, 11], [34, 11], [23, 26], [17, 26]]) lamp(x, y);
    md(11, 14, 'bench'); md(29, 14, 'bench'); md(22, 14, 'trash'); md(36, 16, 'trash'); md(2, 18, 'bench');
    R.start = [20.5, 16.7];
  } else if (D.arena === 3) {   // ---- Junkyard: stacks of wrecked cars make lanes; a crane; tire piles
    fill(0, 0, 39, 29, GR.dirt); fill(16, 12, 23, 17, GR.pad);
    gate(0, 4, 1, 6); gate(38, 22, 39, 24); gate(18, 0, 21, 1); gate(15, 28, 18, 29); gate(0, 20, 1, 22); gate(38, 7, 39, 9); border();
    for (const [x0, x1, y] of [[4, 12, 7], [17, 25, 6], [29, 35, 7], [4, 9, 12], [27, 35, 12], [4, 9, 18], [27, 35, 18], [4, 13, 23], [20, 26, 23], [30, 35, 23]])
      for (let x = x0; x < x1; x += 2) big(x, y, 2, 1, 'jcar', { v: (x * 7 + y) % 5 });
    big(30, 15, 3, 2, 'crane'); for (const [x, y] of [[13, 10], [24, 10], [12, 20], [26, 20], [3, 15], [36, 15], [19, 20]]) md(x, y, 'tires');
    for (const [x, y] of [[15, 14], [24, 14]]) md(x, y, 'barrel2'); for (const [x, y] of [[14, 3], [27, 26], [9, 26], [33, 3]]) md(x, y, 'boxes');
    for (const [x, y] of [[11, 15], [28, 9], [11, 26], [33, 26]]) lamp(x, y);
    R.start = [19.5, 15.7];
  } else {   // ---- Hospital: the hospital, a helipad, ambulances, the parking lot
    fill(0, 0, 39, 29, GR.lot); fill(6, 8, 33, 15, GR.tile); fill(29, 8, 36, 15, GR.pad); fill(0, 26, 39, 29, GR.road);
    gate(18, 28, 22, 29); gate(0, 20, 1, 23); gate(38, 20, 39, 23); gate(0, 8, 1, 10); gate(38, 8, 39, 10); border();
    big(11, 7, 18, 4, 'hosp');
    for (const x of [13, 17, 21]) big(x, 13, 3, 1, 'ambu');
    for (const x of [7, 8, 9, 10, 26, 27, 28]) junk(x, 15, 'bush');
    for (let x = 4; x < 36; x += 4) if (x < 16 || x > 23) big(x, 19, 2, 1, 'car', { v: (x * 3) % 5 }); for (let x = 6; x < 36; x += 5) if (x < 17 || x > 23) big(x, 23, 2, 1, 'car', { v: (x * 7) % 5 });
    for (const [x, y] of [[5, 17], [35, 17], [19, 21], [5, 25], [35, 25], [31, 16]]) lamp(x, y);
    md(15, 15, 'bench'); md(24, 15, 'bench'); md(7, 11, 'planter'); md(32, 16, 'planter'); md(26, 11, 'trash');
    for (const [x, y] of [[3, 4], [36, 4], [3, 12], [37, 13]]) tree(x, y);
    R.start = [20.5, 17.7];
  }
  bakeArena(D.arena);
}
function hsh(x, y) { return MART.hsh(x, y) }
function px(c, x, y) {
  const n = hsh(x, y), v = MART.vnoise;
  switch (c) {
    case GR.grass: { const a = v(x / 6, y / 6) * 26 - 8, f = n < .012; if (f) return [[255, 240, 140], [255, 160, 190], [240, 240, 250]][Math.floor(hsh(y, x) * 3)]; return [86 + a, 138 + a, 64 + a * .6] }
    case GR.road: case GR.lot: { const a = v(x / 4, y / 4) * 14 - 7 + (n < .04 ? 10 : 0); return [64 + a, 64 + a, 70 + a] }
    case GR.walk: { if ((x & 15) === 0 || (y & 15) === 0) return [150, 148, 140]; const a = v(x / 5, y / 5) * 10; return [196 + a, 192 + a, 182 + a] }
    case GR.dirt: { const a = v(x / 7, y / 7) * 24 - 10; if (n < .03) return [120, 104, 86]; return [150 + a, 116 + a, 78 + a] }
    case GR.court: return n < .05 ? [52, 98, 150] : [58, 106, 160];
    case GR.pad: { if ((x & 31) === 0 || (y & 31) === 0) return [140, 140, 134]; const a = v(x / 9, y / 9) * 14 - 7, s = v(x / 26 + 5, y / 26) > .76 ? -30 : 0; return [176 + a + s, 176 + a + s, 170 + a + s] }
    case GR.tile: { if ((x & 15) === 0 || (y & 15) === 0) return [180, 172, 156]; return ((x >> 4) + (y >> 4)) & 1 ? [224, 218, 204] : [214, 208, 194] }
    case GR.sand: { const a = v(x / 3, y / 3) * 16; return [222 + a * .5, 196 + a * .5, 142 + a * .4] }
  }
  return [80, 80, 80];
}
function bakeArena(A) {
  BAKE = mkc(W * 16, H * 16); const g = BAKE.getContext('2d'), P = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) };
  const img = g.createImageData(W * 16, H * 16), Dd = img.data;
  for (let y = 0; y < H * 16; y++) for (let x = 0; x < W * 16; x++) { const c = px(R.gt[idx(x >> 4, y >> 4)], x, y), k = (y * W * 16 + x) * 4; Dd[k] = c[0]; Dd[k + 1] = c[1]; Dd[k + 2] = c[2]; Dd[k + 3] = 255 }
  g.putImageData(img, 0, 0);
  // grass edges get a soft darker rim, so paths read clearly
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (R.gt[idx(x, y)] !== GR.grass) continue; for (const [dx, dy, sx, sy, w, h] of [[0, -1, 0, 0, 16, 2], [0, 1, 0, 14, 16, 2], [-1, 0, 0, 0, 2, 16], [1, 0, 14, 0, 2, 16]]) if (inb(x + dx, y + dy) && R.gt[idx(x + dx, y + dy)] !== GR.grass) P('rgba(40,70,20,.35)', x * 16 + sx, y * 16 + sy, w, h) }
  if (A === 0) { for (let x = 0; x < W * 16; x += 24) P('#f2c94c', x, 14 * 16 + 15, 12, 2); P('#e8e0d0', 0, 13 * 16 + 1, W * 16, 1); P('#e8e0d0', 0, 16 * 16 + 14, W * 16, 1); for (let k = 0; k < 7; k++) P('rgba(240,240,232,.85)', 22 * 16 + 1 + k * 7, 13 * 16 + 3, 4, 58) }
  if (A === 1) { for (let x = 0; x < W * 16; x += 24) P('#f2c94c', x, 24 * 16 + 15, 12, 2); for (let x = 2; x < 38; x += 3) { P('rgba(240,232,190,.8)', x * 16, 2 * 16, 2, 40) } for (const [x0, x1] of [[14, 16], [19, 21], [24, 26]]) { P('#5a5e68', x0 * 16 + 8, 14 * 16 + 4, (x1 - x0) * 16, 40); P('#8a909c', x0 * 16 + 9, 14 * 16 + 5, (x1 - x0) * 16 - 2, 2) } }
  if (A === 2) { g.strokeStyle = 'rgba(250,250,245,.9)'; g.lineWidth = 2; g.strokeRect(4 * 16 + 3, 16 * 16 + 3, 12 * 16 - 6, 10 * 16 - 6); P('rgba(250,250,245,.9)', 4 * 16 + 3, 21 * 16, 12 * 16 - 6, 2); g.beginPath(); g.arc(10 * 16, 21 * 16, 24, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(10 * 16, 16 * 16 + 3, 34, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(10 * 16, 26 * 16 - 3, 34, Math.PI, 0); g.stroke();
    for (let k = 0; k < 8; k++) { g.strokeStyle = '#f4efe4'; g.strokeRect(22 * 16 + (k % 2) * 14, 24 * 16 - Math.floor(k / 2) * 14, 13, 13) } }
  if (A === 3) { for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(20,16,24,.35)'; g.beginPath(); g.ellipse(hsh(k, 9) * W * 16, hsh(9, k) * H * 16, 12 + hsh(k, k) * 18, 6 + hsh(k, 1) * 8, 0, 0, 7); g.fill() } }
  if (A === 4) { for (let x = 3; x < 37; x += 2) { P('rgba(240,232,190,.85)', x * 16, 18 * 16, 2, 28); P('rgba(240,232,190,.85)', x * 16, 22 * 16, 2, 28) } for (let x = 0; x < W * 16; x += 24) P('#f2c94c', x, 27 * 16 + 15, 12, 2);
    g.strokeStyle = '#f2c94c'; g.lineWidth = 3; g.beginPath(); g.arc(33 * 16, 12 * 16, 40, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#f4efe4'; g.fillRect(33 * 16 - 10, 12 * 16 - 14, 5, 28); g.fillRect(33 * 16 + 5, 12 * 16 - 14, 5, 28); g.fillRect(33 * 16 - 5, 12 * 16 - 3, 10, 5) }
  for (const [x, y] of R.gates) { if (R.gt[idx(x, y)] === GR.grass) { P('rgba(60,50,30,.25)', x * 16, y * 16, 16, 16) } }
}

// ---------- running a level ----------
function gen() { CMP.def = levelDef(CMP.level); genArena(CMP.def) }
function setup() {
  loadCP(); icons(); const D = CMP.def, L = D.L, ch = CP.char, pk = CP.perks;
  R.round = L; R.phase = 'active'; R.points = 0; R.dark = Math.min(.66, .3 + L * .0075);
  R.maxhp = R.baseHp = 100 + 25 * (ch.hp || 0); state.health = R.maxhp; R.armor = .07 * (ch.armor || 0); R.spd = R.spdBase = 1 + .05 * (ch.speed || 0); R.meleeMul = 1 + .4 * (ch.melee || 0);
  R.relMul = Math.pow(.88, pk.reload || 0); R.rof = Math.pow(.92, pk.rof || 0); R.luck = .7 + .5 * (pk.luck || 0); R.maxDrops = 2 + (pk.luck || 0); R.regenMul = .22 * (1 + .5 * (pk.medic || 0)); R.regenDelay = 6 - .9 * (pk.medic || 0);
  if (pk.second) R.perks.second = 1;
  const mkGun = id => { if (!id) return null; const lv = CP.guns[id] || 1, m = gunMul(lv), s = { id, n: 1, lv: 1, clv: lv, cm: m.cm, cmm: m.cmm, crl: m.crl, crs: 1.5 }; s.mag = gMag(s); s.res = gRes(s); return s };
  state.inv = [{ id: 'bat', n: 1 }, mkGun(CP.load[0] || 'pistol'), mkGun(CP.load[1])]; state.sel = 1;
  R.cs = { kills: 0, spawned: 0, t: D.T, sp: 2, rescued: 0, got: 0, done: false, won: false, coins: 0, paid: false, bossT: 4, bossOut: false };
  R.gad = Object.assign({}, CP.gad); R.runners = []; R.nades = []; R.strikes = []; R.turrets = []; R.slams = []; R.gcd = 0;
  // rescue / supplies: put them well away from the start
  const reach = new Uint8Array(W * H), st = [idx(Math.floor(R.start[0]), Math.floor(R.start[1]))]; reach[st[0]] = 1;
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (!inb(a, b) || World.solid(a, b)) continue; const j = idx(a, b); if (!reach[j]) { reach[j] = 1; st.push(j) } } }
  const tall = (x, y) => { const q = inb(x, y) && World.objs[idx(x, y)]; return q && ['bld', 'part', 'wild', 'md', 'fence'].includes(q.t) };
  const open = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => inb(x + a, y + b) && reach[idx(x + a, y + b)]).length >= 2;
  const far = [], used = new Set(); for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { if (World.solid(x, y) || World.objs[idx(x, y)] || !reach[idx(x, y)] || !open(x, y) || tall(x, y + 1) || tall(x, y + 2) || tall(x - 1, y + 1) || tall(x + 1, y + 1) || Math.hypot(x - R.start[0], y - R.start[1]) < 8) continue; far.push([x, y]) }
  const spot = () => { for (let k = 0; k < 200; k++) { const c = pick(far), key = c.join(); if (used.has(key) || [...used].some(u => { const [a, b] = u.split(',').map(Number); return Math.hypot(a - c[0], b - c[1]) < 6 })) continue; used.add(key); return c } return pick(far) };
  R.fol = []; R.spits = []; R.puddles = []; R.carry = 0; R.radio = null; R.van = null; R.zai = null;
  // a free spot of w x h near the start (for the van or the radio), with room to walk around it
  const near = (w, h, d0, d1) => { let best = null, bd = 1e9; for (let y = 3; y < H - 4; y++) for (let x = 3; x < W - 3 - w; x++) { const d = Math.hypot(x + w / 2 - R.start[0], y - R.start[1]); if (d < d0 || d > d1) continue; let ok = true;
      for (let b = y - h; b <= y + 1 && ok; b++) for (let a = x - 1; a <= x + w && ok; a++) if (!inb(a, b) || World.objs[idx(a, b)] || World.solid(a, b) || !reach[idx(a, b)]) ok = false; if (ok && d < bd) { bd = d; best = [x, y] } } return best };
  if (D.type === 'escort' || D.type === 'fuel') { const v = near(3, 2, 2.5, 9) || [Math.floor(R.start[0]) - 1, Math.floor(R.start[1]) + 2]; for (let y = v[1] - 1; y <= v[1]; y++) for (let x = v[0]; x < v[0] + 3; x++) World.objs[idx(x, y)] = (x === v[0] && y === v[1]) ? { t: 'van', w: 3 } : { t: 'part', ox: v[0], oy: v[1] }; R.van = { x: v[0] + 1.5, y: v[1] + .5 } }
  if (D.type === 'escort') { for (let k = 0; k < D.n; k++) { const [x, y] = spot(); World.objs[idx(x, y)] = { t: 'cage', hp: 4 + Math.floor(L / 10), max: 4 + Math.floor(L / 10), fr: survFrames(L * 7 + k * 13) } } R.zai = escortAI }
  if (D.type === 'fuel') for (let k = 0; k < D.n; k++) { const [x, y] = spot(); World.objs[idx(x, y)] = { t: 'can' } }
  if (D.type === 'defend') { const v = near(2, 2, 2, 7) || [Math.floor(R.start[0]) + 2, Math.floor(R.start[1]) - 1]; for (let y = v[1] - 1; y <= v[1]; y++) for (let x = v[0]; x < v[0] + 2; x++) World.objs[idx(x, y)] = (x === v[0] && y === v[1]) ? { t: 'radio', w: 2 } : { t: 'part', ox: v[0], oy: v[1] };
    const hp = 500 + L * 12; R.radio = { x: v[0] + 1, y: v[1] + .4, cx: v[0], cy: v[1] + 1, hp, max: hp }; R.zai = defendAI }
  FF.dirty = 1;
  // gadget buttons
  const gb = $('#gadgets'); gb.innerHTML = ''; gb.classList.add('on');
  for (const G of GAD_C) { const b = document.createElement('button'); b.dataset.g = G.k; b.innerHTML = `<img src="${iconURL('ci_' + G.k)}"><b></b>`; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ensureAudio(); useGadget(G.k) }); gb.appendChild(b) }
  renderGadgets();
  banner(`Level ${L} · ${ARENAS[D.arena]}`); $('#toasts').innerHTML = '';
  (R.tips = []).push(setTimeout(() => toast(D.goal + '!'), 900));
  if (L === 1) R.tips.push(setTimeout(() => toast('Coins you earn are yours to keep, even if you lose. Spend them in the shop between levels.'), 4500));
  if (D.type === 'escort') R.tips.push(setTimeout(() => toast('Smash the cage with your bat, then lead them back to the van. Zombies will go for them!'), 4200));
  if (D.type === 'fuel') R.tips.push(setTimeout(() => toast('Walk over a gas can to pick it up. While you carry it you are slower and can only use your bat.'), 4200));
  if (D.type === 'defend') R.tips.push(setTimeout(() => toast('The zombies want the radio, not you. Don’t let them wreck it!'), 4200));
  if (L === 3) R.tips.push(setTimeout(() => toast('Purple zombies spit acid from far away. Don’t stand in the puddles!'), 9000));
  if (L === 5) R.tips.push(setTimeout(() => toast('Yellow zombies explode! Shoot them before they get close.'), 9000));
  if (D.type === 'boss') R.tips.push(setTimeout(() => toast(`${D.boss.n} is coming…`), 2500));
}
function renderGadgets() { const gb = $('#gadgets'); for (const b of gb.children) { const n = R.gad[b.dataset.g] || 0; b.style.display = n > 0 ? '' : 'none'; b.querySelector('b').textContent = n; b.classList.toggle('cd', R.gcd > 0) } }
function spawnAt(x, y, kind) {
  const L = R.round, hp = zhp(L), sprint = !kind && Math.random() < Math.min(.65, .15 + L * .02), jog = !sprint && Math.random() < .45, tank = kind === 'tank';
  const z = { x: x + .5, y: y + .8, v: ri(0, ZFR.length - 1), kind: 'horde', run: sprint && !tank, hp: tank ? hp * 5 : hp, max: tank ? hp * 5 : hp, sp: (tank ? .8 : sprint ? 2.25 : jog ? 1.5 : 1 + Math.min(.2, L * .005)) * rnd(.92, 1.1), dir: 's', side: 1, at: rnd(0, 5), moving: false,
    st: 'chase', wt: 0, wx: x, wy: y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: rnd(2, 8), spawn: .8, dmg: tank ? 75 : 50 };
  if (tank) { z.tank = 1; z.big = 1.35; z.tf = tintFn('tank', [.55, .85, .55], [0, 20, 0]) }
  if (kind === 'spit') { z.spit = 1; z.hp = z.max = Math.round(hp * 1.2); z.sp = .9; z.scd = rnd(1, 2); z.tf = tintFn('spit', [1.15, .7, 1.3], [20, 0, 30]); z.ai = spitAI }
  if (kind === 'boom') { z.boomer = 1; z.big = 1.25; z.hp = z.max = Math.round(hp * 1.6); z.sp = 1.05; z.tf = tintFn('boom', [1.2, 1.25, .55], [20, 20, 0]); z.ai = boomAI }
  if (!z.ai && R.zai) z.ai = R.zai;
  zombies.push(z); return z;
}
function gateFar(minD) { const g = R.gates.filter(([x, y]) => !World.solid(x, y) && Math.hypot(x - player.x, y - player.y) > minD); return g.length ? pick(g) : pick(R.gates) }
function gateNear(minD) { const g = R.gates.filter(([x, y]) => !World.solid(x, y) && Math.hypot(x - player.x, y - player.y) > minD).sort((a, b) => Math.hypot(a[0] - player.x, a[1] - player.y) - Math.hypot(b[0] - player.x, b[1] - player.y)); return g.length ? pick(g.slice(0, 2)) : pick(R.gates) }
function spawn() { const [x, y] = gateFar(8), L = R.round, r = Math.random();
  // a few specials: tanks, then spitters (only 1-3 alive at once), then boomers
  const pT = L >= 4 ? Math.min(.12, .03 + (L - 4) * .004) : 0, pS = L >= 3 ? Math.min(.07, .035 + L * .0008) : 0, pB = L >= 5 ? Math.min(.09, .04 + L * .001) : 0;
  const spits = zombies.filter(z => z.spit && !z.dead).length, spitCap = L < 15 ? 1 : L < 35 ? 2 : 3;
  const k = r < pT ? 'tank' : r < pT + pS && spits < spitCap ? 'spit' : r < pT + pS + pB ? 'boom' : null;
  spawnAt(x, y, k); return true }
function burst(n) { for (let k = 0; k < n; k++) { const [x, y] = gateFar(6); spawnAt(x, y) } }
// spitters stop at a distance and lob acid; boomers run at you and blow up
function spitAI(z, dt) { const dx = player.x - z.x, dy = player.y - z.y, d = Math.hypot(dx, dy); z.scd -= dt;
  if (d < 6.5 && d > 1.5 && losClear(z.x, z.y - .4, player.x, player.y - .4)) { z.moving = false; if (Math.abs(dx) > Math.abs(dy)) { z.dir = dx < 0 ? 'l' : 'r'; z.side = dx < 0 ? -1 : 1 } else z.dir = dy < 0 ? 'n' : 's';
    if (z.scd <= 0) { z.scd = rnd(2.2, 3); z.lunge = .3; R.spits.push({ x0: z.x, y0: z.y - .6, x1: player.x + rnd(-.4, .4), y1: player.y + rnd(-.3, .3), t: 0, dur: d / 7 }); tone(220, .2, 'sawtooth', .03, 0, 120) } return true }
  return false }
function boomAI(z, dt) { const d = Math.hypot(player.x - z.x, player.y - z.y);
  if (z.fuse !== undefined) { z.fuse -= dt; z.moving = false; z.flash = Math.sin(z.fuse * 40) > 0 ? .05 : 0; if (z.fuse <= 0) { R.quietHit = true; hurtZombie(z, 1e5, false); R.quietHit = false } return true }
  if (d < 1.6) { z.fuse = .55; tone(900, .5, 'square', .03, 0, 1400); return true } return false }
function blast(x, y) {
  const L = R.round; shake(.5); sfx.kaboom(); for (let k = 0; k < 30; k++) parts.push({ x: x + rnd(-.3, .3), y: y + .2, z: .3, vx: rnd(-3.5, 3.5), vy: rnd(-2.5, 2.5), vz: rnd(1, 4), col: pick(['#c8e04a', '#8ab83a', '#ffe86a', '#5a7a2a']), life: rnd(.3, .8), smoke: k % 3 === 0 ? 1 : 0 });
  if (Math.hypot(player.x - x, player.y - y) < 2.1 && !R.cs.done) { player.inv = 0; rHurtPlayer({ dmg: 45, x, y: y - .3 }) }
  for (const q of zombies) if (!q.dead && q.spawn <= 0 && Math.hypot(q.x - x, q.y - y) < 2.3) hurtZombie(q, 30 + 3 * L, false);
  for (const f of R.fol) if (Math.hypot(f.x - x, f.y - y) < 2.1) f.hp -= 40;
  if (R.radio && Math.hypot(R.radio.x - x, R.radio.y - y) < 2.5) R.radio.hp -= 60;
}
function spawnBoss() {
  const D = CMP.def, B = D.boss, [x, y] = gateFar(12), hp = 22 * zhp(D.L) + 200 + D.L * 6;
  const z = spawnAt(x, y); Object.assign(z, { kind: 'boss', boss: true, big: 1.95, hp, max: hp, sp: B.sp, run: false, dmg: 75, tf: tintFn('b' + D.L, B.mul, B.add), gear: GEARS[B.gear], gearB: bossBack, gearF: bossEyes, look: B.gear, sk: 3, bn: B.n });
  banner(`${B.n}!`, true); sfx.horde(); return z;
}
const TINTS = {};
function tintFn(key, mul, add) { const m = TINTS[key] || (TINTS[key] = new WeakMap()); return c => { let w = m.get(c); if (!w) { w = tintCanvas(c, mul, add); m.set(c, w) } return w } }

function update(dt) {
  const D = CMP.def, C = R.cs, L = D.L; if (C.done) return;
  const alive = zombies.filter(z => !z.dead).length, cap = Math.min(64, 14 + Math.round(L * 1.15)), rate = Math.max(.12, 1.05 - L * .02);
  // keep the zombies coming
  // kill levels: keep spawning until kills + zombies still out there covers the goal, so a zombie lost any way gets replaced
  const need = () => D.n - C.kills - zombies.filter(z => !z.dead && !z.boss).length;
  const want = D.type === 'kill' ? need() > 0 : true;
  C.sp -= dt; if (want && C.sp <= 0 && alive < cap) { const grp = L >= 2 && Math.random() < Math.min(.7, .2 + L * .012) ? ri(2, 3 + Math.floor(L / 12)) : 1; for (let k = 0; k < grp && (D.type !== 'kill' || need() > 0); k++) { spawn(); C.spawned++ } C.sp = rate * grp * rnd(.7, 1.25) * (D.type === 'boss' ? 1.6 : 1) }
  // stragglers: a zombie that hasn't gotten closer to you in 9 seconds (stuck behind something, wiggling) comes back in at a nearby gate
  for (const z of zombies) { if (z.dead || z.spawn > 0 || z.boss) continue; const d = Math.hypot(z.x - player.x, z.y - player.y);
    if (z.best === undefined || d < z.best - .8) { z.best = d; z.pt = 0 } else if ((z.pt += dt) > 9 && d > (z.spit ? 9 : 5)) { const [x, y] = gateNear(6); z.x = x + .5; z.y = y + .8; z.best = undefined; z.sx = undefined; z.chg = null; parts.push({ x: z.x, y: z.y, z: .3, vx: 0, vy: 0, vz: 1, col: '#8ab83a', life: .4, smoke: 1 }) } }
  if (D.type === 'boss' && !C.bossOut) { C.bossT -= dt; if (C.bossT <= 0) { C.boss = spawnBoss(); C.bossOut = true } }
  if (D.type === 'survive' || D.type === 'defend') C.t -= dt;
  // escort: freed survivors follow you to the van
  for (const f of R.fol) { if (f.safe) continue; const dx = player.x - f.x, dy = player.y - f.y, d = Math.hypot(dx, dy); f.moving = false;
    if (d > 1.3) { const sp = Math.min(4.4, 3 + d * .4) * dt, nx = f.x + dx / d * sp, ny = f.y + dy / d * sp; if (!World.solid(Math.floor(nx), Math.floor(f.y - .1))) f.x = nx; if (!World.solid(Math.floor(f.x), Math.floor(ny - .1))) f.y = ny; f.moving = true; f.dx = dx } f.at = (f.at || 0) + dt;
    if (R.van && Math.hypot(f.x - R.van.x, f.y - R.van.y) < 2.4) { f.safe = 1; C.rescued++; addCoins(15 + L, f.x, f.y - 1); sfx.perk(); chips(f.x, f.y - .5, '#7cf07c', 12); toast(`Survivor safe! (${C.rescued}/${D.n})`); hudSig = '' }
    if (f.hp <= 0 && !C.done) { chips(f.x, f.y - .5, '#e8413a', 12); failLevel('A survivor didn’t make it!'); return } }
  R.fol = R.fol.filter(f => !f.safe);
  // fuel run: pick up cans, carry them to the van
  if (D.type === 'fuel') {
    if (!R.carry) World.objs.forEach((o, i) => { if (!o || o.t !== 'can' || R.carry) return; const x = i % W, y = (i / W) | 0; if (Math.hypot(x + .5 - player.x, y + .6 - player.y) < .9) { World.objs[i] = null; R.carry = 1; sfx.buy(); toast('Got it! Get it to the van!'); hudSig = '' } });
    if (R.carry) { state.sel = 0; R.spd = R.spdBase * .82; if (Math.hypot(player.x - R.van.x, player.y - R.van.y) < 2.3) { R.carry = 0; R.spd = R.spdBase; C.got++; addCoins(10 + L, R.van.x, R.van.y - 1); sfx.powerup(); hudSig = '';
      if (C.got >= D.n) { C.fill = 12; toast('Last one! Hold them off while the van fills up!') } else { toast(`Gas can ${C.got}/${D.n}. The noise is drawing more zombies…`); burst(3 + Math.floor(L / 8)) } } }
    if (C.fill > 0) C.fill -= dt;
  }
  // defend: zombies chew on the radio
  if (R.radio) { const r = R.radio; for (const z of zombies) { if (z.dead || z.spawn > 0) continue; if (Math.hypot(z.x - r.x, (z.y - r.y) * .8) < 2.3) { r.hp -= (z.tank ? 24 : z.boss ? 40 : 9) * dt; if (Math.random() < dt * 2) { z.lunge = .25; chips(r.x, r.y - .8, '#c8ccd2', 3) } } }
    if (r.hp <= 0 && !C.done) { shake(.5); sfx.kaboom(); failLevel('The zombies wrecked the radio!'); return } }
  // acid: spit blobs fly, then leave burning puddles
  for (const sp of R.spits) { sp.t += dt; if (sp.t >= sp.dur && !sp.done) { sp.done = 1; R.puddles.push({ x: sp.x1, y: sp.y1, t: 0 }); if (Math.hypot(player.x - sp.x1, player.y - sp.y1) < .7) { player.inv = 0; rHurtPlayer({ dmg: 20, x: sp.x1, y: sp.y1 - .5 }) } chips(sp.x1, sp.y1, '#b4f04a', 6) } } R.spits = R.spits.filter(sp => !sp.done);
  for (const p of R.puddles) { p.t += dt; if (Math.hypot(player.x - p.x, (player.y - p.y) * 1.4) < .8 && state.health > 0 && !C.done) { state.health -= 16 * dt * (1 - (R.armor || 0)); R.regenT = R.regenDelay; if (state.health <= 0) { gameOver(); return } } } R.puddles = R.puddles.filter(p => p.t < 3.2);
  // bosses do their big moves
  for (const z of zombies) if (z.boss && !z.dead && z.spawn <= 0) bossThink(z, dt);
  // gadgets
  R.gcd = Math.max(0, R.gcd - dt);
  for (const n of R.nades) { n.t += dt; if (n.t >= .6 && !n.done) { n.done = 1; boom(n.x1, n.y1, 2.4, 12 + 3 * L) } } R.nades = R.nades.filter(n => !n.done);
  for (const s of R.strikes) { s.t += dt; if (s.t > 1.4 && s.n < 6 && s.t > 1.4 + s.n * .16) { s.n++; const a = rnd(0, 7), r = rnd(0, 2.2); boom(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 2.2, 25 + 5 * L) } } R.strikes = R.strikes.filter(s => s.n < 6);
  for (const tu of R.turrets) { tu.t -= dt; tu.cd -= dt; let best = null, bd = 7.5; for (const z of zombies) { if (z.dead || z.spawn > 0) continue; const d = Math.hypot(z.x - tu.x - .5, z.y - tu.y - .5); if (d < bd && losClear(tu.x + .5, tu.y + .2, z.x, z.y - .4)) { bd = d; best = z } }
    if (best) { tu.a = Math.atan2(best.y - .4 - tu.y - .2, best.x - tu.x - .5); if (tu.cd <= 0) { tu.cd = .2; R.quietHit = true; hurtZombie(best, 1 + L * .45, false); R.quietHit = false; R.tracers.push({ x1: tu.x + .5 + Math.cos(tu.a) * .5, y1: tu.y + .2 + Math.sin(tu.a) * .5, x2: best.x, y2: best.y - .4, t: 0 }); tone(rnd(700, 900), .03, 'square', .015) } }
    if (tu.t <= 0) { World.place(tu.x, tu.y, null); FF.dirty = 1; poof(tu.x + .5, tu.y + .6) } }
  R.turrets = R.turrets.filter(tu => tu.t > 0);
  for (const r of R.runners) { r.t += dt; const dx = r.tx - r.x, dy = r.ty - r.y, d = Math.hypot(dx, dy); if (d > .2) { r.x += dx / d * 4 * dt; r.y += dy / d * 4 * dt; r.dx = dx } } R.runners = R.runners.filter(r => r.t < 7 && Math.hypot(r.tx - r.x, r.ty - r.y) > .3);
  for (const s of R.slams) s.t += dt; R.slams = R.slams.filter(s => s.t < 1.2);
  // did we win?
  const B = C.boss, won = D.type === 'kill' ? C.kills >= D.n : D.type === 'survive' || D.type === 'defend' ? C.t <= 0 : D.type === 'escort' ? C.rescued >= D.n : D.type === 'fuel' ? C.got >= D.n && C.fill <= 0 : (C.bossOut && B && B.dead);
  if (won) winLevel();
  if (Math.random() < dt * 2) renderGadgets();
}
function lost(z) { if (z.boss) { R.cs.bossOut = false; R.cs.bossT = 2; R.cs.boss = null } else R.cs.spawned-- }
// escort: zombies go for a survivor if one is closer than you
function escortAI(z, dt) { let f = null, fd = 5; for (const q of R.fol) { const d = Math.hypot(q.x - z.x, q.y - z.y); if (d < fd) { fd = d; f = q } }
  if (!f || fd > Math.hypot(player.x - z.x, player.y - z.y)) return false;
  if (fd < .85) { z.moving = false; z.fb = (z.fb || .5) - dt; if (z.fb <= 0) { z.fb = .9; z.lunge = .25; f.hp -= z.tank ? 40 : 22; f.hurt = .3; sfx.bonk(); chips(f.x, f.y - .6, '#e8413a', 5) } return true }
  zMove(z, f.x - z.x, f.y - z.y, dt); return true }
// defend: zombies head for the radio, but turn on you if you get in their face
function defendAI(z, dt) { const dx = player.x - z.x, dy = player.y - z.y, d = Math.hypot(dx, dy); if (d < 2.6 && d >= 1.3) { zMove(z, dx, dy, dt); return true } return false }
function fieldTarget() { return R.radio ? [R.radio.cx, R.radio.cy] : null }
// smash a cage with your bat
function melee() { const [fx, fy] = faceVec(); let hit = false;
  World.objs.forEach((o, i) => { if (hit || !o || o.t !== 'cage') return; const x = i % W + .5, y = ((i / W) | 0) + .6, vx = x - player.x, vy = y - player.y, d = Math.hypot(vx, vy); if (d > 1.7 || (vx * fx + vy * fy) / (d || 1) < .1) return;
    hit = true; o.hp--; o.shake = .3; sfx.bonk(); shake(.12); chips(x, y - .5, '#a8aeb6', 8);
    if (o.hp <= 0) { World.objs[i] = null; FF.dirty = 1; R.fol.push({ x, y: y + .2, hp: 100, max: 100, fr: o.fr, at: 0 }); sfx.perk(); toast('Survivor freed! Get them to the van!'); hudSig = '' } });
  return hit }
function addCoins(n, x, y) { R.cs.coins += n; if (x !== undefined) floats.push({ x, y: y - .8, t: 0, txt: `+${Math.round(n)}` }); hudSig = '' }
function died(z) {
  const L = CMP.def.L, C = R.cs; if (C.done) return;
  if (z.boss) { addCoins(150 + L * 10, z.x, z.y - 1); R.pws.push({ k: 'ammo', x: z.x, y: z.y - .2, t: 0 }); return }
  if (z.boomer && !z.blown) { z.blown = 1; blast(z.x, z.y - .3) }
  C.kills++; addCoins(z.tank ? 14 + L / 2 : z.spit || z.boomer ? 6 + L / 4 : 3 + L / 5);
}
function boom(x, y, r, dmg) {
  for (const z of zombies) { if (z.dead || z.spawn > 0) continue; const d = Math.hypot(z.x - x, z.y - .3 - y); if (d < r) hurtZombie(z, dmg * (1 - d / r * .5), false) }
  shake(.4); sfx.kaboom(); for (let k = 0; k < 26; k++) parts.push({ x: x + rnd(-.3, .3), y: y + .3, z: .3, vx: rnd(-3.5, 3.5), vy: rnd(-2.5, 2.5), vz: rnd(1, 4.5), col: pick(['#ffb03a', '#ffe86a', '#ef5a3c', '#6a6a78', '#3a3a44']), life: rnd(.3, .8), smoke: 1 });
}
function useGadget(k) {
  if (!R || !R.cs || R.cs.done || sleeping || paused || dlgOpen) return; if ((R.gad[k] || 0) <= 0 || R.gcd > 0) return;
  const [fx, fy] = faceVec(), px = player.x, py = player.y - .3, L = R.round;
  if (k === 'grenade') { let tx = px + fx * 4.5, ty = py + fy * 4.5, best = null, bd = 7; for (const z of zombies) { if (z.dead) continue; const vx = z.x - px, vy = z.y - py, d = Math.hypot(vx, vy); if (d < bd && (vx * fx + vy * fy) / (d || 1) > .2) { bd = d; best = z } } if (best) { tx = best.x; ty = best.y - .3 } R.nades.push({ x0: px, y0: py - .3, x1: tx, y1: ty, t: 0 }); sfx.miss() }
  else if (k === 'airstrike') { let best = null, bs = 0; for (const z of zombies) { if (z.dead) continue; const s = zombies.filter(q => !q.dead && Math.hypot(q.x - z.x, q.y - z.y) < 2.5).length; if (s > bs && Math.hypot(z.x - px, z.y - py) < 12) { bs = s; best = z } } const x = best ? best.x : px + fx * 5, y = best ? best.y - .3 : py + fy * 5; R.strikes.push({ x, y, t: 0, n: 0 }); [600, 500, 400].forEach((f, i) => tone(f, .4, 'sawtooth', .02, i * .3, f * .6)); toast('Airstrike incoming!') }
  else if (k === 'turret') { const cx = Math.floor(player.x + fx), cy = Math.floor(player.y - .2 + fy), c = !World.solid(cx, cy) && !World.objs[idx(cx, cy)] ? [cx, cy] : null; if (!c) { toast('No room for a turret there.'); return } World.place(c[0], c[1], { t: 'turret' }); R.turrets.push({ x: c[0], y: c[1], t: 25, cd: .5, a: 0 }); FF.dirty = 1; sfx.build() }
  else if (k === 'barricade') { const fx2 = Math.round(fx), fy2 = Math.round(fy), cx = Math.floor(player.x) + fx2 * 2, cy = Math.floor(player.y - .2) + fy2 * 2; let n = 0; for (let k2 = -1; k2 <= 1; k2++) { const x = cx + (fy2 ? k2 : 0), y = cy + (fx2 ? k2 : 0); if (inb(x, y) && !World.objs[idx(x, y)] && !World.solid(x, y) && !zombies.some(z => !z.dead && Math.floor(z.x) === x && Math.floor(z.y - .1) === y)) { World.place(x, y, { t: 'fence', hp: 12 + L }); n++ } } if (!n) { toast('No room for a barricade there.'); return } FF.dirty = 1; sfx.build() }
  R.gad[k]--; CP.gad[k] = Math.max(0, (CP.gad[k] || 0) - 1); saveCP(); R.gcd = .6; renderGadgets(); hudSig = '';
}
// ---------- bosses ----------
function bossThink(z, dt) {
  const B = CMP.def.boss; if (z.chg) { z.chg.t -= dt; if (z.chg.ph === 'wind') { z.stun = .1; z.flash = Math.max(z.flash, .05); if (z.chg.t <= 0) { z.chg = { ph: 'go', t: 1.3 }; z.sp0 = z.sp; z.sp = z.sp0 * 3.3; sfx.whistle && tone(180, .3, 'sawtooth', .05, 0, 90) } } else if (z.chg.t <= 0) { z.sp = z.sp0; z.chg = null } return }
  z.sk -= dt; if (z.sk > 0) return; z.sk = rnd(4.5, 7); const d = Math.hypot(z.x - player.x, z.y - player.y), opts = B.sk.filter(s => s !== 'slam' || d < 4.5);
  const s = pick(opts.length ? opts : ['charge']);
  if (s === 'charge') { z.chg = { ph: 'wind', t: .7 }; tone(140, .5, 'sawtooth', .05, 0, 300) }
  else if (s === 'slam') { z.stun = 1; R.slams.push({ x: z.x, y: z.y, t: 0, r: 2.6, z }); setTimeout(() => { if (!R || !R.cs || z.dead) return; shake(.6); sfx.kaboom(); for (let k = 0; k < 20; k++) parts.push({ x: z.x + rnd(-1.5, 1.5), y: z.y + rnd(-1, 1), z: .2, vx: rnd(-2, 2), vy: rnd(-1, 1), vz: rnd(1, 3), col: pick(['#8a7a6a', '#5a4a3a', '#c8b8a0']), life: rnd(.3, .6), smoke: 1 }); if (Math.hypot(player.x - z.x, player.y - z.y) < 2.6 && !R.riding) { player.inv = 0; rHurtPlayer({ dmg: 60, x: z.x, y: z.y }) } }, 900) }
  else if (s === 'summon') { for (let k = 0; k < 3 + Math.floor(R.round / 20); k++) { const a = k * 2.1, x = Math.floor(z.x + Math.cos(a) * 1.6), y = Math.floor(z.y + Math.sin(a) * 1.2); if (inb(x, y) && !World.solid(x, y)) spawnAt(x, y) } sfx.horde(); toast(`${z.bn} called for backup!`) }
}
// boss outfits: drawn in sprite pixels around the feet (X, Y). Side views are drawn facing right and flipped.
// The face is around Y-13; head spans about Y-20..Y-8, body Y-9..Y-2.
const BLOOK = {
  butcher: { aura: '232,65,58', eye: '#ffe06a' }, grease: { aura: '58,106,216', eye: '#ffb03a' }, coach: { aura: '242,201,76', eye: '#ff5a3a' },
  king: { aura: '242,201,76', eye: '#ff3a3a', cape: ['#6a1e8a', '#4a1068', '#f2c94c'] }, zero: { aura: '190,80,255', eye: '#f070ff' },
};
function bossHat(g, X, Y, z) { return bossKit(g, X, Y + (z.ht !== undefined ? z.ht + 21 : 3)) }
function bossKit(g, X, Y) { const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; return Q }
// behind the body: aura on the ground, capes
function bossBack(g, z, X, Y) {
  const L = BLOOK[z.look], pu = .5 + .5 * Math.sin(GT * 4);
  g.fillStyle = `rgba(${L.aura},${.18 + .14 * pu})`; g.beginPath(); g.ellipse(X, Y, 11 + pu * 2, 4.5 + pu, 0, 0, 7); g.fill();
  g.strokeStyle = `rgba(${L.aura},${.5 + .3 * pu})`; g.lineWidth = .7; g.beginPath(); g.ellipse(X, Y, 11 + pu * 2, 4.5 + pu, 0, 0, 7); g.stroke();
  if (L.cape && z.dir !== 's') { const Q = bossKit(g, X, Y), [c, d, t] = L.cape, sw = Math.round(Math.sin(GT * 3 + z.x));
    if (z.dir === 'n') { Q(INK, -7, -11, 14, 11); Q(c, -6, -10, 12, 9); Q(d, -6, -4, 12, 3); Q(t, -6, -1 + 0, 12, 1); Q(d, -1, -10, 2, 9) }
    else { Q(INK, -7 + sw, -11, 5, 11); Q(c, -6 + sw, -10, 3, 9); Q(t, -6 + sw, -2, 3, 1) } }
  if (L.cape && z.dir === 's') { const Q = bossKit(g, X, Y); Q(INK, -8, -10, 16, 9); Q(L.cape[1], -7, -9, 14, 8); Q(L.cape[2], -7, -2, 14, 1) }
}
function bossEyes(g, z, X, Y) {
  if (z.dir === 'n' || z.dead) return; const L = BLOOK[z.look], ex = z.dir === 's' ? [X - 3, X + 1] : [X + 2], f = .55 + .45 * Math.sin(GT * 6);
  for (const e of ex) { g.fillStyle = `rgba(255,255,255,${.25 * f})`; g.fillRect(e - 1, Y - 14, 4, 3); g.fillStyle = L.eye; g.fillRect(e, Y - 13, 2, 1) }
}
const GEARS = {
  // Big Bertie: butcher with a tall chef hat, a bloody apron and a huge cleaver
  butcher: (g, z, X, Y) => { const Q = bossKit(g, X, Y), W = '#f4efe4', S = '#cfc6b4', B = '#a81e1e';
    { const H = bossHat(g, X, Y, z); H(INK, -6, -27, 12, 8); H(INK, -7, -26, 14, 5); H(W, -6, -26, 12, 4); H(W, -5, -26, 10, 6); H(S, -6, -23, 12, 1); H('#fff', -4, -26, 3, 1); H(INK, -6, -21, 12, 2); H(W, -5, -21, 10, 1) }
    if (z.dir === 's') { Q(INK, -5, -10, 10, 9); Q(W, -4, -9, 8, 7); Q(S, -4, -3, 8, 1); Q(B, -2, -7, 2, 2); Q(B, 1, -5, 1, 1); Q(B, -3, -4, 1, 2); Q(B, 2, -8, 1, 1); Q(INK, -4, -10, 1, 1); Q(INK, 3, -10, 1, 1) }
    else if (z.dir !== 'n') { Q(INK, 0, -10, 5, 9); Q(W, 1, -9, 3, 7); Q(B, 2, -6, 1, 2) }
    else { Q(INK, -4, -9, 8, 1); Q(W, -1, -8, 2, 1) }
    if (z.dir !== 'n') { const sw = z.chg ? -2 : 0; Q('#6a3a1a', 6, -7 + sw, 2, 5); Q(INK, 4, -15 + sw, 8, 9); Q('#c8ccd2', 5, -14 + sw, 6, 7); Q('#eef2f6', 5, -14 + sw, 6, 1); Q('#8a909c', 10, -14 + sw, 1, 7); Q(B, 5, -9 + sw, 3, 2); Q(INK, 9, -13 + sw, 1, 1) } },
  // Grease Monkey: overalls, goggles on his head and a big wrench
  grease: (g, z, X, Y) => { const Q = bossKit(g, X, Y), O = '#3a6ad8', D = '#24448e';
    const H = bossHat(g, X, Y, z); H(INK, -7, -21, 14, 3); H('#3a3e48', -7, -20, 14, 1);
    if (z.dir === 's') { H(INK, -5, -22, 4, 4); H(INK, 1, -22, 4, 4); H('#ffb03a', -4, -21, 2, 2); H('#ffb03a', 2, -21, 2, 2); H('#fff2c0', -4, -21, 1, 1); H('#fff2c0', 2, -21, 1, 1);
      Q(INK, -5, -10, 10, 9); Q(O, -4, -9, 8, 7); Q(D, -4, -10, 1, 2); Q(D, 3, -10, 1, 2); Q(D, -2, -7, 4, 3); Q('#f2c94c', -3, -8, 1, 1); Q('#f2c94c', 2, -8, 1, 1); Q(INK, -1, -2, 2, 1);
      Q('#1a1a1a', -2, -11, 1, 2); Q('#1a1a1a', 3, -9, 1, 2) }
    else if (z.dir !== 'n') { H(INK, 1, -22, 4, 4); H('#ffb03a', 2, -21, 2, 2); Q(INK, -3, -10, 8, 9); Q(O, -2, -9, 6, 7); Q(D, 0, -6, 3, 2) }
    else { Q(INK, -5, -10, 10, 9); Q(O, -4, -9, 8, 7); Q(D, -3, -10, 1, 4); Q(D, 2, -10, 1, 4) }
    if (z.dir !== 'n') { Q(INK, 5, -14, 3, 12); Q('#8a909c', 6, -13, 1, 10); Q(INK, 3, -17, 7, 4); Q('#a8b0bc', 4, -16, 5, 2); Q(INK, 5, -16, 3, 1); Q('#5a5e68', 6, -4, 1, 2) } },
  // Coach Krunch: red cap, track jacket with stripes, a whistle
  coach: (g, z, X, Y) => { const Q = bossKit(g, X, Y), C = '#e8413a', D = '#a82a24';
    const H = bossHat(g, X, Y, z); H(INK, -6, -23, 12, 6); H(C, -5, -22, 10, 4); H('#ff7a6a', -4, -22, 3, 1); H(D, -5, -19, 10, 1); H(INK, -1, -24, 2, 1);
    if (z.dir === 's') { H(INK, -7, -18, 14, 2); H(D, -6, -18, 12, 1);
      Q(INK, -5, -10, 10, 8); Q(C, -4, -9, 8, 6); Q('#fff', -4, -9, 1, 6); Q('#fff', 3, -9, 1, 6); Q('#f4efe4', 0, -9, 1, 6); Q(INK, -1, -10, 3, 1);
      Q('#f4efe4', -2, -10, 1, 3); Q('#f4efe4', 2, -10, 1, 3); Q(INK, -1, -7, 3, 2); Q('#c8ccd2', -1, -7, 2, 1); Q('#fff', -1, -7, 1, 1) }
    else if (z.dir !== 'n') { H(INK, 3, -19, 6, 2); H(D, 3, -19, 5, 1); Q(INK, -3, -10, 8, 8); Q(C, -2, -9, 6, 6); Q('#fff', -2, -9, 6, 1); Q('#fff', 1, -8, 1, 5); Q('#c8ccd2', 4, -7, 2, 1) }
    else { Q(INK, -5, -10, 10, 8); Q(C, -4, -9, 8, 6); Q('#fff', -4, -7, 8, 1); Q('#f4efe4', -2, -9, 4, 1) } },
  // Scrap King: a crown welded from scrap, hubcap shoulders, a royal cape and a pipe scepter
  king: (g, z, X, Y) => { const Q = bossKit(g, X, Y), G = '#f2c94c', GD = '#b88a1a', M = '#a8b0bc';
    const H = bossHat(g, X, Y, z); H(INK, -6, -23, 12, 4); H(G, -5, -22, 10, 2); H(GD, -5, -21, 10, 1);
    for (const [a, h, c] of [[-5, 4, M], [-2, 6, G], [1, 5, '#c87a3a'], [4, 4, M]]) { H(INK, a - 1, -22 - h, 3, h + 1); H(c, a, -21 - h, 1, h) }
    H('#e8413a', -2, -22, 2, 1); H('#3ac8e8', 2, -22, 1, 1); H('#7cf07c', -4, -22, 1, 1);
    if (z.dir !== 'n') { Q(INK, -8, -11, 5, 4); Q(M, -7, -10, 3, 2); Q('#eef2f6', -7, -10, 1, 1); Q(INK, 4, -11, 5, 4); Q(M, 5, -10, 3, 2); Q('#eef2f6', 5, -10, 1, 1) }
    if (z.dir === 's') { Q(GD, -1, -9, 2, 6); Q(G, -1, -9, 2, 1) }
    if (z.dir !== 'n') { Q(INK, 7, -16, 3, 15); Q('#6a6e78', 8, -15, 1, 13); Q(INK, 6, -19, 5, 4); Q(G, 7, -18, 3, 2); Q('#e8413a', 8, -18, 1, 1) } },
  // Patient Zero: hospital gown, glowing purple veins and spines, toxic sparks
  zero: (g, z, X, Y) => { const Q = bossKit(g, X, Y), P = '#be50ff', gl = .5 + .5 * Math.sin(GT * 5);
    const H = bossHat(g, X, Y, z); for (const [a, h] of [[-5, 4], [-2, 6], [1, 7], [4, 4]]) { H(INK, a, -20 - h, 2, h + 1); H(P, a, -19 - h, 1, h) }
    if (z.dir === 's') { Q(INK, -5, -10, 10, 9); Q('#dceef8', -4, -9, 8, 7); Q('#9ad0e8', -4, -9, 8, 1); Q('#9ad0e8', -2, -6, 1, 1); Q('#9ad0e8', 2, -4, 1, 1); Q('#9ad0e8', -3, -3, 1, 1); Q('#9ad0e8', 1, -7, 1, 1);
      g.globalAlpha = .6 + .4 * gl; Q(P, -4, -16, 1, 3); Q(P, -5, -14, 1, 1); Q(P, 3, -12, 1, 3); Q(P, 4, -11, 1, 1); g.globalAlpha = 1 }
    else if (z.dir !== 'n') { Q(INK, -3, -10, 8, 9); Q('#dceef8', -2, -9, 6, 7); Q('#9ad0e8', -2, -9, 6, 1); g.globalAlpha = .6 + .4 * gl; Q(P, 3, -12, 1, 3); g.globalAlpha = 1 }
    else { Q(INK, -5, -10, 10, 9); Q('#dceef8', -4, -9, 8, 7); Q(INK, -1, -9, 1, 7); Q('#9ad0e8', -3, -6, 1, 1) }
    if (Math.random() < .25 && !z.dead) parts.push({ x: z.x + rnd(-.6, .6), y: z.y - rnd(0, .4), z: rnd(.6, 1.6), vx: rnd(-.3, .3), vy: 0, vz: rnd(.6, 1.4), col: pick(['#be50ff', '#e0a0ff', '#7cf07c']), life: rnd(.4, .8) }) },
};

// ---------- winning and losing ----------
function finish(won) {
  const C = R.cs; if (C.paid) return; C.paid = true; C.won = won; C.done = true;
  const D = CMP.def, L = D.L, scav = 1 + .15 * (CP.perks.scav || 0), first = won && !CP.cleared[L];
  const kills = Math.round(C.coins), bonus = won ? Math.round((40 + 12 * L) * (first ? 1.5 : 1)) : 0, total = Math.round((kills + bonus) * scav);
  CP.coins += total; if (won) { CP.cleared[L] = 1; CP.max = Math.max(CP.max, Math.min(50, L + 1)) } saveCP();
  CMP.last = { won, L, kills, bonus, first, total, scav, killed: C.kills, rescued: C.rescued, got: C.got };
}
function winLevel() {
  finish(true); for (const z of zombies) if (!z.dead) { z.dead = 1; z.fade = 1; poof(z.x, z.y) }
  banner('Level cleared!', true); sfx.win(); renderGadgets();
  const C = R.cs; setTimeout(() => { if (!R || GM !== 'rounds' || R.cs !== C) return; sleeping = true; openCampaign('result') }, 2200);
}
function failLevel(msg) { if (R.cs.done) return; sleeping = true; sfx.ko(); finish(false); CMP.last.msg = msg; banner(msg, true); const C = R.cs; setTimeout(() => { if (R && R.cs === C) openCampaign('result') }, 1600) }
function gameOver() {
  sleeping = true; sfx.ko(); player.act = null; finish(false);
  const C = R.cs; setTimeout(() => { if (R && R.cs === C) openCampaign('result') }, 1000);
}
function onEnd() { if (R && R.cs && !R.cs.paid) finish(false); $('#gadgets').classList.remove('on'); $('#bossBar').classList.remove('on') }

// ---------- drawing ----------
function drawGround(g, x0, y0, x1, y1, t) {
  g.fillStyle = '#3a5a2a'; g.fillRect(x0 * 16, y0 * 16, (x1 - x0 + 1) * 16, (y1 - y0 + 1) * 16);
  const sx = Math.max(0, x0 * 16), sy = Math.max(0, y0 * 16), sw = Math.min(W * 16, (x1 + 1) * 16) - sx, sh = Math.min(H * 16, (y1 + 1) * 16) - sy;
  if (sw > 0 && sh > 0) g.drawImage(BAKE, sx, sy, sw, sh, sx, sy, sw, sh);
  if (R.canopy) { const [a, b, c, d] = R.canopy; g.fillStyle = 'rgba(20,14,30,.22)'; g.fillRect(a * 16 + 6, b * 16 + 6, (c - a + 1) * 16, (d - b + 1) * 16) }
  drawRunners(g, t);
  for (const s of R.slams) { const k = Math.min(1, s.t / .9); g.strokeStyle = `rgba(255,60,40,${.5 + .4 * Math.sin(t * 20)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x * 16, s.y * 16, s.r * 16 * k, s.r * 10 * k, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,60,40,.15)'; g.fill() }
  for (const s of R.strikes) if (s.t < 1.4) { g.strokeStyle = `rgba(255,40,40,${.6 + .4 * Math.sin(t * 16)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x * 16, s.y * 16, 36, 22, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(s.x * 16 - 8, s.y * 16); g.lineTo(s.x * 16 + 8, s.y * 16); g.moveTo(s.x * 16, s.y * 16 - 6); g.lineTo(s.x * 16, s.y * 16 + 6); g.stroke() }
}
function drawRunners(g, t) {
  for (const r of R.runners) drawChar(g, r.fr, 'walk', Math.floor(r.t * 12), r.x * 16, r.y * 16 - 3, r.dx < 0, true);
  for (const p of R.puddles) { const a = Math.min(1, (3.2 - p.t) * 1.5) * .75, X = p.x * 16, Y = p.y * 16; g.fillStyle = `rgba(150,230,60,${a * .45})`; g.beginPath(); g.ellipse(X, Y, 14, 8, 0, 0, 7); g.fill(); g.fillStyle = `rgba(190,255,90,${a})`; g.beginPath(); g.ellipse(X, Y, 10, 5, 0, 0, 7); g.fill();
    for (let k = 0; k < 3; k++) { const b = (t * 2 + k * .33 + p.x) % 1; g.fillStyle = `rgba(230,255,160,${a * (1 - b)})`; g.fillRect(Math.round(X - 6 + k * 5), Math.round(Y - 2 - b * 6), 2, 2) } }
  if (R.van) { g.strokeStyle = `rgba(124,240,124,${.5 + .3 * Math.sin(t * 4)})`; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.ellipse(R.van.x * 16, R.van.y * 16 + 4, 40, 22, 0, 0, 7); g.stroke(); g.setLineDash([]) }
  for (const f of R.fol) { if (f.hurt > 0) f.hurt -= 1 / 60; drawChar(g, f.fr, f.moving ? 'walk' : 'idle_s', Math.floor(f.moving ? f.at * 12 : t * 6), f.x * 16, f.y * 16, f.moving && f.dx < 0, true);
    const w = 14, x0 = Math.round(f.x * 16 - w / 2), y0 = Math.round(f.y * 16 - 30); g.fillStyle = INK; g.fillRect(x0 - 1, y0 - 1, w + 2, 4); g.fillStyle = '#2a4a1a'; g.fillRect(x0, y0, w, 2); g.fillStyle = f.hp > 40 ? '#7cf07c' : '#ef5a3c'; g.fillRect(x0, y0, Math.max(0, Math.round(w * f.hp / f.max)), 2);
    if (f.hurt > 0) { g.fillStyle = 'rgba(255,60,40,.5)'; g.beginPath(); g.ellipse(f.x * 16, f.y * 16 - 8, 7, 10, 0, 0, 7); g.fill() } }
}
function drawWorld(g, t) {
  // the gas station canopy, a roof over the pumps
  if (R.canopy) { const [a, b, c, d] = R.canopy, X = a * 16, Y = b * 16 - 26, w = (c - a + 1) * 16, h = (d - b + 1) * 16; g.globalAlpha = .62; g.fillStyle = INK; g.fillRect(X - 1, Y - 1, w + 2, h + 2); g.fillStyle = '#e8e2d4'; g.fillRect(X, Y, w, h); g.fillStyle = '#c8321e'; g.fillRect(X, Y + h - 6, w, 6); g.fillStyle = '#fff'; g.fillRect(X, Y + h - 4, w, 1); g.globalAlpha = 1; MART.sign(g, 'GAS', X + w / 2, Y + h - 16, '#c8321e', '#fff8e8') }
  for (const sp of R.spits) { const k = Math.min(1, sp.t / sp.dur), x = sp.x0 + (sp.x1 - sp.x0) * k, y = sp.y0 + (sp.y1 - sp.y0) * k - Math.sin(k * Math.PI) * 1.2; g.fillStyle = INK; g.fillRect(Math.round(x * 16) - 3, Math.round(y * 16) - 3, 6, 6); g.fillStyle = '#b4f04a'; g.fillRect(Math.round(x * 16) - 2, Math.round(y * 16) - 2, 4, 4); g.fillStyle = '#e8ffb0'; g.fillRect(Math.round(x * 16) - 2, Math.round(y * 16) - 2, 1, 1) }
  if (R.carry) { const X = Math.round(player.x * 16), Y = Math.round(player.y * 16 - 30 + Math.sin(t * 6)); MART.box(g, X - 5, Y, 10, 10, 3, '#e8413a'); g.fillStyle = INK; g.fillRect(X - 3, Y - 16, 6, 3); g.fillStyle = '#f2c94c'; g.fillRect(X - 2, Y - 8, 4, 4) }
  for (const n of R.nades) { const k = Math.min(1, n.t / .6), x = n.x0 + (n.x1 - n.x0) * k, y = n.y0 + (n.y1 - n.y0) * k - Math.sin(k * Math.PI) * 1.6; g.fillStyle = INK; g.fillRect(Math.round(x * 16) - 3, Math.round(y * 16) - 3, 6, 6); g.fillStyle = '#4a6a3a'; g.fillRect(Math.round(x * 16) - 2, Math.round(y * 16) - 2, 4, 4) }
  for (const s of R.strikes) if (s.t > .9 && s.t < 1.5) { const k = (s.t - .9) / .6, X = (s.x - 12 + k * 24) * 16, Y = (s.y - 8) * 16; g.fillStyle = 'rgba(20,20,30,.8)'; g.fillRect(X - 14, Y - 2, 28, 4); g.fillRect(X - 3, Y - 10, 6, 20); g.fillRect(X - 12, Y - 5, 4, 10) }
}
function lights(lamp, x0, y0, x1, y1) {
  for (const [x, y] of R.lamps) if (x > x0 - 6 && x < x1 + 6 && y > y0 - 6 && y < y1 + 6) lamp(x, y, 58, .75);
  for (const tu of R.turrets) lamp(tu.x + .5, tu.y + .2, 26, .5);
  if (R.radio) lamp(R.radio.x, R.radio.y - 1, 50, .7); if (R.van) lamp(R.van.x, R.van.y - .5, 46, .7); for (const f of R.fol) lamp(f.x, f.y - .5, 26, .5);
  World.objs.forEach((o, i) => { if (o && (o.t === 'cage' || o.t === 'can')) lamp(i % W + .5, ((i / W) | 0) + .1, 38, .7) });
  World.objs.forEach((o, i) => { if (o && (o.t === 'surv' || o.t === 'sup')) lamp(i % W + .5, ((i / W) | 0) + .1, o.t === 'surv' ? 40 : 30, .7) });
}
function drawObj(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) }, M = MART;
  if (o.t === 'surv') { const bob = Math.round(Math.sin(t * 6 + x) * 1.5); drawChar(g, o.fr, 'idle_s', Math.floor(t * 6 + x), cx, by - 3, false, true);
    if (o.p > 0) { g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(cx, by - 34, 6, 0, 7); g.stroke(); g.strokeStyle = '#7cf07c'; g.lineWidth = 2; g.beginPath(); g.arc(cx, by - 34, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, o.p / 2)); g.stroke() }
    else { M.sign(g, 'HELP!', cx, by - 40 + bob, '#e8413a', '#fff8e8', 'rgba(255,200,150,.3)'); P(INK, -1, -30 + bob, 3, 3); P('#e8413a', 0, -30 + bob, 1, 2) } return true }
  if (o.t === 'cage') { const sh = o.shake ? Math.round(Math.sin(t * 60) * o.shake * 6) : 0; if (o.shake) o.shake = Math.max(0, o.shake - 1 / 60); M.soft(g, cx, by - 1, 9, 3);
    drawChar(g, o.fr, 'idle_s', Math.floor(t * 6 + x), cx, by - 3, false, true);
    g.fillStyle = INK; g.fillRect(cx - 9 + sh, by - 30, 18, 3); g.fillRect(cx - 9 + sh, by - 3, 18, 3); for (let k = 0; k < 5; k++) { g.fillStyle = INK; g.fillRect(cx - 9 + k * 4 + sh, by - 30, 2, 29); g.fillStyle = o.hp < o.max / 2 && k === 2 ? '#8a6a4a' : '#a8aeb6'; g.fillRect(cx - 8 + k * 4 + sh, by - 29, 1, 27) }
    g.fillStyle = '#c8ccd2'; g.fillRect(cx - 8 + sh, by - 29, 16, 1); M.sign(g, 'HELP!', cx, by - 44 + Math.round(Math.sin(t * 6 + x) * 1.5), '#e8413a', '#fff8e8', 'rgba(255,200,150,.3)');
    for (let k = 0; k < o.max; k++) { g.fillStyle = INK; g.fillRect(cx - o.max * 2 + k * 4, by - 34, 3, 3); g.fillStyle = k < o.hp ? '#f2c94c' : '#3a3a44'; g.fillRect(cx - o.max * 2 + k * 4 + 1, by - 33, 1, 1) } return true }
  if (o.t === 'can') { const bob = Math.round(Math.sin(t * 3 + x) * 1.5); g.fillStyle = `rgba(255,200,120,${.3 + .15 * Math.sin(t * 4)})`; g.beginPath(); g.ellipse(cx, by - 3, 9, 3, 0, 0, 7); g.fill(); M.box(g, cx - 5, by - 3 + bob, 10, 11, 3, '#e8413a'); P(INK, -3, -20 + bob, 6, 3); P('#c8ccd2', -2, -19 + bob, 4, 1); P('#f2c94c', -2, -12 + bob, 4, 4); P(INK, 3, -18 + bob, 3, 2); return true }
  if (o.t === 'van') { const X = x * 16, Y = by; M.soft(g, X + 24, Y - 2, 24, 4); M.box(g, X + 1, Y - 3, 33, 20, 10, '#f4efe4', '#e0e0e0'); M.box(g, X + 35, Y - 3, 12, 14, 7, '#f4efe4'); g.fillStyle = '#9ad0e8'; g.fillRect(X + 37, Y - 16, 8, 6); g.fillStyle = '#2a9a4a'; g.fillRect(X + 1, Y - 14, 33, 4);
    M.ptxt(g, 'EVAC', X + 17, Y - 26, '#2a9a4a'); g.fillStyle = Math.sin(t * 8) > 0 ? '#7cf07c' : '#2a6a2a'; g.fillRect(X + 15, Y - 36, 6, 3); for (const a of [5, 27, 39]) { g.fillStyle = INK; g.fillRect(X + a, Y - 5, 6, 5) }
    if (R.cs && R.cs.fill > 0) { const k = 1 - R.cs.fill / 12; g.fillStyle = INK; g.fillRect(X + 6, Y - 48, 36, 6); g.fillStyle = '#f2c94c'; g.fillRect(X + 7, Y - 47, Math.round(34 * k), 4) } return true }
  if (o.t === 'radio') { const X = x * 16 + 16, Y = by, r = R.radio; M.soft(g, X, Y - 2, 16, 5); M.box(g, X - 14, Y - 2, 28, 12, 8, '#5a6070'); g.fillStyle = '#7cf07c'; g.fillRect(X - 10, Y - 11, 4, 3); g.fillStyle = '#f2c94c'; g.fillRect(X - 4, Y - 11, 4, 3);
    g.fillStyle = INK; g.fillRect(X - 2, Y - 62, 4, 42); g.fillStyle = '#c8ccd2'; g.fillRect(X - 1, Y - 61, 2, 40); for (let k = 0; k < 4; k++) { g.fillStyle = INK; g.fillRect(X - 6 + k, Y - 30 - k * 9, 12 - k * 2, 2) }
    g.fillStyle = Math.sin(t * 5) > 0 ? '#ff4a3a' : '#6a1a14'; g.fillRect(X - 2, Y - 66, 4, 4); g.strokeStyle = `rgba(124,240,124,${.5 + .4 * Math.sin(t * 3)})`; g.lineWidth = 1; for (let k = 1; k <= 3; k++) { const rr = ((t * 14 + k * 8) % 24) + 4; g.beginPath(); g.arc(X, Y - 64, rr, -2.4, -.7); g.stroke() }
    if (r) { const w = 30, x0 = X - 15, y0 = Y - 76; g.fillStyle = INK; g.fillRect(x0 - 1, y0 - 1, w + 2, 6); g.fillStyle = '#3a1a14'; g.fillRect(x0, y0, w, 4); g.fillStyle = r.hp / r.max > .35 ? '#7cf07c' : '#ef5a3c'; g.fillRect(x0, y0, Math.max(0, Math.round(w * r.hp / r.max)), 4) } return true }
  if (o.t === 'sup') { const bob = Math.round(Math.sin(t * 3 + x) * 1.5); g.fillStyle = `rgba(255,230,140,${.25 + .15 * Math.sin(t * 4)})`; g.beginPath(); g.ellipse(cx, by - 3, 9, 3, 0, 0, 7); g.fill(); M.box(g, cx - 7, by - 3 + bob, 14, 9, 4, '#7a9a4a'); P('#f4efe4', -1, -12 + bob, 2, 9); P('#f4efe4', -6, -8 + bob, 12, 2); P('#e8413a', -2, -9 + bob, 4, 3); return true }
  if (o.t === 'turret') { const tu = R.turrets.find(q => q.x === x && q.y === y), a = tu ? tu.a : 0; M.soft(g, cx, by - 1, 7, 2); M.box(g, cx - 6, by - 1, 12, 5, 4, '#5a6070'); P(INK, -4, -14, 8, 6); P('#8a909c', -3, -13, 6, 4);
    g.save(); g.translate(cx, by - 11); g.rotate(a); g.fillStyle = INK; g.fillRect(0, -2, 10, 4); g.fillStyle = '#c8ccd2'; g.fillRect(1, -1, 8, 2); g.restore(); if (tu && tu.t < 5 && Math.sin(t * 12) > 0) P('#ef5a3c', -1, -16, 2, 2); else P('#7cf07c', -1, -16, 2, 2); return true }
  if (o.t !== 'md') return false;
  const X = x * 16;
  switch (o.k) {
    case 'mailbox': M.soft(g, cx, by - 1, 4, 1.5); P(INK, -1, -12, 2, 12); P(INK, -4, -19, 9, 8); P('#3a6ad8', -3, -18, 7, 6); P('#5a8ae8', -3, -18, 7, 1); P('#e8413a', 4, -20, 1, 4); return true;
    case 'hydrant': M.soft(g, cx, by - 1, 4, 1.5); P(INK, -4, -12, 8, 12); P('#e8413a', -3, -11, 6, 10); P('#ff7a6a', -3, -11, 2, 10); P(INK, -5, -8, 10, 3); P('#c8321e', -4, -7, 8, 1); P(INK, -2, -14, 4, 2); return true;
    case 'pump': M.soft(g, cx, by - 1, 6, 2); M.box(g, cx - 6, by - 1, 12, 22, 3, '#e8413a'); P('#f4efe4', -5, -21, 10, 6); P(INK, -4, -20, 8, 3); P('#7cf07c', -3, -19, 3, 1); P(INK, -5, -12, 10, 1); P(INK, 6, -14, 2, 8); P('#3a3a44', 7, -8, 1, 6); return true;
    case 'cpost': P(INK, -2, -40, 4, 40); P('#c8ccd2', -1, -39, 2, 38); return true;
    case 'ice': M.soft(g, cx, by - 1, 7, 2); M.box(g, cx - 7, by - 1, 14, 14, 5, '#e8f4fa'); P('#3a8ad8', -6, -12, 12, 4); M.ptxt(g, 'ICE', cx, by - 11, '#fff'); return true;
    case 'atm': M.soft(g, cx, by - 1, 5, 2); M.box(g, cx - 5, by - 1, 10, 18, 3, '#5a6070'); P('#7cf07c', -3, -16, 6, 4); P(INK, -2, -9, 4, 1); return true;
    case 'dump': M.soft(g, cx, by - 1, 8, 2); M.box(g, cx - 8, by - 1, 16, 12, 6, '#2a7a4a', '#1e5a36'); P(INK, -8, -19, 16, 2); P('#3a8a5a', -7, -18, 14, 1); return true;
    case 'tires': M.soft(g, cx, by - 1, 7, 2); for (let k = 0; k < 3; k++) { g.fillStyle = INK; g.beginPath(); g.ellipse(cx, by - 4 - k * 5, 7, 3.5, 0, 0, 7); g.fill(); g.fillStyle = '#3a3a44'; g.beginPath(); g.ellipse(cx, by - 5 - k * 5, 6, 2.5, 0, 0, 7); g.fill(); g.fillStyle = '#1a1a20'; g.beginPath(); g.ellipse(cx, by - 5 - k * 5, 2.5, 1.2, 0, 0, 7); g.fill() } return true;
    case 'barrel2': M.soft(g, cx, by - 1, 6, 2); M.box(g, cx - 5, by - 1, 10, 13, 3, '#3a6ad8'); P('#2a4a98', -5, -9, 10, 1); P('#2a4a98', -5, -5, 10, 1); return true;
    case 'school': { M.soft(g, X + 96, by - 2, 96, 5); M.box(g, X + 1, by - 1, 190, 38, 10, '#b86a4a', '#8a8a84'); for (let k = 0; k < 11; k++) { if (k === 5) continue; g.fillStyle = INK; g.fillRect(X + 8 + k * 17, by - 32, 11, 12); g.fillStyle = '#9ad0e8'; g.fillRect(X + 9 + k * 17, by - 31, 9, 10); g.fillStyle = '#f4efe4'; g.fillRect(X + 13 + k * 17, by - 31, 1, 10) }
      g.fillStyle = INK; g.fillRect(X + 88, by - 24, 18, 23); g.fillStyle = '#5a3a22'; g.fillRect(X + 89, by - 23, 16, 22); g.fillStyle = '#8a5a2a'; g.fillRect(X + 96, by - 23, 1, 22); for (let k = 0; k < 24; k++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X + 1 + ((k * 31) % 188), by - 6 - ((k * 13) % 30), 4, 1) } M.sign(g, 'HOLLOW CREEK SCHOOL', X + 97, by - 54, '#2a5a9a', '#fff8e8'); g.fillStyle = INK; g.fillRect(X + 160, by - 70, 2, 24); g.fillStyle = '#e8413a'; g.fillRect(X + 162, by - 70, 10, 6); return true }
    case 'hoop': case 'hoopS': { const up = o.k === 'hoop'; P(INK, -1, up ? -34 : -30, 3, up ? 34 : 30); P(INK, -9, up ? -46 : -42, 18, 13); P('#f4efe4', -8, up ? -45 : -41, 16, 11); P('#e8413a', -3, up ? -42 : -38, 6, 5); P('#e8913a', -4, up ? -34 : -30, 8, 1); return true }
    case 'swing': { M.soft(g, X + 24, by - 1, 22, 3); g.fillStyle = INK; g.fillRect(X + 1, by - 34, 46, 3); g.fillRect(X + 1, by - 34, 3, 34); g.fillRect(X + 44, by - 34, 3, 34); g.fillStyle = '#e8413a'; g.fillRect(X + 2, by - 33, 44, 1); for (const a of [12, 24, 36]) { const s = Math.round(Math.sin(t * 2 + a) * 2); g.fillStyle = '#8a909c'; g.fillRect(X + a - 3 + s, by - 31, 1, 22); g.fillRect(X + a + 3 + s, by - 31, 1, 22); g.fillStyle = INK; g.fillRect(X + a - 4 + s, by - 10, 9, 3); g.fillStyle = '#f2c94c'; g.fillRect(X + a - 3 + s, by - 9, 7, 1) } return true }
    case 'slide': M.soft(g, cx, by - 1, 8, 2); P(INK, -7, -30, 3, 30); P(INK, 4, -30, 3, 30); P('#3a8ad8', -6, -29, 1, 28); P('#3a8ad8', 5, -29, 1, 28); P(INK, -7, -32, 14, 4); P('#f2c94c', -6, -31, 12, 2); g.fillStyle = INK; g.beginPath(); g.moveTo(cx - 6, by - 28); g.lineTo(cx + 6, by - 28); g.lineTo(cx + 8, by - 2); g.lineTo(cx - 4, by - 2); g.fill(); g.fillStyle = '#e8413a'; g.beginPath(); g.moveTo(cx - 5, by - 27); g.lineTo(cx + 5, by - 27); g.lineTo(cx + 7, by - 3); g.lineTo(cx - 3, by - 3); g.fill(); return true;
    case 'mgr': M.soft(g, cx, by - 2, 9, 3); g.fillStyle = INK; g.beginPath(); g.ellipse(cx, by - 6, 9, 4, 0, 0, 7); g.fill(); g.fillStyle = '#7cbf5a'; g.beginPath(); g.ellipse(cx, by - 7, 8, 3, 0, 0, 7); g.fill(); P(INK, -1, -16, 2, 10); P('#f2c94c', -6, -14, 12, 1); return true;
    case 'bleach': { M.soft(g, X + 32, by - 1, 32, 3); for (let k = 0; k < 3; k++) { M.box(g, X + 1, by - 1 - k * 6, 62, 3, 4, '#c8ccd2', '#e8ecf0') } return true }
    case 'jcar': { const c = ['#8a4a2a', '#5a6a8a', '#7a7a5a', '#8a3a3a', '#4a6a4a'][o.v]; M.soft(g, X + 16, by - 1, 16, 3); g.fillStyle = INK; g.fillRect(X + 1, by - 13, 30, 12); g.fillRect(X + 6, by - 19, 18, 7); g.fillStyle = c; g.fillRect(X + 2, by - 12, 28, 9); g.fillRect(X + 7, by - 18, 16, 6); g.fillStyle = M.shade(c, .2); g.fillRect(X + 2, by - 12, 28, 2);
      g.fillStyle = '#2a2a30'; g.fillRect(X + 8, by - 17, 6, 4); g.fillRect(X + 16, by - 17, 6, 4); for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(120,60,20,.6)'; g.fillRect(X + 3 + ((k * 11 + o.v * 5) % 26), by - 11 + (k % 3) * 3, 3, 2) } g.fillStyle = INK; g.fillRect(X + 4, by - 4, 6, 4); g.fillRect(X + 22, by - 4, 6, 4);
      if (o.v % 2) { g.fillStyle = INK; g.fillRect(X + 4, by - 25, 25, 7); g.fillStyle = M.shade(c, -.2); g.fillRect(X + 5, by - 24, 23, 5) } return true }
    case 'crane': { M.soft(g, X + 24, by - 2, 24, 5); M.box(g, X + 2, by - 1, 44, 14, 12, '#f2c94c'); g.fillStyle = INK; g.fillRect(X + 6, by - 40, 14, 14); g.fillStyle = '#9ad0e8'; g.fillRect(X + 7, by - 39, 12, 8); g.save(); g.translate(X + 22, by - 30); g.rotate(-.55); g.fillStyle = INK; g.fillRect(0, -3, 50, 6); g.fillStyle = '#f2c94c'; g.fillRect(1, -2, 48, 4); for (let k = 4; k < 48; k += 6) { g.fillStyle = INK; g.fillRect(k, -2, 1, 4) } g.restore(); g.fillStyle = INK; g.fillRect(X + 63, by - 57, 1, 30); g.fillStyle = '#5a5e68'; g.fillRect(X + 58, by - 28, 11, 4); return true }
    case 'hosp': { M.soft(g, X + 144, by - 2, 144, 6); M.box(g, X + 1, by - 1, 286, 52, 12, '#e8ecf0', '#b8bcc4'); for (let r = 0; r < 2; r++) for (let k = 0; k < 16; k++) { if (k >= 7 && k <= 8 && r === 1) continue; g.fillStyle = INK; g.fillRect(X + 10 + k * 17, by - 46 + r * 20, 11, 12); g.fillStyle = '#7ab8d8'; g.fillRect(X + 11 + k * 17, by - 45 + r * 20, 9, 10); g.fillStyle = '#b8e0f4'; g.fillRect(X + 11 + k * 17, by - 45 + r * 20, 3, 2) }
      g.fillStyle = INK; g.fillRect(X + 126, by - 24, 36, 23); g.fillStyle = '#9ad0e8'; g.fillRect(X + 127, by - 23, 34, 22); g.fillStyle = INK; g.fillRect(X + 143, by - 23, 2, 22); g.fillStyle = '#e8413a'; g.fillRect(X + 117, by - 66, 54, 14); g.fillStyle = INK; g.strokeStyle = INK; M.ptxt(g, 'HOSPITAL', X + 144, by - 61, '#fff'); g.fillStyle = '#e8413a'; g.fillRect(X + 22, by - 72, 18, 6); g.fillRect(X + 28, by - 78, 6, 18); return true }
    case 'ambu': { M.soft(g, X + 24, by - 2, 24, 4); M.box(g, X + 1, by - 3, 34, 20, 8, '#f4efe4', '#e0e0e0'); M.box(g, X + 36, by - 3, 11, 14, 6, '#f4efe4'); g.fillStyle = '#9ad0e8'; g.fillRect(X + 38, by - 15, 7, 6); g.fillStyle = '#e8413a'; g.fillRect(X + 1, by - 13, 34, 3); g.fillRect(X + 14, by - 24, 8, 3); g.fillRect(X + 16, by - 26, 3, 7); g.fillStyle = Math.sin(t * 10) > 0 ? '#ff4a3a' : '#3a7aff'; g.fillRect(X + 16, by - 33, 5, 3); for (const a of [5, 28, 39]) { g.fillStyle = INK; g.fillRect(X + a, by - 5, 6, 5) } return true }
  }
  M.drawDeco(g, o, x, y, t); return true;
}
function label(o) {
  if (o.t === 'cage') return ['Trapped survivor', 'Smash it!', 52];
  if (o.t === 'van' && CMP.def.type === 'fuel') return ['Van', R.cs.fill > 0 ? `${Math.ceil(R.cs.fill)}s` : `${R.cs.got}/${CMP.def.n}`, 46];
  if (o.t === 'van') return ['Evac van', `${R.cs.rescued}/${CMP.def.n}`, 46];
  return null }
function targetAt() { return null }
function act() { }

// ---------- HUD ----------
function sig() { const C = R.cs; if (!C) return ''; const b = C.boss; return [Math.round(C.coins), C.kills, Math.ceil(C.t), C.rescued, C.got, b && !b.dead ? Math.ceil(b.hp / b.max * 40) : -1, C.done, R.fol.length, R.carry, Math.ceil(C.fill || 0), R.radio ? Math.ceil(R.radio.hp / R.radio.max * 100) : 0].join(',') }
function hud() {
  const D = CMP.def, C = R.cs; if (!C) return;
  $('#rRound').innerHTML = `<span class="rangeT">Lv ${D.L}</span>`;
  const txt = D.type === 'kill' ? `Zombies: ${Math.min(C.kills, D.n)} / ${D.n}` : D.type === 'survive' ? `Survive: ${fmtT(Math.max(0, C.t))}` : D.type === 'escort' ? `Survivors safe: ${C.rescued} / ${D.n}${R.fol.length ? ` · ${R.fol.length} following you` : ''}` : D.type === 'fuel' ? (C.fill > 0 ? `Van filling up: ${Math.ceil(C.fill)}s` : `Gas cans: ${C.got} / ${D.n}${R.carry ? ' · carrying one!' : ''}`) : D.type === 'defend' ? `Defend: ${fmtT(Math.max(0, C.t))} · Radio ${Math.max(0, Math.ceil(R.radio.hp / R.radio.max * 100))}%` : C.boss && !C.boss.dead ? `Defeat ${D.boss.n}` : `${D.boss.n} is coming…`;
  const nx = $('#rNext'); nx.classList.add('on'); nx.textContent = C.done ? (C.won ? 'Level cleared!' : 'Level failed') : txt;
  $('#rPts').innerHTML = `<b class="cn"><i class="coinI"></i>${Math.round(C.coins)}</b>`;
  const B = C.boss, bb = $('#bossBar'); if (B && !B.dead) { bb.classList.add('on'); bb.querySelector('span').textContent = D.boss.n; bb.querySelector('i').style.width = Math.max(0, B.hp / B.max * 100) + '%' } else bb.classList.remove('on');
}
const pauseLabel = () => `Paused · Level ${CMP.def.L} · ${CMP.def.goal}`;
const onQuit = () => openCampaign('levels');

// ---------- the campaign screens ----------
function icons() {
  if (AT.ci_grenade) return;
  const mk = (k, f) => { const c = mkc(16, 16), g = c.getContext('2d'), P = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h) }; f(P, g); AT['ci_' + k] = [c] };
  mk('grenade', P => { P(INK, 4, 5, 9, 10); P('#4a6a3a', 5, 6, 7, 8); P('#6a8a4a', 5, 6, 2, 8); P(INK, 6, 2, 5, 4); P('#8a909c', 7, 3, 3, 2); P(INK, 11, 1, 3, 2); P('#c8ccd2', 11, 2, 2, 1); P('#2a4a1a', 5, 9, 7, 1) });
  mk('turret', P => { P(INK, 3, 10, 11, 5); P('#5a6070', 4, 11, 9, 3); P(INK, 5, 5, 7, 6); P('#8a909c', 6, 6, 5, 4); P(INK, 10, 6, 6, 3); P('#c8ccd2', 11, 7, 4, 1); P('#7cf07c', 7, 6, 1, 1) });
  mk('barricade', P => { for (const x of [2, 7, 12]) { P(INK, x, 3, 3, 12); P('#b88a58', x + 1, 4, 1, 10) } P(INK, 1, 6, 15, 3); P('#d8a870', 2, 7, 13, 1); P(INK, 1, 11, 15, 3); P('#d8a870', 2, 12, 13, 1) });
  mk('airstrike', P => { P(INK, 2, 6, 13, 4); P('#8a909c', 3, 7, 11, 2); P(INK, 7, 2, 3, 12); P('#8a909c', 8, 3, 1, 10); P(INK, 12, 4, 3, 8); P('#8a909c', 13, 5, 1, 6); P('#ef5a3c', 1, 13, 3, 3); P('#ffe86a', 2, 14, 1, 1) });
  mk('reload', P => { P(INK, 3, 4, 10, 8); P('#d8a83a', 4, 5, 8, 6); P('#ffe08a', 4, 5, 8, 1); P(INK, 6, 2, 4, 3); P('#c8ccd2', 7, 12, 2, 3) });
  mk('rof', P => { P(INK, 2, 5, 12, 5); P('#5a5e68', 3, 6, 10, 3); P(INK, 4, 9, 4, 5); P('#5a5e68', 5, 10, 2, 3); P('#ffe86a', 13, 4, 2, 1); P('#ffe86a', 14, 6, 2, 1); P('#ffe86a', 13, 9, 2, 1) });
  mk('scav', P => { P(INK, 4, 3, 9, 10); P('#f2c94c', 5, 4, 7, 8); P('#fff6c0', 5, 4, 2, 3); P('#b07a1a', 8, 6, 1, 4); P(INK, 2, 10, 6, 5); P('#f2c94c', 3, 11, 4, 3) });
  mk('luck', P => { for (const [x, y] of [[4, 3], [8, 3], [4, 7], [8, 7]]) { P(INK, x, y, 5, 5); P('#5aaa48', x + 1, y + 1, 3, 3) } P(INK, 7, 11, 2, 4); P('#3a7a2a', 7, 11, 1, 3) });
  mk('medic', P => { P(INK, 2, 2, 12, 12); P('#f4efe4', 3, 3, 10, 10); P('#e8413a', 7, 4, 2, 8); P('#e8413a', 4, 7, 8, 2) });
  mk('second', P => { P(INK, 3, 3, 10, 11); P('#e8413a', 4, 4, 3, 4); P('#e8413a', 9, 4, 3, 4); P('#e8413a', 4, 7, 8, 3); P('#e8413a', 5, 10, 6, 2); P('#e8413a', 7, 12, 2, 1); P('#ff9a8a', 5, 5, 1, 1); P('#ffe86a', 12, 1, 3, 1); P('#ffe86a', 13, 0, 1, 3) });
  mk('hp', P => { P(INK, 2, 3, 12, 11); P('#e8413a', 3, 4, 4, 4); P('#e8413a', 9, 4, 4, 4); P('#e8413a', 3, 7, 10, 3); P('#e8413a', 4, 10, 8, 2); P('#e8413a', 6, 12, 4, 1); P('#ff9a8a', 4, 5, 2, 1) });
  mk('armor', P => { P(INK, 3, 2, 10, 13); P('#8a909c', 4, 3, 8, 9); P('#8a909c', 5, 12, 6, 1); P('#c8ccd2', 4, 3, 3, 6); P('#5a6070', 7, 3, 1, 10) });
  mk('speed', P => { P(INK, 3, 6, 10, 7); P('#3a8ad8', 4, 7, 8, 4); P('#f4efe4', 4, 11, 9, 1); P(INK, 3, 12, 11, 2); P('#c8ccd2', 1, 7, 2, 1); P('#c8ccd2', 0, 9, 2, 1) });
  mk('melee', P => { P(INK, 9, 1, 5, 5); P('#b88a58', 10, 2, 3, 3); P(INK, 3, 4, 8, 9); P('#b88a58', 4, 5, 6, 7); P(INK, 2, 11, 4, 4); P('#8a5a34', 3, 12, 2, 2); P('#e8c898', 10, 2, 1, 2) });
}
function openCampaign(view) {
  loadCP(); icons(); CMP.view = view || 'levels'; $('#title').classList.remove('on'); $('#cmp').classList.add('on');
  if (CMP.view === 'levels' && (!CMP.sel || CMP.sel > CP.max)) CMP.sel = CP.max;
  renderCampaign();
}
function closeCampaign() { $('#cmp').classList.remove('on') }
function playLevel(L) {
  CMP.level = L; closeCampaign();
  let lk = null; try { lk = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null') } catch (e) { }
  if (GM === 'rounds') sleeping = false;
  startRounds(lk, false, 'lvl');
}
function renderCampaign() {
  const body = $('#cmpBody'), v = CMP.view; $('#cmp').classList.toggle('lv', v === 'levels'); $('#cmpCoins').textContent = CP.coins.toLocaleString();
  $('#cmpTitle').textContent = v === 'shop' ? 'Shop' : v === 'result' ? `Level ${CMP.last ? CMP.last.L : ''}` : 'Campaign';
  $('#cmpBack').onclick = () => { sfx.tap(); if (v === 'shop') { CMP.view = CMP.from || 'levels'; renderCampaign() } else if (v === 'result') { CMP.view = 'levels'; renderCampaign() } else { closeCampaign(); if (GM === 'rounds') { sleeping = false; endRounds(true) } else showTitle() } };
  if (v === 'levels') {
    const D = levelDef(CMP.sel);
    body.innerHTML = `<div class="cmpSel"><div class="si"><b>Level ${D.L} · ${ARENAS[D.arena]}</b><span>${D.goal}${CP.cleared[D.L] ? ' · cleared ✓' : ''}</span></div></div>
      <div class="cmpGrid">${Array.from({ length: 50 }, (_, i) => { const L = i + 1, lock = L > CP.max; return `<button data-l="${L}" class="${lock ? 'lock' : ''} ${CP.cleared[L] ? 'done' : ''} ${L % 10 === 0 ? 'boss' : ''} ${L === CMP.sel ? 'sel' : ''}">${L}${L % 10 === 0 ? '<small>BOSS</small>' : ''}</button>` }).join('')}</div>
      <div class="cmpBtns"><button class="btn resetBtn" id="cmpReset">Restart</button><button class="btn alt" id="cmpShop">Shop</button><button class="btn" id="cmpPlay2">Play level ${D.L}</button></div>`;
    body.querySelectorAll('.cmpGrid button').forEach(b => b.onclick = () => { const L = +b.dataset.l; if (L > CP.max) { sfx.no(); toast(`Beat level ${CP.max} first.`); return } sfx.tap(); CMP.sel = L; renderCampaign() });
    $('#cmpPlay2').onclick = () => { sfx.tap(); playLevel(CMP.sel) };
    $('#cmpShop').onclick = () => { sfx.tap(); CMP.from = 'levels'; CMP.view = 'shop'; renderCampaign() };
    const rb = $('#cmpReset'); rb.onclick = () => {
      if (!rb.classList.contains('armed')) { sfx.tap(); rb.classList.add('armed'); rb.textContent = 'Tap again to erase all'; clearTimeout(CMP.rt); CMP.rt = setTimeout(() => { if (rb.isConnected) { rb.classList.remove('armed'); rb.textContent = 'Restart' } }, 3500); return }
      clearTimeout(CMP.rt); try { localStorage.removeItem(SAVE) } catch (e) { } CP = null; loadCP(); saveCP(); CMP.sel = 1; CMP.last = null; sfx.buy(); toast('Campaign restarted. Good luck!'); renderCampaign() };
  } else if (v === 'result') {
    const r = CMP.last; if (!r) { CMP.view = 'levels'; return renderCampaign() }
    const next = Math.min(50, r.L + 1);
    body.innerHTML = `<div class="result"><div class="rt ${r.won ? '' : 'fail'}">${r.won ? (r.L === 50 ? 'You beat the campaign!' : 'Level cleared!') : (r.msg || 'You got bitten!')}</div>
      <div class="kv"><span>Coins from zombies & finds</span><b>${r.kills}</b></div>${r.won ? `<div class="kv"><span>Level bonus${r.first ? ' (first clear ×1.5)' : ''}</span><b>${r.bonus}</b></div>` : ''}${r.scav > 1 ? `<div class="kv"><span>Scavenger</span><b>×${r.scav.toFixed(2)}</b></div>` : ''}
      <div class="kv" style="font-size:20px"><span>Total</span><b>+${r.total} coins</b></div>
      <div class="tip">${r.won ? 'Spend your coins in the shop to get ready for the next one.' : 'You keep the coins you earned. Buy upgrades in the shop, then try again!'}</div></div>
      <div class="cmpBtns"><button class="btn alt" id="cmpShop">Shop</button>${r.won && r.L < 50 ? `<button class="btn" id="cmpNext">Next: level ${next}</button>` : `<button class="btn" id="cmpRetry">${r.won ? 'Play again' : 'Try again'}</button>`}</div>`;
    $('#cmpShop').onclick = () => { sfx.tap(); CMP.from = 'result'; CMP.view = 'shop'; renderCampaign() };
    if ($('#cmpNext')) $('#cmpNext').onclick = () => { sfx.tap(); CMP.sel = next; playLevel(next) };
    if ($('#cmpRetry')) $('#cmpRetry').onclick = () => { sfx.tap(); playLevel(r.L) };
  } else renderShop(body);
}
function renderShop(body) {
  const tab = CMP.tab, T = (k, n) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`, pips = (lv, max) => `<div class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'f' : ''}"></i>`).join('')}</div>`;
  let html = `<div class="tabs">${T('guns', 'Guns')}${T('perks', 'Perks')}${T('gad', 'Gadgets')}${T('you', 'You')}</div>`;
  const row = (icon, name, desc, extra, btns, cls) => `<div class="srow ${cls || ''}"><img src="${iconURL(icon)}"><div class="sd"><b>${name}</b><span>${desc}</span>${extra || ''}</div><div class="sb">${btns}</div></div>`;
  const cost = c => `<i class="coinI"></i><span style="font-weight:900">${c.toLocaleString()}</span>`;
  if (tab === 'guns') {
    html += `<div class="loadout">Taking: ${[0, 1].map(i => { const id = CP.load[i]; return `<div class="slot">${id ? `<img src="${iconURL('ic_' + id)}" style="width:20px;height:20px;image-rendering:pixelated">${GUNS[id].n}` : '<span style="opacity:.5">empty</span>'}</div>` }).join('')}</div>`;
    for (const [id, price] of GSHOP) { const g = GUNS[id], lv = CP.guns[id] || 0, eq = CP.load.includes(id), m = gunMul(Math.max(1, lv));
      const desc = `${g.auto ? 'Automatic · ' : ''}${g.pel ? 'Spread · ' : ''}${g.pierce ? 'Goes through zombies · ' : ''}${g.boom || g.chain ? 'Splash · ' : ''}Damage ${Math.round(g.dmg * (g.pel || 1) * m.cm * 10) / 10} · Ammo ${Math.ceil(g.mag * m.cmm)}`;
      const btns = !lv ? `<button class="btn" data-buy="${id}" ${CP.coins < price ? 'disabled' : ''}>Buy ${cost(price)}</button>`
        : (lv < GMAX ? `<button class="btn" data-up="${id}" ${CP.coins < gunUp(id, lv) ? 'disabled' : ''}>Upgrade ${cost(gunUp(id, lv))}</button>` : `<button class="btn" disabled>Max</button>`) + `<button class="btn ${eq ? 'eq' : 'alt'}" data-eq="${id}">${eq ? 'Taking' : 'Take'}</button>`;
      html += row('ic_' + id, g.n, desc, lv ? pips(lv, GMAX) : '', btns, lv ? '' : 'lockd') }
  } else if (tab === 'perks' || tab === 'you') {
    const list = tab === 'perks' ? PERK_C : CHAR_C, store = tab === 'perks' ? CP.perks : CP.char;
    for (const p of list) { const lv = store[p.k] || 0, max = p.c.length, c = p.c[lv];
      html += row('ci_' + p.k, p.n, p.d, pips(lv, max), lv < max ? `<button class="btn" data-${tab}="${p.k}" ${CP.coins < c ? 'disabled' : ''}>${lv ? 'Upgrade' : 'Buy'} ${cost(c)}</button>` : `<button class="btn" disabled>Max</button>`) }
  } else {
    for (const G of GAD_C) { const n = CP.gad[G.k] || 0;
      html += row('ci_' + G.k, `${G.n} <span style="font-weight:700;color:#7a5a3a">· you have ${n}/${G.max}</span>`, G.d, '', n < G.max ? `<button class="btn" data-gad="${G.k}" ${CP.coins < G.c ? 'disabled' : ''}>Buy ${cost(G.c)}</button>` : `<button class="btn" disabled>Full</button>`) }
  }
  body.innerHTML = html + `<div class="cmpBtns"><button class="btn" id="cmpGo">${CMP.from === 'result' && CMP.last ? (CMP.last.won && CMP.last.L < 50 ? `Play level ${CMP.last.L + 1}` : `Play level ${CMP.last.L}`) : `Play level ${CMP.sel}`}</button></div>`;
  const pay = c => { if (CP.coins < c) { sfx.no(); return false } CP.coins -= c; sfx.buy(); return true };
  body.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { sfx.tap(); CMP.tab = b.dataset.t; renderCampaign() });
  body.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const id = b.dataset.buy, p = GSHOP.find(g => g[0] === id)[1]; if (!pay(p)) return; CP.guns[id] = 1; if (!CP.load[1]) CP.load[1] = id; else if (!CP.load[0]) CP.load[0] = id; saveCP(); renderCampaign() });
  body.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const id = b.dataset.up; if (!pay(gunUp(id, CP.guns[id]))) return; CP.guns[id]++; saveCP(); renderCampaign() });
  body.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { const id = b.dataset.eq, L = CP.load; sfx.tap(); if (L.includes(id)) { if (L.filter(Boolean).length > 1) L[L.indexOf(id)] = null; else { toast('You need at least one gun.'); return } } else { if (!L[0]) L[0] = id; else if (!L[1]) L[1] = id; else { L[1] = L[0]; L[0] = id } } if (!L[0] && L[1]) { L[0] = L[1]; L[1] = null } saveCP(); renderCampaign() });
  body.querySelectorAll('[data-perks]').forEach(b => b.onclick = () => { const k = b.dataset.perks, p = PERK_C.find(q => q.k === k); if (!pay(p.c[CP.perks[k] || 0])) return; CP.perks[k] = (CP.perks[k] || 0) + 1; saveCP(); renderCampaign() });
  body.querySelectorAll('[data-you]').forEach(b => b.onclick = () => { const k = b.dataset.you, p = CHAR_C.find(q => q.k === k); if (!pay(p.c[CP.char[k] || 0])) return; CP.char[k] = (CP.char[k] || 0) + 1; saveCP(); renderCampaign() });
  body.querySelectorAll('[data-gad]').forEach(b => b.onclick = () => { const k = b.dataset.gad, G = GAD_C.find(q => q.k === k); if (!pay(G.c)) return; CP.gad[k] = (CP.gad[k] || 0) + 1; saveCP(); renderCampaign() });
  $('#cmpGo').onclick = () => { sfx.tap(); const L = CMP.from === 'result' && CMP.last ? (CMP.last.won && CMP.last.L < 50 ? CMP.last.L + 1 : CMP.last.L) : CMP.sel; CMP.sel = L; playLevel(L) };
}
window.campaignFromTitle = () => {
  let lk = null; try { lk = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null') } catch (e) { }
  if (!lk && hasSave()) try { lk = JSON.parse(localStorage.getItem(SAVE_KEY)).st.look; localStorage.setItem(LOOK_KEY, JSON.stringify(lk)) } catch (e) { }
  if (lk) openCampaign('levels'); else { $('#title').classList.remove('on'); openCreator(l => { try { localStorage.setItem(LOOK_KEY, JSON.stringify(l)) } catch (e) { } openCampaign('levels') }) }
};
Object.assign(OBJ, { surv: { solid: 1 }, sup: { solid: 0 }, turret: { solid: 1 }, cage: { solid: 1 }, can: { solid: 0 }, van: { solid: 1 }, radio: { solid: 1 } });
MAPS.lvl = { W: AW, H: AH, get name() { return 'Campaign' }, bestKey: 'mlz_best_lvl', tip: '', ownRounds: true,
  gen, setup, zone: () => 'out', spawn, lost, melee, fieldTarget, update, died, gameOver, onEnd, onQuit, targetAt, act, drawGround, drawWorld, lights, drawObj, label, hud, sig, pauseLabel,
  dbg: () => ({ CP, levelDef, finish, useGadget, spawnBoss, saveCP, loadCP }) };
})();
