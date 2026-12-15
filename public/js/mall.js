// My Little Zombieland — DEAD MALL: a big (90 x 64) Town Rounds map in an abandoned shopping mall.
// Shaped rooms (a round rotunda, a half-moon food court, an octagon arcade, a round toy store, a fan-shaped theater),
// the Mall Express train around the fountain, three corridor traps, the Mall Cop boss and a hidden way out.
'use strict';
(() => {
const MW = 90, MH = 64;
// floor kinds (for drawing only; every walkable cell is DIRT underneath)
const F = { lot: 0, grass: 1, wall: 2, hall: 3, dept: 4, arcade: 5, toys: 6, cinema: 7, sports: 8, food: 9, dock: 10, sec: 11, aud: 12 };
const MZ = { food: 'Food Court', hall: 'Grand Rotunda', dept: 'Department Store', arcade: 'Arcade', toys: 'Toy Store', cinema: 'Cinema', sports: 'Sports Shop', dock: 'Loading Dock', sec: 'Security Office' };
Object.assign(ZONES, MZ);
Object.assign(OBJ, { mwall: { solid: 1 }, md: { solid: 1 }, manq: { solid: 1 }, tstop: { solid: 1 }, mtrap: { solid: 1 }, prize: { solid: 1 }, sdoor: { solid: 1 }, truck: { solid: 1 }, gdoor: { solid: 1 }, fountain: { solid: 1 }, mpick: { solid: 0 }, hsign: { solid: 0 } });
Object.assign(PARTS, { card: 'Security Keycard', keys: 'Truck Keys', batt: 'Truck Battery' });
const TRAPS = { zap: { n: 'Turnstile Zapper', cost: 750, dur: 20, cd: 45 }, fire: { n: 'Popcorn Furnace', cost: 1000, dur: 20, cd: 50 }, spin: { n: 'Revolving Blades', cost: 750, dur: 20, cd: 45 } };
// the train runs on an oval around the fountain
const TC = [45, 31], TRX = 10, TRY = 5.5, STOPA = [-Math.PI / 2, 0, Math.PI / 2, Math.PI], STOPN = ['North', 'East', 'South', 'West'];
let BAKE = null;

// ---------- little drawing helpers ----------
const CC = {};
function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] }
function shade(h, f) { const k = h + f; if (CC[k]) return CC[k]; const [r, g, b] = rgb(h), m = v => Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)); return CC[k] = `rgb(${m(r)},${m(g)},${m(b)})` }
// a block in 3/4 view: (X, Y) is the bottom-left of the front face; w wide, h tall front, d deep top
function box(g, X, Y, w, h, d, col, top) {
  g.fillStyle = INK; g.fillRect(X - 1, Y - h - d - 1, w + 2, h + d + 2);
  g.fillStyle = top || shade(col, .25); g.fillRect(X, Y - h - d, w, d);
  g.fillStyle = shade(col, .45); g.fillRect(X, Y - h - d, w, 1);
  g.fillStyle = col; g.fillRect(X, Y - h, w, h);
  g.fillStyle = shade(col, -.25); g.fillRect(X, Y - h, w, 1); g.fillRect(X, Y - 2, w, 2);
}
function soft(g, cx, cy, rx, ry, a = .26) { g.fillStyle = `rgba(20,14,24,${a})`; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill() }
// a tiny 3x5 pixel font for signs
const FONT = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
  '!': '010010010000010', '-': '000000111000000', '.': '000000000000010', ' ': '000000000000000', '&': '010101010101011' };
function ptxt(g, s, cx, y, col) { s = s.toUpperCase(); const w = s.length * 4 - 1; let x = Math.round(cx - w / 2); g.fillStyle = col; for (const ch of s) { const f = FONT[ch] || FONT[' ']; for (let i = 0; i < 15; i++) if (f[i] === '1') g.fillRect(x + i % 3, y + ((i / 3) | 0), 1, 1); x += 4 } return w }
function sign(g, txt, cx, y, bg, fg, glow) { const w = txt.length * 4 + 5; if (glow) { g.fillStyle = glow; g.fillRect(cx - w / 2 - 3, y - 3, w + 6, 15) } g.fillStyle = INK; g.fillRect(Math.round(cx - w / 2) - 1, y - 1, w + 2, 11); g.fillStyle = bg; g.fillRect(Math.round(cx - w / 2), y, w, 9); g.fillStyle = shade(bg, .3); g.fillRect(Math.round(cx - w / 2), y, w, 1); ptxt(g, txt, cx, y + 2, fg) }

// ---------- the map ----------
function gen() {
  makeMallArt();
  const g = World.ground = new Uint8Array(W * H).fill(DIRT), o = World.objs = new Array(W * H).fill(null), fl = R.fl = new Uint8Array(W * H).fill(F.lot);
  World.soil = {}; if (!World.CAMP0) World.CAMP0 = World.CAMP; World.CAMP = { x0: -99, y0: -99, x1: -98, y1: -98 };
  const put = (x, y, ob) => { o[idx(x, y)] = ob };
  const inEl = (x, y, cx, cy, rx, ry) => ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 < 1;
  const inPoly = (x, y, P) => { const px = x + .5, py = y + .5; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c } return c };
  const carve = (test, f) => { for (let y = 9; y <= 54; y++) for (let x = 8; x <= 81; x++) if (test(x, y)) { fl[idx(x, y)] = f; o[idx(x, y)] = null } };
  const rect = (x0, y0, x1, y1, f) => carve((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, f);
  // trees along the edge, the parking lot, then the mall as one block of wall
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 2) { fl[idx(x, y)] = F.grass; put(x, y, { t: 'wild', k: pick(['oak', 'tree2']), v: ri(0, 3) }) }
  for (let y = 8; y <= 55; y++) for (let x = 7; x <= 82; x++) { fl[idx(x, y)] = F.wall; put(x, y, { t: 'mwall' }) }
  // rooms, each its own shape
  carve((x, y) => inEl(x, y, 45, 31, 13, 7.6) || (x >= 21 && x <= 33 && y >= 28 && y <= 34) || (x >= 57 && x <= 66 && y >= 28 && y <= 34), F.hall);   // round rotunda + two galleries
  carve((x, y) => y >= 43 && inEl(x, y, 45, 43, 15, 11.6), F.food);                                                                            // half-moon food court
  carve((x, y) => inPoly(x, y, [[8, 12], [11, 9], [20, 9], [20, 23], [17, 27], [17, 38], [8, 38]]), F.dept);                                    // department store, with cut corners
  carve((x, y) => Math.abs(x - 30) <= 9 && Math.abs(y - 15) <= 6 && Math.abs(x - 30) + Math.abs(y - 15) <= 12, F.arcade);                      // octagon arcade
  carve((x, y) => inEl(x, y, 59.5, 15, 8.6, 6.4), F.toys);                                                                                     // round toy store
  carve((x, y) => inPoly(x, y, [[74, 9], [81, 9], [82, 22], [71, 22]]), F.aud);                                                                 // fan-shaped theater
  carve((x, y) => x >= 72 && x <= 81 && y >= 24 && y <= 37 && (x - 72) + (37 - y) >= 3, F.cinema);                                            // cinema lobby
  carve((x, y) => (x >= 8 && x <= 26 && y >= 44 && y <= 54) || inEl(x, y, 15.5, 44, 5.5, 5.2), F.sports);                                     // sports shop + round court
  carve((x, y) => x >= 63 && x <= 81 && y >= 44 && y <= 54 && (x - 63) + (y - 44) >= 2, F.dock);                                              // loading dock
  rect(64, 39, 69, 42, F.sec);
  // corridors (three of them hold traps)
  rect(44, 39, 45, 42, F.hall); rect(17, 30, 20, 31, F.hall); rect(67, 30, 71, 31, F.hall); rect(28, 22, 29, 27, F.hall); rect(59, 21, 60, 27, F.hall);
  rect(40, 14, 50, 15, F.arcade); rect(27, 48, 33, 49, F.food); rect(12, 38, 13, 40, F.dept); rect(57, 48, 62, 49, F.food); rect(76, 38, 77, 43, F.cinema);
  rect(20, 14, 20, 15, F.dept); rect(68, 15, 73, 16, F.toys); rect(74, 22, 74, 23, F.cinema); rect(79, 22, 79, 23, F.cinema);
  const door = (cells, cost, to2, id) => cells.forEach(([x, y]) => put(x, y, { t: 'door', cost, to2, id }));
  door([[44, 42], [45, 42]], 750, ['food', 'hall'], 'd1'); door([[17, 30], [17, 31]], 1000, ['dept', 'hall'], 'd2'); door([[71, 30], [71, 31]], 1000, ['cinema', 'hall'], 'd3');
  door([[28, 22], [29, 22]], 1250, ['arcade', 'hall'], 'd4'); door([[59, 21], [60, 21]], 1250, ['toys', 'hall'], 'd5'); door([[45, 14], [45, 15]], 1000, ['arcade', 'toys'], 'd6');
  door([[27, 48], [27, 49]], 1000, ['sports', 'food'], 'd7'); door([[12, 38], [13, 38]], 1000, ['dept', 'sports'], 'd8'); door([[62, 48], [62, 49]], 1250, ['dock', 'food'], 'd9');
  door([[76, 38], [77, 38]], 1250, ['cinema', 'dock'], 'd10'); door([[20, 14], [20, 15]], 1000, ['arcade', 'dept'], 'd11'); door([[68, 15], [68, 16]], 1000, ['cinema', 'toys'], 'd12');
  put(66, 43, { t: 'sdoor' }); fl[idx(66, 43)] = F.sec;
  // which area each floor cell belongs to (doors are the borders)
  const zm = R.zm = new Array(W * H).fill(null), seeds = { food: [45, 48], hall: [25, 31], dept: [12, 20], arcade: [30, 15], toys: [59, 15], cinema: [77, 30], sports: [18, 50], dock: [70, 48], sec: [66, 40] };
  for (const z in seeds) { const st = [idx(...seeds[z])]; zm[st[0]] = z; while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (!inb(a, b)) continue; const j = idx(a, b), q = o[j]; if (zm[j] || fl[j] < F.hall || (q && (q.t === 'door' || q.t === 'sdoor' || q.t === 'mwall'))) continue; zm[j] = z; st.push(j) } } }
  // cells that must stay clear (furniture skips them)
  const RES = R.res = new Set(), res = (x, y) => RES.add(idx(x, y));
  o.forEach((q, i) => { if (q && (q.t === 'door' || q.t === 'sdoor')) { const x = i % W, y = (i / W) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) res(a, b) } });
  // wall guns, power, the dock's roll-up door, the truck
  const buy = (x, y, k) => { put(x, y, { t: 'rwall', buy: k }); res(x, y + 1) };
  buy(36, 42, 'pistol'); buy(54, 42, 'shotgun'); buy(22, 43, 'machete'); buy(24, 27, 'smg'); buy(64, 27, 'rifle');
  put(81, 23, { t: 'power' }); res(81, 24);
  for (let x = 70; x <= 74; x++) put(x, 55, { t: 'gdoor' });
  const foot = (x0, yb, w, h, ob) => { for (let y = yb - h + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) put(x, y, (x === x0 && y === yb) ? ob : { t: 'part', ox: x0, oy: yb }) };
  foot(70, 53, 5, 3, { t: 'truck', w: 5 }); for (let x = 70; x <= 74; x++) res(x, 54);
  // boarded doors on the outside walls, spread out along each area's outside wall
  const cand = [];
  for (let x = 8; x <= 81; x++) { cand.push([x, 8, 0, -1]); cand.push([x, 55, 0, 1]) } for (let y = 9; y <= 54; y++) { cand.push([7, y, -1, 0]); cand.push([82, y, 1, 0]) }
  const wins = [], per = {};
  for (const [x, y, ox, oy] of cand) { const ix = x - ox, iy = y - oy, z = zm[idx(ix, iy)]; if (!z || z === 'hall' || z === 'sec' || o[idx(x, y)].t !== 'mwall' || RES.has(idx(ix, iy))) continue; if (y === 55 && x >= 68 && x <= 76) continue;
    if (wins.some(w => Math.hypot(w[0] - x, w[1] - y) < 6) || (per[z] || 0) >= 4) continue; per[z] = (per[z] || 0) + 1; wins.push([x, y]); put(x, y, { t: 'win', hp: 6, zone: z, ox, oy }); res(ix, iy) }
  // the rotunda: fountain with the clock tower, the train loop, four stops
  foot(42, 32, 6, 4, { t: 'fountain', w: 6 });
  R.track = []; for (let y = 22; y < 40; y++) for (let x = 32; x < 59; x++) { const d = Math.hypot((x + .5 - TC[0]) / TRX, (y + .5 - TC[1]) / TRY); if (Math.abs(d - 1) * Math.min(TRX, TRY) < .75) { R.track.push([x, y]); res(x, y) } }
  const stops = [[45, 24], [56, 30], [48, 37], [33, 30]]; stops.forEach(([x, y], k) => put(x, y, { t: 'tstop', st: k }));
  R.tr = { a: STOPA[2], at: 2, goal: 2, moving: false, hitCD: new WeakMap() };
  // traps (cells + a switch at each end)
  R.traps = [{ id: 'zap', cells: [], sw: [[43, 38], [46, 43]], t: 0, cdT: 0 }, { id: 'fire', cells: [], sw: [[66, 29], [72, 29]], t: 0, cdT: 0 }, { id: 'spin', cells: [], sw: [[21, 29], [16, 29]], t: 0, cdT: 0 }];
  for (let y = 39; y <= 41; y++) for (const x of [44, 45]) R.traps[0].cells.push([x, y]);
  for (let x = 67; x <= 70; x++) for (const y of [30, 31]) R.traps[1].cells.push([x, y]);
  for (let x = 18; x <= 20; x++) for (const y of [30, 31]) R.traps[2].cells.push([x, y]);
  R.traps.forEach((tp, k) => tp.sw.forEach(([x, y]) => { put(x, y, { t: 'mtrap', k }); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) res(a, b) }));
  // perks, the anvil, the box
  const perk = (x, y, k) => { put(x, y, { t: 'perk', k }); res(x, y + 1) };
  perk(33, 45, 'second'); perk(10, 14, 'tough'); perk(24, 11, 'quick'); perk(80, 45, 'fizz');
  put(59, 10, { t: 'pap' }); res(59, 11); R.papAt = [59.5, 10.4];
  R.boxSpots = [[30, 28], [10, 33], [20, 52], [64, 18], [78, 35], [79, 52]]; for (const [x, y] of R.boxSpots) { res(x, y); res(x, y + 1) } R.boxAt = ri(0, 2); placeBox();
  // hidden things
  for (const [x, y, k] of [[14, 21, 0], [24, 46, 1], [54, 12, 2]]) { put(x, y, { t: 'manq', k }); res(x, y + 1) }
  foot(29, 11, 3, 1, { t: 'prize', w: 3 }); for (let x = 29; x <= 31; x++) res(x, 12);
  // vents (zombies drop out of these)
  R.vents = [[27, 33], [63, 29], [40, 28], [50, 34], [38, 50], [52, 50], [9, 30], [17, 12], [25, 17], [36, 19], [53, 17], [65, 14], [76, 11], [80, 31], [10, 52], [25, 50], [66, 47], [78, 48]];
  for (const [x, y] of R.vents) res(x, y);
  // hanging signs over each shop's way in
  const hs = (x, y, txt, col) => { put(x, y, { t: 'hsign', txt, col }); res(x, y) };
  hs(44, 40, 'Food Court', '#e8913a'); hs(19, 30, 'Dept Store', '#5a6ad8'); hs(68, 30, 'Cinema', '#c8321e'); hs(28, 24, 'Arcade', '#9a3ad8'); hs(59, 23, 'Toys', '#e84a8a');
  hs(30, 48, 'Sports', '#2a9a4a'); hs(59, 48, 'Dock', '#6a6e78'); hs(76, 41, 'Dock', '#6a6e78'); hs(12, 39, 'Sports', '#2a9a4a'); hs(70, 15, 'Cinema', '#c8321e'); hs(47, 14, 'Toys', '#e84a8a');
  // ---- furniture, placed by hand ----
  const md = (x, y, k, ex) => { const i = idx(x, y); if (!inb(x, y) || o[i] || RES.has(i) || fl[i] < F.hall) return false; put(x, y, Object.assign({ t: 'md', k }, ex)); return true };
  const big = (x0, yb, w, h, k, ex) => { for (let y = yb - h + 1; y <= yb; y++) for (let x = x0; x < x0 + w; x++) { const i = idx(x, y); if (o[i] || RES.has(i) || fl[i] < F.hall) return false } foot(x0, yb, w, h, Object.assign({ t: 'md', k, w }, ex)); return true };
  // rotunda & galleries: planters on the rim, benches facing the fountain, columns, escalators, kiosks
  for (const [x, y] of [[55, 34], [34, 34], [34, 27], [55, 27]]) md(x, y, 'planter');
  md(39, 31, 'bench'); md(51, 31, 'bench');
  for (const x of [23, 27, 31]) { md(x, 28, 'pillar'); md(x, 34, 'pillar') } for (const x of [58, 62, 66]) { md(x, 28, 'pillar'); md(x, 34, 'pillar') }
  big(25, 32, 2, 3, 'escal'); big(61, 32, 2, 3, 'escal'); md(30, 32, 'kiosk'); md(65, 32, 'kiosk'); md(22, 33, 'dir'); md(57, 33, 'dir'); md(33, 33, 'trash'); md(57, 29, 'trash');
  // food court: six food stands around the curved wall, umbrella tables in the middle
  [[32, 47, 'Pizza', 0], [35, 51, 'Tacos', 1], [40, 53, 'Noodles', 2], [47, 53, 'Donuts', 3], [52, 51, 'Burgers', 4], [56, 47, 'Sushi', 5]].forEach(([x, y, n, v]) => big(x, y, 3, 1, 'stand', { n, v }));
  for (const [x, y] of [[38, 46], [42, 47], [48, 47], [52, 46], [41, 50], [45, 51], [49, 50]]) md(x, y, 'utable', { v: (x + y) % 4 });
  md(31, 44, 'planter'); md(59, 44, 'planter'); md(36, 48, 'trash'); md(55, 48, 'trash');
  // department store: round clothes racks, fitting rooms, a perfume counter island, palms
  for (const [x, y] of [[13, 12], [16, 16], [11, 19], [16, 23], [11, 25], [14, 27]]) md(x, y, 'rrack', { v: (x * 3 + y) % 4 });
  for (const y of [10, 11, 12]) md(19, y, 'fit');
  big(10, 31, 4, 2, 'counter'); md(9, 36, 'palm'); md(16, 36, 'palm'); md(9, 21, 'mirror');
  // arcade: cabinets around the walls, an island of games in the middle
  for (const [x, y] of [[26, 9], [28, 9], [32, 9], [34, 9], [22, 13], [22, 17], [38, 12], [38, 17], [24, 21], [26, 21], [32, 21], [34, 21], [36, 21], [23, 19], [37, 19]]) md(x, y, 'cab', { v: (x + y) % 4 });
  big(28, 15, 2, 1, 'airh'); big(31, 15, 2, 1, 'airh'); md(26, 15, 'claw'); md(34, 15, 'claw'); md(30, 17, 'gumball');
  // toy store: the giant teddy in the middle with a train around it, shelves on the round wall, a ball pit, a castle
  big(59, 16, 2, 2, 'teddy'); for (const [x, y] of [[55, 10], [63, 10], [52, 13], [66, 13], [52, 17]]) md(x, y, 'tshelf', { v: (x + y) % 3 });
  big(61, 20, 3, 2, 'ballpit'); big(55, 20, 2, 2, 'castle');
  // theater: curved rows of seats facing the screen; lobby: snack bar, popcorn, ropes, posters, palms
  for (const y of [12, 14, 16, 18, 20]) for (let x = 72; x <= 81; x++) { if (fl[idx(x, y)] !== F.aud || fl[idx(x - 1, y)] !== F.aud || fl[idx(x + 1, y)] !== F.aud || x === 77 || x === 78 || (y >= 14 && y <= 16 && x < 75)) continue; md(x, y, 'seat') }
  big(76, 26, 4, 1, 'snack'); md(80, 26, 'popcorn'); for (const x of [74, 75, 76]) md(x, 33, 'stan'); md(81, 36, 'palm'); md(73, 26, 'ticket');
  // sports shop: hoop on the court, racks of gear, treadmills, a kayak on display
  md(15, 39, 'hoop'); for (const x of [11, 12, 17, 18]) md(x, 50, 'gear', { v: x % 3 }); for (const x of [10, 12, 14]) md(x, 46, 'tread'); big(22, 51, 2, 1, 'kayak'); md(25, 53, 'bikes');
  // loading dock: steel columns, a conveyor, pallets of boxes, a forklift
  for (const [x, y] of [[67, 47], [73, 47], [67, 51], [79, 49]]) md(x, y, 'ibeam'); big(74, 49, 4, 1, 'conv'); md(66, 53, 'pallet'); md(65, 53, 'boxes'); md(64, 50, 'boxes'); md(70, 46, 'fork');
  // security office
  for (const x of [64, 65, 68, 69]) md(x, 39, 'monitor'); md(67, 41, 'desk');
  // parking lot: abandoned cars, light poles
  const outside = (x, y) => !wins.some(([a, b]) => Math.hypot(a - x, b - y) < 4);
  const carH = (x, y) => { if (o[idx(x, y)] || o[idx(x + 1, y)]) return; put(x, y, { t: 'md', k: 'car', w: 2, v: (x + y) % 5 }); put(x + 1, y, { t: 'part', ox: x, oy: y }) };
  const carV = (x, y) => { if (o[idx(x, y)] || o[idx(x, y + 1)]) return; put(x, y + 1, { t: 'md', k: 'carv', v: (x + y) % 5 }); put(x, y, { t: 'part', ox: x, oy: y + 1 }) };
  for (const [x, y] of [[6, 3], [14, 3], [23, 4], [40, 3], [52, 4], [61, 3], [77, 4], [10, 59], [19, 60], [31, 59], [58, 60], [79, 59]]) if (outside(x, y) && outside(x + 1, y)) carH(x, y);
  for (const [x, y] of [[3, 22], [85, 30], [3, 41], [85, 14]]) if (outside(x, y) && outside(x, y + 1)) carV(x, y);
  for (const [x, y] of [[12, 5], [30, 5], [48, 5], [66, 5], [84, 5], [12, 58], [30, 58], [48, 58], [66, 58], [5, 30], [85, 44]]) if (!o[idx(x, y)] && outside(x, y)) put(x, y, { t: 'md', k: 'lpole' });
  // ceiling lights, skylights
  R.lights = []; for (let y = 9; y < 55; y++) for (let x = 8; x < 82; x++) { const f = fl[idx(x, y)]; if (f >= F.hall && x % 5 === 2 && y % 5 === 1) R.lights.push([x + .5, y + .5, (x * 7 + y * 3) % 3 === 0]) }
  R.sky = [[45, 26], [38, 31], [52, 31], [27, 31], [62, 31]];
  R.start = [45.5, 47.7]; R.open = { food: 1 }; R.parts = {}; R.escape = null; R.riding = false; R.nextBoss = 6; R.bossQ = [];
  R.escName = 'Truck'; R.escMsg = 'The truck is ready! Get in!';
  R.ee = { heads: {}, chime: 0, tickets: 0, card: false, open: false, keys: false, batt: false, battBoss: false };
  bakeMall();
}

// ---------- where things are ----------
const zone = (x, y) => (R.zm && inb(x, y) && R.zm[idx(x, y)]) || 'out';
const TAU = Math.PI * 2, wrap = a => ((a % TAU) + TAU) % TAU;
const rAt = a => Math.hypot(TRX * Math.sin(a), TRY * Math.cos(a));
const posA = a => [TC[0] + TRX * Math.cos(a), TC[1] + TRY * Math.sin(a)];
function carA(k) { let a = R.tr.a; for (let i = 0; i < k; i++) a -= 1.45 / rAt(a); return a }
const carPos = k => posA(carA(k));

// ---------- zombies ----------
function spawn() {
  const wins = [], vents = R.vents.filter(([x, y]) => R.open[zone(x, y)] && Math.hypot(x + .5 - player.x, y + .5 - player.y) > 7 && !World.solid(x, y));
  World.objs.forEach((o, i) => { if (o && o.t === 'win' && R.open[o.zone]) wins.push([i % W, (i / W) | 0, o]) });
  const r = R.round, sprint = r >= 4 && Math.random() < Math.min(.16 * (r - 3), .8), jog = !sprint && r >= 2 && Math.random() < Math.min(.25 * (r - 1), .9), hp = zHp(r);
  const mk = (x, y) => zombies.push({ x: x + .5, y: y + .8, v: ri(0, ZFR.length - 1), kind: 'horde', run: sprint, hp, max: hp, sp: (sprint ? 2.2 : jog ? 1.45 : r === 1 ? .8 : .9) * rnd(.92, 1.1), dir: 's', side: 1, at: rnd(0, 5), moving: false,
    st: 'chase', wt: 0, wx: x, wy: y, atk: 0, wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, groan: rnd(2, 8), spawn: .8, dmg: 50 });
  if (vents.length && (Math.random() < .35 || !wins.length)) { const [x, y] = pick(vents); mk(x, y); R.ventPuff = { x, y, t: 0 }; return true }
  for (let k = 0; k < 20 && wins.length; k++) { const [wx, wy, o] = pick(wins), x = wx + o.ox * ri(2, 3) + (o.oy ? ri(-2, 2) : 0), y = wy + o.oy * ri(2, 3) + (o.ox ? ri(-2, 2) : 0); if (!inb(x, y) || World.solid(x, y)) continue; mk(x, y); return true }
  return false;
}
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
  for (const b of R.bossQ) { b.t -= dt; if (b.t <= 0 && R.phase === 'active' && spawnBoss(b.batt)) b.done = 1 }
  R.bossQ = R.bossQ.filter(b => !b.done);
  if (R.bossLost) { R.bossLost = 0; const lostBatt = R.ee.battBoss && !R.ee.batt && !zombies.some(z => z.batt && !z.dead); R.bossQ.push({ t: 3, batt: lostBatt }) }
  // the train
  const T = R.tr;
  if (T.moving) {
    const goal = STOPA[T.goal], rem = wrap(goal - T.a), step = 5 * dt / rAt(T.a);
    if (rem <= step || rem > TAU - .001) { T.a = goal; T.moving = false; T.at = T.goal; sfx.bell2(); if (R.riding) { R.riding = false; const [x, y] = carPos(0); player.x = x; player.y = y + .2 } }
    else T.a = wrap(T.a + step);
    if (R.riding) { const [x, y] = carPos(0); player.x = x; player.y = y + .2 }
    if (Math.random() < dt * 3) sfx.chug();
    for (const z of zombies) { if (z.dead || z.spawn > 0) continue; for (let k = 0; k < 3; k++) { const [cx, cy] = carPos(k); if (Math.hypot(z.x - cx, z.y - .2 - cy) < .8) {
      if (z.boss) { if (!(T.hitCD.get(z) > GT)) { T.hitCD.set(z, GT + .6); hurtZombie(z, 40, false); z.kx = (z.x - cx) * .6; z.ky = (z.y - cy) * .6 } }
      else { killBy(z, 'train'); sfx.bonk(); shake(.15) } break } } }
  }
  // traps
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
}

// ---------- things to press ----------
function targetAt(o, x, y) {
  if (o.t === 'tstop') { const T = R.tr; if (T.moving) return { kind: 'info', label: 'The Mall Express is on its way…' }; if (T.at === o.st) return { kind: 'map_ride', o, x, y, label: `Ride the Mall Express to the ${STOPN[(o.st + 1) % 4]} stop`, cost: 250 }; return { kind: 'map_call', o, x, y, label: 'Call the Mall Express' } }
  if (o.t === 'mtrap') { const tp = R.traps[o.k], d = TRAPS[tp.id]; if (!R.power) return { kind: 'info', label: `${d.n} — needs the power on` }; if (tp.t > 0) return { kind: 'info', label: `The ${d.n} is on!` }; if (tp.cdT > 0) return { kind: 'info', label: `${d.n} recharging (${Math.ceil(tp.cdT)}s)` }; return { kind: 'map_trap', o, x, y, label: `${d.n}: turn on for ${d.dur}s`, cost: d.cost } }
  if (o.t === 'prize') { const E = R.ee; if (E.card) return null; if (E.chime < 1) return { kind: 'info', label: 'The prize counter is closed.' }; if (E.tickets < 20) return { kind: 'info', label: `Prize counter: ${E.tickets} / 20 tickets` }; return { kind: 'map_card', o, x, y, label: 'Trade 20 tickets for the Security Keycard' } }
  if (o.t === 'sdoor') { if (!R.ee.card) return { kind: 'info', label: 'Security Office. It’s locked.' }; return { kind: 'map_sdoor', o, x, y, label: 'Swipe the Security Keycard' } }
  if (o.t === 'mpick') return { kind: 'map_pick', o, x, y, label: `Take the ${PARTS[o.k]}` };
  if (o.t === 'truck') { const E = R.ee;
    if (R.escape && R.escape.ready) return { kind: 'map_escape', o, x, y, label: 'ESCAPE! Drive out of the mall' };
    if (R.escape) return { kind: 'info', label: `Opening the dock door… hold out ${Math.ceil(R.escape.t)}s` };
    if (!E.keys || !E.batt) return { kind: 'info', label: 'A delivery truck. It won’t start.' };
    return { kind: 'map_truck', o, x, y, label: 'Start the truck (then hold out 90 seconds)' } }
  return null;
}
function act(t) {
  const T = R.tr;
  if (t.kind === 'map_ride') { if (!spend(250)) return; R.riding = true; T.goal = (T.at + 1) % 4; T.moving = true; sfx.bell2(); const [x, y] = carPos(0); player.x = x; player.y = y + .2; return }
  if (t.kind === 'map_call') { T.goal = t.o.st; T.moving = true; sfx.bell2(); toast('The Mall Express is coming.'); return }
  if (t.kind === 'map_trap') { const tp = R.traps[t.o.k], d = TRAPS[tp.id]; if (!spend(d.cost)) return; tp.t = d.dur; tp.cdT = d.cd + d.dur; sfx.power(); banner(d.n); return }
  if (t.kind === 'map_card') { R.ee.card = true; R.parts.card = 1; banner('Security Keycard'); sfx.powerup(); hudSig = ''; return }
  if (t.kind === 'map_sdoor') { World.place(t.x, t.y, null); FF.dirty = 1; R.ee.open = true; R.open.sec = 1; delete R.parts.card; World.place(66, 40, { t: 'mpick', k: 'keys' }); sfx.clang(); toast('The door clicks open.'); hudSig = ''; return }
  if (t.kind === 'map_pick') { R.parts[t.o.k] = 1; if (t.o.k === 'keys') R.ee.keys = true; if (t.o.k === 'batt') R.ee.batt = true; World.place(t.x, t.y, null); banner(PARTS[t.o.k]); sfx.powerup(); hudSig = ''; return }
  if (t.kind === 'map_truck') { R.escape = { t: 90, ready: false }; banner('Hold out for 90 seconds!', true); sfx.roundStart(); if (R.phase === 'break') R.t = 0; return }
  if (t.kind === 'map_escape') { win() }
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

// ---------- the baked floor, walls and roofs ----------
function hsh(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hsh(xi, yi), b = hsh(xi + 1, yi), c = hsh(xi, yi + 1), d = hsh(xi + 1, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy }
function floorPx(f, px, py) {
  const n = hsh(px, py), tx = px >> 4, ty = py >> 4;
  switch (f) {
    case F.hall: {   // polished marble slabs with veins, a gold inlay ring around the fountain
      const s = hsh(px >> 5, py >> 5) * .05 + .95, v = vnoise(px / 18, py / 18), vein = Math.abs(Math.sin(px * .07 + py * .045 + v * 7)) < .05;
      let c = [236 * s, 229 * s, 214 * s]; if (vein) c = [206, 196, 182]; if ((px & 31) === 0 || (py & 31) === 0) c = [198, 188, 172];
      const e = Math.hypot((px / 16 - 45) / 12.2, (py / 16 - 31) / 6.9); if (e > .9 && e < .97) c = (e > .905 && e < .965) ? [214, 176, 112] : [168, 130, 76];
      const e2 = Math.hypot((px / 16 - 45) / 5.5, (py / 16 - 31) / 3.4); if (e2 > .94 && e2 < 1) c = [168, 130, 76];
      if (n < .015) c = c.map(q => q + 14); return c }
    case F.food: {   // terrazzo with brass rings
      let c = [232, 222, 204]; const r = Math.hypot((px / 16 - 45) / 1.3, py / 16 - 43); if (Math.abs((r % 3) - 1.5) < .04) return [196, 156, 92];
      if (n < .07) c = [[190, 92, 70], [86, 128, 150], [222, 182, 92], [124, 112, 102], [240, 240, 232]][Math.floor(hsh(py, px) * 5)]; else if (n < .2) c = c.map(q => q - 10); return c }
    case F.dept: {   // basket-weave parquet
      const hz = ((px >> 3) + (py >> 3)) & 1, a = hz ? py : px, b = hz ? px : py, plank = (a >> 1) & 3, seam = (a & 1) === 0 && ((a >> 1) & 3) === 0;
      const base = [[178, 124, 82], [168, 116, 76], [186, 132, 88], [172, 120, 80]][plank], g = vnoise(b / 3, a * 2) * 14 - 7; if (seam || (b & 7) === 0) return [124, 84, 52]; return base.map(q => q + g) }
    case F.arcade: { // dark carpet with a 90s neon pattern
      const u = px % 32, w = py % 32, cell = hsh(px >> 5, py >> 5);
      if (Math.abs(Math.sin(u * .4 + cell * 6) * 5 + 16 - w) < 1.1) return [255, 90, 210];
      if ((u - 6) ** 2 + (w - 8) ** 2 < 6 && (u - 6) ** 2 + (w - 8) ** 2 > 2) return [90, 236, 255];
      if (Math.abs(u - 24) + Math.abs(w - 24) === 4) return [255, 232, 90];
      return n < .05 ? [56, 44, 86] : [32, 24, 54] }
    case F.toys: {   // big foam play-mat squares
      const c = [[244, 206, 96], [128, 204, 226], [242, 148, 160], [148, 214, 136]][((px >> 5) + (py >> 5) * 3) & 3]; const u = px & 31, w = py & 31;
      if (u === 0 || w === 0) return c.map(q => q - 40); if ((u === 15 || u === 16) && w > 12 && w < 19) return c.map(q => q - 40); return n < .1 ? c.map(q => q - 8) : c }
    case F.cinema: { // red carpet with a gold diamond lattice
      const a = (px + py) % 24, b = ((px - py) % 24 + 24) % 24; if (a === 0 || b === 0) return [206, 160, 72]; if (a === 12 && b === 12) return [236, 200, 110]; return n < .1 ? [140, 30, 42] : [152, 34, 46] }
    case F.aud: {    // dark theater floor, stepped rows, little aisle lights
      const row = (py >> 4) % 2; if ((px >> 4) === 77 || (px >> 4) === 78) { if ((py & 15) === 14 && (px & 15) === 2) return [255, 220, 120]; return [70, 24, 34] } return row ? [52, 18, 30] : [60, 22, 34] }
    case F.sports: { // maple boards
      const r = py >> 2, off = (hsh(r, 7) * 40) | 0, seam = ((px + off) % 40) === 0 || (py & 3) === 0, g = vnoise(px / 9, r * 3) * 16 - 8; if (seam) return [158, 112, 64]; return [214 + g, 170 + g, 112 + g] }
    case F.dock: {   // concrete with joints and stains
      if ((px % 64) === 0 || (py % 64) === 0) return [116, 116, 112]; const v = vnoise(px / 10, py / 10) * 18 - 9; const st = vnoise(px / 30 + 7, py / 30) > .78 ? -26 : 0; return [148 + v + st, 148 + v + st, 144 + v + st] }
    case F.sec: return ((tx + ty) & 1) ? [118, 124, 140] : [108, 114, 130];
    case F.grass: { const v = vnoise(px / 6, py / 6) * 24; return [70 + v, 120 + v, 56 + v] }
    default: { const v = vnoise(px / 4, py / 4) * 14 - 7 + (n < .04 ? 12 : 0); return [70 + v, 70 + v, 76 + v] }   // asphalt
  }
}
const WALLC = { hall: ['#efe4cc', '#c8a060'], food: ['#f6e2c0', '#e8913a'], dept: ['#d8c8e0', '#8a6aa8'], arcade: ['#2a2048', '#ff5ad8'], toys: ['#9ad0e8', '#f2c94c'], cinema: ['#6a1a2a', '#d8a040'], sports: ['#cfd8c4', '#2a9a4a'], dock: ['#a8a8a0', '#f2c94c'], sec: ['#9aa0a8', '#5a6070'], out: ['#d8c8a8', '#a86a4a'] };
function bakeMall() {
  BAKE = mkc(W * 16, H * 16); const g = BAKE.getContext('2d'), fl = R.fl, P = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) };
  // floors, pixel by pixel
  const img = g.createImageData(W * 16, H * 16), D = img.data;
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) { const f = fl[idx(tx, ty)]; if (f === F.wall) continue;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const px = tx * 16 + x, py = ty * 16 + y, c = floorPx(f, px, py), k = (py * W * 16 + px) * 4; D[k] = c[0]; D[k + 1] = c[1]; D[k + 2] = c[2]; D[k + 3] = 255 } }
  g.putImageData(img, 0, 0);
  const isW = (x, y) => !inb(x, y) || fl[idx(x, y)] === F.wall, isF = (x, y) => inb(x, y) && fl[idx(x, y)] !== F.wall;
  // painted lines: parking spaces, the basketball court, the dock's safety stripes
  for (let x = 4; x <= 85; x += 3) { P('rgba(240,232,190,.75)', x * 16, 2 * 16 + 8, 2, 40); P('rgba(240,232,190,.75)', x * 16, 58 * 16 + 4, 2, 40) }
  for (let y = 10; y <= 52; y += 3) { P('rgba(240,232,190,.75)', 2 * 16 + 4, y * 16, 40, 2); P('rgba(240,232,190,.75)', 84 * 16 + 4, y * 16, 40, 2) }
  g.strokeStyle = 'rgba(250,250,245,.85)'; g.lineWidth = 2; g.beginPath(); g.ellipse(15.5 * 16, 44 * 16, 4.6 * 16, 4.3 * 16, 0, Math.PI, TAU); g.stroke(); g.strokeRect(12 * 16, 39.5 * 16, 7 * 16, 4.5 * 16); g.beginPath(); g.arc(15.5 * 16, 44 * 16, 24, 0, Math.PI); g.stroke();
  P('rgba(250,250,245,.85)', 8 * 16, 44 * 16, 19 * 16, 2);
  for (let x = 63 * 16; x < 82 * 16; x += 8) P('#f2c94c', x, 50 * 16 - 2, 4, 3); for (let y = 44 * 16; y < 55 * 16; y += 8) P('#f2c94c', 69 * 16, y, 3, 4);
  // walls: a face where floor is in front, otherwise rooftop (with a lip along every edge)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (fl[idx(x, y)] !== F.wall) continue; const X = x * 16, Y = y * 16;
    if (isF(x, y + 1)) {
      const z = fl[idx(x, y + 1)] <= F.grass ? 'out' : (R.zm[idx(x, y + 1)] || 'hall'), [wc, ac] = WALLC[z];
      P(INK, X, Y, 16, 16); P(wc, X, Y + 3, 16, 12); P(shade(wc, .25), X, Y + 3, 16, 1); P(shade(ac, -.1), X, Y + 1, 16, 2);
      if (z === 'arcade') { P(ac, X, Y + 9, 16, 1); P('#5af0ff', X, Y + 11, 16, 1) }
      else if (z === 'toys') { if ((x + y) % 3 === 0) { P('#fff', X + 4, Y + 6, 7, 3); P('#fff', X + 2, Y + 7, 11, 2) } }
      else if (z === 'cinema') { for (let k = 2; k < 16; k += 4) P(shade(wc, -.2), X + k, Y + 4, 1, 10); P(ac, X, Y + 4, 16, 1) }
      else if (z === 'dock') { for (const yy of [6, 10]) P(shade(wc, -.15), X, Y + yy, 16, 1); P(shade(wc, -.15), X + ((y * 8) % 16), Y + 3, 1, 3); P(shade(wc, -.15), X + ((y * 8 + 8) % 16), Y + 7, 1, 3) }
      else if (z === 'out') { P('#a86a4a', X, Y + 10, 16, 5); for (let k = 0; k < 16; k += 4) P('#8a5238', X + k + ((y & 1) * 2), Y + 10, 1, 5); P('#8a5238', X, Y + 12, 16, 1) }
      else if (z === 'food') { for (let k = 0; k < 16; k += 4) { P('#fff8ec', X + k, Y + 9, 3, 3); P('#e8d8b8', X + k + 3, Y + 9, 1, 3) } }
      else { P(shade(wc, -.08), X, Y + 9, 16, 1); if (z === 'hall' && x % 4 === 0) P(ac, X + 7, Y + 4, 2, 4) }
      P(shade(wc, -.35), X, Y + 14, 16, 2); P(INK, X, Y + 15, 16, 1);
    } else {
      P('#8f8a83', X, Y, 16, 16); for (let k = 0; k < 10; k++) P(hsh(x * 9 + k, y) < .5 ? '#7c7872' : '#a29d95', X + ((hsh(x, y * 7 + k) * 16) | 0), Y + ((hsh(x * 3 + k, y) * 16) | 0), 1, 1);
      if (isF(x - 1, y)) { P(INK, X, Y, 1, 16); P('#c8c2b8', X + 1, Y, 2, 16) }
      if (isF(x + 1, y)) { P(INK, X + 15, Y, 1, 16); P('#c8c2b8', X + 13, Y, 2, 16) }
      if (isF(x, y - 1)) { P(INK, X, Y, 16, 1); P('#c8c2b8', X, Y + 1, 16, 2) }
    }
  }
  // roof clutter: air conditioners, pipes, skylights (only well away from any edge)
  const deep = (x, y, r) => { for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if (!isW(a, b) || (inb(a, b + 1) && isF(a, b + 1))) return false; return true };
  for (let y = 8; y <= 55; y++) for (let x = 7; x <= 82; x++) { if (!isW(x, y) || !deep(x, y, 1)) continue; const h = hsh(x * 31, y * 17);
    if (h < .06 && deep(x + 1, y, 1)) { box(g, x * 16 + 3, y * 16 + 14, 22, 9, 6, '#b4b8bc'); g.fillStyle = INK; g.beginPath(); g.arc(x * 16 + 14, y * 16 + 6, 3, 0, 7); g.fill(); P('#8a9098', x * 16 + 12, y * 16 + 5, 4, 1) }
    else if (h < .09) { P(INK, x * 16 + 6, y * 16 + 4, 4, 8); P('#a8aeb6', x * 16 + 7, y * 16 + 5, 2, 6) }
    else if (h < .12 && deep(x + 1, y, 1)) { P(INK, x * 16 + 2, y * 16 + 3, 28, 10); P('#7ab0d0', x * 16 + 3, y * 16 + 4, 26, 8); P('#b8e0f4', x * 16 + 4, y * 16 + 5, 8, 2); P(INK, x * 16 + 16, y * 16 + 3, 1, 10) } }
  // soft shadows where floor meets wall
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!isF(x, y) || fl[idx(x, y)] <= F.grass) continue; const X = x * 16, Y = y * 16;
    if (isW(x, y - 1)) { for (let k = 0; k < 6; k++) P(`rgba(20,12,30,${.3 - k * .05})`, X, Y + k, 16, 1) }
    if (isW(x - 1, y)) for (let k = 0; k < 3; k++) P(`rgba(20,12,30,${.18 - k * .06})`, X + k, Y, 1, 16);
    if (isW(x + 1, y)) for (let k = 0; k < 3; k++) P(`rgba(20,12,30,${.18 - k * .06})`, X + 15 - k, Y, 1, 16) }
  // the cinema screen, posters, wall clocks, shop windows along the rotunda
  P(INK, 73 * 16, 8 * 16 + 1, 9 * 16, 14); P('#e8f0ff', 73 * 16 + 2, 8 * 16 + 3, 9 * 16 - 4, 10); P('rgba(120,170,255,.4)', 73 * 16 + 2, 8 * 16 + 3, 40, 10);
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) { if (!isW(x, y) || !isF(x, y + 1)) continue; const z = R.zm[idx(x, y + 1)], X = x * 16, Y = y * 16, ob = World.objs[idx(x, y)]; if (ob && ob.t !== 'mwall') continue;
    if (z === 'hall' && y < 30) { const col = ['#e8413a', '#3a8ad8', '#2a8a3a', '#e8913a', '#7a3ac8'][Math.floor(x / 3) % 5]; P(INK, X, Y + 3, 16, 12); P('#24323e', X + 1, Y + 5, 14, 9); P('rgba(150,210,240,.35)', X + 2, Y + 6, 5, 2); for (let k = 0; k < 2; k++) P(['#f2c94c', '#ff8ad8', '#7cf07c', '#c8a8ff'][(x + k) & 3], X + 3 + k * 6, Y + 10, 4, 4); for (let k = 0; k < 4; k++) P(k % 2 ? '#f4efe4' : col, X + k * 4, Y + 1, 4, 3) }
    else if (z === 'cinema' && (x === 75 || x === 80)) { P(INK, X + 2, Y + 2, 12, 13); P(x === 75 ? '#3a6ad8' : '#e8913a', X + 3, Y + 3, 10, 11); P('#f4efe4', X + 4, Y + 11, 8, 1); P('#ffe86a', X + 6, Y + 5, 4, 4) }
    else if ((z === 'food' || z === 'sports') && hsh(x, y) < .15) { P(INK, X + 4, Y + 3, 8, 8); P('#f4efe4', X + 5, Y + 4, 6, 6); P(INK, X + 8, Y + 5, 1, 3); P(INK, X + 8, Y + 7, 2, 1) } }
  // the train track: wooden ties under two steel rails
  for (let a = 0; a < TAU; a += .5 / rAt(a)) { const [x, y] = posA(a), tx = -TRX * Math.sin(a), ty = TRY * Math.cos(a), l = Math.hypot(tx, ty), nx = -ty / l, ny = tx / l; g.strokeStyle = '#5a3a22'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x * 16 + nx * 7, y * 16 + ny * 7); g.lineTo(x * 16 - nx * 7, y * 16 - ny * 7); g.stroke() }
  for (const off of [-.32, .32]) { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(TC[0] * 16, TC[1] * 16, (TRX + off) * 16, (TRY + off) * 16, 0, 0, TAU); g.stroke(); g.strokeStyle = '#d8dce2'; g.lineWidth = 1; g.stroke() }
  // trap floors
  for (const tp of R.traps) for (const [x, y] of tp.cells) { const X = x * 16, Y = y * 16; for (let k = 0; k < 16; k += 4) { P('#f2c94c', X + k, Y, 2, 2); P(INK, X + k + 2, Y, 2, 2); P('#f2c94c', X + k, Y + 14, 2, 2); P(INK, X + k + 2, Y + 14, 2, 2) }
    if (tp.id === 'zap') { P(INK, X + 2, Y + 4, 12, 8); P('#6a6e78', X + 3, Y + 5, 10, 6); for (let k = 0; k < 3; k++) P('#a8aeb6', X + 4 + k * 3, Y + 6, 1, 4) }
    if (tp.id === 'fire') { P(INK, X + 2, Y + 3, 12, 10); P('#2a2a30', X + 3, Y + 4, 10, 8); for (let k = 0; k < 4; k++) P('#5a2a1a', X + 4 + k * 2, Y + 5, 1, 6) }
    if (tp.id === 'spin') { P(INK, X + 4, Y + 4, 8, 8); P('#6a6e78', X + 5, Y + 5, 6, 6); P(INK, X + 7, Y + 7, 2, 2) } }
  // vents, a dance pad, the toy train ring, welcome mats, the mess
  for (const [x, y] of R.vents) { const X = x * 16, Y = y * 16; P('rgba(0,0,0,.2)', X + 2, Y + 4, 13, 11); P(INK, X + 2, Y + 3, 12, 10); P('#9aa0aa', X + 3, Y + 4, 10, 8); for (let k = 0; k < 4; k++) P('#4a4e58', X + 4, Y + 5 + k * 2, 8, 1) }
  for (let k = 0; k < 9; k++) { P(INK, 29 * 16 + 1 + (k % 3) * 10, 18 * 16 + 1 + Math.floor(k / 3) * 10, 10, 10); P(['#ff5ad8', '#5af0ff', '#ffe85a', '#7cf07c'][k & 3], 29 * 16 + 2 + (k % 3) * 10, 18 * 16 + 2 + Math.floor(k / 3) * 10, 8, 8) }
  for (const [r, c] of [[2.6, '#6a4a2e'], [2.3, '#c8ccd2'], [2.9, '#c8ccd2']]) { g.strokeStyle = c; g.lineWidth = r === 2.6 ? 4 : 1; g.beginPath(); g.ellipse(60 * 16, 15.5 * 16, r * 16 * 1.3, r * 16, 0, 0, TAU); g.stroke() }
  World.objs.forEach((q, i) => { if (!q || q.t !== 'win') return; const x = (i % W) - q.ox, y = ((i / W) | 0) - q.oy; P('#4a3428', x * 16 + 1, y * 16 + 2, 14, 12); P('#6a4a36', x * 16 + 2, y * 16 + 3, 12, 10); P('#7a5a42', x * 16 + 2, y * 16 + 3, 12, 1) });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = fl[idx(x, y)]; if (f < F.hall || R.res.has(idx(x, y))) continue; const h = hsh(x * 13, y * 7), X = x * 16, Y = y * 16; if (h > .16) continue;
    const kind = Math.floor(hsh(x, y * 3) * 5), ax = X + 2 + Math.floor(hsh(x, y) * 9), ay = Y + 2 + Math.floor(hsh(y, x) * 9);
    if (kind === 0) { P('rgba(0,0,0,.15)', ax + 1, ay + 3, 5, 1); P('#f4efe4', ax, ay, 5, 3); P('#d0c8b8', ax, ay + 2, 5, 1) }
    else if (kind === 1) { g.fillStyle = 'rgba(70,50,30,.16)'; g.beginPath(); g.ellipse(ax + 3, ay + 3, 7, 3, hsh(x, y) * 3, 0, 7); g.fill() }
    else if (kind === 2) { for (let k = 0; k < 5; k++) P('rgba(220,240,255,.9)', ax + Math.floor(hsh(k, x) * 7), ay + Math.floor(hsh(y, k) * 6), 1, 1) }
    else if (kind === 3) { P('#8a6a2a', ax, ay, 2, 1); P('#6a8a3a', ax + 4, ay + 3, 2, 1); P('#9a5a2a', ax + 1, ay + 5, 2, 1) }
    else { P('rgba(0,0,0,.18)', ax, ay, 6, 1); P('rgba(0,0,0,.18)', ax + 3, ay + 1, 1, 3); P('rgba(0,0,0,.18)', ax + 4, ay + 4, 3, 1) } }
}
function drawGround(g, x0, y0, x1, y1, t) {
  g.fillStyle = '#2a2a30'; g.fillRect(x0 * 16, y0 * 16, (x1 - x0 + 1) * 16, (y1 - y0 + 1) * 16);
  const sx = Math.max(0, x0 * 16), sy = Math.max(0, y0 * 16), sw = Math.min(W * 16, (x1 + 1) * 16) - sx, sh = Math.min(H * 16, (y1 + 1) * 16) - sy;
  if (sw > 0 && sh > 0) g.drawImage(BAKE, sx, sy, sw, sh, sx, sy, sw, sh);
  for (const tp of R.traps) { if (tp.t <= 0) continue; for (const [x, y] of tp.cells) { const X = x * 16, Y = y * 16;
    if (tp.id === 'zap') { if (Math.random() < .6) { g.strokeStyle = `rgba(170,230,255,${rnd(.5, 1)})`; g.lineWidth = 1; g.beginPath(); let a = X + rnd(0, 16), b = Y; g.moveTo(a, b); for (let k = 0; k < 4; k++) { a += rnd(-4, 4); b += 4; g.lineTo(a, b) } g.stroke() } }
    else if (tp.id === 'fire') { g.fillStyle = `rgba(255,140,40,${.35 + .2 * Math.sin(t * 20 + x)})`; g.fillRect(X + 2, Y + 2, 12, 12); g.fillStyle = 'rgba(255,230,120,.5)'; g.fillRect(X + 5, Y + 5, 6, 6) }
    else { g.save(); g.translate(X + 8, Y + 8); g.rotate(t * 18 + x); g.fillStyle = INK; g.fillRect(-8, -2, 16, 4); g.fillRect(-2, -8, 4, 16); g.fillStyle = '#d8dce2'; g.fillRect(-7, -1, 14, 2); g.fillRect(-1, -7, 2, 14); g.restore() } } }
  if (R.ventPuff) { const v = R.ventPuff; g.fillStyle = `rgba(200,200,210,${.6 * (1 - v.t / .6)})`; g.beginPath(); g.arc(v.x * 16 + 8, v.y * 16 + 8, 6 + v.t * 14, 0, 7); g.fill() }
  // the Mall Express (flat on the ground so you ride on top of it)
  for (let k = 2; k >= 0; k--) { const a = carA(k), [cx, cy] = posA(a), ang = Math.atan2(TRY * Math.cos(a), -TRX * Math.sin(a)); g.save(); g.translate(Math.round(cx * 16), Math.round(cy * 16)); g.rotate(ang);
    const col = ['#e8413a', '#3a8ad8', '#f2c94c'][k]; g.fillStyle = 'rgba(20,12,30,.3)'; g.fillRect(-11, -6, 22, 14); g.fillStyle = INK; g.fillRect(-11, -8, 22, 16); g.fillStyle = col; g.fillRect(-10, -7, 20, 14); g.fillStyle = shade(col, .35); g.fillRect(-10, -7, 20, 3); g.fillStyle = shade(col, -.25); g.fillRect(-10, 5, 20, 2);
    if (k === 0) { g.fillStyle = INK; g.fillRect(4, -5, 5, 10); g.fillStyle = '#3a3a44'; g.fillRect(5, -4, 3, 8); g.fillStyle = R.power ? '#ffe86a' : '#8a8a6a'; g.fillRect(9, -5, 2, 3); g.fillRect(9, 2, 2, 3); g.fillStyle = '#c8ccd2'; g.fillRect(-2, -2, 3, 4) }
    else { g.fillStyle = '#7a4a2e'; g.fillRect(-7, -5, 14, 10); g.fillStyle = '#9a6a42'; g.fillRect(-7, -5, 14, 2) }
    g.restore() }
}
function lights(lamp, x0, y0, x1, y1) {
  for (const [x, y, emerg] of R.lights) { if (x < x0 - 5 || x > x1 + 5 || y < y0 - 5 || y > y1 + 5) continue; if (R.power) lamp(x, y, 60, .8); else if (emerg && Math.sin(GT * 23 + x * 3.1 + y) > -.85) lamp(x, y, 26, .45) }
  for (const [x, y] of R.sky) lamp(x + .5, y + .5, 46, R.power ? .3 : .55);
  if (R.power) for (let y = Math.max(0, y0 - 3); y <= Math.min(H - 1, y1 + 3); y++) for (let x = Math.max(0, x0 - 3); x <= Math.min(W - 1, x1 + 3); x++) { const o = World.objs[idx(x, y)]; if (o && o.t === 'md' && o.k === 'lpole') lamp(x + .5, y - 1.9, 54, .8) }
  if (R.tr.moving || R.riding) { const [x, y] = carPos(0); lamp(x, y, 40, .7) }
  for (const tp of R.traps) if (tp.t > 0) { const [x, y] = tp.cells[Math.floor(tp.cells.length / 2)]; lamp(x + .5, y + .5, 50, .9) }
  if (R.ee.chime >= 1) lamp(45, 26.5, 50, .8);
}

// ---------- object drawing ----------
function drawObj(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) };
  switch (o.t) {
    case 'mwall': return true;
    case 'win': { const sh = o.shake ? Math.round(Math.sin(t * 60) * o.shake * 5) : 0; P(INK, -8 + sh, -14, 16, 14); P('#a8aeb6', -7 + sh, -13, 14, 12); P('#1e2838', -6 + sh, -12, 12, 11); P('rgba(140,190,230,.35)', -6 + sh, -12, 4, 11); P('#a8aeb6', 0 + sh, -12, 1, 11);
      for (let k = 0; k < o.hp; k++) { const yy = Math.round(-12 + k * 1.7); P(INK, -8 + sh, yy, 16, 2); P(k % 2 ? WD[2] : WD[1], -7 + sh, yy, 14, 1); P(INK, (k % 2 ? -5 : 3) + sh, yy, 1, 1) } return true }
    case 'door': { P(INK, -8, -16, 16, 16); P('#8a909c', -7, -15, 14, 14); for (let k = 0; k < 7; k++) { P('#6a6e78', -7, -14 + k * 2, 14, 1); P('#b0b6be', -7, -13 + k * 2, 14, 1) } P(INK, -7, -2, 14, 1); P('#c8321e', -2, -3, 4, 2); return true }
    case 'gdoor': { const open = R.escape && R.escape.ready; P(INK, -8, -16, 16, 16); if (open) { P('#0e0a10', -7, -15, 16, 14); P('#8a909c', -7, -15, 16, 3) } else { P('#a8aeb6', -7, -15, 16, 14); for (let k = 0; k < 7; k++) P('#7a808a', -7, -14 + k * 2, 16, 1) } if (x === 72) P('#f2c94c', -4, -6, 8, 2); return true }
    case 'sdoor': if (R.ee.open) return true; P(INK, -7, -16, 14, 16); P('#5a6070', -6, -15, 12, 15); P('#7a8090', -6, -15, 12, 1); P(INK, 3, -10, 3, 4); P(R.ee.card ? '#7cf07c' : '#ef5a3c', 4, -9, 1, 1); ptxt(g, 'SEC', cx - 1, by - 13, '#f2c94c'); return true;
    case 'rwall': { if (!o.buy) return true; const it = GUNS[o.buy] || MELEE[o.buy], locked = !R.range && Math.max(1, R.round) < (it.unlock || 1), pulse = .5 + .5 * Math.sin(t * 3 + x);
      if (!locked) { g.fillStyle = `rgba(255,220,120,${.18 + .17 * pulse})`; g.fillRect(cx - 11, by - 15, 22, 16) }
      P(INK, -10, -14, 20, 14); P(locked ? '#5a4a3a' : '#d8a83a', -9, -13, 18, 12); P(locked ? '#3a2e24' : '#5a3a22', -8, -12, 16, 10);
      g.globalAlpha = locked ? .35 : 1; g.drawImage(AT['ic_' + o.buy][0], cx - 8, by - 15); g.globalAlpha = 1; return true }
    case 'power': P(INK, -6, -15, 12, 13); P('#6a6e78', -5, -14, 10, 11); P('#f2c94c', -5, -14, 10, 2); P(R.power ? '#7cf07c' : '#ef5a3c', 2, -11, 2, 2); P(INK, -3, R.power ? -13 : -8, 2, 6); P('#c8321e', -4, R.power ? -14 : -3, 4, 2); return true;
    case 'fountain': drawFountain(g, x, y, t); return true;
    case 'truck': drawTruck(g, x, y); return true;
    case 'hsign': { const X = cx + (o.txt.length > 6 ? 8 : 0); g.fillStyle = '#3a3a44'; g.fillRect(X - 5, by - 42, 1, 9); g.fillRect(X + 4, by - 42, 1, 9); sign(g, o.txt, X, by - 34, o.col, '#fff8e8', R.power ? 'rgba(255,240,200,.25)' : null); return true }
    case 'tstop': soft(g, cx, by - 1, 5, 2); P(INK, -1, -24, 3, 24); P('#c8ccd2', 0, -23, 1, 22); P(INK, -11, -34, 22, 11); P('#e8413a', -10, -33, 20, 9); P(shade('#e8413a', .3), -10, -33, 20, 1); ptxt(g, 'TRAIN', cx, by - 31, '#fff'); return true;
    case 'mtrap': { const tp = R.traps[o.k], on = tp.t > 0; soft(g, cx, by - 1, 6, 2); box(g, cx - 6, by - 1, 12, 12, 3, '#4a5a6a'); P(on ? (tp.id === 'fire' ? '#ffb03a' : '#8af0ff') : R.power && tp.cdT <= 0 ? '#7cf07c' : R.power ? '#f2c94c' : '#2a2a34', -4, -11, 8, 3); P(INK, -1, -7, 2, 5); P('#e8413a', -2, -8, 4, 2); return true }
    case 'prize': { const X = x * 16; soft(g, X + 24, by - 1, 24, 3); box(g, X, by - 1, 48, 12, 6, '#7a3ac8'); for (let k = 0; k < 5; k++) { g.fillStyle = INK; g.fillRect(X + 4 + k * 9, by - 21, 6, 6); g.fillStyle = ['#ff5ad8', '#5af0ff', '#ffe85a', '#7cf07c', '#ff8a3a'][k]; g.fillRect(X + 5 + k * 9, by - 20, 4, 4) }
      const lit = R.ee.chime >= 1 && !R.ee.card; sign(g, 'PRIZES', X + 24, by - 34, lit ? '#f2c94c' : '#4a3a6a', lit ? INK : '#c8b8e8', lit ? 'rgba(255,240,120,.3)' : null); return true }
    case 'manq': { soft(g, cx, by - 1, 5, 2); const off = R.ee.heads[o.k], col = ['#e8413a', '#3a8ad8', '#f2c94c'][o.k]; P(INK, -4, -3, 8, 3); P('#c8ccd2', -3, -2, 6, 1); P(INK, -1, -7, 2, 5);
      P(INK, -5, -21, 10, 15); P(col, -4, -20, 8, 13); P(shade(col, .3), -4, -20, 2, 13); P(INK, -7, -19, 2, 10); P(INK, 5, -19, 2, 10); P('#ecd8c4', -6, -18, 1, 8); P('#ecd8c4', 6, -18, 1, 8);
      if (!off) { P(INK, -3, -28, 6, 7); P('#f2e2d0', -2, -27, 4, 5); P('#ffffff', -2, -27, 1, 2) } else P('#c8a888', -1, -22, 2, 1); return true }
    case 'mpick': { const s = AT['bp_' + o.k][0], yy = by - 18 + Math.round(Math.sin(t * 3 + x) * 2); g.fillStyle = `rgba(255,230,140,${.25 + .15 * Math.sin(t * 4)})`; g.beginPath(); g.ellipse(cx, by - 4, 9, 3, 0, 0, 7); g.fill(); g.drawImage(s, cx - 8, yy); return true }
    case 'md': drawDeco(g, o, x, y, t); return true;
  }
  return false;
}
function drawFountain(g, x, y, t) {
  const X = x * 16 + 48, Y = y * 16 + 16 - 32;
  soft(g, X, Y + 4, 52, 30, .22);
  g.fillStyle = INK; g.beginPath(); g.ellipse(X, Y, 48, 28, 0, 0, TAU); g.fill();
  g.fillStyle = '#b8ac98'; g.beginPath(); g.ellipse(X, Y + 2, 47, 26, 0, 0, TAU); g.fill();
  g.fillStyle = '#e8e0d0'; g.beginPath(); g.ellipse(X, Y, 46, 25, 0, 0, TAU); g.fill();
  g.fillStyle = INK; g.beginPath(); g.ellipse(X, Y, 41, 21, 0, 0, TAU); g.fill();
  g.fillStyle = R.power ? '#3a9ad8' : '#2a5a7a'; g.beginPath(); g.ellipse(X, Y + 1, 40, 20, 0, 0, TAU); g.fill();
  g.fillStyle = R.power ? '#5ab8f0' : '#3a6a8a'; g.beginPath(); g.ellipse(X, Y - 2, 36, 16, 0, 0, TAU); g.fill();
  for (let k = 0; k < 10; k++) { const a = k * .63 + t * .3, r = 18 + (k * 7) % 14; g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(Math.round(X + Math.cos(a) * r * 1.6), Math.round(Y + Math.sin(a) * r * .7), 4, 1) }
  for (let k = 0; k < 7; k++) { g.fillStyle = '#e8c040'; g.fillRect(Math.round(X - 30 + hsh(k, 3) * 60), Math.round(Y - 8 + hsh(3, k) * 14), 2, 1) }
  const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) }, ch = R.ee.chime >= 1;
  soft(g, X, Y + 2, 12, 5, .3); Q(INK, -9, -6, 18, 8); Q('#d8ccb4', -8, -5, 16, 6); Q(INK, -5, -50, 10, 46); Q('#c8b890', -4, -49, 8, 44); Q('#e0d4b4', -4, -49, 2, 44); Q('#a89870', 2, -49, 2, 44);
  Q(INK, -11, -68, 22, 20); Q('#d8a83a', -10, -67, 20, 18); Q(INK, -8, -65, 16, 14); Q(ch ? '#a8ffb0' : '#f8f4e8', -7, -64, 14, 12);
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; Q(INK, Math.round(Math.cos(a) * 5.5), Math.round(Math.sin(a) * 5) - 58, 1, 1) }
  const hr = ch ? t * 4 : -1.2, mn = ch ? t * 9 : 1.9; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(X, Y - 58); g.lineTo(X + Math.cos(hr) * 3, Y - 58 + Math.sin(hr) * 3); g.moveTo(X, Y - 58); g.lineTo(X + Math.cos(mn) * 5, Y - 58 + Math.sin(mn) * 5); g.stroke();
  Q(INK, -12, -74, 24, 7); Q('#c8321e', -11, -73, 22, 5); Q(shade('#c8321e', .3), -11, -73, 22, 1); Q(INK, -1, -80, 2, 7); Q('#f2c94c', -2, -82, 4, 3);
  if (R.power) for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + .4, s = Math.round(Math.sin(t * 6 + k) * 2); Q('#bfe6ff', Math.round(Math.cos(a) * 14), Math.round(Math.sin(a) * 6) - 8 + s, 2, 6) }
}
function drawTruck(g, x, y) {
  const X = x * 16, Y = y * 16 + 16, ready = R.escape && R.escape.ready;
  soft(g, X + 40, Y - 2, 42, 6, .3);
  box(g, X + 1, Y - 4, 56, 30, 12, '#f4efe4', '#e8e2d4'); g.fillStyle = '#e8413a'; g.fillRect(X + 1, Y - 22, 56, 5); g.fillStyle = shade('#e8413a', .3); g.fillRect(X + 1, Y - 22, 56, 1);
  ptxt(g, 'MEGA MART', X + 29, Y - 31, '#c8321e'); g.fillStyle = '#c8ccd2'; g.fillRect(X + 10, Y - 14, 1, 10); g.fillRect(X + 47, Y - 14, 1, 10);
  box(g, X + 58, Y - 4, 21, 22, 8, '#3a8ad8'); g.fillStyle = INK; g.fillRect(X + 63, Y - 30, 14, 10); g.fillStyle = '#9ad8ff'; g.fillRect(X + 64, Y - 29, 12, 8); g.fillStyle = '#d8f0ff'; g.fillRect(X + 64, Y - 29, 4, 3);
  for (const wx of [8, 40, 64]) { g.fillStyle = INK; g.fillRect(X + wx, Y - 7, 12, 7); g.fillStyle = '#4a4e58'; g.fillRect(X + wx + 1, Y - 6, 10, 5); g.fillStyle = '#a8aeb6'; g.fillRect(X + wx + 4, Y - 5, 4, 3) }
  g.fillStyle = ready ? '#ffe86a' : '#c8b878'; g.fillRect(X + 77, Y - 14, 2, 4);
}
function drawDeco(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, X = x * 16, P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx + a, by + b, w, h) };
  switch (o.k) {
    case 'planter': soft(g, cx, by - 1, 8, 3); box(g, cx - 7, by - 1, 14, 7, 4, '#c8b89a'); for (const [a, b, c] of [[-7, -20, '#3a7a2a'], [-1, -24, '#4a9a3a'], [2, -18, '#3a8a2a'], [-5, -15, '#5aaa48'], [0, -13, '#4a9a3a']]) { P(INK, a - 1, b - 1, 9, 9); P(c, a, b, 7, 7); P(shade(c, .3), a + 1, b + 1, 3, 2) } break;
    case 'bench': soft(g, cx, by - 1, 9, 2); P(INK, -8, -11, 16, 4); P('#8a5a34', -7, -10, 14, 2); P(INK, -8, -6, 16, 3); P('#a8703e', -7, -5, 14, 1); P(INK, -7, -3, 2, 3); P(INK, 5, -3, 2, 3); break;
    case 'pillar': soft(g, cx, by - 1, 7, 2.5); P(INK, -7, -6, 14, 6); P('#d8ccb4', -6, -5, 12, 4); P(INK, -5, -34, 10, 29); P('#efe6d4', -4, -33, 8, 27); P('#fff8ea', -3, -33, 2, 27); P('#c8bca4', 2, -33, 2, 27); P(INK, -7, -38, 14, 5); P('#d8ccb4', -6, -37, 12, 3); break;
    case 'escal': { soft(g, X + 16, by - 1, 18, 4); box(g, X + 1, by - 1, 30, 6, 40, '#9aa0aa', '#4a4e58'); for (let k = 0; k < 10; k++) { g.fillStyle = '#6a6e78'; g.fillRect(X + 5, by - 46 + ((k * 4 + Math.floor(R.power ? t * 8 : 0)) % 40), 22, 1) }
      g.fillStyle = INK; g.fillRect(X + 1, by - 48, 3, 46); g.fillRect(X + 28, by - 48, 3, 46); g.fillStyle = '#2a2a30'; g.fillRect(X + 2, by - 47, 1, 44); g.fillRect(X + 29, by - 47, 1, 44); break }
    case 'kiosk': soft(g, cx, by - 1, 9, 3); box(g, cx - 8, by - 1, 16, 12, 4, '#3a8ad8'); P('#f4efe4', -7, -11, 14, 2); P(INK, -1, -30, 2, 14); P(INK, -9, -36, 18, 7); P('#f2c94c', -8, -35, 16, 5); P('#ffe8a0', -8, -35, 16, 1); for (let k = 0; k < 3; k++) P(['#e8413a', '#7cf07c', '#ff8ad8'][k], -6 + k * 5, -15, 3, 3); break;
    case 'dir': soft(g, cx, by - 1, 6, 2); P(INK, -1, -8, 3, 8); P(INK, -8, -30, 16, 23); P('#2a5a9a', -7, -29, 14, 21); P('#f4efe4', -6, -28, 12, 7); ptxt(g, 'MAP', cx, by - 27, '#2a5a9a'); for (const [a, b, c] of [[-6, -20, '#e8413a'], [0, -20, '#f2c94c'], [-6, -15, '#7cf07c'], [0, -15, '#c8a8ff']]) P(c, a, b, 5, 4); P('#e8413a', 2, -12, 2, 2); break;
    case 'trash': soft(g, cx, by - 1, 5, 2); P(INK, -5, -13, 10, 13); P('#5a6a4a', -4, -12, 8, 11); P('#7a8a6a', -4, -12, 2, 11); P(INK, -5, -15, 10, 3); P('#8a9a7a', -4, -14, 8, 1); P('#f4efe4', -2, -16, 3, 2); break;
    case 'stand': { const cols = ['#e8413a', '#2a9a4a', '#e8913a', '#ff8ad8', '#c8321e', '#3a8ad8'], c = cols[o.v]; soft(g, X + 24, by - 1, 24, 4);
      box(g, X + 1, by - 1, 46, 11, 7, '#f4efe4', '#d8d0c0'); g.fillStyle = c; g.fillRect(X + 1, by - 12, 46, 3); for (let k = 0; k < 3; k++) { g.fillStyle = INK; g.fillRect(X + 6 + k * 14, by - 22, 8, 5); g.fillStyle = ['#ffe08a', '#c8f0a8', '#ffb0a0'][k]; g.fillRect(X + 7 + k * 14, by - 21, 6, 3) }
      g.fillStyle = INK; g.fillRect(X + 2, by - 44, 2, 25); g.fillRect(X + 44, by - 44, 2, 25); for (let k = 0; k < 6; k++) { g.fillStyle = INK; g.fillRect(X + k * 8, by - 45, 8, 6); g.fillStyle = k % 2 ? '#f4efe4' : c; g.fillRect(X + k * 8 + (k ? 0 : 1), by - 44, 8 - (k === 5 ? 1 : 0), 4) }
      sign(g, o.n, X + 24, by - 56, c, '#fff8e8', R.power ? 'rgba(255,240,200,.25)' : null); break }
    case 'utable': { const c = ['#e8413a', '#3a8ad8', '#2a9a4a', '#f2c94c'][o.v]; soft(g, cx, by - 1, 10, 3); for (const a of [-10, 7]) { P(INK, a, -9, 4, 9); P('#c8ccd2', a + 1, -8, 2, 7) } P(INK, -7, -9, 14, 4); P('#f4efe4', -6, -8, 12, 2); P(INK, -1, -28, 2, 20);
      g.fillStyle = INK; g.beginPath(); g.moveTo(cx - 13, by - 24); g.lineTo(cx, by - 34); g.lineTo(cx + 13, by - 24); g.closePath(); g.fill(); for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#f4efe4' : c; g.beginPath(); g.moveTo(cx, by - 33); g.lineTo(cx - 12 + k * 6, by - 25); g.lineTo(cx - 6 + k * 6, by - 25); g.closePath(); g.fill() } break }
    case 'rrack': { soft(g, cx, by - 1, 9, 3); P(INK, -1, -6, 2, 6); g.fillStyle = INK; g.beginPath(); g.ellipse(cx, by - 18, 9, 4, 0, 0, TAU); g.fill(); const cs = [['#e8413a', '#f2c94c'], ['#3a8ad8', '#c8a8ff'], ['#2a9a4a', '#f4efe4'], ['#ff8ad8', '#7a3ac8']][o.v];
      for (let k = 0; k < 9; k++) { const a = Math.PI * (k / 8), xx = Math.round(Math.cos(a) * 8), c = cs[k % 2]; P(INK, xx - 1, -18, 3, 11); P(c, xx, -17, 1, 9) } P('#c8ccd2', -8, -19, 16, 1); break }
    case 'fit': P(INK, -8, -26, 16, 26); P('#4a2a5a', -7, -25, 14, 24); for (let k = 0; k < 4; k++) P('#6a4a7a', -6 + k * 4, -23, 2, 22); P('#c8ccd2', -8, -26, 16, 2); P('#f2c94c', -1, -26, 2, 1); break;
    case 'mirror': soft(g, cx, by - 1, 5, 2); P(INK, -5, -30, 10, 28); P('#d8a83a', -4, -29, 8, 26); P('#b8d8e8', -3, -28, 6, 24); P('#e8f4fa', -3, -28, 2, 8); P(INK, -4, -2, 2, 2); P(INK, 2, -2, 2, 2); break;
    case 'counter': { soft(g, X + 32, by - 1, 32, 5); box(g, X + 1, by - 1, 62, 14, 14, '#f4efe4', '#e8e0d4'); g.fillStyle = '#c8a8d8'; g.fillRect(X + 1, by - 15, 62, 3); g.fillStyle = 'rgba(150,210,240,.6)'; g.fillRect(X + 4, by - 26, 56, 9);
      for (let k = 0; k < 8; k++) { const c = ['#e8413a', '#f2c94c', '#c8a8ff', '#7cf07c'][k & 3]; g.fillStyle = INK; g.fillRect(X + 6 + k * 7, by - 33, 4, 7); g.fillStyle = c; g.fillRect(X + 7 + k * 7, by - 32, 2, 5); g.fillStyle = '#fff'; g.fillRect(X + 7 + k * 7, by - 32, 1, 1) } break }
    case 'cab': { const c = ['#7a3ac8', '#e8413a', '#3a8ad8', '#2a9a4a'][o.v]; soft(g, cx, by - 1, 7, 2); box(g, cx - 7, by - 1, 14, 20, 4, c); P(INK, -6, -22, 12, 9); const on = R.power ? `hsl(${(t * 80 + x * 40) % 360},85%,62%)` : '#14141e'; P(on, -5, -21, 10, 7); if (R.power) P('rgba(255,255,255,.5)', -5, -21, 3, 1);
      P(INK, -7, -12, 14, 3); P(shade(c, -.2), -6, -11, 12, 1); P('#f2c94c', -4, -10, 2, 2); P('#e8413a', 0, -10, 2, 2); P(INK, -3, -12, 1, 2); P(INK, -7, -30, 14, 5); P(R.power ? '#ffe86a' : shade(c, .3), -6, -29, 12, 3); break }
    case 'airh': { soft(g, X + 16, by - 1, 15, 3); box(g, X + 1, by - 1, 30, 7, 10, '#3a8ad8', '#e8f6ff'); g.fillStyle = '#e8413a'; g.fillRect(X + 16, by - 17, 1, 10); g.fillStyle = INK; g.fillRect(X + 5, by - 14, 3, 3); g.fillRect(X + 24, by - 13, 3, 3); g.fillStyle = '#e8413a'; g.fillRect(X + 6, by - 13, 1, 1); g.fillStyle = '#3a8ad8'; g.fillRect(X + 25, by - 12, 1, 1); break }
    case 'claw': { soft(g, cx, by - 1, 7, 2); box(g, cx - 7, by - 1, 14, 10, 3, '#e8413a'); P(INK, -7, -32, 14, 20); P('#d8f0ff', -6, -31, 12, 18); P('rgba(255,255,255,.5)', -6, -31, 2, 18); for (const [a, b, c] of [[-5, -15, '#f2c94c'], [-2, -16, '#7cf07c'], [1, -15, '#c8a8ff'], [3, -16, '#ff8ad8'], [-3, -18, '#5af0ff']]) P(c, a, b, 3, 3); const s = Math.round(Math.sin(t * 2) * 3); P(INK, s, -30, 1, 6); P('#c8ccd2', s - 1, -24, 3, 2); P(INK, -7, -36, 14, 5); P('#f2c94c', -6, -35, 12, 3); break }
    case 'gumball': soft(g, cx, by - 1, 5, 2); P(INK, -2, -10, 4, 10); P('#c8321e', -1, -9, 2, 9); g.fillStyle = INK; g.beginPath(); g.arc(cx, by - 16, 7, 0, TAU); g.fill(); g.fillStyle = '#e8f6ff'; g.beginPath(); g.arc(cx, by - 16, 6, 0, TAU); g.fill(); for (let k = 0; k < 9; k++) P(['#e8413a', '#f2c94c', '#3a8ad8', '#7cf07c'][k & 3], -4 + (k % 3) * 3, -20 + ((k / 3) | 0) * 3, 2, 2); break;
    case 'teddy': { const Xc = X + 16; soft(g, Xc, by - 2, 18, 5); g.fillStyle = INK; g.beginPath(); g.ellipse(Xc, by - 6, 17, 6, 0, 0, TAU); g.fill(); g.fillStyle = '#e84a8a'; g.beginPath(); g.ellipse(Xc, by - 7, 16, 5, 0, 0, TAU); g.fill();
      const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(Xc + a, by + b, w, h) }; Q(INK, -12, -32, 24, 24); Q('#b8865a', -11, -31, 22, 22); Q('#e4c8a0', -6, -24, 12, 12); Q(INK, -15, -20, 6, 10); Q('#b8865a', -14, -19, 4, 8); Q(INK, 9, -20, 6, 10); Q('#b8865a', 10, -19, 4, 8);
      Q(INK, -10, -50, 20, 19); Q('#b8865a', -9, -49, 18, 17); Q('#c89a6a', -9, -49, 6, 3); Q(INK, -12, -54, 7, 7); Q(INK, 5, -54, 7, 7); Q('#b8865a', -11, -53, 5, 5); Q('#b8865a', 6, -53, 5, 5); Q('#e4c8a0', -10, -52, 3, 3); Q('#e4c8a0', 7, -52, 3, 3);
      Q(INK, -5, -43, 2, 2); Q(INK, 3, -43, 2, 2); Q('#e4c8a0', -4, -40, 8, 6); Q(INK, -1, -40, 2, 2); Q(INK, -2, -36, 4, 1); Q('#e8413a', -5, -32, 10, 3); Q('#c8321e', -1, -32, 2, 3); break }
    case 'tshelf': { soft(g, cx, by - 1, 8, 2); box(g, cx - 7, by - 1, 14, 22, 3, '#d8a870'); for (const yy of [-21, -14, -7]) { P('#8a6a4a', -6, yy + 6, 12, 1); for (let k = 0; k < 3; k++) { const c = ['#e8413a', '#7cf07c', '#3a8ad8', '#f2c94c', '#ff8ad8'][(x + yy + k + o.v + 30) % 5]; P(INK, -6 + k * 4, yy + 1, 4, 5); P(c, -5 + k * 4, yy + 2, 2, 3) } } break }
    case 'ballpit': { soft(g, X + 24, by - 1, 24, 5); box(g, X + 1, by - 1, 46, 10, 20, '#3a8ad8', '#f0e8d8'); for (let k = 0; k < 70; k++) { g.fillStyle = INK; const bx = X + 3 + Math.floor(hsh(k, 3) * 40), byy = by - 30 + Math.floor(hsh(k, 7) * 17); g.fillRect(bx, byy, 4, 4); g.fillStyle = ['#e8413a', '#f2c94c', '#3a8ad8', '#7cf07c', '#ff8ad8'][k % 5]; g.fillRect(bx + 1, byy + 1, 2, 2) }
      for (const a of [1, 45]) { g.fillStyle = INK; g.fillRect(X + a - 1, by - 46, 3, 36); g.fillStyle = '#f2c94c'; g.fillRect(X + a, by - 45, 1, 34) } g.fillStyle = INK; g.fillRect(X, by - 48, 48, 4); g.fillStyle = '#e8413a'; g.fillRect(X + 1, by - 47, 46, 2); break }
    case 'castle': { soft(g, X + 16, by - 1, 16, 4); box(g, X + 2, by - 1, 28, 18, 6, '#c8ccd2'); for (const a of [0, 11, 22]) { box(g, X + a, by - 18, 10, 10, 3, '#e8e0cc'); g.fillStyle = INK; g.fillRect(X + a + 2, by - 38, 6, 6); g.fillStyle = '#e8413a'; g.fillRect(X + a + 3, by - 37, 4, 4) } g.fillStyle = INK; g.fillRect(X + 12, by - 12, 8, 11); g.fillStyle = '#5a3a22'; g.fillRect(X + 13, by - 11, 6, 10); g.fillStyle = INK; g.fillRect(X + 16, by - 46, 1, 10); g.fillStyle = '#f2c94c'; g.fillRect(X + 17, by - 46, 6, 3); break }
    case 'seat': soft(g, cx, by - 1, 7, 2); P(INK, -7, -14, 14, 9); P('#a82a3a', -6, -13, 12, 7); P('#c84252', -6, -13, 12, 2); P(INK, -7, -6, 14, 5); P('#8a2232', -6, -5, 12, 3); P(INK, -1, -13, 1, 7); break;
    case 'snack': { soft(g, X + 32, by - 1, 32, 4); box(g, X + 1, by - 1, 62, 12, 8, '#c8321e', '#f4efe4'); for (let k = 0; k < 8; k++) { g.fillStyle = '#f4efe4'; g.fillRect(X + 2 + k * 8, by - 12, 4, 10) } g.fillStyle = INK; g.fillRect(X + 4, by - 40, 56, 14); g.fillStyle = '#2a1a3a'; g.fillRect(X + 5, by - 39, 54, 12); sign(g, 'SNACKS', X + 32, by - 37, '#2a1a3a', '#ffe86a', R.power ? 'rgba(255,220,100,.25)' : null); break }
    case 'popcorn': soft(g, cx, by - 1, 6, 2); box(g, cx - 6, by - 1, 12, 8, 2, '#c8321e'); P(INK, -6, -28, 12, 18); P('#e8f6ff', -5, -27, 10, 16); for (let k = 0; k < 12; k++) P('#ffe8a0', -5 + Math.floor(hsh(k, x) * 9), -20 + Math.floor(hsh(x, k) * 8), 2, 2); P(INK, -7, -31, 14, 4); P('#c8321e', -6, -30, 12, 2); break;
    case 'stan': soft(g, cx, by - 1, 4, 1.5); P(INK, -1, -14, 3, 14); P('#d8a83a', 0, -13, 1, 12); P(INK, -2, -16, 5, 3); P('#f2c94c', -1, -15, 3, 1); P('#a8203a', 2, -12, 14, 2); break;
    case 'ticket': soft(g, cx, by - 1, 8, 3); box(g, cx - 7, by - 1, 14, 16, 4, '#d8a83a'); P(INK, -5, -18, 10, 8); P('#9ad8ff', -4, -17, 8, 6); P(INK, -8, -30, 16, 8); P('#c8321e', -7, -29, 14, 6); ptxt(g, 'TIX', cx, by - 28, '#ffe86a'); break;
    case 'palm': soft(g, cx, by - 1, 6, 2); box(g, cx - 5, by - 1, 10, 6, 3, '#8a6a4a'); P(INK, -1, -28, 3, 20); P('#8a6a4a', 0, -27, 1, 18); for (const [a, b, w] of [[-12, -32, 11], [1, -32, 11], [-9, -36, 7], [2, -36, 7], [-3, -39, 6]]) { P(INK, a, b, w, 4); P('#4a9a3a', a + 1, b + 1, w - 2, 2) } break;
    case 'hoop': P(INK, -1, -34, 3, 34); P('#c8ccd2', 0, -33, 1, 32); P(INK, -9, -46, 18, 13); P('#f4efe4', -8, -45, 16, 11); P('#e8413a', -3, -42, 6, 5); P('#f4efe4', -2, -41, 4, 3); P('#e8913a', -4, -34, 8, 1); for (let k = 0; k < 4; k++) P('rgba(240,240,240,.7)', -4 + k * 2, -33, 1, 4); break;
    case 'gear': { soft(g, cx, by - 1, 8, 2); P(INK, -7, -16, 14, 2); P(INK, -7, -14, 1, 14); P(INK, 6, -14, 1, 14); for (let k = 0; k < 3; k++) { const c = ['#e8913a', '#f4efe4', '#3a8ad8'][(k + o.v) % 3]; g.fillStyle = INK; g.beginPath(); g.arc(cx - 4 + k * 4, by - 9, 3, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(cx - 4 + k * 4, by - 9, 2, 0, TAU); g.fill() } break }
    case 'tread': soft(g, cx, by - 1, 8, 2); box(g, cx - 7, by - 1, 14, 5, 8, '#3a3a44', '#2a2a30'); for (let k = 0; k < 4; k++) P('#4a4e58', -6, -12 + k * 2, 12, 1); P(INK, -6, -24, 2, 12); P(INK, 4, -24, 2, 12); P(INK, -6, -26, 12, 4); P('#3a8ad8', -5, -25, 10, 2); break;
    case 'kayak': { soft(g, X + 16, by - 2, 16, 3); g.fillStyle = INK; g.beginPath(); g.ellipse(X + 16, by - 8, 16, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#e8913a'; g.beginPath(); g.ellipse(X + 16, by - 8, 15, 4, 0, 0, TAU); g.fill(); g.fillStyle = '#ffb06a'; g.fillRect(X + 4, by - 11, 24, 1); g.fillStyle = INK; g.fillRect(X + 12, by - 10, 8, 4); g.fillStyle = '#c8ccd2'; g.fillRect(X + 1, by - 16, 30, 1); g.fillStyle = INK; g.fillRect(X + 1, by - 18, 3, 3); g.fillRect(X + 28, by - 18, 3, 3); break }
    case 'bikes': soft(g, cx, by - 1, 8, 2); for (const a of [-5, 3]) { g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(cx + a, by - 6, 4, 0, TAU); g.stroke() } P('#e8413a', -4, -10, 8, 2); P(INK, 0, -13, 1, 4); break;
    case 'ibeam': soft(g, cx, by - 1, 6, 2); P(INK, -6, -40, 12, 40); P('#8a5a2a', -5, -39, 10, 38); P('#a8703e', -5, -39, 2, 38); P(INK, -2, -38, 4, 36); P('#6a4422', -1, -37, 2, 34); for (let k = -36; k < -2; k += 8) P('#f2c94c', -5, k, 10, 2); break;
    case 'conv': { soft(g, X + 32, by - 1, 32, 3); box(g, X + 1, by - 3, 62, 6, 8, '#3a3a44', '#2a2a30'); for (let k = 0; k < 16; k++) { g.fillStyle = '#4a4e58'; g.fillRect(X + 1 + ((k * 4 + Math.floor(R.power ? t * 12 : 0)) % 62), by - 16, 1, 7) }
      for (const a of [6, 30, 48]) box(g, X + a, by - 9, 10, 7, 3, '#c8a070'); g.fillStyle = INK; g.fillRect(X + 3, by - 3, 2, 3); g.fillRect(X + 59, by - 3, 2, 3); break }
    case 'pallet': soft(g, cx, by - 1, 8, 2); box(g, cx - 7, by - 1, 14, 3, 6, '#b88a58'); box(g, cx - 6, by - 5, 12, 8, 3, '#c8a070'); P('#8a6a4a', -6, -9, 12, 1); break;
    case 'boxes': soft(g, cx, by - 1, 8, 2); box(g, cx - 7, by - 1, 9, 8, 3, '#c8a070'); box(g, cx, by - 1, 7, 12, 3, '#d8b080'); box(g, cx - 5, by - 13, 8, 6, 3, '#b8905e'); break;
    case 'fork': soft(g, cx, by - 1, 8, 3); box(g, cx - 7, by - 2, 12, 9, 6, '#f2c94c'); P(INK, -5, -26, 2, 12); P(INK, 2, -26, 2, 12); P(INK, -6, -27, 10, 2); P(INK, 5, -10, 4, 2); P(INK, 5, -4, 4, 2); P(INK, -7, -4, 4, 4); P(INK, 1, -4, 4, 4); P('#5a5e68', -6, -3, 2, 2); P('#5a5e68', 2, -3, 2, 2); break;
    case 'monitor': soft(g, cx, by - 1, 7, 2); box(g, cx - 7, by - 1, 14, 6, 4, '#5a6070'); P(INK, -7, -26, 14, 14); P('#3a3e48', -6, -25, 12, 12); for (const [a, b] of [[-5, -24], [1, -24], [-5, -18], [1, -18]]) P(R.power ? (Math.sin(t * 7 + a + b + x) > .7 ? '#c8ffc8' : '#4a8a5a') : '#14141e', a, b, 4, 4); break;
    case 'desk': soft(g, cx, by - 1, 8, 2); box(g, cx - 7, by - 1, 14, 8, 6, '#8a6a4a'); P('#f4efe4', -4, -14, 5, 3); P(INK, 2, -15, 3, 2); break;
    case 'car': { const c = ['#c8321e', '#3a6ad8', '#e8e0d0', '#2a8a4a', '#d8a83a'][o.v]; soft(g, X + 16, by - 2, 16, 4, .3); g.fillStyle = INK; g.fillRect(X + 1, by - 13, 30, 12); g.fillRect(X + 7, by - 19, 17, 7);
      g.fillStyle = c; g.fillRect(X + 2, by - 12, 28, 9); g.fillRect(X + 8, by - 18, 15, 6); g.fillStyle = shade(c, .3); g.fillRect(X + 2, by - 12, 28, 2); g.fillStyle = '#8ab8d0'; g.fillRect(X + 9, by - 17, 6, 4); g.fillRect(X + 16, by - 17, 6, 4); g.fillStyle = '#c8e4f0'; g.fillRect(X + 9, by - 17, 2, 1);
      for (const a of [5, 22]) { g.fillStyle = INK; g.fillRect(X + a, by - 5, 6, 5); g.fillStyle = '#4a4e58'; g.fillRect(X + a + 1, by - 4, 4, 3) } g.fillStyle = '#ffe8a0'; g.fillRect(X + 29, by - 10, 1, 2); g.fillStyle = '#e8413a'; g.fillRect(X + 2, by - 10, 1, 2); break }
    case 'carv': { const c = ['#c8321e', '#3a6ad8', '#e8e0d0', '#2a8a4a', '#d8a83a'][o.v]; soft(g, cx, by - 2, 8, 5, .3); P(INK, -7, -28, 14, 27); P(c, -6, -27, 12, 25); P(shade(c, .3), -6, -27, 2, 25); P('#8ab8d0', -5, -22, 10, 5); P('#8ab8d0', -5, -12, 10, 4); for (const b of [-25, -8]) { P(INK, -8, b, 2, 5); P(INK, 6, b, 2, 5) } break }
    case 'lpole': soft(g, cx, by - 1, 4, 1.5); P(INK, -3, -4, 6, 4); P('#5a5e68', -2, -3, 4, 2); P(INK, -1, -46, 3, 43); P('#6a6e78', 0, -45, 1, 41); P(INK, -8, -50, 16, 5); P('#5a5e68', -7, -49, 14, 3); P(R.power ? '#fff4c0' : '#8a8a7a', -6, -46, 12, 1); break;
  }
}
function label(o) {
  if (o.t === 'tstop') { const T = R.tr; return ['Mall Express', T.moving ? '…' : T.at === o.st ? 250 : 'Call', 42] }
  if (o.t === 'mtrap') { const tp = R.traps[o.k], d = TRAPS[tp.id]; return [d.n, R.power ? (tp.t > 0 ? 'ON' : tp.cdT > 0 ? `${Math.ceil(tp.cdT)}s` : d.cost) : 'Power', 24, !R.power] }
  if (o.t === 'mpick') return [PARTS[o.k], 'Take', 24];
  if (o.t === 'truck' && R.escape) return ['Truck', R.escape.ready ? 'GO!' : `${Math.ceil(R.escape.t)}s`, 52];
  return null;
}
function drawWorld() { }

// ---------- the Mall Cop ----------
const bossC = new WeakMap();
window.bossOf = c => { let w = bossC.get(c); if (!w) { w = tintCanvas(c, [.75, .8, 1.15], [10, 10, 30]); bossC.set(c, w) } return w };
window.drawBossGear = (g, z, X, Y) => {
  const Q = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(X + a, Y + b, w, h) };
  Q(INK, -5, -19, 11, 5); Q('#1e2a44', -4, -18, 9, 3); Q('#f2c94c', 0, -17, 2, 1); Q(INK, -6, -15, 13, 2); Q('#1e2a44', -5, -15, 11, 1);
  Q('#f2c94c', 2, -9, 2, 2);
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

window.MART = { box, soft, ptxt, sign, shade, drawDeco, hsh, vnoise };
MAPS.mall = { W: MW, H: MH, name: 'Dead Mall', bestKey: 'mlz_best_mall', tip: 'Zombies break in through the boarded doors and drop out of the ceiling vents. Hold the button at a door to board it up.',
  gen, zone, spawn, update, nextRound, died, targetAt, act, bulletEnd, drawGround, lights, drawObj, label, drawWorld,
  dbg: () => ({ TRACK: R.track, carPos, spawnBoss, posA, STOPA }) };
})();
