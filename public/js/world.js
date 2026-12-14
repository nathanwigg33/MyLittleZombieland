// My Little Zombieland — the homestead map: ground, objects, terrain and object drawing.
'use strict';
let W = 48, H = 40;   // the map size (Town Rounds maps can be bigger)
function setMapSize(w, h) { W = w; H = h }
const WATER = 0, DIRT = 1, GRASS = 2;
const idx = (x, y) => y * W + x, inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
// object types: tool = what clears it, hp = hits, solid = blocks walking, wall = zombies have to break it
const OBJ = {
  oak: { tool: 'axe', hp: 6, solid: 1, tree: 1 }, olive: { tool: 'axe', hp: 6, solid: 1, tree: 1 },
  stump: { tool: 'axe', hp: 3, solid: 1 }, twig: { tool: 'axe', hp: 1, solid: 1 },
  rock: { tool: 'pick', hp: 3, solid: 1 }, boulder: { tool: 'pick', hp: 6, solid: 1 },
  weed: { tool: 'bat', hp: 1, solid: 1 }, grass: { tool: 'bat', hp: 1, solid: 0 },
  loot: { tool: 'bat', hp: 2, solid: 1 },
  wild: { solid: 1 }, bush: { solid: 1 }, tent: { solid: 1 }, part: { solid: 1 }, campfire: { solid: 1 }, crate: { solid: 1 }, deco: { solid: 0 },
  barrel: { solid: 1, pickup: 'rainbarrel' }, torch: { solid: 1, pickup: 'torch' },
  fence: { solid: 1, wall: 12, pickup: 'fence' }, sfence: { solid: 1, wall: 30, pickup: 'wall' }, gate: { solid: 1, wall: 16, pickup: 'gate' },
};
const isWall = o => !!(o && OBJ[o.t] && OBJ[o.t].wall) && !(o.t === 'win' && o.hp <= 0);   // an empty window frame isn't a wall
const World = {
  ground: null, objs: null, soil: {}, seed: 1,
  TENT: { x: 24, y: 17 }, CAMP: { x0: 17, y0: 11, x1: 31, y1: 24 }, GATE: { x: 24, y: 24 },
  get(x, y) { return inb(x, y) ? this.objs[idx(x, y)] : null },
  owner(x, y) { const o = this.get(x, y); if (o && o.t === 'part') { const ow = this.objs[idx(o.ox, o.oy)]; return ow ? { o: ow, x: o.ox, y: o.oy } : null } return o ? { o, x, y } : null },
  // fences and closed gates only block the lower part of their tile (where they're drawn), so you can walk right up
  // behind them; a fence that continues above it fills the whole tile, so lines have no gaps
  blocks(px, py) {
    const x = Math.floor(px), y = Math.floor(py), o = inb(x, y) && this.objs[idx(x, y)];
    if (o && (o.t === 'fence' || o.t === 'sfence' || (o.t === 'gate' && !o.open))) { const up = this.get(x, y - 1); if (up && ['fence', 'sfence', 'gate'].includes(up.t)) return true; return py - y > .42 }
    return this.solid(x, y);
  },
  solid(x, y) { if (!inb(x, y)) return true; if (this.ground[idx(x, y)] === WATER) return true; const o = this.objs[idx(x, y)]; return !!(o && OBJ[o.t] && OBJ[o.t].solid && !(o.t === 'gate' && o.open)) },
  place(x, y, o) { this.objs[idx(x, y)] = o },
  footprint(x, y, w, h, o) { for (let yy = y - h + 1; yy <= y; yy++) for (let xx = x - Math.floor(w / 2); xx <= x + Math.floor(w / 2); xx++) this.objs[idx(xx, yy)] = (xx === x && yy === y) ? o : { t: 'part', ox: x, oy: y } },
  inCamp(x, y) { const C = this.CAMP; return x > C.x0 && x < C.x1 && y > C.y0 && y < C.y1 },
};

// ---------- a new homestead ----------
function genHome(seed) {
  const R = mulberry(seed); World.seed = seed; World.soil = {};
  const g = World.ground = new Uint8Array(W * H).fill(GRASS), o = World.objs = new Array(W * H).fill(null);
  const noise = (x, y, s) => {
    const fx = x / s, fy = y / s, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sm = t => t * t * (3 - 2 * t);
    const h = (a, b) => hash(a * 13 + seed, b * 7 - seed);
    return lerp(lerp(h(x0, y0), h(x0 + 1, y0), sm(tx)), lerp(h(x0, y0 + 1), h(x0 + 1, y0 + 1), sm(tx)), sm(ty));
  };
  const C = World.CAMP, T = World.TENT;
  // a little pond in the south-west
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - 9) / 1.3, y - 31) + noise(x, y, 3) * 2; if (d < 4.2) g[idx(x, y)] = WATER }
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) if (g[idx(x, y)] === GRASS && noise(x + 50, y + 20, 5) > .74) g[idx(x, y)] = DIRT;
  // the yard around the tent and a trodden path out of the gate
  for (let y = T.y - 3; y <= T.y + 4; y++) for (let x = T.x - 5; x <= T.x + 5; x++) if (Math.hypot((x - T.x) / 5, (y - T.y - .5) / 3.4) < 1) g[idx(x, y)] = DIRT;
  for (let y = T.y + 2; y <= H - 4; y++) for (const dx of [0, 1]) g[idx(World.GATE.x + dx - (y > C.y1 + 3 ? 0 : 0), y)] = DIRT;
  // forest all around the edge (can't be cleared)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y) + noise(x, y, 2) * 1.6;
    if (g[idx(x, y)] === WATER) continue;
    if (edge < 2.4) o[idx(x, y)] = { t: 'wild', k: pick(['oak', 'oak', 'tree2']), v: ri(0, 3) };
    else if (edge < 3.1 && R() < .5) o[idx(x, y)] = { t: 'bush' };
  }
  fillBorder();
  // camp: tent, campfire, storage crate, rain barrel
  World.footprint(T.x, T.y, 3, 2, { t: 'tent' });
  World.place(T.x + 3, T.y + 1, { t: 'campfire' });
  World.place(T.x - 3, T.y, { t: 'crate' });
  World.place(T.x + 3, T.y - 1, { t: 'barrel', w: 2, lt: Date.now() });
  // the old fence around camp: a few posts have fallen and some are cracked
  const ring = [];
  for (let x = C.x0; x <= C.x1; x++) { ring.push([x, C.y0]); ring.push([x, C.y1]) }
  for (let y = C.y0 + 1; y < C.y1; y++) { ring.push([C.x0, y]); ring.push([C.x1, y]) }
  for (const [x, y] of ring) o[idx(x, y)] = { t: 'fence', hp: 12 };
  o[idx(World.GATE.x, World.GATE.y)] = { t: 'gate', hp: 16, open: false };
  const holes = [[20, C.y0], [21, C.y0], [28, C.y0], [C.x0, 15], [C.x0, 16], [C.x1, 20], [C.x1, 13], [C.x0, 21], [29, C.y1], [21, C.y1]];
  for (const [x, y] of holes) o[idx(x, y)] = null;
  for (const [x, y] of [[23, C.y0], [25, C.y0], [C.x1, 14], [C.x1, 17], [19, C.y1], [27, C.y1], [C.x0, 19]]) o[idx(x, y)].hp = 4;
  const nearFence = (x, y) => x >= C.x0 - 1 && x <= C.x1 + 1 && y >= C.y0 - 1 && y <= C.y1 + 1;
  // overgrowth outside the fence, a few weeds inside it
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
    const i = idx(x, y); if (o[i] || g[i] === WATER) continue;
    if (World.inCamp(x, y)) { if (g[i] === GRASS && R() < .14) o[i] = R() < .5 ? { t: 'weed', v: ri(0, 3) } : { t: 'grass', v: ri(0, 7) }; continue }
    if (nearFence(x, y) || (x >= World.GATE.x - 1 && x <= World.GATE.x + 2 && y > C.y1)) continue;
    let nearWater = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[idx(x + dx, y + dy)] === WATER) nearWater = true;
    const woods = noise(x + 9, y + 3, 6), r = R();
    if ((woods > .55 && r < .4 || r > .975) && !nearWater) o[i] = { t: R() < .55 ? 'oak' : 'olive', v: ri(0, 3) };
    else if (r < .05) o[i] = { t: 'rock', v: ri(0, 1) };
    else if (r < .065 && !nearWater) o[i] = { t: 'boulder' };
    else if (r < .09) o[i] = { t: 'twig' };
    else if (r < .11) o[i] = { t: 'stump' };
    else if (r < .125) o[i] = { t: 'loot' };
    else if (r < .33) o[i] = { t: 'weed', v: ri(0, 3) };
    else if (r < .5 && g[i] === GRASS) o[i] = { t: 'grass', v: ri(0, 7) };
  }
  // two trees just outside camp for the first wood
  for (const [x, y] of [[15, 13], [34, 21], [14, 22]]) o[idx(x, y)] = { t: 'oak', v: ri(0, 3) };
}
// fill the outer ring of the map so nobody can slip between the trees at the edge
function fillBorder() {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y), e = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (e > 2 || World.objs[i] || World.ground[i] === WATER) continue;
    World.objs[i] = e < 2 ? { t: 'wild', k: pick(['oak', 'tree2', 'oak']), v: ri(0, 3) } : { t: 'bush' };
  }
}

// ---------- terrain drawing (dual grid: smooth, diagonal edges like the art pack) ----------
const TB = { land: [], grass: [] };
function bakeTerrain() {
  // a touch cooler and greener than Promise Land: an overgrown, quiet countryside
  const grassTex = AT.grass.slice(0, 2).map(c => tintCanvas(c, [.94, 1, .9], [0, 4, 0]));
  const grassTex2 = AT.grass.slice(2, 4).map(c => tintCanvas(c, [.94, 1, .9], [0, 4, 0]));
  const dirtTex = AT.dirt.map(c => tintCanvas(c, [.98, .96, .94], [0, 0, 0]));
  const px = c => c.getContext('2d').getImageData(0, 0, 16, 16).data;
  const gT = [...grassTex, ...grassTex2].map(px), dT = dirtTex.map(px);
  const f = (c, u, v) => (c[0] * (1 - u) + c[1] * u) * (1 - v) + (c[2] * (1 - u) + c[3] * u) * v;
  for (let m = 0; m < 16; m++) {
    const c = [m & 1, (m >> 1) & 1, (m >> 2) & 1, (m >> 3) & 1];
    const on = (i, j) => f(c, (i + .5) / 16, (j + .5) / 16) >= .5;
    TB.land[m] = [0, 1].map(frame => dT.map(tex => {
      const cv = mkc(16, 16), g = cv.getContext('2d'), d = g.createImageData(16, 16), a = d.data;
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
        const k = (j * 16 + i) * 4, s = (((j + 8) & 15) * 16 + ((i + 8) & 15)) * 4; let col = null, al = 255;
        if (on(i, j)) { col = [tex[s], tex[s + 1], tex[s + 2]]; if (!on(i, j + 1)) col = [col[0] * .82, col[1] * .8, col[2] * .78] }
        else if (on(i, j - 1)) col = [139, 92, 62];
        else if (on(i, j - 2)) col = [112, 70, 48];
        else if (on(i, j - 3)) col = [86, 54, 40];
        else {
          let near = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (on(i + dx, j + dy)) near = 1; if (!near) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, 4], [0, 5]]) if (on(i + dx, j + dy)) near = 2;
          if (near === 1 && frame === 0 || near === 2 && frame === 1) { col = [235, 248, 255]; al = 200 }
        }
        if (col) { a[k] = col[0]; a[k + 1] = col[1]; a[k + 2] = col[2]; a[k + 3] = al }
      }
      g.putImageData(d, 0, 0); return cv;
    }));
    TB.grass[m] = gT.map(tex => {
      const cv = mkc(16, 16), g = cv.getContext('2d'), d = g.createImageData(16, 16), a = d.data;
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
        const k = (j * 16 + i) * 4, s = (((j + 8) & 15) * 16 + ((i + 8) & 15)) * 4;
        if (on(i, j)) {
          const rim = !on(i + 1, j) || !on(i - 1, j) || !on(i, j - 1), bot = !on(i, j + 1);
          a[k] = tex[s]; a[k + 1] = tex[s + 1]; a[k + 2] = tex[s + 2]; a[k + 3] = 255;
          if (bot) { a[k] = 66; a[k + 1] = 122; a[k + 2] = 56 } else if (rim) { a[k] = 104; a[k + 1] = 172; a[k + 2] = 76 }
        } else if (on(i, j - 1)) { a[k] = 0; a[k + 1] = 0; a[k + 2] = 0; a[k + 3] = 46 }
      }
      g.putImageData(d, 0, 0); return cv;
    });
  }
}
function objHp(o) { if (o.t === 'rock') return o.v ? 2 : 3; return (OBJ[o.t] && OBJ[o.t].hp) || 1 }
function groundAt(x, y) { x = clamp(x, 0, W - 1); y = clamp(y, 0, H - 1); return World.ground[idx(x, y)] }
function drawTerrain(g, x0, y0, x1, y1, t) {
  const wf = Math.floor(t * 1.2) % 2;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    g.drawImage(AT.water[(Math.floor(hash(x, y) * 4) + wf) % AT.water.length], x * 16, y * 16);
    if (hash(x + 3, y + 7) < .1) { g.fillStyle = `rgba(255,255,255,${.25 + .25 * Math.sin(t * 1.6 + x)})`; g.fillRect(x * 16 + 4 + Math.round(Math.sin(t + y) * 2), y * 16 + 9, 5, 1) }
  }
  const foam = Math.floor(t * 1.5) % 2;
  for (let y = y0 - 1; y <= y1; y++) for (let x = x0 - 1; x <= x1; x++) {
    const L = (a, b) => { const gg = groundAt(a, b); return gg !== WATER && gg < 3 ? 1 : 0 }, Gr = (a, b) => groundAt(a, b) === GRASS ? 1 : 0;
    const ml = L(x, y) | (L(x + 1, y) << 1) | (L(x, y + 1) << 2) | (L(x + 1, y + 1) << 3);
    const v = Math.floor(hash(x * 3, y * 5) * 4);
    const LT = World.sandy ? TB.sand : TB.land;
    if (ml) g.drawImage(LT[ml][foam][v % TB.land[ml][foam].length], x * 16 + 8, y * 16 + 8);
    const mg = Gr(x, y) | (Gr(x + 1, y) << 1) | (Gr(x, y + 1) << 2) | (Gr(x + 1, y + 1) << 3);
    if (mg) g.drawImage(TB.grass[mg][hash(x * 7, y * 3) < .7 ? v % 2 : 2 + v % 2], x * 16 + 8, y * 16 + 8);
  }
  // little flowers out in the wild (never inside camp or on tilled ground)
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
    if (World.ground[idx(x, y)] !== GRASS || World.objs[idx(x, y)] || World.soil[idx(x, y)] || World.inCamp(x, y)) continue; const h = hash(x * 11 + 5, y * 17 + 3);
    if (h < .04) { const s = AT.flower[Math.floor(h * 60) % AT.flower.length]; g.drawImage(s, x * 16 + 4 + Math.floor(h * 100) % 6, y * 16 + 4) }
    else if (h < .08) { const s = AT.tuft[Math.floor(h * 99) % AT.tuft.length]; g.drawImage(s, x * 16 + 8 - s.width / 2, y * 16 + 8 - s.height / 2) }
  }
}

// ---------- tilled soil ----------
function drawSoil(g, x0, y0, x1, y1) {
  const has = (x, y) => inb(x, y) && !!World.soil[idx(x, y)];
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
    const s = World.soil[idx(x, y)]; if (!s) continue;
    const L = has(x - 1, y), R = has(x + 1, y), U = has(x, y - 1), D = has(x, y + 1), px = x * 16, py = y * 16;
    const l = L ? 0 : 1, r = R ? 16 : 15, t = U ? 0 : 1, b = D ? 16 : 15, wet = s.c && s.c.w;
    const base = wet ? '#5c3b26' : '#8c5c38', dark = wet ? '#432918' : '#6e4428', lite = wet ? '#6e4a30' : '#a8744a';
    g.fillStyle = 'rgba(40,24,12,.35)'; g.fillRect(px + l, py + t + 1, r - l, b - t);
    g.fillStyle = base; g.fillRect(px + l, py + t, r - l, b - t);
    for (const fy of [3, 8, 13]) { g.fillStyle = dark; g.fillRect(px + l + (L ? 0 : 1), py + fy, r - l - (L ? 0 : 1) - (R ? 0 : 1), 1); g.fillStyle = lite; g.fillRect(px + l + (L ? 0 : 1), py + fy + 1, r - l - (L ? 0 : 1) - (R ? 0 : 1), 1) }
    g.fillStyle = dark; if (!U) g.fillRect(px + l, py + t, r - l, 1); if (!L) g.fillRect(px + l, py + t, 1, b - t); if (!R) g.fillRect(px + r - 1, py + t, 1, b - t);
    if (!D) { g.fillStyle = 'rgba(30,16,8,.45)'; g.fillRect(px + l, py + b - 1, r - l, 1) }
  }
}

// ---------- object sprites ----------
const INK = '#2a1e18', WD = ['#733e39', '#b86f50', '#e4a672', '#ead4aa'], ST = ['#6e6a66', '#8e867c', '#b4ac9f', '#d4ccbe'];
function treeSprite(o, t, x, y) {
  const set = o.t === 'olive' ? AT.olive : (o.k === 'tree2' || o.k === 'pine' ? AT.tree2 : AT.oak);
  return set.length === 1 ? set[0] : set[Math.floor(t * 1.4 + hash(x, y) * 4) % set.length];
}
let LOOTC = null;
function drawObject(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16;
  const sh = o.shake ? Math.round(Math.sin(t * 60) * o.shake * 6) : 0;
  const spr = (s, dy = 0, dx = 0) => g.drawImage(s, Math.round(cx - s.width / 2 + sh + dx), Math.round(by - s.height + dy));
  const shadow = (w, dy = -2) => { g.fillStyle = 'rgba(30,20,10,.22)'; g.beginPath(); g.ellipse(cx, by + dy, w, Math.max(2, w * .38), 0, 0, 7); g.fill() };
  if (GM === 'rounds' && R && MAPS[R.map] && MAPS[R.map].drawObj && MAPS[R.map].drawObj(g, o, x, y, t)) { if (o.shake) o.shake = Math.max(0, o.shake - 1 / 60); return }
  switch (o.t) {
    case 'oak': case 'olive': shadow(10, -1); spr(treeSprite(o, t, x, y), 3); break;
    case 'wild': { const s = treeSprite(o, t, x, y); shadow(10, -1); g.drawImage(s, Math.round(cx - s.width / 2 + (hash(x, y) - .5) * 6), Math.round(by - s.height + 3 + (hash(y, x) - .5) * 4)); break }
    case 'stump': shadow(7); spr(AT.stump[0], 1); break;
    case 'twig': spr(AT.ic_wood[0], -2); break;
    case 'rock': shadow(6); spr(o.v ? AT.rock_m[0] : AT.stone[0], -1); break;
    case 'boulder': shadow(9); spr(AT.boulder[0], 0); break;
    case 'weed': spr([AT.weed, AT.weed2, AT.weed3, AT.weed4][o.v || 0][0], -1); break;
    case 'grass': case 'deco': spr(AT.leafy[(o.v || 0) % AT.leafy.length], -2); break;
    case 'bush': shadow(10); spr(AT.bush[0], 3); break;
    case 'tent': g.fillStyle = 'rgba(30,20,10,.25)'; g.beginPath(); g.ellipse(cx, by - 2, 26, 6, 0, 0, 7); g.fill(); spr(TENT_OLD, 2); break;
    case 'campfire': shadow(7); spr(AT.campfire[0], 0); if (AT.fire) { const f = AT.fire[Math.floor(t * 9) % AT.fire.length]; g.drawImage(f, Math.round(cx - f.width / 2), Math.round(by - f.height - 5)) } break;
    case 'crate': shadow(7); spr(AT.chest[0], 0); break;
    case 'loot': shadow(7); spr(LOOTC || (LOOTC = tintCanvas(AT.crate[0], [.78, .74, .72], [6, 6, 8])), 0); break;
    case 'barrel': shadow(6); spr(AT.barrel[0], 0); if (barrelWater(o) >= 1) drawBubble(g, cx, by - 22, 'water', t); break;
    case 'torch': spr(AT.torch[0], 0); if (AT.fire) { const f = AT.fire[Math.floor(t * 9 + x) % AT.fire.length]; g.drawImage(f, Math.round(cx - f.width / 2), Math.round(by - 22 - f.height + 6)) } break;
    case 'fence': case 'gate': case 'sfence': drawFence(g, o, x, y, t); break;
    // Town Rounds
    case 'rwall': case 'win': case 'door': case 'power': drawTownWall(g, o, x, y, t); break;
    case 'bld': { const s = AT[o.k][0]; g.fillStyle = 'rgba(30,20,10,.25)'; g.fillRect(x * 16 + 2, by - 3, o.w * 16 - 4, 4); g.drawImage(s, Math.round(x * 16 + o.w * 8 - s.width / 2), by - s.height + 2); break }
    case 'well': shadow(9); spr(AT.well[0], 1); break;
    case 'junk': { const s = AT[o.k][0]; shadow(Math.min(9, s.width / 2)); spr(s, o.k === 'bush' ? 3 : 0); break }
    case 'perk': drawPerkMachine(g, o, x, y, t); break;
    case 'box': drawBox(g, x, y, t); break;
    case 'lhouse': case 'wreck': case 'bell': case 'lever': case 'rope': case 'trap': case 'fuel': case 'boat': case 'bpart': case 'shed': bayDrawObj(g, o, x, y, t); break;
    case 'pap': drawPap(g, x, y, t); break;
    case 'wave': drawWaveButton(g, x, y, t); break;
    case 'slamp': drawStreetLamp(g, x, y, t); break;
  }
  if (o.shake) o.shake = Math.max(0, o.shake - 1 / 60);
}
// a little speech bubble with an item in it (something is ready to collect)
function drawBubble(g, cx, y, icon, t) {
  const bob = Math.round(Math.sin(t * 3) * 1.5), s = AT[ITEMS[icon].icon][0], x = Math.round(cx - 7), yy = Math.round(y + bob - 14);
  g.fillStyle = INK; g.fillRect(x, yy, 14, 13); g.fillRect(x + 1, yy - 1, 12, 15); g.fillStyle = '#fbf3dc'; g.fillRect(x + 1, yy + 1, 12, 11); g.fillRect(x + 2, yy, 10, 13);
  g.fillStyle = INK; g.fillRect(x + 6, yy + 13, 3, 2); g.fillStyle = '#fbf3dc'; g.fillRect(x + 7, yy + 13, 1, 1);
  g.drawImage(s, 0, 0, s.width, s.height, x + 2, yy + 1, 10, 10 * s.height / s.width);
}
// the tent has seen better days: patched and a bit faded
let TENT_OLD = null;
function makeTent() {
  const s = AT.tent[0], c = mkc(s.width, s.height), g = c.getContext('2d'); g.drawImage(tintCanvas(s, [.82, .86, .8], [4, 6, 2]), 0, 0);
  const R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h) };
  R(INK, 10, 22, 8, 7); R('#a8865a', 11, 23, 6, 5); R('#8a6a44', 11, 25, 6, 1); R('#d8c8a0', 12, 23, 1, 1); R('#d8c8a0', 15, 26, 1, 1);   // a patch
  R(INK, 34, 14, 6, 6); R('#7a8a9a', 35, 15, 4, 4); R('#5a6a7a', 35, 17, 4, 1);                                                   // another patch
  TENT_OLD = c;
}
// fences link up with fences and gates beside them; cracked ones show it
const fenceAt = (x, y, ...ts) => { const o = World.get(x, y); return !!(o && ts.includes(o.t)) };
function drawFence(g, o, x, y, t) {
  const cx = x * 16 + 8, by = y * 16 + 16, sh = o.shake ? Math.round(Math.sin(t * 60) * o.shake * 5) : 0;
  const P = (c, a, b, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(cx + a + sh), Math.round(by + b), w, h) };
  if (typeof player !== 'undefined' && player && Math.abs(player.x - x - .5) < 1.2 && player.y > y - .95 && player.y < y + .35) g.globalAlpha = .45;
  const max = OBJ[o.t].wall, hp = o.hp === undefined ? max : o.hp, hurt = hp < max * .5;
  if (o.t === 'sfence') {
    const Rt = fenceAt(x + 1, y, 'sfence'), Lf = fenceAt(x - 1, y, 'sfence'), D = fenceAt(x, y + 1, 'sfence');
    const a = Lf ? -8 : -5, b = Rt ? 8 : 5;
    P('rgba(30,20,10,.25)', a, -1, b - a, 2); P(INK, a, -7, b - a, 7); P(ST[1], a + (Lf ? 0 : 1), -6, b - a - (Lf ? 0 : 1) - (Rt ? 0 : 1), 5);
    for (const [yy, off] of [[-6, 0], [-3, 3]]) { P(ST[3], a + 1, yy, b - a - 2, 1); for (let xx = a + 2 + off; xx < b - 1; xx += 6) P(ST[0], xx, yy + 1, 1, 2) }
    P(ST[0], a + 1, -2, b - a - 2, 1); P(INK, a, -9, b - a, 3); P(ST[2], a + 1, -8, b - a - 2, 1);
    if (D) { P(INK, -4, -2, 8, 13); P(ST[1], -3, -2, 6, 12); P(ST[3], -3, -2, 6, 1) }
    if (hurt) { P(INK, -2, -8, 1, 3); P(INK, -1, -6, 1, 2); P(INK, 2, -5, 1, 3) }
  } else if (o.t === 'fence') {
    const Rt = fenceAt(x + 1, y, 'fence', 'gate'), D = fenceAt(x, y + 1, 'fence', 'gate');
    if (Rt) for (const yy of [-9, -5]) { if (hurt && yy === -5) { P(INK, 1, yy - 1, 7, 3); P(WD[2], 1, yy, 6, 1); P(INK, 9, yy, 7, 3); P(WD[2], 10, yy + 1, 6, 1) } else { P(INK, 1, yy - 1, 15, 3); P(WD[2], 1, yy, 15, 1) } }
    if (D) { P(INK, -1, -2, 3, 15); P(WD[1], 0, -2, 1, 14) }
    const lean = hurt ? 1 : 0;
    P('rgba(30,20,10,.22)', -2, -1, 5, 2); P(INK, -2 + lean, -12, 5, 12); P(WD[1], -1 + lean, -11, 3, 11); P(WD[2], -1 + lean, -11, 1, 11); P(WD[3], -1 + lean, -12, 3, 1);
    if (hurt) { P(INK, lean, -8, 1, 2); P(INK, 1 + lean, -5, 1, 2) }
  } else {
    const Rt = fenceAt(x + 1, y, 'fence', 'gate'), D = fenceAt(x, y + 1, 'fence', 'gate'), L = fenceAt(x - 1, y, 'fence', 'gate'), U = fenceAt(x, y - 1, 'fence', 'gate');
    drawGate(P, o.open, !(L || Rt) && (U || D), Rt, D);
  }
  g.globalAlpha = 1;
}
function drawGate(P, open, vertical, Rt, D) {
  const post = (x, y = 0) => { P(INK, x - 2, y - 12, 5, 12); P(WD[1], x - 1, y - 11, 3, 11); P(WD[2], x - 1, y - 11, 1, 11); P(WD[3], x - 1, y - 12, 3, 1) };
  if (vertical) {
    if (D) { P(INK, -1, -2, 3, 15); P(WD[1], 0, -2, 1, 14) }
    if (open) { post(0, -8); for (const yy of [-17, -13]) { P(INK, 1, yy - 1, 12, 3); P(WD[2], 1, yy, 12, 1) } for (const xx of [4, 8]) { P(INK, xx - 1, -19, 3, 9); P(WD[3], xx, -18, 1, 7) } return }
    post(0, -8); P(INK, -3, -11, 7, 15); P(WD[3], -2, -10, 5, 13); P(WD[2], 1, -10, 2, 13); for (const yy of [-8, -3, 1]) P(WD[0], -2, yy, 5, 1); P('#f2c94c', 2, -6, 1, 2);
    return;
  }
  post(-6); post(6);
  if (Rt) for (const yy of [-9, -5]) { P(INK, 8, yy - 1, 8, 3); P(WD[2], 8, yy, 8, 1) }
  if (open) { P(INK, -5, -11, 4, 15); P(WD[2], -4, -10, 2, 13); P(WD[3], -4, -10, 1, 13); for (const yy of [-7, -1]) P(WD[0], -4, yy, 2, 1); return }
  P(INK, -4, -11, 9, 10); for (const xx of [-3, 0, 3]) { P(WD[3], xx, -10, 2, 8); P(WD[2], xx + 1, -10, 1, 8) } P(WD[1], -3, -8, 8, 1); P(WD[1], -3, -4, 8, 1);
  for (let k = 0; k < 6; k++) P(WD[0], -3 + k, -4 - Math.round(k * .7), 1, 1); P('#f2c94c', 4, -7, 1, 2);
}
