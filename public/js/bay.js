// My Little Zombieland — DRIFTWOOD BAY (v2): a hand-built seaside map for Town Rounds.
// Water is never walkable for the player (zombies swim). The raft runs one fixed river crossing between two landings.
// The way out is a hidden, multi-step quest (spoilers in the README).
'use strict';
const SHALLOW = 3, DOCK = 4;
const BAY_ZONES = { pier: 'Boardwalk', village: 'Fishing Village', light: 'Lighthouse Cliffs', cove: 'Boathouse Cove', island: 'Gull Island' };
Object.assign(ZONES, BAY_ZONES);
Object.assign(OBJ, { lhouse: { solid: 1 }, bell: { solid: 1 }, lever: { solid: 1 }, trap: { solid: 1 }, fuel: { solid: 1 }, boat: { solid: 1 }, bpart: { solid: 0 }, wreck: { solid: 1 }, rope: { solid: 1 }, bridge: { solid: 0 }, shed: { solid: 1 } });
const PARTS = { prop: 'Propeller', engine: 'Engine', wheel: 'Ship’s Wheel' };
// the river, row by row: [left, right] water columns
function riv(y) { return y < 10 ? [31, 33] : y === 10 ? [30, 32] : y < 15 ? [29, 31] : y < 18 ? [28, 30] : y < 23 ? [27, 29] : y < 26 ? [26, 28] : y < 28 ? [25, 27] : [24, 28] }
const rivMid = y => (riv(Math.max(0, Math.min(29, y)))[0] + riv(Math.max(0, Math.min(29, y)))[1]) / 2;
function bayZone(x, y) { if (y >= 31 && x >= 34) return 'island'; if (x < rivMid(y)) return y < 15 ? 'village' : 'pier'; return y < 13 ? 'cove' : 'light' }
const isWet = (x, y) => !inb(x, y) || World.ground[idx(x, y)] === WATER;
const DIG = [[3, 29], [44, 28], [42, 36]];             // where the Captain's Key might be buried
const BOTTLES = [[30, 12], [21, 2], [7, 32]];          // three message bottles (they only show up once the power is on)
const LH = [42, 18 * 16 + 16 - 78];
// fishing nets around the pier: zombies can't swim inside them, so the only way to the end of the pier is down the pier, through the zap trap
const inNet = (x, y) => x >= 6 && x <= 15 && y >= 30;                    // lighthouse lamp: tile x, pixel y

function genBay() {
  makeBayArt();
  const g = World.ground = new Uint8Array(W * H).fill(GRASS), o = World.objs = new Array(W * H).fill(null);
  const put = (x, y, ob) => { if (inb(x, y)) o[idx(x, y)] = ob }, G = (x, y, v) => { if (inb(x, y)) g[idx(x, y)] = v };
  World.soil = {}; if (!World.CAMP0) World.CAMP0 = World.CAMP; World.CAMP = { x0: -99, y0: -99, x1: -98, y1: -98 }; World.sandy = true;
  // ---- ground: beach, ocean, river, Gull Island, the cove's inlet, sandy paths ----
  for (let y = 26; y <= 29; y++) for (let x = 0; x < W; x++) G(x, y, DIRT);
  for (let y = 30; y < H; y++) for (let x = 0; x < W; x++) G(x, y, WATER);
  for (let y = 0; y < 30; y++) { const [l, r] = riv(y); for (let x = l; x <= r; x++) G(x, y, WATER) }
  for (let y = 31; y < H; y++) for (let x = 30; x < W; x++) { const d = ((x + .5 - 40.5) / 4.6) ** 2 + ((y + .5 - 35.5) / 2.4) ** 2; if (d < 1) G(x, y, d < .4 ? GRASS : DIRT) }
  for (let y = 7; y <= 10; y++) for (let x = 44; x < W; x++) G(x, y, WATER);
  for (let y = 9; y <= 12; y++) for (let x = 34; x <= 41; x++) G(x, y, DIRT);                 // the cove's little beach
  for (let y = 2; y <= 14; y++) for (const x of [13, 14]) G(x, y, DIRT);                        // village main street
  for (let x = 2; x <= 30; x++) G(x, 6, DIRT);                                                  // village road to the raft
  for (let y = 16; y <= 23; y++) for (const x of [13, 14]) G(x, y, DIRT);                       // boardwalk street
  for (let x = 15; x <= 26; x++) for (const y of [19, 20]) G(x, y, DIRT);                       // road to the drawbridge
  for (let x = 30; x <= 44; x++) for (const y of [19, 20]) G(x, y, DIRT);                       // cliffs road
  for (let y = 14; y <= 25; y++) for (const x of [38, 39]) G(x, y, DIRT);
  for (let x = 34; x <= 45; x++) G(x, 6, DIRT);                                                 // cove road
  for (let y = 2; y <= 12; y++) for (const x of [38, 39]) G(x, y, DIRT);
  for (let y = 24; y <= 25; y++) for (let x = 2; x <= 25; x++) G(x, y, DOCK);                   // the boardwalk
  for (let y = 30; y <= 36; y++) for (const x of [10, 11]) G(x, y, DOCK);                       // the pier
  for (let y = 35; y <= 36; y++) for (let x = 8; x <= 13; x++) G(x, y, DOCK);
  // ---- woods around the edges ----
  for (let y = 0; y < 30; y++) for (let x = 0; x < W; x++) { if (g[idx(x, y)] === WATER || g[idx(x, y)] === DOCK) continue; if (y < 2 || x < 2 || x > 45) put(x, y, { t: 'wild', k: pick(['oak', 'tree2']), v: ri(0, 3) }) }
  // ---- walls between the areas: a stone wall across the village, a rockslide across the cove ----
  for (let x = 2; x <= 27; x++) put(x, 15, { t: 'rwall' });
  for (const x of [13, 14]) put(x, 15, { t: 'door', cost: 750, to2: ['pier', 'village'], id: 'gate' });
  for (let x = 32; x <= 45; x++) put(x, 13, { t: 'junk', k: 'boulder' });
  for (const x of [38, 39]) put(x, 13, { t: 'door', cost: 1250, to2: ['cove', 'light'], id: 'rocks' });
  // ---- crossings: drawbridge, rope bridge, raft ----
  for (const y of [19, 20]) for (let x = 27; x <= 29; x++) put(x, y, { t: 'bridge', id: 'draw' });
  put(26, 18, { t: 'lever', id: 'draw' }); put(30, 18, { t: 'lever', id: 'draw' });
  for (let y = 30; y <= 32; y++) put(40, y, { t: 'bridge', id: 'rope' });
  put(39, 29, { t: 'rope' }); put(41, 29, { t: 'rope', lab: 1 }); put(39, 33, { t: 'rope' }); put(41, 33, { t: 'rope', lab: 1 });
  R.raft = { y: 6, xs: [31.75, 33.25], banks: [30, 34], at: 0, x: 31.75, moving: 0 };
  put(30, 5, { t: 'bell', side: 0 }); put(34, 5, { t: 'bell', side: 1 });
  // ---- buildings ----
  const foot = (x0, yb, w, h, ob) => { for (let y = yb - h + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) put(x, y, (x === x0 && y === yb) ? ob : { t: 'part', ox: x0, oy: yb }) };
  const bld = (k, x0, yb) => { const s = AT[k][0], w = Math.ceil(s.width / 16); foot(x0, yb, w, Math.max(2, Math.round(s.height / 16 * .55)), { t: 'bld', k, w }) };
  bld('bld_houseA', 3, 4); bld('bld_houseB', 17, 4); bld('bld_houseC', 3, 12); bld('bld_houseE', 18, 12);   // fishing village
  bld('bld_houseD', 6, 22); bld('bld_houseF', 17, 22);                                                     // boardwalk shops
  foot(3, 18, 3, 2, { t: 'bld', k: 'stall_red', w: 3 }); foot(19, 18, 3, 2, { t: 'bld', k: 'stall_blue', w: 3 });
  bld('bld_carpenter', 40, 4); put(42, 5, { t: 'shed' });                                                  // the boathouse (locked)
  foot(34, 11, 4, 2, { t: 'wreck' });
  bld('bld_houseE', 31, 27);                                                                               // lifeguard hut
  foot(41, 18, 2, 2, { t: 'lhouse' }); put(40, 18, { t: 'power' });
  put(9, 10, { t: 'well' });
  // ---- things to buy ----
  put(3, 21, { t: 'rwall', buy: 'pistol' }); put(22, 21, { t: 'rwall', buy: 'shotgun' }); put(10, 13, { t: 'rwall', buy: 'smg' }); put(34, 16, { t: 'rwall', buy: 'rifle' });
  put(11, 17, { t: 'perk', k: 'second' }); put(24, 4, { t: 'perk', k: 'quick' }); put(44, 22, { t: 'perk', k: 'tough' }); put(43, 35, { t: 'perk', k: 'fizz' });
  put(44, 11, { t: 'pap' }); R.papAt = [44.5, 11.4];
  R.boxSpots = [[25, 11], [36, 3], [36, 23], [37, 35]]; R.boxAt = ri(0, 2); placeBox();
  put(12, 28, { t: 'trap' }); put(8, 36, { t: 'trap' }); R.trapCells = []; for (let y = 30; y <= 34; y++) for (const x of [10, 11]) R.trapCells.push([x, y]);
  put(14, 36, { t: 'boat' });
  R.fuelSpots = [[8, 8], [22, 9], [6, 27], [19, 27], [36, 27], [43, 24], [35, 2]]; for (const [x, y] of R.fuelSpots) put(x, y, { t: 'fuel' });
  // ---- hand-placed clutter beside houses, stalls and the wreck ----
  for (const [x, y, k] of [[7, 3, 'crate'], [7, 4, 'barrel'], [21, 3, 'barrel'], [16, 13, 'crate'], [17, 13, 'crate'], [2, 8, 'bush'], [26, 2, 'bush'], [8, 12, 'barrel'],
    [6, 17, 'barrel'], [6, 18, 'crate'], [22, 17, 'crate'], [23, 17, 'barrel'], [9, 21, 'crate'], [16, 21, 'barrel'], [2, 16, 'bush'], [25, 16, 'bush'],
    [40, 10, 'barrel'], [41, 11, 'crate'], [45, 3, 'barrel'], [34, 4, 'bush'],
    [44, 15, 'boulder'], [45, 16, 'boulder'], [45, 17, 'boulder'], [45, 24, 'boulder'], [45, 25, 'boulder'], [31, 15, 'boulder'], [32, 22, 'bush'], [35, 22, 'crate'], [42, 26, 'barrel'],
    [16, 28, 'boulder'], [2, 26, 'boulder'], [38, 37, 'bush'], [44, 34, 'boulder']]) if (!o[idx(x, y)] && !isWet(x, y)) put(x, y, { t: 'junk', k });
  for (let k = 0; k < 60; k++) { const x = ri(2, 45), y = ri(2, 23); if (!o[idx(x, y)] && g[idx(x, y)] === GRASS) put(x, y, Math.random() < .6 ? { t: 'grass', v: ri(0, 7) } : { t: 'deco', v: ri(0, 7) }) }
  // ---- lamps ----
  for (const [x, y] of [[12, 3], [15, 9], [2, 5], [27, 7], [12, 14], [15, 14], [4, 23], [12, 23], [20, 23], [25, 23], [9, 29], [14, 29], [31, 18], [37, 15], [40, 21], [36, 25], [44, 29], [33, 7], [37, 9], [36, 5], [39, 35]])
    if (!o[idx(x, y)] && !isWet(x, y)) put(x, y, { t: 'slamp' });
  // ---- the tide: a sandbar from the beach out to Gull Island ----
  R.tideCells = [];
  for (let x = 21; x <= 36; x++) { const y = Math.round(30 + (x - 21) * 4 / 15); for (const yy of [y, y + 1]) if (g[idx(x, yy)] === WATER && !o[idx(x, yy)] && !R.tideCells.some(c => c[0] === x && c[1] === yy)) R.tideCells.push([x, yy]) }
  R.tide = 'high';
  // ---- where zombies come from: water right next to each area ----
  R.spawns = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[idx(x, y)] !== WATER || o[idx(x, y)] || inNet(x, y) || (y === 6 && x >= 31 && x <= 33)) continue; let zone = null;
    for (let r = 1; r <= 2 && !zone; r++) for (let dy = -r; dy <= r && !zone; dy++) for (let dx = -r; dx <= r; dx++) { const a = x + dx, b = y + dy; if (!inb(a, b) || isWet(a, b) || g[idx(a, b)] === DOCK) continue; const q = o[idx(a, b)]; if (q && q.t === 'wild') continue; zone = bayZone(a, b); break }
    if (zone) R.spawns.push([x, y, zone]);
  }
  R.start = [13.5, 20.7]; R.open = { pier: 1 }; R.drawT = 0; R.drawDown = false; R.ropeFixed = false; R.trapT = 0; R.trapCD = 0; R.escape = null; R.parts = {}; R.riding = false;
  R.ee = { broke: {}, green: false, point: -1, pointT: 0, nextPoint: 10, digHits: 0, key: false, shed: false, trapKills: 0, wheel: false, captain: 0 };
}
// the tide changes the sandbar; anyone standing on it when it floods is washed back to shore
function setTide(t) {
  R.tide = t;
  for (const [x, y] of R.tideCells) World.ground[idx(x, y)] = t === 'low' ? DIRT : WATER;
  if (t === 'high' && player && isWet(Math.floor(player.x), Math.floor(player.y)) && !R.riding) {
    let best = null, bd = 1e9; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (isWet(x, y) || World.solid(x, y)) continue; const d = Math.hypot(x + .5 - player.x, y + .5 - player.y); if (d < bd) { bd = d; best = [x, y] } }
    if (best) { player.x = best[0] + .5; player.y = best[1] + .7; toast('The tide washed you back to shore!') }
  }
  FF.dirty = 1;
}
function applyTide() { }
// layout check helpers: can you walk here if every door is open, both bridges are down and the raft runs?
function bayBlocked(x, y, all) {
  if (!inb(x, y)) return true; const gr = World.ground[idx(x, y)], q = World.objs[idx(x, y)];
  if (q && q.t === 'bridge') return false; if (q && q.t === 'door' && all) return false;
  if (gr === WATER) return true; if (q && OBJ[q.t] && OBJ[q.t].solid) return true; return false;
}
function bayReachOK(must) {
  const s0 = idx(Math.floor(R.start[0]), Math.floor(R.start[1])), seen = new Uint8Array(W * H), st = [s0]; seen[s0] = 1; const rf = R.raft, link = [idx(rf.banks[0], rf.y), idx(rf.banks[1], rf.y)];
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]; if (i === link[0]) nb.push([rf.banks[1], rf.y]); if (i === link[1]) nb.push([rf.banks[0], rf.y]);
    for (const [a, b] of nb) { if (bayBlocked(a, b, true)) continue; const ni = idx(a, b); if (!seen[ni]) { seen[ni] = 1; st.push(ni) } } }
  return must.every(i => seen[i]);
}

// ---------- zombies come out of the water ----------
function bSpawnZombie(captain) {
  const open = R.spawns.filter(s => R.open[s[2]] && Math.hypot(s[0] + .5 - player.x, s[1] + .5 - player.y) > (captain ? 9 : 6.5) && (!captain || s[1] >= 30));
  if (!open.length) return false;
  const [x, y] = pick(open), r = R.round, sprint = !captain && r >= 4 && Math.random() < Math.min(.16 * (r - 3), .8), jog = !sprint && r >= 2 && Math.random() < Math.min(.25 * (r - 1), .9), hp = captain ? zHp(r) * 12 : zHp(r);
  zombies.push({ x: x + .5, y: y + .8, v: ri(0, ZFR.length - 1), kind: 'horde', run: sprint, hp, max: hp, sp: (captain ? 1.15 : sprint ? 2.2 : jog ? 1.45 : r === 1 ? .8 : .9) * rnd(.92, 1.1), dir: 's', side: 1, at: rnd(0, 5), moving: false,
    st: 'chase', wt: 0, wx: x, wy: y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: rnd(2, 8), spawn: .8, dmg: 50, captain: !!captain });
  return true;
}
// only zombies swim; bridges are walkable when they're down; docks are always walkable
{ const s0 = World.solid; World.solid = function (x, y) {
  if (GM === 'rounds' && R && R.map === 'bay' && inb(x, y)) {
    const q = this.objs[idx(x, y)], gr = this.ground[idx(x, y)];
    if (q && q.t === 'bridge') { const down = q.id === 'draw' ? R.drawDown : R.ropeFixed; return down ? false : !this.zm }
    if (gr === WATER && !q) return !this.zm || inNet(x, y);
    if (gr === DOCK && !q) return false;
  }
  return s0.call(this, x, y);
} }
{ const c0 = zCost; zCost = function (x, y) {
  if (GM === 'rounds' && R && R.map === 'bay' && inb(x, y)) {
    const q = World.objs[idx(x, y)], gr = World.ground[idx(x, y)];
    if (q && q.t === 'bridge') { const down = q.id === 'draw' ? R.drawDown : R.ropeFixed; return down ? 1 : 2.5 }
    if (gr === WATER && !q) return inNet(x, y) ? Infinity : 2.5;
  }
  return c0(x, y);
} }
function bayMoveMul(x, y, zombie) {
  if (GM !== 'rounds' || !R || R.map !== 'bay' || !zombie) return 1; const cx = Math.floor(x), cy = Math.floor(y); if (!inb(cx, cy)) return 1;
  const q = World.objs[idx(cx, cy)]; if (q && q.t === 'bridge' && (q.id === 'draw' ? R.drawDown : R.ropeFixed)) return 1;
  return World.ground[idx(cx, cy)] === WATER ? .55 : 1;
}

// ---------- every frame ----------
function bayUpdate(dt) {
  const px = Math.floor(player.x), py = Math.floor(player.y), z = bayZone(px, py);
  if (!R.riding && !R.open[z] && !isWet(px, py) && World.ground[idx(px, py)] !== DOCK) { R.open[z] = 1; banner(BAY_ZONES[z]) }
  // the raft: always the same crossing, landing to landing
  const rf = R.raft;
  if (rf.moving) {
    const to = rf.xs[rf.goal]; rf.x += Math.sign(to - rf.x) * dt * 1.1;
    if (Math.abs(to - rf.x) < .05) { rf.x = to; rf.moving = 0; rf.at = rf.goal; if (R.riding) { R.riding = false; player.x = rf.banks[rf.at] + .5; player.y = rf.y + .7 } }
    if (R.riding) { player.x = rf.x; player.y = rf.y + .65 }
  }
  if (R.drawT > 0) { R.drawT -= dt; if (R.drawT <= 0) { R.drawDown = true; FF.dirty = 1; sfx.clang(); toast('The drawbridge is back down.') } }
  // zap trap
  R.trapCD = Math.max(0, R.trapCD - dt);
  if (R.trapT > 0) {
    R.trapT -= dt; if (Math.random() < dt * 10) sfx.zap();
    for (const q of zombies) {
      if (q.dead || q.spawn > 0 || q.captain) continue;
      if (R.trapCells.some(([x, y]) => Math.floor(q.x) === x && Math.floor(q.y - .1) === y)) {
        q.dead = 1; q.fade = 1; poof(q.x, q.y); R.kills++; if (q.kind === 'horde') R.killed++;
        // hidden: once the boathouse is open, the trap "collects" zombies; enough of them and something washes up
        if (R.ee.shed && !R.ee.wheel) { R.ee.trapKills++; if (R.ee.trapKills >= 15) { R.ee.wheel = true; World.place(11, 29, { t: 'bpart', k: 'wheel' }); sfx.powerup(); toast('Something washed up by the pier…') } }
      }
    }
    if (R.trapCells.some(([x, y]) => px === x && Math.floor(player.y - .1) === y) && player.inv <= 0) rHurtPlayer({ dmg: 50, x: player.x, y: player.y + 1 });
  }
  // hidden: the green lighthouse beam stops on where the key is buried
  const E = R.ee;
  if (E.green && !E.key) {
    if (E.pointT > 0) { E.pointT -= dt; if (E.pointT <= 0) { E.point = -1; E.nextPoint = rnd(14, 22); E.digHits = 0 } }
    else { E.nextPoint -= dt; if (E.nextPoint <= 0) { E.point = ri(0, DIG.length - 1); E.pointT = 10; sfx.eerie() } }
  }
  if (R.escape && !R.escape.ready) { R.escape.t -= dt; if (R.escape.t <= 0) { R.escape.ready = true; banner('The boat is ready! Get to the pier!'); sfx.powerup() } }
  if (R.booms) { for (const b of R.booms) b.t -= dt; const go = R.booms.filter(b => b.t <= 0); R.booms = R.booms.filter(b => b.t > 0); for (const b of go) blowFuel(b.x, b.y) }
}
function bayNextRound() {
  if (R.round > 1 && (R.round - 1) % 3 === 0) { setTide(R.tide === 'high' ? 'low' : 'high'); if (R.tide === 'low') { banner('Low tide'); toast('The water went out. A sandbar runs from the beach toward Gull Island.') } else { banner('High tide'); toast('The tide came back in. The sandbar is underwater.') } sfx.splash() }
  for (const [x, y] of R.fuelSpots) if (!World.objs[idx(x, y)] && Math.hypot(x + .5 - player.x, y + .5 - player.y) > 1.5) World.objs[idx(x, y)] = { t: 'fuel' };
  // hidden: once you hold the Engine and the Wheel, the Captain comes up out of the sea
  const E = R.ee; if (R.parts.engine && R.parts.wheel && !R.parts.prop && !E.captain) { if (bSpawnZombie(true)) { E.captain = 1; banner('Something big is coming out of the sea…', true); sfx.horde() } }
}

// ---------- things to press ----------
function bayTargetAt(o, x, y) {
  const rf = R.raft;
  if (o.t === 'bell') { if (rf.moving) return { kind: 'info', label: 'The raft is on its way…' }; if (rf.at === o.side) return { kind: 'bay_ride', o, x, y, label: 'Ride the raft across the river', cost: 250 }; return { kind: 'bay_call', o, x, y, label: 'Ring the bell to call the raft' } }
  if (o.t === 'lever') { if (!R.drawDown && R.drawT <= 0) return { kind: 'bay_lower', o, x, y, label: 'Lower the drawbridge', cost: 1000 }; if (R.drawT > 0) return { kind: 'info', label: `The drawbridge is up (${Math.ceil(R.drawT)}s)` }; return { kind: 'bay_raise', o, x, y, label: 'Raise the drawbridge for 25s', cost: 500 } }
  if (o.t === 'rope') { if (R.ropeFixed) return null; return { kind: 'bay_rope', o, x, y, label: 'Fix the rope bridge', cost: 1500 } }
  if (o.t === 'trap') { if (!R.power) return { kind: 'info', label: 'Zap trap — needs the power on' }; if (R.trapT > 0) return { kind: 'info', label: 'The trap is on!' }; if (R.trapCD > 0) return { kind: 'info', label: `Zap trap recharging (${Math.ceil(R.trapCD)}s)` }; return { kind: 'bay_trap', o, x, y, label: 'Zap trap: electrify the pier for 20s', cost: 750 } }
  if (o.t === 'shed') { if (R.ee.shed) return null; if (!R.ee.key) return { kind: 'info', label: 'The boathouse is locked.' }; return { kind: 'bay_shed', o, x, y, label: 'Unlock the boathouse with the Captain’s Key' } }
  if (o.t === 'bpart') return { kind: 'bay_part', o, x, y, label: `Take the ${PARTS[o.k]}` };
  if (o.t === 'boat') { const n = Object.keys(R.parts).length;
    if (R.escape && R.escape.ready) return { kind: 'bay_escape', o, x, y, label: 'ESCAPE! Get in the boat' };
    if (R.escape) return { kind: 'info', label: `Fixing the boat… hold out ${Math.ceil(R.escape.t)}s` };
    if (n < 3) return { kind: 'info', label: 'An old boat. It isn’t going anywhere like this.' };
    return { kind: 'bay_fix', o, x, y, label: 'Fix the boat (then hold out 90 seconds)' } }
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
    for (const z of zombies) if (!z.dead && onIt(z.x, z.y)) { z.stun = 1.2; chips(z.x, z.y, '#7ec8f2', 8) }
    return;
  }
  if (t.kind === 'bay_rope') { if (!spend(1500)) return; R.ropeFixed = true; FF.dirty = 1; sfx.build(); banner('Rope bridge fixed'); return }
  if (t.kind === 'bay_trap') { if (!spend(1000)) return; R.trapT = 20; R.trapCD = 45; sfx.power(); banner('ZAP!'); return }
  if (t.kind === 'bay_shed') { R.ee.shed = true; sfx.clang(); sfx.crash(); World.place(42, 7, { t: 'bpart', k: 'engine' }); toast('The boathouse door creaks open. Something rolls out…'); return }
  if (t.kind === 'bay_part') { R.parts[t.o.k] = 1; World.place(t.x, t.y, null); banner(PARTS[t.o.k]); sfx.powerup(); hudSig = ''; return }
  if (t.kind === 'bay_fix') { R.escape = { t: 90, ready: false }; banner('Hold out for 90 seconds!', true); sfx.roundStart(); if (R.phase === 'break') R.t = 0; return }
  if (t.kind === 'bay_escape') { escapeWin(); return }
}
// hidden: dig where the green beam is resting (hit it with your melee weapon) to find the Captain's Key
function bayDig() {
  if (GM !== 'rounds' || !R || R.map !== 'bay') return false; const E = R.ee; if (E.key || E.point < 0 || E.pointT <= 0) return false;
  const [x, y] = DIG[E.point], [fx, fy] = facingCell();
  if (!((fx === x && fy === y) || Math.hypot(player.x - (x + .5), player.y - (y + .6)) < .9)) return false;
  E.digHits++; sfx.dig(); chips(x + .5, y + .6, '#e8c98a', 8); E.pointT = Math.max(E.pointT, 3);
  if (E.digHits >= 3) { E.key = true; E.point = -1; E.pointT = 0; banner('Captain’s Key'); sfx.powerup(); toast('You dug up an old brass key.'); hudSig = '' }
  return true;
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

// ---------- bullets: fuel barrels and (hidden) message bottles ----------
function bayBulletEnd(ox, oy, dx, dy, end) {
  if (R.power) for (let k = 0; k < BOTTLES.length; k++) {
    if (R.ee.broke[k]) continue; const [bx, by] = BOTTLES[k], vx = bx + .5 - ox, vy = by + .5 - oy, along = vx * dx + vy * dy;
    if (along < 0 || along > end + .6) continue; if (Math.abs(vx * dy - vy * dx) > .5) continue;
    R.ee.broke[k] = 1; sfx.glass(); for (let i = 0; i < 10; i++) parts.push({ x: bx + .5, y: by + .6, z: .3, vx: rnd(-1.5, 1.5), vy: rnd(-1, 1), vz: rnd(1, 3), col: pick(['#7cf07c', '#b8ffb0', '#ffffff']), life: rnd(.3, .6) });
    if (Object.keys(R.ee.broke).length === 3) { R.ee.green = true; setTimeout(() => sfx.eerie(), 500) }
  }
  const x = ox + dx * (end + .25), y = oy + dy * (end + .25), cx = Math.floor(x), cy = Math.floor(y), q = World.get(cx, cy);
  if (q && q.t === 'fuel') blowFuel(cx, cy);
}
function blowFuel(x, y) {
  const q = World.get(x, y); if (!q || q.t !== 'fuel') return; World.place(x, y, null); FF.dirty = 1;
  const ex = x + .5, ey = y + .5; shake(.45); sfx.kaboom();
  for (let k = 0; k < 30; k++) parts.push({ x: ex + rnd(-.3, .3), y: ey + .3, z: .3, vx: rnd(-3.5, 3.5), vy: rnd(-2.5, 2.5), vz: rnd(1, 4.5), col: pick(['#ffb03a', '#ffe86a', '#ef5a3c', '#6a6a78', '#3a3a44']), life: rnd(.3, .8), smoke: 1 });
  for (const z of zombies) if (!z.dead && z.spawn <= 0 && Math.hypot(z.x - ex, z.y - ey) < 2.6) hurtZombie(z, z.captain ? 60 : 120, false);
  if (Math.hypot(player.x - ex, player.y - ey) < 1.8 && !R.range) rHurtPlayer({ dmg: 50, x: ex, y: ey });
  (R.booms = R.booms || []); for (const [a, b] of R.fuelSpots) { const o2 = World.get(a, b); if (o2 && o2.t === 'fuel' && Math.hypot(a - x, b - y) < 2.8) R.booms.push({ x: a, y: b, t: .18 }) }
}
// the Captain drops the Propeller where he falls (on the nearest dry spot)
function bayZombieDied(z) {
  if (!z.captain || R.parts.prop) return;
  let best = null, bd = 1e9; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (isWet(x, y) || World.objs[idx(x, y)] || World.ground[idx(x, y)] === DOCK) continue; const d = Math.hypot(x + .5 - z.x, y + .5 - z.y); if (d < bd) { bd = d; best = [x, y] } }
  if (best) { World.place(best[0], best[1], { t: 'bpart', k: 'prop' }); toast('He dropped something…') }
}

// ---------- drawing ----------
function bayDrawGround(g, x0, y0, x1, y1, t) {
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
    const gr = World.ground[idx(x, y)], px = x * 16, py = y * 16;
    if (gr === DOCK) {
      for (let k = 0; k < 4; k++) { g.fillStyle = (k + x) % 2 ? '#a8784a' : '#b88a58'; g.fillRect(px, py + k * 4, 16, 3); g.fillStyle = '#6a4a2e'; g.fillRect(px, py + k * 4 + 3, 16, 1) }
      if (hash(x, y) < .25) { g.fillStyle = '#5a3a22'; g.fillRect(px + 3, py + 5, 1, 1); g.fillRect(px + 12, py + 9, 1, 1) }
      if (World.ground[idx(x, y + 1)] !== DOCK) { g.fillStyle = '#3a2a1e'; g.fillRect(px, py + 15, 16, 1); if (isWet(x, y + 1)) { g.fillStyle = '#4a3020'; g.fillRect(px + 2, py + 16, 2, 5); g.fillRect(px + 12, py + 16, 2, 5) } }
    }
    const q = World.objs[idx(x, y)];
    if (q && q.t === 'bridge') {
      const down = q.id === 'draw' ? R.drawDown : R.ropeFixed;
      if (q.id === 'draw') {
        if (down) { for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#8a6a4a' : '#9a7a52'; g.fillRect(px + k * 4, py, 3, 16); g.fillStyle = '#4a3020'; g.fillRect(px + k * 4 + 3, py, 1, 16) } g.fillStyle = '#3a2a1e'; if (y === 19) g.fillRect(px, py, 16, 2); if (y === 20) g.fillRect(px, py + 14, 16, 2) }
        else if (x === 27 || x === 29) { g.fillStyle = '#3a2a1e'; g.fillRect(px + (x === 27 ? 0 : 9), py, 7, 16); g.fillStyle = '#8a6a4a'; g.fillRect(px + (x === 27 ? 1 : 10), py + 1, 5, 14) }
      } else if (down) { g.fillStyle = '#c8b89a'; g.fillRect(px + 2, py, 1, 16); g.fillRect(px + 13, py, 1, 16); for (let k = 0; k < 16; k += 3) { g.fillStyle = '#9a7a52'; g.fillRect(px + 3, py + k, 10, 2) } }
      else { g.fillStyle = 'rgba(200,184,154,.7)'; g.fillRect(px + 2, py, 1, 5 + Math.round(Math.sin(t + y) * 2)); g.fillRect(px + 13, py, 1, 4) }
    }
  }
  // the net floats: a rope of red and white buoys around the pier's water
  for (const nx of [6, 15]) for (let y = 30; y < H; y++) { if (y < y0 - 1 || y > y1 + 1) continue; const px = nx * 16 + (nx === 6 ? 2 : 13), py = y * 16, bob = Math.round(Math.sin(t * 2 + y) * 1);
    g.fillStyle = 'rgba(230,220,190,.75)'; g.fillRect(px, py, 1, 16); g.fillStyle = INK; g.fillRect(px - 2, py + 6 + bob, 5, 5); g.fillStyle = y % 2 ? '#e8413a' : '#f4efe4'; g.fillRect(px - 1, py + 7 + bob, 3, 3);
    if (hash(nx, y) < .5) { g.fillStyle = 'rgba(230,220,190,.3)'; for (let k = 0; k < 16; k += 4) g.fillRect(nx === 6 ? px + 1 : px - 8, py + k, 8, 1) } }
  // little landings for the raft on each bank
  for (const bx of [30, 34]) { const px = bx === 30 ? 30 * 16 + 9 : 34 * 16 - 3, py = 6 * 16 + 2; g.fillStyle = '#3a2a1e'; g.fillRect(px, py, 10, 13); g.fillStyle = '#a8784a'; g.fillRect(px + 1, py + 1, 8, 11); g.fillStyle = '#6a4a2e'; g.fillRect(px + 1, py + 4, 8, 1); g.fillRect(px + 1, py + 8, 8, 1) }
  // the raft
  const rf = R.raft, rx = Math.round(rf.x * 16), ry = Math.round(rf.y * 16 + 8 + Math.sin(t * 2));
  g.fillStyle = 'rgba(20,40,60,.3)'; g.fillRect(rx - 11, ry + 6, 22, 3);
  g.fillStyle = INK; g.fillRect(rx - 11, ry - 7, 22, 14); for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? "#a8784a" : "#c09060"; g.fillRect(rx - 10 + k * 4, ry - 6, 3, 12) } g.fillStyle = "#6a4a2e"; g.fillRect(rx - 10, ry - 3, 20, 1); g.fillRect(rx - 10, ry + 2, 20, 1);
  // zap trap
  if (R.trapT > 0) for (const [x, y] of R.trapCells) { if (Math.random() < .45) continue; g.strokeStyle = `rgba(170,230,255,${rnd(.5, 1)})`; g.lineWidth = 1; g.beginPath(); let a = x * 16 + rnd(0, 16), b = y * 16; g.moveTo(a, b); for (let k = 0; k < 4; k++) { a += rnd(-4, 4); b += 4; g.lineTo(a, b) } g.stroke() }
}
// bottles, the green beam and the glowing dig spot (drawn with the world, under the night layer)
function bayDrawWorld(g, t) {
  const E = R.ee;
  if (R.power) for (let k = 0; k < BOTTLES.length; k++) {
    if (E.broke[k]) continue; const [x, y] = BOTTLES[k], cx = x * 16 + 8, cy = y * 16 + 10 + (isWet(x, y) ? Math.round(Math.sin(t * 2 + k) * 1.5) : 0);
    g.fillStyle = INK; g.fillRect(cx - 2, cy - 5, 5, 9); g.fillStyle = 'rgba(110,210,120,.9)'; g.fillRect(cx - 1, cy - 4, 3, 7); g.fillStyle = '#f4efe4'; g.fillRect(cx, cy - 2, 1, 3); g.fillStyle = '#7a4a2a'; g.fillRect(cx - 1, cy - 7, 3, 2);
    if (Math.sin(t * 1.3 + k * 2) > .9) { g.fillStyle = '#ffffff'; g.fillRect(cx + 2, cy - 6, 1, 1); g.fillRect(cx + 1, cy - 7, 3, 1) }
  }
  if (R.power && E.green && !E.key) {
    const X = LH[0] * 16, Y = LH[1], a = bayBeamAngle(), len = 300;
    g.save(); g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, len, a - .2, a + .2); g.closePath();
    const gr = g.createRadialGradient(X, Y, 4, X, Y, len); gr.addColorStop(0, 'rgba(90,255,110,.4)'); gr.addColorStop(1, 'rgba(90,255,110,0)'); g.fillStyle = gr; g.fill(); g.restore();
    if (E.point >= 0 && E.pointT > 0) { const [x, y] = DIG[E.point]; g.fillStyle = `rgba(120,255,120,${.35 + .2 * Math.sin(t * 6)})`; g.beginPath(); g.ellipse(x * 16 + 8, y * 16 + 10, 9, 5, 0, 0, 7); g.fill(); g.fillStyle = '#c8a870'; g.fillRect(x * 16 + 5, y * 16 + 9, 6, 2) }
  }
}
function bayBeamAngle() {
  const E = R.ee; if (E.green && !E.key && E.point >= 0 && E.pointT > 0) { const [x, y] = DIG[E.point]; return Math.atan2(y * 16 + 10 - LH[1], x * 16 + 8 - LH[0] * 16) }
  return GT * .9;
}
function bayLights(lamp, lx, cx, cy) {
  if (!R.power) return; const X = LH[0] * 16 - cx, Y = LH[1] - cy, a = bayBeamAngle(), len = 300, wdt = .2;
  lx.save(); lx.beginPath(); lx.moveTo(X, Y); lx.arc(X, Y, len, a - wdt, a + wdt); lx.closePath();
  const gr = lx.createRadialGradient(X, Y, 4, X, Y, len); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lx.fillStyle = gr; lx.fill(); lx.restore();
  lamp(LH[0], LH[1] / 16, 40, .95);
  const E = R.ee; if (E.green && !E.key && E.point >= 0 && E.pointT > 0) lamp(DIG[E.point][0] + .5, DIG[E.point][1] + .6, 22, .8);
}
function bayDrawObj(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) };
  const shadow = w => { g.fillStyle = 'rgba(30,20,10,.25)'; g.beginPath(); g.ellipse(cx, by - 1, w, w * .35, 0, 0, 7); g.fill() };
  switch (o.t) {
    case 'lhouse': {
      const X = x * 16 + 16; g.fillStyle = 'rgba(30,20,10,.3)'; g.beginPath(); g.ellipse(X, by - 2, 16, 5, 0, 0, 7); g.fill();
      const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, by + b, w, h) };
      Q(INK, -13, -8, 26, 8); Q('#8e867c', -12, -7, 24, 6);
      for (let k = 0; k < 6; k++) { const w2 = 20 - k * 1.2, yy = -8 - (k + 1) * 10; Q(INK, -w2 / 2 - 1, yy, w2 + 2, 10); Q(k % 2 ? '#f4efe4' : '#c8321e', -w2 / 2, yy, w2, 10); Q('rgba(0,0,0,.15)', w2 / 2 - 3, yy, 3, 10) }
      Q(INK, -3, -16, 6, 8); Q('#5a3a22', -2, -15, 4, 7);
      Q(INK, -10, -72, 20, 4); Q('#6a6e78', -9, -71, 18, 2);
      Q(INK, -7, -84, 14, 13); Q(R.power ? (R.ee.green && !R.ee.key ? '#a8ffb0' : '#ffe9a0') : '#3a4450', -6, -83, 12, 11); Q(INK, -2, -83, 1, 11); Q(INK, 2, -83, 1, 11);
      Q(INK, -8, -88, 16, 5); Q('#c8321e', -7, -87, 14, 3); Q(INK, -1, -92, 2, 4);
      break;
    }
    case 'wreck': {
      const X = x * 16 + 32; g.fillStyle = 'rgba(30,20,10,.25)'; g.beginPath(); g.ellipse(X, by - 1, 30, 10, 0, 0, 7); g.fill();
      const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, by + b, w, h) };
      Q(INK, -30, -18, 60, 16); Q('#7a5232', -29, -17, 58, 14); Q('#9a6a42', -29, -17, 58, 3); for (let k = -26; k < 28; k += 6) Q('#5a3a22', k, -14, 1, 11);
      Q(INK, -6, -18, 10, 16); Q('#1a1418', -5, -16, 8, 12); Q(INK, 14, -46, 3, 30); Q('#8a6a4a', 15, -45, 1, 28); Q('#e8e0cc', 17, -42, 10, 14); Q('#c8c0a8', 17, -30, 10, 2);
      break;
    }
    case 'shed': P(INK, -7, -16, 14, 16); P('#5a3a22', -6, -15, 12, 15); P('#7a5232', -6, -15, 12, 2); for (const a of [-3, 1]) P('#4a3020', a, -12, 1, 12);
      if (R.ee.shed) { P('#1a1418', -5, -13, 10, 13) } else { P(INK, -6, -8, 12, 1); P(INK, 2, -9, 3, 4); P('#d8a83a', 3, -8, 1, 2) } break;
    case 'bell': shadow(6); P(INK, -1, -22, 2, 22); P(INK, -6, -24, 12, 3); P('#8a6a4a', -5, -23, 10, 1); P(INK, -4, -21, 8, 8); P('#d8a83a', -3, -20, 6, 6); P('#ffe08a', -3, -20, 2, 3); break;
    case 'lever': shadow(6); P(INK, -5, -10, 10, 10); P('#6a6e78', -4, -9, 8, 8); P(INK, -1, R.drawDown ? -18 : -12, 2, 8); P('#c8321e', -2, R.drawDown ? -20 : -6, 4, 3); break;
    case 'rope': shadow(5); P(INK, -2, -18, 4, 18); P('#8a6a4a', -1, -17, 2, 16); P('#c8b89a', -3, -14, 6, 2); if (!R.ropeFixed) P('#c8b89a', 1, -12, 1, 9); break;
    case 'trap': shadow(6); P(INK, -6, -14, 12, 14); P('#4a5a6a', -5, -13, 10, 12); P(R.trapT > 0 ? '#8af0ff' : R.power ? '#f2c94c' : '#3a3a44', -3, -11, 6, 3); P('#ffe86a', -1, -7, 2, 4); P(INK, 0, -6, 1, 2); break;
    case 'fuel': { shadow(6); const s = FUELC || (FUELC = tintCanvas(AT.barrel[0], [1.4, .5, .4], [40, 0, 0])); g.drawImage(s, Math.round(cx - s.width / 2), by - s.height); P('#ffe86a', -2, -9, 4, 3); P(INK, -1, -8, 2, 1); break }
    case 'boat': {
      const bob = Math.round(Math.sin(t * 2)), fixed = R.escape, X = cx + 4, Y = by + bob - 3;
      const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) };
      Q('rgba(20,40,60,.3)', -14, 0, 30, 4); Q(INK, -14, -12, 30, 12); Q(fixed ? '#2a6ab8' : '#5a6a7a', -13, -11, 28, 10); Q('#f4efe4', -13, -11, 28, 2); Q(INK, -1, -20, 10, 8); Q('#e8e0cc', 0, -19, 8, 6); Q('#8ad0ff', 1, -18, 3, 3);
      if (!fixed) { Q(INK, 6, -7, 4, 4); Q('#1a1418', 7, -6, 2, 2); Q(INK, -9, -5, 3, 3); Q('#1a1418', -8, -4, 1, 1) } else if (R.escape.ready) Q('#7cf07c', 10, -18, 2, 2);
      break;
    }
    case 'bpart': { const s = AT['bp_' + o.k][0], yy = by - 18 + Math.round(Math.sin(t * 3 + x) * 2); g.fillStyle = `rgba(255,230,140,${.25 + .15 * Math.sin(t * 4)})`; g.beginPath(); g.ellipse(cx, by - 4, 9, 3, 0, 0, 7); g.fill(); g.drawImage(s, cx - 8, yy); break }
  }
}
let FUELC = null;
function bayLabel(o) {
  if (o.t === 'bell') return ['Raft', R.raft.at === o.side && !R.raft.moving ? 250 : 'Call', 30];
  if (o.t === 'lever') return ['Drawbridge', R.drawDown ? 500 : R.drawT > 0 ? `${Math.ceil(R.drawT)}s` : 1000, 24];
  if (o.t === 'rope' && !R.ropeFixed && o.lab) return ['Rope bridge', 1500, 24];
  if (o.t === 'trap') return ['Zap trap', R.power ? (R.trapT > 0 ? 'ON' : R.trapCD > 0 ? `${Math.ceil(R.trapCD)}s` : 750) : 'Power', 24, !R.power];
  if (o.t === 'bpart') return [PARTS[o.k], 'Take', 24];
  if (o.t === 'boat' && R.escape) return ['Boat', R.escape.ready ? 'GO!' : `${Math.ceil(R.escape.t)}s`, 26];
  return null;
}
// the Captain: a gold-tinted zombie in a captain's hat
const capC = new WeakMap();
function capOf(c) { let w = capC.get(c); if (!w) { w = tintCanvas(c, [1.4, 1.15, .35], [50, 30, 0]); capC.set(c, w) } return w }
function drawCapHat(g, X, Y) { const R0 = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }; R0(INK, -5, -19, 11, 6); R0('#1e2a44', -4, -18, 9, 4); R0('#f4efe4', -4, -18, 9, 1); R0('#d8a83a', 0, -16, 2, 1); R0(INK, -6, -14, 13, 2) }
function makeBayArt() {
  if (!TB.sand) TB.sand = TB.land.map(fa => fa.map(arr => arr.map(c => tintCanvas(c, [1.22, 1.1, .8], [34, 26, 8]))));
  if (AT.bp_prop) return;
  const mk = (k, f) => { const c = mkc(16, 16), g = c.getContext('2d'), P = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h) }; f(P); AT[k] = [c] };
  mk('bp_prop', P => { P(INK, 6, 6, 4, 4); P('#d8a83a', 7, 7, 2, 2); P(INK, 3, 1, 5, 6); P('#c8ccd2', 4, 2, 3, 4); P(INK, 9, 9, 5, 6); P('#c8ccd2', 10, 10, 3, 4); P(INK, 9, 1, 5, 5); P('#a8aeb6', 10, 2, 3, 3); P(INK, 2, 9, 5, 5); P('#a8aeb6', 3, 10, 3, 3) });
  mk('bp_engine', P => { P(INK, 2, 4, 12, 10); P('#5a5e68', 3, 5, 10, 8); P('#8a909c', 3, 5, 10, 1); for (const x of [4, 7, 10]) P('#3a3e48', x, 7, 2, 4); P(INK, 5, 1, 6, 4); P('#c8321e', 6, 2, 4, 2); P(INK, 13, 8, 3, 2) });
  mk('bp_wheel', P => { P(INK, 3, 3, 10, 10); P('#9a6a42', 4, 4, 8, 8); P(INK, 5, 5, 6, 6); P('#c08a58', 6, 6, 4, 4); P(INK, 7, 7, 2, 2); for (const [a, b] of [[7, 0], [7, 13], [0, 7], [13, 7], [2, 2], [12, 2], [2, 12], [12, 12]]) { P(INK, a, b, 3, 3); P('#c08a58', a + 1, b + 1, 1, 1) } });
}
Object.assign(sfx, {
  bell: () => { [1318, 1318].forEach((f, i) => tone(f, .5, 'triangle', .05, i * .35, f * .98)) },
  zap: () => { tone(rnd(900, 1800), .05, 'sawtooth', .025, 0, 300); noise(.04, .04, 3500) },
  glass: () => { tone(2400, .08, 'triangle', .04, 0, 3200); noise(.12, .08, 5000) },
  eerie: () => { [392, 466, 554, 466].forEach((f, i) => tone(f, .6, 'sine', .03, i * .35, f * .97)) },
});
