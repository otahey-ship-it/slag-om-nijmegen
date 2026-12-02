// Intro: vier geanimeerde pixel-art scènes met verteltekst.
import { W, H, canvas, h2, vn, hex } from './util.js';
import { grid, toCanvas, UNIT_SPRITES, BUILDING_SPRITES } from './sprites.js';

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const bayer = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16;
const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f].map(Math.round);
const C = hex;

function gradient(pal, f, x, y) {
  const v = Math.max(0, Math.min(0.999, f)) * (pal.length - 1);
  let i = Math.floor(v);
  if (v - i > bayer(x, y) && i < pal.length - 1) i++;
  return pal[i];
}

function bake(fn) {
  const c = canvas(W, H), x = c.getContext('2d'), img = x.createImageData(W, H), D = img.data;
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
    const col = fn(i, y);
    if (!col) continue;
    const k = (y * W + i) * 4;
    D[k] = col[0]; D[k + 1] = col[1]; D[k + 2] = col[2]; D[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

const px = (ctx, x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };

function ditherDisc(ctx, cx, cy, r, col, dense) {
  ctx.fillStyle = col;
  const r2 = r * r;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = x * x + y * y;
    if (d > r2) continue;
    const X = Math.round(cx + x), Y = Math.round(cy + y);
    if (dense || d < r2 * 0.35 || (X + Y) % 2 === 0) ctx.fillRect(X, Y, 1, 1);
  }
}

function flame(ctx, x, y, w, t, seed, scale = 1) {
  for (let i = -w; i <= w; i++) {
    const k = 1 - Math.abs(i) / (w + 1);
    const h = Math.round((4 + 8 * k * (0.6 + 0.4 * Math.sin(t * 9 + i * 1.7 + seed))) * scale * k + h2(i + seed, Math.floor(t * 12)) * 3);
    for (let j = 0; j < h; j++) {
      const f = j / Math.max(1, h);
      ctx.fillStyle = f < 0.35 ? '#c02810' : f < 0.75 ? '#f07818' : '#f8d848';
      ctx.fillRect(x + i, y - j, 1, 1);
    }
  }
}

// ---------------- Scène 1: Nijmegen in vlammen ----------------
const NIGHT = ['#08081a', '#10102c', '#1c163a', '#2c1a40', '#44203e', '#62262e', '#82321e', '#a24418'].map(C);
export const FIRES = [{ x: 95, y: 150 }, { x: 182, y: 147 }, { x: 262, y: 151 }, { x: 318, y: 150 }, { x: 372, y: 98 }, { x: 412, y: 149 }, { x: 150, y: 165 }];
const TOWERS = [{ x: 52, w: 16, top: 130 }, { x: 140, w: 14, top: 138 }, { x: 300, w: 14, top: 136 }, { x: 432, w: 16, top: 128 }];

function nijmegenPixel(x, y) {
  let col = null;
  if (y >= 196) {
    col = (y % 3 === 0 && (x + Math.floor(y * 1.7)) % 13 < 4) ? C('#1a2a44') : (vn(x, y * 4, 12) > 0.5 ? C('#0c1628') : C('#0a1222'));
    return col;
  }
  if (y >= 186) return h2(x, y) > 0.8 ? C('#2a2018') : C('#1a1410');
  const glow = Math.max(0, ...FIRES.map(f => 1 - Math.hypot(x - f.x, (y - f.y) * 1.3) / 42));
  const lit = c => (glow * glow > bayer(x, y) * 0.9 ? mix(c, C('#c05020'), glow * 0.55) : c);
  // muur
  if (y >= 168 && x >= 40 && x <= 445) {
    if (y <= 169) return C('#8a5030');
    return lit((y % 5 === 0 || (x + (Math.floor(y / 5) % 2) * 4) % 8 === 0) ? C('#1e181c') : C('#2c2428'));
  }
  if (y >= 163 && y < 168 && x >= 40 && x <= 445 && x % 8 < 4) return lit(C('#2c2428'));
  // torens
  for (const t of TOWERS) {
    const hw = t.w / 2;
    if (Math.abs(x - t.x) <= hw && y >= t.top && y < 186) {
      if (y >= t.top + 10 && y <= t.top + 13 && Math.abs(x - t.x) <= 1) return C('#f0a040');
      return lit(x < t.x - hw + 2 ? C('#5a3428') : C('#2e252a'));
    }
    const ry = t.top - y;
    if (ry > 0 && ry <= 16 && Math.abs(x - t.x) <= hw * (1 - ry / 17)) return C('#1a1218');
  }
  // kerktoren
  if (x >= 212 && x <= 230 && y >= 76 && y < 168) {
    if (y >= 90 && y <= 96 && (x === 218 || x === 224)) return C('#f0a040');
    return lit(x < 215 ? C('#4a2e26') : C('#2a2026'));
  }
  if (x >= 216 && x <= 226 && y >= 62 && y < 76) return lit(C('#2a2026'));
  if (Math.abs(x - 221) <= Math.max(0, (y - 44) / 3) && y >= 44 && y < 62) return C('#1a1218');
  // Valkhof-burcht
  if (x >= 345 && x <= 398 && y >= 100 && y < 168) {
    if (y < 106 && x % 6 >= 3) return null;
    if ((y === 120 || y === 140) && x % 9 === 4) return C('#f0a040');
    return lit(x < 349 ? C('#5a3428') : C('#2e252a'));
  }
  if (x >= 345 && x <= 398 && y >= 96 && y < 100 && x % 6 < 3) return lit(C('#2e252a'));
  // daken
  if (x >= 44 && x <= 440 && y < 168) {
    const b = Math.floor(x / 18), bx = x % 18, top = 144 + Math.floor(h2(b, 3) * 12) + Math.abs(bx - 9) * 0.8;
    if (y >= top) {
      if (y >= top + 9 && y <= top + 11 && (bx === 7 || bx === 11) && h2(b, 9) > 0.35) return C('#f0a040');
      return lit(h2(b, 5) > 0.5 ? C('#24161c') : C('#1c1016'));
    }
  }
  // verre heuvels
  if (y > 152 + 8 * Math.sin(x / 40) + 5 * Math.sin(x / 13)) return C('#1a1224');
  // lucht
  col = gradient(NIGHT, y / 165, x, y);
  if (y < 100 && h2(x * 3, y * 7) > 0.995) col = C('#c8c8e0');
  return lit(col);
}

// ---------------- Scène 2: Gorbak op het Valkhof ----------------
function gorbakPixel(x, y) {
  if (y >= 206) {
    // muur (voorgrond)
    const lit = 0;
    const c = (y % 8 === 0 || (x + (Math.floor(y / 8) % 2) * 10) % 20 === 0) ? C('#1e181a') : (h2(Math.floor(x / 20), Math.floor(y / 8)) > 0.5 ? C('#4a4038') : C('#3e352e'));
    return lit && bayer(x, y) < lit ? mix(c, C('#c06030'), 0.4) : c;
  }
  if (y >= 180 && (x % 50) < 30) {
    const c = (y === 180) ? C('#8a6a50') : (h2(Math.floor(x / 10), Math.floor(y / 8)) > 0.5 ? C('#4a4038') : C('#3e352e'));
    return (x % 50) === 0 || (x % 50) === 29 ? C('#1e181a') : c;
  }
  if (y > 150 + Math.floor(h2(Math.floor(x / 14), 1) * 16) && y < 206) return h2(Math.floor(x / 14), 7) > 0.5 ? C('#1c1016') : C('#24161c');
  const col = gradient(NIGHT, y / 200, x, y);
  return (y < 120 && h2(x * 5, y * 3) > 0.996) ? C('#c8c8e0') : col;
}

// ---------------- Scène 3: de burcht van Wyler ----------------
function burchtBg() {
  const FIRE = { x: 424, y: 175 };
  const c = bake((x, y) => {
    const light = Math.max(0, 1 - Math.hypot(x - FIRE.x, (y - FIRE.y) * 1.2) / 260);
    if (y >= 200) {
      const plank = Math.floor(y / 6);
      let col = (y % 6 === 0) ? C('#3a2414') : ((x + plank * 37) % 64 === 0 ? C('#3a2414') : (h2(Math.floor((x + plank * 37) / 64), plank) > 0.5 ? C('#6a4424') : C('#5a3a1e')));
      if (light * light > bayer(x, y)) col = mix(col, C('#c08040'), 0.25);
      return col;
    }
    const row = Math.floor(y / 8), off = (row % 2) * 10;
    let col = (y % 8 === 0 || (x + off) % 20 === 0) ? C('#2a2018') : (h2(Math.floor((x + off) / 20), row) > 0.5 ? C('#5a4a3a') : C('#4e4032'));
    if (light > bayer(x, y) * 1.4) col = mix(col, C('#c07840'), 0.3);
    else if (light < 0.25 && bayer(x, y) > 0.5) col = mix(col, C('#000000'), 0.3);
    return col;
  });
  const g = c.getContext('2d');
  // raam met nachtlucht
  for (let y = 30; y < 122; y++) for (let x = 30; x < 92; x++) {
    const arch = y < 61 && Math.hypot(x - 61, y - 61) > 31;
    if (arch) continue;
    let col = gradient(NIGHT.slice(0, 4), (y - 30) / 92, x, y);
    if (h2(x * 3, y * 5) > 0.985) col = C('#d0d0f0');
    if (Math.hypot(x - 74, y - 52) < 7) col = C('#f0f0d0');
    if (Math.hypot(x - 77, y - 50) < 6) col = gradient(NIGHT.slice(0, 4), (y - 30) / 92, x, y);
    if (x === 61 || y === 76 || y === 100) col = C('#2a2018');
    g.fillStyle = `rgb(${col})`; g.fillRect(x, y, 1, 1);
  }
  px(g, 28, 122, 66, 4, '#6a5a48'); px(g, 28, 126, 66, 2, '#2a2018');
  // banier
  for (let y = 10; y < 98; y++) for (let x = 120; x < 152; x++) {
    if (y > 88 && Math.abs(x - 136) > (98 - y) * 1.8) continue;
    let col = x < 123 ? '#1c3470' : x > 148 ? '#1c3470' : '#2c50b0';
    if (y > 30 && y < 64 && Math.abs(x - 136) <= 10 - Math.max(0, y - 52) * 0.8) col = (Math.abs(x - 136) <= 1 || Math.abs(y - 44) <= 1) ? '#2c50b0' : '#f0cc4a';
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  px(g, 116, 8, 40, 3, '#6a4424');
  // haard
  for (let y = 104; y < 204; y++) for (let x = 378; x < 470; x++) {
    let col = (y % 9 === 0 || (x + (Math.floor(y / 9) % 2) * 7) % 14 === 0) ? '#3a3430' : (h2(Math.floor(x / 14), Math.floor(y / 9)) > 0.5 ? '#8a8274' : '#787060');
    if (y >= 104 && y < 114) col = y === 104 ? '#9a6a3a' : '#6a4424';
    if (x >= 394 && x < 454 && y >= 136) col = Math.hypot(x - 424, y - 136) < 30 || y > 150 ? '#120a08' : col;
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  // toonbank
  for (let y = 150; y < 202; y++) for (let x = 150; x < 300; x++) {
    let col = y < 155 ? (y === 150 ? '#b07a44' : '#9a6a3a') : ((x - 150) % 30 === 0 || y === 155 ? '#3a2414' : (y % 12 < 1 ? '#5a3a1e' : '#6a4424'));
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  espresso(g);
  gold(g);
  return c;
}

// generieke dual-boiler espressomachine (geen merklogo)
function espresso(g) {
  const A1 = '#f4f6f8', A2 = '#c8ccd2', A3 = '#9ca0a8', A4 = '#5a5e66', OL = '#1a1c20';
  px(g, 195, 107, 59, 44, OL);
  for (let y = 108; y < 150; y++) for (let x = 196; x < 253; x++) {
    let col = A2;
    if (x < 200) col = A1; else if (x > 248) col = A3;
    if (y < 111) col = A4;
    if (y === 111) col = A1;
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  // kopjes op de kopjeswarmer
  [[204, 101], [214, 101]].forEach(([x, y]) => { px(g, x, y, 7, 6, OL); px(g, x + 1, y + 1, 5, 4, '#ffffff'); px(g, x + 1, y + 4, 5, 1, '#d8d8d8'); });
  // twee manometers
  for (const cx of [212, 236]) {
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
      const d = Math.hypot(x, y);
      if (d > 7) continue;
      g.fillStyle = d > 6 ? OL : d > 5 ? A4 : '#f8f8f0'; g.fillRect(cx + x, 121 + y, 1, 1);
    }
    for (let i = 0; i < 5; i++) px(g, cx + Math.round(Math.cos(Math.PI * (1 + i / 4)) * 4), 121 + Math.round(Math.sin(Math.PI * (1 + i / 4)) * 4), 1, 1, A4);
    for (let i = 0; i < 4; i++) px(g, cx + i, 121 - Math.round(i * 0.8), 1, 1, '#c02020');
  }
  // knoppen
  [204, 212, 236, 244].forEach(x => px(g, x, 132, 4, 3, A4));
  px(g, 223, 131, 3, 3, '#e8a020');
  // zetgroep en portafilter
  px(g, 214, 136, 21, 4, A4); px(g, 216, 140, 17, 3, A3);
  px(g, 233, 140, 15, 3, '#1a1a1a'); px(g, 246, 140, 2, 3, '#3a3a3a');
  // lekbak
  px(g, 198, 146, 53, 5, A4);
  for (let x = 200; x < 250; x += 3) px(g, x, 147, 1, 3, A3);
  // kopje onder de zetgroep
  px(g, 218, 141, 10, 6, OL); px(g, 219, 142, 8, 4, '#ffffff'); px(g, 227, 143, 2, 2, '#ffffff'); px(g, 219, 142, 8, 1, '#6a3a1a');
  // stoompijpje
  px(g, 251, 118, 2, 24, A1); px(g, 250, 141, 3, 2, A3);
  // naamplaatje zonder logo
  px(g, 216, 112, 18, 2, A3);
}

const GOLDS = ['#fff4b0', '#f8d848', '#e8b030', '#b08020', '#7a5818'];
function coinPile(g, cx, cy, rx, ry) {
  for (let y = -ry; y <= 0; y++) for (let x = -rx; x <= rx; x++) {
    if ((x / rx) ** 2 + (y / ry) ** 2 > 1) continue;
    const l = (-x / rx - y / ry) * 0.5 + h2(cx + x, cy + y) * 0.9;
    let col = l > 0.9 ? GOLDS[0] : l > 0.55 ? GOLDS[1] : l > 0.2 ? GOLDS[2] : GOLDS[3];
    if (h2(x * 7 + cx, y * 3) > 0.88) col = GOLDS[4];
    g.fillStyle = col; g.fillRect(cx + x, cy + y, 1, 1);
  }
}

function gold(g) {
  // open kist links
  px(g, 38, 146, 70, 24, '#2a1608'); px(g, 40, 148, 66, 20, '#4a2a14');
  coinPile(g, 73, 172, 34, 16);
  px(g, 36, 170, 74, 34, '#1a0e06');
  for (let y = 171; y < 203; y++) for (let x = 37; x < 109; x++) {
    let col = (y % 8 === 0) ? '#3a2010' : '#7a4a22';
    if (x < 41 || x > 104 || y < 175) col = '#6a6a74';
    if ((x === 72 || x === 73) && y > 176 && y < 186) col = '#f0cc4a';
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  // muntenbergjes op de vloer
  coinPile(g, 140, 226, 22, 12); coinPile(g, 176, 230, 14, 8); coinPile(g, 118, 232, 10, 6);
  for (let i = 0; i < 26; i++) { const x = 100 + Math.floor(h2(i, 4) * 200), y = 214 + Math.floor(h2(i, 8) * 20); px(g, x, y, 3, 2, GOLDS[1]); px(g, x, y, 3, 1, GOLDS[0]); }
  // stapels munten op de toonbank
  [[160, 7], [168, 10], [176, 5], [184, 8]].forEach(([x, n]) => { for (let i = 0; i < n; i++) { px(g, x, 149 - i * 2, 7, 2, i % 2 ? GOLDS[2] : GOLDS[1]); px(g, x + 1, 149 - i * 2, 2, 1, GOLDS[0]); } });
  // geldzakken bij de haard
  for (const [cx, cy, r] of [[402, 222, 12], [428, 226, 10], [450, 224, 9]]) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (Math.hypot(x, y * 1.15) > r) continue;
      const l = (-x - y) / r;
      g.fillStyle = l > 0.6 ? '#b08a5a' : l > -0.3 ? '#8a6a3a' : '#5a4424'; g.fillRect(cx + x, cy + y, 1, 1);
    }
    px(g, cx - 3, cy - r - 2, 7, 3, '#5a4424'); px(g, cx - 4, cy - r - 4, 9, 2, '#8a6a3a');
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) <= 3.2) px(g, cx + x, cy + 2 + y, 1, 1, Math.hypot(x, y) > 2 ? '#b08020' : '#f8d848');
  }
}

// ---------------- Heer Bommel (groot portret) ----------------
function makeBommel() {
  const g = grid(72, 150), P = (x, y, c) => { if (x >= 0 && y >= 0 && x < 72 && y < 150) g[y][x] = C(c); };
  const fill = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = f(x, y); if (c) P(x, y, c); } };
  const cx = 36;
  // cape
  fill(0, 40, 71, 142, (x, y) => { const w = 21 + (y - 40) * 0.13; if (Math.abs(x - cx) > w) return null; const e = w - Math.abs(x - cx); return e < 2 ? '#1c3470' : (x + Math.floor(y / 3)) % 9 === 0 ? '#1c3470' : '#2c50b0'; });
  // benen
  for (const lx of [24, 39]) {
    fill(lx, 104, lx + 9, 137, (x, y) => (x === lx ? '#f4f6f8' : x === lx + 9 ? '#6a6a7a' : (y >= 116 && y <= 118) ? '#f0cc4a' : '#c8ccd4'));
    fill(lx - 2, 137, lx + 11, 147, (x, y) => (y === 137 ? '#8a5a2a' : x < lx + 1 ? '#6a4424' : '#4a2e14'));
  }
  // romp (borstkuras)
  fill(10, 44, 62, 104, (x, y) => {
    const hw = y < 54 ? 28 : 28 - (y - 54) * 0.2;
    if (Math.abs(x - cx) > hw) return null;
    const d = x - cx;
    let c = d < -12 ? '#9ca0aa' : d < -7 ? '#f4f6f8' : d < 8 ? '#c8ccd4' : d < 16 ? '#9ca0aa' : '#6a6a7a';
    if (y > 56 && y < 62 && Math.abs(Math.abs(d) - 8 - (y - 56) * 0.5) < 1) c = '#6a6a7a';
    return c;
  });
  // tabberd met wapenschild
  fill(cx - 8, 64, cx + 8, 104, (x, y) => (Math.abs(x - cx) === 8 ? '#f0cc4a' : '#2c50b0'));
  fill(cx - 5, 70, cx + 5, 86, (x, y) => { const d = Math.abs(x - cx); if (y > 81 && d > 5 - (y - 81)) return null; return d === 5 || y === 70 ? '#b08820' : (d <= 1 || y === 76) ? '#2c50b0' : '#f0cc4a'; });
  // riem
  fill(19, 92, 53, 96, (x, y) => (Math.abs(x - cx) <= 3 ? '#f0cc4a' : '#5a3a1e'));
  // schouderstukken
  for (const sx of [11, 61]) fill(sx - 11, 40, sx + 11, 60, (x, y) => { const d = Math.hypot(x - sx, (y - 50) * 1.2); if (d > 11) return null; if (y > 52) return null; return d > 9.5 ? '#f0cc4a' : (x - sx) + (y - 51) < -4 ? '#f4f6f8' : '#c8ccd4'; });
  const sk = (d) => (d < -0.45 ? '#f8d4b0' : d < 0.15 ? '#f0c098' : d < 0.6 ? '#d8a078' : '#b07858');
  // linkerarm (gespierd) met beukhamer
  fill(0, 54, 22, 92, (x, y) => { const c0 = 11, hw = 7 + 3.2 * Math.sin(Math.min(1, (y - 54) / 30) * Math.PI) - (y > 80 ? 1 : 0); if (Math.abs(x - c0) > hw) return null; if (y >= 80) return y === 80 || y === 91 ? '#f0cc4a' : '#6a4424'; return sk((x - c0) / hw + (y === 66 || y === 67 ? 0.5 : 0) * (Math.abs(x - c0) < hw - 2 ? 0.4 : 0)); });
  fill(4, 92, 19, 101, (x) => sk((x - 9) / 8));
  fill(9, 12, 12, 128, (x, y) => (y > 91 && y < 102 ? null : x === 9 ? '#a07040' : '#6a4424'));
  fill(0, 6, 22, 26, (x, y) => (y === 15 || y === 16 ? '#f0cc4a' : x < 3 || y < 9 ? '#f4f6f8' : x > 19 || y > 23 ? '#6a6a7a' : '#9ca0aa'));
  // rechterarm met espressokopje
  fill(52, 54, 72, 78, (x, y) => { const c0 = 62, hw = 7 + 3 * Math.sin(Math.min(1, (y - 54) / 24) * Math.PI); if (Math.abs(x - c0) > hw) return null; return sk((x - c0) / hw * 0.9); });
  fill(44, 73, 66, 85, (x, y) => (x > 56 ? (x === 57 || x === 66 ? '#f0cc4a' : '#6a4424') : sk((y - 76) / 8)));
  fill(40, 75, 47, 84, (x, y) => (x < 42 ? '#d8a078' : '#f0c098'));
  fill(36, 70, 44, 77, (x, y) => (y === 70 ? '#6a3a1a' : x === 36 ? '#d8d8d8' : '#ffffff'));
  P(45, 72, '#ffffff'); P(46, 73, '#ffffff'); P(45, 74, '#ffffff');
  // nek en hoofd
  fill(31, 34, 41, 44, (x, y) => (x > 38 ? '#d8a078' : '#f0c098'));
  fill(24, 8, 48, 39, (x, y) => {
    const inHead = ((x - cx) / 11.5) ** 2 + ((y - 23) / 14) ** 2 <= 1 || (y >= 28 && y <= 36 && Math.abs(x - cx) <= 9 - Math.max(0, y - 33) * 1.5);
    if (!inHead) return null;
    return x > cx + 6 ? '#d8a078' : '#f0c098';
  });
  // haar met kuif
  fill(22, 1, 50, 22, (x, y) => {
    const top = ((x - cx) / 13) ** 2 + ((y - 12) / 9) ** 2 <= 1 && y <= 15;
    const quif = Math.hypot(x - 32, (y - 6) * 1.3) <= 7 && y <= 10;
    const side = (x <= 26 || x >= 46) && y <= 22 && y >= 10 && Math.abs(x - cx) <= 13;
    if (!top && !quif && !side) return null;
    const l = (32 - x) * 0.08 + (10 - y) * 0.1 + h2(x, y) * 0.4;
    return l > 0.6 ? '#8a5c36' : l > 0.1 ? '#62402a' : l > -0.4 ? '#432a16' : '#28160a';
  });
  // gezicht
  fill(29, 18, 34, 19, (x, y) => (y === 18 && (x === 29 || x === 34) ? null : '#28160a')); fill(38, 18, 43, 19, (x, y) => (y === 18 && (x === 38 || x === 43) ? null : '#28160a'));
  fill(30, 21, 33, 22, (x) => (x === 32 ? '#5a3a1e' : '#ffffff')); fill(39, 21, 42, 22, (x) => (x === 40 ? '#5a3a1e' : '#ffffff'));
  P(32, 21, '#1a1010'); P(40, 21, '#1a1010');
  fill(36, 23, 36, 28, () => '#d8a078'); P(35, 28, '#d8a078');
  fill(32, 31, 40, 31, () => '#ffffff'); fill(33, 32, 39, 32, () => '#a04040'); P(31, 30, '#a04040'); P(41, 30, '#a04040');
  P(36, 36, '#d8a078');
  return toCanvas(g);
}

// ---------------- Gorbak (groot portret) ----------------
function makeGorbak() {
  const Wd = 100, Hd = 124, g = grid(Wd, Hd), P = (x, y, c) => { if (x >= 0 && y >= 0 && x < Wd && y < Hd) g[y][x] = C(c); };
  const fill = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = f(x, y); if (c) P(x, y, c); } };
  const cx = 42, SK = ['#9ad04c', '#78ac3c', '#4e8228', '#2e5a14'], AR = ['#5a5a66', '#3a3a44', '#2a2a32', '#18181e'];
  const skin = (d) => (d < -0.5 ? SK[0] : d < 0 ? SK[1] : d < 0.55 ? SK[2] : SK[3]);
  // benen
  for (const lx of [24, 46]) {
    fill(lx, 94, lx + 13, 116, (x, y) => (x === lx ? AR[0] : x > lx + 10 ? AR[3] : (y % 7 === 0 ? AR[3] : AR[2])));
    fill(lx - 2, 116, lx + 15, 123, (x, y) => (y === 116 ? '#5a3a1e' : '#2a1a10'));
    P(lx + 6, 100, '#e8dcb8'); P(lx + 6, 99, '#e8dcb8');
  }
  // lendendoek
  fill(cx - 9, 88, cx + 9, 108, (x, y) => (Math.abs(x - cx) > 9 - (y - 88) * 0.15 ? null : (x + y) % 5 === 0 ? '#5a1008' : '#8a1a12'));
  // romp
  fill(8, 40, 76, 92, (x, y) => {
    const hw = y < 50 ? 33 : 33 - (y - 50) * 0.3;
    if (Math.abs(x - cx) > hw) return null;
    const d = (x - cx) / hw;
    if (y > 60 && Math.abs(x - cx) < 10 && y < 80) return skin(d * 0.6 + (y - 60) * 0.01); // blote borst
    return d < -0.6 ? AR[0] : d < 0.2 ? AR[1] : d < 0.7 ? AR[2] : AR[3];
  });
  // riem met schedel
  fill(14, 84, 70, 89, (x) => (Math.abs(x - cx) <= 4 ? '#e8dcb8' : '#3a2614'));
  P(cx - 2, 86, '#1a1010'); P(cx + 2, 86, '#1a1010');
  // schouderstukken met stekels
  for (const sx of [12, 72]) {
    fill(sx - 14, 36, sx + 14, 60, (x, y) => { const d = Math.hypot(x - sx, (y - 48) * 1.15); if (d > 14) return null; return d > 12.5 ? AR[3] : (x - sx) + (y - 48) < -6 ? AR[0] : AR[1]; });
    for (const o of [-8, 0, 8]) for (let k = 0; k < 9; k++) { P(sx + o, 34 - k, k < 6 ? '#e8dcb8' : '#c8bc98'); if (k < 4) P(sx + o + 1, 34 - k, '#c8bc98'); }
  }
  // linkerarm (gespierd, naar beneden)
  fill(0, 56, 15, 96, (x, y) => { if (y > 60 && Math.abs(x - 7.5) > 7.5 - Math.abs(Math.sin((y - 56) / 12)) * 1.5) return null; return skin((x - 4) / 10); });
  fill(0, 90, 15, 102, (x, y) => (y < 93 ? AR[2] : skin((x - 6) / 8)));
  // rechterarm omhoog met bijl
  fill(70, 48, 84, 62, (x) => skin((x - 74) / 10));
  fill(74, 22, 88, 50, (x) => skin((x - 78) / 10));
  fill(72, 16, 90, 26, (x, y) => (y < 19 ? AR[2] : skin((x - 78) / 10)));
  fill(80, 0, 83, 74, (x, y) => (y >= 16 && y <= 26 ? null : x === 80 ? '#8a6a3a' : '#5a3a1e'));
  fill(56, 0, 99, 22, (x, y) => {
    const dx = x - 81.5;
    if (Math.abs(dx) < 3) return null;
    const ad = Math.abs(dx), half = 4 + (ad - 3) * 0.55;
    if (Math.abs(y - 10) > half || ad > 18) return null;
    if (ad > 16 || Math.abs(y - 10) > half - 1.2) return '#f4f6f8';
    return dx < 0 ? '#9ca0a8' : '#6a6e76';
  });
  // hoofd
  fill(22, 4, 62, 44, (x, y) => {
    const inH = ((x - cx) / 15) ** 2 + ((y - 24) / 17) ** 2 <= 1 || (y > 28 && y < 44 && Math.abs(x - cx) < 17 - (y - 28) * 0.3);
    if (!inH) return null;
    return skin((x - cx) / 15 * 0.9 + (y - 24) / 60);
  });
  // oren
  for (const s of [-1, 1]) for (let k = 0; k < 8; k++) for (let j = 0; j < 4 - Math.floor(k / 2); j++) P(cx + s * (15 + k), 20 - k + j, k > 5 ? SK[3] : SK[2]);
  // hanenkam
  fill(cx - 3, 0, cx + 3, 12, (x, y) => (y < 2 && Math.abs(x - cx) > 1 ? null : x < cx ? '#2a2a32' : '#18181e'));
  // wenkbrauw, ogen, neus, kaak
  fill(cx - 12, 17, cx + 12, 19, (x, y) => (y === 17 && Math.abs(x - cx) < 3 ? null : SK[3]));
  for (const s of [-1, 1]) { fill(cx + s * 7 - 3, 20, cx + s * 7 + 2, 22, (x) => (x === cx + s * 7 ? '#ffe040' : '#e02010')); }
  fill(cx - 3, 25, cx + 3, 29, (x, y) => (y === 29 && Math.abs(x - cx) < 2 ? '#1a3008' : SK[3]));
  fill(cx - 10, 34, cx + 10, 38, (x, y) => (y === 34 ? '#1a1010' : y < 37 ? '#5a1010' : SK[3]));
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { P(cx + s * 7, 36 - k, '#f4ecd0'); if (k < 4) P(cx + s * 8, 36 - k, '#d8ccb0'); }
  // litteken
  for (let k = 0; k < 7; k++) P(cx + 9 + Math.floor(k / 2), 12 + k, SK[3]);
  return toCanvas(g);
}

// ---------------- De jonkvrouw ----------------
function makeJonkvrouw() {
  const Wd = 62, Hd = 138, g = grid(Wd, Hd), P = (x, y, c) => { if (x >= 0 && y >= 0 && x < Wd && y < Hd) g[y][x] = C(c); };
  const fill = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = f(x, y); if (c) P(x, y, c); } };
  const cx = 31;
  const hair = (x, y) => { const v = Math.sin(x * 0.95 + y * 0.35) * Math.sin(y * 0.9 - x * 0.2); return v > 0.45 ? '#8a5a34' : v > -0.2 ? '#62402a' : v > -0.7 ? '#4a2e1a' : '#2e1a0c'; };
  // krullen achter (lang haar tot over de schouders)
  fill(10, 14, 52, 76, (x, y) => {
    const w = 15 + Math.min(6, (y - 14) * 0.25) + Math.sin(y * 0.8) * 1.6;
    if (Math.abs(x - cx) > w || y > 70 + Math.sin(x * 1.3) * 4) return null;
    return hair(x, y);
  });
  // jurk
  fill(0, 44, 61, 137, (x, y) => {
    const hw = y < 64 ? 10 - (y - 44) * 0.05 : 9 + (y - 64) * 0.27;
    if (Math.abs(x - cx) > hw) return null;
    if (y >= 132 || (y >= 62 && y <= 64)) return '#f0cc4a';
    if (y < 62 && Math.abs(x - cx) <= 1 && y % 3 === 0) return '#f0cc4a';
    const d = (x - cx) / hw;
    if (y > 64 && (Math.round(x - cx + (y - 64) * 0.1 * Math.sign(x - cx))) % 7 === 0) return '#7a2040';
    return d < -0.55 ? '#d0607a' : d < 0.35 ? '#b03a5a' : '#8a2846';
  });
  // klokmouwen en handen
  for (const s of [-1, 1]) {
    fill(0, 46, 61, 84, (x, y) => {
      const sx = cx + s * (11 + (y - 46) * 0.08);
      const w = 3 + (y - 46) * 0.16;
      if (Math.abs(x - sx) > w || (s < 0 ? x > cx - 6 : x < cx + 6)) return null;
      if (y > 80) return '#f0cc4a';
      return s < 0 ? '#d0607a' : '#8a2846';
    });
  }
  fill(cx - 6, 64, cx + 6, 70, (x, y) => (y < 66 && Math.abs(x - cx) > 4 ? null : (x + y) % 4 === 0 ? '#e0ad8c' : '#f6cfae'));
  // hals en ketting
  fill(cx - 4, 36, cx + 4, 45, (x, y) => (y === 42 && Math.abs(x - cx) < 4 ? '#f0cc4a' : x > cx + 2 ? '#e0ad8c' : '#f6cfae'));
  P(cx, 43, '#3a7ad0');
  // rond gezichtje
  fill(18, 13, 44, 38, (x, y) => {
    if (((x - cx) / 11.5) ** 2 + ((y - 26) / 11.5) ** 2 > 1) return null;
    return x > cx + 6 ? '#e0ad8c' : '#f6cfae';
  });
  // pony en krullen rond het gezicht
  fill(14, 6, 48, 40, (x, y) => {
    const cap = ((x - cx) / 14) ** 2 + ((y - 17) / 11) ** 2 <= 1 && y <= 18 + Math.sin(x * 1.1) * 1.5;
    const side = Math.abs(x - cx) >= 10 + Math.sin(y * 0.9) && Math.abs(x - cx) <= 15 + Math.sin(y * 0.7) * 1.5 && y >= 14 && y <= 40;
    return cap || side ? hair(x, y) : null;
  });
  // diadeem
  fill(cx - 10, 15, cx + 10, 15, (x) => (x === cx ? '#3a7ad0' : '#f0cc4a')); P(cx, 14, '#f0cc4a');
  // gezicht
  for (const ex of [cx - 5, cx + 5]) {
    fill(ex - 2, 24, ex + 1, 26, (x, y) => (y === 24 ? '#2a1a10' : x === ex || x === ex - 1 ? '#5a3a1e' : '#ffffff'));
    P(ex - 1, 25, '#ffffff');
    fill(ex - 2, 21, ex + 1, 21, () => '#4a2e1a');
  }
  P(cx, 29, '#e0ad8c'); P(cx + 1, 30, '#e0ad8c');
  fill(cx - 3, 33, cx + 3, 33, () => '#c04858'); P(cx - 4, 32, '#c04858'); P(cx + 4, 32, '#c04858');
  fill(cx - 2, 34, cx + 2, 34, () => '#e08090');
  for (const bx of [cx - 8, cx + 7]) { P(bx, 30, '#f0a0a0'); P(bx + 1, 30, '#f0a0a0'); }
  return toCanvas(g);
}

// ---------------- Loek (3 jaar, blij knaapje met houten zwaard) ----------------
function makeLoek() {
  const Wd = 40, Hd = 68, g = grid(Wd, Hd), P = (x, y, c) => { if (x >= 0 && y >= 0 && x < Wd && y < Hd) g[y][x] = C(c); };
  const fill = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = f(x, y); if (c) P(x, y, c); } };
  const cx = 18;
  // houten zwaardje (rechterhand, omhoog)
  fill(32, 2, 35, 34, (x, y) => (y > 24 ? null : y < 3 && (x === 32 || x === 35) ? null : x === 32 ? '#e0c088' : x === 35 ? '#8a6a3a' : '#c8a060'));
  fill(29, 25, 38, 27, (x) => (x === 29 || x === 38 ? '#5a3a1e' : '#7a5230'));
  fill(32, 28, 35, 33, () => '#5a3a1e');
  // beentjes en laarsjes
  for (const lx of [12, 20]) { fill(lx, 52, lx + 5, 60, (x) => (x === lx ? '#7a5a3a' : '#5a3a1e')); fill(lx - 1, 60, lx + 6, 65, (x, y) => (y === 60 ? '#8a5a2a' : '#4a2e14')); }
  // hesje
  fill(7, 30, 30, 53, (x, y) => {
    const hw = 9 + (y - 30) * 0.12;
    if (Math.abs(x - cx) > hw) return null;
    if (y === 45 || y === 46) return Math.abs(x - cx) <= 1 ? '#fff0a0' : '#5a3a1e';
    if (y > 50) return '#f0cc4a';
    if (Math.abs(x - cx) <= 3 && y > 33 && y < 42) return (x === cx || y === 37) ? '#2c50b0' : '#f0cc4a';
    return x < cx - 5 ? '#4a74d4' : x > cx + 6 ? '#1c3470' : '#2c50b0';
  });
  // armpjes: links naar beneden, rechts omhoog naar het zwaard
  fill(3, 32, 9, 46, (x, y) => (y > 42 ? '#f6cfae' : x < 5 ? '#4a74d4' : '#2c50b0'));
  fill(26, 26, 33, 36, (x, y) => (y < 31 ? '#f6cfae' : x > 31 ? '#1c3470' : '#2c50b0'));
  // groot hoofd
  fill(5, 3, 31, 31, (x, y) => {
    if (((x - cx) / 11.5) ** 2 + ((y - 17) / 12) ** 2 > 1) return null;
    return x > cx + 7 ? '#e8b896' : '#f8d4b4';
  });
  // oortjes
  P(6, 17, '#e8b896'); P(6, 18, '#e8b896'); P(30, 17, '#e8b896'); P(30, 18, '#e8b896');
  // warrig haar
  fill(4, 0, 32, 14, (x, y) => {
    const tuft = y < 4 && ((x + 1) % 5 < 2) && Math.abs(x - cx) < 9;
    const cap = ((x - cx) / 12.5) ** 2 + ((y - 11) / 9) ** 2 <= 1 && y <= 10 + Math.sin(x * 1.3) * 1.5;
    if (!tuft && !cap) return null;
    const v = Math.sin(x * 1.2 + y) ;
    return v > 0.5 ? '#c8945a' : v > -0.3 ? '#a87440' : '#7a5228';
  });
  // ogen met glinstering
  for (const ex of [cx - 5, cx + 4]) { fill(ex, 15, ex + 1, 17, () => '#2a1a10'); P(ex, 15, '#ffffff'); }
  // blosjes
  for (const bx of [cx - 9, cx + 7]) { P(bx, 20, '#f09090'); P(bx + 1, 20, '#f09090'); P(bx, 21, '#f8a8a8'); }
  // grote lach
  fill(cx - 5, 21, cx + 5, 26, (x, y) => {
    const dx = Math.abs(x - cx), bottom = 26 - Math.floor(dx * dx / 8);
    if (y > bottom) return null;
    if (y === 21) return '#ffffff';
    if (y >= bottom - 1 && dx < 3) return '#e07080';
    return '#8a2030';
  });
  return toCanvas(g);
}

// ---------------- Kees de poes (grijs met wit) ----------------
function makeKees() {
  const g = grid(26, 24), P = (x, y, c) => { if (x >= 0 && y >= 0 && x < 26 && y < 24) g[y][x] = C(c); };
  const GR = ['#b0b0b8', '#8c8c96', '#6a6a74'], WH = '#f4f4f0';
  for (let y = 0; y < 24; y++) for (let x = 0; x < 26; x++) {
    const body = ((x - 12) / 8.5) ** 2 + ((y - 16) / 7.5) ** 2 <= 1;
    const head = ((x - 12) / 6.5) ** 2 + ((y - 7) / 5.5) ** 2 <= 1;
    if (!body && !head) continue;
    let c = x < 9 ? GR[0] : x < 16 ? GR[1] : GR[2];
    if (body && ((x - 12) / 3.8) ** 2 + ((y - 17) / 6) ** 2 <= 1) c = WH;
    if (head && ((x - 12) / 3.6) ** 2 + ((y - 9.5) / 2.6) ** 2 <= 1) c = WH;
    if (head && x === 12 && y < 6) c = WH;
    P(x, y, c);
  }
  // oren
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) for (let j = 0; j <= 3 - k; j++) { P(12 + s * (4 + j) , 3 - k, GR[1]); if (k < 2 && j === 1) P(12 + s * (4 + j), 3 - k, '#e8a0a8'); }
  // ogen, neus, snorharen
  P(9, 7, '#60c040'); P(10, 7, '#1a1a1a'); P(14, 7, '#1a1a1a'); P(15, 7, '#60c040');
  P(12, 9, '#e88090');
  // witte pootjes
  for (const px0 of [8, 14]) for (let x = 0; x < 4; x++) { P(px0 + x, 22, WH); P(px0 + x, 23, WH); }
  return toCanvas(g);
}

function drawKees(ctx, img, x, y, t, sc = 2) {
  // staart (grijs met witte punt), zwiept heen en weer
  for (let i = 0; i < 12; i++) {
    const a = i / 11, sw = Math.sin(t * 2.2 - a * 2) * 4 * a;
    const tx = x + (21 + a * 5 + sw) * sc, ty = y + (21 - a * 14) * sc;
    ctx.fillStyle = i > 9 ? '#f4f4f0' : i % 3 === 0 ? '#6a6a74' : '#8c8c96';
    ctx.fillRect(Math.round(tx), Math.round(ty), 2 * sc, 2 * sc);
  }
  ctx.drawImage(img, x, y, img.width * sc, img.height * sc);
  // knipperen
  if ((t % 4) < 0.15) { ctx.fillStyle = '#6a6a74'; ctx.fillRect(x + 10 * sc, y + 8 * sc, 2 * sc, sc); ctx.fillRect(x + 15 * sc, y + 8 * sc, 2 * sc, sc); }
  // snorharen
  ctx.fillStyle = '#ffffff';
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) ctx.fillRect(x + (13 + s * (4 + k)) * sc, y + (10 + (k > 1 ? 1 : 0)) * sc, sc, Math.max(1, sc / 2));
}

// ---------------- Scène: afscheid bij de poort ----------------
function poortPixel(x, y) {
  if (y >= 204) {
    const row = Math.floor((y - 204) / 6), off = (row % 2) * 7;
    let col = ((y - 204) % 6 === 0 || (x + off) % 14 === 0) ? C('#4a3e32') : (h2(Math.floor((x + off) / 14), row) > 0.5 ? C('#8a7a66') : C('#7a6a58'));
    if (bayer(x, y) < 0.25) col = mix(col, C('#f0a860'), 0.25);
    return col;
  }
  // poortboog met landschap erdoor
  const gx = 88, gy = 120, inGate = Math.abs(x - gx) < 38 && (y > gy || Math.hypot(x - gx, y - gy) < 38);
  if (inGate) {
    if (y >= 176) return h2(x, y) > 0.5 ? C('#568a2c') : C('#4a7a26');
    if (y > 160 - 6 * Math.sin(x / 9)) return C('#43354f');
    return gradient(DAWN, (y - 60) / 120, x, y);
  }
  if (Math.abs(x - gx) < 42 && (y > gy || Math.hypot(x - gx, y - gy) < 42) && y < 204) return (x + y) % 6 < 3 ? C('#5a5048') : C('#4a4038');
  // muur
  if (y >= 40) {
    if (y < 48 && x % 16 >= 8) return gradient(DAWN, y / 160, x, y);
    const row = Math.floor(y / 8), off = (row % 2) * 10;
    let col = (y % 8 === 0 || (x + off) % 20 === 0) ? C('#3e3630') : (h2(Math.floor((x + off) / 20), row) > 0.5 ? C('#8a7e6e') : C('#7a6e60'));
    if (bayer(x, y) < 0.3) col = mix(col, C('#f0a060'), 0.3);
    return col;
  }
  return gradient(DAWN, y / 160, x, y);
}

// ======================================================================
// De vrienden van heer Bommel
// ======================================================================
function painter(Wd, Hd) {
  const g = grid(Wd, Hd);
  const P = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < Wd && y < Hd) g[y][x] = C(c); };
  const fill = (x0, y0, x1, y1, f) => { for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) { const c = f(x, y); if (c) P(x, y, c); } };
  const ell = (cx, cy, rx, ry, f) => fill(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 ? f(x, y) : null));
  return { g, P, fill, ell };
}
const SKIN = ['#f8d4b0', '#f0c098', '#d8a078', '#b07858'];
const skinAt = d => (d < -0.45 ? SKIN[0] : d < 0.2 ? SKIN[1] : d < 0.6 ? SKIN[2] : SKIN[3]);

// Heer Knekkenbreut: kaal, lichtblauwe ogen, groot zwaard, buitenmens
function makeKnekkenbreut() {
  const { g, P, fill, ell } = painter(66, 140), cx = 30;
  for (const lx of [20, 34]) { fill(lx, 102, lx + 10, 134, x => (x === lx ? '#6a7a3a' : x > lx + 8 ? '#3a4a1a' : '#55652c')); fill(lx - 2, 128, lx + 12, 139, (x, y) => (y === 128 ? '#7a5a34' : x < lx + 2 ? '#5a3a1e' : '#3e2614')); }
  // leren wambuis
  fill(8, 44, 54, 104, (x, y) => { const hw = 24 - Math.max(0, y - 60) * 0.12; if (Math.abs(x - cx) > hw) return null; if (y >= 88 && y <= 92) return Math.abs(x - cx) < 3 ? '#c0a060' : '#3a2410'; if ((x + y) % 11 === 0) return '#5a3a1e'; const d = (x - cx) / hw; return d < -0.5 ? '#8a6438' : d < 0.4 ? '#74522c' : '#5a3e20'; });
  fill(cx - 1, 50, cx + 1, 88, () => '#3a2410');
  // bontkraag
  ell(cx, 46, 22, 7, (x, y) => (h2(x, y) > 0.5 ? '#8a7a68' : '#6a5a4a'));
  // gespierde armen met leren armbanden
  for (const [ax, dir] of [[10, -1], [50, 1]]) fill(ax - 8, 48, ax + 8, 96, (x, y) => { const hw = 6 + 2.5 * Math.sin(Math.min(1, (y - 48) / 30) * Math.PI); if (Math.abs(x - ax) > hw) return null; if (y >= 78 && y <= 90) return y === 78 || y === 90 ? '#c0a060' : '#4a2e16'; return skinAt((x - ax) / hw * dir * -1 * -1); });
  fill(4, 94, 16, 102, x => skinAt((x - 10) / 6)); fill(44, 94, 56, 102, x => skinAt((x - 50) / 6));
  // groot zwaard, rechtop in de grond met de hand op het gevest
  fill(56, 62, 59, 134, (x, y) => (y < 90 ? (y < 66 ? '#c0a060' : '#4a2e16') : y > 131 && (x === 56 || x === 59) ? null : x === 56 ? '#f4f6f8' : x === 59 ? '#6a6e78' : '#c8ccd4'));
  fill(50, 88, 65, 90, () => '#c0a060');
  fill(53, 78, 62, 86, x => skinAt((x - 57) / 5));
  // nek en kaal hoofd
  fill(cx - 5, 34, cx + 5, 44, x => skinAt((x - cx) / 6));
  ell(cx, 22, 12, 14, (x, y) => skinAt((x - cx) / 12 + (y < 12 ? -0.4 : 0)));
  P(cx - 5, 11, '#ffffff'); P(cx - 4, 11, '#ffffff'); P(cx - 4, 12, '#ffe8d0');
  P(cx - 12, 21, SKIN[2]); P(cx - 12, 22, SKIN[2]); P(cx + 12, 21, SKIN[3]); P(cx + 12, 22, SKIN[3]);
  // blonde baard en snor
  const blond = (x, y) => { const v = h2(x * 3, y * 5); return v > 0.66 ? '#f4dc8a' : v > 0.3 ? '#e0c060' : '#c09a3a'; };
  fill(cx - 11, 26, cx + 11, 42, (x, y) => { const d = Math.abs(x - cx); if (y < 29 && d < 8) return null; if (y > 41 - Math.floor(d / 3)) return null; return blond(x, y); });
  fill(cx - 7, 28, cx + 7, 30, (x, y) => (Math.abs(x - cx) < 1 && y === 28 ? null : blond(x, y)));
  fill(cx - 8, 31, cx - 7, 33, () => '#c09a3a'); fill(cx + 7, 31, cx + 8, 33, () => '#c09a3a');
  fill(cx - 3, 32, cx + 3, 32, () => '#8a3a30');
  // lichtblauwe ogen en wenkbrauwen
  for (const ex of [cx - 5, cx + 4]) { fill(ex - 1, 20, ex + 2, 21, (x, y) => (x === ex || x === ex + 1 ? (y === 20 ? '#8ad8ff' : '#4aa8e8') : '#ffffff')); fill(ex - 2, 17, ex + 2, 17, () => '#d0a848'); }
  fill(cx, 22, cx, 26, () => SKIN[2]);
  return toCanvas(g);
}

// De Arend: spion met kap, sjaal, scherpe ogen en een veer
function makeArend() {
  const { g, P, fill, ell } = painter(60, 136), cx = 30;
  // mantel
  fill(4, 34, 56, 134, (x, y) => { const hw = 13 + (y - 34) * 0.16 + Math.sin(y * 0.3) * 0.8; if (Math.abs(x - cx) > hw) return null; const d = (x - cx) / hw; if (y > 130 && (x % 5 === 0)) return null; return d < -0.6 ? '#3a4052' : d < 0.5 ? '#2a2e3a' : '#1a1c26'; });
  // riemen en dolken
  fill(cx - 12, 80, cx + 12, 83, () => '#4a2e16'); fill(cx - 10, 52, cx + 8, 54, () => '#4a2e16');
  fill(cx + 8, 82, cx + 10, 98, (x, y) => (y < 86 ? '#6a4a2a' : '#c8ccd4'));
  // hand met opgerolde brief
  fill(cx - 16, 70, cx - 9, 76, x => skinAt((x - cx + 12) / 5));
  fill(cx - 22, 66, cx - 12, 70, (x, y) => (x === cx - 22 || x === cx - 12 ? '#c8b080' : '#f0e4c0')); P(cx - 17, 68, '#b02020');
  // kap
  ell(cx, 22, 15, 18, (x, y) => { const d = (x - cx) / 15; return d < -0.5 ? '#3a4052' : d < 0.5 ? '#2a2e3a' : '#1a1c26'; });
  // gezicht in de schaduw van de kap
  ell(cx, 25, 9, 11, (x, y) => (y < 20 ? '#8a6a54' : (x > cx + 4 ? '#b88a6a' : '#d0a080')));
  // sjaal voor de onderkant van het gezicht
  fill(cx - 10, 28, cx + 10, 38, (x, y) => (Math.abs(x - cx) > 10 - Math.max(0, 30 - y) ? null : (x + y) % 6 === 0 ? '#3a1e22' : '#5a2a30'));
  // scherpe amberkleurige ogen
  for (const ex of [cx - 4, cx + 3]) { fill(ex - 1, 23, ex + 1, 24, (x, y) => (y === 23 ? '#1a1010' : x === ex ? '#e0a020' : '#f0e0c0')); }
  fill(cx - 7, 21, cx - 2, 21, () => '#2a1a10'); fill(cx + 1, 21, cx + 6, 21, () => '#2a1a10');
  // arendsveer aan de kap
  for (let k = 0; k < 14; k++) { P(cx + 12 + Math.floor(k / 3), 12 - k, k < 4 ? '#f4f0e8' : '#8a5a2a'); P(cx + 13 + Math.floor(k / 3), 12 - k, k < 4 ? '#d8d0c0' : '#6a4020'); }
  return toCanvas(g);
}

// De koene ridder uit Aalten: lang en slank, te paard, met lans en wimpel
function makeRidderAalten() {
  const { g, P, fill, ell } = painter(126, 158), cx = 58;
  // staart
  for (let k = 0; k < 22; k++) fill(18 - k * 0.3, 96 + k, 22 - k * 0.3, 96 + k, () => (k % 3 ? '#3a2614' : '#5a3a1e'));
  // benen van het paard
  for (const [lx, s] of [[34, 1], [44, -1], [76, 1], [86, -1]]) fill(lx, 108, lx + 6, 150, (x, y) => (y > 144 ? '#2a1a10' : x === lx ? '#9a7a5a' : '#6a4a30'));
  // lijf
  ell(60, 100, 36, 17, (x, y) => { const d = (y - 100) / 17; return d < -0.5 ? '#9a7a5a' : d < 0.4 ? '#7a5a3a' : '#5a3e24'; });
  // hals en hoofd (schuin naar voren)
  fill(80, 60, 112, 100, (x, y) => { const t = (100 - y) / 40, c0 = 86 + t * 18, hw = 8 - t * 2; if (Math.abs(x - c0) > hw) return null; return x < c0 - hw / 2 ? '#9a7a5a' : '#7a5a3a'; });
  ell(110, 62, 12, 7, (x, y) => (y > 64 ? '#5a3e24' : x > 116 ? '#6a4a30' : '#7a5a3a'));
  ell(121, 64, 4, 4, () => '#5a3e24');
  P(108, 59, '#1a1010'); P(122, 66, '#1a1010');
  fill(100, 52, 102, 57, () => '#5a3e24'); fill(104, 51, 106, 56, () => '#5a3e24');
  for (let y = 58; y < 96; y++) { const t = (100 - y) / 40, c0 = 86 + t * 18; fill(c0 - 9, y, c0 - 7, y, () => (y % 3 ? '#3a2614' : '#5a3a1e')); }
  // dekkleed in groen en wit
  fill(28, 86, 92, 112, (x, y) => { if (((x - 60) / 34) ** 2 + ((y - 100) / 15) ** 2 > 1.05 && y < 100) return null; if (((x - 60) / 36) ** 2 + ((y - 100) / 17) ** 2 > 1) return null; if (y > 108) return '#f4f4f0'; return (Math.floor((x - 28) / 8) % 2) ? '#2e7a3a' : '#f4f4f0'; });
  // slanke ruiter: been, romp, hoofd met helm en pluim
  fill(54, 92, 60, 124, (x, y) => (y > 118 ? '#2a1a10' : x === 54 ? '#f4f6f8' : '#c8ccd4'));
  fill(cx - 8, 40, cx + 8, 94, (x, y) => { const hw = 8 - Math.max(0, y - 70) * 0.05; if (Math.abs(x - cx) > hw) return null; if (Math.abs(x - cx) <= 4 && y > 54) return (y === 70 || Math.abs(x - cx) === 0) ? '#f4f4f0' : '#2e7a3a'; return x < cx - 4 ? '#f4f6f8' : '#9ca0aa'; });
  fill(cx - 7, 86, cx + 7, 88, () => '#5a3a1e');
  fill(cx + 6, 52, cx + 14, 74, x => (x > cx + 11 ? '#6a6a7a' : '#c8ccd4'));
  fill(cx + 12, 70, cx + 18, 76, () => '#9ca0aa');
  ell(cx, 30, 7, 9, (x, y) => (y > 31 ? (x > cx + 3 ? '#d8a078' : '#f0c098') : x < cx - 2 ? '#f4f6f8' : '#9ca0aa'));
  fill(cx - 5, 31, cx + 5, 32, () => '#2a2a32');
  P(cx - 2, 34, '#3a2a1a'); P(cx + 2, 34, '#3a2a1a'); fill(cx - 1, 37, cx + 1, 37, () => '#a05050');
  for (let k = 0; k < 14; k++) { P(cx - 2 + Math.floor(k / 2), 21 - k, k % 4 < 2 ? '#2e7a3a' : '#f4f4f0'); P(cx - 1 + Math.floor(k / 2), 21 - k, k % 4 < 2 ? '#2e7a3a' : '#f4f4f0'); }
  // lans (de wimpel wordt in de scène geanimeerd)
  fill(cx + 15, 2, cx + 16, 118, (x, y) => (y < 8 ? '#c8ccd4' : x === cx + 15 ? '#c8a060' : '#8a6a3a'));
  return toCanvas(g);
}

// The Wizard of Oss: wijze maar betweterige tovenaar uit Beuningen
function makeProfessor() {
  const { g, P, fill, ell } = painter(64, 140), cx = 30;
  // gewaad met sterren
  fill(4, 40, 58, 138, (x, y) => { const hw = 12 + (y - 40) * 0.17; if (Math.abs(x - cx) > hw) return null; if (h2(x * 3, y * 7) > 0.975) return '#f0e080'; const d = (x - cx) / hw; return d < -0.55 ? '#6a5aaa' : d < 0.45 ? '#4a3a8a' : '#2e2460'; });
  fill(cx - 2, 44, cx + 2, 136, () => '#f0cc4a');
  // staf met gloeiend kristal (linkerhand)
  fill(5, 22, 7, 134, (x, y) => (x === 5 ? '#a07848' : '#6a4a2a'));
  ell(6, 18, 5, 6, (x, y) => (Math.hypot(x - 5, y - 16) < 2.5 ? '#ffffff' : '#7ad8ff'));
  fill(2, 72, 12, 80, x => skinAt((x - 7) / 5));
  fill(8, 52, 18, 78, (x, y) => (x < 11 ? '#6a5aaa' : '#4a3a8a'));
  // rechterhand met opgeheven wijsvinger ("eigenlijk...")
  fill(44, 50, 56, 72, (x, y) => (x > 52 ? '#2e2460' : '#4a3a8a'));
  fill(48, 38, 56, 50, x => skinAt((x - 52) / 5));
  for (const ky of [42, 45]) fill(51, ky, 56, ky + 1, () => '#b07850'); // gekrulde vingers
  fill(45, 41, 48, 45, x => skinAt((x - 47) / 3)); // duim naar de baard
  fill(48, 26, 50, 38, x => skinAt((x - 49) / 2)); // wijsvinger aan de zijkant
  // lange grijze baard
  fill(cx - 10, 26, cx + 10, 74, (x, y) => { const hw = 10 - Math.max(0, y - 46) * 0.32; if (Math.abs(x - cx) > hw) return null; return (x + Math.floor(y / 2)) % 4 === 0 ? '#c8c8cc' : h2(x, y) > 0.5 ? '#f0f0f0' : '#dcdce0'; });
  // gezicht
  ell(cx, 20, 9, 10, (x, y) => skinAt((x - cx) / 9));
  fill(cx - 10, 26, cx + 10, 34, (x, y) => (Math.abs(x - cx) > 3 || y > 30 ? (h2(x, y) > 0.5 ? '#f0f0f0' : '#dcdce0') : null));
  // ronde brilletjes
  for (const ex of [cx - 4, cx + 4]) { for (let a = 0; a < 16; a++) P(ex + Math.cos(a / 16 * 6.283) * 3, 20 + Math.sin(a / 16 * 6.283) * 2.6, '#c0a040'); P(ex, 20, '#2a2a3a'); }
  P(cx, 20, '#c0a040');
  fill(cx - 8, 16, cx - 2, 16, () => '#f0f0f0'); fill(cx + 2, 16, cx + 8, 16, () => '#f0f0f0');
  fill(cx, 22, cx + 1, 25, () => SKIN[2]);
  // puntmuts
  fill(cx - 16, 0, cx + 16, 14, (x, y) => { const hw = 3 + y * 0.9; if (y >= 12) return Math.abs(x - cx) <= 16 ? '#2e2460' : null; if (Math.abs(x - cx - (12 - y) * 0.5) > hw) return null; if (h2(x * 5, y * 3) > 0.92) return '#e0e0f0'; return x < cx ? '#4a3a8a' : '#3a2e70'; });
  fill(cx - 10, 11, cx + 10, 12, () => '#f0cc4a');
  return toCanvas(g);
}

// Wilbo: stevig en sterk, woont in het buitenland (Dubai)
function makeWilbo() {
  const { g, P, fill, ell } = painter(72, 140), cx = 36;
  // wit gewaad met gouden rand
  fill(6, 44, 66, 138, (x, y) => { const hw = 24 + Math.min(4, (y - 44) * 0.1); if (Math.abs(x - cx) > hw) return null; if (y > 133) return '#f0cc4a'; const d = (x - cx) / hw; return d < -0.55 ? '#ffffff' : d < 0.4 ? '#ecebe4' : '#c8c6bc'; });
  fill(cx - 1, 46, cx + 1, 132, () => '#d8d4c8');
  // gouden ketting
  for (let a = 0; a < 20; a++) P(cx + Math.cos(Math.PI * a / 19) * 12, 48 + Math.sin(Math.PI * a / 19) * 10, '#f0cc4a');
  ell(cx, 58, 3, 3, () => '#ffe070');
  // linkerarm: hand in de zij
  fill(2, 48, 18, 70, (x, y) => { const c = 14 - (y - 48) * 0.45; return Math.abs(x - c) <= 6 ? (x < c - 3 ? '#ffffff' : '#ecebe4') : null; });
  fill(2, 68, 20, 90, (x, y) => { const c = 4 + (y - 68) * 0.55; return Math.abs(x - c) <= 4.5 ? (y > 84 ? SKIN[1] : x < c ? '#ffffff' : '#ecebe4') : null; });
  ell(17, 90, 5, 4, () => SKIN[2]);
  // rechterarm omhoog met cocktail
  fill(52, 46, 70, 66, (x, y) => { const c = 58 + (y - 46) * 0.4; return Math.abs(x - c) <= 6 ? (x > c + 3 ? '#b0aea4' : '#c8c6bc') : null; });
  fill(54, 28, 70, 64, (x, y) => { const c = 66 - (64 - y) * 0.1; return Math.abs(x - c) <= 4 && y > 40 ? (y < 46 ? SKIN[1] : '#c8c6bc') : null; });
  ell(65, 38, 4, 4, () => SKIN[1]);
  fill(60, 22, 70, 34, (x, y) => { const hw = 5 - (y - 22) * 0.35; if (Math.abs(x - 65) > hw) return null; return y < 25 ? '#ffffff' : y < 30 ? '#ff70a8' : '#f0a0c8'; });
  fill(65, 34, 65, 38, () => '#d8d8e0');
  fill(66, 12, 67, 23, () => '#f0f0f0'); fill(62, 10, 72, 13, (x, y) => (y === 13 && Math.abs(x - 67) > 4 ? null : (x + y) % 3 ? '#ffd040' : '#40c0f0'));
  P(61, 22, '#ffe060'); P(60, 21, '#ffe060');
  // roze zijden sjaal
  fill(cx - 14, 40, cx + 14, 50, (x, y) => (Math.abs(x - cx) > 14 - (y - 40) * 0.6 ? null : (x + y) % 5 === 0 ? '#ff9ac8' : y < 44 ? '#ff70a8' : '#e04888'));
  fill(cx + 4, 48, cx + 10, 66, (x, y) => (Math.abs(x - cx - 7 - Math.sin(y * 0.4)) > 2.5 ? null : y > 62 ? '#ffb0d0' : '#e04888'));
  // nek, hoofd, korte haren, baardje en zonnebril
  fill(cx - 7, 36, cx + 7, 46, x => skinAt((x - cx) / 8));
  ell(cx, 24, 13, 14, (x, y) => skinAt((x - cx) / 13));
  fill(cx - 13, 8, cx + 13, 16, (x, y) => (((x - cx) / 13) ** 2 + ((y - 16) / 8) ** 2 <= 1 && y <= 15 + Math.sin(x) ? '#2a1a10' : null));
  fill(cx - 9, 31, cx + 9, 38, (x, y) => (Math.abs(x - cx) > 9 - Math.max(0, y - 35) * 2 ? null : y < 33 && Math.abs(x - cx) < 5 ? null : '#3a2414'));
  fill(cx - 4, 33, cx + 4, 33, () => '#ffffff'); fill(cx - 3, 34, cx + 3, 34, () => '#a04040');
  fill(cx - 11, 20, cx + 11, 24, (x, y) => { const d = Math.abs(x - cx); if (d <= 1) return y === 21 ? '#c0a040' : null; if (d > 10) return y === 20 ? '#c0a040' : null; return y === 20 ? '#c0a040' : (x < cx ? (x === cx - 8 && y === 21 ? '#6a6a7a' : '#1a1a24') : (x === cx + 4 && y === 21 ? '#6a6a7a' : '#1a1a24')); });
  fill(cx, 25, cx + 1, 28, () => SKIN[2]);
  return toCanvas(g);
}

// ---------- achtergronden ----------
const DUSK = ['#2a2048', '#4a2a5a', '#7a3a5a', '#b05a50', '#e08a50', '#f0b060'].map(C);
function polderPixel(x, y) {
  if (y >= 190) { const n = vn(x, y * 3, 6) * 0.6 + h2(x, y) * 0.4; return n > 0.6 ? C('#4a6a24') : n > 0.35 ? C('#3e5a1e') : C('#324a18'); }
  if (y >= 168) { if (y >= 184 - Math.sin(x / 13) * 2) return C('#3a5a20'); const r = (y % 3 === 0 && (x + y * 3) % 17 < 5); return r ? C('#e0a070') : (y < 176 ? C('#5a4a6a') : C('#3a3a5a')); }
  if (y >= 150 - 6 * Math.sin(x / 40) - vn(x * 3, 1, 8) * 8) return C('#2a2a3a');
  return gradient(DUSK, y / 160, x, y);
}
function dakenPixel(x, y) {
  const NIGHT2 = ['#06061a', '#0c0c28', '#141436', '#1c1a40'].map(C);
  if (Math.hypot(x - 382, y - 62) < 26) return Math.hypot(x - 375, y - 58) < 4 || Math.hypot(x - 390, y - 70) < 3 ? C('#d8d8c0') : C('#f4f0d8');
  // dakenlandschap
  const ridge = 150 + Math.floor(h2(Math.floor(x / 22), 4) * 30), bx = x % 22, top = ridge + Math.abs(bx - 11) * 0.9;
  if (y > 200) { const row = Math.floor(y / 4), off = (row % 2) * 4; return ((x + off) % 8 === 0 || y % 4 === 0) ? C('#1a1418') : C('#3a2a2a'); }
  if (y >= top) { if (bx === 10 || bx === 11) return y < top + 30 && y > top + 18 && h2(Math.floor(x / 22), 9) > 0.6 ? C('#f0a040') : C('#2a2026'); return h2(Math.floor(x / 22), 7) > 0.5 ? C('#241a20') : C('#1c1418'); }
  if (x > 40 && x < 86 && y > 70 && y < 160) return (y < 78 && x % 6 < 3) ? gradient(NIGHT2, y / 200, x, y) : C('#16121a');
  let c = gradient(NIGHT2, y / 200, x, y);
  if (h2(x * 3, y * 5) > 0.993) c = C('#d0d0e8');
  if (Math.hypot(x - 382, y - 62) < 60 && (1 - Math.hypot(x - 382, y - 62) / 60) > bayer(x, y)) c = mix(c, C('#4a4a70'), 0.5);
  return c;
}
const DAY = ['#5a8ad0', '#7aa8e0', '#a0c4ec', '#c8dcf0'].map(C);
function aaltenPixel(x, y) {
  const hill = 160 + 10 * Math.sin(x / 60) + 6 * Math.sin(x / 23 + 1);
  if (y >= 196) { const n = vn(x, y * 2, 8) * 0.6 + h2(x, y) * 0.4; if (Math.abs((y - 196) - (x - 300) * 0.3) < 4 + (y - 196) * 0.1) return n > 0.5 ? C('#c8a868') : C('#b09058'); return n > 0.62 ? C('#7ab040') : n > 0.38 ? C('#6aa034') : C('#5a8a2a'); }
  if (y >= hill) { const band = Math.floor((x + y * 2) / 30) % 2; return band ? C('#86b84a') : C('#76a83e'); }
  if (y >= hill - 10 && x % 40 < 22 && y >= hill - 10 + Math.abs(x % 40 - 11) * 0.5) return C('#3a6a2a');
  let c = gradient(DAY, y / 170, x, y);
  if (vn(x, y * 3, 40) > 0.66 && y < 100) c = mix(c, C('#ffffff'), 0.7);
  return c;
}
function torenPixel(x, y) {
  if (y >= 204) { const plank = Math.floor(y / 6); return y % 6 === 0 ? C('#2a1a10') : (h2(Math.floor((x + plank * 37) / 50), plank) > 0.5 ? C('#5a3a1e') : C('#4a3018')); }
  // boekenkasten links en rechts
  for (const [x0, x1] of [[10, 110], [370, 470]]) if (x >= x0 && x <= x1 && y >= 40) {
    if (x === x0 || x === x1 || (y - 40) % 34 < 3) return C('#3a2414');
    const book = Math.floor((x - x0) / 5), cols = ['#8a2a2a', '#2a4a8a', '#2a6a3a', '#8a6a2a', '#5a2a6a', '#3a3a3a'];
    if ((y - 40) % 34 < 3 + Math.floor(h2(book, Math.floor((y - 40) / 34)) * 6)) return C('#1a1008');
    return C(cols[Math.floor(h2(book * 7, Math.floor((y - 40) / 34)) * cols.length)]);
  }
  // rond raam met nachtlucht
  if (Math.hypot(x - 240, y - 70) < 34) { if (Math.abs(x - 240) < 2 || Math.abs(y - 70) < 2) return C('#3a2414'); return h2(x * 3, y * 7) > 0.98 ? C('#e0e0ff') : gradient(['#0c0c28', '#1c1a40'].map(C), (y - 36) / 70, x, y); }
  if (Math.hypot(x - 240, y - 70) < 38) return C('#5a4a3a');
  const row = Math.floor(y / 8), off = (row % 2) * 10;
  return (y % 8 === 0 || (x + off) % 20 === 0) ? C('#2a2028') : (h2(Math.floor((x + off) / 20), row) > 0.5 ? C('#4a4050') : C('#3e3646'));
}
const DESERT = ['#3a2a5a', '#7a3a5a', '#c05a4a', '#e88a4a', '#f8b860', '#f8d890'].map(C);
function dubaiPixel(x, y) {
  const dune1 = 176 + 14 * Math.sin(x / 50 + 1) + 6 * Math.sin(x / 17), dune2 = 196 + 10 * Math.sin(x / 70 + 3);
  if (y >= dune2) { const l = Math.sin(x / 70 + 3) * 0.5 + (h2(x, y) - 0.5) * 0.3; return l > 0.2 ? C('#f0b868') : l > -0.2 ? C('#e0a058') : C('#c88848'); }
  if (y >= dune1) return h2(x >> 1, y) > 0.5 ? C('#d89050') : C('#c88040');
  // skyline in de verte
  const towers = [[300, 96, 4], [312, 130, 7], [326, 118, 6], [340, 140, 8], [352, 126, 5], [270, 136, 7], [282, 124, 5], [364, 146, 9]];
  for (const [tx, ty, w] of towers) if (Math.abs(x - tx) <= w * (tx === 300 ? Math.max(0.15, (y - 40) / 140) : 1) && y >= (tx === 300 ? 40 : ty) && y < dune1) return C('#5a3a4a');
  const sd = Math.hypot(x - 150, y - 150);
  if (sd < 30) return C('#fff0c0');
  let c = gradient(DESERT, y / 176, x, y);
  if (sd < 70 && (1 - sd / 70) > bayer(x, y)) c = mix(c, C('#fff0c0'), 0.4);
  return c;
}

const PALM = (ctx, x, y, s) => {
  for (let k = 0; k < 40 * s; k++) px(ctx, x + Math.sin(k / 12) * 3, y - k, 3, 1, k % 4 ? '#5a3a1e' : '#3a2410');
  const top = [x + Math.sin(40 * s / 12) * 3, y - 40 * s];
  for (const a of [-2.6, -2.0, -1.2, -0.5, 0.2]) for (let k = 0; k < 22 * s; k++) px(ctx, top[0] + Math.cos(a) * k, top[1] + Math.sin(a) * k * 0.6 + (k * k) / (60 * s), 2, 2, k % 3 ? '#3a6a2a' : '#2a5020');
};
function camel(ctx, x, y, col) {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, 16, 5); ctx.fillRect(x + 3, y - 3, 4, 3); ctx.fillRect(x + 9, y - 3, 4, 3);
  ctx.fillRect(x + 15, y - 6, 2, 8); ctx.fillRect(x + 15, y - 8, 5, 3);
  for (const lx of [1, 4, 11, 14]) ctx.fillRect(x + lx, y + 5, 1, 7);
  ctx.fillRect(x + 6, y - 9, 4, 6); ctx.fillRect(x + 7, y - 12, 2, 3);
}

// ---------------- Scène 4: zonsopgang boven Wyler ----------------
const DAWN = ['#2a2a5a', '#4a3a6a', '#7a4a6a', '#b05a6a', '#e07a5a', '#f0a860', '#f8d890'].map(C);
function dawnPixel(x, y) {
  const ridge = 146 - 36 * Math.exp(-(((x - 150) / 110) ** 2)) - 5 * Math.sin(x / 23) - vn(x * 3, 0, 9) * 6;
  const ridge2 = 172 - 9 * Math.sin(x / 50 + 1) - vn(x * 4, 5, 6) * 4;
  if (y >= 178) {
    const n = vn(x, y, 6) * 0.6 + h2(x, y) * 0.4;
    let col = n > 0.62 ? C('#64983a') : n > 0.38 ? C('#568a2c') : C('#4a7a26');
    if (Math.abs(x - (60 + (y - 178) * 1.6)) < 10 + (y - 178) * 0.2) col = n > 0.5 ? C('#93724a') : C('#806040');
    return (y < 200 && bayer(x, y) < 0.3) ? mix(col, C('#f0a860'), 0.25) : col;
  }
  if (y >= ridge2) return h2(x >> 1, y) > 0.5 ? C('#2e4a2e') : C('#365236');
  if (y >= ridge) return h2(x >> 1, y) > 0.6 ? C('#3a2e4a') : C('#43354f');
  const sd = Math.hypot(x - 372, y - 150);
  if (sd < 22) return sd < 18 ? C('#fff4c0') : C('#f8e0a0');
  let col = gradient(DAWN, y / 160, x, y);
  if (sd < 60 && (1 - sd / 60) > bayer(x, y)) col = mix(col, C('#f8d890'), 0.35);
  if (y > 30 && y < 70 && vn(x, y * 6, 30) > 0.68) col = mix(col, C('#e898a0'), 0.5);
  return col;
}

// ---------------- Script ----------------
const SCENES = [
  { bg: 'nijmegen', lines: [
    { t: 'Anno 1247. In één nacht stak de horde van Gorbak Schedelbreker de Waal over.' },
    { t: 'Nijmegen, de oudste stad van het land, ging in vlammen op.' }] },
  { bg: 'gorbak', lines: [
    { t: 'Op het Valkhof wappert nu de rode vlag van de orks.' },
    { s: 'Gorbak Schedelbreker', t: 'GROM! Deze stad is van Gorbak! En dat dorpje daar, Wyler... dat is de volgende!' }] },
  { bg: 'burcht', lines: [
    { t: 'Intussen, in de burcht van Wyler...' },
    { t: 'Heer Bommel de Beuker. Knap, sterk, en rijker dan de bisschop van Utrecht.' },
    { t: 'Op zijn Sage Dual Boiler zet hij nog één espresso. Precies 93 graden, perfecte crema.' },
    { s: 'Heer Bommel', t: 'Een ridder trekt niet ten strijde zonder koffie. En niet zonder goud om een leger te betalen.' },
    { s: 'Heer Bommel', t: 'Maar tegen Gorbak red ik het niet alleen. Tijd om mijn vrienden op te roepen.' },
    { t: 'Die nacht vliegen er vijf postduiven uit de burcht van Wyler.' }] },
  { bg: 'polder', lines: [
    { t: 'De eerste duif vindt heer Knekkenbreut, diep in de wildernis van de Ooijpolder, waar hij al maanden ondergedoken leeft.' },
    { s: 'Heer Knekkenbreut', t: 'Orks in Nijmegen? Dan is het tijd om mijn gevechtsschoenen aan te trekken.' },
    { s: 'Heer Knekkenbreut', t: 'Even kijken... wandelschoenen, moerasschoenen, klimschoenen... ah, daar zijn ze. Paar nummer zeventien.' }] },
  { bg: 'daken', lines: [
    { t: 'De tweede duif landt op de daken van Nijmegen, bij de Arend: een spion die ongezien tussen de orks leeft.' },
    { s: 'De Arend', t: 'Ik weet waar hun wachtposten staan en wanneer ze wisselen. Wacht op mijn teken, Bommel.' }] },
  { bg: 'aalten', lines: [
    { t: 'In Aalten zadelt Koen, de koene ridder, zijn paard. Hij ziet zichzelf graag als de leider van het hele gezelschap.' },
    { s: 'Koen uit Aalten', t: 'Ridders, opstijgen! Een echte leider rijdt voorop. Net als Captain Winters.' },
    { s: 'Koen uit Aalten', t: 'Bommel, mijn ridders te paard komen eraan. Laat het leiderschap verder maar aan mij over.' }] },
  { bg: 'toren', lines: [
    { t: 'In zijn toren in Beuningen bladert The Wizard of Oss door zijn spreukenboeken.' },
    { s: 'The Wizard of Oss', t: 'Eigenlijk heb je dit helemaal verkeerd aangepakt, Bommel. Maar goed: zonder mijn toverspreuken win je het nooit.' }] },
  { bg: 'dubai', lines: [
    { t: 'De laatste duif vliegt helemaal naar Dubai, naar Wilbo: stevig, sterk, altijd in het buitenland en altijd tot in de puntjes verzorgd.' },
    { s: 'Wilbo', t: 'Bommel, schat! Natuurlijk help ik. Ik stuur je mijn exotische troepen op kamelen, in bijpassende outfits uiteraard.' },
    { s: 'Wilbo', t: 'En zeg tegen die orks: met zulke kapsels zou ik me ook verstoppen in Nijmegen.' }] },
  { bg: 'poort', lines: [
    { t: 'Bij de poort van de burcht wachten de jonkvrouw van Wyler, de kleine Loek en Kees de poes.' },
    { s: 'De jonkvrouw', t: 'Kom heelhuids terug, Bommel. En laat die orks niet aan je espressomachine komen.' },
    { s: 'Loek', t: 'Papa! Ik ga ook mee! Kijk, ik heb al een zwaard!' },
    { s: 'Heer Bommel', t: 'Nog even niet, ridder Loek. Jij bewaakt de burcht, samen met mama en Kees.' },
    { s: 'Kees', t: 'Miauw.' }] },
  { bg: 'dawn', lines: [
    { t: 'Bij het eerste licht staan heer Bommel en zijn vrienden samen op het plein van Wyler.' },
    { s: 'Heer Bommel', t: 'Vrienden, mannen en vrouwen van Wyler: vandaag halen we Nijmegen terug!' },
    { s: 'Het leger', t: 'JAO!' }] },
];

export class Intro {
  constructor(text) {
    this.text = text;
    this.scene = 0; this.line = 0; this.lineT = 0; this.sceneT = 0; this.fade = 1; this.done = false; this.t = 0;
    this.bgs = { nijmegen: bake(nijmegenPixel), gorbak: bake(gorbakPixel), burcht: burchtBg(), poort: bake(poortPixel), dawn: bake(dawnPixel) };
    this.jonkvrouw = makeJonkvrouw();
    this.kees = makeKees();
    this.loek = makeLoek();
    this.knekkenbreut = makeKnekkenbreut(); this.arend = makeArend(); this.ridder = makeRidderAalten(); this.professor = makeProfessor(); this.wilbo = makeWilbo();
    Object.assign(this.bgs, { polder: bake(polderPixel), daken: bake(dakenPixel), aalten: bake(aaltenPixel), toren: bake(torenPixel), dubai: bake(dubaiPixel) });
    this.bommel = makeBommel();
    this.gorbak = makeGorbak();
    // glinsterplekken op het goud
    this.glints = [];
    const gx = this.bgs.burcht.getContext('2d').getImageData(0, 0, W, H).data;
    for (let i = 0; i < 4000 && this.glints.length < 60; i++) {
      const x = Math.floor(h2(i, 77) * W), y = Math.floor(h2(i, 91) * H), k = (y * W + x) * 4;
      if (gx[k] > 230 && gx[k + 1] > 190 && gx[k + 2] < 120) this.glints.push([x, y]);
    }
  }

  get cur() { return SCENES[this.scene]; }
  get lineObj() { return this.cur.lines[this.line]; }
  get typed() { return Math.min(this.lineObj.t.length, Math.floor(this.lineT * 40)); }

  next() {
    if (this.done) return;
    if (this.typed < this.lineObj.t.length) { this.lineT = 99; return; }
    this.line++; this.lineT = 0;
    if (this.line >= this.cur.lines.length) {
      this.scene++; this.line = 0; this.sceneT = 0; this.fade = 1;
      if (this.scene >= SCENES.length) { this.done = true; this.scene = SCENES.length - 1; this.line = this.cur.lines.length - 1; }
    }
  }

  skip() { this.done = true; }

  update(dt) {
    this.t += dt; this.lineT += dt; this.sceneT += dt;
    this.fade = Math.max(0, this.fade - dt * 1.6);
    if (this.typed >= this.lineObj.t.length && this.lineT > this.lineObj.t.length / 40 + 3.5) this.next();
  }

  // alleen de scène (zonder tekstvak), voor de filmische weergave
  drawScene(ctx, t = this.t, bg = this.cur.bg) {
    ctx.drawImage(this.bgs[bg], 0, 0);
    if (bg === 'nijmegen') this.drawNijmegen(ctx, t);
    else if (bg === 'gorbak') this.drawGorbak(ctx, t);
    else if (bg === 'burcht') this.drawBurcht(ctx, t);
    else if (bg === 'poort') this.drawPoort(ctx, t);
    else if (bg === 'polder') this.drawPolder(ctx, t);
    else if (bg === 'daken') this.drawDaken(ctx, t);
    else if (bg === 'aalten') this.drawAalten(ctx, t);
    else if (bg === 'toren') this.drawToren(ctx, t);
    else if (bg === 'dubai') this.drawDubai(ctx, t);
    else this.drawDawn(ctx, t);
  }

  draw(ctx) {
    const t = this.t, bg = this.cur.bg;
    ctx.drawImage(this.bgs[bg], 0, 0);
    if (bg === 'nijmegen') this.drawNijmegen(ctx, t);
    else if (bg === 'gorbak') this.drawGorbak(ctx, t);
    else if (bg === 'burcht') this.drawBurcht(ctx, t);
    else if (bg === 'poort') this.drawPoort(ctx, t);
    else if (['polder', 'daken', 'aalten', 'toren', 'dubai'].includes(bg)) this.drawScene(ctx, t, bg);
    else this.drawDawn(ctx, t);
    this.drawBox(ctx);
    if (this.fade > 0) { ctx.globalAlpha = this.fade; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }

  drawBox(ctx) {
    const y0 = 238;
    ctx.fillStyle = 'rgba(14,10,6,0.9)'; ctx.fillRect(8, y0, W - 16, 56);
    ctx.fillStyle = '#d8b050'; ctx.fillRect(8, y0, W - 16, 1); ctx.fillRect(8, y0, 1, 56);
    ctx.fillStyle = '#6a4a18'; ctx.fillRect(8, y0 + 55, W - 16, 1); ctx.fillRect(W - 9, y0, 1, 56);
    const L = this.lineObj, s = L.t.slice(0, this.typed);
    let y = y0 + 11;
    if (L.s) { this.text(L.s, 18, y, '#f0cc4a', 9); y += 12; }
    for (const ln of wrap(s, 86)) { this.text(ln, 18, y, L.s ? '#ffffff' : '#e0d0b0', 9); y += 11; }
    this.text('Klik: verder   ·   Esc: overslaan', W - 14, y0 + 49, '#8a7a60', 7, 'right');
  }

  drawNijmegen(ctx, t) {
    for (const f of FIRES) {
      for (let k = 0; k < 6; k++) {
        const ph = (t * 0.12 + k / 6 + f.x * 0.013) % 1;
        ditherDisc(ctx, f.x + ph * 46 + Math.sin(ph * 6 + k) * 5, f.y - 6 - ph * 110, Math.round(3 + ph * 11), ph < 0.5 ? '#2a2026' : '#3a3036', false);
      }
    }
    for (const f of FIRES) flame(ctx, f.x, f.y, 6, t, f.x);
    for (let n = 0; n < 50; n++) {
      const f = FIRES[n % FIRES.length], ph = (t * 0.35 + h2(n, 1)) % 1;
      px(ctx, f.x + (h2(n, 2) - 0.5) * 24 + ph * 30, f.y - ph * 100, 1, 1, ph < 0.6 ? '#f8a040' : '#c05020');
    }
    // weerspiegeling in de Waal
    for (const f of FIRES) for (let y = 198; y < 236; y += 2) {
      if ((y + Math.floor(t * 10)) % 4 > 1) continue;
      const w = Math.round(3 + 3 * Math.sin(t * 5 + y + f.x));
      px(ctx, f.x - w + Math.sin(y * 0.7 + t * 3) * 2, y, w * 2, 1, y < 214 ? '#a04418' : '#6a2a14');
    }
    // rode vlag op het Valkhof
    px(ctx, 371, 66, 1, 32, '#3a2a1a');
    for (let x = 0; x < 18; x++) { const dy = Math.round(Math.sin(t * 5 - x * 0.5) * (x / 9)); px(ctx, 372 + x, 67 + dy, 1, 10, x > 6 && x < 11 ? '#1a1010' : '#c02a1e'); }
  }

  drawGorbak(ctx, t) {
    // vuur in de verte
    for (let i = 0; i < 6; i++) flame(ctx, 30 + i * 80, 160 + (i % 2) * 6, 5, t, i * 13);
    // Gorbak
    const bob = Math.round(Math.sin(t * 2) * 1.5), sc = 1.5, img = this.gorbak;
    const w = Math.round(img.width * sc), h = Math.round(img.height * sc);
    ctx.drawImage(img, 196 - Math.round(w * 0.42), 236 - h + bob, w, h);
    // muur voor zijn benen
    ctx.drawImage(this.bgs.gorbak, 0, 206, W, 30, 0, 206, W, 30);
    // vlag
    px(ctx, 330, 30, 3, 182, '#3a2a1a'); px(ctx, 329, 27, 5, 4, '#c8a060');
    for (let x = 0; x < 80; x++) {
      const dy = Math.round(Math.sin(t * 4 - x * 0.12) * (x / 16));
      for (let y = 0; y < 46; y++) {
        let col = '#b02a1e';
        if (y === 0 || y === 45) col = '#6a1810';
        const sx = x - 38, sy = y - 22;
        if (Math.hypot(sx, sy * 1.1) < 12) col = '#1a1010';
        if (Math.hypot(sx, sy * 1.1 + 2) < 7 && sy < 4) col = '#e8dcb8';
        if (sy >= 0 && sy < 6 && Math.abs(sx) < 5) col = '#e8dcb8';
        if ((Math.hypot(sx - 3, sy + 2) < 2 || Math.hypot(sx + 3, sy + 2) < 2)) col = '#1a1010';
        if (sy >= 4 && sy < 6 && sx % 2 === 0 && Math.abs(sx) < 5) col = '#1a1010';
        ctx.fillStyle = col; ctx.fillRect(333 + x, 34 + y + dy, 1, 1);
      }
    }
    // fakkels op de muur
    for (const x of [40, 140, 440]) { px(ctx, x, 168, 3, 12, '#5a3a1e'); flame(ctx, x + 1, 167, 3, t, x, 0.8); }
    for (let n = 0; n < 30; n++) { const ph = (t * 0.3 + h2(n, 3)) % 1; px(ctx, h2(n, 4) * W + ph * 30, 200 - ph * 190, 1, 1, '#f8a040'); }
  }

  drawBurcht(ctx, t) {
    // vuur in de haard
    flame(ctx, 412, 198, 9, t, 1, 1.6); flame(ctx, 432, 198, 8, t, 5, 1.4);
    px(ctx, 400, 196, 50, 4, '#3a2010');
    // stoom van de espresso
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.5 + k / 5) % 1;
      px(ctx, 223 + Math.sin(ph * 8 + k) * 2, 140 - ph * 18, 1, 1, ph < 0.5 ? '#ffffff' : '#c8c8d0');
      const ph2 = (t * 0.4 + k / 5 + 0.3) % 1;
      px(ctx, 340 + Math.sin(ph2 * 7 + k) * 2, 128 - ph2 * 16, 1, 1, ph2 < 0.5 ? '#ffffff' : '#c8c8d0');
    }
    // heer Bommel
    const bob = Math.round(Math.sin(t * 1.8) * 1);
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#000'; ctx.fillRect(304, 208, 64, 4); ctx.fillRect(310, 206, 52, 8); ctx.globalAlpha = 1;
    ctx.drawImage(this.bommel, 299, 62 + bob);
    // glimlach-glinstering
    const ph = (t % 3) / 3;
    if (ph < 0.25) {
      const s = Math.round(ph < 0.125 ? ph * 24 : (0.25 - ph) * 24), sx = 343, sy = 92 + bob;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - s, sy, s * 2 + 1, 1); ctx.fillRect(sx, sy - s, 1, s * 2 + 1);
    }
    // glinsterend goud
    for (let i = 0; i < this.glints.length; i++) {
      const p = (t * 0.7 + h2(i, 12)) % 1;
      if (p > 0.12) continue;
      const [x, y] = this.glints[i], s = p < 0.06 ? 1 : 2;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - s, y, s * 2 + 1, 1); ctx.fillRect(x, y - s, 1, s * 2 + 1);
    }
  }

  drawPoort(ctx, t) {
    // banieren op de muur
    for (const bx of [196, 420]) {
      px(ctx, bx - 2, 50, 30, 3, '#6a4424');
      for (let x = 0; x < 26; x++) for (let y = 0; y < 60; y++) {
        if (y > 50 && Math.abs(x - 13) > (60 - y) * 1.3) continue;
        const dy = Math.round(Math.sin(t * 2 + x * 0.3) * 1);
        let col = x < 2 || x > 23 ? '#1c3470' : '#2c50b0';
        if (y > 14 && y < 40 && Math.abs(x - 13) < 8 - Math.max(0, y - 32)) col = (Math.abs(x - 13) <= 1 || Math.abs(y - 24) <= 1) ? '#2c50b0' : '#f0cc4a';
        ctx.fillStyle = col; ctx.fillRect(bx + x, 53 + y + dy, 1, 1);
      }
    }
    // schaduwen
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#000';
    ctx.fillRect(150, 214, 56, 6); ctx.fillRect(318, 214, 64, 6); ctx.fillRect(264, 220, 44, 4); ctx.fillRect(212, 218, 30, 4);
    ctx.globalAlpha = 1;
    const bob = Math.round(Math.sin(t * 1.8));
    ctx.drawImage(this.jonkvrouw, 148, 80);
    ctx.drawImage(this.bommel, 314, 66 + bob);
    const jump = this.line === 2 ? Math.round(Math.abs(Math.sin(t * 7)) * 6) : Math.round(Math.abs(Math.sin(t * 3)) * 1.5);
    ctx.drawImage(this.loek, 206, 152 - jump);
    drawKees(ctx, this.kees, 258, 172, t, 2);
    // hartjes als de jonkvrouw praat
    if (this.line === 1 || this.line === 3 || this.line === 4) {
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.45 + k / 3) % 1, hx = 266 + Math.sin(ph * 6 + k) * 8, hy = 100 - ph * 60;
        if (ph > 0.85) continue;
        ctx.fillStyle = '#e03050';
        for (const [a, b] of [[0, 0], [1, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]]) ctx.fillRect(Math.round(hx) + a, Math.round(hy) + b, 1, 1);
      }
    }
  }

  drawPolder(ctx, t) {
    // knotwilgen
    for (const [x, sc] of [[40, 1], [120, 0.8], [338, 0.9], [430, 1.1]]) {
      const y = 170, h = 20 * sc;
      px(ctx, x - 4 * sc, y - h, 8 * sc, h + 4, '#2a2028');
      for (let k = 0; k < 16; k++) { const a = -Math.PI / 2 + (k - 7.5) * 0.14 + Math.sin(t * 0.8 + k) * 0.03, L = (18 + (k % 3) * 6) * sc; for (let i = 0; i < L; i++) px(ctx, x + Math.cos(a) * i, y - h + Math.sin(a) * i, 1, 1, i > L * 0.6 ? '#4a5a3a' : '#2a2028'); }
    }
    // schuilhut van takken
    for (let i = 0; i < 26; i++) { const x0 = 60 + i * 2; for (let k = 0; k < 30 - Math.abs(i - 13) * 2; k++) px(ctx, x0 + k * 0.3, 210 - k, 1, 1, i % 3 ? '#4a3420' : '#3a2614'); }
    // zijn verzameling schoenen
    const shoeCols = ['#5a3a1e', '#2a2a2a', '#4a5a2a', '#7a4a2a', '#8a2a2a', '#3a3a5a', '#6a5a3a'];
    for (let i = 0; i < 7; i++) for (const dx of [0, 7]) { const x = 14 + i * 17 + dx, y = 216, c = shoeCols[i]; px(ctx, x, y - 6, 4, 6, c); px(ctx, x, y - 1, 7, 2, c); px(ctx, x, y + 1, 7, 1, '#1a1008'); px(ctx, x + 1, y - 5, 2, 1, '#c8b080'); }
    // kampvuur
    px(ctx, 158, 210, 26, 4, '#3a2410'); px(ctx, 162, 207, 18, 3, '#5a3a1e');
    flame(ctx, 171, 208, 7, t, 3, 1.3);
    // riet op de voorgrond
    for (let i = 0; i < 70; i++) { const x = (i * 37) % 480, h = 14 + (i % 5) * 4, sw = Math.sin(t * 1.5 + i) * 2; for (let k = 0; k < h; k++) px(ctx, x + sw * k / h, 238 - k, 1, 1, k > h - 4 ? '#8a6a3a' : '#2e4a1a'); }
    ctx.drawImage(this.knekkenbreut, 246, 98 + Math.round(Math.sin(t * 1.6)));
  }

  drawDaken(ctx, t) {
    // wolkjes langs de maan
    for (let i = 0; i < 3; i++) { const x = ((t * 6 + i * 170) % 620) - 70; for (let k = 0; k < 40; k++) px(ctx, x + k, 52 + i * 14 + Math.sin(k * 0.3) * 2, 1, 3, '#2a2a48'); }
    // rode vlag op het Valkhof
    px(ctx, 63, 50, 1, 22, '#3a2a1a');
    for (let x = 0; x < 12; x++) px(ctx, 64 + x, 51 + Math.round(Math.sin(t * 5 - x * 0.5) * x / 8), 1, 7, '#b02a1e');
    // orkpatrouille met fakkels beneden
    for (let i = 0; i < 4; i++) { const x = ((t * 12 + i * 26) % 560) - 40; px(ctx, x, 222, 3, 8, '#3e5a1e'); px(ctx, x - 1, 220, 5, 3, '#6a2a1a'); px(ctx, x + 4, 214, 1, 8, '#5a3a1e'); flame(ctx, x + 4, 214, 2, t, i * 7, 0.6); }
    ctx.drawImage(this.arend, 206, 66);
  }

  drawAalten(ctx, t) {
    for (let i = 0; i < 5; i++) { const x = ((t * 14 + i * 90) % 560) - 40, y = 40 + i * 7 + Math.sin(t + i) * 3, w = Math.floor(t * 4 + i) % 2; px(ctx, x, y, 1, 1, '#2a2a3a'); px(ctx, x - 1, y - w, 1, 1, '#2a2a3a'); px(ctx, x + 1, y - w, 1, 1, '#2a2a3a'); }
    // ridders te paard op de achtergrond
    const kn = UNIT_SPRITES.knight;
    for (let i = 0; i < 8; i++) { const x = 300 + i * 22 - ((t * 8) % 22), f = Math.floor(t * 6 + i) % 2; ctx.drawImage(kn.left[f], Math.round(x), 156 + (i % 2) * 4, kn.w * 1.5, kn.h * 1.5); }
    ctx.drawImage(this.ridder, 150, 78);
    // wapperende wimpel in groen en wit
    const lx = 150 + 1 + 58 + 16, ly = 80;
    for (let x = 0; x < 26; x++) { const dy = Math.round(Math.sin(t * 6 - x * 0.35) * x / 7); for (let y = 0; y < 9 - Math.floor(x / 4); y++) px(ctx, lx + x, ly + y + dy, 1, 1, y < (9 - Math.floor(x / 4)) / 2 ? '#2e7a3a' : '#f4f4f0'); }
  }

  drawToren(ctx, t) {
    // tafel met drankjes en een glazen bol
    px(ctx, 290, 178, 90, 6, '#6a4424'); px(ctx, 296, 184, 6, 20, '#4a2e16'); px(ctx, 368, 184, 6, 20, '#4a2e16');
    [['#e03050', 300], ['#30c060', 316], ['#a050f0', 352], ['#f0c030', 364]].forEach(([c, x], i) => { px(ctx, x, 166 - (i % 2) * 4, 7, 12 + (i % 2) * 4, c); px(ctx, x + 2, 160 - (i % 2) * 4, 3, 6, '#c8c8d0'); });
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) if (x * x + y * y <= 81) px(ctx, 334 + x, 166 + y, 1, 1, (x * x + y * y < 30 + 10 * Math.sin(t * 3)) ? '#c8f0ff' : '#5aa8e0');
    // zwevende kaarsen
    for (let i = 0; i < 5; i++) { const x = 140 + i * 48, y = 30 + (i % 2) * 14 + Math.sin(t * 1.3 + i) * 3; px(ctx, x, y, 3, 9, '#f0e8d0'); flame(ctx, x + 1, y, 1, t, i * 5, 0.5); }
    ctx.drawImage(this.professor, 176, 96);
    // tovervonken rond de staf
    for (let i = 0; i < 8; i++) { const a = t * 2.5 + i * 0.785, r = 9 + Math.sin(t * 3 + i) * 3; px(ctx, 182 + Math.cos(a) * r, 114 + Math.sin(a) * r * 0.8, 2, 2, i % 2 ? '#a0f0ff' : '#ffffff'); }
  }

  drawDubai(ctx, t) {
    PALM(ctx, 50, 210, 1.2); PALM(ctx, 432, 214, 1.4);
    // exotische troepen op kamelen op de duinrug
    for (let i = 0; i < 7; i++) { const x = 250 + i * 30 + ((t * 5) % 30), y = 176 + 8 * Math.sin((x) / 50 + 1) - 4; camel(ctx, Math.round(x), Math.round(y), '#4a2a2a'); px(ctx, Math.round(x) + 8, Math.round(y) - 16, 1, 6, '#c8ccd4'); }
    ctx.drawImage(this.wilbo, 160, 96 + Math.round(Math.sin(t * 1.4)));
  }

  drawDawn(ctx, t) {
    // vogels
    for (let i = 0; i < 5; i++) {
      const x = ((t * 14 + i * 70) % 560) - 40, y = 50 + i * 9 + Math.sin(t + i) * 4, wing = Math.floor(t * 4 + i) % 2;
      ctx.fillStyle = '#2a2030';
      ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y - wing, 1, 1); ctx.fillRect(x + 1, y - wing, 1, 1); ctx.fillRect(x - 2, y - 1 + wing, 1, 1); ctx.fillRect(x + 2, y - 1 + wing, 1, 1);
    }
    const big = (img, x, y, sc) => ctx.drawImage(img, Math.round(x), Math.round(y), img.width * sc, img.height * sc);
    big(BUILDING_SPRITES.townhall.img, 6, 64, 2);
    big(BUILDING_SPRITES.farm.img, 150, 128, 1.5);
    big(BUILDING_SPRITES.barracks.img, 410, 112, 1.3);
    // leger
    const U = k => UNIT_SPRITES[k];
    const cheer = this.line >= 2;
    for (let i = 0; i < 11; i++) { const f = cheer && (Math.floor(t * 4) + i) % 2 ? 2 : 0; big(U('archer').left[f], 178 + i * 24, 170 - (cheer ? (i + Math.floor(t * 4)) % 2 : 0), 2); }
    for (let i = 0; i < 10; i++) { const f = cheer && (Math.floor(t * 4) + i) % 2 ? 2 : 0; big(U('footman').left[f], 170 + i * 26, 190 - (cheer ? (i + Math.floor(t * 4) + 1) % 2 : 0), 2); }
    for (let i = 0; i < 3; i++) big(U('knight').left[0], 150 + i * 34, 206, 2);
    for (let i = 0; i < 3; i++) big(U('knight').left[0], 368 + i * 34, 206, 2);
    // banieren
    for (const bx of [264, 356]) {
      px(ctx, bx, 150, 2, 60, '#3a2a1a');
      for (let x = 0; x < 16; x++) { const dy = Math.round(Math.sin(t * 4 - x * 0.4) * x / 8); px(ctx, bx + 2 + x, 152 + dy, 1, 12, x > 5 && x < 10 ? '#f0cc4a' : '#2c50b0'); }
    }
    // heer Bommel en zijn vrienden vooraan
    const sm = (img, x, sc = 0.8) => { const w = Math.round(img.width * sc), h = Math.round(img.height * sc); ctx.drawImage(img, Math.round(x), 238 - h, w, h); };
    sm(this.ridder, 4); sm(this.knekkenbreut, 104); sm(this.arend, 156);
    const cheer2 = this.line >= 2 && Math.floor(t * 4) % 2 === 0;
    const bw = Math.round(this.bommel.width * 0.85), bh = Math.round(this.bommel.height * 0.85);
    ctx.drawImage(this.bommel, 206, 238 - bh - (cheer2 ? 3 : 0), bw, bh);
    sm(this.professor, 278); sm(this.wilbo, 332);
    drawKees(ctx, this.kees, 400, 210, t, 1);
  }
}

function wrap(s, n) {
  const out = []; let cur = '';
  for (const w of s.split(' ')) {
    if ((cur + ' ' + w).trim().length > n) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) out.push(cur);
  return out.slice(0, 3);
}
