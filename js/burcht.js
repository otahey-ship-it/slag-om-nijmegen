// De burcht van heer Bommel: rondlopen van bovenaf, met minispellen.
// Koffiebar (Sage Dual Boiler), schatkamer (goud tellen), wapenkast, CrossFit-gym en de tuinkamer met haardvuur.
// Wat je hier verdient (cafeïne, goud, gepompt) geldt voor de volgende missie.
import { SW, SH, FONT, FONT_TITLE } from './layout.js';
import { WEAPONS, KEES, ITEMS, BURCHT } from './config.js';
import { MISSIONS, loadProgress, setWeapon, addBuff, setRecord } from './missions.js';

const R = 15; // straal van het poppetje voor botsingen
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- plattegrond ----------
// muren als rechthoeken [x, y, w, h]; openingen zijn deuren
const WALLS = [
  [40, 60, 1360, 22], [40, 60, 22, 820], [1378, 60, 22, 820],
  [40, 858, 640, 22], [760, 858, 640, 22],                       // buitenmuur met poort
  [420, 60, 20, 150], [420, 270, 20, 180], [420, 510, 20, 190],  // links: deuren naar koffie, wapens, tuinkamer
  [1000, 60, 20, 150], [1000, 270, 20, 180], [1000, 510, 20, 190], // rechts: schatkamer, gym, tuin
  [62, 330, 358, 20], [62, 600, 358, 20],                       // tussen koffie / wapens / tuinkamer
  [1020, 330, 358, 20], [1020, 600, 358, 20],                   // tussen schat / gym / tuin
];
// meubels waar je niet doorheen loopt
const SOLID = [
  [80, 84, 320, 54],        // aanrecht met de Sage
  [610, 420, 220, 110],     // grote tafel met de krijgskaart
  [670, 92, 100, 66],       // troon
  [1100, 168, 180, 70],     // telbank in de schatkamer
  [1040, 84, 90, 60], [1250, 84, 110, 56], // kisten
  [70, 360, 34, 220],       // wapenrekken
  [1240, 352, 110, 26],     // rek in de gym
  [74, 650, 50, 120],       // haard
  [160, 760, 150, 52],      // bank
  [1150, 700, 90, 90],      // fontein
];
const HELP_KEY = 'slag-burcht-uitleg';
const HELP_BTN = { x: SW - 520, y: 14, w: 40, h: 36 };
const HOT = [
  { id: 'koffie', x: 220, y: 158, label: 'Koffie zetten met de Sage' },
  { id: 'goud', x: 1190, y: 258, label: 'Goud tellen' },
  { id: 'wapen', x: 140, y: 470, label: 'Een wapen kiezen' },
  { id: 'gym', x: 1200, y: 470, label: 'Een workout doen' },
  { id: 'bank', x: 235, y: 735, label: 'Even chillen bij het haardvuur' },
  { id: 'kaart', x: 720, y: 552, label: 'Naar de krijgskaart (campagne)' },
  { id: 'poort', x: 720, y: 830, label: 'De burcht uit, ten strijde' },
];
const FRIEND_NPC = [
  { id: 'knekkenbreut', after: 'wyler', x: 500, y: 380, name: 'Heer Knekkenbreut', line: 'Ik heb hier negentien paar schoenen staan. Welke past het best bij orks meppen?' },
  { id: 'professor', after: 'zyfflich', x: 940, y: 380, name: 'The Wizard of Oss', line: 'Zoals ik al zei: koffie is óók een toverdrank. Wetenschappelijk bewezen. Door mij.' },
  { id: 'koen', after: 'zyfflich', x: 520, y: 640, name: 'Koen uit Aalten', line: 'Een goede leider kiest zijn wapen met zorg. Ik zou die wapenkast maar eens bekijken.' },
  { id: 'arend', after: 'ooijpolder', x: 470, y: 120, name: 'De Arend', line: '...ik sta hier al de hele tijd. Jij zag me gewoon niet.' },
  { id: 'wilbo', after: 'waalbrug', x: 960, y: 640, name: 'Wilbo', line: 'Schat, die gym is fabulous. Voel eens aan mijn armen. Nee echt, voel!' },
];

function hitWall(x, y) {
  for (const [wx, wy, ww, wh] of [...WALLS, ...SOLID]) if (x + R > wx && x - R < wx + ww && y + R * 0.6 > wy && y - R * 0.4 < wy + wh) return true;
  return false;
}

// ---------- tekenhulp ----------
function rr(o, x, y, w, h, r, fill, stroke, lw = 1.5) { o.beginPath(); o.roundRect(x, y, w, h, r); if (fill) { o.fillStyle = fill; o.fill(); } if (stroke) { o.strokeStyle = stroke; o.lineWidth = lw; o.stroke(); } }
function lin(o, x0, y0, x1, y1, stops) { const g = o.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; }
function rad(o, x, y, r0, r1, stops) { const g = o.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; }

function planks(o, x, y, w, h, base) {
  o.fillStyle = base; o.fillRect(x, y, w, h);
  let s = 3;
  for (let yy = y; yy < y + h; yy += 18) {
    let off = (s = (s * 7919) % 101) % 60;
    for (let xx = x - off; xx < x + w; xx += 110 + (s % 40)) {
      s = (s * 7919) % 101;
      o.fillStyle = `rgba(${s % 2 ? '255,230,190' : '40,20,5'},${0.04 + (s % 5) * 0.012})`; o.fillRect(Math.max(x, xx), yy, Math.min(110, x + w - xx), 18);
      o.fillStyle = 'rgba(40,20,5,0.35)'; if (xx > x) o.fillRect(xx, yy, 1.5, 18);
    }
    o.fillStyle = 'rgba(40,20,5,0.4)'; o.fillRect(x, yy, w, 1.5);
  }
}
function stone(o, x, y, w, h, base, size = 40) {
  o.fillStyle = base; o.fillRect(x, y, w, h);
  let s = 11;
  for (let yy = y; yy < y + h; yy += size) for (let xx = x + ((yy / size) % 2 ? size / 2 : 0) - size; xx < x + w; xx += size) {
    s = (s * 16807) % 2147483647; const v = (s % 100) / 100;
    o.fillStyle = `rgba(${v > 0.5 ? '255,250,240' : '0,0,0'},${0.03 + Math.abs(v - 0.5) * 0.12})`;
    o.fillRect(Math.max(x, xx + 1), yy + 1, Math.min(size - 2, x + w - xx - 1), Math.min(size - 2, y + h - yy - 1));
    o.strokeStyle = 'rgba(0,0,0,0.22)'; o.lineWidth = 1; o.strokeRect(Math.max(x, xx) + 0.5, yy + 0.5, Math.min(size, x + w - xx), Math.min(size, y + h - yy));
  }
}
function grass(o, x, y, w, h) {
  o.fillStyle = lin(o, 0, y, 0, y + h, [[0, '#5a8a3a'], [1, '#4a7a30']]); o.fillRect(x, y, w, h);
  let s = 5;
  for (let i = 0; i < w * h / 90; i++) { s = (s * 16807) % 2147483647; const px = x + (s % w), py = y + ((s >> 8) % h); o.fillStyle = s % 3 ? 'rgba(120,180,70,0.5)' : 'rgba(30,60,20,0.35)'; o.fillRect(px, py, 1.5, 3); }
}

// ---------- personen van bovenaf (driekwart) ----------
// y is de plek van de voeten. dir: 'down' | 'up' | 'left' | 'right'
export function person(o, x, y, p) {
  const s = p.scale || 1, ph = p.phase || 0, dir = p.dir || 'down';
  const step = Math.sin(ph) * 3 * s, bob = Math.abs(Math.sin(ph)) * 1.2 * s;
  o.save(); o.translate(x, y); o.scale(s, s);
  o.fillStyle = 'rgba(0,0,0,0.28)'; o.beginPath(); o.ellipse(0, 0, 15, 6, 0, 0, 7); o.fill();
  o.translate(0, -bob / s);
  const side = dir === 'left' || dir === 'right', fl = dir === 'left' ? -1 : 1;
  // benen en laarzen
  o.fillStyle = p.legs || '#3a2a1a';
  if (side) { o.fillRect(-4 + step, -14, 6, 12); o.fillRect(-2 - step, -14, 6, 12); o.fillStyle = p.boots || '#2a1a0e'; o.fillRect(-5 + step + fl * 2, -4, 9, 5); o.fillRect(-3 - step + fl * 2, -4, 9, 5); }
  else { o.fillRect(-8, -14 + (dir === 'down' ? step * 0.4 : -step * 0.4), 6, 12); o.fillRect(2, -14 - (dir === 'down' ? step * 0.4 : -step * 0.4), 6, 12); o.fillStyle = p.boots || '#2a1a0e'; o.fillRect(-9, -4 + step * 0.4, 8, 5); o.fillRect(1, -4 - step * 0.4, 8, 5); }
  if (p.dress) { o.fillStyle = lin(o, -14, 0, 14, 0, [[0, p.dress], [1, shadeHex(p.dress, -0.3)]]); o.beginPath(); o.moveTo(-9, -30); o.lineTo(9, -30); o.lineTo(14, -1); o.lineTo(-14, -1); o.fill(); }
  // cape achter het lijf
  if (p.cape && dir !== 'up') { o.fillStyle = shadeHex(p.cape, -0.2); o.beginPath(); o.moveTo(-13, -36); o.lineTo(13, -36); o.lineTo(side ? 4 * -fl + 12 : 15, -8); o.lineTo(side ? 4 * -fl - 12 : -15, -8); o.fill(); }
  // lijf
  const bw = p.wide ? 30 : 24;
  o.fillStyle = lin(o, -bw / 2, 0, bw / 2, 0, [[0, shadeHex(p.tunic, 0.15)], [1, shadeHex(p.tunic, -0.3)]]);
  o.beginPath(); o.roundRect(-bw / 2, -38, bw, 26, 7); o.fill();
  if (p.stripe) { o.fillStyle = p.stripe; o.fillRect(-3, -37, 6, 24); }
  if (p.belt) { o.fillStyle = p.belt; o.fillRect(-bw / 2, -17, bw, 3.5); o.fillStyle = '#e0c060'; o.fillRect(-2.5, -17.5, 5, 4.5); }
  if (p.scarf) { o.fillStyle = p.scarf; o.beginPath(); o.ellipse(0, -37, 12, 4.5, 0, 0, 7); o.fill(); o.fillRect(4, -37, 5, 15); }
  // armen
  const sw = side ? 0 : Math.sin(ph) * 3;
  o.fillStyle = p.sleeve || p.tunic;
  const arm = (ax, dy) => { o.beginPath(); o.roundRect(ax - 4, -36 + dy, 8, 18, 4); o.fill(); o.fillStyle = p.skin; o.beginPath(); o.arc(ax, -16 + dy, 4, 0, 7); o.fill(); o.fillStyle = p.sleeve || p.tunic; };
  if (side) arm(fl * 2 + Math.sin(ph) * 4, 0); else { arm(-bw / 2 - 2, sw); arm(bw / 2 + 2, -sw); }
  if (p.bare) { o.fillStyle = p.skin; o.beginPath(); o.roundRect(-bw / 2 - 6, -36, 8, 16, 4); o.roundRect(bw / 2 - 2, -36, 8, 16, 4); o.fill(); }
  // wapen
  if (p.weapon && dir !== 'up') drawWeaponSmall(o, side ? fl * 10 : bw / 2 + 4, -20, p.weapon, side ? fl : 1);
  if (p.held) p.held(o, bw);
  // hoofd
  o.fillStyle = p.skin; o.beginPath(); o.arc(0, -48, 10, 0, 7); o.fill();
  if (p.bald) { o.fillStyle = 'rgba(255,255,255,0.35)'; o.beginPath(); o.arc(-3, -53, 3.5, 0, 7); o.fill(); }
  else if (dir === 'up') { o.fillStyle = p.hair; o.beginPath(); o.arc(0, -49, 10.5, 0, 7); o.fill(); }
  else {
    o.fillStyle = p.hair;
    if (p.curls) { for (const [cx, cy] of [[-9, -50], [-7, -57], [0, -60], [7, -57], [9, -50], [-10, -43], [10, -43]]) { o.beginPath(); o.arc(cx, cy, 4.6, 0, 7); o.fill(); } }
    else { o.beginPath(); o.arc(0, -51, 10.5, Math.PI * 1.02, Math.PI * 1.98); o.fill(); o.fillRect(-10.5, -53, 4, 8); if (!side) o.fillRect(6.5, -53, 4, 8); }
  }
  if (p.hat) p.hat(o);
  if (dir !== 'up') {
    const ex = side ? fl * 4 : 0;
    if (p.shades) { o.fillStyle = '#111'; o.fillRect(-8 + ex, -50, 16, 4); }
    else { o.fillStyle = p.eyes || '#2a1a10'; if (side) o.fillRect(ex + fl * 1, -49, 2.2, 2.4); else { o.fillRect(-5, -49, 2.4, 2.6); o.fillRect(3, -49, 2.4, 2.6); } }
    if (p.beard) { o.fillStyle = p.beard; o.beginPath(); o.moveTo(-8 + ex, -45); o.lineTo(8 + ex, -45); o.lineTo(4 + ex, -36); o.lineTo(-4 + ex, -36); o.fill(); }
    if (p.smile) { o.strokeStyle = 'rgba(80,30,20,0.8)'; o.lineWidth = 1.2; o.beginPath(); o.arc(ex, -44, 3, 0.2, Math.PI - 0.2); o.stroke(); }
  }
  o.restore();
}
function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function drawWeaponSmall(o, x, y, w, fl) {
  o.save(); o.translate(x, y); o.scale(fl, 1); o.rotate(-0.5); o.lineCap = 'round';
  o.strokeStyle = '#5a3a1c'; o.lineWidth = 3; o.beginPath(); o.moveTo(0, 6); o.lineTo(0, -18); o.stroke();
  if (w === 'zwaard') { o.strokeStyle = '#e8ecf4'; o.lineWidth = 3.5; o.beginPath(); o.moveTo(0, -4); o.lineTo(0, -30); o.stroke(); o.strokeStyle = '#f0cc4a'; o.lineWidth = 3; o.beginPath(); o.moveTo(-6, -4); o.lineTo(6, -4); o.stroke(); }
  else if (w === 'bijl') { o.fillStyle = '#c8ccd4'; o.beginPath(); o.moveTo(0, -16); o.quadraticCurveTo(12, -24, 13, -10); o.quadraticCurveTo(8, -6, 0, -9); o.fill(); }
  else { o.fillStyle = '#8a8e98'; o.fillRect(-8, -24, 16, 10); o.fillStyle = '#b8bcc6'; o.fillRect(-8, -24, 16, 3); }
  o.restore();
}

const BOMMEL = { tunic: '#f0cc4a', stripe: '#2c58c0', cape: '#2c58c0', hair: '#3a2210', skin: '#e8b890', belt: '#5a3a1a', legs: '#4a3a2a', wide: true };
const LOOKS = {
  jonkvrouw: { dress: '#8a3a6a', tunic: '#a84a80', hair: '#5a3420', skin: '#f0c4a0', curls: true, smile: true },
  loek: { tunic: '#e05a3a', stripe: '#f0cc4a', hair: '#7a5030', skin: '#f4caa8', scale: 0.62, smile: true, legs: '#2c58c0' },
  knekkenbreut: { tunic: '#4e6a32', belt: '#6a4424', hair: '#e8b890', skin: '#e8b890', bald: true, beard: '#e8c860', eyes: '#5ab0ff', legs: '#3a4a2a', wide: true },
  professor: { dress: '#3a2c8a', tunic: '#4a3ca0', hair: '#f0f0f0', skin: '#e8c4a0', beard: '#f4f4f4', hat: o => { o.fillStyle = '#3a2c8a'; o.beginPath(); o.ellipse(0, -55, 15, 4, 0, 0, 7); o.fill(); o.beginPath(); o.moveTo(-9, -56); o.lineTo(5, -84); o.lineTo(9, -56); o.fill(); o.fillStyle = '#f0d060'; o.fillRect(0, -70, 3, 3); } },
  koen: { tunic: '#2e8a3a', stripe: '#f0f0e8', hair: '#c8a060', skin: '#e8b890', legs: '#3a3a2a', hat: o => { o.fillStyle = '#6a6a5a'; o.beginPath(); o.arc(0, -52, 11, Math.PI, 0); o.fill(); o.fillRect(-13, -53, 26, 3); } },
  arend: { tunic: '#2a2c36', dress: '#1e2028', hair: '#26282f', skin: '#d8a880', hat: o => { o.fillStyle = '#26282f'; o.beginPath(); o.moveTo(-12, -40); o.lineTo(0, -66); o.lineTo(12, -40); o.fill(); o.fillStyle = '#1a1a20'; o.fillRect(-9, -47, 18, 6); } },
  wilbo: { tunic: '#38b0a8', belt: '#f0cc4a', hair: '#2a1a10', skin: '#d8a070', shades: true, scarf: '#ff9ac8', wide: true, legs: '#e8e0d0' },
};

// ---------- de burcht ----------
export class Burcht {
  constructor(sound, cb) {
    this.s = sound; this.cb = cb; // cb: { toMap, intro }
    this.bg = null; this.keys = {}; this.mouse = { x: 0, y: 0 };
    this.enter();
  }
  enter() {
    this.x = 720; this.y = 760; this.dir = 'up'; this.phase = 0; this.goal = null; this.goalHot = null;
    this.game = null; this.sit = false; this.t = 0; this.loekA = 0; this.bubble = null;
    this.p = loadProgress();
    let seen = false; try { seen = localStorage.getItem(HELP_KEY) === '1'; } catch { /* geen opslag */ }
    this.help = !seen;
    if (seen) this.say('Welkom thuis, heer Bommel. Loop naar een gouden pijltje en druk op E. Met H zie je de uitleg.', 6);
  }
  closeHelp() {
    this.help = false; try { localStorage.setItem(HELP_KEY, '1'); } catch { /* geen opslag */ }
    this.say('Welkom thuis, heer Bommel. Loop naar een gouden pijltje en druk op E.', 5);
  }
  say(text, dur = 4, who = null) { this.bubble = { text, who, t: dur }; }

  // ---------- invoer ----------
  onKey(e, down) {
    const k = e.key.toLowerCase();
    this.keys[k] = down;
    if (!down) return;
    if (this.game) { if (e.repeat) { if (k === ' ' || k === 'enter') e.preventDefault(); return; } this.game.key(k, e); return; }
    if (this.help) { if (k === 'escape' || k === 'e' || k === 'enter' || k === ' ' || k === 'h') { e.preventDefault(); this.closeHelp(); } return; }
    if (k === 'h' || k === '?') { this.help = true; return; }
    // zittend: Esc, E, spatie, Enter of een looptoets laat Bommel opstaan
    if (this.sit) { if (['escape', 'e', 'enter', ' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd', 'z', 'q'].includes(k)) { e.preventDefault(); this.standUp(); } return; }
    if (k === 'escape') { this.cb.toMap(); return; }
    if (k === 'e' || k === 'enter' || k === ' ') { e.preventDefault(); const h = this.nearHot(); if (h) this.use(h); else { const n = this.nearNpc(); if (n) this.talk(n); } }
  }
  onKeyUp(e) { this.keys[e.key.toLowerCase()] = false; if (this.game && this.game.keyUp) this.game.keyUp(e.key.toLowerCase()); }
  onMouseMove(x, y) { this.mouse.x = x; this.mouse.y = y; }
  onMouseDown(x, y, btn) {
    this.s.init();
    if (this.game) { this.game.click(x, y, btn); return; }
    if (this.help) { this.closeHelp(); return; }
    if (x >= HELP_BTN.x && x < HELP_BTN.x + HELP_BTN.w && y >= HELP_BTN.y && y < HELP_BTN.y + HELP_BTN.h) { this.help = true; this.s.play('click'); return; }
    if (this.sit) { this.clickSit(x, y); return; }
    const h = HOT.find(h => Math.hypot(h.x - x, h.y - y) < 46);
    const n = this.npcs().find(n => Math.hypot(n.x - x, n.y - 30 - y) < 34);
    if (h) { this.goal = [h.x, h.y]; this.goalHot = h; }
    else if (n) { this.goal = [n.x, n.y + 30]; this.goalHot = { npc: n }; }
    else { this.goal = [x, y]; this.goalHot = null; }
  }
  onMouseUp(x, y) { if (this.game && this.game.release) this.game.release(x, y); }

  nearHot() { return HOT.find(h => Math.hypot(h.x - this.x, h.y - this.y) < 62); }
  nearNpc() { return this.npcs().find(n => Math.hypot(n.x - this.x, n.y - this.y) < 70); }

  npcs() {
    const done = this.p.done, list = [
      { id: 'jonkvrouw', x: 200, y: 788, name: 'De jonkvrouw', sitting: true },
      { id: 'loek', x: 1195 + Math.cos(this.loekA) * 105, y: 745 + Math.sin(this.loekA) * 62, name: 'Loek', dir: Math.cos(this.loekA + Math.PI / 2) > 0 ? 'right' : 'left' },
    ];
    for (const f of FRIEND_NPC) if (done.includes(f.after)) list.push({ ...f });
    return list;
  }

  talk(n) {
    if (n.id === 'loek') {
      const miss = MISSIONS.find(m => KEES[m.id] && !this.p.items.includes(KEES[m.id].item));
      this.say(miss ? `Papa! Ik denk dat Kees zich verstopt in "${miss.title}", ${KEES[miss.id].where}!` : 'Papa, Kees heeft al zijn spullen terug! Mag ik nu ook mee vechten?', 5, 'Loek');
    } else if (n.id === 'jonkvrouw') {
      const lines = ['Pas goed op jezelf, schat. En neem een koffie mee voor onderweg.', 'Kees ligt lekker bij het vuur. Voor zolang het duurt...', 'Ga je weer naar de gym? Je bent al sterk genoeg, hoor.'];
      this.say(lines[Math.floor(Math.random() * lines.length)], 4.5, 'De jonkvrouw');
    } else if (n.id === 'knekkenbreut' && !this.p.done.includes('schoenendief')) {
      this.say('Kijk dat rek! Leeg! Die Sluipvoet heeft al mijn schoenen gejat. Op de krijgskaart staat waar hij heen is gerend.', 6, n.name);
    } else if (n.id === 'koen' && !this.p.done.includes('band')) {
      this.say('Er staan ork-blijdes op de hellingen boven Wyler. Easy Company staat klaar. Op de krijgskaart, als je zover bent.', 6, n.name);
    } else if (n.id === 'professor' && !this.p.done.includes('toverproef')) {
      this.say('De proef van de berg wacht op mij. Ik heb het raadsel al bijna opgelost. Bijna. Kijk op de krijgskaart.', 6, n.name);
    } else if (n.id === 'arend' && !this.p.done.includes('schaduw')) {
      this.say('...Nijmegen. Ik ken een gat in de westmuur. Kijk op de krijgskaart als je wilt dat ik ga.', 6, n.name);
    } else if (n.id === 'wilbo' && !this.p.done.includes('karavaan')) {
      this.say('Schat, mijn kamelen staan nog in het Heumensoord, vol goud en tapijten! Kijk even op de krijgskaart bij de vriendenmissies?', 6, n.name);
    } else this.say(n.line, 5, n.name);
    this.s.play('select');
  }

  use(h) {
    this.s.play('click');
    if (h.id === 'koffie') this.game = new Coffee(this);
    else if (h.id === 'goud') this.game = new GoldCount(this);
    else if (h.id === 'wapen') this.game = new Armory(this);
    else if (h.id === 'gym') this.game = new Gym(this);
    else if (h.id === 'bank') { this.preSit = [this.x, this.y]; this.sit = true; this.x = 235; this.y = 772; this.dir = 'down'; this.say('Aaah. Even niks. Het vuur knispert, Kees snurkt zachtjes.', 4); }
    else if (h.id === 'kaart' || h.id === 'poort') this.cb.toMap();
  }
  closeGame(msg) { this.game = null; this.p = loadProgress(); if (msg) this.say(msg, 5); }

  // ---------- bijwerken ----------
  update(dt) {
    this.t += dt; this.loekA += dt * 0.9;
    if (this.bubble) { this.bubble.t -= dt; if (this.bubble.t <= 0) this.bubble = null; }
    if (this.game) { this.game.update(dt); return; }
    if (this.sit || this.help) return;
    let dx = 0, dy = 0;
    const K = this.keys;
    if (K.arrowleft || K.a || K.q) dx -= 1; if (K.arrowright || K.d) dx += 1;
    if (K.arrowup || K.w || K.z) dy -= 1; if (K.arrowdown || K.s) dy += 1;
    if (dx || dy) { this.goal = null; this.goalHot = null; }
    else if (this.goal) {
      const gx = this.goal[0] - this.x, gy = this.goal[1] - this.y, d = Math.hypot(gx, gy);
      if (d < 8 || (this.goalHot && d < 40)) {
        const gh = this.goalHot; this.goal = null; this.goalHot = null;
        if (gh) { if (gh.npc) this.talk(gh.npc); else this.use(gh); }
      } else { dx = gx / d; dy = gy / d; }
    }
    if (dx || dy) {
      const l = Math.hypot(dx, dy), sp = 230 * dt;
      dx /= l; dy /= l;
      const nx = this.x + dx * sp, ny = this.y + dy * sp;
      let moved = false;
      if (!hitWall(nx, this.y)) { this.x = nx; moved = true; }
      if (!hitWall(this.x, ny)) { this.y = ny; moved = true; }
      if (!moved && this.goal) this.goal = null;
      this.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      this.phase += dt * 11;
    } else this.phase = 0;
  }

  // ---------- tekenen ----------
  draw(o) {
    o.textAlign = 'left'; o.textBaseline = 'alphabetic';
    if (!this.bg) this.bg = this.paintStatic();
    o.drawImage(this.bg, 0, 0);
    this.drawLive(o);
    // personen en het poppetje, gesorteerd op diepte
    const actors = this.npcs().map(n => ({ y: n.y, draw: () => this.drawNpc(o, n) }));
    actors.push({ y: this.y, draw: () => {
      if (this.sit) person(o, this.x, this.y - 6, { ...BOMMEL, weapon: null, dir: 'down' });
      else person(o, this.x, this.y, { ...BOMMEL, dir: this.dir, phase: this.phase, weapon: this.p.weapon });
    } });
    actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
    this.drawLight(o);
    // gouden pijltjes boven de plekken waar je iets kunt doen
    const h = !this.game && !this.sit && !this.help && (this.nearHot() || null), n = !this.game && !this.sit && !this.help && !h && this.nearNpc();
    if (!this.game && !this.sit) for (const p of HOT) {
      if (p === h) continue;
      const bob = Math.sin(this.t * 3 + p.x * 0.01) * 5, mx = p.x, my = p.y - 70 + bob;
      o.save(); o.globalAlpha = 0.85;
      o.fillStyle = 'rgba(0,0,0,0.35)'; o.beginPath(); o.moveTo(mx - 11 + 2, my - 8 + 2); o.lineTo(mx + 11 + 2, my - 8 + 2); o.lineTo(mx + 2, my + 6 + 2); o.fill();
      o.fillStyle = '#f0c850'; o.strokeStyle = '#6a4a10'; o.lineWidth = 2; o.beginPath(); o.moveTo(mx - 11, my - 8); o.lineTo(mx + 11, my - 8); o.lineTo(mx, my + 6); o.closePath(); o.fill(); o.stroke();
      o.restore();
    }
    if (h || n) {
      const tx = h ? h.label : `Praten met ${n.name}`, bx = (h || n).x, by = (h ? h.y : n.y) - 80;
      o.save(); o.font = `600 19px ${FONT}`; const w = o.measureText(tx).width + 60;
      const pulse = 1 + Math.sin(this.t * 5) * 0.04; o.translate(bx, by); o.scale(pulse, pulse); o.translate(-bx, -by);
      rr(o, bx - w / 2, by - 18, w, 36, 18, 'rgba(20,12,8,0.88)', '#e8c46e');
      rr(o, bx - w / 2 + 8, by - 11, 24, 22, 5, '#e8c46e'); o.fillStyle = '#2a1a0a'; o.font = `700 15px ${FONT}`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('E', bx - w / 2 + 20, by + 1);
      o.fillStyle = '#fff4dc'; o.font = `600 19px ${FONT}`; o.textAlign = 'left'; o.fillText(tx, bx - w / 2 + 40, by + 1); o.restore();
    }
    // tekstballon
    if (this.bubble) {
      o.save(); o.font = `500 21px ${FONT}`; o.textBaseline = 'middle';
      const lines = wrap(o, this.bubble.text, 760), w = 820, hgt = 30 + lines.length * 28 + (this.bubble.who ? 26 : 0), x = (SW - w) / 2, y = SH - hgt - 24;
      o.globalAlpha = Math.min(1, this.bubble.t * 2);
      rr(o, x, y, w, hgt, 14, 'rgba(16,10,6,0.9)', '#d0a850', 2);
      let yy = y + 26;
      if (this.bubble.who) { o.font = `700 19px ${FONT_TITLE}`; o.fillStyle = '#f0cc6a'; o.fillText(this.bubble.who, x + 28, yy); yy += 28; o.font = `500 21px ${FONT}`; }
      o.fillStyle = '#f4ead4'; lines.forEach((l, i) => o.fillText(l, x + 28, yy + i * 28)); o.restore();
    }
    // titel en hulp
    o.save(); o.textBaseline = 'middle';
    rr(o, 20, 14, 330, 36, 10, 'rgba(16,10,6,0.75)');
    o.font = `700 20px ${FONT_TITLE}`; o.fillStyle = '#f0cc6a'; o.fillText('De burcht van heer Bommel', 34, 33);
    const bf = []; const P = this.p;
    if (P.buffs.cafeine) bf.push('cafeïne'); if (P.buffs.gold) bf.push(`+${P.buffs.gold} goud`); if (P.buffs.gepompt) bf.push('gepompt');
    rr(o, SW - 470, 14, 450, 36, 10, 'rgba(16,10,6,0.75)');
    o.font = `500 17px ${FONT}`; o.fillStyle = '#e8d8b8'; o.textAlign = 'right';
    o.fillText(bf.length ? `Bonus voor de volgende missie: ${bf.join(', ')}` : 'Nog geen bonus voor de volgende missie', SW - 34, 33);
    // hulpknop
    const B = HELP_BTN, hov = this.mouse.x >= B.x && this.mouse.x < B.x + B.w && this.mouse.y >= B.y && this.mouse.y < B.y + B.h;
    rr(o, B.x, B.y, B.w, B.h, 10, hov ? 'rgba(120,80,20,0.9)' : 'rgba(16,10,6,0.75)', '#e8c46e');
    o.textAlign = 'center'; o.font = `700 20px ${FONT_TITLE}`; o.fillStyle = '#f0cc6a'; o.fillText('?', B.x + B.w / 2, B.y + B.h / 2 + 1);
    o.restore();
    // vaste besturingsbalk onderin (niet tijdens een gesprek of minispel)
    if (!this.game && !this.help && !this.bubble) this.drawControls(o);
    if (this.sit) this.drawSit(o);
    if (this.game) this.game.draw(o);
    if (this.help && !this.game) this.drawHelp(o);
  }

  drawControls(o) {
    const items = this.sit ? [['Esc / E', 'opstaan']] : [['← ↑ → ↓', 'lopen (of klik)'], ['E', 'doen of praten'], ['H', 'uitleg'], ['Esc', 'naar de kaart']];
    o.save(); o.textBaseline = 'middle'; o.font = `600 17px ${FONT}`;
    const parts = items.map(([k, t]) => { o.font = `700 15px ${FONT}`; const kw = o.measureText(k).width + 18; o.font = `600 17px ${FONT}`; return { k, t, kw, w: kw + 8 + o.measureText(t).width }; });
    const total = parts.reduce((a, p) => a + p.w, 0) + (parts.length - 1) * 26 + 36;
    let x = (SW - total) / 2; const y = SH - 34;
    rr(o, x, y - 20, total, 40, 20, 'rgba(16,10,6,0.78)', 'rgba(232,196,110,0.5)');
    x += 18;
    for (const p of parts) {
      rr(o, x, y - 12, p.kw, 24, 5, '#e8c46e'); o.fillStyle = '#2a1a0a'; o.font = `700 15px ${FONT}`; o.textAlign = 'center'; o.fillText(p.k, x + p.kw / 2, y + 1);
      o.textAlign = 'left'; o.font = `600 17px ${FONT}`; o.fillStyle = '#f4ead4'; o.fillText(p.t, x + p.kw + 8, y + 1);
      x += p.w + 26;
    }
    o.restore();
  }

  drawHelp(o) {
    o.save(); o.fillStyle = 'rgba(0,0,0,0.55)'; o.fillRect(0, 0, SW, SH);
    const W = 860, H = 610, X = (SW - W) / 2, Y = (SH - H) / 2;
    rr(o, X, Y, W, H, 18, 'rgba(24,15,8,0.96)', '#d0a850', 3);
    o.textAlign = 'center'; o.textBaseline = 'middle';
    o.font = `700 34px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText('Welkom in de burcht', SW / 2, Y + 46);
    o.font = `italic 500 19px ${FONT}`; o.fillStyle = '#d8c8a8'; o.fillText('Voor je ten strijde trekt, kun je hier nog even op krachten komen.', SW / 2, Y + 82);
    const keys = [['← ↑ → ↓', 'Lopen. Klikken op een plek kan ook: dan loopt Bommel erheen.'], ['E', 'Iets doen of met iemand praten. Spatie of Enter werkt ook.'], ['Esc', 'Een minispel stoppen, opstaan, of naar de campagnekaart.'], ['H', 'Deze uitleg weer openen (of de ?-knop rechtsboven).']];
    let y = Y + 132;
    o.textAlign = 'left';
    for (const [k, t] of keys) {
      o.font = `700 17px ${FONT}`; const kw = Math.max(44, o.measureText(k).width + 22);
      rr(o, X + 150 - kw, y - 15, kw, 30, 6, '#e8c46e'); o.fillStyle = '#2a1a0a'; o.textAlign = 'center'; o.fillText(k, X + 150 - kw / 2, y + 1);
      o.textAlign = 'left'; o.font = `500 19px ${FONT}`; o.fillStyle = '#f4ead4'; o.fillText(t, X + 170, y + 1);
      y += 42;
    }
    o.fillStyle = 'rgba(232,196,110,0.35)'; o.fillRect(X + 50, y - 6, W - 100, 1.5);
    y += 26;
    o.font = `700 20px ${FONT_TITLE}`; o.fillStyle = '#f0cc6a'; o.fillText('Loop naar een gouden pijltje en druk op E:', X + 60, y); y += 36;
    const spots = [['Koffiebar', 'een goede latte geeft cafeïne: je helden zijn een tijdje sneller'], ['Schatkamer', 'goud tellen levert tot 400 extra startgoud op'], ['Wapenkast', 'kies hamer, zwaard of bijl voor heer Bommel'], ['Gym', 'de workout onder de minuut? Dan krijgen je helden meer levens'], ['Tuinkamer', 'chillen bij het vuur, de spullen van Kees en de intro'], ['Krijgskaart', 'naar de campagne. Bonussen gelden voor de volgende missie']];
    for (const [a, b] of spots) {
      o.font = `700 18px ${FONT}`; o.fillStyle = '#ffd890'; o.fillText(a, X + 60, y);
      o.font = `500 18px ${FONT}`; o.fillStyle = '#e8dcc4'; o.fillText(b, X + 200, y); y += 30;
    }
    o.textAlign = 'center'; o.font = `600 18px ${FONT}`; o.fillStyle = `rgba(240,204,106,${0.6 + Math.sin(this.t * 4) * 0.3})`;
    o.fillText('Druk op E of klik om te beginnen', SW / 2, Y + H - 34);
    o.restore();
  }

  drawNpc(o, n) {
    const L = LOOKS[n.id] || {};
    if (n.id === 'jonkvrouw') person(o, n.x, n.y - 6, { ...L, dir: 'down' });
    else person(o, n.x, n.y, { ...L, dir: n.dir || 'down', phase: n.id === 'loek' ? this.t * 12 : Math.sin(this.t * 1.5 + n.x) * 0.2 });
  }

  // vuur, stoom, glinsteringen, Kees die slaapt, de fontein
  drawLive(o) {
    const t = this.t;
    // haardvuur
    for (let i = 0; i < 6; i++) {
      const fx = 99 + Math.sin(t * 9 + i * 2) * 6 + (i - 2.5) * 4, fy = 712 - Math.abs(Math.sin(t * 7 + i)) * 14;
      o.fillStyle = rad(o, fx, fy, 1, 12, [[0, 'rgba(255,240,160,0.95)'], [0.5, 'rgba(255,130,30,0.8)'], [1, 'rgba(200,40,0,0)']]);
      o.beginPath(); o.ellipse(fx, fy, 8, 14, 0, 0, 7); o.fill();
    }
    // Kees slaapt op het kleed voor de haard
    const br = 1 + Math.sin(t * 2) * 0.04;
    o.save(); o.translate(160, 712); o.scale(br, br);
    o.fillStyle = 'rgba(0,0,0,0.25)'; o.beginPath(); o.ellipse(0, 6, 24, 9, 0, 0, 7); o.fill();
    o.fillStyle = lin(o, 0, -12, 0, 10, [[0, '#a8aab2'], [1, '#6a6c72']]); o.beginPath(); o.ellipse(0, 0, 20, 12, 0, 0, 7); o.fill();
    o.fillStyle = '#f2f0ea'; o.beginPath(); o.ellipse(6, 4, 10, 6, 0, 0, 7); o.fill();
    o.strokeStyle = '#7a7c84'; o.lineWidth = 5; o.lineCap = 'round'; o.beginPath(); o.arc(0, 0, 18, 0.6, 2.6); o.stroke();
    o.fillStyle = '#9a9ca4'; o.beginPath(); o.arc(14, -4, 8, 0, 7); o.fill(); o.fillStyle = '#f2f0ea'; o.beginPath(); o.ellipse(17, -1, 5, 3.5, 0, 0, 7); o.fill();
    o.fillStyle = '#8a8c94'; for (const dx of [9, 17]) { o.beginPath(); o.moveTo(dx - 3, -9); o.lineTo(dx, -16); o.lineTo(dx + 3, -9); o.fill(); }
    o.strokeStyle = '#3a3a40'; o.lineWidth = 1.2; for (const dx of [11, 17]) { o.beginPath(); o.moveTo(dx - 2, -5); o.lineTo(dx + 1.5, -5); o.stroke(); }
    o.restore();
    o.fillStyle = 'rgba(255,255,255,0.7)'; o.font = `italic 600 ${14 + (t % 3) * 2}px ${FONT}`; o.fillText('z', 182 + (t % 3) * 6, 690 - (t % 3) * 10);
    // stoom uit de Sage
    for (let i = 0; i < 4; i++) { const k = (t * 0.6 + i / 4) % 1; o.fillStyle = `rgba(255,255,255,${0.35 * (1 - k)})`; o.beginPath(); o.arc(218 + Math.sin(k * 6 + i) * 5, 92 - k * 40, 4 + k * 8, 0, 7); o.fill(); }
    // glinstering op het goud
    for (let i = 0; i < 5; i++) { const k = (t * 0.8 + i * 0.37) % 1, gx = 1060 + ((i * 97) % 280), gy = 100 + ((i * 53) % 50); if (k < 0.3) { o.fillStyle = `rgba(255,255,220,${1 - k / 0.3})`; o.beginPath(); o.moveTo(gx, gy - 6); o.lineTo(gx + 1.5, gy); o.lineTo(gx, gy + 6); o.lineTo(gx - 1.5, gy); o.fill(); o.fillRect(gx - 6, gy - 0.8, 12, 1.6); } }
    // fontein
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, k = (t * 1.2 + i * 0.1) % 1; o.fillStyle = `rgba(200,230,255,${0.8 - k * 0.6})`; o.beginPath(); o.arc(1195 + Math.cos(a) * k * 30, 728 - Math.sin(k * Math.PI) * 26 + Math.sin(a) * k * 14, 2, 0, 7); o.fill(); }
    // vlaggen bij de troon
    for (const fx of [640, 800]) { o.fillStyle = '#2c58c0'; o.beginPath(); o.moveTo(fx, 100); o.lineTo(fx + 26 + Math.sin(t * 3 + fx) * 3, 108); o.lineTo(fx, 120); o.fill(); }
  }

  // warm licht van het vuur en de kaarsen
  drawLight(o) {
    o.save(); o.globalCompositeOperation = 'lighter';
    const f = 0.85 + Math.sin(this.t * 8) * 0.06 + Math.sin(this.t * 13) * 0.04;
    o.fillStyle = rad(o, 100, 715, 10, 240 * f, [[0, 'rgba(255,150,60,0.32)'], [1, 'rgba(255,120,40,0)']]); o.fillRect(0, 480, 460, 420);
    for (const [cx, cy] of [[720, 470], [560, 340], [880, 340]]) { o.fillStyle = rad(o, cx, cy, 2, 90 * f, [[0, 'rgba(255,200,120,0.22)'], [1, 'rgba(255,200,120,0)']]); o.fillRect(cx - 100, cy - 100, 200, 200); }
    o.restore();
  }

  // ---------- statische achtergrond (één keer getekend) ----------
  paintStatic() {
    const c = document.createElement('canvas'); c.width = SW; c.height = SH; const o = c.getContext('2d');
    o.fillStyle = '#1a140e'; o.fillRect(0, 0, SW, SH);
    // vloeren
    planks(o, 62, 82, 358, 248, '#8a5a32');        // koffiebar
    stone(o, 440, 82, 560, 776, '#8a8274', 48);    // grote hal
    stone(o, 1020, 82, 358, 248, '#7a6a52', 36);   // schatkamer
    planks(o, 62, 350, 358, 250, '#6a4428');       // wapenkamer
    o.fillStyle = '#2a2a2e'; o.fillRect(1020, 350, 358, 250);  // gym: rubber
    o.strokeStyle = 'rgba(255,255,255,0.05)'; for (let x = 1020; x < 1378; x += 60) { o.beginPath(); o.moveTo(x, 350); o.lineTo(x, 600); o.stroke(); } for (let y = 350; y < 600; y += 60) { o.beginPath(); o.moveTo(1020, y); o.lineTo(1378, y); o.stroke(); }
    grass(o, 62, 620, 358, 238); grass(o, 1020, 620, 358, 238);
    // tuinkamer: houten vloer onder glas
    planks(o, 70, 628, 340, 222, '#9a6a3c');
    // rode loper in de hal
    o.fillStyle = lin(o, 680, 0, 760, 0, [[0, '#7a1a14'], [0.5, '#a82a20'], [1, '#7a1a14']]); o.fillRect(680, 160, 80, 700);
    o.strokeStyle = '#e0b040'; o.lineWidth = 2; o.strokeRect(684, 160, 72, 698);
    // muren
    for (const [x, y, w, h] of WALLS) {
      o.fillStyle = lin(o, x, y, x + w, y + h, [[0, '#6a6052'], [1, '#4a4238']]); o.fillRect(x, y, w, h);
      o.fillStyle = 'rgba(255,255,255,0.08)'; o.fillRect(x, y, w, 3);
      if (w > h) { o.fillStyle = '#5a5246'; o.fillRect(x, y + h, w, 10); o.fillStyle = 'rgba(0,0,0,0.25)'; o.fillRect(x, y + h + 10, w, 6); for (let xx = x; xx < x + w; xx += 28) { o.fillStyle = 'rgba(0,0,0,0.2)'; o.fillRect(xx, y + h, 1.5, 10); } }
    }
    // glazen wanden van de tuinkamer
    o.strokeStyle = 'rgba(200,230,255,0.55)'; o.lineWidth = 3; o.strokeRect(68, 626, 344, 226);
    for (let x = 68; x < 412; x += 43) { o.strokeStyle = 'rgba(255,255,255,0.25)'; o.lineWidth = 1.5; o.beginPath(); o.moveTo(x, 626); o.lineTo(x, 630); o.stroke(); }
    // ---- koffiebar ----
    rr(o, 80, 84, 320, 54, 4, lin(o, 0, 84, 0, 138, [[0, '#d8d0c4'], [1, '#a89c8c']]), '#5a4a3a', 2);  // aanrecht (marmer)
    sageMachine(o, 190, 88, 0.42);
    for (const [mx, my] of [[110, 104], [130, 112], [300, 100]]) { rr(o, mx - 8, my - 9, 16, 18, 4, '#f4f0e8', '#8a7a6a'); o.fillStyle = '#5a3a1c'; o.beginPath(); o.ellipse(mx, my - 6, 6, 2.5, 0, 0, 7); o.fill(); }
    rr(o, 330, 90, 50, 40, 6, '#5a3a1c'); o.fillStyle = '#3a2210'; for (let i = 0; i < 18; i++) { o.beginPath(); o.ellipse(338 + (i % 6) * 6.5, 98 + Math.floor(i / 6) * 9, 2.6, 1.8, 0.4, 0, 7); o.fill(); }   // koffiebonen
    rr(o, 120, 220, 120, 70, 10, '#7a4a28', '#3a2210', 2); for (const [sx, sy] of [[100, 255], [260, 255], [180, 200], [180, 310]]) { o.fillStyle = '#5a3a1c'; o.beginPath(); o.arc(sx, sy, 13, 0, 7); o.fill(); } // tafeltje
    label(o, 'Koffiebar', 240, 318);
    // ---- grote hal ----
    rr(o, 670, 92, 100, 66, 8, lin(o, 0, 92, 0, 158, [[0, '#c8a040'], [1, '#7a5a1c']]), '#4a3410', 2); rr(o, 690, 110, 60, 40, 6, '#a82a20'); // troon
    shield(o, 720, 74, 1.1);
    for (const x of [640, 800]) { o.fillStyle = '#4a3a2a'; o.fillRect(x - 2, 92, 4, 70); }
    // tafel met de krijgskaart
    rr(o, 610, 420, 220, 110, 10, lin(o, 0, 420, 0, 530, [[0, '#8a5a2c'], [1, '#5a3618']]), '#2a1a0a', 3);
    rr(o, 630, 432, 180, 86, 4, '#e8d4a8', '#6a4a24', 1.5);
    o.strokeStyle = 'rgba(80,120,180,0.7)'; o.lineWidth = 6; o.beginPath(); o.moveTo(632, 444); o.quadraticCurveTo(700, 452, 808, 440); o.stroke();
    o.fillStyle = 'rgba(60,110,50,0.5)'; o.beginPath(); o.ellipse(700, 490, 28, 14, 0, 0, 7); o.fill();
    o.strokeStyle = '#a02018'; o.lineWidth = 2; o.setLineDash([5, 4]); o.beginPath(); o.moveTo(790, 505); o.lineTo(740, 490); o.lineTo(700, 470); o.lineTo(660, 455); o.stroke(); o.setLineDash([]);
    for (const [px, py, cl] of [[790, 505, '#2c58c0'], [660, 455, '#b02818']]) { o.fillStyle = cl; o.beginPath(); o.arc(px, py, 5, 0, 7); o.fill(); }
    for (const [cx, cy] of [[600, 410], [840, 410], [600, 540], [840, 540]]) { o.fillStyle = '#5a3a1c'; o.beginPath(); o.arc(cx, cy, 14, 0, 7); o.fill(); o.fillStyle = '#7a4a28'; o.beginPath(); o.arc(cx, cy - 3, 11, 0, 7); o.fill(); }
    for (const [kx, ky] of [[560, 340], [880, 340]]) { o.fillStyle = '#3a3a40'; o.beginPath(); o.arc(kx, ky, 9, 0, 7); o.fill(); o.fillStyle = '#f4ecd0'; o.fillRect(kx - 2, ky - 18, 4, 14); o.fillStyle = '#ffd060'; o.beginPath(); o.ellipse(kx, ky - 21, 2.5, 4, 0, 0, 7); o.fill(); }
    // schoenenrek van Knekkenbreut
    rr(o, 452, 330, 34, 100, 4, '#6a4424', '#3a2210'); for (let i = 0; i < 5; i++) for (const dx of [6, 18]) rr(o, 452 + dx, 336 + i * 19, 10, 13, 3, ['#5a3418', '#3a4a2a', '#7a2a1a', '#2a2a2a', '#c8a060'][i]);
    // boekenkast
    rr(o, 954, 330, 34, 100, 4, '#5a3a1c', '#2a1a0a'); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) o.fillStyle = ['#8a2a20', '#2a5a8a', '#3a6a2a', '#8a6a20'][(i + j) % 4], o.fillRect(958 + j * 7, 334 + i * 19, 5, 16);
    label(o, 'Grote hal', 720, 600);
    // ---- schatkamer ----
    for (const [x, y, w, h] of [[1040, 84, 90, 60], [1250, 84, 110, 56]]) { rr(o, x, y, w, h, 6, lin(o, 0, y, 0, y + h, [[0, '#8a5a2c'], [1, '#5a3618']]), '#2a1a0a', 2); o.fillStyle = '#c8a040'; o.fillRect(x, y + h * 0.4, w, 5); o.fillRect(x + w / 2 - 5, y + h * 0.3, 10, 14); }
    for (let i = 0; i < 70; i++) { const gx = 1140 + Math.cos(i * 2.4) * (i * 0.9), gy = 118 + Math.sin(i * 2.4) * (i * 0.35); o.fillStyle = i % 3 ? '#f0cc4a' : '#c89a20'; o.beginPath(); o.ellipse(gx, gy, 5, 3, 0, 0, 7); o.fill(); }
    rr(o, 1100, 168, 180, 70, 6, '#6a4428', '#2a1a0a', 2); for (let i = 0; i < 6; i++) { for (let k = 0; k < 2 + (i % 3); k++) { o.fillStyle = '#e0b030'; o.beginPath(); o.ellipse(1120 + i * 26, 214 - k * 4, 9, 4, 0, 0, 7); o.fill(); o.strokeStyle = '#8a6010'; o.lineWidth = 1; o.stroke(); } }
    o.fillStyle = '#3a3a40'; o.fillRect(1240, 180, 30, 20); o.fillStyle = '#c8a040'; o.fillRect(1236, 176, 38, 4); // weegschaal
    label(o, 'Schatkamer', 1200, 318);
    // ---- wapenkamer ----
    rr(o, 70, 360, 34, 220, 4, '#5a3a1c', '#2a1a0a', 2);
    const wps = ['hamer', 'zwaard', 'bijl', 'zwaard', 'hamer', 'bijl'];
    wps.forEach((w, i) => { o.save(); o.translate(87, 380 + i * 35); o.rotate(Math.PI / 2); drawWeaponSmall(o, 0, 0, w, 1); o.restore(); });
    rr(o, 210, 440, 60, 60, 30, '#7a6a5a', '#3a2a1a', 2); shield(o, 240, 470, 0.9);
    for (const [ax, ay] of [[340, 380], [360, 560]]) { o.fillStyle = '#8a8e98'; o.beginPath(); o.arc(ax, ay, 14, 0, 7); o.fill(); o.fillStyle = '#b8bcc6'; o.beginPath(); o.arc(ax, ay - 4, 10, Math.PI, 0); o.fill(); o.fillStyle = '#5a5e68'; o.fillRect(ax - 9, ay + 6, 18, 14); } // harnassen op een standaard
    label(o, 'Wapenkamer', 240, 586);
    // ---- gym ----
    rr(o, 1240, 352, 110, 26, 3, '#3a3a40', '#111', 1.5); for (const x of [1250, 1340]) { o.fillStyle = '#5a5a64'; o.fillRect(x - 3, 352, 6, 60); }
    o.strokeStyle = '#c8a870'; o.lineWidth = 4; o.beginPath(); o.moveTo(1295, 366); o.quadraticCurveTo(1300, 420, 1293, 470); o.stroke(); // klimtouw
    for (let i = 0; i < 5; i++) { const kx = 1050 + i * 34, ky = 560; o.fillStyle = ['#2a2a2e', '#b02020', '#2c58c0', '#e0b030', '#2a8a3a'][i]; o.beginPath(); o.arc(kx, ky, 11 + i * 1.2, 0, 7); o.fill(); o.strokeStyle = '#111'; o.lineWidth = 3; o.beginPath(); o.arc(kx, ky - 13 - i, 6, Math.PI, 0); o.stroke(); } // kettlebells
    rr(o, 1050, 380, 120, 26, 6, '#3a3a40', '#111'); o.fillStyle = '#c8ccd4'; o.fillRect(1060, 391, 100, 4); for (const x of [1066, 1154]) { o.fillStyle = '#222'; o.beginPath(); o.arc(x, 393, 12, 0, 7); o.fill(); } // halter
    rr(o, 1300, 520, 60, 70, 6, '#1e1e22', '#555'); o.fillStyle = '#5a5a64'; o.fillRect(1306, 530, 48, 6); // roeitoestel
    o.font = `700 26px ${FONT_TITLE}`; o.fillStyle = 'rgba(240,204,74,0.25)'; o.textAlign = 'center'; o.fillText('BOMMEL BOX', 1200, 520);
    label(o, 'CrossFit-gym', 1200, 586);
    // ---- tuinkamer ----
    rr(o, 74, 650, 50, 120, 6, lin(o, 74, 0, 124, 0, [[0, '#6a6052'], [1, '#8a8274']]), '#3a3228', 2); rr(o, 84, 690, 30, 50, 6, '#1a0e08'); // haard
    rr(o, 20 + 120, 690, 90, 50, 25, '#8a2a20', '#5a1a14', 2); o.fillStyle = '#c8a040'; o.beginPath(); o.ellipse(185, 715, 34, 16, 0, 0, 7); o.strokeStyle = '#c8a040'; o.lineWidth = 2; o.stroke(); // kleed
    rr(o, 160, 760, 150, 52, 12, lin(o, 0, 760, 0, 812, [[0, '#4a6a8a'], [1, '#2a4a6a']]), '#1a2a3a', 2); for (const x of [175, 235, 295]) rr(o, x - 22, 768, 44, 26, 8, '#5a7a9a'); // bank
    for (const [px, py, r] of [[380, 650, 22], [390, 830, 26], [300, 646, 16], [110, 830, 20]]) { o.fillStyle = '#7a4a28'; rr(o, px - 12, py - 4, 24, 20, 4, '#9a5a30'); for (let i = 0; i < 7; i++) { o.fillStyle = i % 2 ? '#3a7a2a' : '#5a9a3a'; o.beginPath(); o.ellipse(px + Math.cos(i) * r * 0.5, py - 8 + Math.sin(i * 2) * r * 0.3, r * 0.45, r * 0.25, i, 0, 7); o.fill(); } }
    rr(o, 210, 632, 120, 20, 3, '#6a4428', '#3a2210'); // schoorsteenmantel / plank met de voorwerpen van Kees
    label(o, 'Tuinkamer', 300, 848);
    // ---- tuin ----
    for (let x = 1030; x < 1370; x += 34) { o.fillStyle = '#2a5a20'; o.beginPath(); o.ellipse(x + 17, 640, 18, 12, 0, 0, 7); o.fill(); }
    rr(o, 1150, 700, 90, 90, 45, '#9a948a', '#5a564e', 3); rr(o, 1162, 712, 66, 66, 33, '#3a7ab0'); o.fillStyle = '#8a847a'; o.beginPath(); o.arc(1195, 745, 10, 0, 7); o.fill();
    for (const [rx, ry] of [[1060, 820], [1330, 820], [1060, 690], [1330, 700]]) { o.fillStyle = '#3a6a2a'; o.beginPath(); o.arc(rx, ry, 16, 0, 7); o.fill(); for (let i = 0; i < 5; i++) { o.fillStyle = '#d83a4a'; o.beginPath(); o.arc(rx + Math.cos(i * 1.3) * 9, ry + Math.sin(i * 1.3) * 7, 3.5, 0, 7); o.fill(); } }
    label(o, 'Tuin', 1200, 848);
    // poort
    rr(o, 680, 852, 80, 30, 4, '#5a3a1c', '#2a1a0a', 2); o.fillStyle = '#2a1a0a'; for (let x = 690; x < 760; x += 12) o.fillRect(x, 854, 2, 26);
    return c;
  }

  // ---------- chillen bij het vuur ----------
  sitButtons() { return [{ id: 'items', x: 470, y: 760, w: 230, h: 50, t: 'Plank van Kees bekijken' }, { id: 'intro', x: 720, y: 760, w: 230, h: 50, t: 'Intro opnieuw bekijken' }, { id: 'up', x: 970, y: 760, w: 160, h: 50, t: 'Opstaan' }]; }
  // opstaan: terug naar de plek waar hij stond (op de bank zelf kan hij niet lopen)
  standUp() {
    const p = this.preSit && !hitWall(this.preSit[0], this.preSit[1]) ? this.preSit : [300, 712];
    this.sit = false; this.showItems = false; this.x = p[0]; this.y = p[1]; this.goal = null; this.goalHot = null;
    for (const k in this.keys) this.keys[k] = false;
  }
  clickSit(x, y) {
    const b = this.sitButtons().find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    if (!b) { if (this.showItems) this.showItems = false; return; }
    this.s.play('click');
    if (b.id === 'up') this.standUp();
    else if (b.id === 'intro') { this.standUp(); this.cb.intro(); }
    else this.showItems = !this.showItems;
  }
  drawSit(o) {
    o.fillStyle = 'rgba(40,16,4,0.35)'; o.fillRect(0, 0, SW, SH);
    if (this.showItems) {
      const x = 320, y = 170, w = 800, h = 520;
      rr(o, x, y, w, h, 16, 'rgba(24,14,8,0.95)', '#d0a850', 2);
      o.save(); o.textAlign = 'center'; o.textBaseline = 'middle';
      o.font = `700 32px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText('De plank van Kees', SW / 2, y + 44);
      o.font = `italic 500 19px ${FONT}`; o.fillStyle = '#d8c8a8'; o.fillText('Wat Kees bij zich had toen je hem vond. Vind ze alle zes en Kees gaat zelf mee op pad.', SW / 2, y + 80);
      Object.entries(KEES).forEach(([mid, k], i) => {
        const cx = x + 140 + (i % 3) * 260, cy = y + 170 + Math.floor(i / 3) * 170, has = this.p.items.includes(k.item), m = MISSIONS.find(mm => mm.id === mid);
        rr(o, cx - 110, cy - 60, 220, 150, 12, has ? 'rgba(90,50,30,0.8)' : 'rgba(40,30,24,0.8)', has ? '#ffd0f0' : 'rgba(208,168,80,0.3)');
        itemIcon(o, k.item, cx, cy - 16, has);
        o.font = `700 18px ${FONT_TITLE}`; o.fillStyle = has ? '#ffd0f0' : '#8a7a68'; o.fillText(has ? ITEMS[k.item].name : '???', cx, cy + 32);
        o.font = `500 15px ${FONT}`; o.fillStyle = has ? '#f0e0d0' : '#7a6a58'; o.fillText(has ? ITEMS[k.item].text : `Missie ${m.nr}: ${m.title}`, cx, cy + 58);
      });
      o.restore();
    }
    for (const b of this.sitButtons()) {
      const on = this.mouse.x >= b.x && this.mouse.x < b.x + b.w && this.mouse.y >= b.y && this.mouse.y < b.y + b.h;
      rr(o, b.x, b.y, b.w, b.h, 10, on ? 'rgba(120,60,30,0.95)' : 'rgba(30,18,10,0.9)', '#d0a850', on ? 2.5 : 1.5);
      o.save(); o.font = `600 19px ${FONT}`; o.fillStyle = '#fff0d8'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(b.t, b.x + b.w / 2, b.y + b.h / 2 + 1); o.restore();
    }
  }
}

function label(o, t, x, y) { o.save(); o.font = `700 16px ${FONT_TITLE}`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = 'rgba(0,0,0,0.45)'; o.fillText(t, x + 1, y + 1); o.fillStyle = 'rgba(255,236,190,0.75)'; o.fillText(t, x, y); o.restore(); }
function shield(o, x, y, s) {
  o.save(); o.translate(x, y); o.scale(s, s);
  o.fillStyle = '#2c58c0'; o.beginPath(); o.moveTo(-14, -16); o.lineTo(14, -16); o.lineTo(14, 0); o.quadraticCurveTo(12, 14, 0, 20); o.quadraticCurveTo(-12, 14, -14, 0); o.closePath(); o.fill();
  o.strokeStyle = '#f0cc4a'; o.lineWidth = 2.5; o.stroke(); o.fillStyle = '#f0cc4a'; o.beginPath(); o.moveTo(0, -11); o.lineTo(5, 0); o.lineTo(0, 12); o.lineTo(-5, 0); o.fill();
  o.restore();
}
function wrap(o, text, w) { const out = []; let line = ''; for (const wd of text.split(' ')) { const t = line ? line + ' ' + wd : wd; if (o.measureText(t).width > w && line) { out.push(line); line = wd; } else line = t; } if (line) out.push(line); return out; }

function itemIcon(o, item, x, y, has) {
  o.save(); o.translate(x, y); if (!has) o.globalAlpha = 0.25;
  if (item === 'muis') { o.fillStyle = '#f0cc4a'; o.beginPath(); o.ellipse(0, 0, 22, 13, 0, 0, 7); o.fill(); o.beginPath(); o.arc(16, -10, 8, 0, 7); o.fill(); o.strokeStyle = '#c89a20'; o.lineWidth = 3; o.beginPath(); o.moveTo(-22, 0); o.quadraticCurveTo(-36, -10, -30, -24); o.stroke(); o.fillStyle = '#3a2a10'; o.fillRect(18, -6, 3, 3); }
  else if (item === 'verrekijker') { o.rotate(-0.4); rr(o, -26, -8, 30, 16, 4, '#8a6a3a'); rr(o, 0, -11, 26, 22, 4, '#c8a040'); o.fillStyle = '#8ac8f0'; o.beginPath(); o.ellipse(26, 0, 3, 10, 0, 0, 7); o.fill(); }
  else if (item === 'wijwater') { rr(o, -18, -20, 36, 40, 10, '#7a5230', '#3a2210', 2); o.fillStyle = '#3a2210'; o.fillRect(-20, -8, 40, 3); o.fillRect(-20, 8, 40, 3); o.fillStyle = '#9ad8ff'; o.beginPath(); o.arc(0, -26, 6, 0, 7); o.fill(); }
  else if (item === 'lantaarn') { o.fillStyle = rad(o, 0, 0, 2, 30, [[0, 'rgba(255,230,140,0.9)'], [1, 'rgba(255,200,80,0)']]); o.beginPath(); o.arc(0, 0, 30, 0, 7); o.fill(); rr(o, -12, -16, 24, 32, 4, null, '#3a3a40', 3); o.fillStyle = '#3a3a40'; o.fillRect(-14, -20, 28, 5); for (const dx of [-7, 7]) { o.beginPath(); o.moveTo(dx - 3, -22); o.lineTo(dx, -28); o.lineTo(dx + 3, -22); o.fill(); } }
  else if (item === 'kruitkist') { rr(o, -24, -16, 48, 32, 4, '#6a4424', '#2a1a0a', 2); o.fillStyle = '#2a1a0a'; o.font = `700 14px ${FONT}`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('KRUIT', 0, 1); o.fillStyle = '#ff9020'; o.beginPath(); o.arc(20, -20, 4, 0, 7); o.fill(); }
  else if (item === 'halsband') { o.strokeStyle = '#d83a6a'; o.lineWidth = 6; o.beginPath(); o.ellipse(0, -4, 22, 14, 0, 0, 7); o.stroke(); o.fillStyle = '#f0cc4a'; o.beginPath(); o.arc(0, 12, 7, 0, 7); o.fill(); o.fillStyle = '#c89a20'; o.fillRect(-1, 9, 2, 6); }
  o.restore();
}

// ---------- de Sage Dual Boiler ----------
function sageMachine(o, x, y, s) {
  o.save(); o.translate(x, y); o.scale(s, s);
  rr(o, -4, -14, 168, 16, 4, '#c8ccd2', '#5a6068', 1.5); for (let i = 0; i < 9; i++) { o.fillStyle = '#8a9098'; o.fillRect(4 + i * 18, -11, 10, 10); } // kopjeswarmer
  rr(o, 108, -30, 20, 18, 4, '#f4f0e8', '#8a7a6a'); rr(o, 132, -28, 18, 16, 4, '#f4f0e8', '#8a7a6a');
  rr(o, 0, 0, 160, 120, 10, lin(o, 0, 0, 160, 0, [[0, '#e8ecf0'], [0.45, '#a8b0b8'], [0.55, '#d8dce2'], [1, '#7a828a']]), '#4a5058', 2);
  o.strokeStyle = 'rgba(255,255,255,0.12)'; o.lineWidth = 1; for (let i = 6; i < 156; i += 5) { o.beginPath(); o.moveTo(i, 4); o.lineTo(i, 116); o.stroke(); } // geborsteld staal
  for (let i = 0; i < 4; i++) { o.fillStyle = '#2a2c30'; o.beginPath(); o.arc(14 + i * 13, 66, 4.5, 0, 7); o.fill(); o.fillStyle = i === 1 ? '#ff9a30' : '#c8ccd4'; o.beginPath(); o.arc(14 + i * 13, 66, 2, 0, 7); o.fill(); } // knoppen
  o.fillStyle = '#2a2c30'; o.beginPath(); o.arc(136, 68, 9, 0, 7); o.fill(); o.fillStyle = '#c8ccd4'; o.fillRect(134, 59, 4, 9); // stoomknop
  o.strokeStyle = '#c8ccd4'; o.lineWidth = 4; o.beginPath(); o.moveTo(12, 78); o.lineTo(8, 104); o.stroke(); // heetwaterpijpje
  rr(o, 4, 120, 152, 14, 3, '#2a2c30'); o.fillStyle = '#5a5e64'; for (let i = 0; i < 12; i++) o.fillRect(10 + i * 12, 124, 6, 6); // lekbak
  for (const gx of [48, 112]) { o.fillStyle = '#1a1c20'; o.beginPath(); o.arc(gx, 34, 19, 0, 7); o.fill(); o.fillStyle = '#f4f4f0'; o.beginPath(); o.arc(gx, 34, 15, 0, 7); o.fill(); o.strokeStyle = '#c02020'; o.lineWidth = 2.5; o.beginPath(); o.moveTo(gx, 34); o.lineTo(gx + 9, 26); o.stroke(); o.fillStyle = '#c8ccd4'; o.beginPath(); o.arc(gx, 34, 19, 0, 7); o.lineWidth = 2; o.strokeStyle = '#c8ccd4'; o.stroke(); }
  rr(o, 60, 62, 40, 10, 3, '#2a2c30'); o.fillStyle = '#7ac8ff'; o.fillRect(64, 65, 32, 4); // display
  rr(o, 56, 78, 48, 12, 4, '#3a3c40'); rr(o, 100, 80, 46, 8, 4, '#1a1a1a'); // portafilter
  o.strokeStyle = '#c8ccd4'; o.lineWidth = 5; o.beginPath(); o.moveTo(146, 60); o.lineTo(156, 110); o.stroke(); // stoompijpje
  o.fillStyle = '#2a2c30'; o.font = '700 10px sans-serif'; o.textAlign = 'center'; o.fillText('SAGE', 80, 112);
  o.restore();
}

// ---------- minispel: koffie zetten ----------
class Coffee {
  constructor(b) { this.b = b; this.step = 0; this.scores = []; this.t = 0; this.zone = rnd(0.25, 0.65); this.v = 0; this.hold = false; this.val = 0; this.running = false; this.done = false; this.msg = ''; this.msgT = 0; }
  get steps() { return ['Bonen malen', 'Afwegen', 'Extractie', 'Melk opschuimen']; }
  // ingedrukt houden geeft steeds nieuwe toetsaanslagen (e.repeat): die negeren we, anders begint een stap telkens opnieuw
  key(k, e) { if (k === 'escape') this.b.closeGame(); else if (k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) this.press(); } }
  keyUp(k) { if (k === ' ' || k === 'enter') this.releaseAct(); }
  click(x, y) { if (this.done) { if (x > 560 && x < 760 && y > 690 && y < 740) this.reset(); else if (x > 780 && x < 900 && y > 690 && y < 740) this.b.closeGame(this.endMsg); return; } if (x > 1140 && x < 1200 && y > 150 && y < 200) { this.b.closeGame(); return; } this.press(); }
  release() { this.releaseAct(); }
  reset() { const b = this.b; Object.assign(this, new Coffee(b)); }
  press() {
    if (this.done) return;
    if (this.step === 0) { const s = Math.max(0, 100 - Math.abs(this.v - (this.zone + 0.09)) * 600); this.next(s, s > 80 ? 'Perfecte maalgraad!' : s > 50 ? 'Iets te grof... of te fijn.' : 'Oei, dat is poeder of grind.'); }
    else if (this.step === 1) { this.hold = true; this.val = 0; }
    else if (this.step === 2) { if (!this.running) { this.running = true; this.val = 0; } else { const sec = this.val; const s = sec >= 25 && sec <= 30 ? 100 : Math.max(0, 100 - Math.min(Math.abs(sec - 25), Math.abs(sec - 30)) * 12); this.running = false; this.next(s, `${sec.toFixed(1)} seconden: ${s > 80 ? 'mooi stroperig!' : sec < 25 ? 'te snel, zuur.' : 'te lang, bitter.'}`); } }
    else if (this.step === 3) { this.hold = true; this.val = 20; }
  }
  releaseAct() {
    if (!this.hold) return; this.hold = false;
    if (this.step === 1) { const g = this.val; const s = Math.max(0, 100 - Math.abs(g - 18) * 14); this.next(s, `${g.toFixed(1)} gram: ${s > 80 ? 'precies goed voor een dubbele shot!' : g < 18 ? 'te weinig koffie, dat wordt slap.' : 'te veel koffie, dat wordt bitter.'}`); }
    else if (this.step === 3) { const c = this.val; const s = c >= 55 && c <= 65 ? 100 : Math.max(0, 100 - Math.min(Math.abs(c - 55), Math.abs(c - 65)) * 7); this.next(s, `${Math.round(c)}°C: ${s > 80 ? 'zijdezacht schuim!' : c < 55 ? 'nog lauw.' : 'aangebrand, gil gil.'}`); }
  }
  next(score, msg) {
    this.scores.push(score); this.msg = msg; this.msgT = 2; this.step++; this.b.s.play(score > 70 ? 'done' : 'click');
    if (this.step >= 4) {
      this.done = true; const avg = this.scores.reduce((a, b) => a + b, 0) / 4; this.avg = avg;
      this.result = avg > 85 ? ['Perfecte flat white!', 'rosetta'] : avg > 65 ? ['Lekkere cappuccino', 'hart'] : avg > 40 ? ['Drinkbaar...', 'vlek'] : ['Bah, bitter en lauw', 'vlek'];
      if (avg > 65) { addBuff('cafeine', true); this.endMsg = 'Heerlijk. Met deze cafeïne zijn je helden de volgende missie de eerste minuten sneller.'; }
      else this.endMsg = 'Dat was geen succes. Misschien nog een kopje proberen?';
      setRecord('koffie', Math.round(avg));
    }
  }
  update(dt) {
    this.t += dt; this.msgT -= dt;
    if (this.step === 0) this.v = (Math.sin(this.t * 2.4) + 1) / 2;
    if (this.step === 1 && this.hold) this.val = Math.min(30, this.val + dt * 7);
    if (this.step === 2 && this.running) { this.val += dt * 3.2; if (this.val > 45) this.press(); }
    if (this.step === 3 && this.hold) { this.val = Math.min(85, this.val + dt * 17); }
  }
  draw(o) {
    const X = 240, Y = 140, W = 960, H = 620;
    o.fillStyle = 'rgba(0,0,0,0.6)'; o.fillRect(0, 0, SW, SH);
    rr(o, X, Y, W, H, 18, lin(o, 0, Y, 0, Y + H, [[0, '#3a2a1e'], [1, '#1e140c']]), '#d0a850', 2);
    o.save(); o.textBaseline = 'middle';
    o.font = `700 32px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText('Koffie met de Sage Dual Boiler', X + 36, Y + 40);
    rr(o, X + W - 60, Y + 12, 44, 40, 8, 'rgba(0,0,0,0.4)'); o.fillStyle = '#e8d8b8'; o.font = `700 22px ${FONT}`; o.fillText('×', X + W - 45, Y + 32);
    // de machine groot links
    o.fillStyle = 'rgba(255,255,255,0.03)'; o.fillRect(X + 30, Y + 80, 400, 500);
    sageMachine(o, X + 70, Y + 140, 2.0);
    if (this.step === 2 && this.running) { for (let i = 0; i < 2; i++) { o.fillStyle = '#4a2410'; o.fillRect(X + 70 + 76 * 2 + i * 14, Y + 140 + 90 * 2, 3, 40 + Math.sin(this.t * 20 + i) * 3); } }
    if (this.step >= 3 || this.done) { rr(o, X + 200, Y + 400, 70, 60, 10, '#f4f0e8', '#8a7a6a', 2); o.fillStyle = '#6a3a18'; o.beginPath(); o.ellipse(X + 235, Y + 406, 30, 8, 0, 0, 7); o.fill(); }
    if (this.step === 3 && this.hold) for (let i = 0; i < 5; i++) { const k = (this.t * 2 + i / 5) % 1; o.fillStyle = `rgba(255,255,255,${0.5 * (1 - k)})`; o.beginPath(); o.arc(X + 380 + Math.sin(i + this.t * 5) * 8, Y + 340 - k * 90, 6 + k * 14, 0, 7); o.fill(); }
    // stappen
    const sx = X + 470;
    this.steps.forEach((s, i) => { const on = i === this.step, ok = i < this.step; rr(o, sx + i * 118, Y + 90, 110, 34, 8, on ? '#a02818' : ok ? '#2a6a2a' : 'rgba(255,255,255,0.08)'); o.font = `600 ${s.length > 12 ? 13 : 15}px ${FONT}`; o.fillStyle = '#fff4dc'; o.textAlign = 'center'; o.fillText((ok ? '✓ ' : '') + s, sx + i * 118 + 55, Y + 108); o.textAlign = 'left'; });
    o.font = `500 21px ${FONT}`; o.fillStyle = '#f0e6d0';
    const help = ['Stop de naald in het groene vlak: klik of druk op spatie.', 'Houd de muisknop of spatie ingedrukt om koffie in de filterhouder te doen. Laat los bij 18 gram.', 'Klik om de shot te starten, en nog eens om te stoppen tussen 25 en 30 seconden.', 'Houd ingedrukt om op te schuimen. Laat los tussen 55 en 65 °C.'];
    if (!this.done) {
      wrap(o, help[this.step], 440).forEach((l, i) => o.fillText(l, sx, Y + 170 + i * 28));
      const bx = sx, by = Y + 290, bw = 440;
      if (this.step === 0) { rr(o, bx, by, bw, 34, 8, '#2a1e14', '#8a6a3a'); o.fillStyle = 'rgba(80,200,80,0.6)'; o.fillRect(bx + this.zone * bw, by, bw * 0.18, 34); o.fillStyle = '#ffe080'; o.fillRect(bx + this.v * bw - 3, by - 8, 6, 50); o.font = `500 16px ${FONT}`; o.fillStyle = '#c8b898'; o.fillText('fijn', bx, by + 56); o.textAlign = 'right'; o.fillText('grof', bx + bw, by + 56); o.textAlign = 'left'; }
      else if (this.step === 1) { gauge(o, bx + 120, by + 90, 80, this.val / 30, 17 / 30, 19 / 30, `${this.val.toFixed(1)} g`); }
      else if (this.step === 2) { o.font = `700 72px ${FONT_TITLE}`; o.fillStyle = this.val >= 25 && this.val <= 30 ? '#90ff80' : '#ffe2a0'; o.fillText(`${this.val.toFixed(1)} s`, bx + 60, by + 60); o.font = `500 18px ${FONT}`; o.fillStyle = '#c8b898'; o.fillText(this.running ? 'Klik om te stoppen' : 'Klik om te starten', bx + 60, by + 130); }
      else if (this.step === 3) { thermo(o, bx + 200, by - 20, this.val); }
      if (this.msgT > 0) { o.font = `italic 600 22px ${FONT}`; o.fillStyle = '#ffd890'; o.fillText(this.msg, sx, Y + 520); }
    } else {
      latte(o, sx + 220, Y + 300, this.result[1]);
      o.textAlign = 'center'; o.font = `700 34px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText(this.result[0], sx + 220, Y + 450);
      o.font = `500 20px ${FONT}`; o.fillStyle = '#e8d8b8'; o.fillText(`Score: ${Math.round(this.avg)} / 100${this.avg > 65 ? '  ·  bonus: cafeïne' : ''}`, sx + 220, Y + 490);
      rr(o, 560, 690, 200, 50, 10, '#7a3a1a', '#d0a850'); rr(o, 780, 690, 120, 50, 10, '#2a1e14', '#d0a850');
      o.font = `600 19px ${FONT}`; o.fillStyle = '#fff0d8'; o.fillText('Nog een kopje', 660, 716); o.fillText('Klaar', 840, 716);
    }
    o.restore();
  }
}
function gauge(o, x, y, r, f, a, b, txt) {
  o.save(); o.lineWidth = 14; o.strokeStyle = '#2a1e14'; o.beginPath(); o.arc(x, y, r, Math.PI, 0); o.stroke();
  o.strokeStyle = 'rgba(80,200,80,0.7)'; o.beginPath(); o.arc(x, y, r, Math.PI + a * Math.PI, Math.PI + b * Math.PI); o.stroke();
  const an = Math.PI + clamp(f, 0, 1) * Math.PI; o.strokeStyle = '#ffe080'; o.lineWidth = 4; o.beginPath(); o.moveTo(x, y); o.lineTo(x + Math.cos(an) * (r + 6), y + Math.sin(an) * (r + 6)); o.stroke();
  o.font = `700 28px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.textAlign = 'center'; o.fillText(txt, x, y + 40); o.restore();
}
function thermo(o, x, y, c) {
  rr(o, x - 16, y, 32, 230, 16, '#2a1e14', '#8a6a3a', 2);
  const f = (c - 20) / 65; o.fillStyle = c >= 55 && c <= 65 ? '#80e070' : c > 65 ? '#ff5030' : '#ffb040'; rr(o, x - 9, y + 220 - f * 210, 18, f * 210 + 4, 9, o.fillStyle);
  const z0 = y + 220 - (55 - 20) / 65 * 210, z1 = y + 220 - (65 - 20) / 65 * 210; o.strokeStyle = 'rgba(80,200,80,0.9)'; o.lineWidth = 2; o.strokeRect(x - 22, z1, 44, z0 - z1);
  o.save(); o.font = `700 30px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText(`${Math.round(c)}°C`, x + 40, y + 120); o.restore();
}
function latte(o, x, y, kind) {
  o.fillStyle = '#f4f0e8'; o.beginPath(); o.ellipse(x + 80, y, 22, 12, 0, 0, 7); o.lineWidth = 8; o.strokeStyle = '#f4f0e8'; o.stroke();
  o.fillStyle = '#f8f4ec'; o.beginPath(); o.arc(x, y, 96, 0, 7); o.fill(); o.strokeStyle = '#d8d0c4'; o.lineWidth = 3; o.stroke();
  o.fillStyle = rad(o, x, y, 10, 80, [[0, '#a8683a'], [1, '#6a3a18']]); o.beginPath(); o.arc(x, y, 80, 0, 7); o.fill();
  o.fillStyle = '#f4ead8';
  if (kind === 'rosetta') { for (let i = 0; i < 7; i++) { o.beginPath(); o.ellipse(x, y + 40 - i * 13, 34 - i * 3.5, 7, 0, Math.PI, 0); o.fill(); } o.fillRect(x - 1.5, y - 50, 3, 95); }
  else if (kind === 'hart') { o.beginPath(); o.arc(x - 16, y - 8, 22, 0, 7); o.arc(x + 16, y - 8, 22, 0, 7); o.fill(); o.beginPath(); o.moveTo(x - 37, y); o.lineTo(x, y + 40); o.lineTo(x + 37, y); o.fill(); }
  else { o.globalAlpha = 0.6; o.beginPath(); o.ellipse(x + 10, y - 6, 30, 18, 0.5, 0, 7); o.fill(); o.globalAlpha = 1; }
}

// ---------- minispel: goud tellen ----------
class GoldCount {
  constructor(b) { this.b = b; this.round = 0; this.results = []; this.newRound(); }
  newRound() {
    this.t = 11; this.coins = []; this.mistakes = 0; this.phase = 'play';
    const n = 22 + this.round * 6, fake = 5 + this.round * 2;
    for (let i = 0; i < n + fake; i++) this.coins.push({ x: rnd(330, 1110), y: rnd(250, 640), fake: i < fake, alive: true, r: rnd(0, 6), fly: 0 });
  }
  key(k) { if (k === 'escape') this.b.closeGame(); }
  click(x, y) {
    if (x > 1140 && x < 1200 && y > 150 && y < 200) { this.b.closeGame(); return; }
    if (this.phase === 'between') { this.round++; if (this.round >= 3) return this.finish(); this.newRound(); return; }
    if (this.phase === 'done') { this.b.closeGame(this.endMsg); return; }
    for (let i = this.coins.length - 1; i >= 0; i--) { const c = this.coins[i]; if (c.alive && Math.hypot(c.x - x, c.y - y) < 20) { c.alive = false; c.fly = 1; if (c.fake) this.b.s.play('click'); else { this.mistakes++; this.b.s.play('error'); } return; } }
  }
  finish() {
    const total = this.results.reduce((a, r) => a + r.score, 0);
    this.phase = 'done'; this.total = Math.round(total);
    addBuff('gold', Math.min(BURCHT.goldMax, this.total)); setRecord('goud', this.total);
    this.endMsg = `De schatkamer klopt weer. Je neemt ${Math.min(BURCHT.goldMax, this.total)} goud extra mee naar de volgende missie.`;
    this.b.s.play('done');
  }
  update(dt) {
    for (const c of this.coins) if (c.fly > 0) c.fly -= dt * 2;
    if (this.phase !== 'play') return;
    this.t -= dt;
    if (this.t <= 0) {
      const left = this.coins.filter(c => c.alive && c.fake).length, gold = this.coins.filter(c => c.alive && !c.fake).length, fakes = this.coins.filter(c => c.fake).length;
      const score = Math.max(0, 140 * (1 - left / fakes) - this.mistakes * 25);
      this.results.push({ gold, left, mistakes: this.mistakes, score });
      this.phase = 'between'; this.b.s.play('ready');
    }
  }
  draw(o) {
    const X = 240, Y = 140, W = 960, H = 620;
    o.fillStyle = 'rgba(0,0,0,0.6)'; o.fillRect(0, 0, SW, SH);
    rr(o, X, Y, W, H, 18, '#2a1a0e', '#d0a850', 2);
    planks(o, X + 50, Y + 90, W - 100, H - 130, '#6a4428'); o.strokeStyle = '#2a1a0a'; o.lineWidth = 4; o.strokeRect(X + 50, Y + 90, W - 100, H - 130);
    o.save(); o.textBaseline = 'middle';
    o.font = `700 32px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText('Goud tellen in de schatkamer', X + 36, Y + 40);
    rr(o, X + W - 60, Y + 12, 44, 40, 8, 'rgba(0,0,0,0.4)'); o.fillStyle = '#e8d8b8'; o.font = `700 22px ${FONT}`; o.fillText('×', X + W - 45, Y + 32);
    o.font = `500 19px ${FONT}`; o.fillStyle = '#e8d8b8'; o.fillText(`Ronde ${Math.min(3, this.round + 1)} van 3 · klik de grijze nepmunten van orkenlood weg, niet het echte goud!`, X + 36, Y + 72);
    for (const c of this.coins) {
      if (!c.alive && c.fly <= 0) continue;
      o.save(); o.translate(c.x, c.y - (1 - Math.max(0, c.fly)) * 0 + (c.alive ? 0 : -(1 - c.fly) * 60)); o.globalAlpha = c.alive ? 1 : Math.max(0, c.fly);
      o.fillStyle = 'rgba(0,0,0,0.3)'; o.beginPath(); o.ellipse(2, 3, 17, 12, 0, 0, 7); o.fill();
      o.fillStyle = c.fake ? rad(o, -4, -4, 2, 18, [[0, '#8a9488'], [1, '#3a4236']]) : rad(o, -4, -4, 2, 18, [[0, '#fff2a0'], [1, '#c8961c']]);
      o.beginPath(); o.ellipse(0, 0, 17, 12, c.r * 0.1, 0, 7); o.fill(); o.strokeStyle = c.fake ? '#3a4436' : '#8a6010'; o.lineWidth = 1.5; o.stroke();
      if (c.fake) { o.fillStyle = '#d8dcc8'; o.beginPath(); o.arc(0, -1, 6, 0, 7); o.fill(); o.fillRect(-3, 3, 6, 3); o.fillStyle = '#2a3026'; o.fillRect(-4, -3, 3, 3); o.fillRect(1, -3, 3, 3); o.fillRect(-1, 1, 2, 2); }
      else { o.fillStyle = '#a07010'; o.beginPath(); o.moveTo(-6, 3); o.lineTo(-6, -3); o.lineTo(-3, 0); o.lineTo(0, -4); o.lineTo(3, 0); o.lineTo(6, -3); o.lineTo(6, 3); o.fill(); }
      o.restore();
    }
    if (this.phase === 'play') { o.font = `700 40px ${FONT_TITLE}`; o.fillStyle = this.t < 3 ? '#ff8060' : '#ffe2a0'; o.textAlign = 'right'; o.fillText(Math.ceil(this.t), X + W - 70, Y + 130); }
    if (this.phase === 'between' || this.phase === 'done') {
      rr(o, X + 230, Y + 200, 500, 240, 14, 'rgba(16,10,6,0.94)', '#d0a850', 2); o.textAlign = 'center';
      if (this.phase === 'between') { const r = this.results[this.results.length - 1]; o.font = `700 28px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText(`Ronde ${this.round + 1}: ${r.gold} goudstukken`, X + 480, Y + 250); o.font = `500 20px ${FONT}`; o.fillStyle = '#e8d8b8'; o.fillText(`${r.left} nepmunten gemist · ${r.mistakes} keer echt goud weggegooid`, X + 480, Y + 300); o.fillText(`+${Math.round(r.score)} goud`, X + 480, Y + 334); o.fillStyle = '#c8b898'; o.fillText('Klik voor de volgende ronde', X + 480, Y + 400); }
      else { o.font = `700 30px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText(`Totaal: +${Math.min(BURCHT.goldMax, this.total)} goud`, X + 480, Y + 270); o.font = `500 20px ${FONT}`; o.fillStyle = '#e8d8b8'; o.fillText('Dit goud krijg je erbij in je volgende missie.', X + 480, Y + 320); o.fillStyle = '#c8b898'; o.fillText('Klik om terug te gaan', X + 480, Y + 400); }
    }
    o.restore();
  }
}

// ---------- de wapenkast ----------
class Armory {
  constructor(b) { this.b = b; this.sel = loadProgress().weapon; }
  key(k) { if (k === 'escape') this.b.closeGame(); }
  cards() { return Object.keys(WEAPONS).map((id, i) => ({ id, x: 300 + i * 290, y: 230, w: 260, h: 400 })); }
  click(x, y) {
    if (x > 1140 && x < 1200 && y > 150 && y < 200) { this.b.closeGame(); return; }
    const c = this.cards().find(c => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
    if (c) { setWeapon(c.id); this.sel = c.id; this.b.s.play('done'); this.b.closeGame(`Heer Bommel neemt de ${WEAPONS[c.id].name.toLowerCase()} mee. ${WEAPONS[c.id].text}.`); }
  }
  update() {}
  draw(o) {
    const X = 240, Y = 140, W = 960, H = 620, m = this.b.mouse;
    o.fillStyle = 'rgba(0,0,0,0.6)'; o.fillRect(0, 0, SW, SH);
    rr(o, X, Y, W, H, 18, '#2a1a0e', '#d0a850', 2); planks(o, X + 20, Y + 70, W - 40, H - 90, '#4a2e18');
    o.save(); o.textBaseline = 'middle';
    o.font = `700 32px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText('De wapenkast', X + 36, Y + 40);
    rr(o, X + W - 60, Y + 12, 44, 40, 8, 'rgba(0,0,0,0.4)'); o.fillStyle = '#e8d8b8'; o.font = `700 22px ${FONT}`; o.fillText('×', X + W - 45, Y + 32);
    for (const c of this.cards()) {
      const on = m.x >= c.x && m.x < c.x + c.w && m.y >= c.y && m.y < c.y + c.h, sel = this.sel === c.id;
      rr(o, c.x, c.y - (on ? 6 : 0), c.w, c.h, 14, sel ? 'rgba(120,50,24,0.92)' : 'rgba(24,14,8,0.88)', on || sel ? '#ffe08a' : 'rgba(208,168,80,0.5)', on || sel ? 3 : 1.5);
      o.save(); o.translate(c.x + c.w / 2, c.y + 160 - (on ? 6 : 0)); o.scale(3.2, 3.2); drawWeaponSmall(o, 0, 10, c.id, 1); o.restore();
      o.textAlign = 'center'; o.font = `700 26px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText(WEAPONS[c.id].name, c.x + c.w / 2, c.y + 290);
      o.font = `500 18px ${FONT}`; o.fillStyle = '#e8d8b8'; wrap(o, WEAPONS[c.id].text, c.w - 40).forEach((l, i) => o.fillText(l, c.x + c.w / 2, c.y + 330 + i * 24));
      if (sel) { o.font = `700 15px ${FONT_TITLE}`; o.fillStyle = '#90e070'; o.fillText('GEKOZEN', c.x + c.w / 2, c.y + 30); }
      o.textAlign = 'left';
    }
    o.restore();
  }
}

// ---------- minispel: CrossFit-workout ----------
class Gym {
  constructor(b) { this.b = b; this.st = 0; this.reps = 0; this.t = 0; this.started = false; this.last = null; this.swing = 0; this.climb = 0; this.done = false; this.flash = 0; }
  get stations() { return [{ name: 'Burpees', n: 10, help: 'Druk afwisselend op ← en → (of klik links en rechts)' }, { name: 'Kettlebell swings', n: 8, help: 'Druk op spatie of klik als de kettlebell bovenin (groen) is' }, { name: 'Touwklimmen', n: 3, help: 'Ram op spatie of klik om omhoog te klimmen' }]; }
  key(k, e) {
    if (k === 'escape') { this.b.closeGame(); return; }
    if (this.done) return;
    if (this.st === 0 && (k === 'arrowleft' || k === 'arrowright')) this.burpee(k === 'arrowleft' ? 'l' : 'r');
    if (k === ' ' || k === 'enter') { e.preventDefault(); this.act(); }
  }
  click(x, y) {
    if (x > 1140 && x < 1200 && y > 150 && y < 200) { this.b.closeGame(); return; }
    if (this.done) { this.b.closeGame(this.endMsg); return; }
    if (this.st === 0) this.burpee(x < SW / 2 ? 'l' : 'r'); else this.act();
  }
  start() { if (!this.started) { this.started = true; this.t = 0; } }
  burpee(side) { this.start(); if (side !== this.last) { this.last = side; this.half = !this.half; if (!this.half) this.rep(); } }
  act() {
    this.start();
    if (this.st === 1) { const top = Math.sin(this.swing) > 0.85; if (top) this.rep(); else { this.flash = -0.4; this.b.s.play('error'); } }
    else if (this.st === 2) { this.climb += 0.07; if (this.climb >= 1) { this.climb = 0; this.rep(); } }
  }
  rep() {
    this.reps++; this.flash = 0.25; this.b.s.play('click');
    if (this.reps >= this.stations[this.st].n) { this.st++; this.reps = 0; this.b.s.play('ready'); if (this.st >= 3) this.finish(); }
  }
  finish() {
    this.done = true; const time = this.t; this.time = time;
    const rec = loadProgress().records.gym; setRecord('gym', Math.round(time * 10) / 10, (a, b) => a < b);
    this.pr = rec == null || time < rec; this.prev = rec;
    if (time < 60) { addBuff('gepompt', true); this.endMsg = `${time.toFixed(1)} seconden! Bommel is helemaal gepompt: je helden hebben de volgende missie 25% meer levens.`; }
    else this.endMsg = `${time.toFixed(1)} seconden. Onder de minuut levert een bonus op. Nog een keer?`;
    this.b.s.play('done');
  }
  update(dt) { if (this.started && !this.done) this.t += dt; this.swing += dt * 4.2; this.flash -= dt * Math.sign(this.flash || 1); if (this.st === 2) this.climb = Math.max(0, this.climb - dt * 0.12); }
  draw(o) {
    const X = 240, Y = 140, W = 960, H = 620;
    o.fillStyle = 'rgba(0,0,0,0.6)'; o.fillRect(0, 0, SW, SH);
    rr(o, X, Y, W, H, 18, '#1e1e22', '#d0a850', 2);
    o.save(); o.textBaseline = 'middle';
    o.font = `700 32px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText('WOD "De Beuker"', X + 36, Y + 40);
    rr(o, X + W - 60, Y + 12, 44, 40, 8, 'rgba(0,0,0,0.4)'); o.fillStyle = '#e8d8b8'; o.font = `700 22px ${FONT}`; o.fillText('×', X + W - 45, Y + 32);
    o.font = `700 56px ${FONT_TITLE}`; o.fillStyle = this.t < 60 ? '#ffe2a0' : '#ff8060'; o.textAlign = 'right'; o.fillText(this.t.toFixed(1), X + W - 50, Y + 110); o.textAlign = 'left';
    const rec = loadProgress().records.gym; o.font = `500 18px ${FONT}`; o.fillStyle = '#a89878'; o.fillText(rec != null ? `Record: ${rec.toFixed(1)} s` : 'Nog geen record', X + W - 220, Y + 150);
    this.stations.forEach((s, i) => { const on = i === this.st, ok = i < this.st; rr(o, X + 36, Y + 90 + i * 50, 300, 40, 8, on ? '#a02818' : ok ? '#2a6a2a' : 'rgba(255,255,255,0.06)'); o.font = `600 19px ${FONT}`; o.fillStyle = '#fff4dc'; o.fillText(`${ok ? '✓' : on ? `${this.reps}/${s.n}` : s.n + '×'}  ${s.name}`, X + 52, Y + 110 + i * 50); });
    // Bommel aan het werk
    const cx = X + W / 2 + 40, cy = Y + 470;
    o.fillStyle = '#2a2a2e'; o.fillRect(X + 380, cy + 6, 420, 14);
    if (!this.done) {
      if (this.st === 0) { const down = this.half; if (down) { o.fillStyle = 'rgba(0,0,0,0.3)'; o.beginPath(); o.ellipse(cx, cy + 4, 40, 8, 0, 0, 7); o.fill(); o.fillStyle = BOMMEL.tunic; rr(o, cx - 34, cy - 14, 60, 18, 8, BOMMEL.tunic); o.fillStyle = BOMMEL.skin; o.beginPath(); o.arc(cx + 34, cy - 8, 10, 0, 7); o.fill(); o.fillStyle = BOMMEL.hair; o.beginPath(); o.arc(cx + 36, cy - 12, 10, Math.PI, 0); o.fill(); } else person(o, cx, cy + 4, { ...BOMMEL, scale: 2.2, dir: 'down', phase: this.flash > 0 ? 1.5 : 0, cape: null }); }
      else if (this.st === 1) { const a = Math.sin(this.swing); person(o, cx, cy + 4, { ...BOMMEL, scale: 2.2, dir: 'down', cape: null, held: oo => { const kx = 0, ky = -20 - a * 28; oo.fillStyle = '#b02020'; oo.beginPath(); oo.arc(kx, ky, 8, 0, 7); oo.fill(); oo.strokeStyle = '#111'; oo.lineWidth = 2.5; oo.beginPath(); oo.arc(kx, ky - 8, 4, Math.PI, 0); oo.stroke(); } });
        rr(o, X + 380, Y + 220, 30, 220, 8, '#2a2a2e', '#555'); o.fillStyle = 'rgba(80,200,80,0.5)'; o.fillRect(X + 380, Y + 220, 30, 20); o.fillStyle = '#ffe080'; o.fillRect(X + 376, Y + 330 - a * 105, 38, 5); }
      else { o.strokeStyle = '#c8a870'; o.lineWidth = 7; o.beginPath(); o.moveTo(cx, Y + 170); o.lineTo(cx, cy); o.stroke(); person(o, cx, cy - this.climb * 270 + 4, { ...BOMMEL, scale: 2.2, dir: 'up', phase: this.t * 8, cape: null }); }
      o.font = `500 21px ${FONT}`; o.fillStyle = '#f0e6d0'; o.fillText(this.started ? this.stations[this.st].help : 'De tijd start bij je eerste beweging. ' + this.stations[0].help, X + 36, Y + H - 40);
    } else {
      o.textAlign = 'center'; o.font = `700 40px ${FONT_TITLE}`; o.fillStyle = '#ffe2a0'; o.fillText(`${this.time.toFixed(1)} seconden`, X + W / 2, Y + 300);
      o.font = `500 22px ${FONT}`; o.fillStyle = '#e8d8b8'; o.fillText(this.pr ? 'Nieuw persoonlijk record!' : `Record blijft ${this.prev.toFixed(1)} s`, X + W / 2, Y + 350);
      o.fillText(this.time < 60 ? 'Bonus: gepompt (25% meer levens voor je helden)' : 'Onder de minuut krijg je een bonus', X + W / 2, Y + 390);
      o.fillStyle = '#c8b898'; o.fillText('Klik om terug te gaan', X + W / 2, Y + 460);
    }
    o.restore();
  }
}
