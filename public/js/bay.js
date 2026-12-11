// My Little Zombieland — DRIFTWOOD BAY: a Town Rounds map where a river runs into the ocean.
// Zombies wade out of the water. A raft crosses the river, a drawbridge can be raised to cut zombies off,
// a rope bridge leads to Gull Island, the tide comes and goes every 3 rounds, there's a zap trap on the pier,
// fuel barrels you can shoot, and a hidden way out: find 3 boat parts, fix the boat and escape.
'use strict';
const SHALLOW = 3, DOCK = 4;
const BAY_ZONES = { pier: 'Boardwalk Pier', village: 'Fishing Village', light: 'Lighthouse Point', cove: 'Shipwreck Cove', island: 'Gull Island' };
Object.assign(ZONES, BAY_ZONES);
Object.assign(OBJ, { lhouse: { solid: 1 }, bell: { solid: 1 }, lever: { solid: 1 }, trap: { solid: 1 }, fuel: { solid: 1 }, boat: { solid: 1 }, bpart: { solid: 0 }, wreck: { solid: 1 }, rope: { solid: 1 }, bridge: { solid: 0 } });
const PARTS = { prop: 'Propeller', engine: 'Engine', wheel: 'Ship’s Wheel' };
// the river's middle, top to bottom: [y, x]
const RIVER = [[0, 31], [5, 31], [9, 29], [14, 30], [19, 28], [24, 28], [29, 27], [40, 26]];
function riverX(y) { for (let k = 1; k < RIVER.length; k++) { const [y0, x0] = RIVER[k - 1], [y1, x1] = RIVER[k]; if (y <= y1) return x0 + (x1 - x0) * (y - y0) / (y1 - y0) } return 26 }
function bayZone(x, y) { if (y >= 32 && x >= 34) return 'island'; if (x < riverX(y)) return y < 17 ? 'village' : 'pier'; return y < 15 ? 'cove' : 'light' }
const isWet = (x, y) => { if (!inb(x, y)) return true; const g = World.ground[idx(x, y)]; return g === WATER || g === SHALLOW };

function genBay() {
  makeBayArt();
  const g = World.ground = new Uint8Array(W * H).fill(GRASS), o = World.objs = new Array(W * H).fill(null), put = (x, y, ob) => { o[idx(x, y)] = ob }, G = (x, y, v) => { if (inb(x, y)) g[idx(x, y)] = v };
  World.soil = {}; if (!World.CAMP0) World.CAMP0 = World.CAMP; World.CAMP = { x0: -99, y0: -99, x1: -98, y1: -98 }; World.sandy = true;
  // beach sand, the ocean, the river and Gull Island
  for (let y = 26; y <= 30; y++) for (let x = 0; x < W; x++) G(x, y, DIRT);
  for (let y = 31; y < H; y++) for (let x = 0; x < W; x++) G(x, y, WATER);
  for (let y = 0; y < 33; y++) { const c = riverX(y); for (let x = 0; x < W; x++) { const d = Math.abs(x + .5 - c); if (d < 1.7) G(x, y, WATER); else if (d < 2.9 && g[idx(x, y)] !== WATER) G(x, y, SHALLOW) } }
  for (let y = 31; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x + .5 - 41) / 5.2, (y + .5 - 35.6) / 2.6); if (d < .78) G(x, y, d < .45 ? GRASS : DIRT) }
  // sandy paths through the village and lighthouse point
  for (let y = 3; y <= 16; y++) for (const x of [12, 13]) G(x, y, DIRT);
  for (let x = 2; x <= 25; x++) for (const y of [10, 11]) if (!isWet(x, y)) G(x, y, DIRT);
  for (let y = 16; y <= 26; y++) for (const x of [37, 38]) G(x, y, DIRT);
  for (let x = 33; x <= 45; x++) for (const y of [7, 8]) if (!isWet(x, y)) G(x, y, DIRT);
  // a small inlet in the cove where zombies wash up
  for (let y = 5; y <= 11; y++) for (let x = 44; x < W; x++) G(x, y, x > 45 ? WATER : SHALLOW);
  // woods around the top and sides (not over water)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, y, W - 1 - x); if (e < 2 && !isWet(x, y) && y < 26) put(x, y, { t: 'wild', k: pick(['oak', 'tree2']), v: ri(0, 3) }) }
  // the pier: a wooden dock out into the ocean, with the old boat at the end
  for (let y = 31; y <= 37; y++) for (const x of [8, 9]) G(x, y, DOCK);
  for (let y = 36; y <= 37; y++) for (let x = 6; x <= 11; x++) G(x, y, DOCK);
  put(12, 37, { t: 'boat' });
  // walls between the areas (they run right into the river so you can't wade around them)
  const wall = (x0, x1, y) => { for (let x = x0; x <= x1; x++) { if (g[idx(x, y)] === WATER) continue; if (g[idx(x, y)] === SHALLOW) G(x, y, DIRT); put(x, y, { t: 'rwall' }) } };
  wall(2, Math.floor(riverX(17)) - 1, 17); wall(Math.ceil(riverX(15)), 45, 15);
  const door = (cells, cost, to2, id) => cells.forEach(([x, y]) => put(x, y, { t: 'door', cost, to2, id }));
  door([[11, 17], [12, 17]], 750, ['pier', 'village'], 'gate'); door([[38, 15], [39, 15]], 1000, ['cove', 'light'], 'rocks');
  // drawbridge over the river (pier <-> lighthouse) and the rope bridge to the island
  const bridgeRow = (y, id) => { let w = null, e = null; for (let x = 2; x < W - 2; x++) if (isWet(x, y)) { if (w === null) w = x; e = x } for (let x = w; x <= e; x++) put(x, y, { t: 'bridge', id }); return [w, e] };
  const [bw] = bridgeRow(22, 'draw'), [, be] = bridgeRow(23, 'draw');
  put(bw - 1, 21, { t: 'lever', id: 'draw' }); put(be + 1, 21, { t: 'lever', id: 'draw' });
  for (let y = 31; y <= 33; y++) if (isWet(41, y)) put(41, y, { t: 'bridge', id: 'rope' });
  put(40, 30, { t: 'rope', id: 'rope' }); put(42, 30, { t: 'rope', id: 'rope' });
  // the raft across the river between the village and the cove
  const ry = 8; let rw = null, re = null; for (let x = 2; x < W - 2; x++) if (isWet(x, ry)) { if (rw === null) rw = x; re = x }
  R.raft = { y: ry, xs: [rw + .5, re + .5], banks: [rw - 1, re + 1], at: 0, x: rw + .5, moving: 0, rider: false };
  put(rw - 1, ry - 1, { t: 'bell', side: 0 }); put(re + 1, ry - 1, { t: 'bell', side: 1 });
  // the lighthouse (power switch at its door), the shipwreck, buildings
  const foot = (x0, yb, w, h, ob) => { for (let y = yb - h + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) put(x, y, (x === x0 && y === yb) ? ob : { t: 'part', ox: x0, oy: yb }) };
  foot(41, 20, 2, 2, { t: 'lhouse' }); put(39, 20, { t: 'power' });
  foot(34, 12, 4, 2, { t: 'wreck' });
  const bld = (k, x0, yb) => { const s = AT[k][0], w = Math.ceil(s.width / 16), hs = Math.max(2, Math.round(s.height / 16 * .55)); foot(x0, yb, w, hs, { t: 'bld', k, w }) };
  bld('bld_houseA', 3, 7); bld('bld_houseE', 16, 7); bld('bld_houseC', 20, 15); bld('bld_houseB', 3, 15);
  bld('bld_houseF', 42, 27); bld('bld_carpenter', 31, 5);
  const stall = (k, x0, yb) => foot(x0, yb, 3, 2, { t: 'bld', k, w: 3 });
  stall('stall_blue', 15, 21); stall('stall_red', 3, 21);
  put(8, 13, { t: 'well' });
  // wall guns on signboards, perks, the anvil, box spots
  put(5, 24, { t: 'rwall', buy: 'pistol' }); put(19, 25, { t: 'rwall', buy: 'shotgun' }); put(9, 4, { t: 'rwall', buy: 'smg' }); put(34, 18, { t: 'rwall', buy: 'rifle' });
  put(23, 19, { t: 'perk', k: 'second' }); put(6, 9, { t: 'perk', k: 'quick' }); put(44, 3, { t: 'perk', k: 'fizz' }); put(44, 21, { t: 'perk', k: 'tough' });
  put(40, 5, { t: 'pap' });
  R.boxSpots = [[21, 4], [42, 12], [35, 27], [38, 35]]; R.boxAt = ri(0, 2); placeBox();
  // the zap trap on the pier, fuel barrels, boat parts
  put(11, 30, { t: 'trap' }); R.trapCells = []; for (let y = 31; y <= 35; y++) for (const x of [8, 9]) R.trapCells.push([x, y]);
  R.fuelSpots = [[15, 27], [21, 29], [10, 6], [34, 24], [43, 29], [36, 4], [7, 19]]; for (const [x, y] of R.fuelSpots) put(x, y, { t: 'fuel' });
  put(44, 13, { t: 'bpart', k: 'prop' }); put(43, 36, { t: 'bpart', k: 'engine' }); put(44, 18, { t: 'bpart', k: 'wheel' }); R.parts = {};
  // lamps
  for (const [x, y] of [[10, 19], [17, 19], [6, 28], [16, 28], [22, 26], [10, 30], [7, 3], [18, 3], [15, 12], [4, 12], [35, 20], [40, 25], [36, 29], [33, 3], [42, 9], [36, 10], [39, 34]]) if (!o[idx(x, y)] && !isWet(x, y)) put(x, y, { t: 'slamp' });
  // the tide: a sandbar from the pier beach to the island, and the edge of the beach
  R.tide = 'high'; R.tideCells = []; R.tidePending = [];
  for (let k = 0; k <= 30; k++) { const f = k / 30, cx = 13 + (35 - 13) * f, cy = 31.5 + 3.2 * f * f; for (const dy of [0, 1]) { const x = Math.round(cx), y = Math.round(cy) + dy; if (inb(x, y) && g[idx(x, y)] === WATER && !o[idx(x, y)]) R.tideCells.push([x, y, 'bar']) } }
  for (let x = 2; x < W - 2; x++) if (g[idx(x, 30)] === DIRT && !o[idx(x, 30)]) R.tideCells.push([x, 30, 'beach']);
  setTide('high', true);
  // clutter: crates, barrels, rocks, bushes; only kept if everything stays reachable
  bayClutter();
  // where zombies come from: deep water next to each area
  R.spawns = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[idx(x, y)] !== WATER || o[idx(x, y)]) continue; let zone = null;
    for (let r = 1; r <= 3 && !zone; r++) for (let dy = -r; dy <= r && !zone; dy++) for (let dx = -r; dx <= r; dx++) { const a = x + dx, b = y + dy; if (!inb(a, b) || isWet(a, b) || g[idx(a, b)] === DOCK) continue; zone = bayZone(a, b); break }
    if (zone) R.spawns.push([x, y, zone]);
  }
  R.start = [12.5, 24.7]; R.open = { pier: 1 }; R.drawT = 0; R.drawDown = false; R.ropeFixed = false; R.trapT = 0; R.trapCD = 0; R.escape = null;
}
function setTide(t, instant) {
  R.tide = t; R.tidePending = R.tideCells.slice();
  if (instant) applyTide();
}
function applyTide() {   // cells under the player change once they step off
  const left = [];
  for (const c of R.tidePending) { const [x, y, k] = c; if (Math.hypot(x + .5 - player.x, y + .5 - player.y) < 1.4 && player) { left.push(c); continue } World.ground[idx(x, y)] = R.tide === 'low' ? DIRT : k === 'bar' ? WATER : SHALLOW }
  R.tidePending = left; FF.dirty = 1;
}
function bayClutter() {
  const o = World.objs, kinds = ['crate', 'crate', 'barrel', 'boulder', 'stump', 'bush', 'barrel', 'minecart'], must = [];
  const keep = new Set(), near = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (inb(xx, yy)) keep.add(idx(xx, yy)) };
  o.forEach((q, i) => { if (!q) return; const x = i % W, y = (i / W) | 0; if (['door', 'perk', 'power', 'pap', 'bell', 'lever', 'trap', 'fuel', 'bpart', 'rope', 'boat', 'bridge'].includes(q.t) || (q.t === 'rwall' && q.buy)) { near(x, y, 1); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inb(x + dx, y + dy) && !bayBlocked(x + dx, y + dy, true)) must.push(idx(x + dx, y + dy)) } });
  for (const [x, y] of R.boxSpots) { near(x, y, 1); must.push(idx(x, y + 1)) }
  near(12, 24, 2);
  let placed = 0;
  for (let tries = 0; tries < 500 && placed < 55; tries++) {
    const cx = ri(3, 44), cy = ri(3, 30), n = ri(1, 3), k0 = pick(kinds);
    for (let j = 0; j < n; j++) {
      const x = cx + ri(-1, 1), y = cy + ri(-1, 1), i = idx(x, y);
      if (!inb(x, y) || keep.has(i) || isWet(x, y) || World.ground[i] === DOCK || bayZone(x, y) !== bayZone(cx, cy)) continue;
      if (o[i] && !['grass', 'deco'].includes(o[i].t)) continue;
      const before = o[i]; o[i] = { t: 'junk', k: j && Math.random() < .5 ? pick(kinds) : k0 };
      if (bayReachOK(must)) placed++; else o[i] = before;
    }
  }
  for (let k = 0; k < 50; k++) { const x = ri(3, 44), y = ri(3, 29); if (!o[idx(x, y)] && World.ground[idx(x, y)] === GRASS) o[idx(x, y)] = Math.random() < .6 ? { t: 'grass', v: ri(0, 7) } : { t: 'deco', v: ri(0, 7) } }
}
// for the layout check: can you walk there if every door is open, both bridges are down and the raft runs?
function bayBlocked(x, y, all) {
  if (!inb(x, y)) return true; const gr = World.ground[idx(x, y)], q = World.objs[idx(x, y)];
  if (q && q.t === 'bridge') return false; if (q && q.t === 'door' && all) return false;
  if (gr === WATER) return true; if (q && OBJ[q.t] && OBJ[q.t].solid) return true; return false;
}
function bayReachOK(must) {
  const seen = new Uint8Array(W * H), st = [idx(12, 24)]; seen[st[0]] = 1; const raft = R.raft, link = [idx(raft.banks[0], raft.y), idx(raft.banks[1], raft.y)];
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]; if (i === link[0]) nb.push([raft.banks[1], raft.y]); if (i === link[1]) nb.push([raft.banks[0], raft.y]);
    for (const [a, b] of nb) { if (bayBlocked(a, b, true)) continue; const ni = idx(a, b); if (!seen[ni]) { seen[ni] = 1; st.push(ni) } } }
  return must.every(i => seen[i]);
}

// ---------- zombies come out of the water ----------
function bSpawnZombie() {
  const open = R.spawns.filter(s => R.open[s[2]] && Math.hypot(s[0] + .5 - player.x, s[1] + .5 - player.y) > 6.5);
  if (!open.length) return false;
  const [x, y] = pick(open), r = R.round, sprint = r >= 4 && Math.random() < Math.min(.16 * (r - 3), .8), jog = !sprint && r >= 2 && Math.random() < Math.min(.25 * (r - 1), .9), hp = zHp(r);
  zombies.push({ x: x + .5, y: y + .8, v: ri(0, ZFR.length - 1), kind: 'horde', run: sprint, hp, max: hp, sp: (sprint ? 2.2 : jog ? 1.45 : r === 1 ? .8 : .9) * rnd(.92, 1.1), dir: 's', side: 1, at: rnd(0, 5), moving: false,
    st: 'chase', wt: 0, wx: x, wy: y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: rnd(2, 8), spawn: .8, dmg: 50, wet: 1 });
  return true;
}
// zombies swim (slowly); nobody else can go in deep water. Bridges you can walk on when they're down.
{ const s0 = World.solid; World.solid = function (x, y) {
  if (GM === 'rounds' && R && R.map === 'bay' && inb(x, y)) {
    const q = this.objs[idx(x, y)], gr = this.ground[idx(x, y)];
    if (q && q.t === 'bridge') { const down = q.id === 'draw' ? R.drawDown : R.ropeFixed; if (down) return false; return !this.zm }
    if (gr === WATER && !q) return !this.zm;
    if (gr === DOCK && !q) return false;
  }
  return s0.call(this, x, y);
} }
{ const c0 = zCost; zCost = function (x, y) {
  if (GM === 'rounds' && R && R.map === 'bay' && inb(x, y)) {
    const q = World.objs[idx(x, y)], gr = World.ground[idx(x, y)];
    if (q && q.t === 'bridge') { const down = q.id === 'draw' ? R.drawDown : R.ropeFixed; return down ? 1 : 2.5 }
    if (gr === WATER && !q) return 2.5; if (gr === SHALLOW && !q) return 1.4;
  }
  return c0(x, y);
} }
// how fast you move here: water and shallows slow you down
function bayMoveMul(x, y, zombie) {
  if (GM !== 'rounds' || !R || R.map !== 'bay') return 1; const cx = Math.floor(x), cy = Math.floor(y); if (!inb(cx, cy)) return 1;
  const q = World.objs[idx(cx, cy)]; if (q && q.t === 'bridge' && (q.id === 'draw' ? R.drawDown : R.ropeFixed)) return 1;
  const gr = World.ground[idx(cx, cy)]; return gr === WATER ? (zombie ? .55 : 1) : gr === SHALLOW ? (zombie ? .75 : .65) : 1;
}

// ---------- every frame ----------
function bayUpdate(dt) {
  // walking into a new area opens it (more zombies start coming from its water)
  const z = bayZone(Math.floor(player.x), Math.floor(player.y)); if (!R.riding && !R.open[z] && !isWet(Math.floor(player.x), Math.floor(player.y))) { R.open[z] = 1; banner(BAY_ZONES[z]) }
  if (R.tidePending.length) applyTide();
  // raft
  const rf = R.raft;
  if (rf.moving) {
    const to = rf.xs[rf.goal]; rf.x += Math.sign(to - rf.x) * dt * 1.6; if (Math.abs(to - rf.x) < .06) { rf.x = to; rf.moving = 0; rf.at = rf.goal; if (R.riding) { R.riding = false; player.x = rf.banks[rf.at] + .5; player.y = rf.y + .7; sfx.board() } }
    if (R.riding) { player.x = rf.x; player.y = rf.y + .65 }
  }
  // drawbridge comes back down after being raised
  if (R.drawT > 0) { R.drawT -= dt; if (R.drawT <= 0) { R.drawDown = true; FF.dirty = 1; sfx.clang(); toast('The drawbridge is back down.') } }
  // zap trap
  R.trapCD = Math.max(0, R.trapCD - dt);
  if (R.trapT > 0) {
    R.trapT -= dt; if (Math.random() < dt * 10) sfx.zap();
    for (const q of zombies) { if (q.dead || q.spawn > 0) continue; if (R.trapCells.some(([x, y]) => Math.floor(q.x) === x && Math.floor(q.y - .1) === y)) { q.dead = 1; q.fade = 1; poof(q.x, q.y); R.kills++; if (q.kind === 'horde') R.killed++ } }
    if (R.trapCells.some(([x, y]) => Math.floor(player.x) === x && Math.floor(player.y - .1) === y) && player.inv <= 0) rHurtPlayer({ dmg: 50, x: player.x, y: player.y + 1 });
  }
  // fixing the boat: hold out until it's ready
  if (R.escape && !R.escape.ready) { R.escape.t -= dt; if (R.escape.t <= 0) { R.escape.ready = true; banner('The boat is ready! Get to the pier!'); sfx.powerup() } }
  // fuel barrels that are about to blow (chain reactions)
  if (R.booms) { for (const b of R.booms) b.t -= dt; const go = R.booms.filter(b => b.t <= 0); R.booms = R.booms.filter(b => b.t > 0); for (const b of go) blowFuel(b.x, b.y) }
}
function bayNextRound() {
  // every 3 rounds the tide turns
  if (R.round > 1 && (R.round - 1) % 3 === 0) { setTide(R.tide === 'high' ? 'low' : 'high'); if (R.tide === 'low') { banner('Low tide!'); toast('The water went out: a sandbar runs from the pier beach to Gull Island.') } else { banner('High tide!'); toast('The water is coming back in. The sandbar is going under!') } sfx.splash() }
  // fuel barrels come back each round
  for (const [x, y] of R.fuelSpots) if (!World.objs[idx(x, y)] && !isWet(x, y) && Math.hypot(x + .5 - player.x, y + .5 - player.y) > 1.5) World.objs[idx(x, y)] = { t: 'fuel' };
}

// ---------- things to press ----------
function bayTargetAt(o, x, y) {
  if (o.t === 'bell') { const rf = R.raft; if (rf.moving) return { kind: 'info', label: 'The raft is on its way…' }; if (rf.at === o.side) return { kind: 'bay_ride', o, x, y, label: `Ride the raft across`, cost: 250 }; return { kind: 'bay_call', o, x, y, label: 'Ring the bell to call the raft' } }
  if (o.t === 'lever' && o.id === 'draw') { if (!R.drawDown && R.drawT <= 0) return { kind: 'bay_lower', o, x, y, label: 'Lower the drawbridge', cost: 1000 }; if (R.drawT > 0) return { kind: 'info', label: `The drawbridge is up (${Math.ceil(R.drawT)}s)` }; return { kind: 'bay_raise', o, x, y, label: 'Raise the drawbridge for 25s (zombies have to swim)', cost: 500 } }
  if (o.t === 'rope') { if (R.ropeFixed) return { kind: 'info', label: 'Rope bridge to Gull Island' }; return { kind: 'bay_rope', o, x, y, label: 'Fix the rope bridge to Gull Island', cost: 1250 } }
  if (o.t === 'trap') { if (!R.power) return { kind: 'info', label: 'Zap trap — needs the power on' }; if (R.trapT > 0) return { kind: 'info', label: 'The trap is on!' }; if (R.trapCD > 0) return { kind: 'info', label: `Zap trap recharging (${Math.ceil(R.trapCD)}s)` }; return { kind: 'bay_trap', o, x, y, label: 'Zap trap: electrify the pier for 20s', cost: 1000 } }
  if (o.t === 'bpart') return { kind: 'bay_part', o, x, y, label: `Pick up the ${PARTS[o.k]}` };
  if (o.t === 'boat') { const n = Object.keys(R.parts).length;
    if (R.escape && R.escape.ready) return { kind: 'bay_escape', o, x, y, label: 'ESCAPE! Board the boat' };
    if (R.escape) return { kind: 'info', label: `Fixing the boat… hold out ${Math.ceil(R.escape.t)}s` };
    if (n < 3) return { kind: 'info', label: `A broken boat. It needs a Propeller, an Engine and a Ship’s Wheel (${n}/3)` };
    return { kind: 'bay_fix', o, x, y, label: 'Fix the boat (then hold out 60 seconds)' } }
  if (o.t === 'fuel') return { kind: 'info', label: 'Fuel barrel — shoot it!' };
  return null;
}
function bayAct(t) {
  const rf = R.raft;
  if (t.kind === 'bay_ride') { if (!spend(250)) return; R.riding = true; rf.goal = 1 - rf.at; rf.moving = 1; player.x = rf.x; player.y = rf.y + .65; sfx.bell(); return }
  if (t.kind === 'bay_call') { rf.goal = t.o.side; rf.moving = 1; sfx.bell(); toast('The raft is coming.'); return }
  if (t.kind === 'bay_lower') { if (!spend(1000)) return; R.drawDown = true; FF.dirty = 1; sfx.clang(); sfx.crash(); banner('Drawbridge down'); return }
  if (t.kind === 'bay_raise') {
    const onIt = (x, y) => { const q = World.objs[idx(Math.floor(x), Math.floor(y - .1))]; return q && q.t === 'bridge' && q.id === 'draw' };
    if (onIt(player.x, player.y)) { toast('Get off the bridge first!'); return }
    if (!spend(500)) return; R.drawDown = false; R.drawT = 25; FF.dirty = 1; sfx.clang(); banner('Drawbridge up!');
    for (const z of zombies) if (!z.dead && onIt(z.x, z.y)) { z.stun = 1; chips(z.x, z.y, '#7ec8f2', 8) }   // splash!
    return;
  }
  if (t.kind === 'bay_rope') { if (!spend(1250)) return; R.ropeFixed = true; FF.dirty = 1; sfx.build(); banner('Rope bridge fixed'); return }
  if (t.kind === 'bay_trap') { if (!spend(1000)) return; R.trapT = 20; R.trapCD = 60; sfx.power(); banner('ZAP!'); return }
  if (t.kind === 'bay_part') { R.parts[t.o.k] = 1; World.place(t.x, t.y, null); const n = Object.keys(R.parts).length; banner(`${PARTS[t.o.k]} found! (${n}/3)`); sfx.powerup(); if (n === 3) toast('All 3 parts! Take them to the broken boat at the end of the pier.'); hudSig = ''; return }
  if (t.kind === 'bay_fix') { R.escape = { t: 60, ready: false }; banner('Hold out for 60 seconds!', true); sfx.roundStart(); if (R.phase === 'break') { R.t = 0 } return }
  if (t.kind === 'bay_escape') { escapeWin(); return }
}
function escapeWin() {
  sleeping = true; sfx.win(); setTimeout(() => sfx.morning(), 600);
  let n = 0; try { n = +(localStorage.getItem('mlz_escapes') || 0) + 1; localStorage.setItem('mlz_escapes', n) } catch (e) { }
  const el = $('#over'); el.querySelector('.otitle').textContent = 'You escaped!';
  el.querySelector('.o1').textContent = `You sailed away from Driftwood Bay in round ${R.round}.`;
  el.querySelector('.o2').innerHTML = `<div class="kv"><span>Zombies bonked</span><b>${R.kills}</b></div><div class="kv"><span>Points earned</span><b>${R.earned}</b></div><div class="kv"><span>Times escaped</span><b>${n}</b></div>`;
  setTimeout(() => el.classList.add('on'), 700);
  $('#oAgain').onclick = () => { sfx.tap(); el.classList.remove('on'); sleeping = false; startRounds(state.look, false, 'bay') };
  $('#oQuit').onclick = () => { sfx.tap(); sleeping = false; endRounds() };
}

// ---------- fuel barrels ----------
// a bullet that stops at a fuel barrel blows it up
function bayBulletEnd(ox, oy, dx, dy, end) {
  const x = ox + dx * (end + .25), y = oy + dy * (end + .25), cx = Math.floor(x), cy = Math.floor(y), q = World.get(cx, cy);
  if (q && q.t === 'fuel') blowFuel(cx, cy);
}
function blowFuel(x, y) {
  const q = World.get(x, y); if (!q || q.t !== 'fuel') return; World.place(x, y, null); FF.dirty = 1;
  const ex = x + .5, ey = y + .5; shake(.45); sfx.kaboom();
  for (let k = 0; k < 30; k++) parts.push({ x: ex + rnd(-.3, .3), y: ey + .3, z: .3, vx: rnd(-3.5, 3.5), vy: rnd(-2.5, 2.5), vz: rnd(1, 4.5), col: pick(['#ffb03a', '#ffe86a', '#ef5a3c', '#6a6a78', '#3a3a44']), life: rnd(.3, .8), smoke: 1 });
  for (const z of zombies) if (!z.dead && z.spawn <= 0 && Math.hypot(z.x - ex, z.y - ey) < 2.6) hurtZombie(z, 120, false);
  if (Math.hypot(player.x - ex, player.y - ey) < 1.8 && !R.range) rHurtPlayer({ dmg: 50, x: ex, y: ey });
  (R.booms = R.booms || []); for (const [a, b] of R.fuelSpots) { const o2 = World.get(a, b); if (o2 && o2.t === 'fuel' && Math.hypot(a - x, b - y) < 2.8) R.booms.push({ x: a, y: b, t: .18 }) }
}

// ---------- drawing ----------
const SAND = ['#e8c98a', '#d8b474', '#f4dca4'];
// shallows, docks, bridges and the raft are drawn on the ground, under everything else
function bayDrawGround(g, x0, y0, x1, y1, t) {
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
    const gr = World.ground[idx(x, y)], px = x * 16, py = y * 16;
    if (gr === SHALLOW) { g.fillStyle = 'rgba(210,240,250,.28)'; g.fillRect(px, py, 16, 16); if (hash(x, y) < .3) { g.fillStyle = `rgba(255,255,255,${.3 + .2 * Math.sin(t * 2 + x)})`; g.fillRect(px + 3 + Math.round(Math.sin(t + y) * 2), py + 8, 6, 1) } }
    if (gr === DOCK) { g.fillStyle = '#3a2a1e'; g.fillRect(px, py + 14, 16, 2); for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#a8784a' : '#b88a58'; g.fillRect(px, py + k * 4, 16, 3); g.fillStyle = '#6a4a2e'; g.fillRect(px, py + k * 4 + 3, 16, 1) } g.fillStyle = '#5a3a22'; g.fillRect(px + 7, py, 1, 16) }
    const q = World.objs[idx(x, y)];
    if (q && q.t === 'bridge') {
      const down = q.id === 'draw' ? R.drawDown : R.ropeFixed;
      if (q.id === 'draw') {
        if (down) { for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#8a6a4a' : '#9a7a52'; g.fillRect(px + k * 4, py, 3, 16); g.fillStyle = '#4a3020'; g.fillRect(px + k * 4 + 3, py, 1, 16) } g.fillStyle = '#3a2a1e'; g.fillRect(px, py, 16, 1); g.fillRect(px, py + 15, 16, 1) }
        else { const L = !isWet(x - 1, y) || (World.get(x - 1, y) && World.get(x - 1, y).t !== 'bridge'), Rt = !(World.get(x + 1, y) && World.get(x + 1, y).t === 'bridge'); if (L || Rt) { g.fillStyle = '#5a3a22'; g.fillRect(px + (L ? 0 : 10), py + 2, 6, 12) } }
      } else if (down) { g.fillStyle = '#c8b89a'; g.fillRect(px + 2, py, 1, 16); g.fillRect(px + 13, py, 1, 16); for (let k = 0; k < 16; k += 3) { g.fillStyle = '#9a7a52'; g.fillRect(px + 3, py + k, 10, 2) } }
      else { g.fillStyle = 'rgba(200,184,154,.6)'; g.fillRect(px + 2, py, 1, 6 + Math.round(Math.sin(t + y) * 2)); g.fillRect(px + 13, py, 1, 5) }
    }
  }
  // the raft
  const rf = R.raft, rx = rf.x * 16, ry = rf.y * 16 + 8 + Math.sin(t * 2) * 1;
  if (rx > x0 * 16 - 32 && rx < x1 * 16 + 32) {
    g.fillStyle = 'rgba(20,40,60,.3)'; g.fillRect(rx - 13, ry + 5, 26, 4);
    g.fillStyle = INK; g.fillRect(rx - 13, ry - 6, 26, 12); for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#a8784a' : '#c09060'; g.fillRect(rx - 12 + k * 5, ry - 5, 4, 10) } g.fillStyle = '#6a4a2e'; g.fillRect(rx - 12, ry - 2, 24, 1); g.fillRect(rx - 12, ry + 2, 24, 1);
  }
  // the zap trap crackling over the pier
  if (R.trapT > 0) for (const [x, y] of R.trapCells) { if (Math.random() < .5) continue; g.strokeStyle = `rgba(170,230,255,${rnd(.5, 1)})`; g.lineWidth = 1; g.beginPath(); let a = x * 16 + rnd(0, 16), b = y * 16; g.moveTo(a, b); for (let k = 0; k < 4; k++) { a += rnd(-4, 4); b += 4; g.lineTo(a, b) } g.stroke() }
}
function bayDrawObj(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) };
  const shadow = w => { g.fillStyle = 'rgba(30,20,10,.25)'; g.beginPath(); g.ellipse(cx, by - 1, w, w * .35, 0, 0, 7); g.fill() };
  switch (o.t) {
    case 'lhouse': { // tall red-and-white tower (owner is the bottom-left of a 2x2 base)
      const X = x * 16 + 16; g.fillStyle = 'rgba(30,20,10,.3)'; g.beginPath(); g.ellipse(X, by - 2, 16, 5, 0, 0, 7); g.fill();
      const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, by + b, w, h) };
      Q(INK, -13, -8, 26, 8); Q('#8e867c', -12, -7, 24, 6);
      for (let k = 0; k < 6; k++) { const w2 = 20 - k * 1.2, yy = -8 - (k + 1) * 10; Q(INK, -w2 / 2 - 1, yy, w2 + 2, 10); Q(k % 2 ? '#f4efe4' : '#c8321e', -w2 / 2, yy, w2, 10); Q('rgba(0,0,0,.15)', w2 / 2 - 3, yy, 3, 10) }
      Q(INK, -3, -16, 6, 8); Q('#5a3a22', -2, -15, 4, 7);
      Q(INK, -10, -72, 20, 4); Q('#6a6e78', -9, -71, 18, 2);
      Q(INK, -7, -84, 14, 13); Q(R.power ? '#ffe9a0' : '#3a4450', -6, -83, 12, 11); Q(INK, -2, -83, 1, 11); Q(INK, 2, -83, 1, 11);
      Q(INK, -8, -88, 16, 5); Q('#c8321e', -7, -87, 14, 3); Q(INK, -1, -92, 2, 4);
      break;
    }
    case 'wreck': { // a beached boat, broken in half
      const X = x * 16 + 32; shadow(30);
      const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, by + b, w, h) };
      Q(INK, -30, -18, 60, 16); Q('#7a5232', -29, -17, 58, 14); Q('#9a6a42', -29, -17, 58, 3); for (let k = -26; k < 28; k += 6) Q('#5a3a22', k, -14, 1, 11);
      Q(INK, -6, -18, 10, 16); Q('#1a1418', -5, -16, 8, 12); Q(INK, 14, -46, 3, 30); Q('#8a6a4a', 15, -45, 1, 28); Q('#e8e0cc', 17, -42, 10, 14); Q('#c8c0a8', 17, -30, 10, 2);
      break;
    }
    case 'bell': shadow(6); P(INK, -1, -22, 2, 22); P(INK, -6, -24, 12, 3); P('#8a6a4a', -5, -23, 10, 1); P(INK, -4, -21, 8, 8); P('#d8a83a', -3, -20, 6, 6); P('#ffe08a', -3, -20, 2, 3); break;
    case 'lever': shadow(6); P(INK, -5, -10, 10, 10); P('#6a6e78', -4, -9, 8, 8); P(INK, -1, R.drawDown ? -18 : -12, 2, 8); P('#c8321e', -2, R.drawDown ? -20 : -6, 4, 3); break;
    case 'rope': shadow(5); P(INK, -2, -18, 4, 18); P('#8a6a4a', -1, -17, 2, 16); P('#c8b89a', -3, -14, 6, 2); if (!R.ropeFixed) P('#c8b89a', 1, -12, 1, 9); break;
    case 'trap': shadow(6); P(INK, -6, -14, 12, 14); P('#4a5a6a', -5, -13, 10, 12); P(R.trapT > 0 ? '#8af0ff' : R.power ? '#f2c94c' : '#3a3a44', -3, -11, 6, 3); P('#ffe86a', -1, -7, 2, 4); P(INK, 0, -6, 1, 2); break;
    case 'fuel': { shadow(6); const s = FUELC || (FUELC = tintCanvas(AT.barrel[0], [1.4, .5, .4], [40, 0, 0])); g.drawImage(s, Math.round(cx - s.width / 2), by - s.height); P('#ffe86a', -2, -9, 4, 3); P(INK, -1, -8, 2, 1); break }
    case 'boat': { // the escape boat: a little fishing boat bobbing beside the pier
      const bob = Math.round(Math.sin(t * 2) * 1), fixed = R.escape, X = cx, Y = by + bob;
      const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) };
      Q('rgba(20,40,60,.3)', -14, -2, 30, 4); Q(INK, -14, -12, 30, 11); Q(fixed ? '#2a6ab8' : '#5a6a7a', -13, -11, 28, 9); Q('#f4efe4', -13, -11, 28, 2); Q(INK, -2, -20, 10, 8); Q('#e8e0cc', -1, -19, 8, 6); Q('#8ad0ff', 0, -18, 3, 3);
      if (!fixed) { Q(INK, 4, -8, 4, 4); Q('#1a1418', 5, -7, 2, 2) } else if (R.escape.ready) Q('#7cf07c', 9, -18, 2, 2);
      break;
    }
    case 'bpart': { const s = AT['bp_' + o.k][0], yy = by - 18 + Math.round(Math.sin(t * 3 + x) * 2); g.fillStyle = `rgba(255,230,140,${.25 + .15 * Math.sin(t * 4)})`; g.beginPath(); g.ellipse(cx, by - 4, 9, 3, 0, 0, 7); g.fill(); g.drawImage(s, cx - 8, yy); if (Math.sin(t * 3 + y) > .7 && AT.glint) { const gl = AT.glint[Math.floor(t * 10) % AT.glint.length]; g.drawImage(gl, cx + 3, yy - 2) } break }
  }
}
let FUELC = null;
function bayLabel(o) {
  if (o.t === 'bell') return ['Raft bell', R.raft.at === o.side && !R.raft.moving ? 250 : 'Call', 30];
  if (o.t === 'lever') return ['Drawbridge', R.drawDown ? 500 : R.drawT > 0 ? `${Math.ceil(R.drawT)}s` : 1000, 24];
  if (o.t === 'rope' && !R.ropeFixed) return ['Rope bridge', 1250, 24];
  if (o.t === 'trap') return ['Zap trap', R.power ? (R.trapCD > 0 ? `${Math.ceil(R.trapCD)}s` : 1000) : 'Power', 24, !R.power];
  if (o.t === 'boat') return ['Boat', R.escape ? (R.escape.ready ? 'GO!' : `${Math.ceil(R.escape.t)}s`) : `${Object.keys(R.parts).length}/3`, 26];
  if (o.t === 'bpart') return [PARTS[o.k], 'Take', 24];
  return null;
}
// the lighthouse beam sweeping around once the power is on
function bayLights(lamp, lx, cx, cy) {
  if (!R.power) return; const X = 42 * 16 - cx, Y = 21 * 16 - 78 - cy, a = GT * .9, len = 260, wdt = .22;
  lx.save(); lx.beginPath(); lx.moveTo(X, Y); lx.arc(X, Y, len, a - wdt, a + wdt); lx.closePath();
  const gr = lx.createRadialGradient(X, Y, 4, X, Y, len); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lx.fillStyle = gr; lx.fill(); lx.restore();
  lamp(42, (21 * 16 - 78) / 16, 40, .95);
}
function makeBayArt() {
  if (!TB.sand) TB.sand = TB.land.map(fa => fa.map(arr => arr.map(c => tintCanvas(c, [1.22, 1.1, .8], [34, 26, 8]))));   // the beach: sand instead of dirt
  if (AT.bp_prop) return;
  const mk = (k, f) => { const c = mkc(16, 16), g = c.getContext('2d'), P = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h) }; f(P); AT[k] = [c] };
  mk('bp_prop', P => { P(INK, 6, 6, 4, 4); P('#d8a83a', 7, 7, 2, 2); P(INK, 3, 1, 5, 6); P('#c8ccd2', 4, 2, 3, 4); P(INK, 9, 9, 5, 6); P('#c8ccd2', 10, 10, 3, 4); P(INK, 9, 1, 5, 5); P('#a8aeb6', 10, 2, 3, 3); P(INK, 2, 9, 5, 5); P('#a8aeb6', 3, 10, 3, 3) });
  mk('bp_engine', P => { P(INK, 2, 4, 12, 10); P('#5a5e68', 3, 5, 10, 8); P('#8a909c', 3, 5, 10, 1); for (const x of [4, 7, 10]) P('#3a3e48', x, 7, 2, 4); P(INK, 5, 1, 6, 4); P('#c8321e', 6, 2, 4, 2); P(INK, 13, 8, 3, 2) });
  mk('bp_wheel', P => { P(INK, 3, 3, 10, 10); P('#9a6a42', 4, 4, 8, 8); P(INK, 5, 5, 6, 6); P('#c08a58', 6, 6, 4, 4); P(INK, 7, 7, 2, 2); for (const [a, b] of [[7, 0], [7, 13], [0, 7], [13, 7], [2, 2], [12, 2], [2, 12], [12, 12]]) { P(INK, a, b, 3, 3); P('#c08a58', a + 1, b + 1, 1, 1) } });
}
Object.assign(sfx, {
  bell: () => { [1318, 1318].forEach((f, i) => tone(f, .5, 'triangle', .05, i * .35, f * .98)) },
  zap: () => { tone(rnd(900, 1800), .05, 'sawtooth', .025, 0, 300); noise(.04, .04, 3500) },
});
