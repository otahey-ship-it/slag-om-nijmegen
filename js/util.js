// Basisconstanten en hulpfuncties
export const W = 480, H = 300;          // interne resolutie (wordt pixel-perfect opgeschaald)
export const TILE = 16, MAPN = 96;       // tilegrootte in pixels, kaart is MAPN x MAPN tiles
export const PANEL = 112, TOPBAR = 12;   // linker paneel en bovenbalk
export const VIEW_X = PANEL, VIEW_Y = TOPBAR;
export const VIEW_W = W - PANEL, VIEW_H = H - TOPBAR;

export function h2(a, b) {
  let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function vn(x, y, s) {
  const X = x / s, Y = y / s, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy;
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const idx = (x, y) => y * MAPN + x;
export const inMap = (x, y) => x >= 0 && y >= 0 && x < MAPN && y < MAPN;
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// afstand (in tiles) van een punt tot een rechthoek van tiles
export function distToRect(px, py, rx, ry, rw, rh) {
  const dx = Math.max(rx - px, 0, px - (rx + rw));
  const dy = Math.max(ry - py, 0, py - (ry + rh));
  return Math.hypot(dx, dy);
}
