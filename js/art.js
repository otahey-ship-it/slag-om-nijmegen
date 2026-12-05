// Isometrische tekenstijl (geïnspireerd door RTS-games van eind jaren '90).
// Alles wordt procedureel getekend in losse canvassen, die de renderer per frame neerzet.
import { vn, h2, idx, MAPN } from './util.js';
import { T } from './map.js';

export const TW = 32, TH = 16;                       // halve breedte/hoogte van een tile-ruit
export const iso = (tx, ty) => [(tx - ty) * TW, (tx + ty) * TH];
export const fromIso = (X, Y) => [(X / TW + Y / TH) / 2, (Y / TH - X / TW) / 2];

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const R = (a, b) => h2(a * 7 + 3, b * 13 + 1);
export function shade(hex, l) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, f = 1 + l;
  return `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`;
}
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function path(o, pts) { o.beginPath(); o.moveTo(...pts[0]); for (const q of pts.slice(1)) o.lineTo(...q); o.closePath(); }
export function poly(o, pts, fill, stroke, lw = 1) { path(o, pts); if (fill) { o.fillStyle = fill; o.fill(); } if (stroke) { o.strokeStyle = stroke; o.lineWidth = lw; o.stroke(); } }

const BLUE = '#3c5aa0', RED = '#7a2e1c', FLAG_H = '#2c58c0', FLAG_O = '#b02a1e';

// ======================================================================
// Grond (in stukken van 512x256 pixels, pas getekend als ze in beeld komen)
// ======================================================================
export const CHUNK_W = 512, CHUNK_H = 256, ORIGIN_X = MAPN * TW;

let NOISE = null, TCOL = null;
export function resetGround() { TCOL = null; }
function prepGround(map) {
  if (!NOISE) { NOISE = new Float32Array(128 * 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) NOISE[y * 128 + x] = vn(x, y, 6) * 0.55 + R(x, y) * 0.45; }
  TCOL = new Float32Array(MAPN * MAPN * 3);
  for (let y = 0; y < MAPN; y++) for (let x = 0; x < MAPN; x++) {
    const t = map.type(x, y), n = vn(x * 3, y * 3, 4), k = (y * MAPN + x) * 3;
    let c;
    switch (t) {
      case T.WATER: c = [46, 92, 136]; break;
      case T.SAND: c = [204, 184, 128]; break;
      case T.DIRT: c = [148, 114, 72]; break;
      case T.BRIDGE: c = [110, 76, 44]; break;
      case T.COBBLE: case T.WALL: c = [136, 126, 110]; break;
      case T.FIELD: c = [150, 142, 62]; break;
      default: { const dry = n > 0.62 ? (n - 0.62) * 2.2 : 0; c = [98 + dry * 70, 132 + dry * 30, 50]; }
    }
    TCOL[k] = c[0]; TCOL[k + 1] = c[1]; TCOL[k + 2] = c[2];
  }
}
const tcol = (x, y, ch) => { x = x < 0 ? 0 : x >= MAPN ? MAPN - 1 : x; y = y < 0 ? 0 : y >= MAPN ? MAPN - 1 : y; return TCOL[(y * MAPN + x) * 3 + ch]; };

// geeft een "job" terug die de chunk in stukjes tekent (zodat het spel niet hapert)
export function chunkJob(map, ci, cj) {
  if (!TCOL) prepGround(map);
  const c = mk(CHUNK_W, CHUNK_H), o = c.getContext('2d'), img = o.createImageData(CHUNK_W, CHUNK_H), D = img.data;
  const X0 = ci * CHUNK_W - ORIGIN_X, Y0 = cj * CHUNK_H;
  let row = 0;
  const isW = (x, y) => { const t = map.type(x, y); return t === T.WATER; };
  const job = {
    canvas: c, done: false,
    step(budget) {
      const t0 = performance.now();
      while (row < CHUNK_H) {
        const y = row++, Y = Y0 + y;
        for (let x = 0; x < CHUNK_W; x++) {
          const X = X0 + x;
          const tx = (X / TW + Y / TH) / 2, ty = (Y / TH - X / TW) / 2;
          if (tx < -0.6 || ty < -0.6 || tx > MAPN + 0.6 || ty > MAPN + 0.6) continue;
          const fx = tx - 0.5, fy = ty - 0.5, ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
          const w00 = (1 - ax) * (1 - ay), w10 = ax * (1 - ay), w01 = (1 - ax) * ay, w11 = ax * ay;
          let r = tcol(ix, iy, 0) * w00 + tcol(ix + 1, iy, 0) * w10 + tcol(ix, iy + 1, 0) * w01 + tcol(ix + 1, iy + 1, 0) * w11;
          let g = tcol(ix, iy, 1) * w00 + tcol(ix + 1, iy, 1) * w10 + tcol(ix, iy + 1, 1) * w01 + tcol(ix + 1, iy + 1, 1) * w11;
          let b = tcol(ix, iy, 2) * w00 + tcol(ix + 1, iy, 2) * w10 + tcol(ix, iy + 1, 2) * w01 + tcol(ix + 1, iy + 1, 2) * w11;
          const f = NOISE[((Y & 127) << 7) + (X & 127)] - 0.5;
          const it = Math.floor(tx), jt = Math.floor(ty), t = map.type(it, jt);
          if (t === T.WATER) {
            const rp = Math.sin(X * 0.05 + Y * 0.15) * 10;
            r += rp; g += rp + f * 10; b += rp;
            const e = 0.12;
            if (!isW(Math.floor(tx + e), jt) || !isW(Math.floor(tx - e), jt) || !isW(it, Math.floor(ty + e)) || !isW(it, Math.floor(ty - e))) {
              if (map.type(Math.floor(tx + e), jt) !== T.BRIDGE && map.type(Math.floor(tx - e), jt) !== T.BRIDGE) { r = r * 0.4 + 140; g = g * 0.4 + 150; b = b * 0.4 + 150; }
            }
          } else if (t === T.COBBLE || t === T.WALL) {
            const cc = ((Math.floor(X / 9) + Math.floor(Y / 5)) % 2) ? 8 : -6; r += cc + f * 26; g += cc + f * 24; b += cc + f * 20;
          } else if (t === T.FIELD) {
            const st = Math.floor(tx * 6) % 2 ? 24 : -28; r += st + f * 20; g += st * 0.5 + f * 20; b += f * 10;
          } else if (t === T.BRIDGE) {
            const pl = Math.floor((tx + ty) * 8) % 2 ? 14 : -10; r += pl + f * 16; g += pl + f * 12; b += pl * 0.5;
          } else { r += f * 44; g += f * 44; b += f * 20; }
          if (it >= 0 && jt >= 0 && it < MAPN && jt < MAPN && map.wood[jt * MAPN + it] > 0) { r *= 0.74; g *= 0.74; b *= 0.74; }
          const edge = Math.min(tx, ty, MAPN - tx, MAPN - ty);
          if (edge < 0.6) { const k = Math.max(0, edge / 0.6); r *= k; g *= k; b *= k; }
          const k = (y * CHUNK_W + x) * 4; D[k] = r; D[k + 1] = g; D[k + 2] = b; D[k + 3] = 255;
        }
        if (performance.now() - t0 > budget) return false;
      }
      o.putImageData(img, 0, 0); this.done = true; return true;
    },
  };
  return job;
}

// ======================================================================
// Bouwstenen voor gebouwen
// ======================================================================
function wallFace(o, a, b, h, base, light, opts = {}) {
  const pts = [a, b, [b[0], b[1] - h], [a[0], a[1] - h]];
  const g = o.createLinearGradient(a[0], a[1] - h, a[0], a[1]); g.addColorStop(0, shade(base, light + 0.06)); g.addColorStop(1, shade(base, light - 0.1));
  poly(o, pts, g);
  o.save(); path(o, pts); o.clip();
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (opts.stone) {
    o.strokeStyle = 'rgba(40,30,20,0.35)'; o.lineWidth = 1;
    for (let i = 6; i < h; i += 7) { o.beginPath(); o.moveTo(a[0], a[1] - i); o.lineTo(b[0], b[1] - i); o.stroke(); }
    for (let row = 0; row * 7 < h; row++) for (let s = (row % 2) * 6; s < L; s += 12) { const q = lerp(a, b, s / L); o.beginPath(); o.moveTo(q[0], q[1] - row * 7 - 1); o.lineTo(q[0], q[1] - row * 7 - 7); o.stroke(); }
  }
  if (opts.plank) { o.strokeStyle = 'rgba(30,18,8,0.45)'; o.lineWidth = 1; for (let s = 0; s < L; s += 6) { const q = lerp(a, b, s / L); o.beginPath(); o.moveTo(q[0], q[1]); o.lineTo(q[0], q[1] - h); o.stroke(); } }
  if (opts.timber) {
    o.strokeStyle = '#4a2e18'; o.lineWidth = 3;
    o.beginPath(); o.moveTo(a[0], a[1] - h * 0.5); o.lineTo(b[0], b[1] - h * 0.5); o.stroke();
    for (let s = 0; s <= L; s += 22) {
      const q = lerp(a, b, s / L); o.beginPath(); o.moveTo(q[0], q[1]); o.lineTo(q[0], q[1] - h); o.stroke();
      if (s + 22 <= L) { const q2 = lerp(a, b, (s + 22) / L); o.lineWidth = 2; o.beginPath(); o.moveTo(q[0], q[1] - h * 0.5); o.lineTo(q2[0], q2[1] - h); o.stroke(); o.lineWidth = 3; }
    }
  }
  if (opts.windows) for (let s = 14; s < L - 8; s += 26) { const q = lerp(a, b, s / L), q2 = lerp(a, b, (s + 7) / L); poly(o, [[q[0], q[1] - h * 0.72], [q2[0], q2[1] - h * 0.72], [q2[0], q2[1] - h * 0.72 + 9], [q[0], q[1] - h * 0.72 + 9]], '#2a3040'); }
  if (opts.door) { const q = lerp(a, b, 0.5 - 7 / L), q2 = lerp(a, b, 0.5 + 7 / L); poly(o, [q, q2, [q2[0], q2[1] - 19], [q[0], q[1] - 19]], '#3a2414', '#1a0e06'); }
  o.restore();
  o.strokeStyle = 'rgba(0,0,0,0.3)'; o.lineWidth = 1; path(o, pts); o.stroke();
}

function roofFace(o, pts, base, light) {
  const g = o.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]); g.addColorStop(0, shade(base, light + 0.08)); g.addColorStop(1, shade(base, light - 0.1));
  poly(o, pts, g);
  o.save(); path(o, pts); o.clip();
  o.strokeStyle = 'rgba(20,10,10,0.28)'; o.lineWidth = 1.2;
  for (let t = 0.08; t < 1; t += 0.1) { const a = lerp(pts[0], pts[3] || pts[2], t), b = lerp(pts[1], pts[2], t); o.beginPath(); o.moveTo(...a); o.lineTo(...b); o.stroke(); }
  o.restore();
  o.strokeStyle = 'rgba(0,0,0,0.35)'; o.lineWidth = 1; path(o, pts); o.stroke();
}

function shadowFoot(o, P, tx, ty, w, d, hgt) {
  const off = hgt * 0.6, A = P(tx, ty + d), B = P(tx + w, ty + d), C = P(tx + w, ty);
  o.save(); o.globalAlpha = 0.3;
  poly(o, [A, B, C, [C[0] + off, C[1] + off * 0.35], [B[0] + off, B[1] + off * 0.35], [A[0] + off, A[1] + off * 0.35]], '#10180a');
  o.restore();
}

function smoke(o, x, y) {
  for (let i = 0; i < 5; i++) {
    const g = o.createRadialGradient(x + i * 5, y - i * 10, 0, x + i * 5, y - i * 10, 7 + i * 3);
    g.addColorStop(0, `rgba(210,210,210,${0.3 - i * 0.05})`); g.addColorStop(1, 'rgba(210,210,210,0)');
    o.fillStyle = g; o.fillRect(x - 30, y - 80, 90, 90);
  }
}

function flag(o, x, y, col, h = 32) {
  o.strokeStyle = '#3a2a1a'; o.lineWidth = 2; o.beginPath(); o.moveTo(x, y); o.lineTo(x, y - h); o.stroke();
  poly(o, [[x, y - h], [x + 20, y - h + 4], [x, y - h + 10]], col, 'rgba(0,0,0,0.4)');
}

function gable(o, P, tx, ty, w, d, H, Rh, cfg) {
  shadowFoot(o, P, tx, ty, w, d, H + Rh);
  const Wn = P(tx, ty + d), S = P(tx + w, ty + d), E = P(tx + w, ty);
  wallFace(o, Wn, S, H, cfg.wall, 0.06, cfg.walls || {});
  wallFace(o, S, E, H, cfg.wall, -0.22, { ...(cfg.walls || {}), door: false });
  const rW = P(tx, ty + d / 2, H + Rh), rE = P(tx + w, ty + d / 2, H + Rh), ov = 0.15;
  roofFace(o, [P(tx - ov, ty - ov, H - 2), P(tx + w + ov, ty - ov, H - 2), rE, rW], cfg.roof, -0.25);
  poly(o, [P(tx + w, ty + d, H), P(tx + w, ty, H), rE], shade(cfg.wall, -0.24), 'rgba(0,0,0,0.3)');
  roofFace(o, [P(tx - ov, ty + d + ov, H - 2), P(tx + w + ov, ty + d + ov, H - 2), rE, rW], cfg.roof, 0.05);
  if (cfg.chimney) { const c = P(tx + w * 0.7, ty + d * 0.3, H + Rh * 0.8); poly(o, [[c[0] - 4, c[1]], [c[0] + 4, c[1]], [c[0] + 4, c[1] - 14], [c[0] - 4, c[1] - 14]], '#6a5a4a'); smoke(o, c[0], c[1] - 16); }
  if (cfg.spikes) { o.strokeStyle = '#e8dcb8'; o.lineWidth = 2.5; for (let t = 0.1; t <= 0.91; t += 0.2) { const q = lerp(rW, rE, t); o.beginPath(); o.moveTo(q[0], q[1]); o.lineTo(q[0] - 3, q[1] - 11); o.stroke(); } }
  if (cfg.flag) { const f = P(tx + w / 2, ty + d / 2, H + Rh); flag(o, f[0], f[1], cfg.flag); }
}

function towerRound(o, P, tx, ty, r, H, stone, roof, fl) {
  const c = P(tx, ty);
  o.save(); o.globalAlpha = 0.3; o.fillStyle = '#10180a'; o.beginPath(); o.ellipse(c[0] + H * 0.35, c[1] + H * 0.1, r * 1.3, r * 0.6, 0.3, 0, 7); o.fill(); o.restore();
  const g = o.createLinearGradient(c[0] - r, 0, c[0] + r, 0); g.addColorStop(0, shade(stone, 0.12)); g.addColorStop(1, shade(stone, -0.32));
  o.fillStyle = g; o.beginPath(); o.ellipse(c[0], c[1], r, r / 2, 0, 0, Math.PI); o.lineTo(c[0] - r, c[1] - H); o.ellipse(c[0], c[1] - H, r, r / 2, 0, Math.PI, 0, true); o.closePath(); o.fill();
  o.strokeStyle = 'rgba(30,20,10,0.3)'; o.lineWidth = 1; for (let i = 7; i < H; i += 7) { o.beginPath(); o.ellipse(c[0], c[1] - i, r, r / 2, 0, 0, Math.PI); o.stroke(); }
  // raampje
  o.fillStyle = '#1a1410'; o.fillRect(c[0] - r * 0.35, c[1] - H * 0.6, 4, 8);
  let top = c[1] - H;
  if (roof) {
    const rg = o.createLinearGradient(c[0] - r, 0, c[0] + r, 0); rg.addColorStop(0, shade(roof, 0.12)); rg.addColorStop(1, shade(roof, -0.35));
    o.fillStyle = rg; o.beginPath(); o.moveTo(c[0] - r - 4, c[1] - H); o.lineTo(c[0], c[1] - H - r * 2.2); o.lineTo(c[0] + r + 4, c[1] - H); o.ellipse(c[0], c[1] - H, r + 4, (r + 4) / 2, 0, 0, Math.PI); o.fill();
    top = c[1] - H - r * 2.2;
  } else {
    o.fillStyle = shade(stone, -0.12); o.beginPath(); o.ellipse(c[0], c[1] - H, r, r / 2, 0, 0, Math.PI * 2); o.fill();
    for (let a = 0; a < 14; a++) { const x = c[0] + Math.cos(a / 14 * Math.PI * 2) * r * 0.92, y = c[1] - H + Math.sin(a / 14 * Math.PI * 2) * r * 0.46; if (a % 2 === 0) poly(o, [[x - 3, y], [x + 3, y], [x + 3, y - 7], [x - 3, y - 7]], shade(stone, 0.05), 'rgba(0,0,0,0.25)'); }
  }
  if (fl) flag(o, c[0], top, fl, 24);
}

function keep(o, P, tx, ty, s, H, stone, fl) {
  shadowFoot(o, P, tx, ty, s, s, H);
  wallFace(o, P(tx, ty + s), P(tx + s, ty + s), H, stone, 0.05, { stone: true });
  wallFace(o, P(tx + s, ty + s), P(tx + s, ty), H, stone, -0.25, { stone: true });
  poly(o, [P(tx, ty, H), P(tx + s, ty, H), P(tx + s, ty + s, H), P(tx, ty + s, H)], shade(stone, -0.15));
  for (let k = 0; k < 4; k++) for (const [a, b] of [[P(tx + s * (k + 0.5) / 4, ty + s, H), 0], [P(tx + s, ty + s * (k + 0.5) / 4, H), 1]]) poly(o, [[a[0] - 3, a[1]], [a[0] + 3, a[1]], [a[0] + 3, a[1] - 8], [a[0] - 3, a[1] - 8]], shade(stone, b ? -0.2 : 0.05), 'rgba(0,0,0,0.3)');
  const w = P(tx + s * 0.5, ty + s, H * 0.6); o.fillStyle = '#1a1410'; o.fillRect(w[0] - 3, w[1], 5, 10);
  if (fl) { const f = P(tx + s / 2, ty + s / 2, H); flag(o, f[0], f[1], fl, 30); }
}

function field(o, P, tx, ty, n, m = n) {
  const pts = [P(tx, ty), P(tx + n, ty), P(tx + n, ty + m), P(tx, ty + m)];
  poly(o, pts, '#8a6a3a');
  o.save(); path(o, pts); o.clip();
  for (let i = 0; i <= n * 6; i++) { const a = P(tx + i / 6, ty), b = P(tx + i / 6, ty + m); o.strokeStyle = i % 2 ? '#c8a848' : '#6a8a2e'; o.lineWidth = 3; o.beginPath(); o.moveTo(...a); o.lineTo(...b); o.stroke(); }
  o.restore();
  poly(o, pts, null, '#5a4020', 2);
}

function boulders(o, P, tx, ty, n, gold) {
  for (let i = 0; i < n; i++) {
    const q = P(tx + 0.4 + R(i, 1) * 2.2, ty + 0.4 + R(i, 2) * 2.2), r = 12 + R(i, 3) * 12;
    const g = o.createRadialGradient(q[0] - r * 0.4, q[1] - r * 0.8, 1, q[0], q[1] - r * 0.4, r * 1.2);
    g.addColorStop(0, '#d8d0c0'); g.addColorStop(0.5, '#8a8274'); g.addColorStop(1, '#3a342c');
    o.fillStyle = g; o.beginPath(); o.ellipse(q[0], q[1] - r * 0.4, r, r * 0.75, 0, 0, 7); o.fill();
    if (gold) for (let k = 0; k < 4; k++) {
      const gx = q[0] + (R(i, k + 5) - 0.5) * r, gy = q[1] - r * 0.4 + (R(i, k + 9) - 0.5) * r * 0.6;
      const gg = o.createRadialGradient(gx - 1, gy - 1, 0, gx, gy, 4); gg.addColorStop(0, '#fff6b0'); gg.addColorStop(0.5, '#f0c030'); gg.addColorStop(1, '#8a6010');
      o.fillStyle = gg; o.beginPath(); o.arc(gx, gy, 3.5, 0, 7); o.fill();
    }
  }
}

function logs(o, P, tx, ty, n) {
  for (let i = 0; i < n; i++) {
    const q = P(tx + (i % 3) * 0.28, ty + Math.floor(i / 3) * 0.3, Math.floor(i / 3) * 4);
    o.fillStyle = '#8a5a2a'; o.beginPath(); o.ellipse(q[0], q[1] - 4, 13, 4, 0.46, 0, 7); o.fill();
    o.strokeStyle = 'rgba(0,0,0,0.35)'; o.lineWidth = 1; o.stroke();
    o.fillStyle = '#d8b080'; o.beginPath(); o.arc(q[0] + 11, q[1], 3.2, 0, 7); o.fill();
  }
}

const HS = { wall: '#e6d6b0', roof: '#a84a2a', walls: { timber: true, windows: true, door: true }, chimney: true };

const PAINT = {
  townhall: (o, P) => {
    gable(o, P, 0, 0, 4, 4, 40, 36, { wall: '#d8c8a0', roof: BLUE, walls: { timber: true, windows: true, door: true }, flag: FLAG_H, chimney: true });
    towerRound(o, P, 4.1, -0.1, 18, 70, '#a8a090', BLUE, '#f0cc4a');
  },
  farm: (o, P) => { field(o, P, 0, 0, 2); gable(o, P, 0.1, 0.1, 1, 1, 20, 14, { wall: '#d8c8a0', roof: '#a84a2a', walls: { timber: true, door: true } }); },
  barracks: (o, P) => gable(o, P, 0, 0, 3, 3, 34, 26, { wall: '#9a9488', roof: BLUE, walls: { stone: true, door: true, windows: true }, flag: FLAG_H }),
  lumbermill: (o, P) => {
    gable(o, P, 0, 0, 2, 2.4, 26, 18, { wall: '#c8b088', roof: '#6a4a2a', walls: { timber: true, door: true } });
    logs(o, P, 2.15, 0.4, 9); logs(o, P, 0.4, 2.5, 6);
    const c = P(2.6, 2.4, 14); o.strokeStyle = '#c0c0c8'; o.lineWidth = 2; o.beginPath(); o.ellipse(c[0], c[1], 9, 9, 0, 0, 7); o.stroke();
  },
  tower: (o, P) => towerRound(o, P, 1, 1, 20, 92, '#a8a090', BLUE, '#f0cc4a'),
  greathall: (o, P) => {
    keep(o, P, 0, 0, 1.6, 100, '#8a8274', FLAG_O);
    gable(o, P, 0, 1.5, 4, 2.5, 46, 32, { wall: '#8a8274', roof: RED, walls: { stone: true, door: true }, spikes: true, flag: FLAG_O });
    gable(o, P, 1.7, 0, 2.3, 1.5, 36, 22, { wall: '#7a7266', roof: RED, walls: { stone: true }, spikes: true });
  },
  pigfarm: (o, P) => {
    const pen = [P(0.1, 0.9), P(1.9, 0.9), P(1.9, 1.95), P(0.1, 1.95)];
    poly(o, pen, '#6a5030'); poly(o, pen, null, '#3a2414', 2);
    for (const [x, y] of [[0.6, 1.4], [1.3, 1.6]]) { const q = P(x, y); o.fillStyle = '#e8a0a0'; o.beginPath(); o.ellipse(q[0], q[1] - 4, 8, 5, 0, 0, 7); o.fill(); o.beginPath(); o.arc(q[0] + 8, q[1] - 6, 3.5, 0, 7); o.fill(); }
    gable(o, P, 0.2, 0, 1.4, 0.9, 22, 16, { wall: '#6e4e30', roof: RED, walls: { plank: true, door: true }, spikes: true });
  },
  orcbarracks: (o, P) => gable(o, P, 0, 0, 3, 3, 34, 26, { wall: '#6e4e30', roof: RED, walls: { plank: true, door: true }, spikes: true, flag: FLAG_O }),
  orctower: (o, P) => {
    const z = 62, pts = [[0.4, 0.4], [1.6, 0.4], [1.6, 1.6], [0.4, 1.6]];
    o.save(); o.globalAlpha = 0.3; o.fillStyle = '#10180a'; const s0 = P(1, 1); o.beginPath(); o.ellipse(s0[0] + 30, s0[1] + 8, 30, 12, 0.3, 0, 7); o.fill(); o.restore();
    o.strokeStyle = '#4a3220'; o.lineWidth = 4;
    for (const [x, y] of pts) { const a = P(x, y), b = P(x, y, z); o.beginPath(); o.moveTo(...a); o.lineTo(...b); o.stroke(); }
    o.lineWidth = 2; o.strokeStyle = '#5a4028';
    for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[(i + 1) % 4]; o.beginPath(); o.moveTo(...P(a[0], a[1], 8)); o.lineTo(...P(b[0], b[1], z - 8)); o.stroke(); }
    poly(o, pts.map(([x, y]) => P(x - 0.1, y - 0.1, z)), '#6e4e30', '#3a2414', 2);
    gable(o, P, 0.3, 0.3, 1.4, 1.4, z + 12, 18, { wall: '#5a3e26', roof: RED, walls: { plank: true }, spikes: true, flag: FLAG_O });
  },
  blacksmith: (o, P) => {
    gable(o, P, 0, 0, 2.4, 2.4, 28, 20, { wall: '#8a8478', roof: '#4a4a52', walls: { stone: true, door: true } });
    const c = P(1.9, 0.5, 28 + 16); poly(o, [[c[0] - 6, c[1]], [c[0] + 6, c[1]], [c[0] + 6, c[1] - 22], [c[0] - 6, c[1] - 22]], '#5a5048', 'rgba(0,0,0,0.4)'); smoke(o, c[0], c[1] - 24);
    const f = P(2.4, 1.6, 10); const fg = o.createRadialGradient(f[0], f[1], 1, f[0], f[1], 10); fg.addColorStop(0, '#fff0a0'); fg.addColorStop(0.5, '#ff7a20'); fg.addColorStop(1, 'rgba(200,40,0,0)'); o.fillStyle = fg; o.beginPath(); o.arc(f[0], f[1], 10, 0, 7); o.fill();
    // aambeeld en wapenrek
    const an = P(2.7, 2.7); o.fillStyle = '#3a3a42'; o.fillRect(an[0] - 4, an[1] - 8, 8, 8); o.fillStyle = '#5a5a64'; o.beginPath(); o.moveTo(an[0] - 10, an[1] - 8); o.lineTo(an[0] + 9, an[1] - 8); o.lineTo(an[0] + 12, an[1] - 12); o.lineTo(an[0] - 8, an[1] - 13); o.fill();
    const r = P(0.4, 2.8); o.strokeStyle = '#5a3a1c'; o.lineWidth = 2; o.beginPath(); o.moveTo(r[0] - 8, r[1]); o.lineTo(r[0] - 8, r[1] - 18); o.moveTo(r[0] + 8, r[1]); o.lineTo(r[0] + 8, r[1] - 18); o.moveTo(r[0] - 10, r[1] - 14); o.lineTo(r[0] + 10, r[1] - 14); o.stroke();
    o.strokeStyle = '#d0d4dc'; o.lineWidth = 1.5; for (const dx of [-4, 0, 4]) { o.beginPath(); o.moveTo(r[0] + dx, r[1] - 2); o.lineTo(r[0] + dx, r[1] - 22); o.stroke(); }
  },
  church: (o, P) => {
    gable(o, P, 0, 0.9, 3, 2.1, 34, 26, { wall: '#c8c0b0', roof: '#5a5c6e', walls: { stone: true, door: true, windows: true } });
    towerRound(o, P, 0.75, 0.7, 15, 84, '#bab2a2', '#4a4c5e', null);
    const t = P(0.75, 0.7, 84 + 15 * 2.2); o.strokeStyle = '#f0cc4a'; o.lineWidth = 2; o.beginPath(); o.moveTo(t[0], t[1]); o.lineTo(t[0], t[1] - 12); o.moveTo(t[0] - 4, t[1] - 8); o.lineTo(t[0] + 4, t[1] - 8); o.stroke();
    const w = P(0.75, 0.7, 62); o.fillStyle = '#e8c860'; o.beginPath(); o.arc(w[0] + 6, w[1], 3, 0, 7); o.fill();
  },
  dock: (o, P) => {
    // boot van de veerman
    const bt = P(1.1, -0.9, 0);
    o.fillStyle = '#5a3a1c'; o.beginPath(); o.ellipse(bt[0], bt[1], 34, 11, -0.46, 0, Math.PI); o.lineTo(bt[0] - 30, bt[1] + 13); o.fill();
    o.fillStyle = '#7a5230'; o.beginPath(); o.ellipse(bt[0], bt[1] - 2, 34, 10, -0.46, 0, 7); o.fill();
    o.fillStyle = '#4a2e16'; o.beginPath(); o.ellipse(bt[0], bt[1] - 2, 28, 7, -0.46, 0, 7); o.fill();
    // steiger van planken
    const deck = [P(0, 0, 6), P(2, 0, 6), P(2, 2, 6), P(0, 2, 6)];
    for (const [x, y] of [[0.1, 0.1], [1.9, 0.1], [0.1, 1.9], [1.9, 1.9]]) { const a = P(x, y, 0), b = P(x, y, 8); o.strokeStyle = '#3a2414'; o.lineWidth = 4; o.beginPath(); o.moveTo(...a); o.lineTo(...b); o.stroke(); }
    poly(o, deck, '#9a7040', '#3a2414', 2);
    o.save(); path(o, deck); o.clip(); o.strokeStyle = 'rgba(40,24,10,0.5)'; o.lineWidth = 1; for (let i = 0; i <= 10; i++) { const a = P(i / 5, 0, 6), b = P(i / 5, 2, 6); o.beginPath(); o.moveTo(...a); o.lineTo(...b); o.stroke(); } o.restore();
    // lantaarnpaal
    const l = P(1.8, 1.8, 6); o.strokeStyle = '#2a1a0a'; o.lineWidth = 3; o.beginPath(); o.moveTo(...l); o.lineTo(l[0], l[1] - 44); o.lineTo(l[0] + 10, l[1] - 44); o.stroke();
    const gg = o.createRadialGradient(l[0] + 10, l[1] - 38, 1, l[0] + 10, l[1] - 38, 16); gg.addColorStop(0, 'rgba(255,230,150,1)'); gg.addColorStop(1, 'rgba(255,180,60,0)');
    o.fillStyle = gg; o.beginPath(); o.arc(l[0] + 10, l[1] - 38, 16, 0, 7); o.fill();
  },
  goldmine: (o, P) => {
    boulders(o, P, 0, 0, 10, true);
    const e = P(1.5, 2.9); poly(o, [[e[0] - 14, e[1]], [e[0] + 14, e[1]], [e[0] + 12, e[1] - 22], [e[0] - 12, e[1] - 22]], '#0e0a06', '#7a5230', 4);
  },
};

const SIZES = { townhall: 4, farm: 2, barracks: 3, lumbermill: 3, tower: 2, greathall: 4, pigfarm: 2, orcbarracks: 3, orctower: 2, goldmine: 3, church: 3, dock: 2, blacksmith: 3 };
export const BUILD = {};

function buildingCanvas(s, paint) {
  const ax = s * TW + 40, ay = 190, c = mk(s * TW * 2 + 140, ay + s * TH * 2 + 40), o = c.getContext('2d');
  const P = (tx, ty, z = 0) => [ax + (tx - ty) * TW, ay + (tx + ty) * TH - z];
  paint(o, P);
  return { img: c, ax, ay };
}

// ======================================================================
// Bomen, stronken, muren, decals
// ======================================================================
export const TREES = [];
export let STUMP, CORPSE, WALL_BLOCK, WALL_TOWER = {};
export const RUBBLE = {};

function treeCanvas(seed) {
  const c = mk(100, 120), o = c.getContext('2d'), x = 50, y = 100, s = 0.85 + R(seed, 1) * 0.4, pine = seed % 4 === 3;
  o.save(); o.globalAlpha = 0.28; o.fillStyle = '#0a1205'; o.beginPath(); o.ellipse(x + 18 * s, y + 3, 22 * s, 9 * s, 0.2, 0, 7); o.fill(); o.restore();
  o.fillStyle = '#4a3020'; o.fillRect(x - 2, y - 16 * s, 4, 16 * s);
  if (pine) {
    for (let i = 0; i < 4; i++) { const yy = y - 14 * s - i * 11 * s, w = (18 - i * 4) * s; const g = o.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, '#4a7a36'); g.addColorStop(1, '#16301a'); poly(o, [[x - w, yy], [x + w, yy], [x, yy - 18 * s]], g, 'rgba(0,0,0,0.25)'); }
  } else {
    const blobs = [[0, -38, 17], [-11, -30, 13], [11, -29, 13], [-4, -48, 12], [7, -43, 11]];
    const hue = R(seed, 3) > 0.5;
    for (const [bx, by, br] of blobs) {
      const cx = x + bx * s, cy = y + by * s, r = br * s;
      const g = o.createRadialGradient(cx - r * 0.4, cy - r * 0.5, 1, cx, cy, r);
      g.addColorStop(0, hue ? '#8ab04a' : '#7aa040'); g.addColorStop(0.6, hue ? '#4a7a2a' : '#3e6e2a'); g.addColorStop(1, '#1e3a14');
      o.fillStyle = g; o.beginPath(); o.arc(cx, cy, r, 0, 7); o.fill();
    }
  }
  return { img: c, ax: x, ay: y };
}

function buildMisc() {
  for (let i = 0; i < 8; i++) TREES.push(treeCanvas(i));
  STUMP = mk(30, 20); { const o = STUMP.getContext('2d'); o.fillStyle = '#5a3a1e'; o.beginPath(); o.ellipse(15, 12, 8, 4, 0, 0, 7); o.fill(); o.fillRect(7, 6, 16, 6); o.fillStyle = '#c8a070'; o.beginPath(); o.ellipse(15, 6, 8, 3.5, 0, 0, 7); o.fill(); }
  CORPSE = mk(44, 24); { const o = CORPSE.getContext('2d'); o.fillStyle = 'rgba(120,16,16,0.85)'; o.beginPath(); o.ellipse(22, 12, 18, 7, 0, 0, 7); o.fill(); o.fillStyle = '#e8dcb8'; o.fillRect(12, 10, 10, 2); o.beginPath(); o.arc(26, 10, 3, 0, 7); o.fill(); o.fillRect(29, 12, 7, 2); }
  for (const s of [2, 3, 4]) {
    const c = mk(s * 64 + 20, s * 32 + 30), o = c.getContext('2d');
    for (let i = 0; i < s * 26; i++) { const tx = R(i, s) * s, ty = R(i + 50, s) * s, x = 10 + (tx - ty) * TW + s * TW, y = 20 + (tx + ty) * TH, r = 3 + R(i, 9) * 6; o.fillStyle = R(i, 4) > 0.5 ? '#5a5448' : '#2a2620'; o.beginPath(); o.ellipse(x, y, r, r * 0.6, 0, 0, 7); o.fill(); }
    RUBBLE[s] = { img: c, ax: 10 + s * TW, ay: 20 };
  }
  // muurblok (1x1 tile, kantelen)
  {
    const c = mk(100, 140), o = c.getContext('2d'), ax = 50, ay = 90, H = 46;
    const P = (tx, ty, z = 0) => [ax + (tx - ty) * TW, ay + (tx + ty) * TH - z];
    wallFace(o, P(0, 1), P(1, 1), H, '#a09888', 0.05, { stone: true });
    wallFace(o, P(1, 1), P(1, 0), H, '#a09888', -0.25, { stone: true });
    poly(o, [P(0, 0, H), P(1, 0, H), P(1, 1, H), P(0, 1, H)], '#8a8274', 'rgba(0,0,0,0.3)');
    for (let k = 0; k < 2; k++) { for (const [q, l] of [[P(0.25 + k * 0.5, 1, H), 0.05], [P(1, 0.25 + k * 0.5, H), -0.2]]) poly(o, [[q[0] - 4, q[1]], [q[0] + 4, q[1]], [q[0] + 4, q[1] - 8], [q[0] - 4, q[1] - 8]], shade('#a09888', l), 'rgba(0,0,0,0.3)'); }
    WALL_BLOCK = { img: c, ax, ay };
  }
  for (const [team, fl] of [['orc', FLAG_O], ['human', FLAG_H]]) {
    const c = mk(110, 190), o = c.getContext('2d'), ax = 55, ay = 160;
    const P = (tx, ty, z = 0) => [ax + (tx - ty) * TW, ay + (tx + ty) * TH - z];
    towerRound(o, P, 0, 0, 24, 74, '#a8a090', null, fl);
    WALL_TOWER[team] = { img: c, ax, ay };
  }
}

// ======================================================================
// Units (vooraf getekend: 4 frames, 2 richtingen)
// ======================================================================
const TEAM = { human: '#2c58c0', orc: '#b0281c' };
function figure(o, x, y, kind, team, frame, carry, up = null, back = false) {
  const UA = up ? up.a : 0, UW = up ? up.w : 0;
  const orc = team === 'orc', tc = TEAM[team];
  const villager = kind === 'peasant' || kind === 'peon';
  const skin = orc ? (kind === 'ijzerbuik' ? '#5a7a3a' : '#6a9a34') : '#e8b890', big = kind === 'gorbak' ? 1.25 : orc ? 1.12 : 1;
  const leg = frame === 1 ? 2 : frame === 2 ? -2 : 0;
  // wapens (van achteren gezien staan ze achter het lijf, dus dan eerst)
  const weapons = () => {
  const atk = frame === 3;
  o.lineCap = 'round';
  if (kind === 'footman' || kind === 'grunt' || kind === 'hero' || kind === 'gorbak') {
    const a = atk ? 0.9 : 0;
    o.strokeStyle = kind === 'hero' || kind === 'gorbak' ? '#c8ccd4' : UW >= 2 ? '#c8ecff' : UW >= 1 ? '#f4f6fc' : '#d0d0d8'; o.lineWidth = kind === 'hero' || kind === 'gorbak' ? 3 : 2 + UW * 0.6;
    const hx = x + 7 * big, hy = y - 14 * big, len = (15 + UW * 2.5) * big;
    if (UW >= 2) { o.save(); o.shadowColor = '#60c8ff'; o.shadowBlur = 7; }
    o.beginPath(); o.moveTo(hx, hy); o.lineTo(hx + Math.sin(0.35 + a) * len, hy - Math.cos(0.35 + a) * len); o.stroke();
    if (UW >= 2) o.restore();
    if (UW >= 1) { o.strokeStyle = '#f0cc4a'; o.lineWidth = 1.8; const cx3 = hx + Math.sin(0.35 + a) * 3, cy3 = hy - Math.cos(0.35 + a) * 3, px = Math.cos(0.35 + a) * 3.5, py = Math.sin(0.35 + a) * 3.5; o.beginPath(); o.moveTo(cx3 - px, cy3 - py); o.lineTo(cx3 + px, cy3 + py); o.stroke(); }
    const wp = up && up.weapon;
    if ((kind === 'hero' && (!wp || wp === 'hamer')) || kind === 'gorbak') { const ex = hx + Math.sin(0.35 + a) * len, ey = hy - Math.cos(0.35 + a) * len; o.fillStyle = '#9ca0aa'; o.fillRect(ex - 5, ey - 4, 10, 7); }
    if (kind === 'hero' && wp === 'zwaard') { const ex = hx + Math.sin(0.35 + a) * (len + 5), ey = hy - Math.cos(0.35 + a) * (len + 5); o.strokeStyle = '#eef2fa'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(hx, hy); o.lineTo(ex, ey); o.stroke(); o.strokeStyle = '#f0cc4a'; o.lineWidth = 2; const px = Math.cos(0.35 + a) * 4, py = Math.sin(0.35 + a) * 4, cx3 = hx + Math.sin(0.35 + a) * 3, cy3 = hy - Math.cos(0.35 + a) * 3; o.beginPath(); o.moveTo(cx3 - px, cy3 - py); o.lineTo(cx3 + px, cy3 + py); o.stroke(); }
    if (kind === 'hero' && wp === 'bijl') { const ex = hx + Math.sin(0.35 + a) * len, ey = hy - Math.cos(0.35 + a) * len; o.save(); o.translate(ex, ey); o.rotate(0.35 + a); o.fillStyle = '#c8ccd4'; o.beginPath(); o.moveTo(0, -1); o.quadraticCurveTo(9, -7, 10, 2); o.quadraticCurveTo(7, 7, 0, 4); o.closePath(); o.fill(); o.strokeStyle = '#6a6e78'; o.lineWidth = 1; o.stroke(); o.restore(); }
    if (kind !== 'gorbak') { o.fillStyle = kind === 'hero' ? '#b02020' : tc; o.beginPath(); o.ellipse(x - 7 * big, y - 15 * big, 4, 6, 0, 0, 7); o.fill(); o.strokeStyle = '#f0cc4a'; o.lineWidth = 1; o.stroke(); }
  }
  if (kind === 'berserker') {
    for (const [dx, sgn] of [[7, 1], [-7, -1]]) {
      const a = (atk ? 1.1 : 0.3) * sgn, hx = x + dx * big, hy = y - 14 * big;
      o.strokeStyle = '#6a4424'; o.lineWidth = 2; o.beginPath(); o.moveTo(hx, hy); o.lineTo(hx + Math.sin(a) * 12, hy - Math.cos(a) * 12); o.stroke();
      o.fillStyle = '#c8ccd4'; o.beginPath(); o.arc(hx + Math.sin(a) * 12, hy - Math.cos(a) * 12, 3.5, 0, 7); o.fill();
    }
  }
  if (kind === 'grutsnor') {
    const a = atk ? 1.0 : 0.2, hx = x + 8 * big, hy = y - 14 * big, ex = hx + Math.sin(a) * 15, ey = hy - Math.cos(a) * 15;
    o.strokeStyle = '#5a3a1a'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(hx, hy); o.lineTo(ex, ey); o.stroke();
    const fg = o.createRadialGradient(ex, ey - 3, 0, ex, ey - 3, 7); fg.addColorStop(0, '#fff4a0'); fg.addColorStop(0.5, '#ff9020'); fg.addColorStop(1, 'rgba(200,40,0,0)');
    o.fillStyle = fg; o.beginPath(); o.arc(ex, ey - 3, 7, 0, 7); o.fill();
    o.strokeStyle = '#c8ccd4'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(x - 7 * big, y - 14 * big); o.lineTo(x - 7 * big - 6, y - 28 * big); o.stroke();
  }
  if (kind === 'ijzerbuik') {
    o.fillStyle = '#5a5e68'; o.beginPath(); o.roundRect(x - 13, y - 24, 9, 16, 3); o.fill(); o.strokeStyle = '#b02a1e'; o.lineWidth = 2; o.stroke();
    const a = atk ? 1.0 : 0.25, hx = x + 8 * big, hy = y - 14 * big, ex = hx + Math.sin(a) * 15, ey = hy - Math.cos(a) * 15;
    o.strokeStyle = '#4a3220'; o.lineWidth = 3; o.beginPath(); o.moveTo(hx, hy); o.lineTo(ex, ey); o.stroke();
    o.fillStyle = '#6a6e78'; o.beginPath(); o.arc(ex, ey, 5, 0, 7); o.fill(); o.fillStyle = '#c8ccd4'; for (let i = 0; i < 6; i++) { const b = i * 1.05; o.fillRect(ex + Math.cos(b) * 5 - 1, ey + Math.sin(b) * 5 - 1, 2, 2); }
  }
  if (kind === 'grauwoog') {
    const a = atk ? 1.0 : 0.15, hx = x + 7 * big, hy = y - 13 * big;
    o.strokeStyle = '#5a3a1a'; o.lineWidth = 2; o.beginPath(); o.moveTo(hx - Math.sin(a) * 6, hy + Math.cos(a) * 6); o.lineTo(hx + Math.sin(a) * 16, hy - Math.cos(a) * 16); o.stroke();
    o.fillStyle = '#c8ccd4'; o.beginPath(); const tx = hx + Math.sin(a) * 16, ty = hy - Math.cos(a) * 16; o.moveTo(tx + Math.sin(a) * 6, ty - Math.cos(a) * 6); o.lineTo(tx + Math.cos(a) * 2.2, ty + Math.sin(a) * 2.2); o.lineTo(tx - Math.cos(a) * 2.2, ty - Math.sin(a) * 2.2); o.fill();
  }
  if (kind === 'sluipvoet') {
    const a = atk ? 1.2 : 0.4, hx = x + 7 * big, hy = y - 14 * big;
    o.strokeStyle = '#e0e4ec'; o.lineWidth = 2; o.beginPath(); o.moveTo(hx, hy); o.lineTo(hx + Math.sin(a) * 10, hy - Math.cos(a) * 10); o.stroke();
    o.strokeStyle = '#4a3218'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(hx - Math.sin(a) * 2, hy + Math.cos(a) * 2); o.lineTo(hx, hy); o.stroke();
  }
  if (kind === 'grijpgraag') {
    for (const [dx, sgn] of [[7, 1], [-6, -1]]) {
      const a = (atk ? 1.2 : 0.35) * sgn, hx = x + dx * big, hy = y - 14 * big;
      o.strokeStyle = '#4a3218'; o.lineWidth = 2; o.beginPath(); o.moveTo(hx, hy); o.lineTo(hx + Math.sin(a) * 4, hy - Math.cos(a) * 4); o.stroke();
      o.strokeStyle = '#e0e4ec'; o.lineWidth = 2.2; o.beginPath(); o.moveTo(hx + Math.sin(a) * 4, hy - Math.cos(a) * 4);
      o.quadraticCurveTo(hx + Math.sin(a) * 9 + sgn * 3, hy - Math.cos(a) * 9, hx + Math.sin(a + 0.4 * sgn) * 13, hy - Math.cos(a + 0.4 * sgn) * 13); o.stroke();
    }
  }
  if (kind === 'huilrider') { o.strokeStyle = '#d0d0d8'; o.lineWidth = 3; const a = atk ? 1.0 : 0.3; o.beginPath(); o.moveTo(x + 7, y - 14); o.lineTo(x + 7 + Math.sin(a) * 17, y - 14 - Math.cos(a) * 17); o.stroke(); }
  if (kind === 'crossbow') {
    const cx2 = x + 7, cy2 = y - 16;
    o.strokeStyle = '#6a4424'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(cx2 - 3, cy2 + 2); o.lineTo(cx2 + 9, cy2 - 1); o.stroke();
    o.strokeStyle = UW >= 2 ? '#e0b030' : UW >= 1 ? '#c8ccd4' : '#8a8e98'; o.lineWidth = 1.8 + UW * 0.4; o.beginPath(); o.arc(cx2 + 7, cy2 - 1, 5, -1.9, 1.9 - Math.PI * 2 + Math.PI * 2, false); o.stroke();
    if (!atk) { o.strokeStyle = '#e8e0c8'; o.lineWidth = 1; o.beginPath(); o.moveTo(cx2, cy2 + 1); o.lineTo(cx2 + 11, cy2 - 1.5); o.stroke(); }
  }
  if (kind === 'halberd') {
    const a = atk ? 0.9 : 0.12, bx = x + 7, by = y - 4, tx2 = bx + Math.sin(a) * 34, ty2 = by - Math.cos(a) * 34;
    o.strokeStyle = '#6a4424'; o.lineWidth = 2; o.beginPath(); o.moveTo(bx, by); o.lineTo(tx2, ty2); o.stroke();
    o.save(); o.translate(tx2, ty2); o.rotate(a); if (UW >= 2) { o.shadowColor = '#60c8ff'; o.shadowBlur = 7; }
    const hs = 1 + UW * 0.25; o.fillStyle = UW >= 2 ? '#d8f0ff' : UW >= 1 ? '#eef2f8' : '#c8ccd4'; o.beginPath(); o.moveTo(0, 4 * hs); o.lineTo(7 * hs, 1); o.lineTo(7 * hs, 9 * hs); o.closePath(); o.fill(); o.beginPath(); o.moveTo(-1, 0); o.lineTo(0, -6 * hs); o.lineTo(1, 0); o.fill();
    if (UW >= 1) { o.fillStyle = '#f0cc4a'; o.fillRect(-1.5, 3, 3, 2); } o.restore();
    o.fillStyle = TEAM.human; o.beginPath(); o.ellipse(x - 7, y - 15, 4, 6, 0, 0, 7); o.fill();
  }
  if ((kind === 'archer' || kind === 'crossbow') && UW >= 1) {
    o.fillStyle = '#5a3a1c'; o.save(); o.translate(x - 6, y - 20); o.rotate(-0.4); o.fillRect(-2, 0, 4, 11); o.fillStyle = UW >= 2 ? '#f0cc4a' : '#e8e0c8'; for (const dx of [-1.5, 0.5]) o.fillRect(dx, -3, 1.2, 3); o.restore();
  }
  if (kind === 'archer') { o.strokeStyle = UW >= 2 ? '#e0b030' : UW >= 1 ? '#4a2a14' : '#7a5230'; o.lineWidth = 2 + UW * 0.4; o.beginPath(); o.arc(x + 8, y - 16, 8, -1.2, 1.2); o.stroke(); o.strokeStyle = '#e8e0c8'; o.lineWidth = 1; o.beginPath(); o.moveTo(x + 8 + Math.cos(-1.2) * 8, y - 16 + Math.sin(-1.2) * 8); o.lineTo(x + (atk ? 2 : 8 + Math.cos(1.2) * 8 * 0.3), y - 16); o.lineTo(x + 8 + Math.cos(1.2) * 8, y - 16 + Math.sin(1.2) * 8); o.stroke(); }
  if (kind === 'spear') { o.strokeStyle = '#7a5a34'; o.lineWidth = 2; const a = atk ? -0.6 : 0.2; o.beginPath(); o.moveTo(x + 6, y - 8); o.lineTo(x + 6 + Math.sin(a) * 26, y - 8 - Math.cos(a) * 26); o.stroke(); o.fillStyle = '#d0d0d8'; const tx2 = x + 6 + Math.sin(a) * 26, ty2 = y - 8 - Math.cos(a) * 26; o.beginPath(); o.moveTo(tx2, ty2 - 4); o.lineTo(tx2 + 3, ty2 + 2); o.lineTo(tx2 - 3, ty2 + 2); o.fill(); }
  if (villager) {
    o.strokeStyle = '#6a4a2a'; o.lineWidth = 2; const a = atk ? 1.2 : 0.4;
    o.beginPath(); o.moveTo(x + 5, y - 12); o.lineTo(x + 5 + Math.sin(a) * 13, y - 12 - Math.cos(a) * 13); o.stroke();
    o.fillStyle = '#9ca0a8'; o.fillRect(x + 3 + Math.sin(a) * 13, y - 14 - Math.cos(a) * 13, 7, 3);
    if (carry === 'gold') { const gg = o.createRadialGradient(x - 8, y - 22, 1, x - 7, y - 20, 6); gg.addColorStop(0, '#fff6b0'); gg.addColorStop(0.5, '#e0b030'); gg.addColorStop(1, '#8a6010'); o.fillStyle = gg; o.beginPath(); o.arc(x - 7, y - 20, 5.5, 0, 7); o.fill(); }
    if (carry === 'wood') { o.fillStyle = '#8a5a2a'; o.save(); o.translate(x, y - 24); o.rotate(-0.35); o.fillRect(-12, -2.5, 24, 5); o.fillStyle = '#d8b080'; o.beginPath(); o.arc(12, 0, 2.6, 0, 7); o.fill(); o.restore(); }
  }
  };
  if (back) weapons();
  // benen
  o.fillStyle = '#3a2a1a'; o.fillRect(x - 4 * big + leg, y - 9 * big, 3, 9 * big); o.fillRect(x + 1 * big - leg, y - 9 * big, 3, 9 * big);
  // lijf
  const body = villager ? (orc ? '#7a5634' : '#9a7a4a') : kind === 'hero' ? '#f0cc4a' : kind === 'gorbak' ? '#2a2a32'
    : kind === 'berserker' ? '#6a9a34' : kind === 'grutsnor' ? '#5a2a1a' : kind === 'ijzerbuik' ? '#8a8e98' : kind === 'huilrider' ? '#2a2228'
    : kind === 'grijpgraag' ? '#3a4a2a' : kind === 'sluipvoet' ? '#5a2e6a' : kind === 'grauwoog' ? '#4a4638' : kind === 'bonkbaard' ? '#6a4628' : kind === 'crossbow' ? '#5a6a8a' : tc;
  const g = o.createLinearGradient(x - 6, 0, x + 6, 0); g.addColorStop(0, shade(body, 0.18)); g.addColorStop(1, shade(body, -0.32));
  o.fillStyle = g; o.beginPath(); o.roundRect(x - 6 * big, y - 21 * big, 12 * big, 13 * big, 3); o.fill();
  if (villager) { o.fillStyle = tc; o.fillRect(x - 6 * big, y - 13 * big, 12 * big, 2); }
  // van achteren: een korte cape die meezwaait met de pas
  if (back && !villager) {
    const cg = o.createLinearGradient(0, y - 21 * big, 0, y - 7 * big); cg.addColorStop(0, shade(body, -0.05)); cg.addColorStop(1, shade(body, -0.4));
    o.fillStyle = cg; o.beginPath(); o.moveTo(x - 6.5 * big, y - 21 * big); o.lineTo(x + 6.5 * big, y - 21 * big); o.lineTo(x + 7 * big + leg * 0.6, y - 7 * big); o.quadraticCurveTo(x + leg * 0.4, y - 5.5 * big, x - 7 * big + leg * 0.6, y - 7 * big); o.closePath(); o.fill();
    o.fillStyle = 'rgba(255,255,255,0.18)'; o.fillRect(x - 6.5 * big, y - 21 * big, 13 * big, 1.5);
  }
  if (kind === 'hero') { o.fillStyle = TEAM.human; o.fillRect(x - 2, y - 20, 4, 11); }
  if (kind === 'berserker') { o.fillStyle = '#b02010'; o.fillRect(x - 5, y - 18, 3, 1.5); o.fillRect(x + 2, y - 15, 3, 1.5); o.fillStyle = '#4a2a14'; o.fillRect(x - 7, y - 11, 14, 3); }
  if (kind === 'ijzerbuik') { o.strokeStyle = '#4a4e58'; o.lineWidth = 1; for (let i = 0; i < 3; i++) { o.beginPath(); o.moveTo(x - 7, y - 19 + i * 4); o.lineTo(x + 7, y - 19 + i * 4); o.stroke(); } }
  if (kind === 'crossbow' || kind === 'halberd') { o.fillStyle = TEAM.human; o.fillRect(x - 6, y - 15, 12, 2); }
  // pantser uit de smederij: niveau 1 schouderstukken en maliën, niveau 2 een glanzend borstkuras met goud
  if (UA >= 2) {
    const pg = o.createLinearGradient(x - 6, 0, x + 6, 0); pg.addColorStop(0, '#f4f6fa'); pg.addColorStop(0.5, '#b8c0cc'); pg.addColorStop(1, '#6a7280');
    o.fillStyle = pg; o.beginPath(); o.roundRect(x - 5, y - 20, 10, 9, 3); o.fill();
    o.strokeStyle = '#f0cc4a'; o.lineWidth = 1; o.beginPath(); o.moveTo(x, y - 20); o.lineTo(x, y - 11); o.stroke(); o.strokeRect(x - 5, y - 20, 10, 9);
  }
  if (UA >= 1) {
    for (const dx of [-6, 6]) { const sg = o.createRadialGradient(x + dx - 1, y - 21, 0, x + dx, y - 20, 4); sg.addColorStop(0, '#f0f2f6'); sg.addColorStop(1, '#6a7280'); o.fillStyle = sg; o.beginPath(); o.ellipse(x + dx, y - 20, 3.6, 2.8, 0, 0, 7); o.fill(); }
    o.fillStyle = '#8a92a0'; o.fillRect(x - 6, y - 10, 12, 2); o.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = -5; i < 6; i += 2) o.fillRect(x + i, y - 10, 1, 1);
  }
  // gestolen schoenen aan een touw over de rug van Sluipvoet
  if (kind === 'sluipvoet') {
    o.strokeStyle = '#c8b080'; o.lineWidth = 1; o.beginPath(); o.moveTo(x - 6, y - 21); o.lineTo(x + 6, y - 9); o.stroke();
    for (const [dx, dy, c] of [[-9, -18, '#b02a1e'], [-10, -12, '#2c58c0'], [-8, -7, '#8a4a1e']]) { o.fillStyle = c; o.beginPath(); o.moveTo(x + dx, y + dy - 4); o.lineTo(x + dx + 2.5, y + dy - 4); o.lineTo(x + dx + 2.5, y + dy); o.lineTo(x + dx + 5, y + dy + 1); o.lineTo(x + dx, y + dy + 1.5); o.closePath(); o.fill(); }
  }
  // buitzak van de struikrover, achter het hoofd
  if (kind === 'grijpgraag') {
    o.fillStyle = '#8a6a3a'; o.beginPath(); o.ellipse(x - 7, y - 24, 6.5, 7.5, -0.3, 0, 7); o.fill();
    o.strokeStyle = '#4a3218'; o.lineWidth = 1.2; o.beginPath(); o.moveTo(x - 9, y - 31); o.lineTo(x - 4, y - 30); o.stroke();
    o.fillStyle = '#ffd860'; for (const [dx, dy] of [[-8, -31], [-5, -32], [-7, -33]]) { o.beginPath(); o.arc(x + dx, y + dy, 1.6, 0, 7); o.fill(); }
    o.strokeStyle = '#5a3a1a'; o.lineWidth = 1.5; o.beginPath(); o.moveTo(x - 4, y - 21); o.lineTo(x + 5, y - 12); o.stroke();
  }
  // hoofd
  o.fillStyle = skin; o.beginPath(); o.arc(x, y - 25 * big, 4.5 * big, 0, 7); o.fill();
  if (kind === 'bonkbaard') {
    // gevlochten baard en een rotsblok boven het hoofd
    o.fillStyle = '#3a2a1a'; o.beginPath(); o.moveTo(x - 3, y - 22); o.lineTo(x + 3, y - 22); o.lineTo(x + 1, y - 14); o.lineTo(x - 1, y - 14); o.closePath(); o.fill();
    o.fillStyle = '#c8a040'; o.fillRect(x - 1.5, y - 17, 3, 1.5);
    const by = frame === 3 ? y - 30 : y - 38;
    o.strokeStyle = shade('#6a8a3a', -0.1); o.lineWidth = 3; o.beginPath(); o.moveTo(x - 5, y - 20); o.lineTo(x - 5, by + 3); o.moveTo(x + 5, y - 20); o.lineTo(x + 5, by + 3); o.stroke();
    const rg = o.createRadialGradient(x - 2, by - 2, 1, x, by, 8); rg.addColorStop(0, '#a8a29a'); rg.addColorStop(1, '#5a5650');
    o.fillStyle = rg; o.beginPath(); o.ellipse(x, by, 8, 6.5, 0.2, 0, 7); o.fill();
  }
  if (kind === 'grauwoog') {
    // kap van wolvenvacht met oren
    o.fillStyle = '#8a8a90'; o.beginPath(); o.arc(x, y - 26 * big, 5.8 * big, Math.PI * 0.9, Math.PI * 2.1); o.fill();
    o.beginPath(); o.moveTo(x - 5 * big, y - 29 * big); o.lineTo(x - 3 * big, y - 35 * big); o.lineTo(x - 1 * big, y - 30 * big); o.fill();
    o.beginPath(); o.moveTo(x + 1 * big, y - 30 * big); o.lineTo(x + 3.5 * big, y - 35 * big); o.lineTo(x + 5 * big, y - 29 * big); o.fill();
    o.fillStyle = '#5a5a60'; o.fillRect(x - 6 * big, y - 25 * big, 3, 9 * big);
    // lantaarn aan de linkerhand
    o.strokeStyle = '#3a3020'; o.lineWidth = 1; o.beginPath(); o.moveTo(x - 7 * big, y - 14 * big); o.lineTo(x - 7 * big, y - 10 * big); o.stroke();
    o.fillStyle = '#2a2418'; o.fillRect(x - 9.5 * big, y - 10 * big, 5 * big, 6 * big);
    o.fillStyle = '#ffd060'; o.fillRect(x - 8.5 * big, y - 9 * big, 3 * big, 4 * big);
    o.fillStyle = 'rgba(255,200,80,0.25)'; o.beginPath(); o.arc(x - 7 * big, y - 7 * big, 7 * big, 0, 7); o.fill();
  }
  if (kind === 'sluipvoet') {
    // een gestolen gouden schoen als hoed
    o.fillStyle = '#e0b030'; o.beginPath(); o.moveTo(x - 4, y - 29 * big); o.lineTo(x + 1, y - 29 * big); o.lineTo(x + 1, y - 35 * big); o.lineTo(x + 4, y - 35 * big); o.lineTo(x + 4, y - 29 * big); o.lineTo(x + 7, y - 28 * big); o.lineTo(x - 5, y - 27 * big); o.closePath(); o.fill();
    o.fillStyle = '#fff0a0'; o.fillRect(x + 1.5, y - 34 * big, 1, 3);
  }
  if (kind === 'grijpgraag') {
    o.fillStyle = '#2e3a22'; o.beginPath(); o.arc(x, y - 26 * big, 5.6 * big, Math.PI * 0.85, Math.PI * 2.15); o.lineTo(x + 2, y - 35 * big); o.closePath(); o.fill();
    o.fillStyle = '#1a1a1a'; o.fillRect(x - 4.5 * big, y - 26.5 * big, 9 * big, 2.2);
  }
  if (kind === 'grutsnor') { o.fillStyle = '#c01810'; o.fillRect(x - 5, y - 29 * big, 10, 3); o.fillRect(x + 4, y - 28 * big, 4, 2); }
  if (kind === 'ijzerbuik') { o.fillStyle = '#6a6e78'; o.beginPath(); o.arc(x, y - 27 * big, 5.6, Math.PI * 0.95, Math.PI * 2.05); o.fill(); o.fillStyle = '#e8dcb8'; for (const dx of [-6, 6]) { o.beginPath(); o.moveTo(x + dx, y - 27 * big); o.lineTo(x + dx * 1.6, y - 34 * big); o.lineTo(x + dx * 0.7, y - 26 * big); o.fill(); } }
  if (kind === 'huilrider') { o.fillStyle = '#e8dcc0'; for (const dx of [-4, 0, 4]) { o.beginPath(); o.moveTo(x + dx - 1.5, y - 28 * big); o.lineTo(x + dx, y - 34 * big); o.lineTo(x + dx + 1.5, y - 28 * big); o.fill(); } }
  if (back && !orc) { o.fillStyle = villager ? '#6a4626' : '#5a3a1e'; o.beginPath(); o.arc(x, y - 25 * big, 4.6 * big, 0, 7); o.fill(); o.fillStyle = shade(skin, -0.15); o.fillRect(x - 2, y - 21.5 * big, 4, 1.5); }
  if (orc) { if (!back) { o.fillStyle = '#f4ecd0'; o.fillRect(x - 3, y - 23 * big, 1.5, 2.5); o.fillRect(x + 2, y - 23 * big, 1.5, 2.5); o.fillStyle = '#ff3010'; o.fillRect(x + 1, y - 26 * big, 1.5, 1.5); } }
  else if (villager) { o.fillStyle = '#7a5a2a'; o.beginPath(); o.ellipse(x, y - 28, 6.5, 2.5, 0, 0, 7); o.fill(); o.beginPath(); o.arc(x, y - 29, 3.5, Math.PI, 0); o.fill(); }
  else if (kind === 'hero') { o.fillStyle = '#4a2e16'; o.beginPath(); o.arc(x, y - 27, 4.8, Math.PI * 0.9, Math.PI * 2.1); o.fill(); }
  else if (kind === 'archer') { o.fillStyle = '#2e6a24'; o.beginPath(); o.arc(x, y - 26, 5, Math.PI, 0); o.fill(); }
  else if (kind === 'crossbow') { o.fillStyle = '#8a8e98'; o.beginPath(); o.ellipse(x, y - 28, 7.5, 2, 0, 0, 7); o.fill(); o.beginPath(); o.arc(x, y - 28, 4.6, Math.PI, 0); o.fill(); }
  else if (kind === 'halberd') { o.fillStyle = '#9ca0aa'; o.beginPath(); o.arc(x, y - 27, 4.8, Math.PI, 0); o.fill(); o.fillStyle = '#b02020'; o.fillRect(x - 1, y - 34, 2, 4); }
  else { o.fillStyle = '#9ca0aa'; o.beginPath(); o.arc(x, y - 27, 4.8, Math.PI, 0); o.fill(); }
  if (UA >= 2) { o.fillStyle = '#c81818'; o.beginPath(); o.moveTo(x - 1, y - 31); o.quadraticCurveTo(x - 6, y - 38, x - 9, y - 31); o.quadraticCurveTo(x - 5, y - 34, x + 1, y - 30); o.fill(); o.fillStyle = '#f0cc4a'; o.fillRect(x - 1.5, y - 32.5, 3, 2); }
  if (kind === 'gorbak') { o.fillStyle = '#e8dcb8'; for (const dx of [-7, 7]) { o.beginPath(); o.moveTo(x + dx, y - 22 * big); o.lineTo(x + dx * 1.5, y - 32 * big); o.lineTo(x + dx * 0.6, y - 22 * big); o.fill(); } }
  if (!back) weapons();
}

// Kees, de grijs-witte kat
function cat(o, x, y, frame) {
  const step = frame === 1 ? 1.5 : frame === 2 ? -1.5 : 0, tail = frame === 3 ? -0.6 : frame === 1 ? 0.3 : 0;
  o.fillStyle = '#6a6c72'; for (const [dx, s] of [[-5, 1], [-2, -1], [3, 1], [6, -1]]) o.fillRect(x + dx + step * s, y - 4, 1.8, 4);
  o.fillStyle = '#f2f0ea'; for (const dx of [-5, 6]) o.fillRect(x + dx + (dx < 0 ? step : -step), y - 1, 2, 1.2);
  const g = o.createLinearGradient(0, y - 10, 0, y - 3); g.addColorStop(0, '#9a9ca4'); g.addColorStop(1, '#6a6c72');
  o.fillStyle = g; o.beginPath(); o.ellipse(x, y - 6, 7.5, 3.6, 0, 0, 7); o.fill();
  o.fillStyle = '#f2f0ea'; o.beginPath(); o.ellipse(x + 2, y - 4.6, 4.5, 2, 0, 0, 7); o.fill(); // witte buik
  o.strokeStyle = '#7a7c84'; o.lineWidth = 2.2; o.lineCap = 'round'; o.beginPath(); o.moveTo(x - 7, y - 7); o.quadraticCurveTo(x - 12, y - 9 + tail * 6, x - 11, y - 15 + tail * 4); o.stroke();
  o.fillStyle = '#9a9ca4'; o.beginPath(); o.arc(x + 7, y - 10, 3.6, 0, 7); o.fill();
  o.fillStyle = '#f2f0ea'; o.beginPath(); o.ellipse(x + 8, y - 8.6, 2.2, 1.6, 0, 0, 7); o.fill();
  o.fillStyle = '#8a8c94'; for (const dx of [4.6, 8.6]) { o.beginPath(); o.moveTo(x + dx - 1.4, y - 12); o.lineTo(x + dx, y - 15.5); o.lineTo(x + dx + 1.6, y - 12); o.fill(); }
  o.fillStyle = '#7ac040'; o.fillRect(x + 6.6, y - 11, 1.2, 1.2); o.fillRect(x + 8.8, y - 11, 1.2, 1.2);
  o.fillStyle = '#e88a9a'; o.fillRect(x + 9.6, y - 9.4, 1, 0.8);
}

// Priester, broeder Anselm en de ork-shamaan: lange gewaden
function robed(o, x, y, kind, frame) {
  const leg = frame === 1 ? 1.5 : frame === 2 ? -1.5 : 0, atk = frame === 3;
  const orc = kind === 'shaman' || kind === 'zwartveer', big = orc ? 1.12 : 1, zv = kind === 'zwartveer';
  const robe = kind === 'anselm' ? '#ece4d4' : zv ? '#2a1a30' : orc ? '#5a2a22' : '#7a5a3a';
  const g = o.createLinearGradient(x - 8, 0, x + 8, 0); g.addColorStop(0, shade(robe, 0.15)); g.addColorStop(1, shade(robe, -0.35));
  o.fillStyle = g; o.beginPath(); o.moveTo(x - 5 * big, y - 21 * big); o.lineTo(x + 5 * big, y - 21 * big); o.lineTo(x + 8 * big + leg * 0.5, y); o.lineTo(x - 8 * big + leg * 0.5, y); o.fill();
  o.fillStyle = kind === 'anselm' ? '#d8b040' : orc ? '#c8b890' : '#c8a060'; o.fillRect(x - 6 * big, y - 13 * big, 12 * big, 1.6); // koord / riem
  if (kind === 'anselm') { o.fillStyle = '#d8b040'; o.fillRect(x - 1, y - 20, 2, 18); }
  if (orc) {
    o.fillStyle = '#4a3a2a'; o.beginPath(); o.ellipse(x, y - 21 * big, 8, 3, 0, 0, 7); o.fill(); // bontkraag
    o.fillStyle = '#6a9a34'; o.beginPath(); o.arc(x, y - 25 * big, 4.6 * big, 0, 7); o.fill();
    o.fillStyle = '#f4ecd0'; o.fillRect(x - 3, y - 23 * big, 1.5, 2.5); o.fillRect(x + 2, y - 23 * big, 1.5, 2.5);
    o.fillStyle = '#ff3010'; o.fillRect(x + 1, y - 26 * big, 1.5, 1.5);
    // veren
    for (const [dx, c] of zv ? [[-5, '#101010'], [-2, '#2a2a2a'], [2, '#101010'], [5, '#3a1a4a']] : [[-4, '#d84020'], [0, '#f0d060'], [4, '#2a2a2a']]) { o.strokeStyle = c; o.lineWidth = 2; o.beginPath(); o.moveTo(x + dx * 0.6, y - 29 * big); o.lineTo(x + dx, y - 37 * big); o.stroke(); }
  } else {
    o.fillStyle = '#e8b890'; o.beginPath(); o.arc(x, y - 25, 4.5, 0, 7); o.fill();
    o.fillStyle = shade(robe, -0.15); o.beginPath(); o.arc(x, y - 26, 5.4, Math.PI * 1.0, Math.PI * 2.0); o.fill(); // kap
    o.fillRect(x - 5.4, y - 26, 1.8, 5); o.fillRect(x + 3.6, y - 26, 1.8, 5);
  }
  // staf
  const sx = x + 9, top = atk ? y - 38 : y - 33;
  o.strokeStyle = orc ? '#4a3220' : '#8a6a3a'; o.lineWidth = 2; o.beginPath(); o.moveTo(sx, y); o.lineTo(sx, top); o.stroke();
  if (orc) {
    o.fillStyle = '#e8dcc0'; o.beginPath(); o.arc(sx, top - 3, 3.6, 0, 7); o.fill(); o.fillStyle = '#1a1a1a'; o.fillRect(sx - 2, top - 4, 1.5, 1.5); o.fillRect(sx + 0.5, top - 4, 1.5, 1.5);
    const gg = o.createRadialGradient(sx, top - 3, 0, sx, top - 3, atk ? 9 : 6); gg.addColorStop(0, zv ? 'rgba(220,160,255,0.9)' : 'rgba(160,255,240,0.8)'); gg.addColorStop(1, zv ? 'rgba(140,60,220,0)' : 'rgba(60,200,220,0)'); o.fillStyle = gg; o.beginPath(); o.arc(sx, top - 3, atk ? 9 : 6, 0, 7); o.fill();
  } else {
    const gg = o.createRadialGradient(sx, top - 2, 0, sx, top - 2, atk ? 8 : 5); gg.addColorStop(0, '#fffbe0'); gg.addColorStop(0.5, '#f0c850'); gg.addColorStop(1, 'rgba(240,200,80,0)');
    o.fillStyle = gg; o.beginPath(); o.arc(sx, top - 2, atk ? 8 : 5, 0, 7); o.fill();
  }
}

// Bergtrol en Krakgrom: grote, zware lijven met een knots
function brute(o, x, y, kind, frame) {
  const boss = kind === 'krakgrom', leg = frame === 1 ? 2 : frame === 2 ? -2 : 0, atk = frame === 3;
  const skin = boss ? '#7a7a5a' : '#6a7a8a';
  o.fillStyle = shade(skin, -0.25); o.fillRect(x - 6 + leg, y - 11, 5, 11); o.fillRect(x + 1 - leg, y - 11, 5, 11);
  const g = o.createLinearGradient(x - 10, 0, x + 10, 0); g.addColorStop(0, shade(skin, 0.15)); g.addColorStop(1, shade(skin, -0.35));
  o.fillStyle = g; o.beginPath(); o.ellipse(x, y - 20, 10, 11, 0, 0, 7); o.fill();
  o.fillStyle = boss ? '#3a2a1a' : '#5a4a2a'; o.fillRect(x - 9, y - 13, 18, 5);
  o.fillStyle = skin; o.beginPath(); o.arc(x + 2, y - 32, 5, 0, 7); o.fill();
  o.fillStyle = '#f4ecd0'; o.fillRect(x, y - 30, 1.5, 2.5); o.fillRect(x + 4, y - 30, 1.5, 2.5); o.fillStyle = '#ffd030'; o.fillRect(x + 3, y - 34, 1.5, 1.5);
  if (boss) { o.fillStyle = '#e8dcc0'; o.beginPath(); o.arc(x + 2, y - 35, 5.5, Math.PI, 0); o.fill(); o.fillStyle = '#1a1a1a'; o.fillRect(x - 1, y - 37, 2, 2); o.fillRect(x + 3, y - 37, 2, 2); }
  const a = atk ? 1.3 : 0.15, hx = x + 9, hy = y - 22, len = boss ? 22 : 18, ex = hx + Math.sin(a) * len, ey = hy - Math.cos(a) * len;
  o.strokeStyle = '#5a3a1a'; o.lineWidth = boss ? 5 : 4; o.beginPath(); o.moveTo(hx, hy); o.lineTo(ex, ey); o.stroke();
  o.fillStyle = '#4a3220'; o.beginPath(); o.ellipse(ex, ey, boss ? 6 : 5, boss ? 8 : 6, a, 0, 7); o.fill();
  if (boss) { o.fillStyle = '#c8ccd4'; for (let i = 0; i < 5; i++) { const b = i * 1.25; o.fillRect(ex + Math.cos(b) * 6 - 1, ey + Math.sin(b) * 7 - 1, 2.5, 2.5); } }
}

// Stormram van de orks
function ramArt(o, x, y, frame) {
  const roll = frame === 1 ? 0.4 : frame === 2 ? -0.4 : 0, hit = frame === 3 ? 5 : 0;
  for (const wx of [-12, 0, 12]) { o.fillStyle = '#3a2410'; o.beginPath(); o.arc(x + wx, y - 4, 4.5, 0, 7); o.fill(); o.strokeStyle = '#7a5a34'; o.lineWidth = 1; o.beginPath(); o.moveTo(x + wx + Math.cos(roll) * 4, y - 4 + Math.sin(roll) * 4); o.lineTo(x + wx - Math.cos(roll) * 4, y - 4 - Math.sin(roll) * 4); o.stroke(); }
  o.fillStyle = '#5a3a1c'; o.fillRect(x - 18, y - 12, 36, 6);
  o.fillStyle = '#6e4e30'; o.beginPath(); o.moveTo(x - 18, y - 12); o.lineTo(x - 10, y - 26); o.lineTo(x + 10, y - 26); o.lineTo(x + 18, y - 12); o.fill();
  o.strokeStyle = '#3a2414'; o.lineWidth = 1; for (let i = -14; i <= 14; i += 5) { o.beginPath(); o.moveTo(x + i, y - 12); o.lineTo(x + i * 0.6, y - 26); o.stroke(); }
  o.fillStyle = '#4a3220'; o.fillRect(x - 8 + hit, y - 18, 30, 6); o.fillStyle = '#5a5e68'; o.beginPath(); o.arc(x + 22 + hit, y - 15, 5, 0, 7); o.fill();
  o.fillStyle = '#b0281c'; o.fillRect(x - 6, y - 30, 3, 6); o.beginPath(); o.moveTo(x - 3, y - 30); o.lineTo(x + 6, y - 28); o.lineTo(x - 3, y - 25); o.fill();
}

// De blijde: een houten werpmachine op wielen
function siege(o, x, y, frame) {
  const roll = frame === 1 ? 0.4 : frame === 2 ? -0.4 : 0;
  o.fillStyle = '#5a3a1c'; o.fillRect(x - 16, y - 10, 32, 5);
  for (const wx of [-11, 11]) { o.fillStyle = '#3a2410'; o.beginPath(); o.arc(x + wx, y - 4, 5, 0, 7); o.fill(); o.strokeStyle = '#8a6a3a'; o.lineWidth = 1; o.beginPath(); o.moveTo(x + wx + Math.cos(roll) * 5, y - 4 + Math.sin(roll) * 5); o.lineTo(x + wx - Math.cos(roll) * 5, y - 4 - Math.sin(roll) * 5); o.stroke(); }
  o.strokeStyle = '#6a4424'; o.lineWidth = 3; o.beginPath(); o.moveTo(x - 8, y - 9); o.lineTo(x, y - 26); o.lineTo(x + 8, y - 9); o.stroke();
  const a = frame === 3 ? -1.1 : 0.9, px = x, py = y - 24;
  o.strokeStyle = '#7a5230'; o.lineWidth = 3; o.beginPath(); o.moveTo(px - Math.cos(a) * 8, py + Math.sin(a) * 8); o.lineTo(px + Math.cos(a) * 20, py - Math.sin(a) * 20); o.stroke();
  const ex = px + Math.cos(a) * 20, ey = py - Math.sin(a) * 20;
  o.fillStyle = '#4a3a2a'; o.beginPath(); o.arc(ex, ey, 3.5, 0, 7); o.fill();
  if (frame !== 3) { o.fillStyle = '#8a8274'; o.beginPath(); o.arc(ex, ey - 2, 3, 0, 7); o.fill(); }
  o.fillStyle = '#4a4a52'; o.fillRect(px - Math.cos(a) * 8 - 4, py + Math.sin(a) * 8, 8, 7); // contragewicht
  o.fillStyle = TEAM.human; o.fillRect(x - 15, y - 12, 5, 3);
}

// Vrienden van heer Bommel: eigen silhouet per held
function friend(o, x, y, kind, frame) {
  const leg = frame === 1 ? 2 : frame === 2 ? -2 : 0, atk = frame === 3;
  const skin = '#e8b890';
  const big = kind === 'wilbo' ? 1.15 : kind === 'knekkenbreut' ? 1.08 : 1;
  const torso = (c, w = 12, h = 13) => { const g = o.createLinearGradient(x - 6, 0, x + 6, 0); g.addColorStop(0, shade(c, 0.18)); g.addColorStop(1, shade(c, -0.32)); o.fillStyle = g; o.beginPath(); o.roundRect(x - w / 2 * big, y - 21 * big, w * big, h * big, 3); o.fill(); };
  const head = () => { o.fillStyle = skin; o.beginPath(); o.arc(x, y - 25 * big, 4.5 * big, 0, 7); o.fill(); };
  o.lineCap = 'round';
  if (kind === 'knekkenbreut') {
    // stevige gevechtsschoenen
    o.fillStyle = '#3a4a2a'; o.fillRect(x - 4 * big + leg, y - 9 * big, 3, 9 * big); o.fillRect(x + 1 * big - leg, y - 9 * big, 3, 9 * big);
    o.fillStyle = '#5a3418'; o.fillRect(x - 5 * big + leg, y - 3, 5, 3); o.fillRect(x + 1 * big - leg, y - 3, 5, 3);
    o.fillStyle = '#e0c060'; o.fillRect(x - 4 * big + leg, y - 4, 4, 1); o.fillRect(x + 1 * big - leg, y - 4, 4, 1);
    torso('#4e6a32');
    o.fillStyle = '#6a4424'; o.fillRect(x - 6 * big, y - 13 * big, 12 * big, 2);
    head();
    o.fillStyle = 'rgba(255,255,255,0.45)'; o.beginPath(); o.arc(x - 1.5, y - 28 * big, 1.6, 0, 7); o.fill(); // kale glans
    o.fillStyle = '#e8c860'; o.beginPath(); o.moveTo(x - 4, y - 25 * big); o.lineTo(x + 4, y - 25 * big); o.lineTo(x + 2, y - 19 * big); o.lineTo(x - 2, y - 19 * big); o.fill(); // baard
    o.fillStyle = '#8ad0ff'; o.fillRect(x - 2.5, y - 27 * big, 1.5, 1.2); o.fillRect(x + 1.2, y - 27 * big, 1.5, 1.2);
    // groot zwaard over de schouder of in de slag
    const a = atk ? 1.5 : -0.25, hx = x + 6, hy = y - 15 * big, len = 26;
    o.strokeStyle = '#d8dce4'; o.lineWidth = 3.5; o.beginPath(); o.moveTo(hx, hy); o.lineTo(hx + Math.sin(a) * len, hy - Math.cos(a) * len); o.stroke();
    o.strokeStyle = '#f0cc4a'; o.lineWidth = 2; o.beginPath(); o.moveTo(hx - Math.cos(a) * 4, hy - Math.sin(a) * 4); o.lineTo(hx + Math.cos(a) * 4, hy + Math.sin(a) * 4); o.stroke();
  } else if (kind === 'arend') {
    o.fillStyle = '#26262e'; o.fillRect(x - 4 + leg, y - 9, 3, 9); o.fillRect(x + 1 - leg, y - 9, 3, 9);
    // mantel
    o.fillStyle = '#1e2028'; o.beginPath(); o.moveTo(x - 7, y - 21); o.lineTo(x + 7, y - 21); o.lineTo(x + 9, y - 6); o.lineTo(x - 9, y - 6); o.fill();
    torso('#3a3c48', 10, 12);
    o.fillStyle = '#8a1c1c'; o.fillRect(x - 5, y - 14, 10, 1.5);
    head();
    // kap en masker
    o.fillStyle = '#26282f'; o.beginPath(); o.moveTo(x - 6, y - 22); o.lineTo(x, y - 33); o.lineTo(x + 6, y - 22); o.lineTo(x + 4, y - 27); o.lineTo(x - 4, y - 27); o.fill();
    o.fillStyle = '#1a1a20'; o.fillRect(x - 4, y - 24, 8, 3);
    o.fillStyle = '#ffe080'; o.fillRect(x - 3, y - 27, 1.5, 1); o.fillRect(x + 1.5, y - 27, 1.5, 1);
    // dolken
    const a = atk ? 1.6 : 0.6;
    o.strokeStyle = '#e8ecf4'; o.lineWidth = 1.8; o.beginPath(); o.moveTo(x + 6, y - 14); o.lineTo(x + 6 + Math.sin(a) * 8, y - 14 - Math.cos(a) * 8); o.stroke();
    o.beginPath(); o.moveTo(x - 6, y - 14); o.lineTo(x - 9, y - 20); o.stroke();
  } else if (kind === 'professor') {
    // lange mantel tot op de grond
    const g = o.createLinearGradient(x - 8, 0, x + 8, 0); g.addColorStop(0, '#5a4ab0'); g.addColorStop(1, '#2a1e60');
    o.fillStyle = g; o.beginPath(); o.moveTo(x - 5, y - 21); o.lineTo(x + 5, y - 21); o.lineTo(x + 8 + leg * 0.5, y); o.lineTo(x - 8 + leg * 0.5, y); o.fill();
    o.fillStyle = '#e0c060'; o.fillRect(x - 8, y - 2, 16, 1.5);
    o.fillStyle = '#c8a040'; o.fillRect(x - 5, y - 15, 10, 1.5);
    head();
    o.fillStyle = '#f0f0f0'; o.beginPath(); o.moveTo(x - 4, y - 24); o.lineTo(x + 4, y - 24); o.lineTo(x, y - 14); o.fill(); // lange witte baard
    o.fillStyle = '#20202a'; o.fillRect(x - 3.5, y - 27, 3, 2); o.fillRect(x + 0.5, y - 27, 3, 2); o.fillRect(x - 0.5, y - 26.5, 1, 0.8); // brilletje
    // punthoed
    o.fillStyle = '#3a2c8a'; o.beginPath(); o.ellipse(x, y - 29, 8, 2.2, 0, 0, 7); o.fill();
    o.beginPath(); o.moveTo(x - 5, y - 29); o.lineTo(x + 3, y - 43); o.lineTo(x + 5, y - 29); o.fill();
    o.fillStyle = '#f0d060'; o.fillRect(x, y - 35, 2, 2);
    // staf met bol
    const sx = x + 9, top = atk ? y - 40 : y - 34;
    o.strokeStyle = '#6a4424'; o.lineWidth = 2; o.beginPath(); o.moveTo(sx, y); o.lineTo(sx, top); o.stroke();
    const gg = o.createRadialGradient(sx, top - 2, 0, sx, top - 2, atk ? 7 : 4); gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.4, '#c0a0ff'); gg.addColorStop(1, 'rgba(120,80,255,0)');
    o.fillStyle = gg; o.beginPath(); o.arc(sx, top - 2, atk ? 7 : 4, 0, 7); o.fill();
  } else if (kind === 'wilbo') {
    o.fillStyle = '#e8e0d0'; o.fillRect(x - 4 * big + leg, y - 9 * big, 3.5, 9 * big); o.fillRect(x + 1 * big - leg, y - 9 * big, 3.5, 9 * big);
    o.fillStyle = '#c89040'; o.fillRect(x - 5 * big + leg, y - 2, 5, 2); o.fillRect(x + 1 * big - leg, y - 2, 5, 2);
    torso('#38b0a8', 14, 13);
    o.fillStyle = '#f0cc4a'; o.fillRect(x - 7 * big, y - 12 * big, 14 * big, 1.5);
    head();
    o.fillStyle = '#2a1a10'; o.beginPath(); o.arc(x, y - 27 * big, 4.8, Math.PI * 0.95, Math.PI * 2.05); o.fill(); // kuif
    o.fillStyle = '#1a1a1a'; o.fillRect(x - 4, y - 27 * big, 8, 2); // zonnebril
    o.fillStyle = '#ff9ac8'; o.beginPath(); o.ellipse(x, y - 21 * big, 7, 2.5, 0, 0, 7); o.fill(); // roze sjaal
    o.fillRect(x + 3, y - 21 * big, 3, 9);
    // gouden kromzwaard
    const a = atk ? 1.4 : 0.3, hx = x + 8 * big, hy = y - 14 * big;
    o.strokeStyle = '#f0d060'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(hx, hy);
    o.quadraticCurveTo(hx + Math.sin(a) * 10 + 4, hy - Math.cos(a) * 10, hx + Math.sin(a + 0.3) * 17, hy - Math.cos(a + 0.3) * 17); o.stroke();
  }
}

function mount(o, x, y, kind, team, frame, up = null) {
  if (kind === 'camel') return camel(o, x, y, frame);
  if (kind === 'karavaan') return packCamel(o, x, y, frame);
  if (kind === 'koen') {
    o.fillStyle = shade('#7a4a2a', -0.2); const leg = frame === 1 ? 2 : frame === 2 ? -2 : 0;
    for (const [dx, s] of [[-10, 1], [-6, -1], [6, 1], [10, -1]]) o.fillRect(x + dx + leg * s, y - 10, 3, 10);
    const g = o.createLinearGradient(0, y - 22, 0, y - 8); g.addColorStop(0, '#8a5a32'); g.addColorStop(1, '#4a2a14');
    o.fillStyle = g; o.beginPath(); o.ellipse(x, y - 14, 14, 6.5, 0, 0, 7); o.fill();
    o.beginPath(); o.moveTo(x + 9, y - 17); o.lineTo(x + 14, y - 28); o.lineTo(x + 19, y - 25); o.lineTo(x + 13, y - 14); o.fill(); // hals naar voren
    o.beginPath(); o.ellipse(x + 18, y - 26, 4.5, 2.6, 0.3, 0, 7); o.fill();
    o.fillStyle = '#2a1a10'; o.fillRect(x + 11, y - 29, 3, 8); // manen
    // groen-wit dekkleed van Aalten
    o.fillStyle = '#f0f0e8'; o.fillRect(x - 9, y - 17, 18, 6); o.fillStyle = '#2e8a3a'; o.fillRect(x - 9, y - 17, 6, 6); o.fillRect(x + 3, y - 17, 6, 6);
    o.save();
    const rx = x - 1, ry = y - 14;
    o.fillStyle = '#3a2a1a'; o.fillRect(rx - 3, ry - 9, 3, 9);
    const tg = o.createLinearGradient(rx - 6, 0, rx + 6, 0); tg.addColorStop(0, '#4a9a4a'); tg.addColorStop(1, '#1e5a24');
    o.fillStyle = tg; o.beginPath(); o.roundRect(rx - 6, ry - 21, 12, 13, 3); o.fill();
    o.fillStyle = '#f0f0e8'; o.fillRect(rx - 1, ry - 21, 2, 13);
    o.fillStyle = '#e8b890'; o.beginPath(); o.arc(rx, ry - 25, 4.5, 0, 7); o.fill();
    o.fillStyle = '#6a6a5a'; o.beginPath(); o.arc(rx, ry - 26.5, 5, Math.PI, 0); o.fill(); o.fillRect(rx - 6, ry - 27, 12, 1.5); // helm
    const a = frame === 3 ? 0.9 : -0.4;
    o.strokeStyle = '#d8dce4'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(rx + 6, ry - 15); o.lineTo(rx + 6 + Math.sin(a) * 17, ry - 15 - Math.cos(a) * 17); o.stroke();
    // vaantje op de rug
    o.strokeStyle = '#5a3a1a'; o.lineWidth = 1.5; o.beginPath(); o.moveTo(rx - 5, ry - 12); o.lineTo(rx - 5, ry - 40); o.stroke();
    o.fillStyle = '#2e8a3a'; o.beginPath(); o.moveTo(rx - 5, ry - 40); o.lineTo(rx - 16, ry - 36); o.lineTo(rx - 5, ry - 32); o.fill();
    o.fillStyle = '#f0f0e8'; o.beginPath(); o.moveTo(rx - 5, ry - 37); o.lineTo(rx - 11, ry - 36); o.lineTo(rx - 5, ry - 35); o.fill();
    o.restore();
    return;
  }
  const wolf = kind === 'wolf' || kind === 'huilbek', hb = kind === 'huilbek' ? '#d8d8dc' : wolf ? '#6a6460' : kind === 'hero' ? '#3a2a20' : '#e8e0d0';
  const leg = frame === 1 ? 2 : frame === 2 ? -2 : 0;
  o.fillStyle = shade(hb, -0.2); for (const [dx, s] of [[-10, 1], [-6, -1], [6, 1], [10, -1]]) o.fillRect(x + dx + leg * s, y - 10, 3, 10);
  const g = o.createLinearGradient(0, y - 22, 0, y - 8); g.addColorStop(0, shade(hb, 0.1)); g.addColorStop(1, shade(hb, -0.3));
  o.fillStyle = g; o.beginPath(); o.ellipse(x, y - 14, 14, 6.5, 0, 0, 7); o.fill();
  o.beginPath(); o.ellipse(x + 13, y - 20, 4, 6, 0.5, 0, 7); o.fill();
  if (wolf) { o.fillStyle = kind === 'huilbek' ? '#a8a8b0' : '#4a4440'; o.beginPath(); o.moveTo(x + 13, y - 26); o.lineTo(x + 11, y - 31); o.lineTo(x + 16, y - 27); o.fill(); }
  if (kind === 'knight' && up && up.a >= 1) { o.fillStyle = '#9aa2b0'; o.beginPath(); o.ellipse(x + 13, y - 21, 4.2, 4, 0.5, 0, 7); o.fill(); }
  if (kind === 'knight' && up && up.a >= 2) { o.fillStyle = '#c8d0dc'; o.fillRect(x - 12, y - 13, 24, 3); o.fillStyle = '#f0cc4a'; o.fillRect(x - 12, y - 10.5, 24, 1); }
  if (kind === 'huilbek') { o.fillStyle = '#ff3020'; o.fillRect(x + 14, y - 22, 2, 1.5); o.fillStyle = '#5a1a14'; o.fillRect(x - 9, y - 17, 18, 5); }
  else { o.fillStyle = kind === 'hero' ? '#b02020' : TEAM[team]; o.fillRect(x - 9, y - 17, 18, 6); o.fillStyle = '#f0cc4a'; o.fillRect(x - 9, y - 12, 18, 1.5); }
  // ruiter
  const rk = kind === 'huilbek' ? 'huilrider' : wolf ? 'grunt' : kind === 'hero' ? 'hero' : 'footman';
  o.save(); figure(o, x - 1, y - 14, rk, team, frame === 3 ? 3 : 0, null, kind === 'knight' ? { a: up ? up.a : 0, w: 0 } : kind === 'hero' ? up : null); o.restore();
  if (kind === 'knight') { const W = up ? up.w : 0; o.strokeStyle = W >= 2 ? '#e0b030' : W >= 1 ? '#e8d8b0' : '#c8a060'; o.lineWidth = 2 + W * 0.5; if (W >= 2) { o.save(); o.shadowColor = '#ffd060'; o.shadowBlur = 6; } const a = frame === 3 ? 1.2 : 0.75; o.beginPath(); o.moveTo(x - 4, y - 24); o.lineTo(x - 4 + Math.sin(a) * 30, y - 24 - Math.cos(a) * 30); o.stroke(); if (W >= 2) o.restore(); }
}

function camel(o, x, y, frame) {
  const leg = frame === 1 ? 2.5 : frame === 2 ? -2.5 : 0, hb = '#c89a58';
  o.fillStyle = shade(hb, -0.25); for (const [dx, s] of [[-10, 1], [-6, -1], [6, 1], [10, -1]]) o.fillRect(x + dx + leg * s, y - 14, 2.5, 14);
  const g = o.createLinearGradient(0, y - 26, 0, y - 12); g.addColorStop(0, shade(hb, 0.15)); g.addColorStop(1, shade(hb, -0.3));
  o.fillStyle = g; o.beginPath(); o.ellipse(x, y - 17, 13, 6, 0, 0, 7); o.fill();
  o.beginPath(); o.ellipse(x - 2, y - 23, 7, 5, 0, 0, 7); o.fill(); // bult
  o.beginPath(); o.moveTo(x + 9, y - 20); o.quadraticCurveTo(x + 18, y - 18, x + 16, y - 32); o.lineTo(x + 20, y - 32); o.quadraticCurveTo(x + 22, y - 16, x + 12, y - 14); o.fill(); // hals
  o.beginPath(); o.ellipse(x + 20, y - 32, 4.5, 2.4, 0.2, 0, 7); o.fill();
  o.fillStyle = '#e0603a'; o.fillRect(x - 8, y - 22, 14, 4); o.fillStyle = '#38b0a8'; o.fillRect(x - 8, y - 19, 14, 1.5);
  // ruiter met tulband
  const rx = x - 2, ry = y - 22;
  const tg = o.createLinearGradient(rx - 5, 0, rx + 5, 0); tg.addColorStop(0, '#f4ece0'); tg.addColorStop(1, '#b8ae9e');
  o.fillStyle = tg; o.beginPath(); o.roundRect(rx - 5, ry - 13, 10, 11, 3); o.fill();
  o.fillStyle = TEAM.human; o.fillRect(rx - 5, ry - 6, 10, 2);
  o.fillStyle = '#c89068'; o.beginPath(); o.arc(rx, ry - 17, 4, 0, 7); o.fill();
  o.fillStyle = '#f8f4ec'; o.beginPath(); o.ellipse(rx, ry - 20, 5.5, 3.5, 0, 0, 7); o.fill(); o.fillStyle = '#e0603a'; o.fillRect(rx - 1, ry - 23, 2, 2);
  const a = frame === 3 ? 1.4 : 0.2;
  o.strokeStyle = '#e8ecf4'; o.lineWidth = 2; o.beginPath(); o.moveTo(rx + 5, ry - 8);
  o.quadraticCurveTo(rx + 5 + Math.sin(a) * 8 + 3, ry - 8 - Math.cos(a) * 8, rx + 5 + Math.sin(a + 0.3) * 14, ry - 8 - Math.cos(a + 0.3) * 14); o.stroke();
}

// een paar verloren schoenen op de grond, met een glinstering
function shoes(o, x, y) {
  const boot = (bx, by, c, flip) => {
    o.save(); o.translate(bx, by); o.scale(flip, 1);
    o.fillStyle = shade(c, -0.25); o.beginPath(); o.moveTo(-3, -11); o.lineTo(3, -11); o.lineTo(3, -3); o.lineTo(9, -2); o.quadraticCurveTo(11, 1, 8, 2); o.lineTo(-4, 2); o.closePath(); o.fill();
    o.fillStyle = c; o.beginPath(); o.moveTo(-3, -11); o.lineTo(2, -11); o.lineTo(2, -4); o.lineTo(8, -2); o.lineTo(-3, -1); o.closePath(); o.fill();
    o.fillStyle = '#2a1a0a'; o.fillRect(-4, 0, 13, 2.5);
    o.strokeStyle = '#f0e0b0'; o.lineWidth = 0.8; for (let i = 0; i < 3; i++) { o.beginPath(); o.moveTo(-2, -9 + i * 2.5); o.lineTo(2, -8 + i * 2.5); o.stroke(); }
    o.restore();
  };
  boot(x - 5, y - 2, '#8a4a1e', 1); boot(x + 4, y, '#9a5626', 1);
  o.fillStyle = '#fff6c0'; for (const [dx, dy, r] of [[8, -16, 2.2], [-9, -12, 1.5], [2, -20, 1.4]]) { o.beginPath(); o.moveTo(x + dx, y + dy - r * 2); o.lineTo(x + dx + r * 0.6, y + dy); o.lineTo(x + dx, y + dy + r * 2); o.lineTo(x + dx - r * 0.6, y + dy); o.fill(); o.beginPath(); o.moveTo(x + dx - r * 2, y + dy); o.lineTo(x + dx, y + dy - r * 0.6); o.lineTo(x + dx + r * 2, y + dy); o.lineTo(x + dx, y + dy + r * 0.6); o.fill(); }
}

// vuurschaal op een stenen sokkel met een rune (zon, water, wolf, hart)
function bowl(o, x, y, rune, lit) {
  const g = o.createLinearGradient(x - 9, 0, x + 9, 0); g.addColorStop(0, '#6a6a72'); g.addColorStop(0.5, '#9a9aa2'); g.addColorStop(1, '#55555c');
  o.fillStyle = g; o.beginPath(); o.moveTo(x - 7, y); o.lineTo(x - 5, y - 16); o.lineTo(x + 5, y - 16); o.lineTo(x + 7, y); o.closePath(); o.fill();
  o.fillStyle = '#4a4a52'; o.beginPath(); o.ellipse(x, y, 9, 3.5, 0, 0, 7); o.fill();
  // de schaal
  o.fillStyle = '#3a3a40'; o.beginPath(); o.ellipse(x, y - 18, 11, 4, 0, 0, 7); o.fill();
  o.fillStyle = '#5a5a62'; o.beginPath(); o.moveTo(x - 11, y - 18); o.quadraticCurveTo(x, y - 8, x + 11, y - 18); o.fill();
  o.fillStyle = lit ? '#ffb040' : '#2a2a2e'; o.beginPath(); o.ellipse(x, y - 19, 8, 2.6, 0, 0, 7); o.fill();
  // rune op de sokkel
  const c = lit ? '#ffd870' : '#c8b0ff'; o.strokeStyle = c; o.fillStyle = c; o.lineWidth = 1.2;
  const ry = y - 8;
  if (rune === 'zon') { o.beginPath(); o.arc(x, ry, 2.2, 0, 7); o.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; o.beginPath(); o.moveTo(x + Math.cos(a) * 3, ry + Math.sin(a) * 3); o.lineTo(x + Math.cos(a) * 4.6, ry + Math.sin(a) * 4.6); o.stroke(); } }
  else if (rune === 'water') { for (const dy of [-2, 1.5]) { o.beginPath(); o.moveTo(x - 4, ry + dy); o.quadraticCurveTo(x - 2, ry + dy - 2, x, ry + dy); o.quadraticCurveTo(x + 2, ry + dy + 2, x + 4, ry + dy); o.stroke(); } }
  else if (rune === 'wolf') { o.beginPath(); o.moveTo(x - 4, ry - 4); o.lineTo(x - 2, ry - 1); o.lineTo(x + 2, ry - 1); o.lineTo(x + 4, ry - 4); o.lineTo(x + 3, ry + 1); o.lineTo(x, ry + 4); o.lineTo(x - 3, ry + 1); o.closePath(); o.stroke(); }
  else { o.beginPath(); o.moveTo(x, ry + 4); o.bezierCurveTo(x - 6, ry - 1, x - 3, ry - 5, x, ry - 2); o.bezierCurveTo(x + 3, ry - 5, x + 6, ry - 1, x, ry + 4); o.fill(); }
  if (lit) { o.fillStyle = 'rgba(255,170,60,0.25)'; o.beginPath(); o.ellipse(x, y - 18, 16, 8, 0, 0, 7); o.fill(); }
}
// Steenhart de golem: opgestapelde rotsblokken met gloeiende runen
function golem(o, x, y, frame) {
  const sw = frame === 1 ? 1.5 : frame === 2 ? -1.5 : 0, atk = frame === 3;
  const rock = (rx, ry, w, h, c) => { const g = o.createLinearGradient(rx - w, ry - h, rx + w, ry + h); g.addColorStop(0, shade(c, 0.2)); g.addColorStop(1, shade(c, -0.3)); o.fillStyle = g; o.beginPath(); o.ellipse(rx, ry, w, h, 0, 0, 7); o.fill(); };
  rock(x - 5 + sw, y - 5, 4.5, 5, '#7a7a80'); rock(x + 5 - sw, y - 5, 4.5, 5, '#7a7a80');
  rock(x, y - 20, 11, 10, '#8a8a90');
  rock(x - 12, y - (atk ? 30 : 20), 4.5, 7, '#7a7a82'); rock(x + 12, y - (atk ? 30 : 20), 4.5, 7, '#7a7a82');
  rock(x, y - 33, 6.5, 5.5, '#909098');
  o.fillStyle = '#5a8a3a'; o.beginPath(); o.ellipse(x - 4, y - 28, 4, 1.6, 0, 0, 7); o.fill(); o.beginPath(); o.ellipse(x + 7, y - 16, 3, 1.3, 0, 0, 7); o.fill();
  o.fillStyle = '#ff9a30'; o.fillRect(x - 3.5, y - 35, 2.2, 2); o.fillRect(x + 1.5, y - 35, 2.2, 2);
  o.strokeStyle = '#ffb040'; o.lineWidth = 1.2; o.beginPath(); o.moveTo(x - 3, y - 24); o.lineTo(x, y - 18); o.lineTo(x + 3, y - 24); o.moveTo(x, y - 18); o.lineTo(x, y - 13); o.stroke();
}

// krijgsplannen van Gorbak: een kist met een opgerolde kaart en een rood zegel
function plans(o, x, y) {
  o.fillStyle = '#5a3a1a'; o.beginPath(); o.roundRect(x - 10, y - 12, 20, 11, 2); o.fill();
  o.fillStyle = '#3a2410'; o.fillRect(x - 10, y - 8, 20, 1.5);
  o.fillStyle = '#e8d8a8'; o.beginPath(); o.roundRect(x - 12, y - 18, 24, 6, 3); o.fill();
  o.fillStyle = '#c8b480'; o.beginPath(); o.ellipse(x - 12, y - 15, 2, 3, 0, 0, 7); o.fill(); o.beginPath(); o.ellipse(x + 12, y - 15, 2, 3, 0, 0, 7); o.fill();
  o.fillStyle = '#b01a10'; o.beginPath(); o.arc(x + 2, y - 13, 2.6, 0, 7); o.fill();
  o.fillStyle = '#fff6c0'; o.beginPath(); o.arc(x + 9, y - 22, 1.4, 0, 7); o.fill();
}
// het kruitmagazijn: opgestapelde vaten met een lont
function powder(o, x, y) {
  const vat = (vx, vy) => {
    const g = o.createLinearGradient(vx - 6, 0, vx + 6, 0); g.addColorStop(0, '#5a3618'); g.addColorStop(0.5, '#9a6630'); g.addColorStop(1, '#4a2c12');
    o.fillStyle = g; o.beginPath(); o.roundRect(vx - 6, vy - 13, 12, 13, 3); o.fill();
    o.fillStyle = '#2a2a2a'; o.fillRect(vx - 6, vy - 10, 12, 1.5); o.fillRect(vx - 6, vy - 4, 12, 1.5);
    o.fillStyle = '#d8c8a0'; o.font = 'bold 6px sans-serif'; o.textAlign = 'center'; o.fillText('X', vx, vy - 5.5);
  };
  vat(x - 7, y); vat(x + 6, y + 1); vat(x, y - 11);
  o.strokeStyle = '#d8c090'; o.lineWidth = 1; o.beginPath(); o.moveTo(x + 2, y - 23); o.quadraticCurveTo(x + 10, y - 26, x + 12, y - 20); o.stroke();
}

// lastkameel van de karavaan: geen ruiter, wel kisten, tapijten en een zak goud
function packCamel(o, x, y, frame) {
  const leg = frame === 1 ? 2 : frame === 2 ? -2 : 0, hb = '#d0a464';
  o.fillStyle = shade(hb, -0.28); for (const [dx, s] of [[-10, 1], [-6, -1], [6, 1], [10, -1]]) o.fillRect(x + dx + leg * s, y - 14, 2.5, 14);
  const g = o.createLinearGradient(0, y - 26, 0, y - 12); g.addColorStop(0, shade(hb, 0.15)); g.addColorStop(1, shade(hb, -0.3));
  o.fillStyle = g; o.beginPath(); o.ellipse(x, y - 17, 13, 6, 0, 0, 7); o.fill();
  o.beginPath(); o.moveTo(x + 9, y - 20); o.quadraticCurveTo(x + 18, y - 18, x + 16, y - 31); o.lineTo(x + 20, y - 31); o.quadraticCurveTo(x + 22, y - 16, x + 12, y - 14); o.fill();
  o.beginPath(); o.ellipse(x + 20, y - 31, 4.5, 2.4, 0.2, 0, 7); o.fill();
  o.fillStyle = '#2a1a0a'; o.fillRect(x + 21, y - 32, 1.5, 1.5);
  // halster met belletje
  o.strokeStyle = '#b02a1e'; o.lineWidth = 1.2; o.beginPath(); o.moveTo(x + 17, y - 30); o.lineTo(x + 23, y - 30); o.stroke();
  o.fillStyle = '#f0cc4a'; o.beginPath(); o.arc(x + 16, y - 25, 1.8, 0, 7); o.fill();
  // opgerold tapijt dwars over de rug
  o.fillStyle = '#a02838'; o.beginPath(); o.roundRect(x - 13, y - 27, 24, 6, 3); o.fill();
  o.fillStyle = '#f0cc4a'; for (let i = -10; i < 10; i += 4) o.fillRect(x + i, y - 27, 1.5, 6);
  o.fillStyle = '#38b0a8'; o.beginPath(); o.ellipse(x - 13, y - 24, 2, 3, 0, 0, 7); o.fill();
  // kist en zak goud aan de flanken
  o.fillStyle = '#7a4a22'; o.beginPath(); o.roundRect(x - 11, y - 22, 9, 8, 1.5); o.fill();
  o.fillStyle = '#e0b040'; o.fillRect(x - 11, y - 19, 9, 1.5); o.fillRect(x - 7.5, y - 22, 1.5, 8);
  o.fillStyle = '#b89060'; o.beginPath(); o.ellipse(x + 4, y - 18, 5, 4.5, 0, 0, 7); o.fill();
  o.fillStyle = '#ffd860'; o.beginPath(); o.arc(x + 4, y - 22, 2.4, 0, 7); o.fill(); o.fillStyle = '#fff4b0'; o.fillRect(x + 3, y - 23, 1, 1);
  // blauw kleedje met teamkleur
  o.fillStyle = TEAM.human; o.fillRect(x - 3, y - 15, 10, 2);
}

export const UNITS_ART = {};
const MOUNTED = ['knight', 'wolf', 'hero', 'koen', 'camel', 'huilbek', 'karavaan'], FRIENDS = ['knekkenbreut', 'arend', 'professor', 'wilbo'], ROBED = ['priest', 'anselm', 'shaman', 'zwartveer'];
function unitCanvas(kind, team, frame, carry, up = null, back = false) {
  const c = mk(80, 84), o = c.getContext('2d');
  o.save(); o.globalAlpha = 0.3; o.fillStyle = '#000'; o.beginPath(); o.ellipse(42, 66, MOUNTED.includes(kind) ? 16 : 10, 4, 0, 0, 7); o.fill(); o.restore();
  if (MOUNTED.includes(kind)) mount(o, 40, 66, kind, team, frame, up);
  else if (FRIENDS.includes(kind)) friend(o, 40, 66, kind, frame);
  else if (ROBED.includes(kind)) robed(o, 40, 66, kind, frame);
  else if (kind === 'catapult') siege(o, 40, 66, frame);
  else if (kind === 'orccatapult') {
    siege(o, 40, 66, frame);
    o.fillStyle = TEAM.orc; o.fillRect(24, 52, 7, 5);
    o.fillStyle = '#e8e0c8'; o.beginPath(); o.arc(33, 47, 2.6, 0, 7); o.fill(); o.fillStyle = '#2a1a0a'; o.fillRect(32, 46.5, 0.9, 0.9); o.fillRect(33.6, 46.5, 0.9, 0.9);
    o.strokeStyle = '#b8b8c0'; o.lineWidth = 1.2; for (const sx of [26, 30, 50, 54]) { o.beginPath(); o.moveTo(sx, 56); o.lineTo(sx - 2, 51); o.stroke(); }
  }
  else if (kind === 'steenhart') golem(o, 40, 66, frame);
  else if (kind === 'kees') cat(o, 40, 66, frame);
  else if (kind === 'troll' || kind === 'krakgrom') brute(o, 40, 66, kind, frame);
  else if (kind === 'ram') ramArt(o, 40, 66, frame);
  else if (kind === 'schoenen') shoes(o, 40, 62);
  else if (kind === 'plannen') plans(o, 40, 62);
  else if (kind === 'kruitstapel') powder(o, 40, 64);
  else figure(o, 40, 66, kind, team, frame, carry, up, back);
  return c;
}
// voetvolk heeft een rugaanzicht; dat wordt pas getekend als het voor het eerst nodig is
const BACK_KINDS = ['peasant', 'peon', 'footman', 'grunt', 'archer', 'spear', 'crossbow', 'halberd', 'berserker'];
function withBack(entry, kind, team, carry, up) {
  if (BACK_KINDS.includes(kind)) entry.makeBack = () => { const r = [0, 1, 2, 3].map(f => unitCanvas(kind, team, f, carry, up, true)); entry.backRight = r; entry.backLeft = r.map(flipped); };
  return entry;
}
function flipped(src) { const c = mk(src.width, src.height), o = c.getContext('2d'); o.translate(src.width, 0); o.scale(-1, 1); o.drawImage(src, 0, 0); return c; }

const UNIT_LIST = [['peasant', 'human'], ['footman', 'human'], ['archer', 'human'], ['knight', 'human'], ['hero', 'human'], ['knekkenbreut', 'human'], ['arend', 'human'], ['koen', 'human'], ['professor', 'human'], ['wilbo', 'human'], ['camel', 'human'], ['karavaan', 'human'], ['grijpgraag', 'orc'], ['sluipvoet', 'orc'], ['schoenen', 'neutral'], ['grauwoog', 'orc'], ['plannen', 'neutral'], ['kruitstapel', 'neutral'], ['orccatapult', 'orc'], ['bonkbaard', 'orc'], ['steenhart', 'orc'], ['priest', 'human'], ['anselm', 'human'], ['catapult', 'human'], ['shaman', 'orc'], ['crossbow', 'human'], ['halberd', 'human'], ['berserker', 'orc'], ['troll', 'orc'], ['ram', 'orc'], ['grutsnor', 'orc'], ['krakgrom', 'orc'], ['zwartveer', 'orc'], ['huilbek', 'orc'], ['ijzerbuik', 'orc'], ['kees', 'human'], ['peon', 'orc'], ['grunt', 'orc'], ['spear', 'orc'], ['wolf', 'orc'], ['gorbak', 'orc']];
function buildUnits() {
  for (const [kind, team] of UNIT_LIST) {
    const carries = kind === 'peasant' || kind === 'peon' ? [null, 'gold', 'wood'] : [null];
    for (const carry of carries) {
      const key = carry ? `${kind}_${carry}` : kind;
      const right = [0, 1, 2, 3].map(f => unitCanvas(kind, team, f, carry));
      UNITS_ART[key] = withBack({ right, left: right.map(flipped), ax: 40, ay: 66 }, kind, team, carry, null);
    }
  }
  // varianten met upgrades uit de smederij (pantser a, wapen w)
  for (const kind of ['footman', 'archer', 'crossbow', 'halberd', 'knight']) for (let a = 0; a <= 2; a++) for (let w = 0; w <= 2; w++) {
    if (!a && !w) continue;
    const right = [0, 1, 2, 3].map(f => unitCanvas(kind, 'human', f, null, { a, w }));
    UNITS_ART[`${kind}~${a}${w}`] = withBack({ right, left: right.map(flipped), ax: 40, ay: 66 }, kind, 'human', null, { a, w });
  }
  // heer Bommel met een ander wapen uit de wapenkast
  for (const weapon of ['zwaard', 'bijl']) { const right = [0, 1, 2, 3].map(f => unitCanvas('hero', 'human', f, null, { a: 0, w: 0, weapon })); UNITS_ART['hero~' + weapon] = { right, left: right.map(flipped), ax: 40, ay: 66 }; }
  // vuurschalen met hun rune, gedoofd en brandend
  for (const rune of ['zon', 'water', 'wolf', 'hart']) for (const lit of [0, 1]) {
    const c = mk(80, 84), o = c.getContext('2d'); bowl(o, 40, 64, rune, lit);
    UNITS_ART[`vuurschaal~${rune}${lit ? '~lit' : ''}`] = { right: [c, c, c, c], left: [c, c, c, c], ax: 40, ay: 66 };
  }
  UNITS_ART.vuurschaal = UNITS_ART['vuurschaal~hart'];
  // geestwolven: doorschijnende, blauw oplichtende wolfrijders
  const ghost = src => { const c = mk(src.width, src.height), o = c.getContext('2d'); o.globalAlpha = 0.78; o.drawImage(src, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(110,230,255,0.6)'; o.fillRect(0, 0, c.width, c.height); return c; };
  const w = UNITS_ART.wolf;
  UNITS_ART.spiritwolf = { right: w.right.map(ghost), left: w.left.map(ghost), ax: 40, ay: 66 };
}

// ======================================================================
// Iconen (40x40)
// ======================================================================
export const ICONS = {};
function icon(draw) { const c = mk(40, 40), o = c.getContext('2d'); o.lineCap = 'round'; o.lineJoin = 'round'; draw(o); return c; }
function buildIcons() {
  ICONS.move = icon(o => { o.fillStyle = '#58d048'; o.strokeStyle = '#1a3a10'; o.lineWidth = 2; path(o, [[20, 4], [34, 20], [25, 20], [25, 36], [15, 36], [15, 20], [6, 20]]); o.fill(); o.stroke(); });
  ICONS.stop = icon(o => { const g = o.createLinearGradient(0, 4, 0, 36); g.addColorStop(0, '#4a74d4'); g.addColorStop(1, '#1c3470'); o.fillStyle = g; path(o, [[6, 6], [34, 6], [34, 20], [20, 36], [6, 20]]); o.fill(); o.strokeStyle = '#f0cc4a'; o.lineWidth = 2.5; o.stroke(); o.fillStyle = '#f0cc4a'; o.fillRect(18, 9, 4, 22); o.fillRect(9, 16, 22, 4); });
  ICONS.attack = icon(o => { o.strokeStyle = '#e8ecf4'; o.lineWidth = 5; o.beginPath(); o.moveTo(9, 31); o.lineTo(32, 8); o.stroke(); o.strokeStyle = '#9ca0aa'; o.lineWidth = 1.5; o.beginPath(); o.moveTo(11, 29); o.lineTo(32, 8); o.stroke(); o.strokeStyle = '#f0cc4a'; o.lineWidth = 4; o.beginPath(); o.moveTo(6, 22); o.lineTo(17, 33); o.stroke(); o.strokeStyle = '#6a4424'; o.beginPath(); o.moveTo(9, 31); o.lineTo(4, 36); o.stroke(); });
  ICONS.gather = icon(o => { o.strokeStyle = '#7a5230'; o.lineWidth = 4; o.beginPath(); o.moveTo(10, 34); o.lineTo(26, 12); o.stroke(); o.strokeStyle = '#c8ccd4'; o.lineWidth = 4; o.beginPath(); o.arc(24, 16, 12, Math.PI * 1.05, Math.PI * 1.75); o.stroke(); const g = o.createRadialGradient(31, 30, 1, 31, 31, 7); g.addColorStop(0, '#fff6b0'); g.addColorStop(0.6, '#e0b030'); g.addColorStop(1, '#8a6010'); o.fillStyle = g; o.beginPath(); o.arc(31, 31, 6, 0, 7); o.fill(); });
  ICONS.build = icon(o => { o.strokeStyle = '#7a5230'; o.lineWidth = 4; o.beginPath(); o.moveTo(12, 34); o.lineTo(24, 16); o.stroke(); o.fillStyle = '#9ca0aa'; o.save(); o.translate(26, 12); o.rotate(0.6); o.fillRect(-10, -5, 20, 10); o.fillStyle = '#c8ccd4'; o.fillRect(-10, -5, 20, 3); o.restore(); });
  ICONS.cancel = icon(o => { o.strokeStyle = '#e04030'; o.lineWidth = 6; o.beginPath(); o.moveTo(9, 9); o.lineTo(31, 31); o.moveTo(31, 9); o.lineTo(9, 31); o.stroke(); });
  // vaardigheden
  const glow = (o, c) => { const g = o.createRadialGradient(20, 20, 2, 20, 20, 20); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(0, 0, 40, 40); };
  ICONS.beukslag = icon(o => { glow(o, 'rgba(255,220,120,0.6)'); o.strokeStyle = '#7a5230'; o.lineWidth = 4; o.beginPath(); o.moveTo(10, 34); o.lineTo(24, 14); o.stroke(); o.fillStyle = '#b8bcc6'; o.save(); o.translate(25, 12); o.rotate(0.6); o.fillRect(-9, -6, 18, 12); o.fillStyle = '#e0e4ec'; o.fillRect(-9, -6, 18, 3); o.restore(); o.strokeStyle = '#fff0a0'; o.lineWidth = 2; for (const [a, b, c, d] of [[4, 22, 9, 22], [6, 12, 10, 15], [30, 30, 35, 34]]) { o.beginPath(); o.moveTo(a, b); o.lineTo(c, d); o.stroke(); } });
  ICONS.schoenen = icon(o => { glow(o, 'rgba(120,200,255,0.5)'); o.fillStyle = '#6a3c18'; o.beginPath(); o.moveTo(10, 8); o.lineTo(20, 8); o.lineTo(21, 24); o.lineTo(34, 27); o.lineTo(34, 33); o.lineTo(8, 33); o.closePath(); o.fill(); o.fillStyle = '#2a1a0a'; o.fillRect(8, 31, 26, 3); o.strokeStyle = '#f0cc4a'; o.lineWidth = 1.5; for (let i = 0; i < 4; i++) { o.beginPath(); o.moveTo(12, 12 + i * 4); o.lineTo(19, 13 + i * 4); o.stroke(); } o.strokeStyle = '#a0e0ff'; o.lineWidth = 2; o.beginPath(); o.moveTo(2, 20); o.lineTo(7, 20); o.moveTo(1, 26); o.lineTo(6, 26); o.stroke(); });
  ICONS.rookbom = icon(o => {
    glow(o, 'rgba(200,200,220,0.35)');
    o.fillStyle = '#2a2a30'; o.beginPath(); o.arc(17, 25, 8, 0, 7); o.fill();
    o.strokeStyle = '#8a6a3a'; o.lineWidth = 2; o.beginPath(); o.moveTo(21, 18); o.quadraticCurveTo(24, 12, 28, 12); o.stroke();
    o.fillStyle = '#ffb040'; o.beginPath(); o.arc(29, 11, 2, 0, 7); o.fill();
    o.fillStyle = 'rgba(210,210,220,0.85)'; for (const [x, y, r] of [[26, 26, 6], [31, 21, 5], [11, 16, 5], [22, 31, 5]]) { o.beginPath(); o.arc(x, y, r, 0, 7); o.fill(); }
  });
  ICONS.verkenning = icon(o => { glow(o, 'rgba(255,230,140,0.4)'); o.fillStyle = '#f0ead8'; o.beginPath(); o.ellipse(20, 20, 16, 9, 0, 0, 7); o.fill(); o.fillStyle = '#4a7ac0'; o.beginPath(); o.arc(20, 20, 7, 0, 7); o.fill(); o.fillStyle = '#101018'; o.beginPath(); o.arc(20, 20, 3.5, 0, 7); o.fill(); o.fillStyle = '#fff'; o.fillRect(21, 16, 2, 2); o.strokeStyle = '#2a2a30'; o.lineWidth = 2; o.beginPath(); o.ellipse(20, 20, 16, 9, 0, 0, 7); o.stroke(); });
  ICONS.volgmij = icon(o => { glow(o, 'rgba(140,255,140,0.45)'); o.strokeStyle = '#5a3a1a'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(12, 36); o.lineTo(12, 5); o.stroke(); o.fillStyle = '#2e8a3a'; o.beginPath(); o.moveTo(12, 5); o.lineTo(34, 11); o.lineTo(12, 19); o.fill(); o.fillStyle = '#f0f0e8'; o.beginPath(); o.moveTo(12, 10); o.lineTo(24, 12); o.lineTo(12, 14); o.fill(); });
  ICONS.vuurbal = icon(o => { const g = o.createRadialGradient(22, 18, 1, 20, 20, 16); g.addColorStop(0, '#fffad0'); g.addColorStop(0.35, '#ffb030'); g.addColorStop(0.8, '#c02810'); g.addColorStop(1, 'rgba(120,20,0,0)'); o.fillStyle = g; o.beginPath(); o.arc(20, 20, 16, 0, 7); o.fill(); o.fillStyle = 'rgba(255,160,40,0.7)'; o.beginPath(); o.moveTo(8, 30); o.lineTo(2, 38); o.lineTo(14, 32); o.fill(); });
  ICONS.kamelen = icon(o => { glow(o, 'rgba(255,154,200,0.45)'); o.fillStyle = '#c89a58'; o.beginPath(); o.ellipse(18, 24, 11, 5, 0, 0, 7); o.fill(); o.beginPath(); o.ellipse(16, 18, 6, 5, 0, 0, 7); o.fill(); o.beginPath(); o.moveTo(26, 22); o.quadraticCurveTo(33, 20, 31, 10); o.lineTo(35, 10); o.quadraticCurveTo(37, 24, 28, 26); o.fill(); o.beginPath(); o.ellipse(34, 10, 4, 2.2, 0, 0, 7); o.fill(); o.fillRect(9, 26, 2.5, 10); o.fillRect(14, 26, 2.5, 10); o.fillRect(21, 26, 2.5, 10); o.fillRect(25, 26, 2.5, 10); o.fillStyle = '#ff9ac8'; o.fillRect(10, 20, 14, 3); });
  ICONS.heilig = icon(o => { glow(o, 'rgba(255,240,170,0.7)'); o.strokeStyle = '#fff6c8'; o.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; o.beginPath(); o.moveTo(20 + Math.cos(a) * 9, 20 + Math.sin(a) * 9); o.lineTo(20 + Math.cos(a) * 17, 20 + Math.sin(a) * 17); o.stroke(); } o.fillStyle = '#fff2b0'; o.beginPath(); o.arc(20, 20, 7, 0, 7); o.fill(); });
  ICONS.kruitvat = icon(o => { o.fillStyle = '#6a4424'; o.beginPath(); o.ellipse(19, 24, 11, 13, 0, 0, 7); o.fill(); o.strokeStyle = '#2a1a0a'; o.lineWidth = 2; for (const y of [16, 24, 32]) { o.beginPath(); o.ellipse(19, y, 10.5, 2.5, 0, 0, 7); o.stroke(); } o.strokeStyle = '#c8b890'; o.lineWidth = 1.5; o.beginPath(); o.moveTo(22, 11); o.quadraticCurveTo(28, 4, 32, 7); o.stroke(); o.fillStyle = '#ffd040'; o.beginPath(); o.arc(32, 7, 3, 0, 7); o.fill(); o.fillStyle = '#ff6020'; o.beginPath(); o.arc(32, 7, 1.5, 0, 7); o.fill(); });
  ICONS.up_melee = icon(o => { glow(o, 'rgba(120,200,255,0.35)'); o.strokeStyle = '#eef2fa'; o.lineWidth = 4; o.beginPath(); o.moveTo(10, 32); o.lineTo(31, 9); o.stroke(); o.strokeStyle = '#f0cc4a'; o.lineWidth = 3; o.beginPath(); o.moveTo(8, 23); o.lineTo(18, 33); o.stroke(); o.strokeStyle = '#6a4424'; o.beginPath(); o.moveTo(10, 32); o.lineTo(5, 37); o.stroke(); });
  ICONS.up_armor = icon(o => { const g = o.createLinearGradient(8, 0, 32, 0); g.addColorStop(0, '#f4f6fa'); g.addColorStop(1, '#6a7280'); o.fillStyle = g; o.beginPath(); o.moveTo(8, 7); o.lineTo(32, 7); o.lineTo(32, 20); o.quadraticCurveTo(30, 31, 20, 36); o.quadraticCurveTo(10, 31, 8, 20); o.closePath(); o.fill(); o.strokeStyle = '#f0cc4a'; o.lineWidth = 2; o.stroke(); o.beginPath(); o.moveTo(20, 9); o.lineTo(20, 33); o.stroke(); });
  ICONS.up_ranged = icon(o => { glow(o, 'rgba(255,220,120,0.3)'); o.strokeStyle = '#7a5230'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(8, 32); o.lineTo(30, 10); o.stroke(); o.fillStyle = '#e8ecf4'; o.beginPath(); o.moveTo(34, 6); o.lineTo(25, 10); o.lineTo(30, 15); o.fill(); o.fillStyle = '#c83020'; o.beginPath(); o.moveTo(8, 32); o.lineTo(5, 27); o.lineTo(11, 29); o.fill(); o.beginPath(); o.moveTo(8, 32); o.lineTo(13, 35); o.lineTo(11, 29); o.fill(); });
  ICONS.back = icon(o => { o.fillStyle = '#e0c070'; o.strokeStyle = '#4a3010'; o.lineWidth = 2; path(o, [[5, 20], [20, 6], [20, 14], [35, 14], [35, 26], [20, 26], [20, 34]]); o.fill(); o.stroke(); });
}

export function buildArt() {
  for (const [k, s] of Object.entries(SIZES)) BUILD[k] = buildingCanvas(s, PAINT[k]);
  buildMisc(); buildUnits(); buildIcons();
}
