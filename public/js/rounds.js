// My Little Zombieland — TOWN ROUNDS: an endless round-based mode in a walled town.
// Zombies tear boards off the windows to get in; you earn points for every hit, kill and board you put back,
// and spend them on doors, wall guns, the Mystery Box and perk machines.
'use strict';
let GM = 'camp';            // which mode is running: 'camp' or 'rounds'
let R = null;               // everything about the current rounds game
let aHeld = false;          // is the big button / space held down (for automatic fire and rebuilding)
const BEST_KEY = 'mlz_best_round', LOOK_KEY = 'mlz_look';
// extra Town Rounds maps register themselves here with hooks (gen, update, spawn, draw…)
const MAPS = {};
const curMap = () => (GM === 'rounds' && R && MAPS[R.map]) || null;
const bestKey = m => m === 'bay' ? 'mlz_best_bay' : MAPS[m] ? MAPS[m].bestKey : BEST_KEY;

// ---------- weapons ----------
// dmg per bullet, rate = seconds between shots, rel = reload seconds, rng = range in tiles
const GUNS = {
  pistol: { n: 'Pistol', mag: 8, res: 48, dmg: 2, rate: .17, rel: 1.1, rng: 7.5, snd: 'pistol', wall: 400, unlock: 1 },
  shotgun: { n: 'Double-Barrel', mag: 2, res: 30, dmg: 4, pel: 3, rate: .3, rel: 1.5, rng: 4.5, snd: 'shotgun', wall: 500, unlock: 1 },
  smg: { n: 'Tommy Gun', mag: 30, res: 180, dmg: 2, rate: .065, rel: 1.6, rng: 7, auto: 1, snd: 'smg', wall: 1000, unlock: 3 },
  rifle: { n: 'Lever Rifle', mag: 8, res: 64, dmg: 7, pierce: 3, rate: .27, rel: 1.7, rng: 11, snd: 'rifle', wall: 1250, unlock: 5 },
  lmg: { n: 'Big Bertha', mag: 75, res: 300, dmg: 3, rate: .07, rel: 2.6, rng: 8.5, auto: 1, snd: 'smg' },
  zapper: { n: 'Zapper', mag: 4, res: 24, dmg: 16, chain: 5, rate: .36, rel: 1.8, rng: 8, snd: 'zap', wonder: 1 },
  revolver: { n: 'Six-Shooter', mag: 6, res: 42, dmg: 5, rate: .25, rel: 1.5, rng: 9, snd: 'revolver' },
  pump: { n: 'Pump Shotgun', mag: 6, res: 42, dmg: 4, pel: 5, rate: .38, rel: 2, rng: 5, snd: 'shotgun' },
  crossbow: { n: 'Crossbow', mag: 1, res: 30, dmg: 15, pierce: 6, rate: .2, rel: .7, rng: 12, snd: 'bow', bolt: 1 },
  flamer: { n: 'Torch Spitter', mag: 80, res: 240, dmg: 1.5, flame: 1, rate: .07, rel: 2.4, rng: 3.6, auto: 1, snd: 'flame' },
  boomtube: { n: 'Boom Tube', mag: 1, res: 16, dmg: 26, boom: 1.9, rate: .28, rel: 1.3, rng: 10, snd: 'boom' },
  ranger: { n: 'Ranger AR', mag: 30, res: 210, dmg: 3, rate: .085, rel: 1.6, rng: 9, auto: 1, snd: 'ar' },
  warhawk: { n: 'Warhawk', mag: 25, res: 175, dmg: 5, pierce: 2, rate: .11, rel: 1.9, rng: 10, auto: 1, snd: 'ar2' },
  burst: { n: 'Burst Rifle', mag: 24, res: 144, dmg: 3, burst: 3, rate: .26, rel: 1.7, rng: 9, snd: 'pistol' },
  sniper: { n: 'Long Tom', mag: 5, res: 30, dmg: 30, pierce: 10, rate: .55, rel: 2.2, rng: 16, snd: 'rifle' },
  minigun: { n: 'Grinder', mag: 150, res: 450, dmg: 2, rate: .04, rel: 3, rng: 8, auto: 1, snd: 'smg' },
  raygun: { n: 'Ray Blaster', mag: 20, res: 160, dmg: 12, boom: .9, ray: 1, rate: .22, rel: 1.8, rng: 11, snd: 'ray' },
  frost: { n: 'Frost Blower', mag: 80, res: 240, dmg: .9, flame: 1, frost: 1, rate: .07, rel: 2.4, rng: 3.8, auto: 1, snd: 'flame' },
  nailgun: { n: 'Nail Gun', mag: 40, res: 240, dmg: 2.5, pierce: 2, rate: .08, rel: 1.5, rng: 7, auto: 1, snd: 'nail' },
  blunder: { n: 'Blunderbuss', mag: 1, res: 24, dmg: 3, pel: 9, rate: .2, rel: 1.1, rng: 4, snd: 'shotgun' },
};
// melee you can buy off a wall: replaces your bat
const MELEE = { machete: { n: 'Machete', wall: 1500, unlock: 3 } };
// the Upgrade Anvil: each gun can be upgraded twice
const UPG = { ranger: 'Ranger Elite', warhawk: 'Thunderhawk', burst: 'Triple Threat', sniper: 'Eagle Eye', minigun: 'Meat Grinder', raygun: 'Ray Blaster X', frost: 'Blizzard', nailgun: 'Nail Storm', blunder: 'Big Bang', pistol: 'Peacemaker', shotgun: 'Double Trouble', revolver: 'Hand Cannon', smg: 'Typewriter', rifle: 'Thunder Lever', pump: 'Boomstick', lmg: 'Bertha Deluxe', crossbow: 'Heartseeker', flamer: "Dragon's Breath", boomtube: 'Doom Tube', zapper: 'Mega Zapper' };
const LVL = [null, { dm: 1, mm: 1 }, { dm: 2.2, mm: 1.5 }, { dm: 3.6, mm: 2 }], PAP_COST = [0, 5000, 8000];
const papCost = lv => Math.round(PAP_COST[lv] * ((curMap() && curMap().papMul) || 1));   // some maps charge more at the anvil
const gMag = s => Math.ceil(GUNS[s.id].mag * LVL[s.lv || 1].mm * (s.cmm || 1)), gRes = s => Math.ceil(GUNS[s.id].res * LVL[s.lv || 1].mm * (s.cmm || 1) * (s.crs || 1));
const gName = s => (s.lv || 1) === 1 ? GUNS[s.id].n : UPG[s.id] + ((s.lv || 1) === 3 ? ' ★' : '');
// what the Mystery Box can give: every gun can show up in any round (the strongest ones are a bit rarer)
function boxPool() {
  return ['shotgun', 'revolver', 'smg', 'nailgun', 'blunder', 'burst', 'revolver', 'nailgun',
    'rifle', 'pump', 'crossbow', 'lmg', 'sniper', 'burst', 'pump', 'raygun', 'ranger', 'ranger',
    'warhawk', 'warhawk', 'flamer', 'boomtube', 'zapper', 'minigun', 'raygun', 'frost', 'sniper', 'lmg'];
}
ITEMS.machete = { n: 'Machete', icon: 'ic_machete', tool: 'bat', d: 'Hits much harder and swings faster than the bat.' };
for (const k in GUNS) ITEMS[k] = { n: GUNS[k].n, icon: 'ic_' + k, gun: k, d: '' };
const BOX_POOL = ['ranger', 'warhawk', 'burst', 'sniper', 'minigun', 'raygun', 'frost', 'nailgun', 'blunder', 'shotgun', 'smg', 'rifle', 'lmg', 'zapper', 'revolver', 'pump', 'crossbow', 'crossbow', 'flamer', 'flamer', 'boomtube', 'boomtube', 'lmg'];
const PERKS = {
  tough: { n: 'Tough Tonic', cost: 2500, col: ['#c8321e', '#ff8a6a'], d: 'Take twice as many hits.' },
  quick: { n: 'Quick Cola', cost: 3000, col: ['#2a8a3a', '#8af09a'], d: 'Reload twice as fast.' },
  fizz: { n: 'Double Fizz', cost: 2000, col: ['#d89a1a', '#ffe08a'], d: 'Shoot faster and hit harder.' },
  second: { n: 'Second Wind', cost: 500, col: ['#2a5ac8', '#8ab8ff'], d: 'Get back up once when you go down. Works without power.' },
};
// taking one of these out of the Mystery Box makes it fly to another spot
const BOX_MOVERS = ['zapper', 'raygun', 'minigun', 'boomtube'];
const POWERUPS = { ammo: 'Max Ammo!', insta: 'Insta-Kill!', double: 'Double Points!', nuke: 'Kaboom!', carpenter: 'Carpenter!' };
const ZONES = { square: 'Town Square', market: 'Market Street', inn: 'Old Inn', yard: 'Smithy Yard' };

// ---------- the town ----------
Object.assign(OBJ, {
  junk: { solid: 1 }, wave: { solid: 1 }, pap: { solid: 1 }, slamp: { solid: 1 }, rwall: { solid: 1 }, win: { solid: 1, wall: 6 }, door: { solid: 1 }, bld: { solid: 1 }, perk: { solid: 1 }, box: { solid: 1 }, power: { solid: 1 }, stall: { solid: 1 }, well: { solid: 1 },
});
function genTown() {
  const g = World.ground = new Uint8Array(W * H).fill(GRASS), o = World.objs = new Array(W * H).fill(null);
  World.soil = {}; if (!World.CAMP0) World.CAMP0 = World.CAMP; World.CAMP = { x0: -99, y0: -99, x1: -98, y1: -98 };
  const put = (x, y, ob) => { o[idx(x, y)] = ob };
  // border woods, then a 2-tile ring of open ground outside the town walls where zombies gather
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, y, W - 1 - x, H - 1 - y); if (e < 2) put(x, y, { t: 'wild', k: pick(['oak', 'tree2']), v: ri(0, 3) }); else if (e < 4 && Math.random() < .12) g[idx(x, y)] = DIRT }
  // streets
  for (let x = 5; x <= 42; x++) for (const y of [27, 28, 12, 13]) g[idx(x, y)] = DIRT;
  for (let y = 5; y <= 34; y++) for (const x of [15, 16, 34, 35]) g[idx(x, y)] = DIRT;
  for (let y = 23; y <= 32; y++) for (let x = 11; x <= 20; x++) if (Math.hypot(x - 15.5, y - 27.5) < 4.6) g[idx(x, y)] = DIRT;   // the square
  // walls: outer ring and the lines between areas
  for (let x = 4; x <= 43; x++) { put(x, 4, { t: 'rwall' }); put(x, 35, { t: 'rwall' }); put(x, 19, { t: 'rwall' }) }
  for (let y = 4; y <= 35; y++) { put(4, y, { t: 'rwall' }); put(43, y, { t: 'rwall' }); put(27, y, { t: 'rwall' }) }
  // doors you buy, two tiles wide
  const door = (cells, cost, to, id) => cells.forEach(([x, y]) => put(x, y, { t: 'door', cost, to, id }));
  door([[27, 26], [27, 27]], 750, 'market', 'd1');
  door([[15, 19], [16, 19]], 1000, 'inn', 'd2');
  door([[34, 19], [35, 19]], 1000, 'yard', 'd3');
  door([[27, 11], [27, 12]], 1250, 'yard', 'd4');
  // boarded windows on the outside walls; the zone says which area they belong to
  const win = (x, y, zone, ox, oy) => put(x, y, { t: 'win', hp: 6, zone, ox, oy });
  win(10, 35, 'square', 0, 1); win(21, 35, 'square', 0, 1); win(4, 30, 'square', -1, 0); win(4, 23, 'square', -1, 0);
  win(32, 35, 'market', 0, 1); win(43, 24, 'market', 1, 0); win(43, 31, 'market', 1, 0);
  win(4, 9, 'inn', -1, 0); win(13, 4, 'inn', 0, -1); win(22, 4, 'inn', 0, -1);
  win(31, 4, 'yard', 0, -1); win(40, 4, 'yard', 0, -1); win(43, 14, 'yard', 1, 0);
  // wall guns (chalk drawings on the wall)
  o[idx(27, 31)].buy = 'shotgun'; o[idx(16, 35)].buy = 'pistol'; o[idx(39, 35)].buy = 'smg'; o[idx(4, 15)].buy = 'rifle'; 
  o[idx(29, 35)].buy = 'machete';
  o[idx(18, 4)] = { t: 'power' };
  // buildings (solid; owner tile is the bottom-left)
  const bld = (k, x0, yb) => { const s = AT[k][0], w = Math.ceil(s.width / 16), hs = Math.max(2, Math.round(s.height / 16 * .55)); for (let y = yb - hs + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) put(x, y, (x === x0 && y === yb) ? { t: 'bld', k, w } : { t: 'part', ox: x0, oy: yb }) };
  bld('bld_houseA', 6, 23); bld('bld_houseD', 20, 23); bld('bld_houseF', 6, 34);
  bld('bld_inn', 7, 10); bld('bld_houseE', 21, 10); bld('bld_houseC', 7, 17);
  bld('bld_smithy', 37, 10); bld('bld_houseB', 29, 9);
  bld('bld_houseD', 29, 31);
  const stall = (k, x0, yb) => { for (let x = x0; x < x0 + 3; x++) for (const y of [yb - 1, yb]) put(x, y, (x === x0 && y === yb) ? { t: 'bld', k, w: 3 } : { t: 'part', ox: x0, oy: yb }) };
  stall('stall_red', 29, 23); stall('stall_blue', 37, 23); stall('stall_green', 37, 31);
  put(15, 26, { t: 'well' });
  // perk machines, the Mystery Box spots, lamps
  put(25, 21, { t: 'perk', k: 'second' }); put(41, 21, { t: 'perk', k: 'quick' }); put(25, 6, { t: 'perk', k: 'tough' }); put(30, 17, { t: 'perk', k: 'fizz' });
  R.boxSpots = [[12, 33], [30, 33], [41, 17], [22, 15]]; R.boxAt = ri(1, 3); placeBox();   // starts somewhere other than the Town Square
  put(39, 15, { t: 'pap' });
  // street lamps along the roads: dark until the power comes on
  for (const x of [8, 21, 31, 40]) for (const y of [26, 29, 11, 14]) if (!o[idx(x, y)]) put(x, y, { t: 'slamp' });
  for (const y of [7, 23, 32]) for (const x of [14, 17, 33, 36]) if (!o[idx(x, y)]) put(x, y, { t: 'slamp' });
  for (const [x, y] of [[5, 20], [26, 20], [5, 34], [26, 34], [28, 20], [42, 20], [28, 34], [42, 34], [5, 5], [26, 5], [5, 18], [26, 18], [28, 5], [42, 5], [28, 18], [42, 18], [12, 26], [19, 29]]) if (!o[idx(x, y)]) put(x, y, { t: 'torch' });
  // a few bushes and bits of junk inside so it doesn't look empty
  for (let k = 0; k < 40; k++) { const x = ri(5, 42), y = ri(5, 34); if (!o[idx(x, y)] && g[idx(x, y)] === GRASS && x !== 27 && y !== 19) put(x, y, Math.random() < .6 ? { t: 'grass', v: ri(0, 7) } : { t: 'deco', v: ri(0, 7) }) }
  addObstacles();
}
// clusters of junk all over town: wrecked carts, crate piles, barrels, boulders, stumps, bushes.
// Each piece is only kept if everything important can still be reached from the start.
function addObstacles() {
  const o = World.objs, keep = new Set(), must = [];
  const near = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (inb(xx, yy)) keep.add(idx(xx, yy)) };
  o.forEach((q, i) => { if (!q) return; const x = i % W, y = (i / W) | 0;
    if (q.t === 'door' || q.t === 'win' || q.t === 'perk' || q.t === 'power' || q.t === 'pap' || (q.t === 'rwall' && q.buy)) { near(x, y, 1); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (inb(nx, ny) && nx > 4 && nx < 43 && ny > 4 && ny < 35 && !World.solid(nx, ny)) must.push(idx(nx, ny)) } } });
  for (const [x, y] of R.boxSpots) { near(x, y, 1); must.push(idx(x, y + 1)) }
  near(15, 24, 2); near(15, 26, 1);
  const start = idx(15, 24);
  const ok = () => {   // can you walk from the start to every important spot? (doors count as open)
    const seen = new Uint8Array(W * H), q = [start]; seen[start] = 1;
    while (q.length) { const i = q.pop(), x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const ni = idx(nx, ny); if (seen[ni]) continue; const ob = o[ni]; if (ob && ob.t !== 'door' && OBJ[ob.t] && OBJ[ob.t].solid) continue; if (World.ground[ni] === WATER) continue; seen[ni] = 1; q.push(ni) } }
    return must.every(i => seen[i]);
  };
  const kinds = ['crate', 'crate', 'barrel', 'barrel', 'boulder', 'stump', 'minecart', 'bush', 'barrel'];
  let placed = 0;
  for (let tries = 0; tries < 400 && placed < 70; tries++) {
    const cx = ri(6, 41), cy = ri(6, 33); if (cx === 27 || cy === 19) continue;
    const zone = zoneAt(cx, cy), n = ri(1, 4), k0 = pick(kinds);
    for (let j = 0; j < n; j++) {
      const x = cx + ri(-1, 1), y = cy + ri(-1, 1), i = idx(x, y);
      if (x <= 4 || x >= 43 || y <= 4 || y >= 35 || x === 27 || y === 19 || zoneAt(x, y) !== zone || keep.has(i)) continue;
      if (o[i] && !['grass', 'deco'].includes(o[i].t)) continue;
      const before = o[i]; o[i] = { t: 'junk', k: j && Math.random() < .5 ? pick(kinds) : k0 };
      if (ok()) placed++; else o[i] = before;
    }
  }
}
function boxFlyAway(msg) {
  const b = R.box, [x, y] = R.boxSpots[R.boxAt]; R.boxGone = true; poof(x + .5, y + .5); sfx.teddy(); World.place(x, y, null); FF.dirty = 1; toast(msg);
  setTimeout(() => { if (!R) return; let k; do { k = ri(0, R.boxSpots.length - 1) } while (k === R.boxAt); R.boxAt = k; R.boxGone = false; b.uses = 0; placeBox() }, 4000);
}
function placeBox() { for (const [x, y] of R.boxSpots) if (World.get(x, y) && World.get(x, y).t === 'box') World.place(x, y, null); const [x, y] = R.boxSpots[R.boxAt]; World.place(x, y, { t: 'box' }); FF.dirty = 1 }
const zoneAt = (x, y) => x < 27 ? (y > 19 ? 'square' : 'inn') : (y > 19 ? 'market' : 'yard');

// ---------- new art: guns, perk machines, power-up icons ----------
function makeRoundsArt() {
  const mk = (k, f) => { const c = mkc(16, 16), g = c.getContext('2d'), P = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h) }; f(P); AT[k] = [c] };
  const M = '#5a5e68', ML = '#8a909c', WDk = '#7a4a2a', WDl = '#b07848';
  mk('ic_pistol', P => { P(INK, 3, 4, 11, 5); P(INK, 4, 8, 4, 6); P(M, 4, 5, 9, 3); P(ML, 4, 5, 9, 1); P(WDk, 5, 8, 2, 5); P(WDl, 5, 8, 1, 5); P(INK, 8, 8, 2, 2) });
  mk('ic_shotgun', P => { P(INK, 0, 5, 16, 4); P(INK, 0, 7, 6, 5); P(M, 6, 6, 10, 1); P(ML, 6, 6, 10, 1); P(M, 6, 7, 10, 1); P(WDk, 1, 8, 5, 3); P(WDl, 1, 8, 5, 1); P(WDk, 5, 6, 3, 2) });
  mk('ic_smg', P => { P(INK, 1, 4, 15, 5); P(INK, 6, 8, 3, 6); P(INK, 1, 7, 4, 4); P(M, 5, 5, 10, 2); P(ML, 5, 5, 10, 1); P(M, 7, 9, 1, 4); P(WDk, 2, 8, 2, 2); P(WDk, 9, 7, 4, 1); P(INK, 10, 8, 4, 4); P(M, 11, 9, 2, 2) });
  mk('ic_rifle', P => { P(INK, 0, 5, 16, 4); P(INK, 0, 7, 5, 4); P(M, 7, 6, 9, 1); P(WDk, 1, 7, 6, 2); P(WDl, 1, 7, 6, 1); P(ML, 7, 6, 4, 1); P(INK, 6, 9, 3, 2); P(INK, 9, 3, 4, 2) });
  mk('ic_lmg', P => { P(INK, 0, 4, 16, 6); P(INK, 3, 9, 6, 4); P(M, 5, 5, 11, 3); P(ML, 5, 5, 11, 1); P(WDk, 1, 6, 3, 3); P('#6a5a2a', 4, 10, 4, 2); P('#d8b84a', 4, 10, 4, 1); P(INK, 13, 9, 1, 4); P(INK, 15, 9, 1, 4) });
  mk('ic_zapper', P => { P(INK, 2, 4, 12, 7); P(INK, 3, 10, 4, 5); P('#3a6a9a', 3, 5, 10, 5); P('#6ac8f0', 3, 5, 10, 1); P('#b8f0ff', 11, 6, 3, 3); P('#ffe86a', 13, 7, 2, 1); P('#2a4a6a', 4, 11, 2, 3); for (const x of [5, 8]) P('#8af0ff', x, 7, 1, 2) });
  mk('ic_revolver', P => { P(INK, 2, 4, 12, 5); P(INK, 3, 8, 4, 6); P(M, 3, 5, 10, 2); P(ML, 3, 5, 10, 1); P(INK, 6, 4, 5, 6); P('#a8aeb6', 7, 5, 3, 4); P(INK, 8, 6, 1, 2); P(WDk, 4, 9, 2, 4); P(WDl, 4, 9, 1, 4) });
  mk('ic_pump', P => { P(INK, 0, 5, 16, 4); P(INK, 0, 7, 5, 5); P(M, 5, 6, 11, 1); P(ML, 5, 6, 11, 1); P(WDk, 1, 8, 4, 3); P(WDl, 1, 8, 4, 1); P(INK, 8, 8, 5, 3); P(WDl, 9, 9, 3, 1) });
  mk('ic_crossbow', P => { P(INK, 2, 7, 13, 3); P(WDk, 3, 8, 11, 1); P(INK, 10, 2, 3, 12); P(WDl, 11, 3, 1, 10); P('#d8d0c0', 9, 3, 1, 10); P(INK, 3, 9, 3, 4); P(WDk, 4, 10, 1, 2); P('#c8ccd2', 13, 8, 3, 1) });
  mk('ic_flamer', P => { P(INK, 2, 5, 12, 5); P('#8a3a2a', 3, 6, 10, 3); P('#c85a3a', 3, 6, 10, 1); P(INK, 3, 9, 4, 5); P('#6a6e78', 4, 10, 2, 3); P('#ffb03a', 14, 6, 2, 3); P('#ffe86a', 15, 7, 1, 1); P(INK, 7, 2, 4, 4); P('#c8321e', 8, 3, 2, 2) });
  mk('ic_boomtube', P => { P(INK, 1, 5, 14, 6); P('#4a5a3a', 2, 6, 12, 4); P('#6a7a4a', 2, 6, 12, 1); P(INK, 5, 10, 3, 4); P('#3a3a44', 6, 10, 1, 3); P('#ffb03a', 13, 7, 1, 2); P(INK, 8, 3, 3, 3) });
  mk('ic_ranger', P => { P(INK, 0, 5, 16, 4); P(INK, 0, 6, 4, 5); P('#3a3e48', 1, 7, 2, 3); P('#5a6a4a', 4, 6, 9, 2); P('#8a9a6a', 4, 6, 9, 1); P(M, 13, 6, 3, 1); P(INK, 6, 8, 4, 6); P('#3a3e48', 7, 8, 2, 4); P('#3a3e48', 8, 12, 2, 1); P(INK, 11, 8, 2, 4); P(INK, 9, 3, 3, 2) });
  mk('ic_warhawk', P => { P(INK, 0, 5, 16, 5); P(INK, 0, 6, 4, 6); P('#a8865a', 1, 7, 2, 4); P('#2e3238', 4, 6, 10, 3); P('#6a6e78', 4, 6, 10, 1); P(M, 14, 7, 2, 1); P(INK, 6, 9, 4, 6); P('#a8865a', 7, 9, 2, 4); P('#a8865a', 8, 13, 2, 1); P(INK, 11, 9, 2, 3); P(INK, 8, 3, 5, 3); P('#2e3238', 9, 4, 3, 1); P('#ef5a3c', 12, 4, 1, 1) });
  mk('ic_burst', P => { P(INK, 0, 5, 16, 4); P(INK, 2, 8, 4, 5); P(INK, 8, 8, 3, 5); P(M, 5, 6, 11, 2); P(ML, 5, 6, 11, 1); P('#3a3e48', 1, 6, 4, 3); P(M, 9, 9, 1, 3); for (const x of [6, 9, 12]) P('#f2c94c', x, 7, 1, 1) });
  mk('ic_sniper', P => { P(INK, 0, 6, 16, 3); P(INK, 0, 7, 5, 5); P(M, 6, 7, 10, 1); P(WDk, 1, 8, 5, 3); P(WDl, 1, 8, 5, 1); P(INK, 5, 3, 7, 3); P('#2a2e38', 6, 4, 5, 1); P('#8ad0ff', 11, 4, 1, 1); P(INK, 7, 9, 2, 3) });
  mk('ic_minigun', P => { P(INK, 3, 3, 13, 9); P(M, 9, 4, 7, 1); P(M, 9, 6, 7, 1); P(M, 9, 8, 7, 1); P(ML, 9, 4, 7, 1); P('#3a3e48', 4, 4, 5, 7); P('#6a6e78', 4, 4, 5, 1); P(INK, 5, 11, 3, 3); P('#d8a83a', 1, 6, 3, 5) });
  mk('ic_raygun', P => { P(INK, 2, 4, 11, 7); P('#c8321e', 3, 5, 6, 5); P('#ff8a6a', 3, 5, 6, 1); P('#c8ccd2', 9, 6, 3, 3); P(INK, 12, 5, 4, 5); P('#7cf07c', 13, 6, 2, 3); P(INK, 4, 10, 3, 5); P('#8a909c', 5, 10, 1, 4) });
  mk('ic_frost', P => { P(INK, 2, 5, 12, 5); P('#3a7ac8', 3, 6, 10, 3); P('#8ad0ff', 3, 6, 10, 1); P(INK, 3, 9, 4, 5); P('#6a6e78', 4, 10, 2, 3); P('#c8f0ff', 14, 6, 2, 3); P('#ffffff', 15, 7, 1, 1); P(INK, 7, 2, 4, 4); P('#8ad0ff', 8, 3, 2, 2) });
  mk('ic_nailgun', P => { P(INK, 2, 3, 12, 7); P('#f2c94c', 3, 4, 10, 5); P('#ffe08a', 3, 4, 10, 1); P(INK, 13, 5, 3, 3); P('#8a909c', 14, 6, 2, 1); P(INK, 5, 9, 5, 6); P('#3a3a44', 6, 9, 3, 5); P('#c8ccd2', 10, 10, 2, 1) });
  mk('ic_blunder', P => { P(INK, 0, 6, 13, 4); P(INK, 11, 3, 5, 10); P('#c88a3a', 12, 4, 3, 8); P('#e8b86a', 12, 4, 1, 8); P('#b07848', 4, 7, 8, 2); P(WDk, 1, 7, 4, 3); P(INK, 1, 9, 4, 4); P(WDk, 2, 10, 2, 2) });
  mk('ic_machete', P => { for (let i = 0; i < 9; i++) { P(INK, 5 + i, 10 - i, 3, 3); P('#d8dce0', 6 + i, 10 - i, 1, 1); P('#9aa0a8', 6 + i, 11 - i, 1, 1) } P(INK, 1, 11, 6, 4); P('#3a3a44', 2, 12, 4, 2); P('#c8321e', 2, 12, 1, 2) });
  // power-up icons
  mk('pw_ammo', P => { P(INK, 3, 5, 10, 9); P('#5a7a3a', 4, 6, 8, 7); P('#8aaa5a', 4, 6, 8, 1); for (const x of [5, 8, 11]) { P('#d8a83a', x - 1, 2, 2, 4); P('#ffe08a', x - 1, 2, 1, 1) } });
  mk('pw_insta', P => { P(INK, 3, 2, 10, 10); P('#f4efe4', 4, 3, 8, 8); P(INK, 5, 6, 2, 2); P(INK, 9, 6, 2, 2); P(INK, 7, 9, 2, 1); P(INK, 5, 12, 6, 2); P('#f4efe4', 6, 12, 1, 2); P('#f4efe4', 9, 12, 1, 2) });
  mk('pw_double', P => { P(INK, 1, 3, 14, 10); P('#f2c94c', 2, 4, 12, 8); P(INK, 3, 6, 1, 1); P(INK, 4, 7, 1, 1); P(INK, 5, 8, 1, 1); P(INK, 5, 6, 1, 1); P(INK, 3, 8, 1, 1); P(INK, 8, 5, 4, 1); P(INK, 11, 6, 1, 2); P(INK, 8, 8, 4, 1); P(INK, 8, 9, 1, 1); P(INK, 8, 10, 4, 1) });
  mk('pw_nuke', P => { P(INK, 3, 4, 10, 10); P('#3a3a44', 4, 5, 8, 8); P('#6a6a78', 5, 6, 3, 2); P(INK, 9, 1, 2, 4); P('#ffb03a', 11, 0, 2, 2); P('#ffe86a', 12, 0, 1, 1) });
  mk('pw_carpenter', P => { P(INK, 2, 2, 10, 5); P('#8a909c', 3, 3, 8, 3); P('#c8ccd2', 3, 3, 8, 1); P(INK, 6, 6, 4, 9); P('#b07848', 7, 6, 2, 8) });
  for (const id of Object.keys(GUNS)) { const base = AT['ic_' + id][0], c = mkc(16, 16), g = c.getContext('2d'); g.drawImage(tintCanvas(base, [.85, .6, 1.25], [30, 0, 40]), 0, 0); g.fillStyle = '#ffe86a'; g.fillRect(13, 1, 1, 3); g.fillRect(12, 2, 3, 1); g.fillStyle = '#fff'; g.fillRect(2, 12, 1, 1); AT['ic_' + id + '_up'] = [c] }
  mk('ic_points', P => { P(INK, 3, 3, 10, 10); P('#f2c94c', 4, 4, 8, 8); P('#ffe8a0', 4, 4, 8, 1); P('#b88a1a', 7, 5, 2, 6) });
}
function drawPerkMachine(g, o, x, y, t) {
  const p = PERKS[o.k], cx = x * 16 + 8, by = y * 16 + 16, on = R.power || o.k === 'second';
  const P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) };
  g.fillStyle = 'rgba(30,20,10,.3)'; g.beginPath(); g.ellipse(cx, by - 1, 8, 3, 0, 0, 7); g.fill();
  P(INK, -7, -26, 14, 26); P(p.col[0], -6, -25, 12, 24); P(p.col[1], -6, -25, 12, 1); P('rgba(0,0,0,.25)', 3, -24, 3, 23);
  P(INK, -5, -22, 10, 7); P(on ? p.col[1] : '#3a3a44', -4, -21, 8, 5);
  if (on) { P('#fff', -3 + Math.floor(t * 3) % 6, -20, 1, 3) }
  P(INK, -4, -12, 8, 6); P('#d8dce0', -3, -11, 6, 4); for (let k = 0; k < 3; k++) P(p.col[0], -2 + k * 2, -10, 1, 2);
  P(INK, -3, -4, 6, 2);
  if (R.perks[o.k]) { P('#7cf07c', 4, -27, 3, 3) }
}
function drawBox(g, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, b = R.box;
  if (!R.boxGone) {
    // the light beam over the box
    g.fillStyle = `rgba(140,200,255,${.08 + .05 * Math.sin(t * 2)})`; g.fillRect(cx - 5, by - 70, 10, 60);
    const s = BOXC || (BOXC = tintCanvas(AT.chest[0], [.55, .7, 1.2], [0, 6, 20])); g.drawImage(s, Math.round(cx - s.width / 2), by - s.height);
    if (!b.state) { g.fillStyle = INK; g.fillRect(cx - 3, by - 34 + Math.round(Math.sin(t * 3)), 7, 9); g.fillStyle = '#ffe86a'; const q = [[0, 0, 5, 1], [4, 1, 1, 2], [2, 3, 2, 1], [2, 4, 1, 1], [2, 6, 1, 1]]; for (const [a, c, w, h] of q) g.fillRect(cx - 2 + a, by - 33 + c + Math.round(Math.sin(t * 3)), w, h) }
    else {
      const id = b.state === 'roll' ? BOX_POOL[Math.floor(t * 12) % BOX_POOL.length] : b.state === 'teddy' ? null : b.gun, rise = b.state === 'roll' ? Math.min(1, b.t / 1.2) * 14 : 14;
      if (id) { const s2 = AT['ic_' + id][0]; g.drawImage(s2, Math.round(cx - 8), Math.round(by - 26 - rise)) }
      else { // a little teddy bear: the box is leaving
        const X = cx - 5, Y = by - 40; g.fillStyle = INK; g.fillRect(X, Y, 10, 12); g.fillRect(X - 1, Y - 2, 4, 4); g.fillRect(X + 7, Y - 2, 4, 4); g.fillStyle = '#b07848'; g.fillRect(X + 1, Y + 1, 8, 10); g.fillRect(X, Y - 1, 2, 2); g.fillRect(X + 8, Y - 1, 2, 2); g.fillStyle = INK; g.fillRect(X + 3, Y + 3, 1, 1); g.fillRect(X + 6, Y + 3, 1, 1); g.fillRect(X + 4, Y + 5, 2, 1);
      }
    }
  }
}
let BOXC = null;
// walls of the town: stone, with boarded windows, debris doors you can buy and chalk drawings of guns
const RW = ['rwall', 'win', 'door', 'power'];
function drawTownWall(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, sh = o.shake ? Math.round(Math.sin(t * 60) * o.shake * 5) : 0;
  const P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(cx + a + sh), Math.round(by + b), w, h) };
  const L = fenceAt(x - 1, y, ...RW), Rt = fenceAt(x + 1, y, ...RW), D = fenceAt(x, y + 1, ...RW), U = fenceAt(x, y - 1, ...RW);
  const a = L ? -8 : -6, b = Rt ? 8 : 6;
  if (o.t === 'door') {
    // a pile of debris blocking the way
    P('rgba(30,20,10,.3)', -8, -2, 16, 3);
    g.drawImage(AT.crate[0], cx - 8 + sh, by - 20); P(INK, -8, -9, 16, 3); P(WD[2], -7, -8, 14, 1); P(INK, -6, -15, 3, 12); P(WD[1], -5, -14, 1, 10);
    for (let k = 0; k < 10; k++) P(INK, -7 + k * 1.5, -14 + k, 2, 1);
    return;
  }
  P(INK, a, -12, b - a, 12); P(ST[1], a + (L ? 0 : 1), -11, b - a - (L ? 0 : 1) - (Rt ? 0 : 1), 10);
  for (const [yy, off] of [[-11, 0], [-7, 3], [-3, 0]]) { P(ST[3], a + 1, yy, b - a - 2, 1); for (let xx = a + 2 + off + ((x * 5) % 3); xx < b - 1; xx += 6) P(ST[0], xx, yy + 1, 1, 3) }
  P(INK, a, -14, b - a, 3); P(ST[2], a + 1, -13, b - a - 2, 1);
  if (D) { P(INK, -6, -2, 12, 13); P(ST[1], -5, -2, 10, 12); P(ST[3], -5, -2, 10, 1); P(ST[0], -5, 4, 10, 1) }
  if (U && !L && !Rt) { P(INK, -6, -16, 12, 4); P(ST[1], -5, -16, 10, 3) }
  if (o.t === 'win') {
    // window frame with boards
    P(INK, -6, -13, 12, 12); P('#1a1418', -5, -12, 10, 10); P(WD[0], -6, -13, 12, 1); P(WD[0], -6, -2, 12, 1);
    for (let k = 0; k < o.hp; k++) { const yy = -12 + k * 1.6 + (k % 2 ? 0 : .5), tilt = (k % 2 ? 1 : -1); P(INK, -6, Math.round(yy), 12, 2); P(k % 2 ? WD[2] : WD[1], -5, Math.round(yy), 10, 1); void tilt }
  }
  if (o.t === 'power') {
    P(INK, -5, -13, 10, 10); P('#6a6e78', -4, -12, 8, 8); P(R.power ? '#7cf07c' : '#ef5a3c', 2, -11, 2, 2);
    P(INK, -2, R.power ? -18 : -9, 2, 8); P('#c8ccd2', -1, R.power ? -17 : -8, 1, 6); P('#c8321e', -2, R.power ? -19 : -3, 3, 2);
  }
  if (o.buy) {   // a lit-up board on the wall with the weapon on it
    const it = GUNS[o.buy] || MELEE[o.buy], locked = R && !R.range && Math.max(1, R.round) < (it.unlock || 1), pulse = .5 + .5 * Math.sin(t * 3 + x);
    if (!locked) { g.fillStyle = `rgba(255,220,120,${.18 + .17 * pulse})`; g.fillRect(cx - 11, by - 20, 22, 18) }
    P(INK, -10, -19, 20, 16); P(locked ? '#5a4a3a' : '#f2c94c', -9, -18, 18, 14); P(locked ? '#3a2e24' : '#7a4a2a', -8, -17, 16, 12);
    g.globalAlpha = locked ? .35 : 1; g.drawImage(AT['ic_' + o.buy][0], cx - 8, by - 19); g.globalAlpha = 1;
    if (locked) { P(INK, -3, -11, 6, 6); P('#c8ccd2', -2, -10, 4, 4); P(INK, -2, -14, 4, 4); P('#c8ccd2', -1, -13, 2, 3); P(INK, 0, -9, 1, 2) }
  }
}

// ---------- SHOOTING RANGE: try every weapon for free ----------
const RANGE_GUNS = ['pistol', 'shotgun', 'revolver', 'pump', 'blunder', 'smg', 'nailgun', 'ranger', 'warhawk', 'burst', 'rifle', 'sniper', 'crossbow', 'lmg', 'minigun', 'flamer', 'frost', 'boomtube', 'raygun', 'zapper', 'machete'];
function genRange() {
  const g = World.ground = new Uint8Array(W * H).fill(GRASS), o = World.objs = new Array(W * H).fill(null), put = (x, y, ob) => { o[idx(x, y)] = ob };
  World.soil = {}; if (!World.CAMP0) World.CAMP0 = World.CAMP; World.CAMP = { x0: -99, y0: -99, x1: -98, y1: -98 };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, y, W - 1 - x, H - 1 - y); if (e < 3) put(x, y, { t: 'wild', k: pick(['oak', 'tree2']), v: ri(0, 3) }) }
  for (let x = 4; x <= 43; x++) { put(x, 4, { t: 'rwall' }); put(x, 35, { t: 'rwall' }) }
  for (let y = 4; y <= 35; y++) { put(4, y, { t: 'rwall' }); put(43, y, { t: 'rwall' }) }
  // shooting lanes of dirt, a firing line and the gun rack along the back wall
  for (let y = 15; y <= 34; y++) for (let x = 5; x <= 42; x++) if ((x - 5) % 7 < 3) g[idx(x, y)] = DIRT;
  for (let x = 5; x <= 42; x++) g[idx(x, 13)] = DIRT;
  RANGE_GUNS.forEach((id, k) => { if (k < 19) o[idx(6 + k * 2, 4)].buy = id; else o[idx(4, 8 + (k - 19) * 3)].buy = id });
  put(22, 9, { t: 'pap' }); put(27, 9, { t: 'wave' });
  for (const [x, y] of [[5, 5], [42, 5], [5, 14], [42, 14], [5, 34], [42, 34], [15, 9], [33, 9]]) if (!o[idx(x, y)]) put(x, y, { t: 'slamp' });
  for (const x of [6, 9, 12, 33, 36, 39]) put(x, 14, { t: 'junk', k: 'barrel' });   // a low wall of barrels at the ends of the firing line
  // practice zombies stand in rows at different distances
  R.homes = []; for (const y of [19, 26, 32]) for (const x of [9, 16, 23, 30, 37]) R.homes.push({ x: x + .5, y: y + .7, t: 0 });
}
function startRange(lk) {
  startRounds(lk, true);
}
function spawnDummy(h) {
  const hp = 30; zombies.push({ x: h.x, y: h.y, hx: h.x, hy: h.y, v: ri(0, ZFR.length - 1), kind: 'dummy', dummy: 1, run: false, hp, max: hp, sp: 0, dir: 's', side: 1, at: 0, moving: false, st: 'chase', wt: 0, wx: 0, wy: 0, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: 99, spawn: .6, dmg: 0, home: h });
}
// the big red button: a wave of real zombies that chase you (they can't hurt you here)
function rangeWave() {
  R.waves = (R.waves || 0) + 1; const lvl = Math.min(4 + R.waves * 2, 20); let n = 0;
  for (let k = 0; k < 60 && n < 10; k++) {
    const x = ri(6, 41), y = ri(28, 33); if (World.solid(x, y)) continue; n++;
    const hp = zHp(lvl), run = Math.random() < .3;
    zombies.push({ x: x + .5, y: y + .8, v: ri(0, ZFR.length - 1), kind: 'horde', run, hp, max: hp, sp: (run ? 2.1 : 1.1) * rnd(.9, 1.1), dir: 'n', side: 1, at: 0, moving: false, st: 'chase', wt: 0, wx: x, wy: y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: rnd(1, 5), spawn: .8, dmg: 0 });
  }
  banner(`Zombie wave! (round ${lvl} strength)`, true); sfx.roundStart();
}
function drawWaveButton(g, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) };
  g.fillStyle = 'rgba(30,20,10,.3)'; g.beginPath(); g.ellipse(cx, by - 1, 7, 2.5, 0, 0, 7); g.fill();
  P(INK, -5, -12, 10, 12); P('#6a6e78', -4, -11, 8, 10); P('#8a909c', -4, -11, 8, 1);
  P(INK, -4, -16, 8, 5); P('#c81e12', -3, -15, 6, 3); P(Math.sin(t * 5) > 0 ? '#ff6a4a' : '#ef3a2a', -2, -15, 3, 1);
}
// ---------- start / end ----------
function startRounds(lk, range, map) {
  if (R && R.tips) R.tips.forEach(clearTimeout);
  $('#hotbar').dataset.mode = '';
  if (!$('#btnM').dataset.w) { $('#btnM').dataset.w = 1; let hm = null; const up = () => { $('#btnM').classList.remove('dn'); clearInterval(hm) }; $('#btnM').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ensureAudio(); $('#btnM').classList.add('dn'); rMelee(); clearInterval(hm); hm = setInterval(rMelee, 120) }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('#btnM').addEventListener(ev, up) }
  if (!$('#btnR').dataset.w) { $('#btnR').dataset.w = 1; $('#btnR').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ensureAudio(); manualReload() }) }
  GM = 'rounds'; document.body.classList.add('rounds');
  R = { round: 0, phase: 'break', t: 10, pap: { state: null, t: 0, item: null }, toSpawn: 0, spawned: 0, killed: 0, points: 500, earned: 0, kills: 0, power: false, perks: {}, open: { square: 1 },
    box: { state: null, t: 0, uses: 0 }, boxGone: false, insta: 0, dbl: 0, drops: 0, pws: [], tracers: [], fireT: 0, relT: 0, flashT: 0, boardT: 0, regenT: 0, maxhp: 100, map: map || 'town', best: +(localStorage.getItem(bestKey(map || 'town')) || 0), pops: [] };
  state = G.state = { look: lk, inv: new Array(INV_SIZE).fill(null), sel: 1, health: 100, food: 100, time: 23 * 60, day: 1, opts: { sound: true }, stats: { kills: 0 }, horde: null };
  state.inv = [{ id: 'bat', n: 1 }, { id: 'pistol', n: 1, mag: 8, res: 48 }, null];   // melee + two gun slots
  World.sandy = false; const MM = MAPS[R.map]; setMapSize(MM ? MM.W : 48, MM ? MM.H : 40);
  if (range) { R.range = true; R.power = true; R.powerT = -10; R.phase = 'range'; R.points = 0; genRange() } else if (R.map === 'bay') { player = mkPlayer(12.5, 24.7); genBay() } else if (MM) { player = mkPlayer(10.5, 10.7); MM.gen() } else genTown();
  player = range ? mkPlayer(24.5, 11.7) : R.map === 'bay' || MM ? mkPlayer(R.start[0], R.start[1]) : mkPlayer(15.5, 24.5); player.dir = 's'; look = buildCharacter(lk); drops = []; zombies = []; parts = []; FF.dirty = 1;
  $('#btnMenu').textContent = '⏸'; mode = 'play'; paused = false; $('#title').classList.remove('on'); $('#hud').classList.add('on'); snapCam(); hudSig = '';
  if (MM && MM.setup) { MM.setup(); renderHotbar(); rHUD(true); return }
  if (range) { banner('Shooting Range'); $('#toasts').innerHTML = ''; (R.tips = []).push(setTimeout(() => toast('Grab any gun off the rack for free. The anvil upgrades it for free too.'), 1200), setTimeout(() => toast('The red button sends a wave of zombies. You can’t get hurt here.'), 5200)); renderHotbar(); rHUD(true); return }
  banner(MM ? MM.name : R.map === 'bay' ? 'Driftwood Bay' : 'Hollow Creek'); $('#toasts').innerHTML = ''; (R.tips = []).push(setTimeout(() => toast('You have 10 seconds before round 1.'), 1000), setTimeout(() => toast(MM ? MM.tip : R.map === 'bay' ? 'Zombies wade out of the water! Find 3 boat parts to fix the boat and escape.' : 'Zombies break in through the windows. Hold the button by a window to board it up (+10).'), 4500));
  renderHotbar(); rHUD(true);
}
function endRounds(noBack) {
  const back = !noBack && curMap() && curMap().onQuit; if (curMap() && curMap().onEnd) curMap().onEnd();
  if (R && R.tips) R.tips.forEach(clearTimeout); $('#toasts').innerHTML = '';
  $('#over').classList.remove('on'); $('#btnMenu').textContent = '🎒'; GM = 'camp'; $('#hotbar').dataset.mode = ''; $('#hotbar').innerHTML = ''; R = null; document.body.classList.remove('rounds'); zombies = []; state = null; G.state = null; mode = 'title';
  World.sandy = false; setMapSize(48, 40); if (World.CAMP0) World.CAMP = World.CAMP0; genHome(4242); showTitle(); if (back) back();   // put the camp's fence position back
}
function gameOver() {
  if (curMap() && curMap().gameOver) return curMap().gameOver();
  sleeping = true; sfx.ko(); player.act = null; const best = Math.max(R.best, R.round);
  try { localStorage.setItem(bestKey(R.map), best) } catch (e) { }
  $('#over .otitle').textContent = 'Game Over';
  const el = $('#over'); el.querySelector('.o1').textContent = `You survived ${R.round} round${R.round === 1 ? '' : 's'}`;
  el.querySelector('.o2').innerHTML = `<div class="kv"><span>Zombies bonked</span><b>${R.kills}</b></div><div class="kv"><span>Points earned</span><b>${R.earned}</b></div><div class="kv"><span>Best round</span><b>${best}${R.round > R.best ? ' ★ new!' : ''}</b></div>`;
  setTimeout(() => el.classList.add('on'), 900);
  $('#oAgain').onclick = () => { sfx.tap(); el.classList.remove('on'); sleeping = false; startRounds(state.look, false, R.map) };
  $('#oQuit').onclick = () => { sfx.tap(); sleeping = false; endRounds() };
}
function rangeFromTitle() { roundsFromTitle(true) }
function roundsFromTitle(range) {
  let lk = null; try { lk = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null') } catch (e) { }
  if (!lk && hasSave()) try { lk = JSON.parse(localStorage.getItem(SAVE_KEY)).st.look } catch (e) { }
  $('#title').classList.remove('on');
  const go = async l => {
    let map = 'town';
    if (!range) { const bb = +(localStorage.getItem('mlz_best_bay') || 0), bt = +(localStorage.getItem(BEST_KEY) || 0);
      const bm = +(localStorage.getItem('mlz_best_mall') || 0);
      const ba = +(localStorage.getItem('mlz_best_acres') || 0);
      map = await say('Pick a map', [[`Hollow Creek${bt ? ' · best ' + bt : ''}`, 'town'], [`Driftwood Bay${bb ? ' · best ' + bb : ''}`, 'bay'], [`Dead Mall${bm ? ' · best ' + bm : ''}`, 'mall'], [`Atomic Acres${ba ? ' · best ' + ba : ''}`, 'acres']]) }
    startRounds(l, range, map);
  };
  if (lk) go(lk); else openCreator(l => { try { localStorage.setItem(LOOK_KEY, JSON.stringify(l)) } catch (e) { } go(l) });
}

// ---------- points ----------
function addPoints(n, x, y) { n *= R.dbl > 0 ? 2 : 1; R.points += n; R.earned += n; R.pops.push({ n, t: 0 }); if (R.pops.length > 6) R.pops.shift(); hudSig = '' }
function spend(cost) { if (R.points < cost) { toast(`You need ${cost} points.`); sfx.no(); return false } R.points -= cost; sfx.buy(); hudSig = ''; return true }

// ---------- rounds ----------
const roundCount = r => r <= 5 ? [6, 9, 14, 20, 26][r - 1] : Math.min(26 + (r - 5) * 5, 80);
// zombie health: grows a little each round, then stops at 20 (like CoD, the challenge later on is numbers and speed, not bullet sponges)
const ZHP_MAX = 20, zHp = r => Math.min(ZHP_MAX, 3 + Math.round(r * 1.6));
function nextRound() {
  R.round++; R.phase = 'active'; if (R.map === 'bay') bayNextRound(); if (curMap() && curMap().nextRound) curMap().nextRound(); R.toSpawn = roundCount(R.round); R.spawned = 0; R.killed = 0; R.t = 1; R.drops = 0;
  hudSig = ''; sfx.roundStart(); const el = $('#rRound'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}
function rUpdate(dt) {
  if (R.range) { for (const h of R.homes) { const alive = zombies.some(z => z.home === h && !z.dead); if (!alive) { h.t -= dt; if (h.t <= 0) { h.t = 1.5; spawnDummy(h) } } } for (const s of state.inv) if (s && GUNS[s.id] && s.res < gRes(s)) s.res = gRes(s) }   // practice zombies come back; spare ammo never runs out
  else if (curMap() && curMap().ownRounds) { }
  else if (R.phase === 'break') { R.t -= dt; if (R.t <= 0) nextRound() }
  else {
    if (R.escape && !R.escape.ready) R.toSpawn = Math.max(R.toSpawn, R.spawned + 1);   // while the boat is being fixed they just keep coming
    R.t -= dt; const alive = zombies.filter(z => !z.dead).length, cap = Math.min(36, 10 + R.round * 3) + (R.escape && !R.escape.ready ? 10 : 0);
    if (R.spawned < R.toSpawn && R.t <= 0 && alive < cap) { if (rSpawnZombie()) R.spawned++; R.t = (R.round === 1 ? 3.2 : R.round === 2 ? 2.5 : Math.max(.25, 1.9 - R.round * .16)) * rnd(.7, 1.2) * (R.escape && !R.escape.ready ? .5 : 1) }
    if (R.spawned >= R.toSpawn && !alive) { R.phase = 'break'; R.t = R.round < 3 ? 20 : 12; sfx.roundEnd(); toast(`Round ${R.round} cleared! Next round in ${Math.round(R.t)} seconds.`) }
  }
  // a zombie that hasn't gotten anywhere for 8 seconds (and isn't busy) quietly comes back in at a window
  for (const z of zombies) { if (z.dead || z.spawn > 0 || z.dummy) continue; if (z.sx === undefined || Math.hypot(z.x - z.sx, z.y - z.sy) > .6 || z.atk > 0 || z.wind > 0 || z.stun > 0) { z.sx = z.x; z.sy = z.y; z.stk = 0 } else if ((z.stk += dt) > 8) { z.dead = 1; z.fade = 0; if (curMap() && curMap().lost) curMap().lost(z); else if (z.captain) R.ee.captain = 0; else if (z.boss) R.bossLost = (R.bossLost || 0) + 1; else R.spawned--; } }
  if (R.map === 'bay') bayUpdate(dt); if (curMap()) curMap().update(dt);
  R.boost = Math.max(0, (R.boost || 0) - dt);
  R.insta = Math.max(0, R.insta - dt); R.dbl = Math.max(0, R.dbl - dt);
  // health comes back when you haven't been bitten for a moment
  R.regenT -= dt; if (R.regenT <= 0 && state.health < R.maxhp) state.health = Math.min(R.maxhp, state.health + 45 * dt * (R.regenMul || 1));
  const v = 1 - state.health / R.maxhp; $('#hurt').style.setProperty('--low', v > .4 ? (v - .4) * 1.6 : 0);
  // guns
  R.fireT -= dt; R.flashT -= dt;
  const s = selItem(), gun = s && GUNS[s.id];
  if (gun) {
    if (R.relT > 0) { R.relT -= dt; if (R.relT <= 0) { const k = Math.min(gMag(s) - s.mag, s.res); s.mag += k; s.res -= k; sfx.reload2(); hudSig = '' } }
    else if (s.mag <= 0 && s.res > 0) startReload(s, gun);
    if (!aHeld) R.noFire = false;
    if (aHeld && !R.noFire && !rTarget()) tryFire(s, gun);   // every gun fires while held
  }
  // holding the button at a window puts boards back
  R.boardT -= dt; if (aHeld && R.boardT <= 0) { const t = rTarget(); if (t && t.kind === 'win') { R.boardT = .55; R.noFire = true; rebuild(t) } }
  // burst fire: the rest of the burst follows quickly
  if (R.burst) { R.burst.t -= dt; if (R.burst.t <= 0) { const B = R.burst; if (B.s === selItem() && B.s.mag > 0 && R.relT <= 0) { B.s.mag--; shoot(B.s, B.gun); B.n--; B.t = .07 } else B.n = 0; if (B.n <= 0) R.burst = null } }
  // the Mystery Box
  const b = R.box; if (b.state) { b.t += dt;
    if (b.state === 'roll' && b.t > 2.6) { if (b.teddy) { b.state = 'teddy'; b.t = 0; sfx.teddy() } else { b.state = 'ready'; b.t = 0; sfx.boxDone() } }
    else if (b.state === 'ready' && b.t > 9) { b.state = null; toast('The box took the gun back.') }
    else if (b.state === 'teddy' && b.t > 2) { b.state = null; addPoints(950); boxFlyAway('Bye bye! The Mystery Box flew to another part of town.') } }
  // little clicks as the street lamps come on
  if (R.power && R.powerT !== undefined && GT - R.powerT < 3 && Math.random() < dt * 6) tone(rnd(1500, 2500), .02, 'square', .015);
  // the Upgrade Anvil hammers away for a few seconds
  const P = R.pap; if (P.state === 'work') { P.t += dt; P.ck -= dt; if (P.ck <= 0) { P.ck = .45; sfx.clang(); for (let k = 0; k < 8; k++) parts.push({ x: R.papAt ? R.papAt[0] : 39.5, y: R.papAt ? R.papAt[1] : 15.4, z: 1, vx: rnd(-2, 2), vy: rnd(-1, 1), vz: rnd(1, 3), col: pick(['#ffe86a', '#ffb03a', '#d8a0ff']), life: rnd(.2, .5) }) } if (P.t > 3.5) { P.state = 'ready'; sfx.boxDone(); hudSig = '' } }
  // power-ups
  for (const p of R.pws) { p.t += dt; if (Math.hypot(p.x - player.x, p.y - .3 - player.y) < .7) { p.gone = 1; powerUp(p.k) } if (p.t > 26) p.gone = 1 }
  R.pws = R.pws.filter(p => !p.gone);
  for (const tr of R.tracers) tr.t += dt; R.tracers = R.tracers.filter(tr => tr.t < (tr.smoke ? .2 : .09));
  for (const p of R.pops) p.t += dt; R.pops = R.pops.filter(p => p.t < 1);
}
function startReload(s, gun) { if (R.relT > 0) return; R.relT = gun.rel * (R.perks.quick ? .5 : 1) * (R.relMul || 1) * (s.crl || 1); sfx.reload1(); hudSig = '' }

// ---------- zombies ----------
function rSpawnZombie() {
  if (R.map === 'bay') return bSpawnZombie(); if (curMap()) return curMap().spawn();
  const wins = []; World.objs.forEach((o, i) => { if (o && o.t === 'win' && R.open[o.zone]) wins.push([i % W, (i / W) | 0, o]) });
  for (let k = 0; k < 20; k++) {
    const [wx, wy, o] = pick(wins), x = wx + o.ox * ri(2, 3) + (o.oy ? ri(-2, 2) : 0), y = wy + o.oy * ri(2, 3) + (o.ox ? ri(-2, 2) : 0);
    if (!inb(x, y) || World.solid(x, y)) continue;
    const r = R.round, sprint = r >= 4 && Math.random() < Math.min(.16 * (r - 3), .8), jog = !sprint && r >= 2 && Math.random() < Math.min(.25 * (r - 1), .9);
    const hp = zHp(r);
    zombies.push({ x: x + .5, y: y + .8, v: ri(0, ZFR.length - 1), kind: 'horde', run: sprint, hp, max: hp, sp: (sprint ? 2.2 : jog ? 1.45 : r === 1 ? .8 : .9) * rnd(.92, 1.1), dir: 's', side: 1, at: rnd(0, 5), moving: false,
      st: 'chase', wt: 0, wx: x, wy: y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: rnd(2, 8), spawn: .8, dmg: 50 });
    return true;
  }
  return false;
}
function rOnHit(z, dmg, melee) { if (R.range) return; if (!R.quietHit || Math.random() < .12) addPoints(10) }
function rOnKill(z, melee) {
  if (R.map === 'bay') bayZombieDied(z); if (curMap() && curMap().died) curMap().died(z);
  R.kills++; if (R.range) return; addPoints(melee ? 120 : 50);
  if (R.drops < (R.maxDrops || 4) && Math.random() < .03 * (R.luck || 1)) { R.drops++; R.pws.push({ k: pick(['ammo', 'ammo', 'insta', 'double', 'double', 'nuke', 'carpenter']), x: z.x, y: z.y - .2, t: 0 }) }
}
function rHurtPlayer(z) {
  if (R.range) { player.inv = .25; sfx.hurt(); $('#hurt').classList.remove('on'); void $('#hurt').offsetWidth; $('#hurt').classList.add('on'); return }
  state.health -= z.dmg * (1 - (R.armor || 0)); R.regenT = R.regenDelay || 4; player.inv = .25;   // 2 bites to go down; every zombie around you can bite at the same time sfx.hurt(); shake(.25); $('#hurt').classList.remove('on'); void $('#hurt').offsetWidth; $('#hurt').classList.add('on');
  const d = Math.hypot(player.x - z.x, player.y - z.y) || 1; player.kx = (player.x - z.x) / d * .4; player.ky = (player.y - z.y) / d * .4; z.lunge = .3;
  if (state.health <= 0) {
    if (R.perks.second) { R.perks = {}; R.maxhp = R.baseHp || 100; state.health = 60; player.inv = 2.5; banner('Second Wind!'); setTimeout(() => toast('You got back up, but lost all your perks.'), 1200); sfx.heal(); for (const q of zombies) if (!q.dead && Math.hypot(q.x - player.x, q.y - player.y) < 4) { const dd = Math.hypot(q.x - player.x, q.y - player.y) || 1; q.kx = (q.x - player.x) / dd * 1.5; q.ky = (q.y - player.y) / dd * 1.5; q.stun = 2 } hudSig = '' }
    else { state.health = 0; gameOver() }
  }
}

// ---------- shooting ----------
function losClear(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / .2);
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, o = World.get(Math.floor(x), Math.floor(y)); if (o && OBJ[o.t] && OBJ[o.t].solid && !['win', 'torch', 'perk', 'well', 'turret'].includes(o.t) && o.t !== 'part' ? true : (o && o.t === 'part' && World.owner(Math.floor(x), Math.floor(y)).o.t === 'bld')) return false }
  return true;
}
function pickTarget(rng) {
  const [fx, fy] = faceVec(); let best = null, bs = Infinity;
  for (const z of zombies) {
    if (z.dead || z.spawn > 0) continue; const vx = z.x - player.x, vy = (z.y - .35) - (player.y - .35), d = Math.hypot(vx, vy); if (d > rng) continue;
    const ang = Math.acos(clamp((vx * fx + vy * fy) / (d || 1), -1, 1)); if (ang > 1.9) continue;
    const sc = d * (1 + ang * .9); if (sc < bs && losClear(player.x, player.y - .4, z.x, z.y - .4)) { bs = sc; best = z }
  }
  return best;
}
function tryFire(s, gun) {
  if (R.fireT > 0 || R.relT > 0 || sleeping) return;
  R.firedThisPress = true;
  if (s.mag <= 0) { if (s.res <= 0) { sfx.empty(); R.fireT = .3; toast('Out of ammo! Buy more at a wall gun, or switch weapons.') } return }
  s.mag--; R.fireT = gun.rate * (R.perks.fizz ? .66 : 1) * (R.rof || 1); hudSig = '';
  shoot(s, gun); if (gun.burst) R.burst = { n: gun.burst - 1, t: .07, s, gun };
}
function shoot(s, gun) {
  R.flashT = .06;
  const dmgMul = (R.perks.fizz ? 1.5 : 1) * LVL[s.lv || 1].dm * (s.cm || 1), tgt = pickTarget(gun.rng), up = (s.lv || 1) > 1;
  let ax, ay; if (tgt) { ax = tgt.x - player.x; ay = (tgt.y - .35) - (player.y - .35); if (Math.abs(ax) > Math.abs(ay)) { player.dir = ax < 0 ? 'l' : 'r'; player.side = ax < 0 ? -1 : 1 } else player.dir = ay < 0 ? 'n' : 's' } else [ax, ay] = faceVec();
  const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
  const ox = player.x + ax * .45, oy = player.y - .45 + ay * .3;
  sfx[gun.snd]();
  if (gun.chain) {   // the Zapper: lightning that jumps from zombie to zombie
    let from = { x: ox, y: oy }, hit = new Set(), cur = tgt;
    if (!cur) { R.tracers.push({ x1: ox, y1: oy, x2: ox + ax * 4, y2: oy + ay * 4, t: 0, zap: 1 }); return }
    for (let k = 0; k < gun.chain && cur; k++) { R.tracers.push({ x1: from.x, y1: from.y, x2: cur.x, y2: cur.y - .4, t: -.05, zap: 1, up }); hit.add(cur); hurtZombie(cur, gun.dmg * dmgMul, false); from = { x: cur.x, y: cur.y - .4 };
      let nx = null, nd = 3.2; for (const z of zombies) { if (z.dead || hit.has(z)) continue; const d = Math.hypot(z.x - from.x, z.y - .4 - from.y); if (d < nd) { nd = d; nx = z } } cur = nx }
    return;
  }
  if (gun.flame) {   // the Torch Spitter: everything in a short cone gets toasted
    R.quietHit = true;
    for (const z of zombies) { if (z.dead || z.spawn > 0) continue; const vx = z.x - ox, vy = z.y - .4 - oy, d = Math.hypot(vx, vy); if (d > gun.rng) continue; if ((vx * ax + vy * ay) / (d || 1) < .82 && d > .7) continue; if (losClear(ox, oy, z.x, z.y - .4)) { hurtZombie(z, gun.dmg * dmgMul, false); if (gun.frost) z.slow = 2.5 } }
    R.quietHit = false;
    for (let k = 0; k < 4; k++) { const t = rnd(.3, gun.rng), sp = rnd(-.35, .35); parts.push({ x: ox + (ax * Math.cos(sp) - ay * Math.sin(sp)) * t, y: oy + .4 + (ax * Math.sin(sp) + ay * Math.cos(sp)) * t, z: .4, vx: ax * 2, vy: ay * 2, vz: rnd(.5, 1.5), col: pick(gun.frost ? ['#c8f0ff', '#8ad0ff', '#ffffff', '#6ab0f0'] : ['#ffb03a', '#ffe86a', '#ef5a3c', '#ff8a2a']), life: rnd(.15, .35), smoke: 1 }) }
    return;
  }
  if (gun.boom) {   // the Boom Tube: a shell that bursts where it lands
    let end = gun.rng; for (let t = .2; t < gun.rng; t += .2) { if (!losClear(ox, oy, ox + ax * t, oy + ay * t)) { end = t; break } if (zombies.some(z => !z.dead && z.spawn <= 0 && Math.hypot(z.x - (ox + ax * t), z.y - .4 - (oy + ay * t)) < .45)) { end = t; break } }
    if (R.map === 'bay') bayBulletEnd(ox, oy, ax, ay, end); if (curMap() && curMap().bulletEnd) curMap().bulletEnd(ox, oy, ax, ay, end);
    const ex = ox + ax * end, ey = oy + ay * end;
    R.tracers.push({ x1: ox, y1: oy, x2: ex, y2: ey, t: 0, smoke: !gun.ray, ray: gun.ray });
    for (const z of zombies) { if (z.dead || z.spawn > 0) continue; const d = Math.hypot(z.x - ex, z.y - .4 - ey); if (d < gun.boom) hurtZombie(z, gun.dmg * dmgMul * (1 - d / gun.boom * .5), false) }
    if (gun.ray) { for (let k = 0; k < 10; k++) parts.push({ x: ex, y: ey + .4, z: .3, vx: rnd(-2, 2), vy: rnd(-1.5, 1.5), vz: rnd(.5, 2), col: pick(['#7cf07c', '#c8ffb0', '#3ac83a']), life: rnd(.2, .4), smoke: 1 }); return }
    shake(.35); for (let k = 0; k < 26; k++) parts.push({ x: ex + rnd(-.3, .3), y: ey + .4, z: .3, vx: rnd(-3, 3), vy: rnd(-2, 2), vz: rnd(1, 4), col: pick(['#ffb03a', '#ffe86a', '#ef5a3c', '#6a6a78', '#3a3a44']), life: rnd(.3, .7), smoke: 1 });
    sfx.kaboom(); return;
  }
  // bullets: find zombies close to the line of fire
  const pellets = gun.pel || 1;
  for (let pI = 0; pI < pellets; pI++) {
    const sp = pellets > 1 ? (pI - (pellets - 1) / 2) * .16 : rnd(-.03, .03), cs = Math.cos(sp), sn = Math.sin(sp), dx = ax * cs - ay * sn, dy = ax * sn + ay * cs;
    const hits = [];
    for (const z of zombies) { if (z.dead || z.spawn > 0) continue; const vx = z.x - ox, vy = z.y - .4 - oy, along = vx * dx + vy * dy; if (along < 0 || along > gun.rng) continue; const perp = Math.abs(vx * dy - vy * dx); if (perp < .42 && losClear(ox, oy, z.x, z.y - .4)) hits.push([along, z]) }
    hits.sort((a, b) => a[0] - b[0]);
    let end = gun.rng; for (let t = .2; t < gun.rng; t += .2) if (!losClear(ox, oy, ox + dx * t, oy + dy * t)) { end = t; break }
    const n = Math.min(hits.length, gun.pierce || 1); if (!n || hits[n - 1][0] > end) { if (R.map === 'bay') bayBulletEnd(ox, oy, dx, dy, end); if (curMap() && curMap().bulletEnd) curMap().bulletEnd(ox, oy, dx, dy, end) } if (n) end = Math.min(end, hits[n - 1][0]);
    for (let k = 0; k < n; k++) { const z = hits[k][1], fall = pellets > 1 ? clamp(1.2 - hits[k][0] / gun.rng, .35, 1) : 1; hurtZombie(z, gun.dmg * dmgMul * fall, false) }
    R.tracers.push({ x1: ox, y1: oy, x2: ox + dx * end, y2: oy + dy * end, t: 0, bolt: gun.bolt, up });
  }
}

// ---------- buying, boards and power-ups ----------
function rTarget() {
  const [fx, fy] = facingCell(), cells = [[fx, fy]], px = Math.floor(player.x), py = Math.floor(player.y - .2);
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) cells.push([px + dx, py + dy]);
  for (const [x, y] of cells) {
    const r = World.owner(x, y); if (!r) continue; const o = r.o;
    if (R.map === 'bay') { const bt = bayTargetAt(o, x, y); if (bt) return bt }
    if (curMap()) { const mt = curMap().targetAt(o, x, y); if (mt) return mt }
    if (o.t === 'door') { const to = o.to2 ? (o.to2[0] === (curMap() ? curMap().zone : bayZone)(Math.floor(player.x), Math.floor(player.y)) ? o.to2[1] : o.to2[0]) : o.to; return { kind: 'door', o, x, y, label: `Open the way to ${ZONES[to]}`, cost: o.cost } }
    if (o.t === 'rwall' && o.buy && R.range) { const it = GUNS[o.buy] || MELEE[o.buy], have = state.inv.find(q => q && q.id === o.buy); return { kind: 'wall', o, x, y, label: have ? `${have.lv > 1 ? gName(have) : it.n}: refill` : `Take the ${it.n}`, cost: 0 } }
    if (o.t === 'wave') return { kind: 'wave', o, x, y, label: 'Send a zombie wave' };
    if (o.t === 'rwall' && o.buy) { const it = GUNS[o.buy] || MELEE[o.buy]; if (Math.max(1, R.round) < (it.unlock || 1)) return { kind: 'info', label: `${it.n} unlocks in round ${it.unlock}` } }
    if (o.t === 'rwall' && MELEE[o.buy]) { if (state.inv.some(q => q && q.id === o.buy)) return { kind: 'info', label: `You have the ${MELEE[o.buy].n}` }; return { kind: 'wall', o, x, y, label: `Buy ${MELEE[o.buy].n}`, cost: MELEE[o.buy].wall } }
    if (o.t === 'rwall' && o.buy) { const s = state.inv.find(q => q && q.id === o.buy), gn = GUNS[o.buy], cost = s ? ((s.lv || 1) > 1 ? 2500 : Math.round((gn.wall || 500) / 2)) : (gn.wall || 500); return { kind: 'wall', o, x, y, label: s ? `${gName(s)} ammo` : `Buy ${gn.n}`, cost } }
    if (o.t === 'win' && o.hp < 6) return { kind: 'win', o, x, y, label: 'Hold to board up the window (+10)' };
    if (o.t === 'perk') { const p = PERKS[o.k]; if (R.perks[o.k]) return { kind: 'info', label: `${p.n} — you have it` }; if (o.k === 'second' && (R.swBuys || 0) >= 2) return { kind: 'info', label: 'Second Wind — sold out (only twice per game)' }; if (!R.power && o.k !== 'second') return { kind: 'info', label: `${p.n} — needs the power on` }; return { kind: 'perk', o, x, y, label: `${p.n}: ${p.d}`, cost: p.cost } }
    if (o.t === 'box') { const b = R.box; if (b.state === 'ready') return { kind: 'boxtake', o, x, y, label: `Take the ${GUNS[b.gun].n}` }; if (b.state) return { kind: 'info', label: 'The box is spinning…' }; return { kind: 'box', o, x, y, label: 'Mystery Box', cost: 950 } }
    if (o.t === 'power' && !R.power) return { kind: 'power', o, x, y, label: 'Turn on the power' };
    if (o.t === 'pap') {
      const P = R.pap, s = selItem();
      if (!R.power) return { kind: 'info', label: 'Upgrade Anvil — needs the power on' };
      if (P.state === 'work') return { kind: 'info', label: 'The anvil is working…' };
      if (P.state === 'ready') return { kind: 'paptake', o, x, y, label: `Take the ${gName({ id: P.item.id, lv: (P.item.lv || 1) + 1 })}` };
      if (!s || !GUNS[s.id]) return { kind: 'info', label: 'Upgrade Anvil — hold a gun to upgrade it' };
      const lv = s.lv || 1; if (R.range) return { kind: 'pap', o, x, y, label: lv >= 3 ? `Back to the plain ${GUNS[s.id].n}` : `Upgrade to ${gName({ id: s.id, lv: lv + 1 })}`, cost: 0 };
      if (lv >= 3) return { kind: 'info', label: `${gName(s)} is fully upgraded` };
      return { kind: 'pap', o, x, y, label: `Upgrade to ${gName({ id: s.id, lv: lv + 1 })}`, cost: papCost(lv) };
    }
  }
  return null;
}
function rAction() {
  if (dlgOpen || sleeping || state.health <= 0) return;
  R.firedThisPress = false;
  const t = rTarget(), s = selItem(), near = zombies.some(z => !z.dead && Math.hypot(z.x - player.x, z.y - player.y) < 1.6);
  if (t && !(near && s && s.id === 'bat')) {
    if (t.kind !== 'info') R.noFire = true;   // this press was for buying or boarding, not shooting
    if (t.kind.startsWith('bay_')) { bayAct(t); return }
    if (t.kind.startsWith('map_')) { curMap().act(t); return }
    if (t.kind === 'door') { if (spend(t.cost)) { World.objs.forEach((o, i) => { if (o && o.t === 'door' && o.id === t.o.id) { World.objs[i] = null; chips(i % W + .5, ((i / W) | 0) + .5, '#a0703f', 10) } }); if (t.o.to2) t.o.to2.forEach(z => R.open[z] = 1); else R.open[t.o.to] = 1; FF.dirty = 1; sfx.crash(); if (!t.o.to2) banner(ZONES[t.o.to]) } return }
    if (t.kind === 'wall') { if (spend(t.cost)) giveGun(t.o.buy); return }
    if (t.kind === 'perk') { if (spend(t.cost)) { R.perks[t.o.k] = 1; if (t.o.k === 'second') R.swBuys = (R.swBuys || 0) + 1; if (t.o.k === 'tough') { R.maxhp = 200; state.health = 200 } sfx.perk(); banner(PERKS[t.o.k].n); hudSig = '' } return }
    if (t.kind === 'box') { if (spend(950)) { const b = R.box; b.state = 'roll'; b.t = 0; b.uses++; b.teddy = b.uses > 3 && Math.random() < .25; const owned = state.inv.filter(q => q).map(q => q.id), all = boxPool(); const pool = all.filter(g => !owned.includes(g)); const src = pool.length ? pool : all, ww = src.filter(g => BOX_MOVERS.includes(g)), nn = src.filter(g => !BOX_MOVERS.includes(g)); b.gun = ww.length && (!nn.length || Math.random() < .04) ? pick(ww) : pick(nn); sfx.box() } return }
    if (t.kind === 'boxtake') { const g = R.box.gun; giveGun(g, true); R.box.state = null;
      if (BOX_MOVERS.includes(g)) boxFlyAway(`You got the ${GUNS[g].n}! The Mystery Box flew to another part of town.`);   // a wonder weapon makes the box move
      return }
    if (t.kind === 'wave') { rangeWave(); return }
    if (t.kind === 'pap' && R.range) { const s = selItem(); s.lv = (s.lv || 1) >= 3 ? 1 : (s.lv || 1) + 1; s.mag = gMag(s); s.res = gRes(s); sfx.clang(); sfx.perk(); banner(gName(s)); renderHotbar(); hudSig = ''; return }
    if (t.kind === 'pap') { const s = selItem(), lv = s.lv || 1; if (spend(papCost(lv))) { R.pap = { state: 'work', t: 0, item: s, ck: 0 }; state.inv[state.sel] = null; state.sel = 0; R.relT = 0; sfx.clang(); renderHotbar(); hudSig = '' } return }
    if (t.kind === 'paptake') { const it = R.pap.item; it.lv = (it.lv || 1) + 1; it.mag = gMag(it); it.res = gRes(it); R.pap = { state: null, t: 0, item: null }; placeGun(it); sfx.perk(); banner(gName(it)); return }
    if (t.kind === 'power') { R.power = true; R.powerT = GT; sfx.power(); banner('The power is on!'); toast('The perk machines are working now.'); return }
    if (t.kind === 'win') { R.boardT = 0; return }
    if (t.kind === 'info') { toast(t.label); return }
  }
  if (!s) return;
  if (ITEMS[s.id].tool === 'bat') return swing('bat');
  const gun = GUNS[s.id]; if (gun) tryFire(s, gun);
}
function rCycle() { const o = state.sel === 1 ? 2 : 1; if (state.inv[o]) { state.sel = o; R.relT = 0; hudSig = '' } rRenderHotbar() }
function giveGun(id, fromBox) {
  if (MELEE[id]) { state.inv[0] = { id, n: 1 }; state.sel = 0; banner(MELEE[id].n); renderHotbar(); hudSig = ''; return }
  const gn = GUNS[id], have = state.inv.find(q => q && q.id === id);
  if (have) { have.res = gRes(have); have.mag = gMag(have); sfx.reload2(); toast(`${gName(have)} ammo refilled.`); hudSig = ''; return }
  placeGun({ id, n: 1, lv: 1, mag: gn.mag, res: gn.res }); banner(gn.n);
}
// you can carry two guns (plus your melee weapon); a third one replaces the gun you're holding
function placeGun(item) {
  const guns = state.inv.map((q, i) => q && GUNS[q.id] ? i : -1).filter(i => i >= 0);
  let slot = state.inv[1] ? 2 : 1;
  if (guns.length >= 2) slot = GUNS[(selItem() || {}).id] ? state.sel : guns[guns.length - 1];
  state.inv[slot] = item; state.sel = slot; R.relT = 0; renderHotbar(); hudSig = '';
}
function rMelee() {
  if (GM !== 'rounds' || !R || sleeping || dlgOpen || state.health <= 0) return;
  const keep = state.sel; state.sel = 0; swing('bat'); state.sel = keep;   // swing the bat/machete without switching off your gun
}
// the hotbar in Town Rounds: just your two gun slots; the melee weapon has its own button
function rRenderHotbar() {
  const hb = $('#hotbar');
  if (hb.dataset.mode !== 'r') { hb.dataset.mode = 'r'; hb.innerHTML = ''; for (const i of [1, 2]) { const s = document.createElement('div'); s.className = 'slot'; s.innerHTML = '<img><span class="n"></span>'; s.addEventListener('pointerdown', e => { e.stopPropagation(); ensureAudio(); if (state.inv[i]) { state.sel = i; R.relT = 0; hudSig = '' } sfx.tap(); rRenderHotbar() }); hb.appendChild(s) } }
  if (!GUNS[(state.inv[state.sel] || {}).id]) state.sel = state.inv[1] ? 1 : state.inv[2] ? 2 : state.sel;
  [...hb.children].forEach((el, k) => { const i = k + 1, s = state.inv[i]; el.classList.toggle('sel', i === state.sel && !!s); const img = el.querySelector('img'); if (s) { img.src = iconURL(iconOf(s)); img.style.visibility = 'visible' } else img.style.visibility = 'hidden'; el.querySelector('.n').textContent = '' });
  hb.dataset.row = '';
  const s = state.inv[state.sel]; $('#btnA img').src = s ? iconURL(iconOf(s)) : ''; $('#btnA img').style.visibility = s ? 'visible' : 'hidden';
  $('#btnM img').src = iconURL(ITEMS[state.inv[0].id].icon);
}
function manualReload() {
  if (GM !== 'rounds' || !R || sleeping) return; const s = selItem(), gun = s && GUNS[s.id];
  if (!gun) { toast('Hold a gun to reload.'); return } if (R.relT > 0) return;
  if (s.mag >= gMag(s)) { toast('Already full.'); return } if (s.res <= 0) { toast('No spare ammo. Buy more at the wall.'); sfx.empty(); return }
  startReload(s, gun);
}
function rebuild(t) {
  if (zombies.some(z => !z.dead && Math.hypot(z.x - (t.x + .5), z.y - (t.y + .5)) < .9)) return;
  t.o.hp = Math.min(6, t.o.hp + 1); t.o.shake = .2; sfx.board(); chips(t.x + .5, t.y + .5, '#b86f50', 4); addPoints(10); FF.dirty = 1;
}
function powerUp(k) {
  banner(POWERUPS[k]); sfx.powerup();
  if (k === 'ammo') for (const s of state.inv) if (s && GUNS[s.id]) { s.res = gRes(s); s.mag = gMag(s) }
  if (k === 'insta') R.insta = 20;
  if (k === 'double') R.dbl = 20;
  if (k === 'nuke') { shake(.5); for (const z of zombies) if (!z.dead && z.spawn <= 0 && !z.captain && !z.boss) { z.dead = 1; killFx(z, false, 999); R.kills++ } addPoints(400) }
  if (k === 'carpenter') { World.objs.forEach(o => { if (o && o.t === 'win') o.hp = 6 }); FF.dirty = 1; addPoints(200) }
  hudSig = '';
}

// ---------- drawing ----------
function rDrawWorld(g, t) {
  if (R.map === 'bay') bayDrawWorld(g, t); if (curMap() && curMap().drawWorld) curMap().drawWorld(g, t);
  for (const p of R.pws) {
    if (p.t > 20 && Math.floor(p.t * 8) % 2) continue; const X = p.x * 16, Y = p.y * 16 - 10 + Math.sin(t * 3 + p.x) * 2;
    const gr = g.createRadialGradient(X, Y, 1, X, Y, 14); gr.addColorStop(0, 'rgba(160,255,140,.7)'); gr.addColorStop(1, 'rgba(160,255,140,0)'); g.fillStyle = gr; g.fillRect(X - 14, Y - 14, 28, 28);
    g.drawImage(AT['pw_' + p.k][0], Math.round(X - 8), Math.round(Y - 8));
  }
  for (const tr of R.tracers) {
    if (tr.t < 0) continue;
    if (tr.zap) { g.strokeStyle = 'rgba(160,230,255,.95)'; g.lineWidth = 1.5; g.beginPath(); const n = 6; g.moveTo(tr.x1 * 16, tr.y1 * 16); for (let k = 1; k <= n; k++) { const f = k / n; g.lineTo((tr.x1 + (tr.x2 - tr.x1) * f) * 16 + (k < n ? rnd(-3, 3) : 0), (tr.y1 + (tr.y2 - tr.y1) * f) * 16 + (k < n ? rnd(-3, 3) : 0)) } g.stroke() }
    else { g.strokeStyle = tr.ray ? 'rgba(124,240,124,.95)' : tr.up && !tr.smoke ? 'rgba(220,140,255,.95)' : tr.bolt ? 'rgba(150,100,60,.95)' : tr.smoke ? 'rgba(200,200,210,.7)' : 'rgba(255,240,170,.9)'; g.lineWidth = tr.bolt || tr.smoke ? 2 : 1; g.beginPath(); g.moveTo(tr.x1 * 16, tr.y1 * 16); g.lineTo(tr.x2 * 16, tr.y2 * 16); g.stroke() }
  }
}
// small "held" versions of every gun, in the same colors and shape as its icon
const HELD = {
  pistol: [6, '#4a4e58', '#8a909c'], revolver: [7, '#6a6e78', '#c8ccd2', null, 'grip'], shotgun: [11, '#4a4e58', '#8a909c', '#7a4a2a'], pump: [11, '#3a3e48', '#6a6e78', '#7a4a2a', 'pump'],
  smg: [9, '#4a4e58', '#8a909c', '#7a4a2a', 'drum'], rifle: [12, '#4a4e58', '#8a909c', '#7a4a2a'], sniper: [13, '#4a4e58', '#8a909c', '#7a4a2a', 'scope'], lmg: [11, '#5a5e68', '#8a909c', '#7a4a2a', 'box'],
  minigun: [11, '#3a3e48', '#8a909c', null, 'multi'], burst: [10, '#4a4e58', '#8a909c', '#3a3e48', 'dots'], ranger: [11, '#5a6a4a', '#8a9a6a', '#3a3e48', 'curve'], warhawk: [12, '#2e3238', '#6a6e78', '#a8865a', 'curve2'], crossbow: [9, '#7a4a2a', '#b07848', null, 'bow'], flamer: [10, '#8a3a2a', '#c85a3a', null, 'tip:#ffb03a'],
  frost: [10, '#3a7ac8', '#8ad0ff', null, 'tip:#ffffff'], boomtube: [10, '#4a5a3a', '#6a7a4a'], raygun: [7, '#c8321e', '#ff8a6a', null, 'tip:#7cf07c'], zapper: [8, '#3a6a9a', '#6ac8f0', null, 'tip:#ffe86a'],
  nailgun: [8, '#f2c94c', '#ffe08a'], blunder: [10, '#b07848', '#e8b86a', null, 'flare'],
};
const heldC = {};
function heldSprite(id, up) {
  const key = id + (up ? '_up' : ''); if (heldC[key]) return heldC[key];
  const [L, body, lite, stock, ex] = HELD[id] || HELD.pistol, c = mkc(L + 2, 7), g = c.getContext('2d'), P = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h) };
  const gx = stock ? 3 : 1;
  P(INK, 0, 1, L + 1, 4); P(lite, 1, 2, L - 1, 1); P(body, 1, 3, L - 1, 1);
  if (stock) { P(INK, 0, 1, 4, 5); P(stock, 1, 2, 2, 3) }
  P(INK, gx, 4, 3, 3); P(stock || body, gx + 1, 4, 1, 2);
  if (ex === 'drum' || ex === 'box') { P(INK, 5, 4, 3, 3); P(ex === 'box' ? '#d8a83a' : body, 6, 4, 1, 2) }
  if (ex === 'pump') { P('#b07848', 6, 3, 3, 1) }
  if (ex === 'curve' || ex === 'curve2') { P(INK, 6, 4, 3, 3); P(ex === 'curve' ? '#3a3e48' : '#a8865a', 7, 4, 1, 2); P(INK, 9, 0, 2, 2) }
  if (ex === 'scope') { P(INK, 5, 0, 5, 2); P('#2a2e38', 6, 0, 3, 1) }
  if (ex === 'multi') { P(INK, 5, 2, L - 4, 1); P(lite, 5, 1, L - 4, 1); P(INK, 5, 0, L - 4, 1) }
  if (ex === 'dots') for (const x of [5, 7, 9]) P('#f2c94c', x, 3, 1, 1);
  if (ex === 'grip') { P('#7a4a2a', gx + 1, 4, 1, 2) }
  if (ex === 'bow') { P(INK, L - 2, 0, 2, 7); P('#b07848', L - 2, 0, 1, 7); P('#d8d0c0', L - 3, 1, 1, 5) }
  if (ex === 'flare') { P(INK, L - 1, 0, 3, 7); P('#c88a3a', L, 1, 1, 5) }
  if (ex && ex.startsWith('tip:')) P(ex.slice(4), L, 2, 1, 2);
  return heldC[key] = up ? tintCanvas(c, [.85, .6, 1.25], [30, 0, 40]) : c;
}
// the gun in the player's hands: pointing the way they face
function rDrawGun(g, before) {
  const s = selItem(), gun = s && GUNS[s.id]; if (!gun || player.act) return;
  const p = player, back = p.dir === 'n'; if (back !== before) return;
  const fx = Math.round(p.x * 16), fy = Math.round(p.y * 16), spr = heldSprite(s.id, (s.lv || 1) > 1), L = spr.width, sk = LOOK.skins[state.look.skin || 0][1] || [232, 172, 125], skin = `rgb(${sk[0]},${sk[1]},${sk[2]})`;
  const flash = (x, y) => { if (R.flashT <= 0) return; g.fillStyle = s.id === 'zapper' ? '#8af0ff' : s.id === 'raygun' ? '#7cf07c' : '#ffe86a'; g.fillRect(x - 1, y - 1, 3, 3); g.fillStyle = '#fff'; g.fillRect(x, y, 1, 1) };
  if (p.dir === 'r') { g.drawImage(spr, fx + 1, fy - 10); flash(fx + L + 2, fy - 7) }
  else if (p.dir === 'l') { g.save(); g.translate(fx - 1, 0); g.scale(-1, 1); g.drawImage(spr, 0, fy - 10); g.restore(); flash(fx - L - 2, fy - 7) }
  else if (p.dir === 's') { // pointing at the camera: you see the front of the gun
    const [, body, lite] = HELD[s.id] || HELD.pistol; g.fillStyle = INK; g.fillRect(fx + 1, fy - 8, 6, 5); g.fillStyle = (s.lv || 1) > 1 ? '#a070d0' : body; g.fillRect(fx + 2, fy - 7, 4, 3); g.fillStyle = (s.lv || 1) > 1 ? '#d8a8ff' : lite; g.fillRect(fx + 2, fy - 7, 4, 1); g.fillStyle = INK; g.fillRect(fx + 3, fy - 6, 2, 1); flash(fx + 4, fy - 2) }
  else { g.save(); g.translate(fx + 2, fy - 6); g.rotate(-Math.PI / 2); g.drawImage(spr, 0, 0); g.restore(); flash(fx + 5, fy - 7 - L) }
}
// street lamps: each one flickers on a moment after the power, spreading out from the switch
function lampOn(x, y) {
  if (!R || !R.power) return false; const at = R.powerT + .4 + Math.hypot(x - 18, y - 4) * .07, k = GT - at;
  if (k < 0) return false; if (k < .45) return hash(x * 7 + Math.floor(GT * 14), y) > .45; return true;
}
function drawStreetLamp(g, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, on = lampOn(x, y), P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) };
  g.fillStyle = 'rgba(30,20,10,.25)'; g.beginPath(); g.ellipse(cx, by - 1, 4, 1.5, 0, 0, 7); g.fill();
  P(INK, -2, -3, 4, 3); P(INK, -1, -24, 2, 22); P('#4a4e58', 0, -23, 1, 21);
  P(INK, -4, -31, 8, 8); P(on ? '#ffe9a0' : '#2e3440', -3, -30, 6, 6); P(INK, -3, -27, 6, 1); P(INK, -1, -30, 1, 6);
  P(INK, -5, -33, 10, 2); P(INK, -1, -35, 2, 2);
  if (on) { const gr = g.createRadialGradient(cx, by - 27, 1, cx, by - 27, 12); gr.addColorStop(0, 'rgba(255,230,150,.55)'); gr.addColorStop(1, 'rgba(255,230,150,0)'); g.fillStyle = gr; g.fillRect(cx - 12, by - 39, 24, 24) }
}
// the Upgrade Anvil: a stone block with an anvil and glowing runes
function drawPap(g, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, on = R && R.power, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) };
  g.fillStyle = 'rgba(30,20,10,.3)'; g.beginPath(); g.ellipse(cx, by - 1, 9, 3, 0, 0, 7); g.fill();
  P(INK, -8, -10, 16, 10); P(ST[1], -7, -9, 14, 8); P(ST[3], -7, -9, 14, 1);
  if (on) for (let k = 0; k < 4; k++) { P(`rgba(210,140,255,${.5 + .5 * Math.sin(t * 4 + k)})`, -6 + k * 4, -6, 2, 2) }
  const s = AT.anvil[0]; g.drawImage(s, Math.round(cx - s.width / 2), by - 6 - s.height);
  const st = R && R.pap.state;
  if (st === 'ready') { const s2 = AT[iconOf({ id: R.pap.item.id, lv: (R.pap.item.lv || 1) + 1 })] ? AT['ic_' + R.pap.item.id + '_up'][0] : AT['ic_' + R.pap.item.id][0]; g.drawImage(s2, cx - 8, by - 34 + Math.round(Math.sin(t * 3) * 2)) }
  if (st === 'work') { g.fillStyle = `rgba(255,200,120,${.4 + .3 * Math.sin(t * 20)})`; g.fillRect(cx - 4, by - 18, 8, 3) }
}
// names and prices float over wall guns, perks, the box and the anvil when you're near them
function rDrawLabels(c, cxf, cyf) {
  const px = Math.floor(player.x), py = Math.floor(player.y), L = [];
  for (let y = Math.max(0, py - 6); y <= Math.min(H - 1, py + 6); y++) for (let x = Math.max(0, px - 7); x <= Math.min(W - 1, px + 7); x++) {
    const o = World.objs[idx(x, y)]; if (!o) continue; let a = null, b = null, lock = false, dy = 22;
    if (o.t === 'rwall' && o.buy) { const it = GUNS[o.buy] || MELEE[o.buy], have = state.inv.find(q => q && q.id === o.buy); a = have && GUNS[o.buy] ? gName(have) + ' ammo' : it.n; lock = !R.range && Math.max(1, R.round) < (it.unlock || 1); b = R.range ? 'Free' : lock ? `Round ${it.unlock}` : have && MELEE[o.buy] ? '✓' : have ? ((have.lv || 1) > 1 ? 2500 : Math.round(it.wall / 2)) : it.wall }
    else if (o.t === 'perk') { a = PERKS[o.k].n; b = R.perks[o.k] ? '✓' : PERKS[o.k].cost; lock = !R.power && o.k !== 'second'; dy = 30 }
    else if (o.t === 'box' && !R.boxGone) { a = 'Mystery Box'; b = 950; dy = 38 }
    else if (o.t === 'pap') { a = 'Upgrade Anvil'; b = R.range ? 'Free' : R.power ? `${papCost(1)}+` : 'Power'; lock = !R.power; dy = 30 }
    else if (o.t === 'wave') { a = 'Zombie wave'; b = 'Press'; dy = 26 }
    else if (R.map === 'bay' && bayLabel(o)) { const bl = bayLabel(o); a = bl[0]; b = bl[1]; dy = bl[2]; lock = !!bl[3] }
    else if (curMap() && curMap().label && curMap().label(o)) { const bl = curMap().label(o); a = bl[0]; b = bl[1]; dy = bl[2]; lock = !!bl[3] }
    else continue;
    if (Math.hypot(x + .5 - player.x, y + .5 - player.y) > 6.5) continue;
    L.push([(x * 16 + 8 - cxf) * SC, (y * 16 + 16 - dy - cyf) * SC, a, b, lock]);
  }
  const fs = Math.round(Math.max(13 * dpr, 6 * SC)); c.font = `800 ${fs}px Nunito, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
  for (const [X, Y, a, b, lock] of L) {
    const bs = String(b), wa = c.measureText(a).width, wb = c.measureText(bs).width, pad = fs * .4, w = wa + wb + pad * 3, h = fs * 1.5, x0 = Math.round(X - w / 2), y0 = Math.round(Y - h);
    c.globalAlpha = lock ? .7 : .92; c.fillStyle = 'rgba(20,14,10,.85)'; c.fillRect(x0, y0, w, h);
    c.fillStyle = lock ? '#9a8a7a' : '#fff3c8'; c.fillText(a, x0 + pad, y0 + h / 2);
    c.fillStyle = lock ? '#6a5a4a' : (typeof b === 'number' && R.points < b ? '#8a3a2a' : '#f2c94c'); c.fillRect(x0 + wa + pad * 1.6, y0 + 3, wb + pad * .8, h - 6);
    c.fillStyle = lock ? '#d8c8b8' : '#3a1e08'; c.fillText(bs, x0 + wa + pad * 2, y0 + h / 2);
  }
  c.globalAlpha = 1; c.textBaseline = 'alphabetic';
}
// ---------- HUD ----------
function rHUD(force) {
  const s = selItem(), gun = s && GUNS[s.id], t = rTarget();
  const nx = R.phase === 'break' && !R.escape ? Math.ceil(R.t) : 0, escT = R.escape ? (R.escape.ready ? -1 : Math.ceil(R.escape.t)) : 0, np = R.parts ? Object.keys(R.parts).join() : '';
  const sig = [curMap() && curMap().sig ? curMap().sig() : '', escT, np, R.tide, nx, R.pap.state, R.points, R.round, R.phase, s && s.id, s && s.mag, s && s.res, R.relT > 0, t && t.label, t && t.cost, Object.keys(R.perks).join(), R.insta > 0, R.dbl > 0, Math.round(state.health)].join('|');
  if (sig === hudSig && !force) return; hudSig = sig;
  const rr = $('#rRound'); if (R.range) { rr.innerHTML = '<span class="rangeT">Range</span>'; $('#rPts').innerHTML = '' } else rr.innerHTML = R.round <= 5 && R.round > 0 ? '<span class="tally">' + '<i></i>'.repeat(Math.min(R.round, 4)) + (R.round === 5 ? '<i class="sl"></i>' : '') + '</span>' : (R.round || '');
  $('#rNext').classList.toggle('on', !!nx || !!escT); if (escT) $('#rNext').textContent = escT < 0 ? (R.escMsg || 'The boat is ready! Get to the pier!') : `${R.escName || 'Boat'} ready in ${escT}`; else if (nx) $('#rNext').textContent = `Round ${R.round + 1} starts in ${nx}`;
  $('#btnR').classList.toggle('need', !!(gun && R.relT <= 0 && s.res > 0 && s.mag <= Math.max(1, Math.floor(gMag(s) * .25))));
  if (!R.range) $('#rPts').innerHTML = `<b>${R.points}</b>` + R.pops.map(p => `<span class="pop" style="animation-delay:-${p.t}s">+${p.n}</span>`).slice(-1).join('');
  $('#rPerks').innerHTML = Object.keys(R.perks).map(k => `<i style="background:${PERKS[k].col[0]};border-color:${PERKS[k].col[1]}" title="${PERKS[k].n}">${PERKS[k].n[0]}</i>`).join('') + (R.insta > 0 ? '<img src="' + iconURL('pw_insta') + '">' : '') + (R.dbl > 0 ? '<img src="' + iconURL('pw_double') + '">' : '');
  if (R.parts) $('#rPerks').innerHTML += Object.keys(R.parts).map(k => `<img src="${iconURL('bp_' + k)}" title="${PARTS[k]}" style="animation:none">`).join('');
  $('#rAmmo').innerHTML = gun ? `<span class="${(s.lv || 1) > 1 ? 'up' : ''}">${gName(s)}</span><b>${R.relT > 0 ? 'Reloading…' : s.mag + ' <small>/ ' + s.res + '</small>'}</b>` : `<span>${ITEMS[s ? s.id : 'bat'].n}</span><b>${s && s.id === 'machete' ? 'Slash!' : 'Bonk!'}</b>`;
  const pr = $('#prompt'); if (t && t.kind !== 'info' || (t && t.kind === 'info')) { pr.innerHTML = esc(t.label) + (t.cost ? ` <b class="${R.points >= t.cost ? '' : 'no'}">${t.cost}</b>` : ''); pr.classList.add('on') } else pr.classList.remove('on');
  $('#btnA').classList.toggle('talk', !!(t && t.kind !== 'info' && t.kind !== 'win'));
  const hf = clamp(state.health / R.maxhp, 0, 1); $('#hpF').style.height = hf * 100 + '%'; $('#hpF').style.background = hf > .5 ? '#ef5a3c' : '#b81e10';
  if (curMap() && curMap().hud) curMap().hud();
  renderHotbar();
}

// ---------- sounds ----------
Object.assign(sfx, {
  pistol: () => { noise(.08, .16, 900); tone(160, .08, 'square', .05, 0, 70) },
  shotgun: () => { noise(.25, .25, 300); tone(90, .2, 'square', .07, 0, 40) },
  smg: () => { noise(.05, .12, 1400); tone(200, .04, 'square', .03, 0, 100) },
  rifle: () => { noise(.18, .22, 500); tone(120, .15, 'sawtooth', .05, 0, 50); noise(.05, .05, 3000, .2) },
  zap: () => { tone(1400, .25, 'sawtooth', .04, 0, 200); tone(900, .2, 'square', .03, .03, 2000); noise(.15, .06, 4000) },
  empty: () => tone(1200, .03, 'square', .03),
  reload1: () => { noise(.04, .08, 3000); tone(700, .03, 'square', .02, .05) },
  reload2: () => { noise(.05, .1, 2500); tone(900, .04, 'square', .03, .02) },
  buy: () => { [1046, 1318, 1568].forEach((f, i) => tone(f, .1, 'square', .025, i * .05)) },
  perk: () => { noise(.3, .05, 600); [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, .14, 'triangle', .04, .3 + i * .09)) },
  power: () => { tone(60, 1.4, 'sawtooth', .06, 0, 240); [262, 330, 392, 523].forEach((f, i) => tone(f, .3, 'square', .025, .9 + i * .12)) },
  box: () => { [784, 988, 1175, 988, 784, 1175, 1318, 1175, 988, 1318, 1568].forEach((f, i) => tone(f, .18, 'triangle', .035, i * .22)) },
  boxDone: () => { [1046, 1568].forEach((f, i) => tone(f, .2, 'triangle', .04, i * .1)) },
  teddy: () => { tone(330, .4, 'sine', .05, 0, 300); tone(220, .7, 'sine', .05, .35, 150) },
  board: () => { noise(.06, .14, 500); tone(150, .06, 'square', .04, 0, 110) },
  powerup: () => { [523, 659, 784].forEach(f => tone(f, .6, 'triangle', .035)); tone(1046, .6, 'sine', .03, .1) },
  roundStart: () => { [110, 98, 82, 73].forEach((f, i) => tone(f, .7, 'sawtooth', .05, i * .45)); sfx.groan(1) },
  revolver: () => { noise(.12, .2, 700); tone(130, .12, 'square', .06, 0, 55) },
  bow: () => { tone(600, .06, 'triangle', .04, 0, 200); noise(.08, .06, 2500) },
  flame: () => noise(.09, .05, 300),
  boom: () => { noise(.06, .1, 1200); tone(220, .1, 'square', .03, 0, 120) },
  ar: () => { noise(.05, .14, 1100); tone(180, .05, 'square', .035, 0, 90) },
  ar2: () => { noise(.08, .18, 700); tone(120, .08, 'sawtooth', .045, 0, 60) },
  ray: () => { tone(1800, .14, 'square', .03, 0, 400); tone(900, .12, 'sine', .03, .02, 1600) },
  nail: () => { noise(.03, .08, 2500); tone(700, .03, 'square', .02, 0, 300) },
  kaboom: () => { noise(.5, .3, 120); tone(60, .5, 'sawtooth', .08, 0, 30) },
  clang: () => { tone(1800, .15, 'triangle', .04, 0, 1700); tone(900, .25, 'square', .02, 0, 880); noise(.05, .08, 3000) },
  roundEnd: () => { [147, 175, 220, 294].forEach((f, i) => tone(f, .6, 'triangle', .045, i * .3)) },
});

// ---------- hooks into the camp game ----------
// zombies can climb through windows once the boards are gone; nobody else can
{ const bSolid = World.solid.bind(World); World.solid = function (x, y) { if (GM === 'rounds' && this.zm) { const o = inb(x, y) && this.objs[idx(x, y)]; if (o && o.t === 'win' && o.hp <= 0) return false } return bSolid(x, y) } }
boot();
