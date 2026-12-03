// Filmische weergave van de pixel-art intro: licht, gloed, deeltjes, breedbeeld en dialogen met portretten.
import { SW, SH, FONT, FONT_TITLE } from './layout.js';
import { FIRES } from './intro.js';
import { HEROES, UNITS, ABILITIES, DIFFICULTY, KEES, ITEMS, WEAPONS } from './config.js';
import { isOpen } from './missions.js';
import { UNITS_ART } from './art.js';

const Z = SW / 480, BAR = 64;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const buf = mk(480, 300), bctx = buf.getContext('2d');
const LW = SW / 2, LH = SH / 2, light = mk(LW, LH), lctx = light.getContext('2d');
const bloom = mk(SW / 4, SH / 4), blctx = bloom.getContext('2d');
let vignette = null;

const rnd = (i, k) => { const x = Math.sin((i + 1) * 12.9898 * (k + 1) + 78.233) * 43758.5453; return x - Math.floor(x); };
const P = (x, y) => [x * Z, y * Z];

// licht per scène: [x, y (in 480x300), straal (in pixels van 1440 breed), kleur, sterkte]
const SCENES = {
  nijmegen: { ambient: 'rgb(90,90,160)', tint: 'rgba(255,140,80,0.18)',
    lights: t => FIRES.map((f, i) => [f.x, f.y - 4, 330 * (0.92 + 0.08 * Math.sin(t * 8 + i * 1.7)), '255,140,60', 1]),
    glow: 0.55, particles: 'embers' },
  gorbak: { ambient: 'rgb(85,75,130)', tint: 'rgba(255,110,70,0.18)',
    lights: t => [...[0, 1, 2, 3, 4, 5].map(i => [30 + i * 80, 158, 260 * (0.9 + 0.1 * Math.sin(t * 7 + i)), '255,130,50', 0.9]), [41, 160, 150, '255,170,90', 1], [141, 160, 150, '255,170,90', 1], [441, 160, 150, '255,170,90', 1], [200, 120, 380, '255,120,90', 0.45]],
    glow: 0.5, particles: 'embers' },
  burcht: { ambient: 'rgb(95,85,120)', tint: 'rgba(255,190,120,0.15)',
    lights: t => [[424, 175, 900 * (0.95 + 0.05 * Math.sin(t * 6)), '255,170,90', 1], [61, 76, 380, '150,170,255', 0.8], [224, 130, 220, '255,230,190', 0.35], [336, 120, 300, '255,210,150', 0.35]],
    glow: 0.4, rays: [61, 60, 0.62, '170,190,255', 0.12], particles: 'dust' },
  poort: { ambient: 'rgb(150,120,150)', tint: 'rgba(255,190,140,0.22)',
    lights: () => [[88, 150, 1100, '255,190,120', 1], [270, 140, 500, '255,200,150', 0.4]],
    glow: 0.4, rays: [88, 140, 0.15, '255,210,150', 0.16], particles: 'bokeh' },
  polder: { ambient: 'rgb(110,90,140)', tint: 'rgba(255,150,100,0.18)',
    lights: t => [[171, 204, 420 * (0.92 + 0.08 * Math.sin(t * 9)), '255,150,60', 1], [300, 150, 700, '255,170,120', 0.35]],
    glow: 0.5, particles: 'fireflies' },
  daken: { ambient: 'rgb(70,80,140)', tint: 'rgba(120,150,255,0.15)',
    lights: t => [[382, 62, 760, '170,190,255', 0.85], ...[0, 1, 2, 3].map(i => [((t * 12 + i * 26) % 560) - 36, 214, 150, '255,150,60', 0.8])],
    glow: 0.45, particles: null },
  aalten: { ambient: 'rgb(236,232,224)', tint: 'rgba(255,230,180,0.12)',
    lights: () => [[440, 10, 1500, '255,240,200', 1]],
    glow: 0.3, rays: [440, 10, 2.35, '255,245,210', 0.1], particles: null },
  toren: { ambient: 'rgb(80,70,120)', tint: 'rgba(160,140,255,0.15)',
    lights: t => [[334, 166, 420 * (0.9 + 0.1 * Math.sin(t * 3)), '140,210,255', 1], [182, 114, 300, '120,220,255', 0.9], ...[0, 1, 2, 3, 4].map(i => [141 + i * 48, 30 + (i % 2) * 14, 160, '255,200,120', 0.7])],
    glow: 0.55, particles: 'magic' },
  dubai: { ambient: 'rgb(230,170,140)', tint: 'rgba(255,170,100,0.2)',
    lights: () => [[150, 150, 1300, '255,200,140', 1]],
    glow: 0.45, rays: [150, 150, 0.05, '255,215,160', 0.12], particles: 'bokeh' },
  dawn: { ambient: 'rgb(170,140,160)', tint: 'rgba(255,190,130,0.2)',
    lights: () => [[372, 150, 1200, '255,200,140', 1], [300, 200, 600, '255,210,170', 0.4]],
    glow: 0.45, rays: [372, 150, 2.75, '255,220,170', 0.14], particles: 'bokeh' },
};

const PORTRAITS = {
  'Heer Bommel': i => [i.bommel, [14, 0, 46, 60]],
  'De jonkvrouw': i => [i.jonkvrouw, [14, 4, 34, 40]],
  'Loek': i => [i.loek, [3, 0, 34, 34]],
  'Kees': i => [i.kees, [0, 0, 28, 26]],
  'Gorbak Schedelbreker': i => [i.gorbak, [20, 0, 46, 48]],
  'Heer Knekkenbreut': i => [i.knekkenbreut, [14, 4, 32, 38]],
  'De Arend': i => [i.arend, [13, 2, 34, 40]],
  'Koen uit Aalten': i => [i.ridder, [42, 8, 30, 36]],
  'The Wizard of Oss': i => [i.professor, [12, 0, 36, 44]],
  'Wilbo': i => [i.wilbo, [16, 4, 40, 40]],
};
// Pixelportretten uit de intro, voor het keuzescherm en het infopaneel in het spel
const KIND_NAME = { hero: 'Heer Bommel', knekkenbreut: 'Heer Knekkenbreut', arend: 'De Arend', koen: 'Koen uit Aalten', professor: 'The Wizard of Oss', wilbo: 'Wilbo' };
export function heroPortrait(intro, kind) { const f = PORTRAITS[KIND_NAME[kind]]; return f ? f(intro) : null; }
export const NAME_COLOR = { 'De jonkvrouw': '#ffb0c0', 'Loek': '#a8d8ff', 'Kees': '#d0d0d8', 'Gorbak Schedelbreker': '#ff8060',
  'Heer Knekkenbreut': '#b8e8a0', 'De Arend': '#c8d0f0', 'Koen uit Aalten': '#90e0a0', 'The Wizard of Oss': '#c8b0ff', 'Wilbo': '#ff9ac8' };

function glowAt(o, x, y, r, rgb, a) {
  const g = o.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  o.fillStyle = g; o.fillRect(x - r, y - r, r * 2, r * 2);
}

function rays(o, x, y, ang, rgb, a, t) {
  o.save(); o.globalCompositeOperation = 'screen'; o.translate(x, y);
  for (let i = 0; i < 6; i++) {
    o.save(); o.rotate(ang + (i - 3) * 0.07 + Math.sin(t * 0.3 + i) * 0.01);
    const g = o.createLinearGradient(0, 0, 1300, 0); g.addColorStop(0, `rgba(${rgb},${a * (0.7 + 0.3 * Math.sin(t * 0.8 + i * 2))})`); g.addColorStop(1, `rgba(${rgb},0)`);
    o.fillStyle = g; o.beginPath(); o.moveTo(0, 0); o.lineTo(1300, -24 - i * 6); o.lineTo(1300, 24 + i * 6); o.closePath(); o.fill(); o.restore();
  }
  o.restore();
}

function particles(o, kind, t) {
  o.save(); o.globalCompositeOperation = 'screen';
  if (!kind) { /* geen deeltjes */ }
  else if (kind === 'embers') for (let i = 0; i < 120; i++) {
    const ph = (t * (0.06 + rnd(i, 1) * 0.08) + rnd(i, 2)) % 1, x = rnd(i, 3) * SW + Math.sin(t + i) * 20 + ph * 80, y = SH - 160 - ph * 640, s = 1.5 + rnd(i, 4) * 2.5;
    const a = Math.sin(ph * Math.PI) * 0.9; glowAt(o, x, y, s * 4, '255,150,60', a * 0.35); o.fillStyle = `rgba(255,${180 + rnd(i, 5) * 60 | 0},90,${a})`; o.fillRect(x - s / 2, y - s / 2, s, s);
  }
  else if (kind === 'dust') for (let i = 0; i < 80; i++) {
    const x = (rnd(i, 1) * SW + t * (6 + rnd(i, 2) * 10)) % SW, y = 120 + rnd(i, 3) * 560 + Math.sin(t * 0.7 + i) * 12, a = 0.3 + 0.5 * Math.abs(Math.sin(t * 0.8 + i));
    o.fillStyle = `rgba(255,236,200,${a})`; o.fillRect(x, y, 2.5, 2.5);
  }
  else if (kind === 'fireflies') for (let i = 0; i < 40; i++) {
    const x = (rnd(i, 1) * SW + Math.sin(t * 0.4 + i) * 40), y = 420 + rnd(i, 3) * 260 + Math.sin(t * 0.9 + i * 2) * 20, a = 0.35 + 0.55 * Math.abs(Math.sin(t * 1.3 + i));
    glowAt(o, x, y, 9, '200,255,120', a * 0.4); o.fillStyle = `rgba(230,255,170,${a})`; o.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  else if (kind === 'magic') for (let i = 0; i < 70; i++) {
    const a = t * (0.3 + rnd(i, 1) * 0.5) + rnd(i, 2) * 6.283, r = 120 + rnd(i, 3) * 380, x = 560 + Math.cos(a) * r, y = 420 + Math.sin(a) * r * 0.5, al = 0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i));
    glowAt(o, x, y, 7, '140,220,255', al * 0.45); o.fillStyle = `rgba(220,245,255,${al})`; o.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  else if (kind === 'bokeh') for (let i = 0; i < 26; i++) {
    const x = (rnd(i, 1) * SW + t * (8 + rnd(i, 2) * 12)) % SW, y = 140 + rnd(i, 3) * 520 + Math.sin(t * 0.5 + i) * 20, r = 10 + rnd(i, 4) * 22;
    glowAt(o, x, y, r, '255,215,170', 0.18 + 0.12 * Math.sin(t + i));
  }
  o.restore();
}

function wrapLines(o, text, w) {
  const out = []; let line = '';
  for (const wd of text.split(' ')) { if (o.measureText(line + wd).width > w && line) { out.push(line.trim()); line = ''; } line += wd + ' '; }
  if (line.trim()) out.push(line.trim());
  return out;
}

// teken de achtergrondscène met licht en effecten
export function cinematic(o, intro, t, bg) {
  const S = SCENES[bg];
  bctx.imageSmoothingEnabled = false;
  intro.drawScene(bctx, t, bg);
  o.imageSmoothingEnabled = false;
  o.drawImage(buf, 0, 0, SW, SH);
  o.imageSmoothingEnabled = true;
  o.globalCompositeOperation = 'soft-light'; o.fillStyle = S.tint; o.fillRect(0, 0, SW, SH); o.globalCompositeOperation = 'source-over';
  // licht (op halve resolutie)
  lctx.globalCompositeOperation = 'source-over'; lctx.fillStyle = S.ambient; lctx.fillRect(0, 0, LW, LH);
  lctx.globalCompositeOperation = 'lighter';
  const L = S.lights(t);
  for (const [x, y, r, rgb, a] of L) glowAt(lctx, x * Z / 2, y * Z / 2, r / 2, rgb, a);
  o.globalCompositeOperation = 'multiply'; o.drawImage(light, 0, 0, SW, SH);
  o.globalCompositeOperation = 'screen';
  for (const [x, y, r, rgb, a] of L) glowAt(o, x * Z, y * Z, r * 0.42, rgb, a * S.glow * 0.6);
  o.globalCompositeOperation = 'source-over';
  if (S.rays) { const [x, y, ang, rgb, a] = S.rays; rays(o, x * Z, y * Z, ang, rgb, a, t); }
  particles(o, S.particles, t);
  // gloed (bloom) via een verkleinde kopie
  blctx.imageSmoothingEnabled = true; blctx.clearRect(0, 0, bloom.width, bloom.height); blctx.drawImage(o.canvas, 0, 0, bloom.width, bloom.height);
  o.save(); o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 0.32; o.globalCompositeOperation = 'screen'; o.drawImage(bloom, 0, 0, o.canvas.width, o.canvas.height); o.restore();
  // vignet en breedbeeldbalken
  if (!vignette) { vignette = mk(SW, SH); const v = vignette.getContext('2d'), g = v.createRadialGradient(SW / 2, SH / 2, SH * 0.3, SW / 2, SH / 2, SW * 0.62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.62)'); v.fillStyle = g; v.fillRect(0, 0, SW, SH); }
  o.drawImage(vignette, 0, 0);
  o.fillStyle = '#000'; o.fillRect(0, 0, SW, BAR); o.fillRect(0, SH - BAR, SW, BAR);
}

export function drawIntro(o, intro) {
  const t = intro.t, bg = intro.cur.bg, L = intro.lineObj, text = L.t.slice(0, intro.typed);
  cinematic(o, intro, t, bg);
  if (intro.scene === 0 && intro.line === 0) {
    o.save(); o.textAlign = 'center'; o.textBaseline = 'middle'; o.font = `700 64px ${FONT_TITLE}`;
    o.shadowColor = 'rgba(255,120,40,0.9)'; o.shadowBlur = 30; o.fillStyle = '#ffe6b0'; o.globalAlpha = Math.min(1, intro.lineT); o.fillText('Anno 1247', SW / 2, 160); o.restore();
  }
  if (!L.s) {
    o.save(); o.textAlign = 'center'; o.textBaseline = 'middle'; o.font = `italic 500 34px ${FONT}`;
    o.shadowColor = 'rgba(0,0,0,0.95)'; o.shadowBlur = 12; o.fillStyle = '#f4ead4';
    const lines = wrapLines(o, text, 1180);
    lines.forEach((ln, i) => o.fillText(ln, SW / 2, SH - BAR - 40 - (lines.length - 1 - i) * 42));
    o.restore();
  } else dialog(o, intro, L.s, text);
  o.save(); o.textAlign = 'right'; o.textBaseline = 'middle'; o.font = `500 18px ${FONT}`; o.fillStyle = 'rgba(220,200,160,0.75)';
  o.fillText('Klik: verder   ·   Esc: overslaan', SW - 28, SH - BAR / 2); o.restore();
}

function dialog(o, intro, name, text) {
  const x = 190, y = SH - BAR - 178, w = 1060, h = 150, pf = PORTRAITS[name];
  o.save();
  o.fillStyle = 'rgba(10,8,14,0.74)'; o.beginPath(); o.roundRect(x, y, w, h, 20); o.fill();
  const g = o.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0)'); o.fillStyle = g; o.fill();
  o.strokeStyle = 'rgba(232,196,110,0.9)'; o.lineWidth = 2; o.stroke();
  let tx = x + 40;
  if (pf) {
    const [img, [sx, sy, sw, sh]] = pf(intro), cx = x + 90, cy = y + h / 2 - 10, sc = 150 / sw;
    o.save(); o.beginPath(); o.arc(cx, cy, 82, 0, 7); o.clip();
    const bg = o.createRadialGradient(cx, cy - 20, 10, cx, cy, 90); bg.addColorStop(0, '#5a4a7a'); bg.addColorStop(1, '#151020'); o.fillStyle = bg; o.fillRect(cx - 90, cy - 90, 180, 180);
    o.imageSmoothingEnabled = false; o.drawImage(img, sx, sy, sw, sh, cx - sw * sc / 2, cy - 72, sw * sc, sh * sc); o.restore();
    o.strokeStyle = '#e8c46e'; o.lineWidth = 5; o.beginPath(); o.arc(cx, cy, 82, 0, 7); o.stroke();
    tx = x + 200;
  }
  o.textAlign = 'left'; o.textBaseline = 'alphabetic';
  o.font = `700 30px ${FONT_TITLE}`; o.fillStyle = NAME_COLOR[name] || '#f0cc6a'; o.fillText(name, tx, y + 48);
  o.font = `500 29px ${FONT}`; o.fillStyle = '#f4ead4';
  wrapLines(o, text, x + w - tx - 40).slice(0, 3).forEach((ln, i) => o.fillText(ln, tx, y + 90 + i * 34));
  o.restore();
}

export function drawTitle(o, intro, t, blink) {
  cinematic(o, intro, t, 'nijmegen');
  o.save(); o.textAlign = 'center'; o.textBaseline = 'middle';
  o.font = `700 84px ${FONT_TITLE}`; o.shadowColor = 'rgba(255,120,40,0.85)'; o.shadowBlur = 36; o.fillStyle = '#ffe2a0'; o.fillText('De Slag om Nijmegen', SW / 2, 220);
  o.shadowBlur = 0; o.fillStyle = '#d0a850'; o.fillRect(SW / 2 - 330, 280, 660, 2);
  o.font = `italic 500 30px ${FONT}`; o.shadowColor = 'rgba(0,0,0,0.9)'; o.shadowBlur = 10; o.fillStyle = '#f4ead4';
  o.fillText('Heer Bommel de Beuker moet Nijmegen heroveren op de orks.', SW / 2, 322);
  if (blink) { o.font = `700 34px ${FONT_TITLE}`; o.fillStyle = '#ffffff'; o.fillText('Klik om te beginnen', SW / 2, 640); }
  o.font = `500 20px ${FONT}`; o.fillStyle = 'rgba(230,210,170,0.8)'; o.fillText('Een real-time strategy game · gebouwd met Claude', SW / 2, SH - BAR / 2);
  o.restore();
}

// ---------- Kies je held ----------
const CARD = { w: 218, h: 560, gap: 12, y: 200 };
export function heroCards() {
  const x0 = (SW - (HEROES.length * CARD.w + (HEROES.length - 1) * CARD.gap)) / 2;
  return HEROES.map((h, i) => ({ h, x: x0 + i * (CARD.w + CARD.gap), y: CARD.y, w: CARD.w, h2: CARD.h }));
}

export function drawSelect(o, intro, t, mx, my) {
  cinematic(o, intro, t, 'dawn');
  o.fillStyle = 'rgba(8,6,12,0.62)'; o.fillRect(0, 0, SW, SH);
  o.save(); o.textAlign = 'center'; o.textBaseline = 'middle';
  o.font = `700 60px ${FONT_TITLE}`; o.shadowColor = 'rgba(255,140,50,0.8)'; o.shadowBlur = 28; o.fillStyle = '#ffe2a0'; o.fillText('Kies je held', SW / 2, 108);
  o.shadowBlur = 8; o.shadowColor = 'rgba(0,0,0,0.9)';
  o.font = `italic 500 25px ${FONT}`; o.fillStyle = '#f4ead4'; o.fillText('Met wie trek je ten strijde? De anderen komen je tijdens het gevecht te hulp.', SW / 2, 160);
  o.restore();
  let hover = null;
  for (const c of heroCards()) {
    const { h, x, y, w } = c, H = c.h2, on = mx >= x && mx < x + w && my >= y && my < y + H;
    if (on) hover = h.id;
    const u = UNITS[h.unit], a = ABILITIES[u.ability], col = NAME_COLOR[u.name] || (h.id === 'bommel' ? '#f0cc6a' : '#f0cc6a');
    const lift = on ? -8 : 0;
    o.save(); o.translate(0, lift);
    o.fillStyle = on ? 'rgba(40,30,52,0.94)' : 'rgba(18,14,24,0.88)'; o.beginPath(); o.roundRect(x, y, w, H, 16); o.fill();
    const gg = o.createLinearGradient(0, y, 0, y + H); gg.addColorStop(0, 'rgba(255,255,255,0.10)'); gg.addColorStop(0.4, 'rgba(255,255,255,0)'); o.fillStyle = gg; o.fill();
    if (on) { o.shadowColor = 'rgba(255,200,100,0.9)'; o.shadowBlur = 24; }
    o.strokeStyle = on ? '#ffe08a' : 'rgba(208,168,80,0.75)'; o.lineWidth = on ? 3 : 2; o.beginPath(); o.roundRect(x, y, w, H, 16); o.stroke(); o.shadowBlur = 0;
    // portret
    const pf = PORTRAITS[u.name] || (h.id === 'bommel' ? PORTRAITS['Heer Bommel'] : null), cx = x + w / 2, cy = y + 96;
    if (pf) {
      const [img, [sx, sy, sw, sh]] = pf(intro), sc = 138 / Math.max(sw, sh);
      o.save(); o.beginPath(); o.arc(cx, cy, 72, 0, 7); o.clip();
      const bg = o.createRadialGradient(cx, cy - 20, 10, cx, cy, 80); bg.addColorStop(0, '#5a4a7a'); bg.addColorStop(1, '#151020'); o.fillStyle = bg; o.fillRect(cx - 80, cy - 80, 160, 160);
      o.imageSmoothingEnabled = false; o.drawImage(img, sx, sy, sw, sh, cx - sw * sc / 2, cy - sh * sc / 2 + 2, sw * sc, sh * sc); o.restore();
      o.strokeStyle = on ? '#ffe08a' : '#e8c46e'; o.lineWidth = 4; o.beginPath(); o.arc(cx, cy, 72, 0, 7); o.stroke();
    }
    o.textAlign = 'center'; o.textBaseline = 'middle';
    let ty = y + 196;
    o.font = `700 23px ${FONT_TITLE}`; o.fillStyle = col;
    for (const ln of wrapLines(o, h.name, w - 24)) { o.fillText(ln, cx, ty); ty += 28; }
    o.font = `italic 500 19px ${FONT}`; o.fillStyle = '#c8b898'; o.fillText('uit ' + h.from, cx, ty); ty += 26;
    o.fillStyle = 'rgba(208,168,80,0.6)'; o.fillRect(x + 24, ty, w - 48, 1.5); ty += 22;
    o.font = `700 15px ${FONT_TITLE}`; o.fillStyle = '#bca880'; o.fillText('VAARDIGHEID', cx, ty); ty += 24;
    o.font = `700 21px ${FONT}`; o.fillStyle = '#ffe080'; o.fillText(a.name, cx, ty); ty += 26;
    o.font = `500 18px ${FONT}`; o.fillStyle = '#f0e6d0';
    for (const ln of wrapLines(o, a.text, w - 28)) { o.fillText(ln, cx, ty); ty += 22; }
    ty += 12;
    o.font = `700 15px ${FONT_TITLE}`; o.fillStyle = '#bca880'; o.fillText('VOORDEEL', cx, ty); ty += 24;
    o.font = `500 18px ${FONT}`; o.fillStyle = '#a8e890';
    for (const ln of wrapLines(o, h.bonus, w - 28)) { o.fillText(ln, cx, ty); ty += 22; }
    o.font = `500 15px ${FONT}`; o.fillStyle = '#a89878';
    o.fillText(`Leven ${u.hp} · Aanval ${u.dmg}${u.ranged ? ' · afstand' : ''}`, cx, y + H - 28);
    o.restore();
  }
  o.save(); o.textAlign = 'center'; o.textBaseline = 'middle';
  o.font = `500 20px ${FONT}`; o.fillStyle = 'rgba(230,210,170,0.85)'; o.shadowColor = 'rgba(0,0,0,0.9)'; o.shadowBlur = 6;
  o.fillText('Klik op een held, of druk op 1 t/m 6', SW / 2, SH - 52);
  o.restore();
  return hover;
}

// ---------- Campagnekaart ----------
const MAPV = { cx: 520, cy: 478, hw: 440, hh: 220 };
const LIST = { x: 1000, y: 150, w: 416, h: 84, gap: 8 };
// vriendenmissies: ronde knoppen onder de lijst
const sideBadges = side => side.map((m, i) => ({ m, x: LIST.x + 44 + i * 84, y: 784, r: 32 }));
function sideTip(o, m, ok, isDone, progress) {
  const w = 440, h = 118, x = LIST.x - w - 16, y = 726;
  o.save(); o.fillStyle = 'rgba(255,248,225,0.96)'; o.beginPath(); o.roundRect(x, y, w, h, 10); o.fill(); o.strokeStyle = '#a02018'; o.lineWidth = 2; o.stroke();
  o.textAlign = 'left'; o.textBaseline = 'middle';
  o.font = `700 14px ${FONT_TITLE}`; o.fillStyle = '#a02018'; o.fillText(m.kicker, x + 18, y + 22);
  o.font = `700 23px ${FONT_TITLE}`; o.fillStyle = '#3a2210'; o.fillText(m.title, x + 18, y + 50);
  o.font = `500 17px ${FONT}`; o.fillStyle = '#5a4024'; o.fillText(m.teaser, x + 18, y + 78);
  const tag = isDone ? 'Gewonnen' + (progress.best[m.id] ? ' · ' + DIFFICULTY[progress.best[m.id]].name : '') : ok ? 'Speelbaar' : `Gaat open als ${UNITS[m.friend].name} zich bij je voegt`;
  o.font = `700 13px ${FONT_TITLE}`; o.fillStyle = isDone ? '#2c58c0' : ok ? '#a02018' : '#8a7a60'; o.fillText(tag.toUpperCase(), x + 18, y + 102);
  o.restore();
}
const toMap = (tx, ty) => [MAPV.cx + (tx - ty) * MAPV.hw / 96, MAPV.cy - MAPV.hh + (tx + ty) * MAPV.hh / 96];
let parchment = null;
function makeParchment() {
  const c = document.createElement('canvas'); c.width = SW; c.height = SH; const o = c.getContext('2d');
  const g = o.createRadialGradient(SW / 2, SH / 2, 100, SW / 2, SH / 2, 900); g.addColorStop(0, '#ecdcb4'); g.addColorStop(0.7, '#d6bc88'); g.addColorStop(1, '#8a6a3a');
  o.fillStyle = g; o.fillRect(0, 0, SW, SH);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { o.fillStyle = `rgba(${r() < 0.5 ? '120,90,50' : '255,245,220'},${r() * 0.06})`; o.beginPath(); o.arc(r() * SW, r() * SH, 4 + r() * 40, 0, 7); o.fill(); }
  return c;
}
export function missionCards(missions) {
  return missions.map((m, i) => ({ m, x: LIST.x, y: LIST.y + i * (LIST.h + LIST.gap), w: LIST.w, h: LIST.h }));
}
export function missionAt(missions, mx, my, side = []) {
  for (const b of sideBadges(side)) if (Math.hypot(mx - b.x, my - b.y) < b.r + 4) return b.m;
  for (const c of missionCards(missions)) if (mx >= c.x && mx < c.x + c.w && my >= c.y && my < c.y + c.h) return c.m;
  for (const m of [...missions, ...side]) { const [x, y] = toMap(...m.at); if (Math.hypot(mx - x, my - y) < 26) return m; }
  return null;
}

const CONT = { x: MAPV.cx - 250, y: 752, w: 500, h: 70 };
const BURCHT_BTN = { x: 40, y: SH - 116, w: 270, h: 64 };
export function burchtBtnAt(mx, my) { const b = BURCHT_BTN; return mx >= b.x && mx < b.x + b.w && my >= b.y && my < b.y + b.h; }
function paw(o, x, y) {
  o.fillStyle = '#c86a9a'; o.beginPath(); o.ellipse(x, y + 3, 6, 5, 0, 0, 7); o.fill();
  for (const [dx, dy] of [[-6, -4], [-2, -8], [3, -8], [7, -4]]) { o.beginPath(); o.arc(x + dx, y + dy, 2.4, 0, 7); o.fill(); }
}
export function continueAt(mx, my) { return mx >= CONT.x && mx < CONT.x + CONT.w && my >= CONT.y && my < CONT.y + CONT.h; }

export function drawCampaign(o, t, mini, missions, progress, mx, my, saved = null, side = [], portrait = null) {
  if (!parchment) parchment = makeParchment();
  o.drawImage(parchment, 0, 0);
  // de streek als oude landkaart
  o.save();
  o.beginPath(); o.moveTo(MAPV.cx, MAPV.cy - MAPV.hh); o.lineTo(MAPV.cx + MAPV.hw, MAPV.cy); o.lineTo(MAPV.cx, MAPV.cy + MAPV.hh); o.lineTo(MAPV.cx - MAPV.hw, MAPV.cy); o.closePath();
  o.save(); o.clip();
  o.transform(MAPV.hw / 96, MAPV.hh / 96, -MAPV.hw / 96, MAPV.hh / 96, MAPV.cx, MAPV.cy - MAPV.hh);
  o.filter = 'sepia(0.85) saturate(0.8) brightness(1.05)'; o.globalAlpha = 0.85; o.imageSmoothingEnabled = true;
  o.drawImage(mini, 0, 0); o.filter = 'none'; o.globalAlpha = 1;
  o.restore();
  o.strokeStyle = '#5a3c18'; o.lineWidth = 4; o.stroke(); o.strokeStyle = 'rgba(90,60,24,0.4)'; o.lineWidth = 12; o.stroke();
  o.restore();
  // windroos
  o.save(); o.translate(130, 210); o.fillStyle = '#5a3c18'; o.strokeStyle = '#5a3c18';
  for (let i = 0; i < 4; i++) { o.rotate(Math.PI / 2); o.beginPath(); o.moveTo(0, -38); o.lineTo(7, 0); o.lineTo(-7, 0); o.fill(); }
  o.font = `700 20px ${FONT_TITLE}`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('N', 0, -52); o.restore();
  // titel
  o.save(); o.textAlign = 'center'; o.textBaseline = 'middle';
  o.font = `700 54px ${FONT_TITLE}`; o.fillStyle = '#4a2c10'; o.fillText('De veldtocht', MAPV.cx, 90);
  o.font = `italic 500 24px ${FONT}`; o.fillStyle = '#6a4a24'; o.fillText('Van Wyler naar het Valkhof', MAPV.cx, 136);
  o.restore();
  // route
  const done = new Set(progress.done);
  const pts = missions.map(m => toMap(...m.at));
  o.save(); o.lineCap = 'round';
  o.setLineDash([10, 10]); o.strokeStyle = 'rgba(120,30,20,0.45)'; o.lineWidth = 4;
  o.beginPath(); pts.forEach(([x, y], i) => i ? o.lineTo(x, y) : o.moveTo(x, y)); o.stroke();
  o.setLineDash([]); o.strokeStyle = '#a02018'; o.lineWidth = 6;
  let n = 0; while (n < missions.length - 1 && done.has(missions[n].id)) n++;
  if (n > 0) { o.beginPath(); for (let i = 0; i <= n; i++) i ? o.lineTo(...pts[i]) : o.moveTo(...pts[i]); o.stroke(); }
  o.restore();
  const hover = missionAt(missions, mx, my, side);
  // markeringen
  missions.forEach((m, i) => {
    const [x, y] = pts[i], ok = isOpen(m, progress), isDone = done.has(m.id), on = hover === m;
    const r = on ? 22 : 18, pulse = ok && !isDone ? 4 + 3 * Math.sin(t * 4) : 0;
    if (pulse) { o.strokeStyle = 'rgba(200,40,20,0.5)'; o.lineWidth = 3; o.beginPath(); o.arc(x, y, r + pulse, 0, 7); o.stroke(); }
    o.fillStyle = isDone ? '#2c58c0' : ok ? '#b02818' : '#8a7a60'; o.beginPath(); o.arc(x, y, r, 0, 7); o.fill();
    o.strokeStyle = '#f0e0b0'; o.lineWidth = 3; o.stroke();
    o.fillStyle = '#fff'; o.font = `700 20px ${FONT_TITLE}`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(String(m.nr), x, y + 1);
    o.font = `italic 600 19px ${FONT}`; o.fillStyle = '#3a2210'; o.fillText(m.place, x, y + r + 16);
  });
  for (const m of side) {
    if (!isOpen(m, progress)) continue;
    const [x, y] = toMap(...m.at), on = hover === m, r = on ? 17 : 14;
    o.save(); o.fillStyle = done.has(m.id) ? '#2c58c0' : '#d08a18'; o.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.55 : r * 1.25; o.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    o.closePath(); o.fill(); o.strokeStyle = '#f0e0b0'; o.lineWidth = 2; o.stroke();
    o.font = `italic 600 17px ${FONT}`; o.fillStyle = '#3a2210'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(m.place, x, y + r + 16);
    o.restore();
  }
  // lijst met missies
  for (const c of missionCards(missions)) {
    const { m, x, y, w, h } = c, ok = isOpen(m, progress), isDone = done.has(m.id), on = hover === m;
    o.save();
    o.fillStyle = on && ok ? 'rgba(255,248,225,0.95)' : 'rgba(250,238,205,0.78)'; o.beginPath(); o.roundRect(x, y, w, h, 10); o.fill();
    o.strokeStyle = on && ok ? '#a02018' : '#7a5a2a'; o.lineWidth = on && ok ? 3 : 1.5; o.stroke();
    o.fillStyle = isDone ? '#2c58c0' : ok ? '#b02818' : '#8a7a60'; o.beginPath(); o.arc(x + 40, y + h / 2, 22, 0, 7); o.fill();
    o.fillStyle = '#fff'; o.font = `700 22px ${FONT_TITLE}`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(String(m.nr), x + 40, y + h / 2 + 1);
    o.textAlign = 'left';
    o.font = `700 22px ${FONT_TITLE}`; o.fillStyle = ok ? '#3a2210' : '#7a6a50'; o.fillText(m.title, x + 76, y + 24);
    o.font = `500 17px ${FONT}`; o.fillStyle = ok ? '#5a4024' : '#8a7a60'; o.fillText(m.teaser, x + 76, y + 50);
    if (KEES[m.id] && progress.items.includes(KEES[m.id].item)) paw(o, x + w - 30, y + 30);
    const tag = isDone ? 'Gewonnen' + (progress.best[m.id] ? ' · ' + DIFFICULTY[progress.best[m.id]].name : '') : !ok ? `Win eerst missie ${m.nr - 1}` : m.skirmish ? 'Vrije slag' : 'Speelbaar';
    o.font = `700 14px ${FONT_TITLE}`; o.fillStyle = isDone ? '#2c58c0' : ok ? '#a02018' : '#8a7a60'; o.fillText(tag.toUpperCase(), x + 76, y + 72);
    o.restore();
  }
  // vriendenmissies
  if (side.length) {
    o.save(); o.textAlign = 'left'; o.textBaseline = 'middle';
    o.font = `700 18px ${FONT_TITLE}`; o.fillStyle = '#6a3c18'; o.fillText('VRIENDENMISSIES', LIST.x, 726);
    o.fillStyle = 'rgba(106,60,24,0.35)'; o.fillRect(LIST.x + 176, 726, LIST.w - 176, 1.5);
    o.restore();
    for (const b of sideBadges(side)) {
      const { m, x, y, r } = b, ok = isOpen(m, progress), isDone = done.has(m.id), on = hover === m;
      o.save();
      if (ok && !isDone) { o.strokeStyle = 'rgba(200,40,20,0.5)'; o.lineWidth = 3; o.beginPath(); o.arc(x, y, r + 4 + 3 * Math.sin(t * 4), 0, 7); o.stroke(); }
      o.fillStyle = isDone ? '#2c58c0' : ok ? '#b02818' : '#8a7a60'; o.beginPath(); o.arc(x, y, r + (on ? 3 : 0), 0, 7); o.fill();
      o.fillStyle = ok ? '#f4e4c0' : '#cfc4ac'; o.beginPath(); o.arc(x, y, r - 4 + (on ? 3 : 0), 0, 7); o.fill();
      o.clip(); if (!ok) o.filter = 'grayscale(1) opacity(0.6)';
      const pf = portrait && portrait(m.friend), a = UNITS_ART[m.friend];
      if (pf && pf[0]) { const [img, [sx, sy, sw, sh]] = pf, k2 = (r * 2.1) / Math.max(sw, sh); o.imageSmoothingEnabled = false; o.drawImage(img, sx, sy, sw, sh, x - sw * k2 / 2, y - sh * k2 / 2 + 4, sw * k2, sh * k2); o.imageSmoothingEnabled = true; }
      else if (a) o.drawImage(a.right[0], x - 86, y - 92, 176, 185);
      o.filter = 'none';
      o.restore();
      o.save(); o.strokeStyle = '#f0e0b0'; o.lineWidth = 3; o.beginPath(); o.arc(x, y, r + (on ? 3 : 0), 0, 7); o.stroke();
      if (!ok) { o.fillStyle = '#5a4a30'; o.beginPath(); o.roundRect(x + 12, y + 10, 18, 14, 3); o.fill(); o.strokeStyle = '#5a4a30'; o.lineWidth = 2.5; o.beginPath(); o.arc(x + 21, y + 10, 5, Math.PI, 0); o.stroke(); }
      if (isDone) { o.fillStyle = '#2c58c0'; o.beginPath(); o.arc(x + 22, y - 22, 10, 0, 7); o.fill(); o.strokeStyle = '#fff'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(x + 17, y - 22); o.lineTo(x + 21, y - 18); o.lineTo(x + 27, y - 26); o.stroke(); }
      o.restore();
      if (on) sideTip(o, m, ok, isDone, progress);
    }
  }
  o.save(); o.textAlign = 'center'; o.textBaseline = 'middle'; o.font = `italic 500 20px ${FONT}`; o.fillStyle = '#5a3c18';
  o.fillText('Kies een missie om te beginnen', LIST.x + LIST.w / 2, LIST.y - 24);
  o.restore();
  // terug naar de burcht
  { const b = BURCHT_BTN, on = burchtBtnAt(mx, my);
    o.save(); o.fillStyle = on ? 'rgba(90,60,30,0.95)' : 'rgba(70,46,22,0.88)'; o.beginPath(); o.roundRect(b.x, b.y, b.w, b.h, 12); o.fill();
    o.strokeStyle = '#f0e0b0'; o.lineWidth = on ? 3 : 2; o.stroke(); o.textAlign = 'center'; o.textBaseline = 'middle';
    o.font = `700 22px ${FONT_TITLE}`; o.fillStyle = '#fff4dc'; o.fillText('Naar de burcht', b.x + b.w / 2, b.y + 24);
    o.font = `italic 500 16px ${FONT}`; o.fillStyle = '#f4dcc0'; o.fillText('koffie, goud, wapens en meer', b.x + b.w / 2, b.y + 46); o.restore(); }
  // verder spelen met een opgeslagen spel
  let onCont = false;
  if (saved) {
    const m = [...missions, ...side].find(x => x.id === saved.mission), { x, y, w, h } = CONT;
    onCont = continueAt(mx, my);
    o.save();
    o.fillStyle = onCont ? '#b8301e' : '#a02018'; o.beginPath(); o.roundRect(x, y, w, h, 12); o.fill();
    o.strokeStyle = '#f0e0b0'; o.lineWidth = onCont ? 3 : 2; o.stroke();
    o.textAlign = 'center'; o.textBaseline = 'middle';
    o.font = `700 26px ${FONT_TITLE}`; o.fillStyle = '#fff4dc'; o.fillText('Verder spelen', x + w / 2, y + 25);
    const mm = Math.floor(saved.time / 60), ss = String(Math.floor(saved.time % 60)).padStart(2, '0');
    const at = new Date(saved.savedAt), when = `${at.getDate()}-${at.getMonth() + 1} om ${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`;
    o.font = `italic 500 18px ${FONT}`; o.fillStyle = '#f4dcc0'; o.fillText(`${m ? m.title : ''} · ${mm}:${ss} gespeeld · opgeslagen ${when}`, x + w / 2, y + 52);
    o.restore();
  }
  return onCont ? 'continue' : burchtBtnAt(mx, my) ? 'burcht' : hover && isOpen(hover, progress) ? hover : null;
}

// ---------- Briefing ----------
export function briefingWords(m) { return m.briefing.split(' ').length; }
const DIFF_BTN = Object.keys(DIFFICULTY).map((id, i) => ({ id, x: 1010, y: 300 + i * 78, w: 330, h: 66 }));
export function briefingDiffAt(mx, my) { const b = DIFF_BTN.find(b => mx >= b.x && mx < b.x + b.w && my >= b.y && my < b.y + b.h); return b ? b.id : null; }
// rechts in de briefing: moeilijkheid, Kees en de bonussen uit de burcht
function briefingSide(o, m, p, mx, my) {
  o.save(); o.textBaseline = 'middle'; o.textAlign = 'left';
  o.font = `700 20px ${FONT_TITLE}`; o.fillStyle = '#d0a850'; o.fillText('MOEILIJKHEID', 1010, 276);
  for (const b of DIFF_BTN) {
    const D = DIFFICULTY[b.id], on = p.difficulty === b.id, hov = mx >= b.x && mx < b.x + b.w && my >= b.y && my < b.y + b.h;
    o.fillStyle = on ? 'rgba(140,40,24,0.92)' : hov ? 'rgba(70,40,30,0.9)' : 'rgba(20,14,12,0.8)'; o.beginPath(); o.roundRect(b.x, b.y, b.w, b.h, 9); o.fill();
    o.strokeStyle = on ? '#ffe08a' : 'rgba(208,168,80,0.5)'; o.lineWidth = on ? 2.5 : 1.2; o.stroke();
    o.font = `700 21px ${FONT_TITLE}`; o.fillStyle = on ? '#fff0d0' : '#e8d8b8'; o.fillText(D.name, b.x + 16, b.y + 22);
    o.font = `500 16px ${FONT}`; o.fillStyle = on ? '#f4dcc0' : '#b8a888'; o.fillText(D.text, b.x + 16, b.y + 46);
  }
  let y = 560;
  const k = KEES[m.id];
  if (k) { o.font = `700 18px ${FONT_TITLE}`; o.fillStyle = '#ffb0d8'; o.fillText(p.items.includes(k.item) ? `Kees gevonden: ${ITEMS[k.item].name}` : 'Kees zit hier ergens verstopt...', 1010, y); y += 30; }
  const bonus = [];
  if (p.buffs.cafeine) bonus.push('Cafeïne: helden de eerste minuten sneller');
  if (p.buffs.gold) bonus.push(`Schatkamer: +${p.buffs.gold} startgoud`);
  if (p.buffs.gepompt) bonus.push('Gepompt: helden 25% meer levens');
  if (bonus.length || p.weapon) {
    o.font = `700 18px ${FONT_TITLE}`; o.fillStyle = '#d0a850'; o.fillText('UIT DE BURCHT', 1010, y); y += 26;
    o.font = `500 17px ${FONT}`; o.fillStyle = '#f0e6d0';
    o.fillText(`Wapen van Bommel: ${WEAPONS[p.weapon].name}`, 1010, y); y += 24;
    for (const b of bonus) { o.fillText(b, 1010, y); y += 24; }
  }
  o.restore();
}
export function drawBriefing(o, intro, t, m, shown, p = null, mx = 0, my = 0) {
  cinematic(o, intro, t, m.scene || 'dawn');
  const g = o.createLinearGradient(0, 0, SW, 0); g.addColorStop(0, 'rgba(6,4,10,0.88)'); g.addColorStop(0.62, 'rgba(6,4,10,0.7)'); g.addColorStop(1, 'rgba(6,4,10,0.2)');
  o.fillStyle = g; o.fillRect(0, BAR, SW, SH - 2 * BAR);
  const x = 110;
  o.save(); o.textAlign = 'left'; o.textBaseline = 'middle'; o.shadowColor = 'rgba(0,0,0,0.9)'; o.shadowBlur = 8;
  o.font = `700 22px ${FONT_TITLE}`; o.fillStyle = '#d0a850'; o.fillText(m.kicker || `MISSIE ${m.nr}`, x, 140);
  o.font = `700 58px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText(m.title, x, 196);
  o.fillStyle = '#d0a850'; o.fillRect(x, 236, 520, 2);
  o.font = `italic 500 29px ${FONT}`; o.fillStyle = '#f4ead4';
  const words = m.briefing.split(' '), text = words.slice(0, Math.floor(shown)).join(' ');
  wrapLines(o, '“' + text + (shown >= words.length ? '”' : ''), 820).forEach((ln, i) => o.fillText(ln, x, 290 + i * 40));
  if (shown >= words.length) {
    const gy = 290 + wrapLines(o, '“' + m.briefing + '”', 820).length * 40 + 40;
    o.font = `700 22px ${FONT_TITLE}`; o.fillStyle = '#d0a850'; o.fillText('DOELEN', x, gy);
    o.font = `500 24px ${FONT}`; o.fillStyle = '#f0e6d0';
    m.goals.forEach((gl, i) => { o.fillStyle = '#d0a850'; o.fillRect(x + 4, gy + 34 + i * 34, 9, 9); o.fillStyle = '#f0e6d0'; o.fillText(gl, x + 26, gy + 39 + i * 34); });
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    o.font = `700 34px ${FONT_TITLE}`; o.fillStyle = `rgba(255,255,255,${pulse})`; o.fillText('Ten strijde!', x, SH - BAR - 50);
    o.font = `500 19px ${FONT}`; o.fillStyle = 'rgba(230,210,170,0.8)'; o.fillText('klik om te beginnen · Esc terug naar de kaart', x + 230, SH - BAR - 48);
  }
  o.restore();
  if (p) briefingSide(o, m, p, mx, my);
}
