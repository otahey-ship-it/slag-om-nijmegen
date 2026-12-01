// Alle sprites worden procedureel getekend als pixel-maps (een letter per kleur).
// Wil je een sprite aanpassen? Verander de letters hieronder.
import { hex, h2, vn, canvas } from './util.js';

const OL = hex('#120c06');

export function grid(w, h) { return Array.from({ length: h }, () => Array(w).fill(null)); }

export function toCanvas(g, outline = true) {
  const h = g.length, w = g[0].length;
  const c = canvas(w + 2, h + 2), x = c.getContext('2d');
  const id = x.createImageData(w + 2, h + 2), D = id.data;
  const at = (r, cc) => (r >= 0 && cc >= 0 && r < h && cc < w ? g[r][cc] : null);
  for (let r = -1; r <= h; r++) for (let cc = -1; cc <= w; cc++) {
    let v = at(r, cc);
    if (!v) {
      if (outline && (at(r - 1, cc) || at(r + 1, cc) || at(r, cc - 1) || at(r, cc + 1))) v = OL; else continue;
    }
    const i = ((r + 1) * (w + 2) + (cc + 1)) * 4;
    D[i] = v[0]; D[i + 1] = v[1]; D[i + 2] = v[2]; D[i + 3] = 255;
  }
  x.putImageData(id, 0, 0);
  return c;
}

export function flipC(src) {
  const c = canvas(src.width, src.height), x = c.getContext('2d');
  x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
  return c;
}

export function silhouette(src, color = '#000') {
  const c = canvas(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}

export function tint(src, color, alpha) {
  const c = canvas(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.globalAlpha = alpha; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}

const spr = (rows, p) => rows.map(s => [...s].map(ch => (ch === '.' ? null : p[ch])));
const P = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, hex(v)]));

// ---------- Paletten ----------
const HU = P({ h: '#5e5e68', H: '#c8c8d2', f: '#e8b890', b: '#2c50b0', B: '#f0cc4a', s: '#6a4422', S: '#f0cc4a', w: '#f0f0f8', W: '#9898a8',
  l: '#5a4030', d: '#24180e', g: '#2e6a24', G: '#4e8e34', t: '#2c50b0', T: '#f0cc4a', k: '#8a5a24', q: '#d8d0b8', p: '#a88850',
  o: '#f0ece0', O: '#cfc6b4', c: '#2c50b0', Y: '#e8c040', L: '#8a5a2a' });
const HERO = { ...HU, ...P({ b: '#f0cc4a', B: '#b02020', c: '#8a1a1a', S: '#b02020', s: '#f0cc4a', o: '#3a2a20', O: '#5a4434', h: '#d8b050', H: '#fff0a0' }) };
const OR = P({ g: '#4e8228', G: '#78ac3c', r: '#9a2a1a', m: '#707078', k: '#3a2614', a: '#6a4a2a', A: '#c0c0c8', d: '#24180e',
  f: '#7a5634', e: '#d0d0d8', s: '#7a5a34', L: '#8a5a2a', b: '#6a4a2a', w: '#6a6460', W: '#9a948c', Y: '#e8c040' });
const GOR = { ...OR, ...P({ r: '#2a2a32', m: '#b0b0b8', g: '#3e6e1e', A: '#e0e0e8' }) };

// ---------- Units ----------
const MAPS = {
  peasant: ['...kk...', '..kffk..', '..kffk..', '..pbbp..', '.fpbbpf.', '..pppp..', '..llll..', '..l..l..', '..d..d..'],
  peasant_gold: ['...kk...', '..kffk..', '..kffk.Y', '..pbbpYY', '.fpbbpYY', '..pppp..', '..llll..', '..l..l..', '..d..d..'],
  peasant_wood: ['...kk...', '..kffk..', '..kffk..', 'LLLLLLLL', '.fpbbpf.', '..pppp..', '..llll..', '..l..l..', '..d..d..'],
  footman: ['...hh...', '..hHHh.w', '..hffh.w', 'ssbbbb.w', 'sSbBBbbW', 'ssbbbb..', '..bbbb..', '..l..l..', '..l..l..', '..d..d..'],
  archer: ['...gg..k', '..gGGg.q', '..gffg.q', '..tttt.q', '.ftTTtfq', '..tttt.q', '..tttt.k', '..l..l..', '..l..l..', '..d..d..'],
  knight: ['....hh...w..', '...hHHh..p..', '...hffh..p..', '..SbBBbb.p..', '..sbbbbb.pOO', '..oobbbooOOO', '.occccooooO.', '.ooccccooo..', '.oo....oo...', '.o.o...o.o..', '.d.d...d.d..'],
  peon: ['...gg...', '..gGGg..', '..grgr..', '..bbbb..', '.gbbbbg.', '..bbbb..', '..kkkk..', '..g..g..', '..d..d..'],
  peon_gold: ['...gg...', '..gGGg..', '..grgr.Y', '..bbbbYY', '.gbbbbYY', '..bbbb..', '..kkkk..', '..g..g..', '..d..d..'],
  peon_wood: ['...gg...', '..gGGg..', '..grgr..', 'LLLLLLLL', '.gbbbbg.', '..bbbb..', '..kkkk..', '..g..g..', '..d..d..'],
  grunt: ['...gg....', '..gGGg..a', '..grgr..a', '.mmggmm.A', 'mmrrrrmmA', 'g.rrrr.gA', '..rrrr...', '..kkkk...', '..g..g...', '..d..d...'],
  spear: ['...gg...e', '..gGGg..s', '..grgr..s', '..ffff..s', '.gffffg.s', '..ffff..s', '..kkkk..s', '..g..g...', '..g..g...', '..d..d...'],
  wolf: ['...gg.......', '..gGGg...a..', '..grgr...a..', '.mrrrrm..A..', '..rrrr......', '..wwrrwwwW..', '.wwwwwwwwwWW', 'wwwwwwwwwW..', '.ww....ww...', '.w.w...w.w..', '.d.d...d.d..'],
};
const PAL = { peasant: HU, peasant_gold: HU, peasant_wood: HU, footman: HU, archer: HU, knight: HU, hero: HERO,
  peon: OR, peon_gold: OR, peon_wood: OR, grunt: OR, spear: OR, wolf: OR, gorbak: GOR };
const SRC = { hero: 'knight', gorbak: 'grunt' };

function walkRows(rows) {
  const n = rows.length, w = rows[0].length, mid = Math.floor(w / 2);
  return rows.map((row, i) => {
    if (i < n - 3) return row;
    const a = [...row], out = Array(w).fill('.');
    for (let c = 0; c < w; c++) {
      if (a[c] === '.') continue;
      const nc = c < mid ? c - 1 : c + 1;
      if (nc >= 0 && nc < w) out[nc] = a[c];
    }
    return out.join('');
  });
}

function attackRows(rows) { // wapen/arm iets naar voren
  return rows.map((row, i) => (i >= 1 && i <= 5 ? '.' + row.slice(0, -1) : row)).map(r => r);
}

export const UNIT_SPRITES = {};
function buildUnit(key) {
  const rows = MAPS[SRC[key] || key], pal = PAL[key];
  const frames = [rows, walkRows(rows), attackRows(rows)].map(r => toCanvas(spr(r, pal)));
  UNIT_SPRITES[key] = {
    right: frames, left: frames.map(flipC),
    shadow: silhouette(frames[0]),
    w: frames[0].width, h: frames[0].height,
  };
}

// ---------- Gebouwen ----------
const S = o => P(o);
const HS = { ...S({ rl: '#4a74c4', rd: '#30539a', rs: '#1c3266', wl: '#e0d0a8', wd: '#8a7a5a', beam: '#5a3a1e' }), win: 1 };
const HST = { ...S({ rl: '#4a74c4', rd: '#30539a', rs: '#1c3266', wl: '#b8b0a0', wd: '#7a7262' }), brick: 1, win: 1 };
const OS = { ...S({ rl: '#8e3c22', rd: '#6a2a18', rs: '#3a160c', wl: '#6e4e30', wd: '#3e2a18' }), plank: 1 };
const SS = { ...S({ rl: '#8e3c22', rd: '#6a2a18', rs: '#3a160c', wl: '#8a8274', wd: '#5a5448' }), brick: 1 };
const DOOR = hex('#1e140a'), WIN = hex('#24324a'), BONE = hex('#e8dcb8');
const RED = hex('#b02a1e'), BLK = hex('#1a1010'), BLU = hex('#2c50b0'), YEL = hex('#f0cc4a'), POLE = hex('#3a2a1a');

function put(g, x, y, c) { if (y >= 0 && x >= 0 && y < g.length && x < g[0].length) g[y][x] = c; }

function house(g, ox, oy, w, h, s) {
  const rh = Math.round(h * 0.55);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    let v = null;
    if (r < rh) {
      const ins = Math.round((rh - 1 - r) * 0.45);
      if (c >= ins && c < w - ins) {
        if (r === rh - 1 || r % 3 === 2) v = s.rs; else v = c < w / 2 ? s.rl : s.rd;
        if (r % 3 !== 2 && h2(c + ox, r * 5 + w) > 0.86) v = s.rs;
      }
    } else {
      const rr = r - rh, hh = h - rh;
      v = s.wl;
      if (s.beam && (c === 1 || c === w - 2 || c % 7 === 3 || rr === 0)) v = s.beam;
      if (s.plank && c % 3 === 0) v = s.wd;
      if (s.brick && (rr % 3 === 0 || (c + (Math.floor(rr / 3) % 2) * 2) % 5 === 0)) v = s.wd;
      const dc = Math.floor(w / 2), dh = Math.min(8, hh - 2);
      if (c >= dc - 2 && c <= dc + 1 && rr >= hh - dh) v = (c === dc - 2 || c === dc + 1 || rr === hh - dh) ? (s.beam || s.wd) : DOOR;
      else if (s.win && rr >= 2 && rr <= 3 && c % 7 >= 5 && c > 1 && c < w - 2) v = WIN;
      if (r === h - 1) v = s.wd;
    }
    if (v) put(g, ox + c, oy + r, v);
  }
}

function spikes(g, ox, oy, w, h) {
  const rh = Math.round(h * 0.55), i0 = Math.round((rh - 1) * 0.45);
  for (let c = i0 + 1; c < w - i0 - 1; c += 3) { put(g, ox + c, oy - 1, BONE); put(g, ox + c, oy - 2, BONE); }
}

function banner(g, x, y, col, col2) {
  for (let k = 0; k < 9; k++) put(g, x, y - k, POLE);
  for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) put(g, x + 1 + a, y - 8 + b, (a === 2 && b > 0 && b < 3) ? col2 : col);
}

function field(g, ox, oy, w, h) {
  const a = hex('#d0b048'), b = hex('#9a8030'), gr = hex('#7a9a30'), f = hex('#5a3a1a');
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    let v = r % 2 ? b : (h2(c + ox, r) > 0.8 ? gr : a);
    if (r === 0 || r === h - 1 || c === 0 || c === w - 1) v = f;
    put(g, ox + c, oy + r, v);
  }
}

function emblem(g, cx, cy, fg, bg) { // klein schildje
  for (let r = 0; r < 7; r++) for (let c = -3; c <= 3; c++) {
    if (r > 4 && Math.abs(c) > 6 - r) continue;
    put(g, cx + c, cy + r, Math.abs(c) === 3 || r === 0 || (r > 4 && Math.abs(c) === 6 - r) ? hex('#2a2016') : (c === 0 || r === 2 ? fg : bg));
  }
}

const BPAINT = {
  townhall: g => { house(g, 46, 4, 16, 58, HST); banner(g, 54, 6, BLU, YEL); house(g, 0, 20, 50, 42, HS); emblem(g, 12, 44, YEL, BLU); emblem(g, 37, 44, YEL, BLU); },
  farm: g => { house(g, 1, 2, 22, 18, HS); field(g, 2, 20, 28, 10); },
  barracks: g => { house(g, 0, 8, 48, 38, HST); banner(g, 4, 12, BLU, YEL); banner(g, 40, 12, BLU, YEL); emblem(g, 12, 32, YEL, BLU); emblem(g, 36, 32, YEL, BLU); },
  lumbermill: g => {
    house(g, 0, 6, 34, 30, HS);
    const L1 = hex('#8a5a2a'), L2 = hex('#5a3a1a'), E = hex('#c8a060');
    for (let i = 0; i < 4; i++) for (let c = 0; c < 12; c++) { put(g, 34 + c, 26 + i * 4, c === 0 || c === 11 ? E : L1); put(g, 34 + c, 27 + i * 4, L2); put(g, 34 + c, 28 + i * 4, L1); }
    for (let a = 0; a < 24; a++) { const ang = a / 24 * Math.PI * 2; put(g, Math.round(40 + Math.cos(ang) * 5), Math.round(14 + Math.sin(ang) * 5), hex('#c0c0c8')); }
    put(g, 40, 14, hex('#707078'));
  },
  tower: g => { house(g, 6, 0, 20, 32, HST); banner(g, 16, 4, BLU, YEL); },
  greathall: g => {
    house(g, 0, 18, 50, 44, SS); spikes(g, 0, 18, 50, 44);
    house(g, 46, 0, 18, 62, SS); banner(g, 54, 2, RED, BLK);
    banner(g, 10, 22, RED, BLK); banner(g, 38, 22, RED, BLK);
  },
  pigfarm: g => {
    house(g, 1, 4, 22, 18, OS); spikes(g, 1, 4, 22, 18);
    const F = hex('#5a3a1a'), M = hex('#6a5030'), PK = hex('#e8a0a0'), PD = hex('#b06868');
    for (let c = 2; c < 30; c++) { put(g, c, 22, F); put(g, c, 30, F); }
    for (let r = 22; r <= 30; r++) { put(g, 2, r, F); put(g, 29, r, F); }
    for (let r = 23; r < 30; r++) for (let c = 3; c < 29; c++) put(g, c, r, M);
    [[8, 25], [18, 26]].forEach(([x, y]) => { for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) put(g, x + a, y + b, b === 2 && (a === 0 || a === 4) ? PD : PK); put(g, x + 5, y, PK); });
  },
  orcbarracks: g => { house(g, 0, 8, 48, 38, OS); spikes(g, 0, 8, 48, 38); banner(g, 4, 12, RED, BLK); banner(g, 40, 12, RED, BLK); emblem(g, 24, 32, BONE, hex('#3a160c')); },
  orctower: g => {
    const P1 = hex('#6a4a2a'), P2 = hex('#3e2a18');
    for (let r = 12; r < 32; r++) { put(g, 7, r, P1); put(g, 8, r, P2); put(g, 23, r, P1); put(g, 24, r, P2); if (r % 6 === 0) for (let c = 9; c < 23; c++) put(g, c, r, P2); }
    for (let r = 12; r < 32; r++) for (let c = 9; c < 23; c++) if ((r + c) % 7 === 0) put(g, c, r, P2);
    house(g, 4, 0, 24, 14, OS); spikes(g, 4, 0, 24, 14); banner(g, 16, 2, RED, BLK);
  },
  goldmine: g => {
    const w = 48, h = 42, g1 = hex('#a8a090'), g2 = hex('#807868'), g3 = hex('#5a5448'), au = hex('#f0c840'), au2 = hex('#fff0a0'), wd = hex('#7a5230'), dd = hex('#0e0a06');
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
      const dx = (c - 24) / 24, dy = (r - 25) / 17;
      const e = dx * dx + dy * dy + (h2(c, r) - 0.5) * 0.18 + (r < 25 ? (vn(c, r, 6) - 0.5) * 0.6 : 0);
      if (e >= 1) continue;
      const l = (-dx - dy) + (h2(c * 3, r) - 0.5) * 0.8;
      let v = l > 0.6 ? g1 : l > -0.2 ? g2 : g3;
      const q = h2(c + 7, r * 3);
      if (q > 0.92) v = au; if (q > 0.975) v = au2;
      if (c >= 18 && c <= 30 && r >= 24) v = (c <= 19 || c >= 29 || r <= 25) ? wd : dd;
      put(g, c, r, v);
    }
  },
};

export const BUILDING_SPRITES = {};
function buildBuilding(key, size) {
  const px = size * 16;
  const g = grid(px, px);
  BPAINT[key](g);
  const c = toCanvas(g);
  BUILDING_SPRITES[key] = { img: c, shadow: silhouette(c), white: silhouette(c, '#ffffff') };
}

// ---------- Bomen, stronken, decals ----------
export const TREES = [];
export let STUMP;
function buildTrees() {
  const TC = ['#122a0c', '#1e4214', '#2c5a1c', '#3e7428', '#5a9038'].map(hex), TR = hex('#4a2e14');
  for (let v = 0; v < 4; v++) {
    const size = 22, g = grid(size, size), cx = 11, cy = 9, r = 6 + (v % 2);
    const cs = [[0, -1, r], [-3, 2, r - 1], [3, 2, r - 1]];
    const ins = (dx, dy) => cs.some(([x, y, rr]) => (dx - x) ** 2 + (dy - y) ** 2 <= rr * rr);
    put(g, cx, cy + r + 2, TR); put(g, cx, cy + r + 1, TR); put(g, cx - 1, cy + r + 2, TR);
    for (let dy = -r - 2; dy <= r + 3; dy++) for (let dx = -r - 4; dx <= r + 4; dx++) {
      if (!ins(dx, dy)) continue;
      const l = (-dx - dy * 1.2) / r + (h2(v * 31 + dx, dy * 7) - 0.5) * 0.9;
      put(g, cx + dx, cy + dy, l > 1 ? TC[4] : l > 0.3 ? TC[3] : l > -0.5 ? TC[2] : TC[1]);
    }
    const c = toCanvas(g);
    TREES.push({ img: c, shadow: silhouette(c) });
  }
  const sg = grid(8, 5), b1 = hex('#6a4424'), b2 = hex('#a07848');
  for (let c = 1; c < 7; c++) for (let r = 0; r < 5; r++) put(sg, c, r, r === 0 ? b2 : b1);
  put(sg, 0, 4, b1); put(sg, 7, 4, b1);
  STUMP = toCanvas(sg);
}

export let CORPSE, RUBBLE = [];
function buildDecals() {
  const g = grid(14, 8), B1 = hex('#7a1010'), B2 = hex('#a01818');
  for (let r = 0; r < 8; r++) for (let c = 0; c < 14; c++) { const e = ((c - 7) / 7) ** 2 + ((r - 4) / 4) ** 2; if (e < 1 - h2(c, r) * 0.3) put(g, c, r, h2(c * 3, r) > 0.5 ? B1 : B2); }
  [[4, 3], [5, 3], [6, 3], [4, 4], [6, 4], [9, 4], [10, 5], [11, 4]].forEach(([x, y]) => put(g, x, y, BONE));
  CORPSE = toCanvas(g, false);
  for (const size of [2, 3, 4]) {
    const px = size * 16, rg = grid(px, px), R1 = hex('#3a342c'), R2 = hex('#5a5448'), R3 = hex('#1a1612'), R4 = hex('#7a7062');
    for (let r = 0; r < px; r++) for (let c = 0; c < px; c++) { const q = h2(c + size * 99, r); if (q > 0.45) put(rg, c, r, q > 0.92 ? R4 : q > 0.75 ? R2 : q > 0.6 ? R1 : R3); }
    RUBBLE[size] = toCanvas(rg, false);
  }
}

// ---------- Iconen voor knoppen (9x9) ----------
const IP = P({ g: '#50d040', G: '#2a8a20', y: '#f0cc4a', Y: '#fff0a0', b: '#2c50b0', w: '#f0f0f8', W: '#9898a8', k: '#f0cc4a', h: '#c8a878', r: '#d03020', R: '#801810', m: '#8a8a94', M: '#c8c8d2' });
const ICON_MAPS = {
  move: ['....g....', '...ggg...', '..ggggg..', '.gggGggg.', '...gGg...', '...gGg...', '...gGg...', '...ggg...', '.........'],
  stop: ['.yyyyyyy.', '.ybbYbby.', '.ybbYbby.', '.yYYYYYy.', '.ybbYbby.', '..ybYby..', '...yYy...', '....y....', '.........'],
  attack: ['.......ww', '......wWw', '.....wWw.', '....wWw..', '.k.wWw...', '..kWw....', '..hk.....', '.h..k....', 'h........'],
  build: ['.MMMMM...', '.MmmmmM..', '..MMMMM..', '....h....', '....h....', '....h....', '....h....', '....h....', '.........'],
  cancel: ['r.......r', '.r.....r.', '..r...r..', '...r.r...', '....r....', '...r.r...', '..r...r..', '.r.....r.', 'r.......r'],
  gather: ['....yy...', '...yYYy..', '..yYyyYy.', '..yyyyyy.', '...yyyy..', '....h....', '....h....', '...hhh...', '.........'],
};
export const ICONS = {};

export function buildAll() {
  for (const k of Object.keys(PAL)) buildUnit(k);
  const sizes = { townhall: 4, farm: 2, barracks: 3, lumbermill: 3, tower: 2, greathall: 4, pigfarm: 2, orcbarracks: 3, orctower: 2, goldmine: 3 };
  for (const [k, s] of Object.entries(sizes)) buildBuilding(k, s);
  buildTrees(); buildDecals();
  for (const [k, m] of Object.entries(ICON_MAPS)) ICONS[k] = toCanvas(spr(m, IP));
}
