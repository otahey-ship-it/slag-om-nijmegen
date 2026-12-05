// Opstarten, game loop, titelscherm, intro en eindscherm.
import { SW, SH, FONT, FONT_TITLE, VIEW_TOP, VIEW_BOTTOM } from './layout.js';
import { ZOOM } from './config.js';
import { buildAll } from './sprites.js';
import { buildArt } from './art.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { UI, setPortraits } from './ui.js';
import { Sound } from './audio.js';
import { Intro } from './intro.js';
import { drawIntro, drawTitle, drawSelect, heroCards, heroPortrait, drawCampaign, missionAt, continueAt, burchtBtnAt, drawBriefing, briefingWords, briefingDiffAt } from './cinema.js';
import { MISSIONS, SIDE, loadProgress, saveWin, isOpen, saveItem, setDifficulty, takeBuffs } from './missions.js';
import { saveGame, savedInfo, restore, clearSave } from './save.js';
import { Burcht } from './burcht.js';
import { HEROES } from './config.js';

const screen = document.getElementById('screen');
const ctx = screen.getContext('2d');
let k = 1;

function resize() {
  const s = Math.min(window.innerWidth / SW, window.innerHeight / SH);
  const dpr = window.devicePixelRatio || 1;
  screen.style.width = Math.round(SW * s) + 'px'; screen.style.height = Math.round(SH * s) + 'px';
  screen.width = Math.round(SW * s * dpr); screen.height = Math.round(SH * s * dpr);
  k = screen.width / SW;
}
window.addEventListener('resize', resize);
resize();

const sound = new Sound();
let game, rend, ui, intro, mode = 'loading', endT = 0, last = 0, selT = 0;
const mouse = { x: 0, y: 0 };
let mission = MISSIONS[5], briefT = 0, briefShown = 0, saved = null, burcht = null;

function newGame(m = null) {
  mission = m || MISSIONS[5];
  const p = loadProgress();
  wire(new Game({ mission: mission.script ? mission.script() : null, bridge: mission.skirmish ? p.choices.bridge || null : null,
    difficulty: p.difficulty, items: p.items, weapon: p.weapon, missionId: mission.id, sideDone: p.done.filter(id => SIDE.some(m => m.id === id)) }));
}

function wire(g) {
  game = g;
  game.sfx = n => sound.play(n);
  game.onFind = saveItem;
  rend = new Renderer(game);
  ui = new UI(game, rend, sound);
  ui.onSave = doSave;
  rend.centerOn(78, 75);
  window.__game = game; window.__rend = rend; window.__ui = ui;
}

function beginIntro() {
  sound.init(); sound.setMood('intro');
  intro.scene = 0; intro.line = 0; intro.lineT = 0; intro.t = 0; intro.fade = 1; intro.done = false;
  mode = 'intro'; window.__intro = intro;
}

function doSave() {
  if (game.state !== 'play') return;
  if (saveGame(game, mission.id)) { game.msg('Spel opgeslagen. Je kunt later verder spelen vanaf de campagnekaart.', '#a0ff90'); sound.play('done'); }
  else { game.msg('Opslaan is niet gelukt. Staat opslag in je browser uit?', '#ff9070'); sound.play('error'); }
}

function continueGame() {
  const s = savedInfo(); if (!s) return;
  let r;
  try { r = restore(s.data); } catch (e) { console.warn(e); clearSave(); return; }
  mission = r.mission; wire(r.game);
  rend.warmup();
  sound.init(); sound.setMood('battle');
  mode = 'play';
  const c = game.hero && game.hero.alive ? game.hero : game.townhall;
  if (c) rend.centerOn(c.x / 16, c.y / 16);
  game.msg(`Welkom terug! Je speelt verder met ${mission.title}.`, '#f0d890');
}

function toBurcht() {
  sound.init(); sound.setMood('lounge');
  if (!burcht) burcht = new Burcht(sound, { toMap: toCampaign, intro: beginIntro }); else burcht.enter();
  window.__burcht = burcht;
  mode = 'burcht';
}

function toCampaign() {
  sound.init(); sound.setMood('intro');
  mode = 'campaign'; selT = performance.now(); saved = savedInfo();
}

function briefing(m) {
  newGame(m);
  mode = 'briefing'; briefT = performance.now(); briefShown = 0;
}

function startMission() {
  sound.init(); sound.setMood('battle'); sound.play('friend');
  game.applyBuffs(takeBuffs());
  mode = 'play';
  // camera: het startpunt van de missie, anders de held, anders Wyler
  const h = game.hero && game.hero.alive ? [game.hero.x / 16, game.hero.y / 16] : null;
  rend.centerOn(...(game.ai && game.ai.camStart || h || [78, 75]));
  game.selection = [game.hero];
}

function chooseHero() {
  sound.init(); sound.setMood('intro');
  mode = 'select'; selT = performance.now();
}

function start(heroId) {
  sound.init(); sound.setMood('battle'); sound.play('friend');
  game.chooseHero(heroId);
  game.applyBuffs(takeBuffs());
  mode = 'play';
  rend.centerOn(78, 75);
  game.selection = [game.hero];
  const h = game.heroInfo;
  game.msg(`${h.name}, de orks houden Nijmegen bezet.`, '#f0d890');
  game.msg('Je vrienden komen je een voor een te hulp. Gebruik Q voor de vaardigheid van een held.', '#f0d890');
  game.msg('Bouw een leger op en verwoest hun burcht op het Valkhof.', '#f0d890');
  game.msg('Druk op F1 voor de besturing.', '#a8d890');
  if (game.bridge === 'bezet') game.msg('Jullie hebben de Waalbrug bezet. Pas op: Gorbak stuurt nog een horde over de rivier.', '#ffb080');
  if (game.bridge === 'opgeblazen') game.msg('De Waalbrug is opgeblazen: de orks krijgen minder aanvoer.', '#a0ff90');
}

function pos(e) {
  const r = screen.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * SW, (e.clientY - r.top) / r.height * SH];
}

screen.addEventListener('contextmenu', e => e.preventDefault());
screen.addEventListener('mousedown', e => {
  e.preventDefault();
  const [x, y] = pos(e);
  if (mode === 'title') { beginIntro(); return; }
  if (mode === 'burcht') { burcht.onMouseDown(x, y, e.button); return; }
  if (mode === 'campaign') {
    if (performance.now() - selT < 400) return;
    if (burchtBtnAt(x, y)) { sound.play('click'); toBurcht(); return; }
    if (saved && continueAt(x, y)) { sound.play('click'); continueGame(); return; }
    const m = missionAt(MISSIONS, x, y, SIDE);
    if (m && isOpen(m, loadProgress())) { sound.play('click'); briefing(m); }
    return;
  }
  if (mode === 'briefing') {
    const d = briefingDiffAt(x, y);
    if (d) { if (d !== game.difficulty) { setDifficulty(d); sound.play('click'); newGame(mission); } return; }
    if (briefShown < briefingWords(mission)) { briefShown = 999; return; }
    if (performance.now() - briefT < 600) return;
    rend.warmup();
    if (mission.skirmish) chooseHero(); else startMission();
    return;
  }
  if (mode === 'select') {
    if (performance.now() - selT < 400) return;
    const c = heroCards().find(c => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h2);
    if (c) start(c.h.id);
    return;
  }
  if (mode === 'intro') { intro.next(); return; }
  if (mode === 'end') { if (performance.now() - endT > 1500) toCampaign(); return; }
  if (mode === 'play') ui.onMouseDown(x, y, e.button, e.shiftKey);
});
window.addEventListener('mousemove', e => { const [x, y] = pos(e); mouse.x = x; mouse.y = y; if (ui && mode === 'play') ui.onMouseMove(x, y); if (mode === 'burcht') burcht.onMouseMove(x, y); });
window.addEventListener('mouseup', e => { const [x, y] = pos(e); if (mode === 'play') ui.onMouseUp(x, y, e.button, e.detail >= 2); if (mode === 'burcht') burcht.onMouseUp(x, y); });
screen.addEventListener('mouseleave', () => { if (ui) ui.mouse.inside = false; });
// zoomen met het muiswiel (alleen tijdens het spel, boven het speelveld)
window.addEventListener('wheel', e => {
  if (mode !== 'play' || !rend) return;
  const [x, y] = pos(e); if (y < VIEW_TOP || y > VIEW_BOTTOM) return;
  e.preventDefault(); rend.zoomAt(e.deltaY < 0 ? ZOOM.step : 1 / ZOOM.step, x, y);
}, { passive: false });
window.addEventListener('keydown', e => {
  if (mode === 'title' && (e.key === 'Enter' || e.key === ' ')) { beginIntro(); return; }
  if (mode === 'intro') { if (e.key === 'Escape') intro.skip(); else if (e.key === 'Enter' || e.key === ' ') intro.next(); e.preventDefault(); return; }
  if (mode === 'burcht') { burcht.onKey(e, true); return; }
  if (mode === 'briefing' && e.key === 'Escape') { toCampaign(); return; }
  if (mode === 'select' && e.key === 'Escape') { toCampaign(); return; }
  if (mode === 'select') { const n = parseInt(e.key, 10); if (n >= 1 && n <= HEROES.length) start(HEROES[n - 1].id); return; }
  if (mode === 'play') ui.onKey(e, true);
});
window.addEventListener('keyup', e => { if (mode === 'play') ui.onKey(e, false); if (mode === 'burcht') burcht.onKeyUp(e); });

function drawEnd() {
  const won = game.state === 'won', s = game.stats, camp = !mission.skirmish;
  ctx.fillStyle = 'rgba(8,6,4,0.78)'; ctx.fillRect(0, 0, SW, SH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.font = `700 76px ${FONT_TITLE}`; ctx.shadowColor = won ? 'rgba(255,200,80,0.9)' : 'rgba(255,60,40,0.9)'; ctx.shadowBlur = 30;
  ctx.fillStyle = won ? '#ffe2a0' : '#ff7a60'; ctx.fillText(won ? (camp ? 'Missie voltooid!' : 'Overwinning!') : (camp ? 'Missie mislukt' : 'Nederlaag'), SW / 2, 200); ctx.restore();
  ctx.font = `italic 500 28px ${FONT}`; ctx.fillStyle = '#f0e6d0';
  ctx.fillText(won ? mission.win : mission.lose || 'Wyler is gevallen. De orks heersen over het Rijk van Nijmegen.', SW / 2, 270);
  const m = Math.floor(game.time / 60), sec = Math.floor(game.time % 60);
  const rows = [['Speeltijd', `${m}:${String(sec).padStart(2, '0')}`], ['Units getraind', s.trained], ['Gebouwen gebouwd', s.built], ['Vijanden verslagen', s.killed], ['Eigen verliezen', s.lost], ['Goud verzameld', s.gold], ['Hout verzameld', s.wood]];
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.roundRect(SW / 2 - 260, 315, 520, 300, 14); ctx.fill(); ctx.strokeStyle = '#a8844a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = `500 24px ${FONT}`;
  rows.forEach(([a, b], i) => { ctx.textAlign = 'left'; ctx.fillStyle = '#c8b898'; ctx.fillText(a, SW / 2 - 220, 352 + i * 38); ctx.textAlign = 'right'; ctx.fillStyle = '#f0d890'; ctx.fillText(String(b), SW / 2 + 220, 352 + i * 38); });
  if (performance.now() - endT > 1500) { ctx.textAlign = 'center'; ctx.font = `700 30px ${FONT_TITLE}`; ctx.fillStyle = '#ffffff'; ctx.fillText('Klik om terug te gaan naar de kaart', SW / 2, 680); }
}

// welke muziek past nu? Een script kan het zelf zeggen (sluipen, alarm); anders trommels zodra er een eindbaas in beeld is geweest.
let musicT = 0;
function missionMood() {
  const sm = game.script && game.script.musicMood;
  if (sm) return sm;
  return game.units.some(u => u.alive && u.team === 'orc' && u.stats.boss && u.announced) ? 'boss' : 'mars';
}

function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingEnabled = true;
  if (mode === 'title') { drawTitle(ctx, intro, t / 1000, Math.floor(t / 600) % 2 === 0); rend.work(5); }
  else if (mode === 'intro') { intro.update(dt); drawIntro(ctx, intro); rend.work(5); if (intro.done) toBurcht(); }
  else if (mode === 'burcht') { burcht.update(dt); burcht.draw(ctx); screen.style.cursor = 'default'; rend.work(5); }
  else if (mode === 'campaign') { const hv = drawCampaign(ctx, t / 1000, game.map.mini, MISSIONS, loadProgress(), mouse.x, mouse.y, saved, SIDE, k => heroPortrait(intro, k)); screen.style.cursor = hv ? 'pointer' : 'default'; rend.work(5); }
  else if (mode === 'briefing') { briefShown += dt * 9; drawBriefing(ctx, intro, t / 1000, mission, briefShown, loadProgress(), mouse.x, mouse.y); rend.work(8); }
  else if (mode === 'select') { const hv = drawSelect(ctx, intro, t / 1000, mouse.x, mouse.y); screen.style.cursor = hv ? 'pointer' : 'default'; rend.work(5); }
  else {
    screen.style.cursor = 'default';
    if (mode === 'play') {
      if (!ui.paused) game.update(dt);
      musicT -= dt; if (musicT <= 0) { musicT = 0.5; sound.setMood(missionMood()); }
      ui.update(dt);
      if (game.state !== 'play') { mode = 'end'; endT = performance.now(); if (game.state === 'won') saveWin(mission.id, game.difficulty); const s = savedInfo(); if (s && s.mission === mission.id) clearSave(); }
    }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, SW, SH);
    rend.draw(ctx, ui, dt);
    ui.draw(ctx);
    if (mode === 'end') drawEnd();
  }
  requestAnimationFrame(loop);
}

function loading(msg) {
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = '#0c0a08'; ctx.fillRect(0, 0, SW, SH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 40px ${FONT_TITLE}`; ctx.fillStyle = '#f0cc6a'; ctx.fillText('De Slag om Nijmegen', SW / 2, SH / 2 - 40);
  ctx.font = `italic 500 24px ${FONT}`; ctx.fillStyle = '#d8c8a8'; ctx.fillText(msg, SW / 2, SH / 2 + 20);
}

function boot() {
  loading('De kaart van Wyler tot Nijmegen wordt getekend...');
  setTimeout(() => {
    buildAll(); buildArt();
    newGame();
    intro = new Intro(() => {});
    setPortraits(kind => heroPortrait(intro, kind));
    loading('Het landschap wordt ingekleurd...');
    setTimeout(() => {
      rend.warmup();
      mode = 'title';
      requestAnimationFrame(loop);
    }, 30);
  }, 50);
}

const fontLoads = document.fonts && document.fonts.load ? [document.fonts.load('700 40px "Cinzel"'), document.fonts.load('500 20px "EB Garamond"'), document.fonts.load('italic 500 20px "EB Garamond"')] : [];
Promise.race([Promise.allSettled(fontLoads), new Promise(r => setTimeout(r, 2500))]).finally(boot);
