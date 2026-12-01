// De kaart: Wyler (zuidoost), Duivelsberg, Wylermeer, Ooijpolder, de Waal en Nijmegen (noordwest).
import { TILE, MAPN, h2, vn, hex, canvas, idx, inMap, css } from './util.js';
import { GATHER } from './config.js';

export const T = { GRASS: 0, DIRT: 1, WATER: 2, SAND: 3, COBBLE: 4, WALL: 5, BRIDGE: 6, FIELD: 7 };

export const CITY = { x0: 4, y0: 12, x1: 38, y1: 42 };
const GATES = [
  (x, y) => y === CITY.y0 && x >= 20 && x <= 22,
  (x, y) => x === CITY.x1 && y >= 26 && y <= 28,
  (x, y) => y === CITY.y1 && x >= 20 && x <= 22,
];
const ROADS = [
  [[21.5, 12], [21.5, 0]],
  [[39, 27.5], [44, 40], [56, 56], [70, 66], [77, 72]],
  [[21.5, 43], [22, 58], [36, 72], [56, 80], [74, 78]],
];
const FORESTS = [
  { cx: 58, cy: 36, rx: 19, ry: 12 },   // Duivelsberg
  { cx: 16, cy: 78, rx: 12, ry: 11 },
  { cx: 6, cy: 52, rx: 5, ry: 6 },
  { cx: 46, cy: 90, rx: 10, ry: 5 },
  { cx: 94, cy: 80, rx: 4, ry: 15 },    // bosrand bij Wyler (oost)
  { cx: 82, cy: 95, rx: 12, ry: 3 },    // bosrand bij Wyler (zuid)
  { cx: 92, cy: 44, rx: 4, ry: 7 },
];
const CLEAR = [{ x: 78, y: 76, r: 8 }, { x: 87.5, y: 67.5, r: 4.5 }, { x: 53, y: 32, r: 3 }];

export const riverY = x => 6 + 1.6 * Math.sin(x / 9) + 1.0 * Math.sin(x / 3.7 + 1);
const lakeE = (x, y) => ((x - 76) / 11) ** 2 + ((y - 34) / 6.5) ** 2 + (vn(x * 4, y * 4, 7) - 0.5) * 0.35;

function segD(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  let t = ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy);
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(a[0] + t * dx - px, a[1] + t * dy - py);
}
function roadD(x, y) {
  let m = 1e9;
  for (const p of ROADS) for (let i = 0; i < p.length - 1; i++) m = Math.min(m, segD(x, y, p[i], p[i + 1]));
  return m;
}

// terrein op een (fractionele) tile-coördinaat, zonder muren/bruggen
function natural(x, y) {
  const ry = riverY(x);
  if (y < ry) return T.WATER;
  if (y < ry + 0.7) return T.SAND;
  const le = lakeE(x, y);
  if (le < 1) return T.WATER;
  if (le < 1.25) return T.SAND;
  if (roadD(x, y) < 1.0 + vn(x * 8, y * 8, 4) * 0.5) return T.DIRT;
  if (x > 56 && x < 94 && y > 11 && y < 24 && vn(x, y, 4) > 0.58) return T.FIELD;
  return T.GRASS;
}

export class GameMap {
  constructor() {
    const N = MAPN * MAPN;
    this.terrain = new Uint8Array(N);
    this.wood = new Int16Array(N);
    this.treeVar = new Uint8Array(N);
    this.stump = new Uint8Array(N);
    this.occ = new Int32Array(N).fill(-1);
    this.generate();
    this.renderTerrain();
    this.renderMinimap();
  }

  generate() {
    for (let y = 0; y < MAPN; y++) for (let x = 0; x < MAPN; x++) {
      let t = natural(x + 0.5, y + 0.5);
      const inCity = x >= CITY.x0 && x <= CITY.x1 && y >= CITY.y0 && y <= CITY.y1;
      if (inCity) {
        const edge = x === CITY.x0 || x === CITY.x1 || y === CITY.y0 || y === CITY.y1;
        t = edge ? (GATES.some(g => g(x, y)) ? T.DIRT : T.WALL) : T.COBBLE;
      }
      if (x >= 20 && x <= 22 && y < CITY.y0 && (t === T.WATER || t === T.SAND)) t = T.BRIDGE;
      this.terrain[idx(x, y)] = t;
    }
    // bossen
    for (let y = 0; y < MAPN; y++) for (let x = 0; x < MAPN; x++) {
      const i = idx(x, y);
      if (this.terrain[i] !== T.GRASS) continue;
      const cx = x + 0.5, cy = y + 0.5;
      if (CLEAR.some(c => Math.hypot(cx - c.x, cy - c.y) < c.r)) continue;
      if (roadD(cx, cy) < 1.8) continue;
      let tree = false;
      for (const f of FORESTS) {
        const d = Math.hypot((cx - f.cx) / f.rx, (cy - f.cy) / f.ry);
        if (1 - d + (vn(cx * 3 + 300, cy * 3, 16) - 0.5) * 0.7 > 0) tree = true;
      }
      if (!tree && h2(x * 7, y * 13) > 0.982 && !(x > 60 && y > 56)) tree = true;
      if (tree) { this.wood[i] = GATHER.treeWood; this.treeVar[i] = Math.floor(h2(x, y * 3) * 4); }
    }
  }

  type(x, y) { return inMap(x, y) ? this.terrain[idx(x, y)] : T.WATER; }

  passable(x, y) {
    if (!inMap(x, y)) return false;
    const i = idx(x, y), t = this.terrain[i];
    return t !== T.WATER && t !== T.WALL && this.wood[i] <= 0 && this.occ[i] < 0;
  }

  canBuild(x, y, size) {
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const tx = x + i, ty = y + j;
      if (!inMap(tx, ty)) return false;
      const k = idx(tx, ty), t = this.terrain[k];
      if (t === T.WATER || t === T.WALL || t === T.BRIDGE || this.wood[k] > 0 || this.occ[k] >= 0) return false;
    }
    return true;
  }

  clearTrees(x, y, size) {
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (inMap(x + i, y + j)) this.wood[idx(x + i, y + j)] = 0;
  }

  setOcc(b, val) {
    for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) this.occ[idx(b.tx + i, b.ty + j)] = val;
  }

  chop(x, y, amount) {
    const i = idx(x, y);
    const got = Math.min(amount, this.wood[i]);
    this.wood[i] -= got;
    if (this.wood[i] <= 0) { this.wood[i] = 0; this.stump[i] = 1; this.minimapPixel(x, y); }
    return got;
  }

  // ---------- Tekenen ----------
  pixelColor(px, py) {
    const x = px / TILE, y = py / TILE, tx = Math.floor(x), ty = Math.floor(y);
    const tt = this.type(tx, ty);
    const n = vn(px, py, 5) * 0.7 + h2(px, py) * 0.3;
    let t = tt;
    if (tt !== T.WALL && tt !== T.COBBLE && tt !== T.BRIDGE) t = natural(x, y);
    if (tt === T.DIRT && t !== T.DIRT) t = T.DIRT;
    if (t === T.GRASS) {
      const hh = h2(px * 3, py * 7);
      if (hh > 0.997) return PAL.fl1; if (hh > 0.994) return PAL.fl2;
      // Duivelsberg iets lichter (heuvelrug)
      const hill = Math.max(0, 1 - Math.hypot((x - 58) / 24, (y - 36) / 16));
      return PAL.g[Math.min(3, Math.floor(n * 4.2 + hill * 0.9))];
    }
    if (t === T.WATER) {
      if (py % 4 === 0 && (px + Math.floor(py * 2.7)) % 11 < 3 && h2(px >> 2, py) > 0.4) return PAL.wh;
      return PAL.w[Math.min(2, Math.floor(vn(px, py, 9) * 3.2))];
    }
    if (t === T.SAND) return PAL.s[Math.min(2, Math.floor(n * 3))];
    if (t === T.DIRT) { if (h2(px, py) > 0.93) return PAL.r[0]; return PAL.r[Math.min(2, Math.floor(n * 3))]; }
    if (t === T.FIELD) {
      const row = py % 4;
      return row < 2 ? (h2(px, py) > 0.85 ? PAL.fg : PAL.f1) : PAL.f2;
    }
    if (t === T.COBBLE) {
      const row = Math.floor(py / 3), off = (row % 2) * 3;
      if (py % 3 === 0 || (px + off) % 6 === 0) return PAL.c[0];
      return PAL.c[1 + Math.floor(h2(Math.floor((px + off) / 6), row) * 3)];
    }
    if (t === T.BRIDGE) {
      const lx = px % TILE;
      if (tx === 20 && lx < 2) return PAL.b[3];
      if (tx === 22 && lx > 13) return PAL.b[3];
      if (py % 3 === 0) return PAL.b[0];
      return h2(px, py) > 0.5 ? PAL.b[1] : PAL.b[2];
    }
    if (t === T.WALL) return this.wallPixel(px, py, tx, ty);
    return PAL.g[1];
  }

  wallPixel(px, py, tx, ty) {
    const lx = px % TILE, ly = py % TILE;
    const ST = PAL.st;
    const horiz = ty === CITY.y0 || ty === CITY.y1;
    const a = horiz ? lx : ly, b = horiz ? ly : lx; // a = langs de muur, b = dwars
    if (b < 2) return (a % 4 < 2) ? (b === 0 ? ST[0] : ST[4]) : ST[0];
    if (b < 4) return ST[4];
    if (b < 6) return ST[3];
    if (b >= 15) return ST[0];
    const br = ((b % 2 === 0 ? a : a + 2) % 4) === 0 || b % 3 === 0;
    return br ? ST[1] : (h2((a + tx * 16) >> 2, b + ty) > 0.5 ? ST[2] : ST[3]);
  }

  renderTerrain() {
    const S = MAPN * TILE;
    this.canvas = canvas(S, S);
    const x = this.canvas.getContext('2d');
    const img = x.createImageData(S, S), D = img.data;
    for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
      const c = this.pixelColor(px, py), i = (py * S + px) * 4;
      D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255;
    }
    // schuimrand langs oevers
    const isW = (px, py) => D[(py * S + px) * 4 + 2] > 100 && D[(py * S + px) * 4] < 60;
    for (let py = 1; py < S - 1; py++) for (let px = 1; px < S - 1; px++) {
      const i = (py * S + px) * 4;
      if (!isW(px, py)) continue;
      if (!isW(px - 1, py) || !isW(px + 1, py) || !isW(px, py - 1) || !isW(px, py + 1)) {
        const f = PAL.foam; D[i] = f[0]; D[i + 1] = f[1]; D[i + 2] = f[2];
      }
    }
    x.putImageData(img, 0, 0);
    // torens op de stadsmuur
    const towers = [[CITY.x0, CITY.y0], [CITY.x1, CITY.y0], [CITY.x0, CITY.y1], [CITY.x1, CITY.y1],
      [19, CITY.y0], [23, CITY.y0], [CITY.x1, 25], [CITY.x1, 29], [19, CITY.y1], [23, CITY.y1], [CITY.x0, 27], [12, CITY.y0], [30, CITY.y1]];
    for (const [tx, ty] of towers) this.drawTower(x, tx * TILE + 8, ty * TILE + 8);
  }

  drawTower(ctx, cx, cy) {
    const r = 9, ST = PAL.st;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) ctx.fillRect(cx + dx + 3, cy + dy + 3, 1, 1);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const d = dx * dx + dy * dy;
      if (d > r * r) continue;
      let c;
      if (d > (r - 1) ** 2) c = ST[0];
      else if (d > (r - 2.5) ** 2) { const l = (-dx - dy) / r; c = ((Math.floor(Math.atan2(dy, dx) * 8 / Math.PI) + 16) % 2 === 0) ? (l > 0 ? ST[4] : ST[3]) : ST[2]; }
      else c = d < (r - 4) ** 2 ? (h2(dx + cx, dy + cy) > 0.5 ? ST[1] : ST[2]) : ST[0];
      ctx.fillStyle = css(c); ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }

  minimapColor(x, y) {
    const i = idx(x, y);
    if (this.wood[i] > 0) return MM.tree;
    return MM[this.terrain[i]];
  }

  renderMinimap() {
    this.mini = canvas(MAPN, MAPN);
    const c = this.mini.getContext('2d');
    for (let y = 0; y < MAPN; y++) for (let x = 0; x < MAPN; x++) { c.fillStyle = this.minimapColor(x, y); c.fillRect(x, y, 1, 1); }
  }

  minimapPixel(x, y) {
    if (!this.mini) return;
    const c = this.mini.getContext('2d');
    c.fillStyle = this.minimapColor(x, y); c.fillRect(x, y, 1, 1);
  }
}

const PAL = {
  g: ['#3e6a20', '#4a7a26', '#568a2c', '#64983a'].map(hex),
  w: ['#173c66', '#1e4a7a', '#285a8c'].map(hex), wh: hex('#6e9ccc'), foam: hex('#a4c6e0'),
  s: ['#b49858', '#c8b070', '#d6c084'].map(hex),
  r: ['#6e5030', '#806040', '#93724a'].map(hex),
  c: ['#4e473c', '#7a7062', '#8e8474', '#a09686'].map(hex),
  st: ['#2a2620', '#4e483e', '#787060', '#9a9282', '#bab2a2'].map(hex),
  b: ['#4a3018', '#8a6038', '#9a7044', '#2a1a0c'].map(hex),
  f1: hex('#b8a040'), f2: hex('#7a6a2a'), fg: hex('#7a9a30'),
  fl1: hex('#e8e070'), fl2: hex('#d8d8f8'),
};
const MM = { 0: '#4a7a26', 1: '#806040', 2: '#1e4a7a', 3: '#c8b070', 4: '#8a8070', 5: '#5a564e', 6: '#8a6038', 7: '#a89040', tree: '#1e3e14' };
