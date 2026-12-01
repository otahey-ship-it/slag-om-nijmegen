// Opstarten, game loop, titelscherm en eindscherm.
import { W, H, TILE, VIEW_X, VIEW_Y, VIEW_W, VIEW_H, canvas } from './util.js';
import { buildAll } from './sprites.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { Sound } from './audio.js';
import { Intro } from './intro.js';

const screen = document.getElementById('screen');
const sctx = screen.getContext('2d');
const buf = canvas(W, H), ctx = buf.getContext('2d');
const FONT = '"Pixelify Sans", "VT323", "Courier New", monospace';
let scale = 2;

function resize() {
  const fit = Math.min(window.innerWidth / W, window.innerHeight / H);
  scale = fit >= 1 ? Math.max(1, Math.floor(fit)) : fit;
  screen.width = Math.round(W * scale); screen.height = Math.round(H * scale);
  screen.style.width = screen.width + 'px'; screen.style.height = screen.height + 'px';
}
window.addEventListener('resize', resize);
resize();

const sound = new Sound();
let game, rend, ui, intro, mode = 'loading', endT = 0, last = 0;

function newGame() {
  game = new Game();
  game.sfx = n => sound.play(n);
  rend = new Renderer(game, ctx);
  ui = new UI(game, rend, sound);
  rend.centerOn(78 * TILE, 74 * TILE);
  window.__game = game; window.__rend = rend; // handig voor debuggen in de console
}

function start() {
  sound.init();
  sound.setMood('battle');
  mode = 'play';
  rend.centerOn(78 * TILE, 74 * TILE);
  game.msg('Heer Bommel, de orks houden Nijmegen bezet.', '#f0d890');
  game.msg('Bouw een leger op en verwoest hun burcht op het Valkhof.', '#f0d890');
  game.msg('Druk op F1 voor de besturing.', '#a0d890');
}

function beginIntro() {
  sound.init();
  sound.setMood('intro');
  mode = 'intro';
  window.__intro = intro;
}

function pos(e) {
  const r = screen.getBoundingClientRect();
  return [Math.floor((e.clientX - r.left) / r.width * W), Math.floor((e.clientY - r.top) / r.height * H)];
}

screen.addEventListener('contextmenu', e => e.preventDefault());
screen.addEventListener('mousedown', e => {
  e.preventDefault();
  const [x, y] = pos(e);
  if (mode === 'title') { beginIntro(); return; }
  if (mode === 'intro') { intro.next(); return; }
  if (mode === 'end') { if (performance.now() - endT > 1500) { newGame(); start(); } return; }
  if (mode === 'play') ui.onMouseDown(x, y, e.button, e.shiftKey);
});
window.addEventListener('mousemove', e => { if (mode !== 'loading' && ui) { const [x, y] = pos(e); ui.onMouseMove(x, y); } });
window.addEventListener('mouseup', e => { if (mode === 'play') { const [x, y] = pos(e); ui.onMouseUp(x, y, e.button, e.detail >= 2); } });
screen.addEventListener('mouseleave', () => { if (ui) ui.mouse.inside = false; });
screen.addEventListener('mouseenter', () => { if (ui) ui.mouse.inside = true; });
window.addEventListener('keydown', e => {
  if (mode === 'title' && (e.key === 'Enter' || e.key === ' ')) { beginIntro(); return; }
  if (mode === 'intro') { if (e.key === 'Escape') intro.skip(); else if (e.key === 'Enter' || e.key === ' ') intro.next(); e.preventDefault(); return; }
  if (mode === 'play') ui.onKey(e, true);
});
window.addEventListener('keyup', e => { if (mode === 'play') ui.onKey(e, false); });

function drawTitle(t) {
  rend.cam.x = 40 + Math.sin(t / 5000) * 30; rend.cam.y = 150 + Math.sin(t / 4000) * 20;
  rend.draw(null, false, true);
  ctx.fillStyle = 'rgba(10,6,2,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#d8b050'; ctx.fillRect(40, 54, W - 80, 1); ctx.fillRect(40, 92, W - 80, 1);
  rend.text('DE SLAG OM NIJMEGEN', W / 2, 74, '#f0cc4a', 30, 'center');
  rend.text('Anno 1247. De orks van Gorbak Schedelbreker zijn de Waal overgestoken', W / 2, 112, '#e0d0b0', 9, 'center');
  rend.text('en hebben het Valkhof ingenomen. Alleen Wyler houdt nog stand.', W / 2, 123, '#e0d0b0', 9, 'center');
  rend.text('Heer Bommel de Beuker, verzamel de dorpelingen, bouw een leger', W / 2, 140, '#e0d0b0', 9, 'center');
  rend.text('en bevrijd Nijmegen.', W / 2, 151, '#e0d0b0', 9, 'center');
  if (Math.floor(t / 600) % 2 === 0) rend.text('Klik om te beginnen', W / 2, 190, '#ffffff', 14, 'center');
  rend.text('Linksklik selecteren  ·  Rechtsklik bevelen  ·  F1 help', W / 2, 222, '#c8b898', 8, 'center');
  rend.text('Een RTS in 1995-stijl, gebouwd met Claude', W / 2, 284, '#8a7a60', 7, 'center');
}

function drawEnd() {
  const won = game.state === 'won', s = game.stats;
  ctx.fillStyle = 'rgba(10,6,2,0.75)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#d8b050'; ctx.fillRect(100, 70, W - 200, 1); ctx.fillRect(100, 230, W - 200, 1);
  rend.text(won ? 'OVERWINNING!' : 'NEDERLAAG', W / 2, 90, won ? '#f0cc4a' : '#ff6050', 26, 'center');
  rend.text(won ? 'De rode vlag op het Valkhof is gestreken. Nijmegen is vrij!' : 'Wyler is gevallen. De orks heersen over het Rijk van Nijmegen.', W / 2, 114, '#e0d0b0', 9, 'center');
  const m = Math.floor(game.time / 60), sec = Math.floor(game.time % 60);
  const rows = [['Speeltijd', `${m}:${String(sec).padStart(2, '0')}`], ['Units getraind', s.trained], ['Gebouwen gebouwd', s.built], ['Vijanden verslagen', s.killed], ['Eigen verliezen', s.lost], ['Goud verzameld', s.gold], ['Hout verzameld', s.wood]];
  rows.forEach(([k, v], i) => { rend.text(k, W / 2 - 80, 138 + i * 12, '#c8b898', 9); rend.text(String(v), W / 2 + 80, 138 + i * 12, '#f0d890', 9, 'right'); });
  if (performance.now() - endT > 1500) rend.text('Klik om opnieuw te spelen', W / 2, 250, '#ffffff', 11, 'center');
}

function blitTexts() {
  sctx.textBaseline = 'middle';
  for (const t of rend.texts) {
    const fs = Math.max(11, Math.round(Math.max(t.size, 7.5) * scale));
    sctx.font = `500 ${fs}px ${FONT}`;
    sctx.textAlign = t.align;
    const x = Math.round(t.x * scale), y = Math.round(t.y * scale);
    sctx.lineJoin = 'round'; sctx.lineWidth = Math.max(2.5, fs / 5);
    sctx.strokeStyle = '#000'; sctx.strokeText(t.str, x, y);
    sctx.fillStyle = t.color; sctx.fillText(t.str, x, y);
  }
}

function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (mode === 'intro') { intro.update(dt); if (intro.done) start(); }
  if (mode === 'play') {
    if (!ui.paused) game.update(dt);
    ui.update(dt);
    if (game.state !== 'play') { mode = 'end'; endT = performance.now(); }
  }
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  rend.texts = [];
  if (mode === 'title') drawTitle(t);
  else if (mode === 'intro') intro.draw(ctx);
  else { rend.draw(ui); ui.draw(ctx); if (mode === 'end') drawEnd(); }
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(buf, 0, 0, screen.width, screen.height);
  blitTexts();
  requestAnimationFrame(loop);
}

function boot() {
  sctx.fillStyle = '#000'; sctx.fillRect(0, 0, screen.width, screen.height);
  sctx.fillStyle = '#f0cc4a'; sctx.font = `${Math.round(14 * scale)}px ${FONT}`; sctx.textAlign = 'center';
  sctx.fillText('De kaart van Wyler tot Nijmegen wordt getekend...', screen.width / 2, screen.height / 2);
  setTimeout(() => {
    buildAll();
    newGame();
    intro = new Intro((str, x, y, c, sz, al) => rend.text(str, x, y, c, sz, al));
    mode = 'title';
    requestAnimationFrame(loop);
  }, 50);
}

if (document.fonts && document.fonts.load) Promise.allSettled([document.fonts.load('500 16px "Pixelify Sans"'), document.fonts.load('16px "VT323"')]).finally(boot); else boot();
