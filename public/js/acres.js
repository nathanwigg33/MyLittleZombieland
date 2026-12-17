// Atomic Acres: a tiny 1950s test town out on a desert bomb range.
// Three pastel houses curve around a cul-de-sac with a fallout shelter hatch in the middle,
// the Rocket Diner sits on the road out, and zombies claw up out of the sand.
(() => {
const AW = 80, AH = 62;
const A = { sand: 0, lawn: 1, wall: 2, road: 3, walk: 4, wood: 5, tile: 6, carpet: 7, garage: 8, diner: 9, yard: 10 };
const AZ = { yard: 'the Back Yard', street: 'the Cul-de-sac', west: 'the Yellow House', north: 'the Mint House', east: 'the Pink House', diner: 'the Rocket Diner' };
Object.assign(ZONES, AZ);
Object.assign(OBJ, { fuse: { solid: 1 }, awall: { solid: 1 }, fence: { solid: 1 }, ad: { solid: 1 }, hatch: { solid: 1 }, ice: { solid: 1 }, flam: { solid: 0 }, asign: { solid: 0 } });
const CX = 40, CY = 36;            // middle of the cul-de-sac
const HOUSE = {                    // walls (inclusive) and colours: siding, trim, roof
  west: { x0: 8, y0: 28, x1: 24, y1: 46, side: '#f2d872', trim: '#fff8e8', roof: '#8a5a3a' },
  north: { x0: 28, y0: 11, x1: 52, y1: 23, side: '#9ad8c0', trim: '#fff8e8', roof: '#5a4a6a' },
  east: { x0: 56, y0: 28, x1: 72, y1: 46, side: '#f4a8b8', trim: '#fff8e8', roof: '#6a3a3a' },
  garage: { x0: 56, y0: 19, x1: 68, y1: 28, side: '#e8d8c8', trim: '#c8b8a8', roof: '#6a3a3a' },
  diner: { x0: 12, y0: 49, x1: 28, y1: 58, side: '#e8eef2', trim: '#e8413a', roof: '#4a4e58' },
};
const ICE = { cost: 750, dur: 10, cd: 50 };
let BAKE = null;
const M = () => window.MART;
const TAU = Math.PI * 2;

// ---------- building the map ----------
function gen() {
  makeArt();
  const g = World.ground = new Uint8Array(W * H).fill(DIRT), o = World.objs = new Array(W * H).fill(null), fl = R.fl = new Uint8Array(W * H).fill(A.sand);
  World.soil = {}; if (!World.CAMP0) World.CAMP0 = World.CAMP; World.CAMP = { x0: -99, y0: -99, x1: -98, y1: -98 };
  const put = (x, y, ob) => { if (inb(x, y)) o[idx(x, y)] = ob };
  const setF = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inb(x, y)) fl[idx(x, y)] = f };
  // lawns, the cul-de-sac, the road out, sidewalks
  setF(25, 24, 55, 29, A.lawn); setF(25, 28, 32, 47, A.lawn); setF(48, 28, 55, 47, A.lawn);
  for (let y = 26; y <= 46; y++) for (let x = 30; x <= 50; x++) { const d = Math.hypot(x + .5 - CX, (y + .5 - CY) * 1.05); if (d < 6.6) fl[idx(x, y)] = A.road; else if (d < 7.5) fl[idx(x, y)] = A.walk }
  setF(37, 43, 43, H - 1, A.road); setF(34, 43, 36, H - 1, A.walk); setF(44, 43, 46, H - 1, A.walk); setF(29, 52, 33, 53, A.walk);
  // houses, the garage and the diner: walls, then floors inside
  for (const k in HOUSE) { const h = HOUSE[k]; setF(h.x0, h.y0, h.x1, h.y1, A.wall) }
  // Mint House (north): lounge | kitchen over a bedroom
  setF(29, 12, 38, 22, A.carpet); setF(40, 12, 51, 16, A.tile); setF(40, 18, 51, 22, A.wood);
  setF(39, 16, 39, 17, A.carpet); setF(45, 17, 46, 17, A.tile);
  // Yellow House (west): living room over a kitchen and a bedroom
  setF(9, 29, 23, 36, A.wood); setF(9, 38, 15, 45, A.tile); setF(17, 38, 23, 45, A.carpet);
  setF(12, 37, 13, 37, A.wood); setF(20, 37, 21, 37, A.wood);
  // Pink House (east): living room over a bedroom and a kids' room; garage on top
  setF(57, 29, 71, 36, A.wood); setF(57, 38, 63, 45, A.carpet); setF(65, 38, 71, 45, A.carpet);
  setF(59, 37, 60, 37, A.wood); setF(67, 37, 68, 37, A.wood);
  setF(57, 20, 67, 27, A.garage); setF(61, 28, 62, 28, A.garage);
  // Rocket Diner: dining room + kitchen
  setF(13, 50, 27, 57, A.diner); setF(24, 50, 27, 57, A.tile); setF(23, 55, 23, 56, A.diner);
  // back doors out to the Yellow and Pink yards
  setF(8, 32, 8, 33, A.wood); setF(72, 32, 72, 33, A.wood);
  // back yards
  setF(28, 3, 52, 10, A.yard); setF(3, 28, 7, 46, A.yard); setF(73, 28, 76, 46, A.yard);
  // the playground
  setF(54, 50, 72, 57, A.lawn);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fl[idx(x, y)] === A.wall) put(x, y, { t: 'awall' });
  // picket fences around the yards and the playground
  const fence = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!o[idx(x, y)]) put(x, y, { t: 'fence' }) };
  fence(27, 2, 53, 2); fence(27, 2, 27, 10); fence(53, 2, 53, 10);
  fence(2, 27, 8, 27); fence(2, 47, 8, 47); fence(2, 27, 2, 47);
  fence(72, 27, 77, 27); fence(72, 47, 77, 47); fence(77, 27, 77, 47);
  fence(53, 49, 73, 49); fence(53, 58, 73, 58); fence(53, 49, 53, 51); fence(53, 55, 53, 58); fence(73, 49, 73, 58);
  // rocks and cactus all around the edge
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 2 && !(x >= 37 && x <= 43 && y >= H - 2)) put(x, y, { t: 'ad', k: hsh(x, y) < .45 ? 'rock' : hsh(y, x) < .5 ? 'cactus' : 'brush', v: ri(0, 2) });
  // doors: the floor under each one is a real doorway, so opening it leaves a gap in the wall
  const door = (cells, cost, to2, id, col, f) => cells.forEach(([x, y]) => { put(x, y, { t: 'door', cost, to2, id, col }); fl[idx(x, y)] = f });
  door([[33, 11], [34, 11]], 750, ['yard', 'north'], 'dy', '#f2c94c', A.carpet);
  door([[33, 23], [34, 23]], 1000, ['north', 'street'], 'dn', '#e8413a', A.carpet);
  door([[24, 32], [24, 33]], 1000, ['west', 'street'], 'dw', '#4a8ad8', A.wood);
  door([[56, 32], [56, 33]], 1000, ['east', 'street'], 'de', '#2a9a6a', A.wood);
  door([[28, 52], [28, 53]], 1250, ['diner', 'street'], 'dd', '#e8413a', A.diner);
  // boarded windows (zombies come in through these)
  const win = (x, y, ox, oy, zone) => put(x, y, { t: 'win', hp: 6, zone, ox, oy });
  win(28, 17, -1, 0, 'north'); win(52, 14, 1, 0, 'north'); win(52, 20, 1, 0, 'north'); win(30, 23, 0, 1, 'north'); win(48, 23, 0, 1, 'north');
  win(16, 28, 0, -1, 'west'); win(12, 46, 0, 1, 'west'); win(20, 46, 0, 1, 'west');
  win(61, 46, 0, 1, 'east'); win(68, 46, 0, 1, 'east'); win(62, 19, 0, -1, 'east'); win(68, 23, 1, 0, 'east');
  win(12, 54, -1, 0, 'diner'); win(18, 58, 0, 1, 'diner');
  const zm = R.zm = new Array(W * H).fill(null), seeds = { yard: [40, 6], street: [CX, CY + 4], west: [15, 32], north: [33, 16], east: [63, 32], diner: [17, 53] };
  for (const z in seeds) { const st = [idx(...seeds[z])]; zm[st[0]] = z; while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (!inb(a, b)) continue; const j = idx(a, b), q = o[j]; if (zm[j] || fl[j] === A.wall || (q && (q.t === 'door' || q.t === 'win' || q.t === 'fence' || q.t === 'awall'))) continue; zm[j] = z; st.push(j) } } }
  // cells that stay clear
  const RES = R.res = new Set(), res = (x, y) => RES.add(idx(x, y)), near = (x, y) => { for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) res(a, b) };
  o.forEach((q, i) => { if (q && (q.t === 'door' || q.t === 'win')) { const x = i % W, y = (i / W) | 0; near(x, y); if (q.t === 'win') res(x - q.ox, y - q.oy) } });
  for (const [x0, y0, x1, y1] of [[8, 32, 8, 33], [72, 32, 72, 33], [39, 16, 39, 17], [45, 17, 46, 17], [12, 37, 13, 37], [20, 37, 21, 37], [59, 37, 60, 37], [67, 37, 68, 37], [61, 28, 62, 28], [23, 55, 23, 56], [53, 52, 53, 54]]) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { res(x, y); near(x, y) }
  // wall guns, power, perks, the box spots
  const buy = (x, y, k) => { put(x, y, { t: 'rwall', buy: k }); res(x, y + 1) };
  buy(40, 2, 'pistol'); buy(37, 23, 'smg'); buy(14, 37, 'shotgun'); buy(62, 37, 'rifle'); buy(16, 49, 'machete'); buy(59, 19, 'shotgun');
  put(26, 50, { t: 'power' }); res(26, 51);
  const perk = (x, y, k) => { put(x, y, { t: 'perk', k }); res(x, y + 1) };
  perk(50, 3, 'second'); perk(10, 29, 'tough'); perk(50, 12, 'quick'); perk(66, 20, 'fizz');
  R.boxSpots = [[30, 3], [31, 44], [30, 12], [22, 38], [70, 38], [58, 20], [14, 50], [75, 30]]; for (const [x, y] of R.boxSpots) { res(x, y); res(x, y + 1) } R.boxAt = 0; placeBox();
  // three fuse boxes, one in the far room of each house: charge all three to unlock the shelter
  R.fuses = [[51, 21], [23, 45], [71, 45]].map(([x, y], k) => { put(x, y, { t: 'fuse', k }); res(x, y + 1); res(x - 1, y); return { x, y, p: 0, done: false } }); R.fz = null; R.fzSp = 0; R.shelter = false;
  // the shelter hatch in the middle; the Upgrade Anvil comes up out of it once the power is on
  put(CX, CY, { t: 'hatch' }); near(CX, CY); R.papAt = [CX + .5, CY + .4];
  // ice cream truck, water tower, the road block, the bus stop
  const foot = (x0, yb, w, h, ob) => { for (let y = yb - h + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) put(x, y, (x === x0 && y === yb) ? ob : { t: 'part', ox: x0, oy: yb }) };
  foot(48, 46, 3, 2, { t: 'ice', w: 3 }); for (let x = 47; x <= 51; x++) res(x, 47); res(47, 46); res(51, 46);
  foot(74, 57, 3, 2, { t: 'ad', k: 'tower', w: 3 });
  foot(37, H - 3, 7, 1, { t: 'ad', k: 'barr', w: 7 });
  // signs
  put(29, 50, { t: 'asign', k: 'diner' }); put(52, 44, { t: 'asign', k: 'ice' }); put(41, 56, { t: 'asign', k: 'test' }); put(53, 53, { t: 'asign', k: 'park' });
  // hidden: six plastic flamingos to shoot
  R.flams = [[4, 45], [52, 9], [76, 29], [71, 4], [8, 57], [71, 56]]; R.flams.forEach(([x, y], k) => { put(x, y, { t: 'flam', k }); res(x, y) });
  // ---- furniture & yard stuff ----
  const md = (x, y, k, ex) => { const i = idx(x, y); if (!inb(x, y) || o[i] || RES.has(i) || fl[i] === A.wall) return false; put(x, y, Object.assign({ t: 'ad', k }, ex)); return true };
  const big = (x0, yb, w, h, k, ex) => { for (let y = yb - h + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) { const i = idx(x, y); if (!inb(x, y) || o[i] || RES.has(i) || fl[i] === A.wall) return false } foot(x0, yb, w, h, Object.assign({ t: 'ad', k, w }, ex)); return true };
  // Mint House: lounge (sofa, TV, piano, shelves), kitchen, bedroom
  big(31, 18, 3, 1, 'sofa', { v: 1 }); md(32, 12, 'tv'); md(29, 12, 'shelf'); md(35, 12, 'shelf'); big(35, 21, 2, 1, 'piano'); md(38, 20, 'flamp'); md(29, 16, 'chair', { v: 1 }); md(37, 14, 'radio'); md(29, 21, 'plant');
  md(41, 12, 'fridge', { v: 1 }); md(42, 12, 'stove'); md(43, 12, 'counter'); md(44, 12, 'counter'); md(47, 12, 'sink'); big(42, 15, 2, 1, 'ktable', { v: 1 }); md(48, 15, 'counter');
  big(48, 21, 2, 2, 'bed', { v: 0 }); md(41, 18, 'dresser'); md(51, 18, 'flamp'); md(41, 22, 'horse'); md(44, 18, 'shelf');
  // Yellow House: living room; kitchen; bedroom
  big(14, 33, 3, 1, 'sofa', { v: 0 }); md(15, 29, 'tv'); md(19, 29, 'flamp'); md(9, 31, 'chair', { v: 0 }); md(23, 29, 'radio'); md(22, 35, 'plant'); md(12, 29, 'shelf'); big(18, 36, 2, 1, 'piano');
  md(9, 38, 'fridge', { v: 0 }); md(10, 38, 'stove'); md(11, 38, 'counter'); md(15, 38, 'sink'); big(11, 43, 2, 1, 'ktable', { v: 0 }); md(9, 45, 'counter');
  big(21, 43, 2, 2, 'bed', { v: 1 }); md(17, 38, 'dresser'); md(23, 38, 'flamp'); md(17, 45, 'horse');
  // Pink House: living room; bedroom; kids' room; garage
  big(62, 33, 3, 1, 'sofa', { v: 2 }); md(63, 29, 'tv'); md(70, 29, 'flamp'); md(57, 29, 'shelf'); md(71, 33, 'chair', { v: 2 }); md(57, 35, 'plant'); md(66, 29, 'radio');
  big(61, 44, 2, 2, 'bed', { v: 2 }); md(57, 38, 'dresser'); md(63, 38, 'flamp');
  big(68, 44, 2, 2, 'bed', { v: 3 }); md(65, 38, 'horse'); md(71, 41, 'shelf'); md(65, 44, 'blocks');
  big(57, 26, 2, 1, 'car', { v: 1 }); md(63, 20, 'workb'); md(62, 20, 'tools'); md(67, 24, 'tires'); md(67, 27, 'drum'); md(57, 22, 'drum', { v: 1 }); md(65, 20, 'tools');
  // diner: counter with stools, booths, jukebox, pie case; kitchen
  big(14, 52, 7, 1, 'dcount'); for (let x = 14; x <= 20; x++) md(x, 53, 'stool'); for (const y of [55, 57]) { md(13, y, 'booth'); md(15, y, 'booth'); md(17, y, 'booth') } md(21, 57, 'jukebox'); md(21, 50, 'pies');
  md(24, 50, 'stove'); md(25, 50, 'stove'); md(27, 53, 'fridge', { v: 2 }); md(24, 57, 'counter'); md(25, 57, 'sink');
  // back yard (start): swing set, doghouse, kiddie pool, garden, grill
  big(43, 5, 3, 2, 'swing'); md(47, 4, 'dogh'); big(36, 9, 2, 1, 'kpool'); md(33, 6, 'lchair', { v: 1 }); md(28, 8, 'grill'); md(52, 7, 'gnome'); for (const x of [29, 30, 31]) md(x, 5, 'veg'); md(38, 3, 'tree');
  md(5, 30, 'grill'); md(3, 36, 'lchair', { v: 0 }); md(6, 43, 'gnome'); md(4, 40, 'tree');
  big(74, 32, 3, 1, 'cline'); md(75, 40, 'lchair', { v: 2 }); md(74, 44, 'grill'); md(76, 36, 'tree');
  // playground: slide, merry-go-round, sandbox, seesaw, picnic table, bench
  big(56, 53, 2, 2, 'slide'); big(61, 54, 3, 3, 'merry'); big(66, 52, 2, 1, 'sandbox'); big(68, 56, 3, 1, 'seesaw'); big(56, 57, 2, 1, 'picnic'); md(71, 51, 'tree'); md(65, 57, 'bench');
  // front: mailboxes, hedges, flower beds, bikes, street lamps, parked cars, the bus stop
  md(26, 30, 'mail', { v: 0 }); md(36, 25, 'mail', { v: 1 }); md(54, 30, 'mail', { v: 2 }); md(30, 51, 'mail', { v: 3 });
  for (const [x, y] of [[25, 24], [25, 47], [55, 24], [55, 47], [28, 24], [52, 24]]) md(x, y, 'hedge');
  for (const [x, y] of [[27, 38], [52, 38], [46, 26], [30, 46]]) md(x, y, 'bike');
  for (const [x, y] of [[30, 28], [50, 28], [30, 45], [50, 45], [35, 54], [45, 54], [33, 50]]) md(x, y, 'lpole');
  big(27, 42, 2, 1, 'car', { v: 0 }); big(52, 35, 2, 1, 'car', { v: 3 }); big(44, 49, 2, 1, 'busstop');
  for (const [x, y] of [[26, 26], [44, 25], [53, 26], [26, 44]]) md(x, y, 'tree');
  // desert: rocks, cactus, skulls, a jeep, warning signs
  for (const [x, y, k] of [[10, 10, 'cactus'], [18, 14, 'rock'], [6, 52, 'cactus'], [10, 58, 'rock'], [60, 8, 'cactus'], [64, 14, 'rock'], [70, 10, 'brush'], [22, 6, 'brush'], [5, 18, 'cactus'], [74, 18, 'brush'], [20, 20, 'skull'], [50, 57, 'skull'], [4, 8, 'rock'], [76, 52, 'cactus'], [31, 58, 'brush']]) md(x, y, k, { v: ri(0, 2) });
  big(8, 14, 2, 1, 'jeep'); md(57, 12, 'tsign'); md(5, 50, 'tsign');
  R.tumble = Array.from({ length: 3 }, () => ({ x: rnd(4, W - 4), y: rnd(4, H - 4), vx: rnd(.8, 1.6) * (Math.random() < .5 ? -1 : 1), b: 0 }));
  // where zombies claw up out of the ground: the desert and the back yards
  R.digs = []; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = idx(x, y), f = fl[i], z = zm[i]; if (!z || o[i] || RES.has(i)) continue;
    if ((f === A.sand && Math.hypot(x - CX, y - CY) > 13) || f === A.yard) R.digs.push([x, y, z]) }
  R.start = [40.5, 7.7]; R.open = { yard: 1 }; R.parts = {}; R.escape = null; R.riding = false; R.nextBoss = 8; R.bossQ = [];
  R.ice = { t: 0, cd: 0 }; R.flamHit = {}; R.hatchT = 0;
  bake();
}

// ---------- where things are ----------
const zone = (x, y) => (R.zm && inb(x, y) && R.zm[idx(x, y)]) || 'street';

// ---------- zombies ----------
function mkZ(x, y, extra) {
  const r = R.round, sprint = r >= 4 && Math.random() < Math.min(.16 * (r - 3), .8), jog = !sprint && r >= 2 && Math.random() < Math.min(.25 * (r - 1), .9), hp = zHp(r);
  const z = { x: x + .5, y: y + .8, v: ri(0, ZFR.length - 1), kind: 'horde', run: sprint, hp, max: hp, sp: (sprint ? 2.2 : jog ? 1.45 : r === 1 ? .8 : .9) * rnd(.92, 1.1), dir: 's', side: 1, at: rnd(0, 5), moving: false,
    st: 'chase', wt: 0, wx: x, wy: y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: rnd(2, 8), spawn: .8, dmg: 50 };
  zombies.push(Object.assign(z, extra)); return z;
}
function dust(x, y) { for (let k = 0; k < 10; k++) parts.push({ x: x + .5 + rnd(-.4, .4), y: y + .8, z: .1, vx: rnd(-1, 1), vy: rnd(-.4, .4), vz: rnd(.8, 2.4), col: pick(['#d8b878', '#c8a060', '#e8d0a0', '#a88850']), life: rnd(.3, .7), smoke: k % 3 === 0 ? 1 : 0 }) }
function spawn() { return spawnAt() }
function spawnAt(extra) {
  const wins = [], digs = R.digs.filter(([x, y, z]) => R.open[z] && Math.hypot(x + .5 - player.x, y + .5 - player.y) > 8 && !World.solid(x, y));
  World.objs.forEach((o, i) => { if (o && o.t === 'win' && R.open[o.zone]) wins.push([i % W, (i / W) | 0, o]) });
  if (digs.length && (Math.random() < .6 || !wins.length)) { const [x, y] = pick(digs); mkZ(x, y, extra); dust(x, y); return true }
  for (let k = 0; k < 20 && wins.length; k++) { const [wx, wy, o] = pick(wins), x = wx + o.ox * ri(2, 3) + (o.oy ? ri(-2, 2) : 0), y = wy + o.oy * ri(2, 3) + (o.ox ? ri(-2, 2) : 0); if (!inb(x, y) || World.solid(x, y)) continue; mkZ(x, y, extra); dust(x, y); return true }
  return false;
}
// the boss: Major Meltdown, a glowing zombie in a busted radiation suit
function spawnBoss() {
  const opts = R.digs.filter(([x, y, z]) => R.open[z] && Math.hypot(x - player.x, y - player.y) > 10 && !World.solid(x, y)); if (!opts.length) return false;
  const [x, y] = pick(opts), hp = 160 + 14 * R.round;
  mkZ(x, y, { kind: 'boss', boss: true, big: 1.6, run: false, hp, max: hp, sp: 1.25, dmg: 75, gear: suitGear, tf: suitTint }); dust(x, y); dust(x, y);
  banner('Major Meltdown is here!', true); sfx.horde(); sfx.siren(); return true;
}
function nextRound() { if (R.round >= R.nextBoss) { R.bossQ.push({ t: 8 }); R.nextBoss += 5 } }
function died(z) { if (!z.boss) return; addPoints(500); R.pws.push({ k: 'ammo', x: z.x, y: z.y - .2, t: 0 }); goo(z.x, z.y) }
function goo(x, y) { for (let k = 0; k < 20; k++) parts.push({ x, y: y - .2, z: .6, vx: rnd(-2.5, 2.5), vy: rnd(-1.5, 1.5), vz: rnd(1, 3.5), col: pick(['#7cf07c', '#c8ff6a', '#4ad84a']), life: rnd(.4, .9) }) }
function killBy(z) { z.dead = 1; killFx(z, true, 999); if (z.kind === 'horde') R.killed++; rOnKill(z, false) }

// ---------- every frame ----------
function update(dt) {
  for (const b of R.bossQ) { b.t -= dt; if (b.t <= 0 && R.phase === 'active' && spawnBoss()) b.done = 1 }
  R.bossQ = R.bossQ.filter(b => !b.done); if (R.bossLost) { R.bossLost = 0; R.bossQ.push({ t: 3 }) }
  // with the power on, the three fuse boxes can be charged; each one draws zombies while it charges
  if (R.power && !R.pwSeen) { R.pwSeen = 1; setTimeout(() => R && toast('The shelter needs power too. Charge the three fuse boxes in the houses.'), 1500) }
  if (R.fz !== null) { const f = R.fuses[R.fz], d = Math.hypot(player.x - f.x - .5, player.y - f.y - 1);
    if (d < 3.5) { f.p = Math.min(1, f.p + dt / 22); if (Math.random() < dt * 8) parts.push({ x: f.x + .5 + rnd(-.3, .3), y: f.y + .6, z: 1, vx: rnd(-1.5, 1.5), vy: rnd(-.5, .5), vz: rnd(1, 2.5), col: pick(['#ffe86a', '#8af0ff', '#fff']), life: rnd(.15, .35) }) }
    else if ((R.fzWarn = (R.fzWarn || 0) - dt) <= 0) { R.fzWarn = 4; toast('Get back to the fuse box! It stops charging when you leave.') }
    if (R.phase === 'active' && (R.fzSp -= dt) <= 0) { R.fzSp = Math.max(.7, 2 - R.round * .05); spawnAt({ kind: 'fz' }) }
    if (f.p >= 1) { f.done = true; R.fz = null; sfx.powerup(); shake(.2); const n = R.fuses.filter(q => q.done).length;
      for (let k = 0; k < 20; k++) parts.push({ x: f.x + .5, y: f.y + .5, z: 1, vx: rnd(-3, 3), vy: rnd(-1.5, 1.5), vz: rnd(1, 3), col: pick(['#ffe86a', '#8af0ff']), life: rnd(.3, .6) });
      if (n < 3) banner(`Fuse box charged (${n} / 3)`); else { R.shelter = true; banner('The shelter is unlocking!', true) } hudSig = '' } }
  // the shelter hatch slides open once all three fuse boxes are charged, and the anvil rises
  if (R.shelter && R.hatchT < 1) { if (R.hatchT === 0) { sfx.hatch(); toast('The shelter hatch is opening…') } R.hatchT = Math.min(1, R.hatchT + dt / 2.5);
    if (R.hatchT >= 1) { World.place(CX, CY, { t: 'pap' }); FF.dirty = 1; banner('The Upgrade Anvil is up!'); sfx.powerup() } }
  // ice cream truck: zombies chase the jingle, then the freezer blows
  const I = R.ice; I.cd = Math.max(0, I.cd - dt);
  if (I.t > 0) { I.t -= dt; I.nt = (I.nt || 0) - dt; if (I.nt <= 0) { I.nt = 2.4; sfx.jingle() }
    for (const z of zombies) { if (z.dead || z.spawn > 0 || z.boss) continue; const d = Math.hypot(z.x - 49.5, z.y - 47.6); if (d < 1.6) { z.moving = false; z.lure = 1 } }
    if (I.t <= 0) { FF.dirty = 1; sfx.kaboom(); shake(.4); for (let k = 0; k < 40; k++) parts.push({ x: 49.5 + rnd(-1, 1), y: 47, z: .6, vx: rnd(-4, 4), vy: rnd(-2.5, 2.5), vz: rnd(1, 4), col: pick(['#bfe6ff', '#ffffff', '#ff9ad0', '#fff2a8']), life: rnd(.4, .9) });
      let n = 0; for (const z of zombies) { if (z.dead || z.spawn > 0) continue; if (Math.hypot(z.x - 49.5, z.y - 47.2) < 3.6) { if (z.boss) hurtZombie(z, 120, false); else { killBy(z); n++ } } }
      banner(n ? `Brain freeze! ${n} zombie${n === 1 ? '' : 's'}` : 'Brain freeze!') } }
  // tumbleweeds
  for (const t of R.tumble) { t.x += t.vx * dt; t.b += dt * 6; if (t.x < 2 || t.x > W - 2) { t.vx = -t.vx; t.y = rnd(4, H - 4) } }
}
function fieldTarget() { return R.ice && R.ice.t > 0 ? [49, 47] : null }

// ---------- things to press ----------
function targetAt(o, x, y) {
  if (o.t === 'ice') { const I = R.ice; if (I.t > 0) return { kind: 'info', label: 'The jingle is playing! Get clear of the truck!' }; if (I.cd > 0) return { kind: 'info', label: `The freezer is refilling (${Math.ceil(I.cd)}s)` };
    return { kind: 'map_ice', o, x, y, label: `Ice Cream Truck: play the jingle (zombies come running, then the freezer blows)`, cost: ICE.cost } }
  if (o.t === 'hatch') { const n = R.fuses.filter(f => f.done).length; return { kind: 'info', label: R.shelter ? 'The hatch is opening…' : !R.power ? 'A fallout shelter hatch, sealed tight. It needs power (the switch is in the diner kitchen).' : `The shelter needs all three fuse boxes charged (${n} / 3).` } }
  if (o.t === 'fuse') { const f = R.fuses[o.k]; if (f.done) return { kind: 'info', label: 'This fuse box is charged.' }; if (!R.power) return { kind: 'info', label: 'A fuse box. Nothing happens without power.' };
    if (R.fz === o.k) return { kind: 'info', label: `Charging… ${Math.floor(f.p * 100)}%. Stay close!` }; if (R.fz !== null) return { kind: 'info', label: 'Another fuse box is already charging.' };
    return { kind: 'map_fuse', o, x, y, label: 'Charge the fuse box (stay close until it’s full; zombies will come for you)' } }
  return null;
}
function act(t) {
  if (t.kind === 'map_fuse') { R.fz = t.o.k; R.fzSp = 1; sfx.power(); banner('Charging! Hold this spot', true); return }
  if (t.kind === 'map_ice') { if (!spend(ICE.cost)) return; R.ice.t = ICE.dur; R.ice.cd = ICE.dur + ICE.cd; R.ice.nt = 0; FF.dirty = 1; banner('Ice cream!'); toast('Zombies love ice cream. Stay away from the truck!') }
}
// hidden: shoot all six plastic flamingos
function bulletEnd(ox, oy, dx, dy, end) {
  for (const [k, [x, y]] of R.flams.entries()) { if (R.flamHit[k]) continue; const vx = x + .5 - ox, vy = y + .45 - oy, along = vx * dx + vy * dy;
    if (along < 0 || along > end + .9 || Math.abs(vx * dy - vy * dx) > .5) continue;
    R.flamHit[k] = 1; World.place(x, y, null); sfx.pop(); for (let q = 0; q < 10; q++) parts.push({ x: x + .5, y: y + .5, z: .8, vx: rnd(-2, 2), vy: rnd(-1, 1), vz: rnd(1, 3), col: pick(['#ff6aa8', '#ff9ac8', '#ffd0e4', '#f2c94c']), life: rnd(.3, .7) });
    const n = Object.keys(R.flamHit).length; floats.push({ x: x + .5, y: y - .5, t: 0, txt: `${n} / 6` });
    if (n === 6) setTimeout(() => { if (!R) return; const left = Object.keys(PERKS).filter(p => !R.perks[p]); const p = left.length ? pick(left) : null;
      if (p) { R.perks[p] = 1; if (p === 'tough') { R.maxhp = 200; state.health = 200 } } R.pws.push({ k: 'ammo', x: player.x, y: player.y - .2, t: 0 }); addPoints(2000);
      sfx.chime(); banner(p ? `Flamingo Fever! Free ${PERKS[p].n}` : 'Flamingo Fever! +2000'); try { localStorage.setItem('mlz_flamingo', +(localStorage.getItem('mlz_flamingo') || 0) + 1) } catch (e) { } hudSig = '' }, 600) }
}

// ---------- ground: baked once ----------
const hsh = (x, y) => M().hsh(x, y), vn = (x, y) => M().vnoise(x, y);
function floorPx(f, px, py) {
  const n = hsh(px, py);
  switch (f) {
    case A.sand: { const v = vn(px / 14, py / 14) * 22 - 11, r = vn(px / 40 + 9, py / 40) > .7 ? -14 : 0; if (n < .012) return [150, 120, 84]; if (n < .02) return [242, 222, 178]; return [214 + v + r, 184 + v + r, 132 + v + r] }
    case A.lawn: case A.yard: { const stripe = ((px >> 4) & 1) ? 8 : -4, v = vn(px / 5, py / 5) * 18 - 9; if (f === A.yard && n < .02) return [230, 220, 120]; if (n < .015) return [240, 240, 240]; return [96 + v + stripe, 168 + v + stripe, 78 + v] }
    case A.road: { const v = vn(px / 3, py / 3) * 12 - 6 + (n < .05 ? 10 : 0); const d = Math.hypot(px / 16 - CX, (py / 16 - CY) * 1.05);
      if (Math.abs(d - 4.4) < .12 && ((Math.atan2(py / 16 - CY, px / 16 - CX) * 8) & 1)) return [236, 200, 72];
      if (px / 16 >= 37 && px / 16 < 44 && py / 16 > 43 && Math.abs(px / 16 - 40.5) < .1 && ((py >> 3) & 1)) return [236, 200, 72];
      const skid = vn(px / 20 + 3, py / 4) > .8 && d < 6 ? -18 : 0; return [74 + v + skid, 72 + v + skid, 78 + v + skid] }
    case A.walk: { if ((px & 15) === 0 || (py & 15) === 0) return [168, 164, 156]; const v = vn(px / 6, py / 6) * 10; return [206 + v, 202 + v, 192 + v] }
    case A.wood: { const r = py >> 2, off = (hsh(r, 3) * 48) | 0, seam = ((px + off) % 48) === 0 || (py & 3) === 0, g = vn(px / 10, r * 2) * 14 - 7; if (seam) return [128, 84, 50]; return [188 + g, 134 + g, 86 + g] }
    case A.tile: return (((px >> 3) + (py >> 3)) & 1) ? [236, 232, 222] : [44, 46, 56];
    case A.carpet: { const v = vn(px / 3, py / 3) * 10; const r = Math.hypot(((px & 63) - 32) / 1.6, (py & 63) - 32); if (Math.abs(r - 18) < 1.2) return [212, 170, 96]; return [126 + v, 160 + v, 170 + v] }
    case A.garage: { if ((px % 48) === 0 || (py % 48) === 0) return [120, 120, 118]; const v = vn(px / 10, py / 10) * 16 - 8, oil = vn(px / 18 + 5, py / 18) > .8 ? -40 : 0; return [156 + v + oil, 154 + v + oil, 150 + v + oil] }
    case A.diner: { const t = ((px >> 3) + (py >> 3)) & 1; return t ? [232, 64, 58] : [248, 244, 236] }
  }
  return [200, 180, 140];
}
function bake() {
  BAKE = mkc(W * 16, H * 16); const g = BAKE.getContext('2d'), fl = R.fl, P = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) }, { box, shade } = M();
  const img = g.createImageData(W * 16, H * 16), D = img.data;
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) { const f = fl[idx(tx, ty)]; if (f === A.wall) continue;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const px = tx * 16 + x, py = ty * 16 + y, c = floorPx(f, px, py), k = (py * W * 16 + px) * 4; D[k] = c[0]; D[k + 1] = c[1]; D[k + 2] = c[2]; D[k + 3] = 255 } }
  g.putImageData(img, 0, 0);
  const isW = (x, y) => !inb(x, y) || fl[idx(x, y)] === A.wall, isF = (x, y) => inb(x, y) && fl[idx(x, y)] !== A.wall;
  const bOf = (x, y) => { if (y === 28 && x >= 56 && x <= 72) return HOUSE.east; for (const k in HOUSE) { const h = HOUSE[k]; if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return HOUSE[k] } return HOUSE.diner };
  // a smooth round cul-de-sac painted over the tiles: sidewalk ring, curb, asphalt
  { const cxp = CX * 16 + 8, cyp = CY * 16 + 8, wk = g.createPattern((() => { const c = mkc(16, 16), q = c.getContext('2d'); const d = q.createImageData(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = floorPx(A.walk, x + 1, y + 1), k = (y * 16 + x) * 4; d.data[k] = v[0]; d.data[k + 1] = v[1]; d.data[k + 2] = v[2]; d.data[k + 3] = 255 } q.putImageData(d, 0, 0); return c })(), 'repeat');
    g.save(); g.beginPath(); g.ellipse(cxp, cyp, 8.1 * 16, 8.1 * 16 / 1.05, 0, 0, TAU); g.fillStyle = wk; g.fill(); g.restore();
    g.fillStyle = INK; g.beginPath(); g.ellipse(cxp, cyp, 6.75 * 16, 6.75 * 16 / 1.05, 0, 0, TAU); g.fill(); g.fillStyle = '#a8a49a'; g.beginPath(); g.ellipse(cxp, cyp, 6.7 * 16, 6.7 * 16 / 1.05, 0, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.ellipse(cxp, cyp, 6.5 * 16, 6.5 * 16 / 1.05, 0, 0, TAU); g.rect(37 * 16, 42 * 16, 7 * 16, 3 * 16); g.clip();
    for (let y = 28; y <= 44; y++) for (let x = 32; x <= 48; x++) { const im = g.createImageData(16, 16); for (let b = 0; b < 16; b++) for (let a = 0; a < 16; a++) { const v = floorPx(A.road, x * 16 + a, y * 16 + b), k = (b * 16 + a) * 4; im.data[k] = v[0]; im.data[k + 1] = v[1]; im.data[k + 2] = v[2]; im.data[k + 3] = 255 } const c = mkc(16, 16); c.getContext('2d').putImageData(im, 0, 0); g.drawImage(c, x * 16, y * 16) }
    g.restore();
    // the curb running down both sides of the road out
    for (const xx of [37 * 16, 44 * 16 - 2]) { P('#a8a49a', xx, 43 * 16, 2, (H - 43) * 16) } }
  // front walks from each door to the sidewalk, rugs inside
  const walk = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { P('#cfc8b8', x * 16, y * 16, 16, 16); P('#b4ac9a', x * 16, y * 16, 16, 1); P('#b4ac9a', x * 16, y * 16, 1, 16) } };
  walk(25, 32, 32, 33); walk(33, 24, 34, 28); walk(48, 32, 55, 33);
  const rug = (x0, y0, w, h, c, c2) => { P(INK, x0 * 16 + 4, y0 * 16 + 4, w * 16 - 8, h * 16 - 8); P(c, x0 * 16 + 5, y0 * 16 + 5, w * 16 - 10, h * 16 - 10); g.strokeStyle = c2; g.lineWidth = 2; g.strokeRect(x0 * 16 + 9, y0 * 16 + 9, w * 16 - 18, h * 16 - 18) };
  rug(13, 30, 6, 3, '#c8603a', '#f2c94c'); rug(30, 13, 6, 4, '#6a4a8a', '#f4efe4'); rug(61, 30, 6, 3, '#3a8ad8', '#fff8e8'); rug(65, 39, 5, 3, '#7cd07c', '#fff'); rug(18, 39, 3, 3, '#e8913a', '#fff'); rug(42, 19, 4, 3, '#e88aa8', '#fff');
  // the diner's parking stripes, the shelter ring, oil stains
  
  g.strokeStyle = '#f2c94c'; g.lineWidth = 3; g.beginPath(); g.arc(CX * 16 + 8, CY * 16 + 8, 26, 0, TAU); g.stroke(); g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.arc(CX * 16 + 8, CY * 16 + 8, 28, 0, TAU); g.stroke();
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + .2; P(k & 1 ? INK : '#f2c94c', CX * 16 + 8 + Math.cos(a) * 26 - 2, CY * 16 + 8 + Math.sin(a) * 26 - 2, 4, 4) }
  // walls: siding where you see the face, shingle roofs on top
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!isW(x, y) || !inb(x, y)) continue; const X = x * 16, Y = y * 16, h = bOf(x, y), inside = R.zm[idx(x, y + 1)] && R.zm[idx(x, y + 1)] !== 'street' && fl[idx(x, y + 1)] !== A.yard;
    if (isF(x, y + 1)) {
      const wc = inside ? shade(h.side, .35) : h.side; P(INK, X, Y, 16, 16); P(wc, X, Y + 3, 16, 12);
      if (h === HOUSE.diner && !inside) { P('#c8ccd2', X, Y + 3, 16, 3); P('#e8413a', X, Y + 8, 16, 3); P('#fff', X, Y + 8, 16, 1); P('#a8aeb6', X, Y + 13, 16, 2) }
      else if (inside) { P(shade(wc, -.12), X, Y + 10, 16, 1); P(shade(wc, -.2), X, Y + 11, 16, 3); if ((x * 7 + y) % 5 === 0) { P(INK, X + 4, Y + 4, 8, 5); P(['#3a8ad8', '#e8913a', '#2a9a4a'][x % 3], X + 5, Y + 5, 6, 3) } }
      else { for (let k = 5; k < 15; k += 3) P(shade(h.side, -.12), X, Y + k, 16, 1); P(h.trim, X, Y + 3, 16, 1); if (h !== HOUSE.garage && (x + y) % 3 === 0) { P(INK, X + 3, Y + 4, 10, 8); P('#2a3448', X + 4, Y + 5, 8, 6); P('rgba(150,210,240,.5)', X + 4, Y + 5, 3, 2); P(h.trim, X + 7, Y + 5, 1, 6); P(shade(h.side, -.3), X + 1, Y + 4, 2, 8); P(shade(h.side, -.3), X + 13, Y + 4, 2, 8) } }
      P(shade(wc, -.35), X, Y + 14, 16, 2); P(INK, X, Y + 15, 16, 1);
    } else {
      const r = h.roof; P(r, X, Y, 16, 16); for (let k = 0; k < 16; k += 4) { P(shade(r, -.15), X, Y + k + 3, 16, 1); for (let j = (k & 4) ? 0 : 4; j < 16; j += 8) P(shade(r, -.15), X + j, Y + k, 1, 3) }
      if (hsh(x * 5, y * 3) < .08) P(shade(r, .15), X + 3, Y + 5, 4, 2);
      if (isF(x - 1, y)) { P(INK, X, Y, 1, 16); P(h.trim, X + 1, Y, 2, 16) } if (isF(x + 1, y)) { P(INK, X + 15, Y, 1, 16); P(h.trim, X + 13, Y, 2, 16) } if (isF(x, y - 1)) { P(INK, X, Y, 16, 1); P(h.trim, X, Y + 1, 16, 2) }
    }
  }
  // chimneys and TV antennas on the roofs
  for (const [x, y] of [[8, 41], [52, 21], [72, 40]]) { box(g, x * 16 + 2, y * 16 + 14, 12, 8, 14, '#a85a3a'); P(INK, x * 16 + 4, y * 16 - 9, 8, 2) }
  for (const [x, y] of [[24, 29], [28, 13], [72, 30]]) { const X = x * 16 + 8, Y = y * 16; P(INK, X, Y - 14, 1, 16); P(INK, X - 7, Y - 12, 15, 1); P(INK, X - 5, Y - 8, 11, 1); P(INK, X - 3, Y - 4, 7, 1) }
  // soft shadows where floor meets wall
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!isF(x, y)) continue; const X = x * 16, Y = y * 16;
    if (isW(x, y - 1)) for (let k = 0; k < 6; k++) P(`rgba(20,12,30,${.28 - k * .045})`, X, Y + k, 16, 1);
    if (isW(x - 1, y)) for (let k = 0; k < 3; k++) P(`rgba(20,12,30,${.16 - k * .05})`, X + k, Y, 1, 16);
    if (isW(x + 1, y)) for (let k = 0; k < 3; k++) P(`rgba(20,12,30,${.16 - k * .05})`, X + 15 - k, Y, 1, 16) }
  // grass tufts and flowers on the lawns, cracks and pebbles in the sand
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = fl[idx(x, y)], h = hsh(x * 13, y * 7), X = x * 16, Y = y * 16; if (R.res.has(idx(x, y))) continue;
    if ((f === A.lawn || f === A.yard) && h < .25) { const ax = X + 2 + ((hsh(x, y) * 10) | 0), ay = Y + 4 + ((hsh(y, x) * 8) | 0); if (h < .08) { for (let k = 0; k < 3; k++) { P(['#ff6a8a', '#fff', '#ffe86a'][(x + y + k) % 3], ax + k * 3, ay - (k & 1), 2, 2) } } else { P('#4a8a3a', ax, ay, 1, 3); P('#5aa048', ax + 2, ay - 1, 1, 4); P('#4a8a3a', ax + 4, ay, 1, 3) } }
    else if (f === A.sand && h < .12) { const ax = X + 2 + ((hsh(x, y) * 10) | 0), ay = Y + 2 + ((hsh(y, x) * 10) | 0); if (h < .05) { P('rgba(120,90,60,.35)', ax, ay, 6, 1); P('rgba(120,90,60,.35)', ax + 5, ay + 1, 1, 3); P('rgba(120,90,60,.35)', ax + 6, ay + 3, 3, 1) } else { P('#a8885a', ax, ay, 2, 2); P('#c8a878', ax + 4, ay + 2, 2, 1) } } }
  // board frames inside each window
  World.objs.forEach((q, i) => { if (!q || q.t !== 'win') return; const x = (i % W) - q.ox, y = ((i / W) | 0) - q.oy; P('rgba(60,40,30,.25)', x * 16 + 2, y * 16 + 3, 12, 10) });
}
function drawGround(g, x0, y0, x1, y1, t) {
  g.fillStyle = '#c8a878'; g.fillRect(x0 * 16, y0 * 16, (x1 - x0 + 1) * 16, (y1 - y0 + 1) * 16);
  const sx = Math.max(0, x0 * 16), sy = Math.max(0, y0 * 16), sw = Math.min(W * 16, (x1 + 1) * 16) - sx, sh = Math.min(H * 16, (y1 + 1) * 16) - sy;
  if (sw > 0 && sh > 0) g.drawImage(BAKE, sx, sy, sw, sh, sx, sy, sw, sh);
  // the shelter hatch, sliding open
  const X = CX * 16 + 8, Y = CY * 16 + 8, o = R.hatchT;
  g.fillStyle = INK; g.beginPath(); g.arc(X, Y, 15, 0, TAU); g.fill(); g.fillStyle = o > 0 ? `rgba(124,240,124,${.25 + .35 * o})` : '#2a2e36'; g.beginPath(); g.arc(X, Y, 14, 0, TAU); g.fill();
  if (o < 1) { const s = Math.round(o * 14); g.fillStyle = '#7a808a'; g.fillRect(X - 14 - s, Y - 13, 14, 26); g.fillRect(X + s, Y - 13, 14, 26); g.fillStyle = '#9aa0aa'; g.fillRect(X - 14 - s, Y - 13, 14, 2); g.fillRect(X + s, Y - 13, 14, 2);
    g.fillStyle = '#f2c94c'; for (let k = -12; k < 12; k += 6) { g.fillRect(X - 6 - s, Y + k, 4, 3); g.fillRect(X + 2 + s, Y + k, 4, 3) } g.fillStyle = INK; g.fillRect(X - s - 1, Y - 13, 2, 26) }
  // tumbleweeds
  for (const tw of R.tumble) { const tx = tw.x * 16, ty = tw.y * 16 - Math.abs(Math.sin(tw.b)) * 5; g.fillStyle = 'rgba(60,40,20,.2)'; g.beginPath(); g.ellipse(tw.x * 16, tw.y * 16 + 4, 6, 2, 0, 0, TAU); g.fill();
    g.strokeStyle = '#8a6a3a'; g.lineWidth = 1; for (let k = 0; k < 5; k++) { const a = tw.b * Math.sign(tw.vx) + k * 1.3; g.beginPath(); g.arc(tx, ty, 5 - (k % 2), a, a + 2.2); g.stroke() } }
}
function lights(lamp, x0, y0, x1, y1) {
  for (let y = Math.max(0, y0 - 3); y <= Math.min(H - 1, y1 + 3); y++) for (let x = Math.max(0, x0 - 3); x <= Math.min(W - 1, x1 + 3); x++) { const o = World.objs[idx(x, y)]; if (!o) continue;
    if (o.t === 'ad' && o.k === 'lpole' && R.power) lamp(x + .5, y - 1.9, 58, .85);
    else if (o.t === 'door' || (o.t === 'ad' && (o.k === 'tv' || o.k === 'jukebox'))) lamp(x + .5, y + .2, o.t === 'door' ? 34 : 26, .5) }
  lamp(29.5, 49.5, 40, R.power ? .9 : .4); lamp(20, 53, 50, R.power ? .7 : .25); // diner neon
  if (R.hatchT > 0) lamp(CX + .5, CY + .5, 44, .8 * R.hatchT);
  if (R.power) for (const f of R.fuses) lamp(f.x + .5, f.y + .3, f.done ? 30 : R.fz !== null && R.fuses[R.fz] === f ? 46 : 22, f.done ? .5 : .6);
  if (R.ice.t > 0) lamp(49.5, 46, 50, .7 + .2 * Math.sin(GT * 10));
}

// ---------- object drawing ----------
function drawObj(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) }, { soft, box, sign, ptxt, shade } = M();
  switch (o.t) {
    case 'awall': return true;
    case 'fence': { const L = (a, b) => { const q = World.get(a, b); return q && (q.t === 'fence' || q.t === 'awall') }, hz = L(x - 1, y) || L(x + 1, y);
      if (hz) { soft(g, cx, by - 1, 8, 1.5, .18); P(INK, -8, -9, 16, 2); P('#f4efe4', -8, -9, 16, 1); P(INK, -8, -5, 16, 2); P('#e8e0d0', -8, -5, 16, 1); for (const a of [-7, -2, 3]) { P(INK, a - 1, -14, 4, 14); P('#fbf7ee', a, -13, 2, 12); P('#d8d0c0', a + 1, -13, 1, 12); P(INK, a, -15, 2, 1) } }
      else { P(INK, -2, -16, 4, 17); P('#fbf7ee', -1, -15, 2, 15); for (const b of [-12, -6]) P('#d8d0c0', -1, b, 2, 1) } return true }
    case 'win': { const sh = o.shake ? Math.round(Math.sin(t * 60) * o.shake * 5) : 0; P(INK, -8 + sh, -14, 16, 14); P('#fbf7ee', -7 + sh, -13, 14, 12); P('#1e2838', -6 + sh, -12, 12, 11); P('rgba(140,190,230,.35)', -6 + sh, -12, 4, 11); P('#fbf7ee', 0 + sh, -12, 1, 11);
      for (let k = 0; k < o.hp; k++) { const yy = Math.round(-12 + k * 1.7); P(INK, -8 + sh, yy, 16, 2); P(k % 2 ? WD[2] : WD[1], -7 + sh, yy, 14, 1); P(INK, (k % 2 ? -5 : 3) + sh, yy, 1, 1) } return true }
    case 'door': { const c = o.col || '#4a8ad8'; P(INK, -8, -16, 16, 16); P(c, -7, -15, 14, 15); P(shade(c, .3), -7, -15, 14, 1); P(shade(c, -.2), -6, -13, 5, 5); P(shade(c, -.2), 1, -13, 5, 5); P(shade(c, -.2), -6, -6, 5, 5); P(shade(c, -.2), 1, -6, 5, 5); P('#f2c94c', 4, -8, 2, 2); P('rgba(255,240,180,.8)', -3, -14, 6, 2); return true }
    case 'rwall': { if (!o.buy) return true; const it = GUNS[o.buy] || MELEE[o.buy], locked = Math.max(1, R.round) < (it.unlock || 1), pulse = .5 + .5 * Math.sin(t * 3 + x);
      if (!locked) { g.fillStyle = `rgba(255,220,120,${.18 + .17 * pulse})`; g.fillRect(cx - 11, by - 15, 22, 16) }
      P(INK, -10, -14, 20, 14); P(locked ? '#5a4a3a' : '#d8a83a', -9, -13, 18, 12); P(locked ? '#3a2e24' : '#5a3a22', -8, -12, 16, 10); g.globalAlpha = locked ? .35 : 1; g.drawImage(AT['ic_' + o.buy][0], cx - 8, by - 15); g.globalAlpha = 1; return true }
    case 'power': P(INK, -6, -15, 12, 13); P('#6a6e78', -5, -14, 10, 11); P('#f2c94c', -5, -14, 10, 2); P(R.power ? '#7cf07c' : '#ef5a3c', 2, -11, 2, 2); P(INK, -3, R.power ? -13 : -8, 2, 6); P('#c8321e', -4, R.power ? -14 : -3, 4, 2); ptxt(g, 'ON', cx, by - 20, R.power ? '#7cf07c' : '#8a8a8a'); return true;
    case 'hatch': return true;
    case 'fuse': { const f = R.fuses[o.k], on = R.fz === o.k; soft(g, cx, by - 1, 7, 2); box(g, cx - 7, by - 1, 14, 22, 3, '#7a808a', '#9aa0aa');
      P(INK, -5, -21, 10, 9); P('#2a2e36', -4, -20, 8, 7); g.fillStyle = f.done ? '#7cf07c' : on && Math.sin(t * 20) > 0 ? '#fff' : R.power ? '#ffe86a' : '#5a5a4a';
      g.beginPath(); g.moveTo(cx + 1, by - 20); g.lineTo(cx - 3, by - 16); g.lineTo(cx, by - 16); g.lineTo(cx - 1, by - 13); g.lineTo(cx + 3, by - 17); g.lineTo(cx, by - 17); g.fill();
      P(f.done ? '#7cf07c' : R.power ? '#ef5a3c' : '#3a2a2a', -5, -9, 2, 2); P(f.done ? '#7cf07c' : '#3a3a2a', 3, -9, 2, 2);
      if (on || (f.p > 0 && !f.done)) { P(INK, -9, -30, 18, 4); P('#3a3a44', -8, -29, 16, 2); P('#8af0ff', -8, -29, Math.round(16 * f.p), 2) } return true }
    case 'ice': drawIce(g, x, y, t); return true;
    case 'flam': { soft(g, cx, by - 1, 4, 1.5); const s = Math.round(Math.sin(t * 2 + x) * .6); P(INK, -1, -9, 1, 9); P(INK, 2, -9, 1, 9); P(INK, -4, -17 + s, 9, 7); P('#ff6aa8', -3, -16 + s, 7, 5); P('#ffa0c8', -3, -16 + s, 3, 2); P(INK, 2, -24 + s, 2, 8); P('#ff6aa8', 2, -23 + s, 1, 7); P(INK, 2, -27 + s, 5, 4); P('#ff6aa8', 3, -26 + s, 3, 2); P(INK, 6, -25 + s, 2, 2); P('#f4efe4', 6, -25 + s, 1, 1); return true }
    case 'asign': {
      if (o.k === 'diner') { P(INK, -1, -10, 3, 10); const on = R.power && Math.sin(t * 9) > -.9; P(INK, -22, -46, 44, 34); P('#2a3a5a', -21, -45, 42, 32); g.fillStyle = on ? 'rgba(255,90,90,.25)' : 'transparent'; g.fillRect(cx - 24, by - 48, 48, 38);
        ptxt(g, 'ROCKET', cx, by - 42, on ? '#ff6a6a' : '#8a4a4a'); ptxt(g, 'DINER', cx, by - 35, on ? '#ffe86a' : '#8a7a4a'); P(INK, -6, -27, 12, 12); P('#c8ccd2', -5, -26, 10, 10); P('#e8413a', -2, -28, 4, 3); P(on ? '#ffb03a' : '#8a6a3a', -2, -16, 4, 3); return true }
      if (o.k === 'ice') { P(INK, -1, -12, 2, 12); sign(g, 'ICE CREAM', cx, by - 22, '#ff9ad0', '#fff', R.ice.t > 0 ? 'rgba(255,160,210,.3)' : null); return true }
      if (o.k === 'park') { P(INK, -1, -14, 2, 14); sign(g, 'PARK', cx, by - 24, '#2a9a4a', '#fff8e8', null); return true }
      if (o.k === 'test') { P(INK, -9, -2, 2, 2); P(INK, 7, -2, 2, 2); P(INK, -8, -14, 1, 12); P(INK, 8, -14, 1, 12); P(INK, -14, -30, 28, 17); P('#f2c94c', -13, -29, 26, 15); ptxt(g, 'ROAD', cx, by - 27, INK); ptxt(g, 'CLOSED', cx, by - 21, '#c8321e'); return true }
      return true }
    case 'ad': drawDeco(g, o, x, y, t); return true;
  }
  return false;
}
function drawIce(g, x, y, t) {
  const X = x * 16, Y = y * 16 + 16, on = R.ice.t > 0, b = on ? Math.round(Math.sin(t * 18)) : 0, { soft, box, ptxt, shade } = M();
  soft(g, X + 24, Y - 2, 26, 6, .3);
  box(g, X + 1, Y - 4 + b, 38, 24, 14, '#f8f4ec', '#ffffff'); g.fillStyle = '#ff9ad0'; g.fillRect(X + 1, Y - 16 + b, 38, 4); g.fillStyle = '#7ac8e8'; g.fillRect(X + 1, Y - 12 + b, 38, 2);
  g.fillStyle = INK; g.fillRect(X + 9, Y - 26 + b, 22, 9); g.fillStyle = on ? '#fff2c0' : '#3a4458'; g.fillRect(X + 10, Y - 25 + b, 20, 7); ptxt(g, 'SCOOPS', X + 20, Y - 24 + b, on ? '#c8321e' : '#8aa8c8');
  box(g, X + 39, Y - 4 + b, 9, 16, 8, '#ff9ad0'); g.fillStyle = INK; g.fillRect(X + 41, Y - 24 + b, 6, 7); g.fillStyle = '#9ad8ff'; g.fillRect(X + 42, Y - 23 + b, 4, 5);
  // a giant cone on the roof
  g.fillStyle = INK; g.fillRect(X + 16, Y - 43 + b, 9, 13); g.fillStyle = '#d8a050'; g.fillRect(X + 17, Y - 36 + b, 7, 6); g.fillStyle = '#ffe0f0'; g.fillRect(X + 17, Y - 42 + b, 7, 6); g.fillStyle = '#e8413a'; g.fillRect(X + 19, Y - 44 + b, 3, 2);
  for (const wx of [6, 30]) { g.fillStyle = INK; g.fillRect(X + wx, Y - 6, 8, 6); g.fillStyle = '#4a4e58'; g.fillRect(X + wx + 1, Y - 5, 6, 4) }
  if (on) for (let k = 0; k < 3; k++) { const a = t * 3 + k * 2.1; g.fillStyle = '#ff6aa8'; g.fillRect(X + 24 + Math.cos(a) * 14, Y - 52 + Math.sin(a * 1.3) * 5 - k * 4, 3, 4); g.fillRect(X + 26 + Math.cos(a) * 14, Y - 54 + Math.sin(a * 1.3) * 5 - k * 4, 1, 3) }
}
function drawDeco(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, X = x * 16, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) }, { soft, box, shade } = M();
  const COLS = ['#e8913a', '#3a8ad8', '#e85a8a', '#2a9a6a'];
  switch (o.k) {
    case 'rock': soft(g, cx, by - 1, 8, 2.5); P(INK, -7, -10, 14, 10); P(INK, -5, -13, 9, 3); P('#a8886a', -6, -9, 12, 8); P('#8a6a4e', -6, -3, 12, 2); P('#c8a888', -4, -12, 7, 4); P('#d8c0a0', -3, -11, 3, 1); break;
    case 'cactus': soft(g, cx, by - 1, 5, 2); P(INK, -3, -28, 7, 28); P('#4a9a4a', -2, -27, 5, 26); P('#6ab86a', -2, -27, 1, 26); P(INK, -9, -20, 6, 3); P(INK, -9, -26, 3, 8); P('#4a9a4a', -8, -25, 1, 6); P('#4a9a4a', -8, -19, 5, 1); P(INK, 4, -16, 6, 3); P(INK, 7, -23, 3, 9); P('#4a9a4a', 8, -22, 1, 7); P('#4a9a4a', 4, -15, 4, 1); if (o.v === 1) { P('#ff6a8a', -1, -30, 3, 2) } for (let k = -24; k < -2; k += 5) P('#2a6a2a', 0, k, 1, 1); break;
    case 'brush': soft(g, cx, by - 1, 7, 2); for (const [a, b, c] of [[-7, -8, '#8a8a4a'], [-2, -11, '#a0a058'], [2, -8, '#7a7a3a'], [-4, -6, '#9a9a52']]) { P(INK, a - 1, b - 1, 8, 7); P(c, a, b, 6, 5) } break;
    case 'skull': P(INK, -5, -7, 10, 7); P('#f4efe4', -4, -6, 8, 5); P(INK, -3, -5, 2, 2); P(INK, 1, -5, 2, 2); P('#f4efe4', -9, -3, 4, 2); P('#f4efe4', 5, -3, 4, 2); break;
    case 'tsign': P(INK, -1, -18, 2, 18); P(INK, -11, -32, 22, 15); P('#f2c94c', -10, -31, 20, 13); g.fillStyle = INK; g.beginPath(); g.arc(cx, by - 24, 4.5, 0, TAU); g.fill(); g.fillStyle = '#f2c94c'; for (let k = 0; k < 3; k++) { const a = k * TAU / 3 - Math.PI / 2; g.beginPath(); g.moveTo(cx, by - 24); g.arc(cx, by - 24, 4, a - .45, a + .45); g.fill() } g.fillStyle = '#f2c94c'; g.beginPath(); g.arc(cx, by - 24, 1.4, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(cx, by - 24, .8, 0, TAU); g.fill(); break;
    case 'jeep': { soft(g, X + 16, by - 2, 16, 4, .3); box(g, X + 1, by - 3, 30, 9, 7, '#6a7a4a'); P(INK, -6, -19, 2, 9); P(INK, 4, -19, 14, 2); for (const a of [-3, 17]) { P(INK, a, -5, 7, 6); P('#3a3a44', a + 1, -4, 5, 4) } P('#f4efe4', 6, -11, 7, 1); P('#c8b878', 21, -9, 2, 2); break }
    case 'tower': { const Xc = X + 24; soft(g, Xc, by - 2, 22, 6, .3); for (const a of [-18, -6, 6, 18]) { g.fillStyle = INK; g.fillRect(Xc + a - 1, by - 52, 3, 52); g.fillStyle = '#8a909c'; g.fillRect(Xc + a, by - 51, 1, 50) }
      g.strokeStyle = '#6a6e78'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(Xc - 18, by - 8 - k * 14); g.lineTo(Xc + 18, by - 20 - k * 14); g.moveTo(Xc + 18, by - 8 - k * 14); g.lineTo(Xc - 18, by - 20 - k * 14); g.stroke() }
      g.fillStyle = INK; g.fillRect(Xc - 22, by - 84, 44, 34); g.fillStyle = '#c8ccd2'; g.fillRect(Xc - 21, by - 83, 42, 32); g.fillStyle = '#e8ecf0'; g.fillRect(Xc - 21, by - 83, 10, 32); g.fillStyle = '#a8aeb6'; g.fillRect(Xc + 13, by - 83, 8, 32);
      g.fillStyle = INK; g.beginPath(); g.moveTo(Xc - 24, by - 84); g.lineTo(Xc, by - 100); g.lineTo(Xc + 24, by - 84); g.fill(); g.fillStyle = '#e8413a'; g.beginPath(); g.moveTo(Xc - 21, by - 85); g.lineTo(Xc, by - 98); g.lineTo(Xc + 21, by - 85); g.fill();
      M().ptxt(g, 'ATOMIC', Xc, by - 75, '#c8321e'); M().ptxt(g, 'ACRES', Xc, by - 67, '#3a6ad8'); g.fillStyle = '#8a909c'; g.fillRect(Xc - 22, by - 52, 44, 2); break }
    case 'barr': { soft(g, X + 40, by - 1, 40, 3); for (const a of [6, 70]) { g.fillStyle = INK; g.fillRect(X + a, by - 14, 3, 14) } g.fillStyle = INK; g.fillRect(X + 2, by - 18, 76, 9); for (let k = 0; k < 15; k++) { g.fillStyle = k % 2 ? '#f4efe4' : '#e8413a'; g.fillRect(X + 3 + k * 5, by - 17, 5, 7) } g.fillStyle = '#ffb03a'; g.fillRect(X + 4, by - 21, 3, 3); g.fillRect(X + 73, by - 21, 3, 3); break }
    case 'sofa': { const c = ['#e8913a', '#5aa890', '#e8708a'][o.v]; soft(g, X + 24, by - 1, 24, 3); box(g, X + 1, by - 1, 46, 8, 5, c); g.fillStyle = INK; g.fillRect(X + 1, by - 19, 46, 8); g.fillStyle = shade(c, -.1); g.fillRect(X + 2, by - 18, 44, 6); g.fillStyle = shade(c, .25); g.fillRect(X + 2, by - 18, 44, 1);
      for (const a of [16, 32]) { g.fillStyle = shade(c, -.25); g.fillRect(X + a, by - 17, 1, 11) } g.fillStyle = INK; g.fillRect(X, by - 15, 4, 12); g.fillRect(X + 44, by - 15, 4, 12); g.fillStyle = c; g.fillRect(X + 1, by - 14, 2, 10); g.fillRect(X + 45, by - 14, 2, 10); break }
    case 'tv': soft(g, cx, by - 1, 7, 2); P(INK, -5, -4, 2, 4); P(INK, 3, -4, 2, 4); box(g, cx - 7, by - 3, 14, 10, 4, '#8a5a34'); P(INK, -6, -15, 12, 9); P(R.power ? `hsl(${(t * 50) % 360},30%,70%)` : '#6a8a9a', -5, -14, 8, 7); P('rgba(255,255,255,.4)', -5, -14, 2, 1); P('#d8a83a', 4, -13, 1, 1); P('#d8a83a', 4, -10, 1, 1); P(INK, -3, -22, 1, 5); P(INK, 2, -22, 1, 5); break;
    case 'flamp': soft(g, cx, by - 1, 4, 1.5); P(INK, -3, -2, 6, 2); P(INK, 0, -24, 1, 22); P(INK, -5, -32, 10, 9); P('#f4e2b0', -4, -31, 8, 7); P('#fff6d8', -4, -31, 2, 7); break;
    case 'chair': { const c = COLS[o.v]; soft(g, cx, by - 1, 6, 2); box(g, cx - 6, by - 1, 12, 6, 4, c); P(INK, -6, -19, 12, 9); P(shade(c, -.1), -5, -18, 10, 7); P(shade(c, .3), -5, -18, 10, 1); P(INK, -7, -13, 2, 8); P(INK, 5, -13, 2, 8); break }
    case 'radio': soft(g, cx, by - 1, 7, 2); box(g, cx - 7, by - 1, 14, 12, 4, '#9a6a3e'); P('#e8d8b0', -5, -13, 10, 4); P(INK, -4, -12, 8, 1); P('#5a3a22', -5, -7, 10, 4); for (let k = -4; k < 5; k += 2) P('#3a2a1a', k, -7, 1, 4); P('#f2c94c', 3, -12, 2, 2); break;
    case 'fridge': { const c = ['#9ad8d0', '#f4efe4', '#e8ecf0'][o.v]; soft(g, cx, by - 1, 7, 2); P(INK, -7, -30, 14, 30); P(c, -6, -29, 12, 28); P(shade(c, .3), -6, -29, 2, 28); P(INK, -6, -18, 12, 1); P('#c8ccd2', 3, -26, 2, 5); P('#c8ccd2', 3, -15, 2, 6); g.fillStyle = INK; g.fillRect(cx - 7, by - 31, 14, 2); break }
    case 'stove': soft(g, cx, by - 1, 7, 2); box(g, cx - 7, by - 1, 14, 12, 4, '#f4efe4'); for (const a of [-5, 1]) { P(INK, a, -15, 4, 2) } P(INK, -6, -10, 12, 6); P('#3a3a44', -5, -9, 10, 4); P('#e8413a', -5, -12, 2, 1); P('#e8413a', 3, -12, 2, 1); P(INK, -7, -24, 14, 8); P('#c8ccd2', -6, -23, 12, 6); P('#7cf07c', 4, -21, 1, 1); break;
    case 'counter': soft(g, cx, by - 1, 8, 2); box(g, cx - 8, by - 1, 16, 11, 5, '#e8e4d8', '#7ac8c0'); P('#c8a070', -6, -8, 5, 6); P('#c8a070', 1, -8, 5, 6); P(INK, -2, -6, 1, 2); P(INK, 2, -6, 1, 2); break;
    case 'ktable': { const c = ['#e8413a', '#7ac8c0', '#f2c94c'][o.v]; soft(g, X + 16, by - 1, 15, 3); for (const a of [2, 27]) { g.fillStyle = INK; g.fillRect(X + a, by - 18, 3, 18); g.fillStyle = c; g.fillRect(X + a + 1, by - 17, 1, 9) } g.fillStyle = INK; g.fillRect(X + 6, by - 13, 20, 10); g.fillStyle = '#f4efe4'; g.fillRect(X + 7, by - 12, 18, 4); g.fillStyle = '#c8ccd2'; g.fillRect(X + 7, by - 8, 18, 1); g.fillStyle = '#e8413a'; g.fillRect(X + 12, by - 14, 3, 2); g.fillStyle = '#f2c94c'; g.fillRect(X + 18, by - 14, 4, 2); for (const a of [9, 21]) { g.fillStyle = INK; g.fillRect(X + a, by - 3, 1, 3) } break }
    case 'shelf': soft(g, cx, by - 1, 8, 2); box(g, cx - 7, by - 1, 14, 26, 3, '#8a5a34'); for (const yy of [-24, -16, -8]) { P('#5a3a22', -6, yy + 7, 12, 1); for (let k = 0; k < 4; k++) P(['#e8413a', '#3a8ad8', '#f2c94c', '#2a9a4a', '#e8913a'][(x + k + yy + 40) % 5], -5 + k * 3, yy + 2, 2, 5) } break;
    case 'piano': soft(g, X + 16, by - 1, 15, 3); box(g, X + 1, by - 1, 30, 10, 18, '#2a1e1a', '#3a2a24'); g.fillStyle = '#f4efe4'; g.fillRect(X + 3, by - 13, 26, 3); for (let k = 0; k < 9; k++) { g.fillStyle = INK; g.fillRect(X + 4 + k * 3, by - 13, 1, 2) } g.fillStyle = '#d8a83a'; g.fillRect(X + 13, by - 24, 6, 3); break;
    case 'bed': soft(g, X + 16, by - 1, 16, 4); box(g, X + 1, by - 1, 30, 20, 6, '#f4efe4', '#ffd0e0'); g.fillStyle = INK; g.fillRect(X + 1, by - 40, 30, 10); g.fillStyle = '#c87a5a'; g.fillRect(X + 2, by - 39, 28, 8); g.fillStyle = '#fff'; g.fillRect(X + 5, by - 29, 9, 5); g.fillRect(X + 18, by - 29, 9, 5);
      g.fillStyle = '#e8708a'; g.fillRect(X + 2, by - 21, 28, 13); g.fillStyle = '#ff9ab8'; for (let k = 0; k < 5; k++) g.fillRect(X + 4 + k * 6, by - 19, 2, 2); break;
    case 'dresser': soft(g, cx, by - 1, 7, 2); box(g, cx - 7, by - 1, 14, 14, 4, '#e8c8a8'); for (const b of [-12, -7]) { P('#c8a888', -6, b, 12, 4); P('#d8a83a', -1, b + 1, 2, 1) } P(INK, -4, -28, 8, 9); P('#b8d8e8', -3, -27, 6, 7); P('#fff', -3, -27, 2, 2); break;
    case 'toybox': soft(g, cx, by - 1, 6, 2); box(g, cx - 6, by - 1, 12, 8, 3, '#3a8ad8'); P('#f2c94c', -5, -9, 10, 1); P('#e8413a', -3, -14, 3, 3); P('#7cf07c', 1, -13, 3, 2); break;
    case 'workb': soft(g, cx, by - 1, 8, 2); box(g, cx - 8, by - 1, 16, 10, 5, '#8a6a4a', '#a8845a'); P('#c8ccd2', -5, -16, 4, 2); P('#e8413a', 1, -17, 5, 2); P(INK, -7, -4, 2, 4); P(INK, 5, -4, 2, 4); break;
    case 'tools': P(INK, -8, -30, 16, 20); P('#a8845a', -7, -29, 14, 18); for (let k = 0; k < 5; k++) P('#5a3a22', -6 + k * 3, -27, 1, 1); P('#c8ccd2', -6, -25, 1, 8); P('#e8413a', -6, -18, 1, 3); P('#c8ccd2', -2, -26, 3, 2); P('#5a3a22', -1, -24, 1, 6); P('#c8ccd2', 3, -25, 2, 10); break;
    case 'tires': soft(g, cx, by - 1, 7, 2); for (const b of [0, -5, -10]) { P(INK, -6, b - 5, 12, 5); P('#3a3a44', -5, b - 4, 10, 3); P('#5a5e68', -2, b - 4, 4, 1) } break;
    case 'drum': soft(g, cx, by - 1, 5, 2); P(INK, -5, -16, 10, 16); P(o.v === 1 ? '#2a6ad8' : '#c8321e', -4, -15, 8, 14); P('rgba(255,255,255,.25)', -4, -15, 2, 14); P(INK, -4, -11, 8, 1); P(INK, -4, -5, 8, 1); P('#f2c94c', -2, -10, 4, 3); break;
    case 'car': { const c = ['#4ac8c8', '#e8413a', '#f2c94c', '#ff9ad0'][o.v]; soft(g, X + 16, by - 2, 16, 4, .3); g.fillStyle = INK; g.fillRect(X + 1, by - 13, 30, 12); g.fillRect(X + 8, by - 20, 16, 8);
      g.fillStyle = c; g.fillRect(X + 2, by - 12, 28, 9); g.fillRect(X + 9, by - 19, 14, 7); g.fillStyle = '#f4efe4'; g.fillRect(X + 2, by - 8, 28, 2); g.fillStyle = shade(c, .3); g.fillRect(X + 2, by - 12, 28, 1); g.fillStyle = '#8ab8d0'; g.fillRect(X + 10, by - 18, 5, 4); g.fillRect(X + 17, by - 18, 5, 4);
      g.fillStyle = INK; g.fillRect(X + 29, by - 14, 3, 4); g.fillStyle = '#c8ccd2'; g.fillRect(X + 30, by - 13, 1, 2); for (const a of [4, 22]) { g.fillStyle = INK; g.fillRect(X + a, by - 5, 6, 5); g.fillStyle = '#f4efe4'; g.fillRect(X + a + 2, by - 3, 2, 2) } break }
    case 'dcount': { soft(g, X + 40, by - 1, 40, 3); box(g, X + 1, by - 1, 78, 12, 6, '#e8413a', '#f4efe4'); g.fillStyle = '#c8ccd2'; g.fillRect(X + 1, by - 13, 78, 2); for (let k = 0; k < 5; k++) { g.fillStyle = INK; g.fillRect(X + 8 + k * 16, by - 22, 6, 4); g.fillStyle = ['#f4efe4', '#ffd0a0', '#c87a3a'][k % 3]; g.fillRect(X + 9 + k * 16, by - 21, 4, 2) } break }
    case 'stool': soft(g, cx, by - 1, 4, 1.5); P(INK, -1, -8, 2, 8); P('#c8ccd2', 0, -7, 1, 6); P(INK, -5, -12, 10, 4); P('#e8413a', -4, -11, 8, 2); P('#ff7a6a', -4, -11, 8, 1); break;
    case 'booth': soft(g, cx, by - 1, 8, 2); P(INK, -8, -20, 4, 20); P('#e8413a', -7, -19, 2, 18); P(INK, 4, -20, 4, 20); P('#e8413a', 5, -19, 2, 18); P(INK, -4, -12, 8, 5); P('#f4efe4', -3, -11, 6, 3); P('#c8ccd2', -3, -9, 6, 1); P('#f2c94c', -1, -13, 2, 1); break;
    case 'jukebox': { soft(g, cx, by - 1, 7, 2); P(INK, -7, -30, 14, 30); g.fillStyle = INK; g.beginPath(); g.arc(cx, by - 28, 7, Math.PI, 0); g.fill(); const h = R.power ? (t * 120) % 360 : 0;
      P(R.power ? `hsl(${h},90%,60%)` : '#8a6a4a', -6, -28, 12, 27); g.fillStyle = R.power ? `hsl(${(h + 120) % 360},90%,65%)` : '#a8845a'; g.beginPath(); g.arc(cx, by - 28, 6, Math.PI, 0); g.fill(); P(INK, -4, -22, 8, 8); P('#f4efe4', -3, -21, 6, 6); P(INK, -1, -19, 2, 2); P('#5a3a22', -5, -10, 10, 6); for (let k = -4; k < 5; k += 2) P(INK, k, -10, 1, 6); break }
    case 'pies': soft(g, cx, by - 1, 7, 2); box(g, cx - 7, by - 1, 14, 8, 3, '#c8ccd2'); P(INK, -7, -24, 14, 13); P('rgba(220,240,255,.85)', -6, -23, 12, 11); for (const [a, b, c] of [[-5, -21, '#c8321e'], [0, -21, '#f2c94c'], [-5, -16, '#7a4a2a'], [0, -16, '#ffb0c0']]) { P(INK, a, b, 5, 3); P(c, a + 1, b, 3, 2) } break;
    case 'grill': soft(g, cx, by - 1, 6, 2); P(INK, -5, -6, 1, 6); P(INK, 4, -6, 1, 6); g.fillStyle = INK; g.beginPath(); g.arc(cx, by - 11, 6, 0, Math.PI); g.fill(); g.fillStyle = '#c8321e'; g.beginPath(); g.arc(cx, by - 11, 5, 0, Math.PI); g.fill(); P(INK, -6, -13, 12, 2); P('#c8ccd2', -5, -13, 10, 1); P(INK, -6, -19, 12, 5); P('#c8321e', -5, -18, 10, 3); P(INK, -1, -21, 2, 2); if (Math.sin(t * 2 + x) > 0) P('rgba(200,200,200,.4)', -2, -28 - Math.round((t * 6) % 6), 3, 3); break;
    case 'lchair': { const c = ['#2a9a6a', '#f2c94c', '#3a8ad8'][o.v]; soft(g, cx, by - 1, 6, 2); P(INK, -6, -4, 1, 4); P(INK, 5, -4, 1, 4); P(INK, -6, -9, 12, 5); for (let k = 0; k < 6; k++) P(k % 2 ? '#f4efe4' : c, -5 + k * 2, -8, 2, 3); P(INK, -6, -17, 12, 8); for (let k = 0; k < 6; k++) P(k % 2 ? '#f4efe4' : c, -5 + k * 2, -16, 2, 6); break }
    case 'gnome': soft(g, cx, by - 1, 4, 1.5); P(INK, -4, -9, 8, 9); P('#3a8ad8', -3, -8, 6, 7); P(INK, -3, -14, 6, 5); P('#f4d8c0', -2, -13, 4, 3); P('#f4efe4', -2, -11, 4, 3); P(INK, -3, -21, 6, 7); P('#e8413a', -2, -20, 4, 6); P('#e8413a', -1, -22, 2, 2); break;
    case 'swing': { soft(g, X + 24, by - 1, 22, 4); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(X + 3, by); g.lineTo(X + 8, by - 40); g.lineTo(X + 13, by); g.moveTo(X + 35, by); g.lineTo(X + 40, by - 40); g.lineTo(X + 45, by); g.stroke();
      g.fillStyle = INK; g.fillRect(X + 6, by - 42, 36, 3); g.fillStyle = '#e8413a'; g.fillRect(X + 7, by - 41, 34, 1); const s = Math.sin(t * 1.6) * 3;
      for (const a of [17, 29]) { g.strokeStyle = '#5a5e68'; g.lineWidth = 1; g.beginPath(); g.moveTo(X + a - 3, by - 40); g.lineTo(X + a - 3 + s, by - 14); g.moveTo(X + a + 3, by - 40); g.lineTo(X + a + 3 + s, by - 14); g.stroke(); g.fillStyle = INK; g.fillRect(X + a - 4 + s, by - 15, 9, 3); g.fillStyle = a === 17 ? '#3a8ad8' : '#f2c94c'; g.fillRect(X + a - 3 + s, by - 14, 7, 1) } break }
    case 'cline': { soft(g, X + 24, by - 1, 22, 2, .15); for (const a of [2, 44]) { g.fillStyle = INK; g.fillRect(X + a, by - 30, 2, 30); g.fillRect(X + a - 3, by - 30, 8, 2) } g.strokeStyle = '#a8aeb6'; g.lineWidth = 1; g.beginPath(); g.moveTo(X + 3, by - 29); g.quadraticCurveTo(X + 24, by - 25, X + 45, by - 29); g.stroke();
      const w = Math.round(Math.sin(t * 2.5) * 1.5); for (const [a, c, h] of [[8, '#ff9ad0', 9], [16, '#f4efe4', 12], [24, '#7ac8e8', 8], [31, '#f2c94c', 11], [38, '#e8413a', 7]]) { g.fillStyle = INK; g.fillRect(X + a - 1 + w, by - 27, 7, h + 1); g.fillStyle = c; g.fillRect(X + a + w, by - 27, 5, h) } break }
    case 'kpool': { soft(g, X + 16, by - 1, 15, 3); g.fillStyle = INK; g.beginPath(); g.ellipse(X + 16, by - 6, 15, 6, 0, 0, TAU); g.fill(); g.fillStyle = '#ff9ad0'; g.beginPath(); g.ellipse(X + 16, by - 6, 14, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#7ac8e8'; g.beginPath(); g.ellipse(X + 16, by - 7, 11, 3.4, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(X + 10 + Math.round(Math.sin(t) * 3), by - 8, 4, 1); g.fillStyle = INK; g.fillRect(X + 18, by - 12, 5, 4); g.fillStyle = '#f2c94c'; g.fillRect(X + 19, by - 11, 3, 2); g.fillStyle = '#e8913a'; g.fillRect(X + 22, by - 11, 1, 1); break }
    case 'dogh': soft(g, cx, by - 1, 8, 2); box(g, cx - 7, by - 1, 14, 10, 4, '#c8321e'); g.fillStyle = INK; g.beginPath(); g.moveTo(cx - 9, by - 14); g.lineTo(cx, by - 23); g.lineTo(cx + 9, by - 14); g.fill(); g.fillStyle = '#6a3a2a'; g.beginPath(); g.moveTo(cx - 7, by - 15); g.lineTo(cx, by - 21); g.lineTo(cx + 7, by - 15); g.fill(); P(INK, -3, -9, 6, 8); M().ptxt(g, 'REX', cx, by - 13, '#f4efe4'); break;
    case 'mail': { const c = ['#4a8ad8', '#e8413a', '#2a9a6a', '#f2c94c'][o.v]; P(INK, -1, -10, 2, 10); P('#8a6a4a', 0, -9, 1, 9); P(INK, -5, -17, 10, 8); P(c, -4, -16, 8, 6); P(shade(c, .3), -4, -16, 8, 1); P(INK, 4, -21, 1, 5); P('#e8413a', 5, -21, 3, 2); break }
    case 'hedge': soft(g, cx, by - 1, 8, 2); P(INK, -8, -12, 16, 12); P('#3a8a3a', -7, -11, 14, 10); P('#5aaa4a', -7, -11, 14, 3); for (let k = 0; k < 6; k++) P('#2a6a2a', -6 + Math.floor(hsh(k, x) * 12), -8 + Math.floor(hsh(x, k) * 7), 1, 1); break;
    case 'bike': soft(g, cx, by - 1, 8, 2); for (const a of [-5, 4]) { g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(cx + a, by - 4, 3.5, 0, TAU); g.stroke() } P('#e8413a', -4, -8, 8, 1); P('#e8413a', -1, -10, 1, 3); P(INK, -3, -11, 4, 1); P(INK, 3, -12, 1, 4); P('#ff9ad0', 4, -13, 3, 1); break;
    case 'lpole': M().drawDeco(g, { k: 'lpole' }, x, y, t); break;
    case 'bench': M().drawDeco(g, { k: 'bench' }, x, y, t); break;
    case 'plant': soft(g, cx, by - 1, 5, 2); P(INK, -4, -8, 8, 8); P('#c86a3a', -3, -7, 6, 6); P('#e8884a', -3, -7, 6, 1); for (const [a, b] of [[-6, -18], [1, -20], [-2, -24], [3, -15], [-5, -13]]) { P(INK, a - 1, b - 1, 6, 4); P('#4a9a3a', a, b, 4, 2) } P('#3a7a2a', 0, -14, 1, 6); break;
    case 'sink': soft(g, cx, by - 1, 8, 2); box(g, cx - 8, by - 1, 16, 11, 5, '#e8e4d8', '#7ac8c0'); P(INK, -5, -15, 10, 3); P('#b8d8e8', -4, -14, 8, 1); P(INK, -1, -21, 2, 6); P('#c8ccd2', 0, -20, 1, 5); P(INK, -1, -21, 4, 2); P(INK, -6, -30, 12, 9); P('#9ad8ff', -5, -29, 10, 7); P('#fff', -5, -29, 3, 2); P('#fff8e8', -1, -29, 1, 7); break;
    case 'horse': { const k = Math.round(Math.sin(t * 2 + x) * 1.5); soft(g, cx, by - 1, 7, 2); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, by - 4 + k * .3, 8, 3, 0, 0, Math.PI); g.stroke(); g.strokeStyle = '#c87a3a'; g.lineWidth = 1; g.stroke();
      P(INK, -6, -15 + k, 11, 7); P('#f4efe4', -5, -14 + k, 9, 5); P('#e8413a', -5, -14 + k, 9, 1); P(INK, 3, -21 + k, 5, 8); P('#f4efe4', 4, -20 + k, 3, 6); P(INK, 5, -18 + k, 1, 1); P('#e8913a', 3, -21 + k, 2, 4); P(INK, -7, -16 + k, 2, 4); P('#e8913a', -7, -15 + k, 1, 3); P(INK, -4, -7, 1, 4); P(INK, 2, -7, 1, 4); break }
    case 'blocks': soft(g, cx, by - 1, 6, 2); for (const [a, b, c, l] of [[-6, -5, '#e8413a', 'A'], [0, -5, '#3a8ad8', 'B'], [-3, -10, '#f2c94c', 'C']]) { P(INK, a, b, 6, 6); P(c, a + 1, b + 1, 4, 4); P('#fff', a + 2, b + 2, 2, 2) } break;
    case 'veg': soft(g, cx, by - 1, 7, 1.5, .15); P('#6a4a2a', -7, -4, 14, 4); P('#8a6a3a', -7, -4, 14, 1); for (const a of [-5, 0, 5]) { P('#3a8a3a', a - 1, -9, 3, 5); P('#5aaa48', a - 2, -10, 2, 2); P('#5aaa48', a + 1, -10, 2, 2) } P('#e8913a', -5, -3, 2, 2); P('#e8413a', 0, -3, 2, 2); break;
    case 'tree': soft(g, cx, by - 1, 10, 3.5); P(INK, -2, -18, 5, 18); P('#8a5a34', -1, -17, 3, 17); P('#a8703e', -1, -17, 1, 17);
      for (const [a, b, w, h, c] of [[-12, -34, 24, 16, '#3a8a3a'], [-9, -42, 18, 12, '#4a9a3a'], [-5, -47, 10, 7, '#5aaa48'], [-11, -26, 22, 8, '#2a7a2a']]) { g.fillStyle = INK; g.fillRect(cx + a - 1, by + b - 1, w + 2, h + 2); g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) }
      for (let k = 0; k < 6; k++) P('#7ac86a', -9 + Math.floor(hsh(k, x) * 16), -44 + Math.floor(hsh(x, k) * 16), 2, 2); if (hsh(x, y) < .5) for (let k = 0; k < 3; k++) P('#e8413a', -7 + k * 6, -32 + (k & 1) * 6, 2, 2); break;
    case 'slide': { soft(g, X + 16, by - 1, 15, 3); g.fillStyle = INK; g.fillRect(X + 3, by - 40, 2, 40); g.fillRect(X + 12, by - 40, 2, 40); for (let k = 0; k < 6; k++) g.fillRect(X + 3, by - 36 + k * 6, 11, 1);
      g.fillStyle = INK; g.fillRect(X + 2, by - 42, 14, 4); g.fillStyle = '#e8413a'; g.fillRect(X + 3, by - 41, 12, 2);
      g.fillStyle = INK; g.beginPath(); g.moveTo(X + 14, by - 40); g.lineTo(X + 31, by - 4); g.lineTo(X + 31, by); g.lineTo(X + 26, by); g.lineTo(X + 12, by - 34); g.fill(); g.fillStyle = '#f2c94c'; g.beginPath(); g.moveTo(X + 15, by - 38); g.lineTo(X + 30, by - 5); g.lineTo(X + 27, by - 2); g.lineTo(X + 14, by - 33); g.fill(); break }
    case 'merry': { const Xc = X + 24, Yc = by - 12, a0 = t * 1.2; soft(g, Xc, by - 6, 22, 7); g.fillStyle = INK; g.beginPath(); g.ellipse(Xc, Yc, 21, 9, 0, 0, TAU); g.fill();
      for (let k = 0; k < 6; k++) { g.fillStyle = ['#e8413a', '#f2c94c', '#3a8ad8', '#7cd07c', '#e8913a', '#ff9ad0'][k]; g.beginPath(); g.moveTo(Xc, Yc); g.ellipse(Xc, Yc, 20, 8, 0, a0 + k * TAU / 6, a0 + (k + 1) * TAU / 6); g.fill() }
      g.fillStyle = INK; g.fillRect(Xc - 1, Yc - 18, 3, 18); g.fillStyle = '#c8ccd2'; g.fillRect(Xc, Yc - 17, 1, 16); for (let k = 0; k < 3; k++) { const a = a0 + k * TAU / 3, hx = Xc + Math.cos(a) * 13, hy = Yc + Math.sin(a) * 5.5; g.fillStyle = INK; g.fillRect(hx - 1, hy - 9, 2, 9); g.fillRect(hx - 1, hy - 10, Math.round(Xc - hx) || 1, 1) } break }
    case 'sandbox': soft(g, X + 16, by - 1, 15, 2); g.fillStyle = INK; g.fillRect(X + 1, by - 12, 30, 12); g.fillStyle = '#a8703e'; g.fillRect(X + 2, by - 11, 28, 10); g.fillStyle = '#f2dca0'; g.fillRect(X + 4, by - 9, 24, 6); g.fillStyle = '#e8413a'; g.fillRect(X + 8, by - 10, 4, 3); g.fillStyle = '#3a8ad8'; g.fillRect(X + 20, by - 8, 3, 3); g.fillStyle = '#d8c080'; g.fillRect(X + 14, by - 11, 5, 3); break;
    case 'seesaw': { const tl = Math.sin(t * 1.5 + x) * 4; soft(g, X + 24, by - 1, 20, 2); g.fillStyle = INK; g.fillRect(X + 21, by - 9, 6, 9); g.fillStyle = '#5a5e68'; g.fillRect(X + 22, by - 8, 4, 8);
      g.save(); g.translate(X + 24, by - 10); g.rotate(tl / 20); g.fillStyle = INK; g.fillRect(-22, -2, 44, 4); g.fillStyle = '#3a8ad8'; g.fillRect(-21, -1, 42, 2); g.fillStyle = INK; g.fillRect(-19, -7, 2, 6); g.fillRect(17, -7, 2, 6); g.restore(); break }
    case 'picnic': soft(g, X + 16, by - 1, 15, 3); g.fillStyle = INK; g.fillRect(X + 1, by - 6, 30, 3); g.fillRect(X + 3, by - 14, 26, 6); g.fillStyle = '#c8865a'; g.fillRect(X + 2, by - 5, 28, 1); g.fillStyle = '#e8413a'; g.fillRect(X + 4, by - 13, 24, 4); for (let k = 0; k < 6; k++) { g.fillStyle = '#f4efe4'; g.fillRect(X + 4 + k * 4, by - 13 + (k & 1) * 2, 2, 2) } g.fillStyle = INK; for (const a of [6, 24]) g.fillRect(X + a, by - 8, 2, 8); break;
    case 'busstop': { soft(g, X + 16, by - 1, 15, 3); g.fillStyle = INK; g.fillRect(X + 2, by - 34, 2, 34); g.fillRect(X + 28, by - 34, 2, 34); g.fillRect(X, by - 36, 32, 4); g.fillStyle = '#3a8ad8'; g.fillRect(X + 1, by - 35, 30, 2);
      g.fillStyle = 'rgba(180,220,240,.45)'; g.fillRect(X + 4, by - 32, 24, 18); g.fillStyle = INK; g.fillRect(X + 5, by - 9, 22, 3); g.fillStyle = '#8a5a34'; g.fillRect(X + 6, by - 8, 20, 1); g.fillStyle = INK; g.fillRect(X + 7, by - 6, 1, 6); g.fillRect(X + 24, by - 6, 1, 6);
      g.fillStyle = INK; g.fillRect(X + 9, by - 28, 14, 10); g.fillStyle = '#f2c94c'; g.fillRect(X + 10, by - 27, 12, 8); M().ptxt(g, 'BUS', X + 16, by - 26, INK); break }
  }
}
function label(o) {
  if (o.t === 'fuse') { const f = R.fuses[o.k]; return ['Fuse Box', f.done ? '✓' : R.fz === o.k ? `${Math.floor(f.p * 100)}%` : R.power ? 'Charge' : 'Power', 30, !R.power] }
  if (o.t === 'ice') { const I = R.ice; return ['Ice Cream Truck', I.t > 0 ? 'ON' : I.cd > 0 ? `${Math.ceil(I.cd)}s` : ICE.cost, 52] }
  return null;
}
function drawWorld() { }

// ---------- Major Meltdown's look ----------
const SUIT = new WeakMap();
function suitTint(c) { let w = SUIT.get(c); if (!w) { w = tintCanvas(c, [.75, 1.15, .7], [20, 40, 10]); SUIT.set(c, w) } return w }
function suitGear(g, z, X, Y) {
  const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }, pu = .5 + .5 * Math.sin(GT * 5);
  g.fillStyle = `rgba(124,240,124,${.12 + .12 * pu})`; g.beginPath(); g.ellipse(X, Y - 1, 12, 4, 0, 0, TAU); g.fill();
  // a cracked yellow hood with a round visor, air tank on the back, a radiation badge
  const t = (z.ht !== undefined ? z.ht + 19 : 2);
  Q(INK, -7, -21 + t, 14, 11); Q('#f2c94c', -6, -20 + t, 12, 9); Q('#ffe08a', -6, -20 + t, 3, 9);
  if (z.dir !== 'n') { Q(INK, -4, -17 + t, 8, 6); Q(`rgba(124,240,124,${.6 + .4 * pu})`, -3, -16 + t, 6, 4); Q('#e8fff0', -3, -16 + t, 2, 1); Q(INK, 2, -20 + t, 1, 3) }
  Q(INK, -5, -10, 10, 8); Q('#f2c94c', -4, -9, 8, 6); Q('#d8a83a', -4, -4, 8, 1);
  if (z.dir !== 'n') { Q(INK, -2, -8, 4, 4); Q('#f2c94c', -1, -7, 2, 2); Q(INK, -1, -7, 1, 1) } else { Q(INK, -4, -11, 8, 9); Q('#8a909c', -3, -10, 6, 7); Q('#c8ccd2', -3, -10, 2, 7) }
  if (Math.random() < .2 && !z.dead) parts.push({ x: z.x + rnd(-.5, .5), y: z.y - rnd(0, .3), z: rnd(.8, 1.6), vx: 0, vy: 0, vz: rnd(.5, 1.2), col: pick(['#7cf07c', '#c8ff6a']), life: rnd(.4, .8) });
}

function makeArt() { }
Object.assign(sfx, {
  siren: () => { for (let k = 0; k < 3; k++) tone(500, .5, 'sawtooth', .025, k * .55, 900) },
  hatch: () => { tone(80, 2, 'sawtooth', .05, 0, 50); noise(2, .03, 400) },
  jingle: () => { [659, 784, 880, 784, 659, 587, 659, 523].forEach((f, i) => tone(f, .22, 'square', .028, i * .26)) },
  pop: sfx.pop || (() => { tone(900, .06, 'square', .04, 0, 300); noise(.06, .05, 2500) }),
  chime: sfx.chime || (() => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, .5, 'sine', .05, i * .2)) }),
});

MAPS.acres = { W: AW, H: AH, papMul: 2, name: 'Atomic Acres', bestKey: 'mlz_best_acres', tip: 'You start in the back yard. Buy your way through the Mint House to the cul-de-sac. The power is in the diner kitchen. Then charge the three fuse boxes in the houses to open the shelter and its Upgrade Anvil.',
  gen, zone, spawn, update, nextRound, died, targetAt, act, bulletEnd, drawGround, lights, drawObj, label, drawWorld, fieldTarget,
  dbg: () => ({ A, HOUSE, spawnBoss, spawnAt }) };
})();
