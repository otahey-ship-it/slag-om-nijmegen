// Campagne: de zes missies, en de scripts die een missie aansturen.
// Een missiescript vervangt de ork-AI: het regelt golven, doelen, tips en winst/verlies.
import { TILE } from './util.js';
import { MISSION1, MISSION2, MISSION3, MISSION4, MISSION5, KARAVAAN, SCHOENENDIEF, SCHADUW, BAND, PROEF, BUILDINGS } from './config.js';
import { T, CITY } from './map.js';

export const MISSIONS = [
  {
    nr: 1, id: 'wyler', title: 'Wyler in nood', place: 'Wyler', at: [78, 74], scene: 'poort',
    teaser: 'Bouw het dorp op en sla drie aanvallen af.',
    briefing: 'Heer Bommel, de orks zijn de Waal over en Nijmegen is gevallen. Hun verkenners zitten al in de bossen van de Duivelsberg, boven Wyler. Verzamel de dorpelingen, bouw het dorp op en houd stand.',
    goals: ['Bouw een boerderij', 'Bouw een kazerne', 'Train 6 voetsoldaten', 'Overleef 3 aanvalsgolven', 'Eindbaas: Grutsnor de Brandstichter'],
    win: 'De orks zijn teruggeslagen. Wyler staat nog, en heer Knekkenbreut heeft zich bij je gevoegd.',
    script: () => new WylerScript(),
  },
  {
    nr: 2, id: 'duivelsberg', title: 'De Duivelsberg', place: 'Duivelsberg', at: [56, 34], scene: 'polder',
    teaser: 'Verover het orkenkamp op de stuwwal.',
    briefing: 'Vanaf de Duivelsberg houden de orks het hele dal in de gaten. Zolang zij daar zitten, komen we geen stap verder. Wie boven staat, schiet verder: gebruik dat, en zorg dat het straks onze boogschutters zijn.',
    goals: ['Vernietig het orkenkamp op de top', 'Bouw een wachttoren op de top', 'Eindbaas: Krakgrom de Bergbaas', 'Nieuw: boogschutter, hellebaardier, houtzagerij, smederij en wachttoren'],
    win: 'De Duivelsberg is van ons. Vanaf de top zie je in de verte Nijmegen liggen, met rook boven het Valkhof.',
    script: () => new DuivelsbergScript(),
  },
  {
    nr: 3, id: 'zyfflich', title: 'De kerk van Zyfflich', place: 'Zyfflich', at: [80, 20], scene: 'toren',
    teaser: 'Breek het beleg van de dorpskerk.',
    briefing: 'In Zyfflich houden de monniken het nog vol achter dikke muren. Haal ze eruit: hun gebeden zijn sterker dan tien zwaarden. Breng broeder Anselm veilig naar Wyler. Pas op voor de shamaan: hij roept geestwolven op.',
    goals: ['Verdrijf de orks rond de kerk', 'Breng broeder Anselm naar het raadhuis in Wyler', 'Eindbaas: Zwartveer de Geestenroeper', 'Nieuw: priester en kruisboogschutter'],
    win: 'Broeder Anselm is veilig in Wyler, en de kerk van Zyfflich levert nu priesters.',
    script: () => new ZyfflichScript(),
  },
  {
    nr: 4, id: 'ooijpolder', title: 'Nacht over de Ooijpolder', place: 'Ooij', at: [56, 12], scene: 'daken',
    teaser: 'Steek in het donker de polder over.',
    briefing: 'Over de weg zien ze ons komen. Dus gaan we door de polder, in het donker, langs het meer. Mijd de vuurkorven van hun wachtposten en de wolfrijders op patrouille. Zorg dat de veersteiger van ons is als de zon opkomt.',
    goals: ['Bereik de veersteiger met minstens 3 units', 'Houd de steiger vast tot zonsopgang', 'Eindbaas: Huilbek de Wolvenkoning', 'Je bouwt in deze missie niets'],
    win: 'De zon komt op boven de Waal. De veerman staat aan onze kant, en Koen kan zijn ridders laten oversteken.',
    script: () => new OoijScript(),
  },
  {
    nr: 5, id: 'waalbrug', title: 'De Waalbrug', place: 'Waalbrug', at: [21, 7], scene: 'nijmegen',
    teaser: 'Snijd de orks af van hun aanvoer.',
    briefing: 'Zolang die brug staat, komt er elke dag een nieuwe horde bij. Neem het bruggenhoofd in en sloop hun torens. Een blijde schiet ver en breekt muren; boeren kunnen kruitvaten neerzetten. Daarna beslissen wij wat er met de brug gebeurt, niet Gorbak.',
    goals: ['Vernietig de twee ork-wachttorens bij de brug', 'Verover het bruggenhoofd', 'Eindbaas: Brugwachter IJzerbuik', 'Kies: de brug bezetten of opblazen', 'Nieuw: blijde, ridder te paard, kruitvaten'],
    win: 'Het bruggenhoofd is van ons. De weg naar het Valkhof ligt open.',
    script: () => new WaalbrugScript(),
  },
  {
    nr: 6, id: 'nijmegen', title: 'Het beleg van Nijmegen', place: 'Nijmegen', at: [22, 27], scene: 'gorbak', skirmish: true,
    teaser: 'De grote slag, met je held en vrienden.',
    briefing: 'Daar ligt ze, de oudste stad van het land. Gorbak Schedelbreker zit op het Valkhof en zijn orks bewaken de muren. Vandaag halen we haar terug.',
    goals: ['Verwoest de burcht op het Valkhof', 'Versla Gorbak Schedelbreker', 'Houd het raadhuis in Wyler overeind'],
    win: 'De rode vlag op het Valkhof is gestreken. Nijmegen is vrij!',
  },
];

// Een missie is speelbaar als de vorige gewonnen is. Missie 1 en de grote slag zijn altijd open.
export function isOpen(m, progress) {
  if (m.side) return progress.done.includes(m.after);
  if (m.nr === 1 || m.skirmish) return true;
  return progress.done.includes(MISSIONS[m.nr - 2].id);
}

// ---------- voortgang (blijft bewaard in de browser) ----------
const KEY = 'slag-om-nijmegen.campagne';
const RANK = { easy: 1, normal: 2, hard: 3 };
export function loadProgress() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { p = {}; }
  return { done: p.done || [], choices: p.choices || {}, best: p.best || {}, items: p.items || [], difficulty: p.difficulty || 'normal',
    buffs: p.buffs || {}, weapon: p.weapon || 'hamer', records: p.records || {} };
}
function storeProgress(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* opslaan lukt niet, geen probleem */ } }
function update(fn) { const p = loadProgress(); fn(p); storeProgress(p); return p; }
export function saveWin(id, difficulty = 'normal') {
  update(p => {
    if (!p.done.includes(id)) p.done.push(id);
    if (!p.best[id] || RANK[difficulty] > RANK[p.best[id]]) p.best[id] = difficulty;
  });
}
export const saveItem = item => update(p => { if (!p.items.includes(item)) p.items.push(item); });
export const setDifficulty = d => update(p => { p.difficulty = d; });
export const setWeapon = w => update(p => { p.weapon = w; });
export const addBuff = (k, v) => update(p => { p.buffs[k] = v; });
export const setRecord = (k, v, better = (a, b) => a > b) => update(p => { if (p.records[k] == null || better(v, p.records[k])) p.records[k] = v; });
export function takeBuffs() { let b = {}; update(p => { b = p.buffs; p.buffs = {}; }); return b; }
export function saveChoice(key, value) {
  const p = loadProgress(); p.choices[key] = value; storeProgress(p);
}

// ---------- missie 1: Wyler in nood ----------
export class WylerScript {
  constructor() {
    const M = MISSION1;
    this.title = 'Missie 1: Wyler in nood';
    this.bounds = { x0: 44, y0: 44, x1: 95, y1: 95 };
    this.friendCame = false; this.winAt = null;
    this.tech = { build: ['farm', 'barracks'], units: ['peasant', 'footman'] };
    this.t = 0; this.wave = 0; this.waveT = M.waves[0].at; this.cleared = 0;
    this.groups = []; this.attackers = new Set(); this.done = new Set(); this.thinkT = 0; this.events = [];
    this.objectives = [
      { id: 'farm', text: () => 'Bouw een boerderij', done: g => g.buildings.some(b => b.team === 'human' && b.kind === 'farm' && b.built) },
      { id: 'barracks', text: () => 'Bouw een kazerne', done: g => g.hasBuilding('human', 'barracks') },
      { id: 'footmen', text: g => `Train 6 voetsoldaten (${Math.min(6, g.trainedKinds.footman || 0)}/6)`, done: g => (g.trainedKinds.footman || 0) >= 6 },
      { id: 'waves', text: () => `Overleef 3 aanvalsgolven (${this.cleared}/3)`, done: () => this.cleared >= M.waves.length },
      { id: 'boss', text: () => 'Versla Grutsnor de Brandstichter (komt met de laatste golf)', done: g => this.wave >= M.waves.length && !g.units.some(u => u.alive && u.kind === 'grutsnor') },
    ];
  }

  setup(g) {
    const M = MISSION1;
    g.players.human.gold = M.start.gold; g.players.human.wood = M.start.wood;
    g.townhall = g.addBuilding('townhall', 'human', 76, 72, true);
    g.addBuilding('goldmine', 'neutral', 86, 66, true);
    const spot = [[62, 86], [60, 84], [64, 88], [58, 86], [66, 84], [56, 82]].find(([x, y]) => g.map.canBuild(x - 1, y - 1, 5));
    if (spot) g.addBuilding('goldmine', 'neutral', spot[0], spot[1], true);
    [[74, 77], [75, 78], [77, 78], [79, 77]].forEach(([x, y]) => g.addUnit('peasant', 'human', x, y));
    g.hero = g.addUnit('hero', 'human', 74, 70);
    for (const u of g.units) u.guard = [u.x, u.y];
  }

  // tekst voor de bovenbalk
  get status() {
    const n = MISSION1.waves.length;
    if (this.wave >= n) return this.cleared >= n ? 'alle golven verslagen' : `laatste golf (${n}/${n})`;
    return `golf ${this.wave + 1} van ${n} over ${Math.max(0, Math.ceil(this.waveT))} s`;
  }

  once(id, fn) { if (!this.done.has(id)) { this.done.add(id); fn(); } }
  // geplande gebeurtenissen bewaren we als methodenaam, zodat ze mee kunnen in een opgeslagen spel
  later(sec, fn) { this.events.push({ at: this.t + sec, fn }); }
  tipWood() { this.g.msg('Hout heb je ook nodig: rechtsklik met een boer op een boom.', '#a8d890'); }
  tipFarm() { if (!this.objectives[0].done(this.g)) this.g.msg('Bouw een boerderij: selecteer een boer, druk op B en dan op F.', '#a8d890'); }

  update(dt) {
    const g = this.g, M = MISSION1;
    this.t += dt;
    for (const e of this.events.filter(e => e.at <= this.t)) this[e.fn]();
    this.events = this.events.filter(e => e.at > this.t);

    // tips voor nieuwe spelers
    this.once('start', () => {
      g.msg('Heer Bommel, de orks komen uit de bossen in het noordwesten.', '#f0d890');
      g.msg('Selecteer een boer en rechtsklik op de goudmijn om goud te halen.', '#a8d890');
      this.later(25, 'tipWood');
      this.later(45, 'tipFarm');
    });
    if (this.objectives[0].done(g)) this.once('farm', () => g.msg('De boerderij is klaar, die levert voedsel. Nu een kazerne: B en dan K.', '#a8d890'));
    if (this.objectives[1].done(g)) this.once('barracks', () => g.msg('Klik op de kazerne en train voetsoldaten met V.', '#a8d890'));
    if (this.objectives[2].done(g)) this.once('footmen', () => g.msg('Zes voetsoldaten staan klaar. Wyler kan zich verdedigen!', '#a0ff90'));

    // golven
    if (this.wave < M.waves.length) {
      this.waveT -= dt;
      if (this.waveT <= 15) this.once('warn' + this.wave, () => {
        g.msg('Er komen orks uit het bos! Maak je klaar.', '#ff9070'); g.sfx('alert');
        g.pings.push({ x: M.spawn[0], y: M.spawn[1], t: g.time });
      });
      if (this.waveT <= 0) this.launch();
    }
    for (const grp of this.groups) {
      if (!grp.cleared && grp.units.every(u => !u.alive)) {
        grp.cleared = true; this.cleared++;
        g.msg(this.cleared < M.waves.length ? `Golf ${this.cleared} is verslagen!` : 'De laatste golf is verslagen!', '#a0ff90');
        g.sfx('done');
      }
    }
    this.thinkT -= dt;
    if (this.thinkT <= 0) { this.thinkT = 2; this.think(); }
  }

  launch() {
    const g = this.g, M = MISSION1, w = M.waves[this.wave];
    const units = g.scaleWave(w.units).map((k, i) => { const u = g.addUnit(k, 'orc', M.spawn[0] + (i % 3), M.spawn[1] + Math.floor(i / 3)); this.attackers.add(u); return u; });
    this.groups.push({ units, cleared: false });
    this.attack(units);
    this.wave++;
    if (this.wave < M.waves.length) this.waveT = M.waves[this.wave].at - this.t;
    if (w.burn) this.later(w.burn, 'burnFarm');
    if (w.friend) this.later(w.friend, 'friend');
  }

  friend() {
    if (this.friendCame) return;
    this.friendCame = true;
    this.g.friendArrives('knekkenbreut');
    this.g.msg('Heer Knekkenbreut: "Bommel! Ik hoorde dat er gebeukt moest worden. Tijd om mijn gevechtsschoenen aan te doen!"', '#b8e8a0');
  }

  // de orks steken een boerderij in brand (leert de speler repareren)
  burnFarm() {
    const g = this.g;
    const farms = g.buildings.filter(b => b.alive && b.team === 'human' && b.kind === 'farm' && b.built);
    const b = farms[0];
    if (!b) return;
    b.hp = Math.min(b.hp, b.maxHp * 0.4); b.burning = true;
    g.msg('Grutsnor de Brandstichter heeft een boerderij in brand gestoken!', '#ff7060');
    g.msg('Selecteer een boer en rechtsklik op de boerderij om te blussen en te repareren.', '#a8d890');
    g.pings.push({ x: b.tx + 1, y: b.ty + 1, t: g.time, color: '#ff9040' }); g.sfx('alert');
  }

  target(fromX, fromY) {
    let best = null, bd = 1e9;
    for (const e of [...this.g.buildings, ...this.g.units]) {
      if (!e.alive || e.team !== 'human' || e.hidden) continue;
      const d = Math.hypot(e.x / TILE - fromX, e.y / TILE - fromY) + (e.isUnit ? 4 : 0);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  attack(units) {
    const t = this.target(units[0].tx, units[0].ty);
    if (t) this.g.commandMove(units, Math.floor(t.x / TILE), Math.floor(t.y / TILE), true);
  }
  think() {
    for (const u of [...this.attackers]) {
      if (!u.alive) { this.attackers.delete(u); continue; }
      if (!u.order) this.attack([u]);
    }
  }

  checkEnd(g) {
    if (!g.buildings.some(b => b.team === 'human' && b.kind === 'townhall' && b.built)) return 'lost';
    if (this.objectives.every(o => o.done(g))) {
      // Knekkenbreut moet er wel bij zijn voor het slotakkoord
      if (!this.friendCame) this.friend();
      if (this.winAt === null) this.winAt = this.t + 6;
      if (this.t >= this.winAt) return 'won';
    }
    return null;
  }

  onAttacked() {}
  onTrained() {}
}

// ======================================================================
// Gedeelde basis voor de missies 2 t/m 5
// ======================================================================
const idx = (x, y) => y * 96 + x;

class Script {
  constructor(title, bounds, tech) {
    this.title = title; this.bounds = bounds; this.tech = tech;
    this.t = 0; this.done = new Set(); this.events = []; this.attackers = new Set();
    this.thinkT = 0; this.winAt = null; this.defT = 0; this.flags = {};
    this.objectives = [];
  }
  get status() { return ''; }
  once(id, fn) { if (!this.done.has(id)) { this.done.add(id); fn(); } }
  later(sec, fn) { this.events.push({ at: this.t + sec, fn }); }
  msg(text, color = '#f0d890') { this.g.msg(text, color); }
  tip(text) { this.g.msg(text, '#a8d890'); }

  // gebouw neerzetten op de eerste vrije plek rond (x, y)
  place(kind, team, x, y, built = true) {
    const g = this.g, n = BUILDINGS[kind].size;
    for (let r = 0; r < 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (g.map.canBuild(x + dx, y + dy, n)) return g.addBuilding(kind, team, x + dx, y + dy, built);
    }
    return null;
  }
  units(kind, team, pts) { return pts.map(([x, y]) => { const u = this.g.addUnit(kind, team, x, y); u.guard = [u.x, u.y]; return u; }); }
  clearCircle(cx, cy, r) {
    const m = this.g.map;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) m.wood[idx(x, y)] = 0;
  }
  clearPath(pts, w = 1.3) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let k = 0; k <= n; k++) this.clearCircle(ax + (bx - ax) * k / n, ay + (by - ay) * k / n, w);
    }
  }
  ent(id) { return this.g.units.find(u => u.id === id) || this.g.byId(id); }
  near(e, x, y, r) { return Math.hypot(e.x / TILE - x, e.y / TILE - y) <= r; }
  humans() { return this.g.units.filter(u => u.alive && u.team === 'human'); }
  orcs() { return this.g.units.filter(u => u.alive && u.team === 'orc'); }

  // een groep orks laten aanvallen
  wave(kinds, x, y, target = null) {
    const g = this.g; kinds = g.scaleWave(kinds);
    const group = kinds.map((k, i) => { const u = g.addUnit(k, 'orc', x + (i % 3), y + Math.floor(i / 3)); this.attackers.add(u); return u; });
    this.attackWith(group, target);
    return group;
  }
  nearestHuman(fx, fy, preferBuildings = true) {
    let best = null, bd = 1e9;
    for (const e of [...this.g.buildings, ...this.g.units]) {
      if (!e.alive || e.team !== 'human' || e.hidden) continue;
      const d = Math.hypot(e.x / TILE - fx, e.y / TILE - fy) + (e.isUnit && preferBuildings ? 4 : 0);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  attackWith(units, target = null) {
    if (!units.length) return;
    const t = target || this.nearestHuman(units[0].tx, units[0].ty);
    if (t) this.g.commandMove(units, Math.floor(t.x / TILE), Math.floor(t.y / TILE), true);
  }

  update(dt) {
    this.t += dt;
    for (const e of this.events.filter(e => e.at <= this.t)) this[e.fn]();
    this.events = this.events.filter(e => e.at > this.t);
    this.tick(dt);
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = 2;
      for (const u of [...this.attackers]) {
        if (!u.alive) { this.attackers.delete(u); continue; }
        if (!u.order) this.attackWith([u], this.focus ? this.focus() : null);
      }
      this.think();
    }
  }
  tick() {}
  think() {}

  lost() { return !this.g.buildings.some(b => b.team === 'human' && b.kind === 'townhall' && b.built); }
  checkEnd(g) {
    if (this.lost()) return 'lost';
    if (this.objectives.every(o => o.done(g))) {
      if (this.winAt === null) { this.winAt = this.t + 5; this.onWin(); }
      if (this.t >= this.winAt) return 'won';
    }
    return null;
  }
  onWin() {}

  onTrained(u) { u.guard = [u.x, u.y]; }
  // orks in de buurt komen helpen als er een van hen aangevallen wordt
  onAttacked(t, src) {
    if (!src || !src.alive || this.t < this.defT) return;
    this.defT = this.t + 1.5;
    for (const u of this.orcs()) {
      if (u.stats.worker || this.attackers.has(u) || (u.order && u.order.type === 'attack')) continue;
      if (Math.hypot(u.x - t.x, u.y - t.y) / TILE < 10) { u.order = { type: 'attack', target: src, leash: !!u.guard }; u.path = null; if (!u.guard) u.guard = [u.x, u.y]; }
    }
  }

  // Wyler als thuisbasis, met wat er al gebouwd is
  wylerBase(extra = []) {
    const g = this.g;
    g.townhall = g.addBuilding('townhall', 'human', 76, 72, true);
    g.addBuilding('goldmine', 'neutral', 86, 66, true);
    const spot = [[62, 86], [60, 84], [64, 88], [58, 86], [66, 84], [56, 82]].find(([x, y]) => g.map.canBuild(x - 1, y - 1, 5));
    if (spot) g.addBuilding('goldmine', 'neutral', spot[0], spot[1], true);
    this.place('farm', 'human', 82, 78); this.place('farm', 'human', 80, 81);
    for (const k of extra) this.place(k, 'human', k === 'barracks' ? 70 : 69, k === 'barracks' ? 76 : 80);
    for (let y = 63; y < 72; y++) for (let x = 83; x < 92; x++) g.explored[idx(x, y)] = 1;
  }
}

// ======================================================================
// Missie 2: De Duivelsberg
// ======================================================================
const TOP = [53, 32];
export class DuivelsbergScript extends Script {
  constructor() {
    super('Missie 2: De Duivelsberg', { x0: 36, y0: 20, x1: 95, y1: 83 },
      { build: ['farm', 'barracks', 'lumbermill', 'blacksmith', 'tower'], units: ['peasant', 'footman', 'archer', 'halberd'], abilities: [] });
    this.hillBonus = MISSION2.hillRange; this.waveN = 0; this.waveT = MISSION2.firstWave;
    const camp = g => g.buildings.filter(b => b.alive && b.team === 'orc').length;
    this.objectives = [
      { text: g => `Vernietig het orkenkamp op de top (${camp(g)} gebouwen over)`, done: g => camp(g) === 0 },
      { text: () => 'Versla Krakgrom de Bergbaas', done: g => !g.units.some(u => u.alive && u.kind === 'krakgrom') },
      { text: () => 'Bouw een wachttoren op de top', done: g => g.buildings.some(b => b.alive && b.team === 'human' && b.kind === 'tower' && b.built && this.near(b, TOP[0], TOP[1], 9)) },
    ];
  }
  hill(x, y) { return ((x - 58) / 19) ** 2 + ((y - 36) / 12) ** 2 < 1; }
  get status() { return this.g.buildings.some(b => b.alive && b.kind === 'orcbarracks') ? `orkenaanval over ${Math.max(0, Math.ceil(this.waveT))} s` : 'kazerne verwoest'; }

  setup(g) {
    const M = MISSION2;
    g.players.human.gold = M.start.gold; g.players.human.wood = M.start.wood;
    this.wylerBase(['barracks']);
    this.units('peasant', 'human', [[74, 77], [75, 78], [77, 78], [79, 77], [73, 79]]);
    this.units('footman', 'human', [[72, 72], [72, 74], [71, 73], [73, 73]]);
    this.units('halberd', 'human', [[70, 74], [70, 75]]);
    g.hero = this.units('hero', 'human', [[74, 70]])[0];
    this.units('knekkenbreut', 'human', [[75, 69]]);
    // kamp op de top en smalle paden omhoog
    this.clearCircle(TOP[0], TOP[1], 7);
    this.clearPath([TOP, [57, 40], [61, 49]]);
    this.clearPath([TOP, [46, 38], [43, 44]]);
    this.clearPath([TOP, [64, 38], [72, 45]]);
    g.map.renderMinimap();
    this.place('orcbarracks', 'orc', 48, 28); this.place('pigfarm', 'orc', 56, 28);
    for (const [x, y] of [[51, 35], [56, 33]]) this.place('orctower', 'orc', x, y);
    this.units('spear', 'orc', [[57, 39], [59, 44], [47, 37], [45, 41], [64, 38], [67, 41]]);
    this.units('grunt', 'orc', [[52, 31], [54, 30], [50, 32]]);
    this.units('berserker', 'orc', [[55, 35]]);
    this.units('krakgrom', 'orc', [[53, 30]]);
  }

  tick(dt) {
    const g = this.g, M = MISSION2;
    this.once('start', () => {
      this.msg('Het orkenkamp ligt op de top van de Duivelsberg. Smalle paden voeren omhoog door het bos.');
      this.tip('Hellebaardiers (kazerne, E) doen extra schade aan grote vijanden zoals trollen, wolven en bazen.');
      this.tip('Wie op de heuvel staat, schiet 1 vakje verder: dat geldt voor hun speerwerpers, en straks ook voor jouw boogschutters en torens.');
      this.later(30, 'tipMill');
    });
    const bar = g.buildings.find(b => b.alive && b.kind === 'orcbarracks');
    if (bar) {
      this.waveT -= dt;
      if (this.waveT <= 0) {
        const n = M.waveSize[Math.min(this.waveN, M.waveSize.length - 1)];
        const kinds = Array.from({ length: n }, (_, i) => i % 3 === 2 ? 'spear' : i % 4 === 1 ? 'berserker' : 'grunt');
        if (this.waveN >= 4) kinds.push('troll');
        this.wave(kinds, bar.tx + 1, bar.ty + 4);
        this.waveN++; this.waveT = M.waveEvery;
        this.msg('Er dalen orks af van de Duivelsberg!', '#ff9070'); g.sfx('alert');
      }
    }
    if (this.objectives[0].done(g)) this.once('camp', () => this.msg('Het kamp is verwoest! Bouw nu een wachttoren op de top.', '#a0ff90'));
  }
  tipMill() { this.tip('Bouw een houtzagerij (H) om boogschutters te kunnen trainen.'); this.later(40, 'tipSmith'); }
  tipSmith() { this.tip('Nieuw: de smederij (B, M). Daar smeed je betere zwaarden, pantser en pijlen. Je ziet het ook aan je soldaten.'); }
  onWin() {
    this.g.camGoal = { tx: 42, ty: 24 };
    this.msg('Vanaf de top zie je in de verte Nijmegen. Boven het Valkhof hangt rook...', '#ffe2a0');
  }
}

// ======================================================================
// Missie 3: De kerk van Zyfflich
// ======================================================================
const CHURCH = [80, 17];
export class ZyfflichScript extends Script {
  constructor() {
    super('Missie 3: De kerk van Zyfflich', { x0: 44, y0: 10, x1: 95, y1: 83 },
      { build: ['farm', 'barracks', 'lumbermill', 'blacksmith', 'tower'], units: ['peasant', 'footman', 'archer', 'priest', 'crossbow', 'halberd'], abilities: ['heilig'] });
    this.freed = false; this.chaseT = 0;
    this.objectives = [
      { text: () => 'Verdrijf de orks rond de kerk', done: () => this.freed },
      { text: () => 'Versla Zwartveer de Geestenroeper', done: g => !g.units.some(u => u.alive && u.kind === 'zwartveer') },
      { text: () => 'Breng broeder Anselm naar het raadhuis', done: g => this.freed && this.anselm && this.anselm.alive && g.townhall && this.near(this.anselm, g.townhall.tx + 2, g.townhall.ty + 2, 6) },
    ];
  }
  get status() { return this.freed ? 'breng Anselm naar Wyler' : 'de kerk wordt belegerd'; }

  setup(g) {
    const M = MISSION3;
    g.players.human.gold = M.start.gold; g.players.human.wood = M.start.wood;
    this.wylerBase(['barracks', 'lumbermill']);
    this.units('peasant', 'human', [[74, 77], [75, 78], [77, 78], [79, 77]]);
    this.units('footman', 'human', [[72, 72], [72, 74], [71, 73], [73, 73]]);
    this.units('archer', 'human', [[73, 71], [71, 71], [70, 72]]);
    this.units('halberd', 'human', [[70, 74], [70, 75]]);
    g.hero = this.units('hero', 'human', [[74, 70]])[0];
    this.units('knekkenbreut', 'human', [[75, 69]]);
    this.church = this.place('church', 'neutral', CHURCH[0], CHURCH[1]);
    this.anselm = this.units('anselm', 'neutral', [[CHURCH[0] + 1, CHURCH[1] + 4]])[0];
    this.place('orctower', 'orc', 73, 19);
    this.units('grunt', 'orc', [[76, 21], [84, 21], [79, 23], [85, 17], [82, 24], [86, 19]]);
    this.units('spear', 'orc', [[80, 25], [86, 22], [74, 23]]);
    this.units('shaman', 'orc', [[75, 18]]);
    this.units('berserker', 'orc', [[83, 23]]);
    this.units('zwartveer', 'orc', [[81, 26]]);
    g.explore(CHURCH[0] - 2, CHURCH[1] - 2, CHURCH[0] + 4, CHURCH[1] + 4);
  }

  tick(dt) {
    const g = this.g, M = MISSION3, c = this.church;
    this.once('start', () => {
      this.msg('De kerk van Zyfflich ligt ten noorden van het Wylermeer. Je kunt links of rechts om het meer heen.');
      this.tip('De shamaan roept geestwolven op. Die verdwijnen na een halve minuut vanzelf.');
      g.pings.push({ x: CHURCH[0] + 1, y: CHURCH[1] + 1, t: g.time, color: '#ffe080' });
    });
    if (!this.freed) {
      const besiegers = this.orcs().filter(u => !u.stats.summoned && u.kind !== 'zwartveer' && this.near(u, CHURCH[0] + 1.5, CHURCH[1] + 1.5, 10));
      if (!besiegers.length) this.liberate();
    } else {
      if (!this.anselm.alive) return;
      this.chaseT -= dt;
      if (this.chaseT <= 0) {
        this.chaseT = M.chaseEvery;
        this.wave(['grunt', 'berserker', 'grunt', 'spear', 'wolf', ...(this.t > 300 ? ['shaman'] : [])], 60, 11, this.anselm);
        this.msg('Orks uit het noorden zitten achter broeder Anselm aan!', '#ff9070'); g.sfx('alert');
      }
    }
  }
  focus() { return this.freed && this.anselm.alive ? this.anselm : null; }

  liberate() {
    const g = this.g;
    this.freed = true;
    if (this.church && this.church.alive) this.church.team = 'human';
    this.anselm.team = 'human'; this.anselm.guard = [this.anselm.x, this.anselm.y];
    this.msg('De kerk is vrij! Broeder Anselm: "God zegene u, heer Bommel. Breng mij naar Wyler."', '#ffe2a0');
    this.tip('In de kerk kun je nu priesters trainen. Priesters genezen gewonde troepen vanzelf.');
    g.friendArrives('professor', [CHURCH[0] + 4, CHURCH[1] + 3], null);
    this.msg('The Wizard of Oss: "Zoals ik al zei: zonder magie kom je hier niet levend weg."', '#c8b0ff');
    // de korte weg langs het meer wordt geblokkeerd
    const blockers = [...this.units('grunt', 'orc', [[89, 37], [90, 38], [88, 39], [91, 36]]), ...this.units('shaman', 'orc', [[90, 40]])];
    this.units('grunt', 'orc', [[62, 37], [63, 36], [61, 38]]);
    this.units('spear', 'orc', [[62, 35], [63, 39]]);
    for (const u of blockers) u.guard = [u.x, u.y];
    this.chaseT = MISSION3.chaseFirst;
    this.later(3, 'tipBlock');
  }
  tipBlock() { this.msg('Verkenners melden: de orks blokkeren de oostelijke route langs het meer.', '#ff9070'); this.g.pings.push({ x: 90, y: 38, t: this.g.time }); }
  lost() { return super.lost() || (this.anselm && !this.anselm.alive); }
}

// ======================================================================
// Missie 4: Nacht over de Ooijpolder
// ======================================================================
export class OoijScript extends Script {
  constructor() {
    super('Missie 4: Nacht over de Ooijpolder', { x0: 36, y0: 0, x1: 95, y1: 59 }, { build: [], units: [], abilities: ['heilig'] });
    this.phase = 'cross'; this.holdT = 0; this.dawn = false; this.alarms = {}; this.patrols = [];
    this.objectives = [
      { text: g => `Bereik de veersteiger met 3 units (${this.atDock()}/3)`, done: () => this.phase !== 'cross' },
      { text: g => this.dawn ? 'Versla Huilbek de Wolvenkoning' : 'Versla Huilbek de Wolvenkoning (komt bij zonsopgang)', done: g => this.dawn && !g.units.some(u => u.alive && u.kind === 'huilbek') },
      { text: () => `Houd de steiger vast tot zonsopgang${this.phase === 'hold' ? ` (${Math.max(0, Math.ceil(MISSION4.hold - this.holdT))} s)` : ''}`, done: () => this.phase === 'done' },
    ];
  }
  get musicMood() { return this.phase === 'cross' && !this.dawn ? 'sneak' : null; }
  get status() { return this.phase === 'cross' ? 'nacht' : this.dawn ? 'zonsopgang · houd stand' : `zon op over ${Math.max(0, Math.ceil(MISSION4.dawnAt - this.holdT))} s`; }
  atDock() { const d = this.dockAt; return d ? this.humans().filter(u => this.near(u, d[0], d[1], 4)).length : 0; }

  setup(g) {
    const M = MISSION4;
    g.darkness = 1; g.sightMul = M.nightSight; g.wolfDmgMul = M.nightWolfDmg;
    g.hero = this.units('hero', 'human', [[88, 56]])[0];
    this.units('knekkenbreut', 'human', [[87, 57]]); this.units('professor', 'human', [[89, 57]]); this.units('koen', 'human', [[90, 55]]);
    this.units('knight', 'human', [[91, 56], [91, 57], [92, 55], [92, 57]]);
    this.units('footman', 'human', [[86, 55], [86, 56], [85, 57]]);
    this.units('archer', 'human', [[88, 58], [87, 58], [89, 58]]);
    this.units('priest', 'human', [[90, 58]]);
    this.units('halberd', 'human', [[85, 56], [84, 57]]);
    for (const u of g.units) u.noFood = true;
    const dock = this.place('dock', 'neutral', 50, 6);
    this.dockAt = [dock.tx + 1, dock.ty + 2.5];
    g.explore(dock.tx - 2, dock.ty - 2, dock.tx + 4, dock.ty + 5);
    // wachtposten met vuurkorven
    for (const [x, y] of [[69, 17], [58, 13], [62, 27], [48, 18], [83, 25]]) {
      const b = this.place('orctower', 'orc', x, y); if (b) b.brazier = true;
      this.units('spear', 'orc', [[x + 2, y + 2], [x - 1, y + 2], [x + 2, y - 1]]);
      this.units('grunt', 'orc', [[x + 3, y]]);
    }
    // wolfrijders op patrouille
    const P = [[[66, 30], [66, 16], [80, 15], [88, 24]], [[58, 20], [46, 14], [55, 9], [62, 16]], [[84, 44], [70, 46], [62, 36], [72, 42]], [[44, 26], [52, 24], [58, 30]]];
    this.patrols = P.map((pts, i) => ({ pts, i: 0, units: this.units('wolf', 'orc', [pts[0], [pts[0][0] + 1, pts[0][1]], [pts[0][0], pts[0][1] + 1]]) }));
  }

  tick(dt) {
    const g = this.g, M = MISSION4;
    this.once('start', () => {
      this.msg('Het is nacht. Je ziet minder ver, en de wolfrijders van de orks zijn in het donker sterker.');
      this.tip('Blijf uit het licht van de vuurkorven: een wachtpost die je ziet, slaat alarm.');
      g.pings.push({ x: this.dockAt[0], y: this.dockAt[1], t: g.time, color: '#ffe080' });
    });
    // alarm bij de vuurkorven
    for (const b of g.buildings) {
      if (!b.alive || !b.brazier) continue;
      const seen = this.humans().find(u => this.near(u, b.tx + 1, b.ty + 1, 7));
      if (seen && !(this.alarms[b.id] > this.t)) {
        this.alarms[b.id] = this.t + 30;
        this.msg('Een ork-wachtpost heeft je gezien en slaat alarm!', '#ff7060'); g.sfx('alert');
        for (const p of this.patrols) for (const u of p.units) if (u.alive && this.near(u, b.tx, b.ty, 26)) { u.order = { type: 'attack', target: seen }; u.path = null; }
      }
    }
    if (this.phase === 'cross') {
      if (this.atDock() >= M.needAtDock) {
        this.phase = 'hold';
        this.msg('De veersteiger is van ons! Houd hem vast tot de zon opkomt.', '#a0ff90'); g.sfx('done');
      }
    } else if (this.phase === 'hold') {
      this.holdT += dt;
      if (!this.dawn && this.holdT >= M.dawnAt) this.sunrise();
      if (this.holdT >= M.hold && this.atDock() > 0) this.phase = 'done';
    }
    if (this.dawn) { g.darkness = Math.max(0, g.darkness - dt / 10); g.sightMul = M.nightSight + (1 - M.nightSight) * (1 - g.darkness); }
  }

  sunrise() {
    const g = this.g, M = MISSION4;
    this.dawn = true; g.wolfDmgMul = 1; g.orcDmgMul = M.dawnOrcDmg;
    this.msg('De zon komt op! De orks zijn verblind en zwakker, maar nu zien ze je ook.', '#ffe2a0');
    this.msg('Alles wat ze hebben, komt op de steiger af!', '#ff7060'); g.sfx('alert');
    const dock = { x: this.dockAt[0] * TILE, y: this.dockAt[1] * TILE, alive: true };
    for (const u of this.orcs()) { this.attackers.add(u); g.commandMove([u], Math.floor(this.dockAt[0]), Math.floor(this.dockAt[1]) + 1, true); }
    this.wave(['grunt', 'grunt', 'berserker', 'spear', 'spear', 'wolf', 'wolf', 'shaman', 'huilbek'], 38, 16);
    this.later(45, 'secondWave');
    this.patrols = [];
  }
  secondWave() {
    if (this.phase !== 'hold') return;
    this.wave(['grunt', 'troll', 'berserker', 'wolf', 'spear'], 40, 9);
    this.msg('Nog meer orks langs de Waal!', '#ff7060'); this.g.sfx('alert');
  }
  focus() { return this.dawn ? this.humans().find(u => this.near(u, this.dockAt[0], this.dockAt[1], 8)) || null : null; }

  think() {
    for (const p of this.patrols) {
      const alive = p.units.filter(u => u.alive);
      if (!alive.length) continue;
      if (alive.every(u => !u.order)) { p.i = (p.i + 1) % p.pts.length; this.g.commandMove(alive, p.pts[p.i][0], p.pts[p.i][1], true); }
    }
  }
  lost() {
    const n = this.humans().length;
    return n === 0 || (this.phase === 'cross' && n < MISSION4.needAtDock);
  }
}

// ======================================================================
// Missie 5: De Waalbrug
// ======================================================================
const HEAD = [21, 9];
export class WaalbrugScript extends Script {
  constructor() {
    super('Missie 5: De Waalbrug', { x0: 14, y0: 0, x1: 69, y1: 55 },
      { build: ['farm', 'barracks', 'lumbermill', 'blacksmith', 'tower'], units: ['peasant', 'footman', 'archer', 'knight', 'catapult', 'crossbow', 'halberd'], abilities: ['heilig', 'kruitvat'] });
    this.reinfT = 0; this.reinfN = 0; this.chosen = null; this.towers = [];
    this.objectives = [
      { text: () => `Vernietig de ork-wachttorens bij de brug (${this.towers.filter(b => b.alive).length} over)`, done: () => this.towers.every(b => !b.alive) },
      { text: () => 'Versla Brugwachter IJzerbuik', done: g => !g.units.some(u => u.alive && u.kind === 'ijzerbuik') },
      { text: () => 'Verover het bruggenhoofd (geen orks meer bij de brug)', done: () => this.flags.head },
      { text: () => 'Kies wat er met de brug gebeurt', done: () => !!this.chosen },
    ];
  }
  get status() { return this.towers.some(b => b.alive) ? `versterking over ${Math.max(0, Math.ceil(this.reinfT))} s` : 'brug afgesneden'; }

  setup(g) {
    const M = MISSION5;
    g.players.human.gold = M.start.gold; g.players.human.wood = M.start.wood;
    g.townhall = this.place('townhall', 'human', 52, 49);
    this.place('goldmine', 'neutral', 60, 47); this.place('farm', 'human', 46, 52); this.place('farm', 'human', 48, 46);
    this.place('barracks', 'human', 57, 52);
    const th = g.townhall;
    this.units('peasant', 'human', [[th.tx - 1, th.ty + 4], [th.tx, th.ty + 5], [th.tx + 2, th.ty + 5], [th.tx + 4, th.ty + 4], [th.tx - 2, th.ty + 2]]);
    this.units('footman', 'human', [[50, 44], [51, 44], [52, 44], [53, 44]]);
    this.units('archer', 'human', [[50, 43], [52, 43], [54, 43]]);
    this.units('knight', 'human', [[56, 44], [57, 45]]);
    this.units('catapult', 'human', [[54, 46]]);
    g.hero = this.units('hero', 'human', [[48, 43]])[0];
    this.units('knekkenbreut', 'human', [[47, 44]]); this.units('professor', 'human', [[49, 45]]); this.units('koen', 'human', [[57, 43]]); this.units('arend', 'human', [[46, 42]]);
    // het bruggenhoofd
    this.towers = [this.place('orctower', 'orc', 16, 8), this.place('orctower', 'orc', 25, 8)].filter(Boolean);
    for (const b of this.towers) { b.maxHp = b.hp = M.towerHp; }
    this.place('orcbarracks', 'orc', 27, 15); this.place('pigfarm', 'orc', 31, 14);
    this.units('grunt', 'orc', [[20, 10], [22, 10], [21, 9], [19, 9], [23, 9], [24, 9]]);
    this.units('spear', 'orc', [[18, 10], [25, 10], [24, 11], [17, 11]]);
    this.units('shaman', 'orc', [[21, 11]]);
    this.units('ijzerbuik', 'orc', [[21, 10]]);
    this.units('grunt', 'orc', [[36, 27], [36, 28]]);
    this.reinfT = M.reinforceFirst; this.garT = M.garrisonEvery;
    for (let y = 44; y < 56; y++) for (let x = 44; x < 64; x++) g.explored[idx(x, y)] = 1;
  }

  tick(dt) {
    const g = this.g, M = MISSION5;
    this.once('start', () => {
      this.msg('Het bruggenhoofd ligt tussen de Waal en de stadsmuur. Zolang de torens staan, komen er orks over de brug.');
      this.tip('Een blijde schiet ver en doet veel schade aan gebouwen. Boeren kunnen een kruitvat neerzetten (Q).');
      g.pings.push({ x: HEAD[0], y: HEAD[1], t: g.time, color: '#ffe080' });
      this.later(M.wilboAt, 'wilbo');
      this.later(20, 'tipRiver');
    });
    if (this.towers.some(b => b.alive)) {
      this.reinfT -= dt;
      if (this.reinfT <= 0) {
        this.reinfT = M.reinforceEvery;
        const n = M.reinforceStart + Math.floor(this.reinfN++ / 2);
        this.wave(Array.from({ length: n }, (_, i) => i % 4 === 3 ? 'wolf' : i % 3 === 2 ? 'spear' : i % 2 ? 'berserker' : 'grunt').concat(this.reinfN % 3 === 2 ? ['troll'] : []), 20, 1, this.nearestHuman(21, 6, false));
        if (this.reinfN % 3 === 2) { this.wave(['ram'], 20, 3, this.nearestHuman(21, 6, true)); this.msg('Er rijdt een stormram over de brug, recht op je gebouwen af!', '#ff7060'); }
        this.msg('Er trekt ork-versterking over de Waalbrug!', '#ff9070'); g.sfx('alert');
      }
    }
    // de ork-kazerne in de stad stuurt steeds verdedigers naar het bruggenhoofd
    const bar = g.buildings.find(b => b.alive && b.kind === 'orcbarracks');
    if (bar) {
      this.garT -= dt;
      if (this.garT <= 0) {
        this.garT = M.garrisonEvery;
        const grp = ['grunt', 'spear'].map(k => g.addUnit(k, 'orc', bar.tx + 1, bar.ty + 3));
        g.commandMove(grp, HEAD[0], HEAD[1] + 1, true); for (const u of grp) u.guard = [HEAD[0] * TILE, (HEAD[1] + 1) * TILE];
      }
    }
    if (this.towers.every(b => !b.alive)) this.once('towers', () => {
      this.msg('Beide torens zijn neer! Er komt geen versterking meer over de brug.', '#a0ff90');
      if (g.buildings.some(b => b.alive && b.kind === 'orcbarracks')) this.tip('De ork-kazerne in de stad blijft verdedigers sturen. Sloop hem om het bruggenhoofd te houden.');
    });
    if (!this.flags.head && this.towers.every(b => !b.alive)) {
      const ours = this.humans().some(u => this.near(u, HEAD[0], HEAD[1], 4));
      const theirs = this.orcs().some(u => this.near(u, HEAD[0], HEAD[1], 7));
      if (ours && !theirs) { this.flags.head = true; this.askBridge(); }
    }
  }
  focus() { return this.humans().filter(u => this.near(u, HEAD[0], HEAD[1], 22)).sort((a, b) => Math.hypot(a.tx - HEAD[0], a.ty - HEAD[1]) - Math.hypot(b.tx - HEAD[0], b.ty - HEAD[1]))[0] || null; }
  tipRiver() { this.tip('Tip: langs de rivier kom je buiten de stadsmuren om bij het bruggenhoofd. Door de stad loop je in de val.'); }
  wilbo() {
    this.g.friendArrives('wilbo', [68, 40], [52, 44]);
    this.msg('Wilbo: "Schatten, ik heb kamelen meegenomen. En zonnebrand. Wie heeft er dorst?"', '#ff9ac8');
  }
  askBridge() {
    this.g.choice = {
      title: 'Wat doen we met de Waalbrug?', text: 'Het bruggenhoofd is van ons. Deze keuze bepaalt hoe het beleg van Nijmegen verloopt.',
      options: [
        { id: 'bezet', label: 'Bezetten', desc: ['De brug blijft staan.', 'Maar Gorbak stuurt in het beleg', 'nog één grote horde over de Waal.'] },
        { id: 'opgeblazen', label: 'Opblazen', desc: ['Geen orks meer over de brug.', 'In het beleg krijgen de orks', 'minder aanvoer, en de brug is weg.'] },
      ],
    };
  }
  choose(id) {
    const g = this.g;
    this.chosen = id; saveChoice('bridge', id);
    if (id === 'opgeblazen') {
      for (let y = 0; y < 12; y++) for (let x = 19; x <= 23; x++) if (g.map.terrain[idx(x, y)] === T.BRIDGE) g.map.terrain[idx(x, y)] = T.WATER;
      g.map.renderMinimap(); g.mapDirty = true;
      for (let i = 0; i < 40; i++) g.particles.push({ kind: i % 2 ? 'flame' : 'smoke', x: (19 + Math.random() * 5) * TILE, y: (1 + Math.random() * 9) * TILE, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 30, life: 0.8 + Math.random() });
      for (const u of g.units) if (u.alive && g.map.terrain[idx(u.tx, u.ty)] === T.WATER) u.alive = false;
      g.sfx('collapse');
      this.msg('BOEM! De Waalbrug stort in de rivier. Gorbak krijgt geen versterking meer.', '#ffe2a0');
    } else {
      this.msg('Koen: "We houden de brug. Een echte leider laat niets kapotmaken wat hij nog nodig heeft."', '#90e0a0');
    }
  }
}

// ======================================================================
// Vriendenmissie: De karavaan uit Dubai (Wilbo)
// Een kolonne lastkamelen trekt van het Heumensoord over de oude weg naar Wyler.
// De karavaan rijdt alleen als er een begeleider in de buurt is en er geen orks vlakbij zijn.
// ======================================================================
const ROUTE = [[5, 92], [13, 90], [21, 86], [28, 80], [34, 74], [41, 74], [48, 77], [56, 80], [65, 79], [72, 78], [77, 77]];
const AMBUSH = { 2: 'ambushWolves', 3: 'roadblockWarn', 5: 'bossComes', 8: 'lastAmbush' };
// plekken buiten de bossen waar rovers vandaan kunnen komen
const RAID_FROM = [[30, 90], [30, 62], [44, 66], [24, 58], [50, 60], [62, 68], [66, 88], [10, 60], [40, 86]];
export class KaravaanScript extends Script {
  constructor() {
    super('Wilbo: De karavaan uit Dubai', { x0: 0, y0: 46, x1: 95, y1: 95 },
      { build: [], units: [], abilities: ['heilig'] });
    this.wp = 1; this.mode = 'go'; this.arrived = []; this.bossOut = false; this.raidT = KARAVAAN.raidFirst; this.haltMsgT = 0; this.moveT = 0;
    this.camStart = [8, 89];
    const total = KARAVAAN.carts;
    this.objectives = [
      { text: g => `Breng de karavaan naar Wyler (${this.arrived.length} aangekomen, ${this.alive().length} van ${total} nog over)`, done: () => this.alive().length >= KARAVAAN.need && this.alive().every(c => this.arrived.includes(c.id)) },
      { text: () => this.bossOut ? 'Versla Grijpgraag de Struikrover' : 'Versla Grijpgraag de Struikrover (die loert ergens langs de weg)', done: g => this.bossOut && !g.units.some(u => u.alive && u.kind === 'grijpgraag') },
    ];
  }
  alive() { return (this.carts || []).filter(c => c.alive); }
  get status() {
    const n = this.alive().length;
    const s = this.mode === 'done' ? 'aangekomen in Wyler' : this.mode === 'danger' ? 'karavaan staat stil' : this.mode === 'wait' ? 'wacht op escorte' : 'karavaan rijdt';
    return `${s} · ${n}/${KARAVAAN.carts} kamelen`;
  }

  setup(g) {
    g.players.human.gold = 0; g.players.human.wood = 0;
    // de oude karrenweg door het Heumensoord
    this.clearPath(ROUTE.slice(0, 5), 1.6);
    for (let i = 0; i < 5; i++) { const [ax, ay] = ROUTE[i], [bx, by] = ROUTE[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let k = 0; k <= n; k++) { const x = Math.round(ax + (bx - ax) * k / n), y = Math.round(ay + (by - ay) * k / n);
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) if (g.map.terrain[idx(x + dx, y + dy)] === T.GRASS) g.map.terrain[idx(x + dx, y + dy)] = T.DIRT; } }
    g.map.renderMinimap();
    g.townhall = g.addBuilding('townhall', 'human', 76, 72, true);
    this.place('farm', 'human', 82, 78); this.place('farm', 'human', 80, 81);
    g.hero = this.units('wilbo', 'human', [[8, 91]])[0];
    this.wilbo = g.hero;
    // in zijn eigen missie draagt Wilbo zijn beste Dubai-harnas
    this.wilbo.maxHp = this.wilbo.hp = Math.round(this.wilbo.maxHp * KARAVAAN.wilboHp);
    this.units('camel', 'human', [[9, 89], [10, 90], [7, 89], [10, 92]]);
    this.units('footman', 'human', [[6, 90], [7, 92], [11, 91]]);
    this.units('crossbow', 'human', [[5, 90], [6, 93]]);
    this.units('halberd', 'human', [[9, 93]]);
    this.units('priest', 'human', [[4, 91], [3, 90]]);
    this.carts = this.units('karavaan', 'human', [[5, 92], [3, 93], [2, 91], [1, 93]].slice(0, KARAVAAN.carts));
    for (const u of g.units) if (u.team === 'human') u.noFood = true;
    // spiesen aan de bosrand
    this.units('spear', 'orc', [[17, 92], [19, 91], [24, 90]]);
    // de wegversperring bij de kruising, met een toren
    this.place('orctower', 'orc', 37, 69);
    this.units('grunt', 'orc', [[35, 71], [37, 73], [39, 72], [36, 75]]);
    this.units('spear', 'orc', [[38, 70], [34, 70]]);
    this.units('shaman', 'orc', [[39, 69]]);
    // het rovershol ten noorden van de weg: zolang het staat, komen er rovers
    this.camp = this.place('orcbarracks', 'orc', 47, 66); this.place('pigfarm', 'orc', 52, 65);
    this.units('grunt', 'orc', [[46, 70], [49, 70], [51, 69]]);
    this.units('spear', 'orc', [[45, 68], [53, 68]]);
    this.units('wolf', 'orc', [[50, 71]]);
    this.campT = KARAVAAN.campFirst;
    // losse wachtposten verderop
    this.units('grunt', 'orc', [[60, 74], [61, 75]]);
    this.units('wolf', 'orc', [[64, 85], [66, 86]]);
    g.explore(0, 86, 12, 95);
    g.explore(72, 68, 84, 82);
  }

  tick(dt) {
    const g = this.g, K = KARAVAAN;
    this.once('start', () => {
      this.msg('Wilbo: "Schatten, deze kamelen dragen goud, dadels en tapijten uit Dubai!"', '#ffd0e8');
      this.msg('Breng de karavaan over de oude weg naar Wyler. De kamelen lopen alleen als er iemand van jou bij is.');
      this.tip('Zijn er orks vlakbij, dan blijft de karavaan staan. Ruim de weg eerst op, dan sjokken ze verder.');
      this.tip('Wilbo kan met Q kamelenruiters laten komen.');
      g.pings.push({ x: ROUTE[ROUTE.length - 1][0], y: ROUTE[ROUTE.length - 1][1], t: g.time, color: '#ffe080' });
    });
    // rovers die op de karavaan afkomen, en uit het rovershol zolang dat staat
    if (this.mode !== 'done') {
      this.raidT -= dt;
      if (this.raidT <= 0) { this.raidT = K.raidEvery; this.raid(); }
      if (this.camp && this.camp.alive && this.wp >= 4) {
        this.campT -= dt;
        if (this.campT <= 0) { this.campT = K.campEvery; this.campRaid(); }
      } else if (this.camp && !this.camp.alive) this.once('campDown', () => this.msg('Het rovershol is platgebrand! Daar komen geen rovers meer vandaan.', '#a0ff90'));
    }
    if (this.wilbo && !this.wilbo.alive && this.reviveAt == null) { this.reviveAt = this.t + KARAVAAN.revive; this.msg(`Wilbo is van zijn kameel gevallen! Over ${KARAVAAN.revive} seconden staat hij weer op.`, '#ff9070'); }
    if (this.reviveAt != null && this.t >= this.reviveAt) this.reviveWilbo();
    this.moveT -= dt; if (this.moveT > 0) return; this.moveT = 0.5;
    const carts = this.alive(); if (!carts.length) return;
    // aangekomen in Wyler?
    const end = ROUTE[ROUTE.length - 1];
    for (const c of carts) if (!this.arrived.includes(c.id) && this.wp >= ROUTE.length - 1 && this.near(c, end[0], end[1], 5)) { this.arrived.push(c.id); g.floaters.push({ x: c.x, y: c.y, text: 'Aangekomen!', color: '#ffe080', life: 1.6 }); g.sfx('done'); }
    const moving = carts.filter(c => !this.arrived.includes(c.id));
    if (!moving.length) { this.mode = 'done'; return; }
    const orcs = this.orcs().filter(u => !u.hidden);
    const towers = g.buildings.filter(b => b.alive && b.team === 'orc' && b.kind === 'orctower');
    const danger = orcs.some(o => moving.some(c => Math.hypot(o.x - c.x, o.y - c.y) / TILE < K.danger))
      || towers.some(b => moving.some(c => Math.hypot(b.tx + 1 - c.x / TILE, b.ty + 1 - c.y / TILE) < K.danger + 2));
    const lead = moving.reduce((a, c) => Math.hypot(c.x / TILE - ROUTE[this.wp][0], c.y / TILE - ROUTE[this.wp][1]) < Math.hypot(a.x / TILE - ROUTE[this.wp][0], a.y / TILE - ROUTE[this.wp][1]) ? c : a);
    const cx = moving.reduce((s, c) => s + c.x, 0) / moving.length / TILE, cy = moving.reduce((s, c) => s + c.y, 0) / moving.length / TILE;
    const escorted = this.humans().some(u => u.kind !== 'karavaan' && Math.hypot(u.x / TILE - cx, u.y / TILE - cy) < K.escort);
    const mode = danger ? 'danger' : escorted ? 'go' : 'wait';
    if (mode !== this.mode) {
      if (mode !== 'go') g.commandStop(moving);
      if (this.t > this.haltMsgT) {
        this.haltMsgT = this.t + 12;
        if (mode === 'danger') { this.msg('De karavaan staat stil: er zijn orks in de buurt!', '#ff9070'); g.pings.push({ x: cx, y: cy, t: g.time, color: '#ff7050' }); }
        else if (mode === 'wait') { this.msg('De kamelen weigeren verder te lopen zonder begeleiding.', '#ffb080'); g.pings.push({ x: cx, y: cy, t: g.time, color: '#ffe080' }); }
      }
      this.mode = mode;
    }
    if (mode !== 'go') return;
    // volgende punt van de route
    const [wx, wy] = ROUTE[this.wp];
    if (this.wp < ROUTE.length - 1 && Math.hypot(lead.x / TILE - wx, lead.y / TILE - wy) < 2.5) {
      this.wp++;
      if (AMBUSH[this.wp - 1]) this[AMBUSH[this.wp - 1]]();
    }
    const [tx, ty] = ROUTE[this.wp];
    const idle = moving.filter(c => !c.order || c.order.type !== 'move' || c.goalWp !== this.wp);
    if (idle.length) { g.commandMove(idle, tx, ty); for (const c of idle) c.goalWp = this.wp; }
  }

  // de rovers gaan altijd op de kamelen af
  focus() { const c = this.alive().filter(c => !this.arrived.includes(c.id)); return c.length ? c[Math.floor(Math.random() * c.length)] : null; }
  raid() {
    const c = this.focus(); if (!c) return;
    const d = p => Math.hypot(p[0] - c.tx, p[1] - c.ty);
    const [x, y] = RAID_FROM.filter(p => d(p) >= 10 && d(p) <= 24).sort(() => Math.random() - 0.5)[0] || RAID_FROM.filter(p => d(p) >= 10).sort((a, b) => d(a) - d(b))[0];
    const kinds = this.t > 300 ? ['wolf', 'wolf', 'berserker', 'grunt'] : ['wolf', 'grunt', 'grunt'];
    this.wave(kinds, x, y, c);
    this.msg('Rovers uit het noorden hebben de karavaan gezien!', '#ff9070'); this.g.sfx('alert');
  }
  campRaid() {
    const c = this.focus(); if (!c) return;
    const n = this.campN = (this.campN || 0) + 1;
    this.wave(n % 3 === 0 ? ['wolf', 'berserker', 'grunt', 'spear'] : n % 2 ? ['grunt', 'wolf', 'spear'] : ['berserker', 'grunt', 'grunt'], this.camp.tx + 1, this.camp.ty + 4, c);
    if (n === 1) { this.msg('Uit het rovershol ten noorden van de weg komen rovers! Steek het in brand, anders blijven ze komen.', '#ff9070'); this.g.pings.push({ x: this.camp.tx + 1, y: this.camp.ty + 1, t: this.g.time, color: '#ff7050' }); }
    this.g.sfx('alert');
  }
  ambushWolves() {
    const c = this.focus();
    this.wave(['wolf', 'wolf', 'berserker', 'berserker', 'grunt'], 30, 88, c);
    this.msg('Hinderlaag! Orks springen tussen de bomen van het Heumensoord vandaan!', '#ff7060'); this.g.sfx('alert');
  }
  roadblockWarn() {
    this.msg('Wilbo: "Lieverd, daar bij die kruising staat een wachttoren. Die moet echt even weg."', '#ffd0e8');
    this.g.pings.push({ x: 37, y: 70, t: this.g.time, color: '#ff7050' });
  }
  bossComes() {
    const g = this.g; this.bossOut = true;
    const c = this.focus();
    this.wave(['grijpgraag', 'wolf', 'grunt', 'berserker'], 50, 58, c);
    this.msg('Grijpgraag de Struikrover: "Kamelen vol goud? Die zijn van MIJ!"', '#ff7060'); g.sfx('alert');
    g.pings.push({ x: 51, y: 59, t: g.time, color: '#ff7050' });
    this.tip('Grijpgraag gaat eerst op Wilbo af. Houd hem achter je soldaten; priesters genezen hem.');
  }
  lastAmbush() {
    this.wave(['troll', 'berserker', 'berserker', 'wolf', 'grunt'], 66, 88, this.focus());
    this.msg('Nog één hinderlaag vlak voor Wyler: een bergtrol!', '#ff7060'); this.g.sfx('alert');
    this.later(6, 'bommelComes');
  }
  bommelComes() { this.g.friendArrives('bommel', [80, 76], [62, 80]); this.msg('Heer Bommel: "Wilbo, ouwe gek! Ik kom je halen!"', '#ffe2a0'); }

  lost() { return this.alive().length < KARAVAAN.need; }
  // Wilbo valt niet echt: hij krabbelt na een tijdje weer overeind bij de karavaan
  reviveWilbo() {
    const g = this.g, c = this.alive()[0] || g.townhall; if (!c) return;
    const w = g.addUnit('wilbo', 'human', Math.floor(c.x / TILE), Math.floor(c.y / TILE) - 1);
    w.maxHp = Math.round(w.maxHp * KARAVAAN.wilboHp); w.hp = Math.round(w.maxHp / 2); w.noFood = true; w.guard = [w.x, w.y];
    this.wilbo = w; g.hero = w; this.reviveAt = null;
    g.particles.push({ kind: 'ring', x: w.x, y: w.y, r: 26, life: 0.8, max: 0.8, color: '#ff9ac8' });
    this.msg('Wilbo krabbelt weer overeind: "Ik leef nog, schat! Alleen mijn sjaal is gescheurd."', '#ffd0e8');
  }
  onWin() { this.msg('Wilbo: "Wat een reis, schatten! Deze kamelen rijden voortaan met ons mee."', '#ffd0e8'); }
}

// ======================================================================
// Vriendenmissie: De schoenendief (Knekkenbreut)
// Sluipvoet heeft Knekkenbreuts schoenen gestolen. Hij rent van schuilplek naar schuilplek
// en laat onderweg zes paar vallen. Bij zijn kamp in de Ooijpolder kan hij niet verder.
// ======================================================================
const HIDE = [[71, 60], [56, 47], [84, 47], [64, 17]];
const SHOES = [
  { at: [88, 61], name: 'de wandelschoenen voor de Vierdaagse' },
  { at: [62, 63], name: 'de suède pantoffels' },
  { at: [46, 53], name: 'de Nijmeegse klompen' },
  { at: [68, 44], name: 'de dansschoenen van de kermis' },
  { at: [91, 27], name: 'de rode instappers' },
  { at: [50, 22], name: 'de laarzen met de ijzeren neus' },
];
const TAUNTS = [
  'Sluipvoet: "Hihi! Mooie schoentjes, dikke! Kom ze maar halen!"',
  'Sluipvoet: "Te langzaam! Met zúlke schoenen zou ik ook rennen!"',
  'Sluipvoet: "Nog één paar laten vallen... oeps!"',
];
export class SchoenendiefScript extends Script {
  constructor() {
    super('Knekkenbreut: De schoenendief', { x0: 40, y0: 8, x1: 95, y1: 83 },
      { build: [], units: ['footman'], abilities: [] });
    this.h = 0; this.found = []; this.sniffed = []; this.reviveAt = null; this.campT = SCHOENENDIEF.campFirst; this.camStart = [74, 66];
    this.objectives = [
      { text: () => `Vind de verloren schoenen (${this.found.length}/${SCHOENENDIEF.pairs})`, done: () => this.found.length >= SCHOENENDIEF.pairs },
      { text: () => this.h >= HIDE.length - 1 ? 'Versla Sluipvoet de Schoenendief bij zijn kamp' : 'Versla Sluipvoet de Schoenendief (hij rent weg als je dichtbij komt)', done: () => this.thief && !this.thief.alive },
    ];
  }
  get status() {
    const n = this.found.length, P = SCHOENENDIEF.pairs;
    if (this.reviveAt != null) return `Knekkenbreut staat op over ${Math.max(0, Math.ceil(this.reviveAt - this.t))} s`;
    return `${n}/${P} paar · ${this.thief && this.thief.alive ? (this.h >= HIDE.length - 1 ? 'dief zit klem' : 'dief op de vlucht') : 'dief verslagen'}`;
  }

  setup(g) {
    const S = SCHOENENDIEF;
    g.players.human.gold = S.start.gold; g.players.human.wood = S.start.wood;
    this.wylerBase(['barracks']);
    this.kn = this.units('knekkenbreut', 'human', [[74, 68]])[0]; g.hero = this.kn;
    this.units('footman', 'human', [[72, 70], [73, 71], [71, 71], [72, 72], [70, 70], [74, 72]]);
    this.units('archer', 'human', [[75, 70], [76, 69], [77, 70]]);
    for (const u of g.units) if (u.team === 'human') u.noFood = true;
    // de dief zelf, die er net vandoor gaat
    this.thief = this.units('sluipvoet', 'orc', [[71, 64]])[0];
    const post = (n, list) => { for (const u of list) u.post = n; };
    // schuilplek 1: bij de weg
    post(0, this.units('grunt', 'orc', [[69, 58], [72, 57], [73, 60]]));
    // schuilplek 2: een open plek in het bos van de Duivelsberg
    this.clearCircle(HIDE[1][0], HIDE[1][1], 3.5); this.clearPath([HIDE[1], [61, 52], [66, 56]], 1.2);
    post(1, this.units('spear', 'orc', [[54, 46], [57, 45]]));
    post(1, this.units('grunt', 'orc', [[55, 49], [58, 48]]));
    // schuilplek 3: aan de oostkant van het meer, met een uitkijktoren
    this.place('orctower', 'orc', 86, 44);
    post(2, this.units('wolf', 'orc', [[83, 49]]));
    post(2, this.units('berserker', 'orc', [[82, 46], [87, 48]]));
    // het kamp van Sluipvoet in de Ooijpolder
    this.camp = this.place('orcbarracks', 'orc', 60, 13); this.place('pigfarm', 'orc', 67, 12);
    this.units('grunt', 'orc', [[62, 19], [65, 20], [67, 18]]);
    this.units('spear', 'orc', [[61, 16], [68, 15]]);
    // wolven die door de polder zwerven
    this.units('wolf', 'orc', [[76, 24], [77, 25]]);
    // de schoenen
    this.shoes = SHOES.map((s, i) => { const u = this.units('schoenen', 'neutral', [s.at])[0]; u.pair = i; return u; });
    for (const sp of SHOES) this.clearCircle(sp.at[0] + 0.5, sp.at[1] + 0.5, 1.4);
    g.map.renderMinimap();
  }

  tick(dt) {
    const g = this.g, S = SCHOENENDIEF;
    this.once('start', () => {
      this.msg('Heer Knekkenbreut: "MIJN SCHOENEN! Alle negentien paar! Die gluiperd van een Sluipvoet!"', '#b8e8a0');
      this.msg('Sluipvoet rent ervandoor en laat onderweg schoenen vallen. Vind ze allemaal en pak de dief.');
      this.tip('Loop met een unit over een paar schoenen om het op te rapen. Komt Knekkenbreut in de buurt, dan ruikt hij ze.');
      this.tip('Knekkenbreut kan met Q zijn gevechtsschoenen aantrekken: dan rent hij zelfs Sluipvoet bij.');
      this.flee();
    });
    this.watchHero();
    const th = this.thief;
    // het kamp stuurt orks zodra Sluipvoet er zit
    if (this.h >= HIDE.length - 1 && this.camp && this.camp.alive && th && th.alive) {
      this.campT -= dt;
      if (this.campT <= 0) { this.campT = S.campEvery; const t = this.nearestHuman(this.camp.tx, this.camp.ty, false); this.campN = (this.campN || 0) + 1; this.wave(this.campN % 2 ? ['grunt', 'spear'] : ['grunt', 'berserker'], this.camp.tx + 1, this.camp.ty + 4, t); this.msg('Uit het kamp van Sluipvoet komen nieuwe orks!', '#ff9070'); g.sfx('alert'); }
    }
    this.thinkT2 = (this.thinkT2 || 0) - dt; if (this.thinkT2 > 0) return; this.thinkT2 = 0.4;
    // schoenen oprapen, of ruiken
    for (const sh of this.shoes) {
      if (!sh.alive) continue;
      let near = Infinity, who = null;
      for (const u of this.humans()) { const d = Math.hypot(u.x - sh.x, u.y - sh.y) / TILE; if (d < near) { near = d; who = u; } }
      if (near <= 1.6) this.pickUp(sh, who);
      else if (!this.sniffed.includes(sh.pair) && this.kn.alive && Math.hypot(this.kn.x - sh.x, this.kn.y - sh.y) / TILE < 9) {
        this.sniffed.push(sh.pair); g.explore(Math.floor(sh.x / TILE) - 1, Math.floor(sh.y / TILE) - 1, Math.floor(sh.x / TILE) + 1, Math.floor(sh.y / TILE) + 1);
        g.floaters.push({ x: sh.x, y: sh.y - 10, text: 'snuif snuif...', color: '#b8e8a0', life: 1.8 });
        g.pings.push({ x: sh.x / TILE, y: sh.y / TILE, t: g.time, color: '#b8e8a0' });
        this.msg('Knekkenbreut: "Ik ruik leer! Daar liggen schoenen van mij!"', '#b8e8a0');
      }
    }
    // Sluipvoet rent naar de volgende schuilplek als je te dichtbij komt
    if (th && th.alive) {
      const at = HIDE[this.h], home = Math.hypot(th.x / TILE - at[0], th.y / TILE - at[1]) < 2.5;
      if (th.fleeing && home) {
        th.fleeing = false; th.sneak = false; th.guard = [th.x, th.y];
        // even op adem komen met een gestolen boterham
        if (th.hp < th.maxHp * 0.7) { th.hp = Math.round(th.maxHp * 0.7); g.floaters.push({ x: th.x, y: th.y - 24, text: 'smak smak', color: '#e0a0ff', life: 1.4 }); }
        th.hpAt = th.hp;
        if (this.h >= HIDE.length - 1) this.callHelp();
      }
      if (!th.fleeing && this.h < HIDE.length - 1 && this.started) {
        // hij rent pas weg als zijn bewakers verslagen zijn, of als hij flink geraakt wordt
        const guards = this.orcs().filter(u => u.post === this.h).length;
        const hurt = th.hp < (th.hpAt || th.maxHp) - th.maxHp * SCHOENENDIEF.hurt;
        const near = this.humans().some(u => Math.hypot(u.x - th.x, u.y - th.y) / TILE < S.flee);
        if (near && (!guards || hurt)) this.flee();
        else if (near && guards) this.once('guarded' + this.h, () => this.tip('Sluipvoet laat zijn bewakers het vuile werk opknappen. Versla ze, of raak hem flink, dan rent hij verder.'));
      }
      if (th.fleeing && (!th.order || th.order.type !== 'move')) g.commandMove([th], HIDE[this.h][0], HIDE[this.h][1]);
      // vastgelopen? Dan kent hij een geheim paadje
      if (th.fleeing && this.t - (th.fleeAt || 0) > 30) { const [hx, hy] = HIDE[this.h]; th.x = hx * TILE + 8; th.y = hy * TILE + 8; th.path = null; th.order = null; }
    }
  }

  flee() {
    const g = this.g, th = this.thief; if (!th || !th.alive) return;
    if (this.started) { this.h++; th.hpAt = th.hp; this.msg(TAUNTS[Math.min(TAUNTS.length - 1, this.h - 1)], '#e0a0ff'); } this.started = true;
    th.fleeing = true; th.fleeAt = this.t; th.guard = null; g.commandMove([th], HIDE[this.h][0], HIDE[this.h][1]);
    g.floaters.push({ x: th.x, y: th.y - 20, text: 'Hihi!', color: '#e0a0ff', life: 1.4 });
    // weg in een stofwolk: niemand kan hem nog zien of raken tot hij bij zijn volgende schuilplek is
    if (this.h > 0) {
      th.sneak = true;
      for (let i = 0; i < 3; i++) g.particles.push({ kind: 'ring', x: th.x, y: th.y, r: 18 + i * 8, life: 0.6 + i * 0.15, max: 0.6 + i * 0.15, color: '#c8b8a0' });
      for (const u of g.units) if (u.alive && u.team === 'human' && u.order && u.order.target === th) { u.order = null; u.path = null; u.guard = [u.x, u.y]; }
    }
    if (this.h >= HIDE.length - 1) this.later(4, 'cornered');
  }
  // in zijn kamp roept Sluipvoet zijn wolven
  callHelp() { this.wave(['wolf', 'wolf'], 70, 22); this.msg('Sluipvoet fluit op zijn vingers. Wolven uit de polder komen hem helpen!', '#ff9070'); this.g.sfx('alert'); }
  cornered() {
    this.msg('Sluipvoet is naar zijn kamp in de Ooijpolder gevlucht. Verder kan hij niet: de Waal ligt erachter!', '#ffe2a0');
    this.g.pings.push({ x: HIDE[HIDE.length - 1][0], y: HIDE[HIDE.length - 1][1], t: this.g.time, color: '#ff7050' });
  }
  pickUp(sh, who) {
    const g = this.g, s = SHOES[sh.pair];
    sh.alive = false; this.found.push(sh.pair);
    for (let i = 0; i < 8; i++) g.particles.push({ kind: 'heart', x: sh.x, y: sh.y - 6, vx: (Math.random() - 0.5) * 30, vy: -25 - Math.random() * 20, life: 1.1 });
    g.floaters.push({ x: sh.x, y: sh.y - 12, text: `${this.found.length}/${SCHOENENDIEF.pairs}`, color: '#ffe080', life: 1.6 });
    this.msg(`Gevonden: ${s.name}! (${this.found.length} van ${SCHOENENDIEF.pairs}) Er zat nog een zakje goud in: +${SCHOENENDIEF.gold}.`, '#ffe080'); g.sfx('done');
    g.players.human.gold += SCHOENENDIEF.gold;
    // Knekkenbreut knapt op van elk teruggevonden paar
    const k = this.kn;
    if (k.alive) { k.hp = k.maxHp; k.buff = { until: g.time + 20, speed: 1.25, dmg: 1.2, color: '#b8e8a0' }; g.floaters.push({ x: k.x, y: k.y - 30, text: 'Ahh, beter!', color: '#b8e8a0', life: 1.4 }); }
  }
  // Sluipvoet vlucht in plaats van terug te slaan, en zijn maten komen niet achter hem aan
  onAttacked(t, src) { if (t === this.thief && t.fleeing) return; super.onAttacked(t, src); }
  focus() { return null; }

  // Knekkenbreut valt niet echt: hij staat na een tijdje weer op in Wyler
  watchHero() {
    const g = this.g, k = this.kn; if (!k || k.alive) return;
    if (this.reviveAt == null) { this.reviveAt = this.t + SCHOENENDIEF.revive; this.msg(`Knekkenbreut is gevallen! Over ${SCHOENENDIEF.revive} seconden staat hij weer op in Wyler.`, '#ff9070'); return; }
    if (this.t < this.reviveAt) return;
    const n = this.g.addUnit('knekkenbreut', 'human', 74, 68);
    n.hp = Math.round(n.maxHp / 2); n.noFood = true; n.guard = [n.x, n.y];
    this.kn = n; g.hero = n; this.reviveAt = null;
    this.msg('Knekkenbreut: "Even mijn veters strikken... ik ben er weer!"', '#b8e8a0');
  }
  lost() {
    const g = this.g, canTrain = g.buildings.some(b => b.alive && b.team === 'human' && b.kind === 'barracks') && g.players.human.gold >= 600;
    return super.lost() || (!this.kn.alive && !canTrain && !this.humans().some(u => !u.stats.worker && u !== this.kn));
  }
  onWin() { this.msg('Knekkenbreut: "Mijn gouden gevechtsschoenen! Nu gaan de orks pas echt rennen."', '#b8e8a0'); }
}

// ======================================================================
// Vriendenmissie: Schaduw over Nijmegen (de Arend)
// Alleen, bij nacht, door de bezette stad. Orks die de Arend te lang zien, slaan alarm.
// Een ork die niets doorheeft, gaat met één sluipsteek neer.
// ======================================================================
const NM = {
  start: [8, 47], breach: [[4, 33], [4, 34]], plans: [30, 19], powder: [17, 29], exit: [21, 8], gate: [[20, 12], [21, 12], [22, 12]],
  patrols: [[[8, 18], [8, 39]], [[20, 19], [20, 38]], [[28, 26], [36, 31], [28, 37]]],
  boss: [[12, 16], [29, 23], [34, 38], [13, 40]],
};
export class SchaduwScript extends Script {
  constructor() {
    super('De Arend: Schaduw over Nijmegen', { x0: 0, y0: 0, x1: 46, y1: 50 }, { build: [], units: [], abilities: ['rookbom'] });
    this.alarm = false; this.alarms = 0; this.lastSeen = -99; this.hunters = 0; this.smokeUntil = -1; this.smokeAt = null;
    this.got = { plans: false, boom: false, key: false, out: false }; this.fuseT = 0; this.douseT = {}; this.camStart = [10, 44];
    this.objectives = [
      { text: () => 'Steel Gorbaks krijgsplannen voor de burcht op het Valkhof', done: () => this.got.plans },
      { text: () => this.got.boom ? 'Blaas het kruitmagazijn op' : `Blaas het kruitmagazijn bij de kazerne op${this.fuseT > 0 ? ` (lont aansteken: ${Math.min(100, Math.round(this.fuseT / 2.5 * 100))}%)` : ''}`, done: () => this.got.boom },
      { text: () => 'Versla Grauwoog de Speurder en pak de sleutel van de waterpoort', done: () => this.got.key },
      { text: () => 'Ontsnap via de waterpoort naar de boot op de Waal', done: () => this.got.out },
    ];
  }
  get musicMood() { return this.alarm ? 'boss' : 'sneak'; }
  get status() { return this.alarm ? 'ALARM! verstop je' : this.t < this.smokeUntil ? 'in de rook' : `onopgemerkt · ${this.alarms}x gezien`; }

  setup(g) {
    g.darkness = 1; g.sightMul = 0.6; g.players.human.gold = 0; g.players.human.wood = 0;
    const m = g.map;
    // een vergeten gat in de westelijke stadsmuur, en een dichte waterpoort aan de Waal
    for (const [x, y] of NM.breach) m.terrain[idx(x, y)] = T.DIRT;
    for (const [x, y] of NM.gate) m.terrain[idx(x, y)] = T.WALL;
    m.renderMinimap();
    const a = this.arend = g.hero = this.units('arend', 'human', [NM.start])[0];
    a.abilityId = 'rookbom'; a.sneak = true; a.holdFire = true; a.noFood = true; a.maxHp = a.hp = SCHADUW.hp;
    // de stad
    g.addBuilding('greathall', 'orc', 31, 14, true);
    this.place('orcbarracks', 'orc', 14, 30); this.place('orcbarracks', 'orc', 26, 33);
    for (const [x, y] of [[8, 36], [24, 21], [15, 16], [10, 25], [32, 37]]) this.place('pigfarm', 'orc', x, y);
    for (const [x, y] of [[24, 39], [35, 23], [17, 13], [27, 18]]) { const b = this.place('orctower', 'orc', x, y); if (b) b.brazier = true; }
    this.planU = this.units('plannen', 'neutral', [NM.plans])[0];
    this.powderU = this.units('kruitstapel', 'neutral', [NM.powder])[0];
    // vaste wachten
    this.units('grunt', 'orc', [[29, 21], [33, 20], [21, 14], [22, 15], [36, 27], [18, 27]]);
    this.units('spear', 'orc', [[33, 19], [20, 40], [23, 40], [12, 33]]);
    this.units('peon', 'orc', [[12, 21], [13, 22], [25, 25]]);
    // patrouilles
    this.patrols = NM.patrols.map(pts => ({ pts, i: 0, units: this.units('grunt', 'orc', [pts[0], [pts[0][0] + 1, pts[0][1]]]) }));
    const boss = this.units('grauwoog', 'orc', [NM.boss[0]])[0]; boss.lantern = true; this.boss = boss;
    this.patrols.push({ pts: NM.boss, i: 0, units: [boss, ...this.units('wolf', 'orc', [[NM.boss[0][0] + 1, NM.boss[0][1] + 1]])] });
    for (const u of this.orcs()) u.susp = 0;
    g.explore(0, 43, 14, 50);
  }

  tick(dt) {
    const g = this.g, S = SCHADUW, a = this.arend;
    this.once('start', () => {
      this.msg('De Arend: "...Nijmegen. Mijn stad. Ze zullen me niet eens horen."', '#c8d0e8');
      this.msg('Sluip de stad in. Er zit een gat in de westmuur, daar is het donker.');
      this.tip('Orks die je te lang zien, slaan alarm. Stilstaan helpt, vuurkorven verraden je.');
      this.tip('Een ork die niets doorheeft, gaat met één mes neer. Je gooit alleen als jij het zegt.');
      this.tip('Sta even naast een vuurkorf om hem te doven. Q: rookbom.');
      g.pings.push({ x: 4, y: 33.5, t: g.time, color: '#c8d0e8' });
    });
    if (this.boss && this.boss.alive && g.isVisible(this.boss)) this.once('bossSeen', () => {
      this.msg('Daar loopt Grauwoog de Speurder, met zijn lantaarn. Hij ruikt je van ver.', '#ff9070');
      this.tip('Wacht stil langs zijn route en gooi als hij langskomt. Dan meteen een rookbom en weer verstoppen.');
    });
    if (!a.alive) return;
    // hoe zichtbaar is de Arend?
    const moved = Math.hypot(a.x - (this.lx || a.x), a.y - (this.ly || a.y)); this.lx = a.x; this.ly = a.y;
    const still = moved < 0.3, inSmoke = this.t < this.smokeUntil && this.smokeAt && Math.hypot(a.x / TILE - this.smokeAt[0], a.y / TILE - this.smokeAt[1]) < ABILITIES_SMOKE_R;
    const fires = g.buildings.filter(b => b.alive && b.brazier && !b.doused);
    const lit = fires.some(b => Math.hypot(b.tx + 1 - a.x / TILE, b.ty + 1 - a.y / TILE) < S.light + 1);
    const diff = g.diff.orcDmg;
    // vuurkorf doven als hij er ongezien naast staat
    for (const b of fires) {
      if (Math.hypot(b.tx + 1 - a.x / TILE, b.ty + 1 - a.y / TILE) < 2.4 && !this.alarm) {
        this.douseT[b.id] = (this.douseT[b.id] || 0) + dt;
        if (this.douseT[b.id] > 1.5) { b.doused = true; g.floaters.push({ x: b.x, y: b.y - 40, text: 'psssst', color: '#a0b0c0', life: 1.4 }); for (let i = 0; i < 8; i++) g.particles.push({ kind: 'smoke', x: b.x, y: b.y - 30, vx: (Math.random() - 0.5) * 16, vy: -20 - Math.random() * 15, life: 1.2 }); this.once('doused', () => this.tip('Vuurkorf gedoofd. Hier ben je nu een stuk minder zichtbaar.')); }
      } else this.douseT[b.id] = 0;
    }
    // orks merken je op
    for (const o of this.orcs()) {
      const d = Math.hypot(o.x - a.x, o.y - a.y) / TILE;
      if (d > 10) { o.susp = Math.max(0, (o.susp || 0) - dt); continue; }
      let R = S.see * diff * (still ? S.still : 1) * (lit ? S.fire : 1) * (o.kind === 'grauwoog' ? S.boss : 1) * (o.stats.worker ? 0.8 : 1);
      if (inSmoke) R = 0;
      if (d < R && !this.alarm && this.t > (this.graceUntil || 0)) {
        o.susp = (o.susp || 0) + dt * S.notice * (1 + 2 * (1 - d / R));
        if (o.susp > 0.35 && !(o.qT > this.t)) { o.qT = this.t + 3; g.floaters.push({ x: o.x, y: o.y - 26, text: '?', color: '#ffe080', life: 1 }); }
        if (o.susp >= 1) this.spotted(o);
      } else o.susp = Math.max(0, (o.susp || 0) - dt * 0.5);
    }
    for (const o of this.orcs()) if (o.coughUntil > this.t) { o.order = null; o.path = null; }
    // alarm: wie jaagt er nog op je?
    if (this.alarm) {
      for (const o of this.orcs()) if (o.order && o.order.target === a) o.hunting = true;
      if (!inSmoke && this.orcs().some(o => o.hunting && Math.hypot(o.x - a.x, o.y - a.y) / TILE < 6)) this.lastSeen = this.t;
      if (this.t - this.lastSeen > S.lose) this.calm('Ze zijn je kwijt. Terug de schaduw in.');
    }
    // opdrachten
    if (!this.got.plans && this.planU.alive && this.near(a, NM.plans[0] + 0.5, NM.plans[1] + 0.5, 1.6)) {
      this.got.plans = true; this.planU.alive = false; g.sfx('done');
      this.msg('De krijgsplannen van Gorbak! Hier staat precies waar zijn troepen zitten.', '#ffe080');
    }
    if (!this.got.boom && !this.fuseLit) {
      if (this.near(a, NM.powder[0] + 0.5, NM.powder[1] + 0.5, 1.9)) {
        this.fuseT += dt;
        if (this.fuseT >= 2.5) {
          this.fuseLit = true; this.powderU.alive = false;
          g.bombs.push({ x: this.powderU.x, y: this.powderU.y, at: g.time + S.fuse, team: 'human', radius: S.blast.radius, dmg: S.blast.dmg, big: true });
          this.later(S.fuse, 'boom');
          this.msg(`De lont brandt! Wegwezen, over ${S.fuse} seconden gaat het de lucht in.`, '#ffb060'); g.sfx('place');
        }
      } else this.fuseT = Math.max(0, this.fuseT - dt * 0.5);
    }
    if (!this.got.key && this.boss && !this.boss.alive) {
      this.got.key = true; g.sfx('done');
      for (const [x, y] of NM.gate) g.map.terrain[idx(x, y)] = T.DIRT;
      g.map.renderMinimap(); g.mapDirty = true;
      this.msg('De sleutel van de waterpoort! De poort aan de Waal staat open.', '#ffe080');
    }
    if (this.got.plans && this.got.boom && this.got.key && !this.got.out) {
      this.once('toBoat', () => { this.msg('Alles gedaan. Nu naar de boot bij de waterpoort, in het noorden!', '#ffe2a0'); g.pings.push({ x: NM.exit[0], y: NM.exit[1], t: g.time, color: '#ffe080' }); g.explore(NM.exit[0] - 2, NM.exit[1] - 2, NM.exit[0] + 2, NM.exit[1] + 2); });
      if (this.near(a, NM.exit[0], NM.exit[1], 2.5)) this.got.out = true;
    }
  }

  spotted(o) {
    const g = this.g, a = this.arend;
    g.floaters.push({ x: o.x, y: o.y - 30, text: '!', color: '#ff5040', life: 1.6 });
    if (this.alarm) return;
    this.alarm = true; this.alarms++; this.lastSeen = this.t; a.sneak = false;
    this.msg(this.alarms === 1 ? 'GEZIEN! Alarm! Ren weg, verstop je of gooi een rookbom (Q).' : 'Gezien! Alarm!', '#ff7060'); g.sfx('alert');
    for (const e of this.orcs()) if (!e.stats.worker && (e === o || Math.hypot(e.x - a.x, e.y - a.y) / TILE < 9)) { e.hunting = true; e.order = { type: 'attack', target: a }; e.path = null; }
    // een hoorn: wolfrijders uit de kazerne gaan op jacht
    const bar = g.buildings.find(b => b.alive && b.team === 'orc' && b.kind === 'orcbarracks');
    if (bar && this.hunters < SCHADUW.hunters) {
      this.hunters++;
      const w = g.addUnit('wolf', 'orc', bar.tx + 1, bar.ty + 3); w.hunting = true; w.order = { type: 'attack', target: a }; w.susp = 0;
      g.floaters.push({ x: bar.x, y: bar.y - 40, text: 'HOOORN!', color: '#ff9070', life: 1.6 });
    }
  }
  calm(text) {
    const g = this.g, a = this.arend;
    this.alarm = false; a.sneak = true; this.graceUntil = this.t + SCHADUW.grace;
    for (const o of this.orcs()) {
      o.susp = 0;
      if (o.hunting) { o.hunting = false; o.order = null; o.path = null; if (o.guard) g.commandMove([o], Math.floor(o.guard[0] / TILE), Math.floor(o.guard[1] / TILE)); }
    }
    if (text) this.msg(text, '#c8d0e8');
  }
  // Q: rookbom
  smoke(u) {
    const g = this.g;
    this.smokeAt = [u.x / TILE, u.y / TILE]; this.smokeUntil = this.t + 5;
    for (let i = 0; i < 40; i++) { const an = Math.random() * 6.28, r = Math.random() * 40; g.particles.push({ kind: 'smoke', x: u.x + Math.cos(an) * r, y: u.y + Math.sin(an) * r * 0.5, vx: Math.cos(an) * 12, vy: -6 - Math.random() * 10, life: 2 + Math.random() * 2.5 }); }
    g.particles.push({ kind: 'ring', x: u.x, y: u.y, r: 60, life: 0.6, max: 0.6, color: '#d0d0d8' });
    g.sfx('spell');
    if (this.alarm) this.calm('Poef! In de rook zijn de orks je kwijt.');
    else this.graceUntil = this.t + SCHADUW.grace;
    // wie in de rook staat, staat even te hoesten
    for (const o of this.orcs()) if (Math.hypot(o.x - u.x, o.y - u.y) / TILE < ABILITIES_SMOKE_R + 0.5) { o.coughUntil = this.t + SCHADUW.cough; o.order = null; o.path = null; g.floaters.push({ x: o.x, y: o.y - 24, text: '*kuch*', color: '#c0c0c8', life: 1.2 }); }
  }
  // sluipsteek: een ork die niets doorheeft, gaat in één keer neer
  attackMul(u, t) {
    if (u !== this.arend || !t.isUnit || t.team !== 'orc' || t.hunting) return 1;
    if (t.stats.boss) return SCHADUW.bossStab;
    return 30;
  }
  onAttacked(t, src) {
    if (t.team !== 'orc') return;
    // wie het ziet gebeuren, wordt achterdochtig
    for (const o of this.orcs()) if (o !== t && Math.hypot(o.x - t.x, o.y - t.y) / TILE < 3.5) o.susp = (o.susp || 0) + 0.6;
    if (t.hp > 0 && src === this.arend && !t.stats.worker) this.spotted(t);
  }
  boom() {
    const g = this.g; this.got.boom = true;
    this.msg('BOEM! Het kruitmagazijn is ontploft!', '#ffb060'); g.sfx('collapse');
    // iedereen in de buurt gaat kijken wat er gebeurd is
    for (const o of this.orcs()) if (!o.hunting && Math.hypot(o.x / TILE - NM.powder[0], o.y / TILE - NM.powder[1]) < 16) g.commandMove([o], NM.powder[0] + Math.round(Math.random() * 4 - 2), NM.powder[1] + Math.round(Math.random() * 4 - 2));
    this.later(25, 'backToPost');
  }
  backToPost() { for (const o of this.orcs()) if (!o.hunting && o.guard && !this.patrols.some(p => p.units.includes(o))) this.g.commandMove([o], Math.floor(o.guard[0] / TILE), Math.floor(o.guard[1] / TILE)); }
  focus() { return null; }
  think() {
    for (const p of this.patrols) {
      const alive = p.units.filter(u => u.alive && !u.hunting);
      if (!alive.length) continue;
      if (alive.every(u => !u.order)) { p.i = (p.i + 1) % p.pts.length; this.g.commandMove(alive, p.pts[p.i][0], p.pts[p.i][1]); }
    }
  }
  lost() { return !this.arend.alive; }
  onWin() { this.msg(this.alarms === 0 ? 'De Arend: "...niemand heeft me gezien." Een echte schaduw!' : `De Arend: "...ze hebben me ${this.alarms} keer gezien. Volgende keer niet."`, '#c8d0e8'); }
}
const ABILITIES_SMOKE_R = 3;

// ======================================================================
// Vriendenmissie: De band van Aalten (Koen)
// Vier ork-blijdes op de hellingen bestoken Wyler. Koen en zijn Easy Company moeten ze uitschakelen.
// Een blijde zonder bewakers kun je veroveren en omdraaien tegen de volgende.
// ======================================================================
const BATTERIES = [[66, 59], [57, 54], [74, 52], [86, 57]];
const COMMAND = [66, 46];
export class BandScript extends Script {
  constructor() {
    super('Koen: De band van Aalten', { x0: 44, y0: 34, x1: 95, y1: 90 }, { build: [], units: [], abilities: ['volgmij'] });
    this.taken = 0; this.shellT = BAND.firstShell; this.reviveAt = null; this.bossOut = false; this.camStart = [74, 66];
    this.objectives = [
      { text: () => `Schakel de vier ork-blijdes uit (${this.taken}/4)`, done: () => this.taken >= 4 },
      { text: () => 'Versla Bonkbaard de Blijdemeester', done: () => this.bossU && !this.bossU.alive },
      { text: () => 'Houd het raadhuis van Wyler overeind', done: g => this.taken >= 4 && this.bossU && !this.bossU.alive && g.townhall && g.townhall.alive },
    ];
  }
  get status() {
    if (this.reviveAt != null) return `Koen staat op over ${Math.max(0, Math.ceil(this.reviveAt - this.t))} s`;
    const n = this.blijdes().length; return n ? `${n} blijdes vuren op Wyler` : 'Wyler is veilig';
  }
  blijdes() { return this.g.units.filter(u => u.alive && u.kind === 'orccatapult'); }

  setup(g) {
    g.players.human.gold = BAND.start.gold; g.players.human.wood = BAND.start.wood;
    this.wylerBase(['barracks', 'church']);
    this.koen = g.hero = this.units('koen', 'human', [[74, 66]])[0];
    this.units('footman', 'human', [[72, 66], [73, 67], [71, 67], [72, 68], [75, 68]]);
    this.units('archer', 'human', [[76, 66], [77, 67]]);
    this.units('halberd', 'human', [[73, 69]]);
    this.units('peasant', 'human', [[78, 74], [79, 75]]);
    for (const u of g.units) if (u.team === 'human') u.noFood = true;
    // de batterijen: een blijde met een paar bewakers achter een wal
    BATTERIES.forEach(([x, y], i) => {
      this.clearCircle(x + 0.5, y + 0.5, 3);
      this.units('orccatapult', 'orc', [[x, y]]);
      this.units('grunt', 'orc', [[x - 1, y + 2], [x + 2, y + 1]]);
      this.units('spear', 'orc', [[x + 1, y - 1]]);
      if (i >= 2) this.units('berserker', 'orc', [[x - 2, y]]);
    });
    // de commandopost van Bonkbaard aan de bosrand
    this.clearCircle(COMMAND[0], COMMAND[1], 4.5); this.clearPath([COMMAND, [66, 52], BATTERIES[0]], 1.5);
    this.place('orcbarracks', 'orc', COMMAND[0] - 4, COMMAND[1] - 3);
    this.bossU = this.units('bonkbaard', 'orc', [COMMAND])[0];
    this.units('grunt', 'orc', [[COMMAND[0] + 2, COMMAND[1] + 1], [COMMAND[0] - 1, COMMAND[1] + 2]]);
    this.units('shaman', 'orc', [[COMMAND[0] + 1, COMMAND[1] - 1]]);
    g.map.renderMinimap();
  }

  tick(dt) {
    const g = this.g;
    this.once('start', () => {
      this.msg('Koen: "Easy Company! Die blijdes bestoken Wyler. We gaan ze één voor één uitschakelen. Currahee!"', '#b8e0ff');
      this.tip('Schakel de bewakers uit en loop naar een blijde: dan is hij van jou. Draai hem om tegen de volgende.');
      this.tip('Je boeren kunnen beschadigde gebouwen in Wyler repareren. Koen: Q = Volg mij!');
      for (const [x, y] of BATTERIES) g.pings.push({ x, y, t: g.time, color: '#ff7050' });
    });
    this.watchHero();
    // de blijdes bestoken Wyler
    this.shellT -= dt;
    if (this.shellT <= 0) {
      this.shellT = BAND.shellEvery;
      const targets = g.buildings.filter(b => b.alive && b.team === 'human' && b.built && Math.hypot(b.tx - 76, b.ty - 73) < 12);
      this.blijdes().forEach((c, i) => {
        if (!targets.length || (c.order && c.order.type === 'attack' && c.order.target.isUnit)) return;
        const th = targets.find(b => b.kind === 'townhall'), t = th && Math.random() < 0.5 ? th : targets[Math.floor(Math.random() * targets.length)];
        this.later(i * 0.7, 'shellNext');
        (this.shellQ = this.shellQ || []).push({ from: c.id, to: t.id });
      });
      if (this.blijdes().length) this.once('firstShell', () => this.msg('BOEM! De ork-blijdes vuren op Wyler!', '#ff9070'));
    }
    // veroveren
    for (const c of this.blijdes()) {
      const guards = this.orcs().some(o => o !== c && o.kind !== 'orccatapult' && Math.hypot(o.x - c.x, o.y - c.y) / TILE < BAND.captureR);
      const ours = this.humans().find(u => !u.stats.worker && Math.hypot(u.x - c.x, u.y - c.y) / TILE < 1.8);
      if (!guards && ours) this.capture(c);
    }
    // blijdes die je kapotmaakt, tellen ook
    this.taken = 4 - this.blijdes().length;
    if (this.taken >= 4 && this.bossU && this.bossU.alive && !this.bossOut) this.bossCharges();
  }
  shellNext() {
    const g = this.g, q = (this.shellQ || []).shift(); if (!q) return;
    const c = this.ent(q.from), t = this.ent(q.to);
    if (!c || !c.alive || !t || !t.alive) return;
    c.atkAnim = 0.4; g.shoot(c, t, BAND.shellDmg, 'boulder');
  }
  capture(c) {
    const g = this.g, k = c.hp / c.maxHp;
    c.alive = false;
    const n = g.addUnit('catapult', 'human', c.tx, c.ty); n.hp = Math.max(30, Math.round(n.maxHp * k)); n.noFood = true; n.guard = [n.x, n.y];
    g.particles.push({ kind: 'ring', x: n.x, y: n.y, r: 30, life: 0.7, max: 0.7, color: '#b8e0ff' });
    const left = this.blijdes().length;
    this.msg(left ? `Blijde veroverd! Nog ${left} te gaan. Draai hem om!` : 'De laatste blijde is van ons!', '#b8e0ff'); g.sfx('done');
    this.counter(n);
    this.once('cap1', () => { this.later(4, 'aaltenRiders'); });
  }
  // na elke verovering stuurt Bonkbaard een groepje om hem terug te pakken
  counter(n) {
    if (!this.bossU || !this.bossU.alive) return;
    this.wave(BAND.counter, COMMAND[0], COMMAND[1] + 3, n);
  }
  aaltenRiders() {
    const g = this.g;
    for (const [x, y] of [[78, 70], [79, 70]]) { const r = g.addUnit('knight', 'human', x, y); r.noFood = true; r.guard = [r.x, r.y]; }
    this.msg('Twee ruiters uit Aalten melden zich: "Koen! We hoorden dat er gevochten werd!"', '#b8e0ff'); g.sfx('friend');
  }
  bossCharges() {
    const g = this.g; this.bossOut = true;
    const group = [this.bossU, ...this.orcs().filter(o => Math.hypot(o.x / TILE - COMMAND[0], o.y / TILE - COMMAND[1]) < 8 && o !== this.bossU)];
    for (const u of group) this.attackers.add(u);
    this.attackWith(group, this.nearestHuman(COMMAND[0], COMMAND[1], false));
    this.msg('Bonkbaard: "MIJN BLIJDES! Daar zul je voor boeten, Aaltenaar!"', '#ff7060'); g.sfx('alert');
  }
  onAttacked(t, src) {
    // wie de commandopost aanvalt, krijgt Bonkbaard op zijn dak
    if (!this.bossOut && this.bossU && this.bossU.alive && src && Math.hypot(src.x / TILE - COMMAND[0], src.y / TILE - COMMAND[1]) < 9) this.bossCharges();
    super.onAttacked(t, src);
  }
  focus() { return null; }

  watchHero() {
    const g = this.g, k = this.koen; if (!k || k.alive) return;
    if (this.reviveAt == null) { this.reviveAt = this.t + BAND.revive; this.msg(`Koen is gevallen! Over ${BAND.revive} seconden staat hij weer op in Wyler.`, '#ff9070'); return; }
    if (this.t < this.reviveAt) return;
    const n = g.addUnit('koen', 'human', 75, 68); n.hp = Math.round(n.maxHp / 2); n.noFood = true; n.guard = [n.x, n.y];
    this.koen = n; g.hero = n; this.reviveAt = null;
    this.msg('Koen: "Een Aaltenaar geeft niet op. Verder!"', '#b8e0ff');
  }
  lost() { return super.lost() || (!this.koen.alive && !this.humans().some(u => !u.stats.worker && u !== this.koen)); }
  onWin() { this.msg('Koen: "Goed gedaan, mannen. Dit vergeet Aalten nooit."', '#b8e0ff'); }
}

// ======================================================================
// Vriendenmissie: De toverproef (The Wizard of Oss)
// Op de Duivelsberg staan vier vuurschalen. Steek ze met een vuurbal aan, in de volgorde van het raadsel.
// Dan ontwaakt Steenhart, de golem die de berg bewaakt.
// ======================================================================
const BOWLS = [
  { rune: 'zon', name: 'Vuurschaal met de zonnerune', at: [71, 33] },
  { rune: 'water', name: 'Vuurschaal met de golfrune', at: [63, 29] },
  { rune: 'wolf', name: 'Vuurschaal met de wolfrune', at: [47, 25] },
  { rune: 'hart', name: 'Vuurschaal met de hartrune', at: [55, 34] },
];
const RIDDLE = ['Eerst waar de dag begint, dan waar de vissen slapen,', 'dan waar de wolven huilen. Het laatste vuur brandt in het hart.'];
export class ProefScript extends Script {
  constructor() {
    super('The Wizard of Oss: De toverproef', { x0: 38, y0: 18, x1: 82, y1: 60 }, { build: [], units: [], abilities: ['vuurbal', 'heilig'] });
    this.lit = []; this.mistakes = 0; this.pending = []; this.raidT = PROEF.raidFirst; this.reviveAt = null; this.awake = false; this.camStart = [56, 53];
    this.objectives = [
      { hint: true, text: () => `"${RIDDLE[0]}`, done: () => true },
      { hint: true, text: () => ` ${RIDDLE[1]}"`, done: () => true },
      { text: () => `Vuurbal (Q) op de schalen, in de goede volgorde (${this.lit.length}/4)`, done: () => this.lit.length >= 4 },
      { text: () => this.awake ? 'Versla Steenhart de Golem' : 'Doorsta de proef van de berg', done: () => this.awake && this.golem && !this.golem.alive },
    ];
  }
  get status() {
    if (this.reviveAt != null) return `de Wizard staat op over ${Math.max(0, Math.ceil(this.reviveAt - this.t))} s`;
    return this.awake ? 'de golem is wakker' : `${this.lit.length}/4 schalen · ${this.mistakes}x fout`;
  }

  setup(g) {
    const W = [56, 52];
    g.players.human.gold = 0; g.players.human.wood = 0;
    this.wiz = g.hero = this.units('professor', 'human', [W])[0];
    this.wiz.maxHp = this.wiz.hp = Math.round(this.wiz.maxHp * PROEF.wizHp);
    this.units('footman', 'human', [[55, 53], [57, 53], [54, 52]]);
    this.units('crossbow', 'human', [[58, 52], [55, 54], [59, 53]]);
    this.units('knight', 'human', [[53, 51]]);
    this.units('priest', 'human', [[57, 54]]);
    this.units('halberd', 'human', [[53, 53]]);
    for (const u of g.units) if (u.team === 'human') u.noFood = true;
    // paden over de berg naar de schalen
    this.clearPath([[56, 50], [56, 42], [55, 34]], 1.6);
    for (const b of BOWLS) { this.clearCircle(b.at[0] + 0.5, b.at[1] + 0.5, 3); this.clearPath([[55, 34], b.at], 1.3); }
    this.bowls = BOWLS.map(b => { const u = this.units('vuurschaal', 'neutral', [b.at])[0]; u.rune = b.rune; u.title = b.name; u.lit = false; return u; });
    // orks en geesten op de berg
    this.units('shaman', 'orc', [[46, 23]]);
    this.units('wolf', 'orc', [[45, 26], [48, 22]]);
    this.units('grunt', 'orc', [[64, 28], [70, 35]]);
    this.units('spear', 'orc', [[72, 31]]);
    this.units('berserker', 'orc', [[57, 40]]);
    g.map.renderMinimap();
    g.explore(50, 48, 62, 56);
  }

  tick(dt) {
    const g = this.g;
    this.once('start', () => {
      this.msg('The Wizard of Oss: "De proef van de berg! Elke echte tovenaar doet hem. Ik dus ook."', '#e0c8ff');
      this.msg('Op de steen bij het pad staat een raadsel. Je ziet het bij de doelen.', '#d8c0ff');
      this.tip('Gooi een vuurbal (Q) op een vuurschaal om hem aan te steken. Kijk goed naar de runen.');
      for (const b of BOWLS) g.pings.push({ x: b.at[0], y: b.at[1], t: g.time, color: '#c8a0ff' });
    });
    this.watchHero();
    if (this.wiz.alive && this.wiz.abilityCd > PROEF.cd) this.wiz.abilityCd = PROEF.cd;
    // vuurballen die aankomen
    for (const p of this.pending.filter(p => p.at <= this.t)) this.hitBowl(p.bowl);
    this.pending = this.pending.filter(p => p.at > this.t);
    // vlammen op de brandende schalen
    for (const b of this.bowls) if (b.lit && Math.random() < dt * 8) g.particles.push({ kind: 'flame', x: b.x + (Math.random() - 0.5) * 8, y: b.y - 26, vx: (Math.random() - 0.5) * 8, vy: -22 - Math.random() * 12, life: 0.5 + Math.random() * 0.3 });
    // orks uit het noorden
    if (!this.awake) {
      this.raidT -= dt;
      if (this.raidT <= 0) {
        this.raidT = PROEF.raidEvery; this.raids = (this.raids || 0) + 1;
        this.wave(this.raids % 2 ? ['grunt', 'spear', 'wolf'] : ['shaman', 'grunt', 'berserker'], 54, 20, this.wiz.alive ? this.wiz : null);
        this.msg('Orks komen de berg op om de proef te verstoren!', '#ff9070'); g.sfx('alert');
      }
    }
  }
  // de vuurbal van de Wizard: welke schaal raakt hij?
  onSpell(u, id, tx, ty, travel) {
    if (id !== 'vuurbal') return;
    const b = this.bowls.find(b => Math.hypot(b.tx - tx, b.ty - ty) <= 1.6);
    if (b) this.pending.push({ bowl: b.id, at: this.t + travel });
  }
  hitBowl(id) {
    const g = this.g, b = this.ent(id); if (!b || b.lit || this.awake) return;
    const next = BOWLS[this.lit.length].rune;
    if (b.rune === next) {
      b.lit = true; this.lit.push(b.rune);
      g.particles.push({ kind: 'ring', x: b.x, y: b.y - 16, r: 26, life: 0.8, max: 0.8, color: '#ffd870' }); g.sfx('done');
      const say = ['De eerste schaal brandt! De berg rommelt zachtjes.', 'Twee! Ergens diep in de berg gaat iets open.', 'Drie! De grond trilt onder je voeten.', 'Het hart van de berg brandt!'];
      this.msg(say[this.lit.length - 1], '#ffd870');
      if (this.lit.length >= 4) this.later(2.5, 'awaken');
    } else {
      // fout: alle schalen gaan uit en de geesten van de berg worden boos
      this.mistakes++;
      for (const o of this.bowls) o.lit = false; this.lit = [];
      g.particles.push({ kind: 'ring', x: b.x, y: b.y - 16, r: 30, life: 0.8, max: 0.8, color: '#8060ff' });
      this.msg('FOUT! Alle schalen doven. De geesten van de berg zijn boos!', '#c090ff'); g.sfx('alert');
      for (let i = 0; i < 2; i++) { const w = g.addUnit('spiritwolf', 'orc', b.tx + i, b.ty + 2); this.attackers.add(w); this.attackWith([w], this.wiz.alive ? this.wiz : null); }
      if (this.mistakes === 2) this.tip('Waar begint de dag? In het oosten. En vissen slapen in het meer...');
    }
  }
  awaken() {
    const g = this.g, h = this.bowls.find(b => b.rune === 'hart');
    this.awake = true;
    this.golem = g.addUnit('steenhart', 'orc', h.tx + 2, h.ty - 2);
    this.attackers.add(this.golem);
    for (const [i, k] of g.scaleWave(PROEF.golemGuard).entries()) { const u = g.addUnit(k, 'orc', h.tx - 1 + i, h.ty - 3); this.attackers.add(u); }
    for (let i = 0; i < 20; i++) { const an = Math.random() * 6.28; g.particles.push({ kind: 'chip', x: this.golem.x + Math.cos(an) * 12, y: this.golem.y, vx: Math.cos(an) * 60, vy: -40 - Math.random() * 50, life: 0.8 }); }
    g.sfx('collapse');
    this.msg('De rotsen bewegen... STEENHART DE GOLEM ontwaakt!', '#ff9070');
    // de orks op de berg zetten het op een lopen
    for (const o of this.orcs()) if (o !== this.golem && o.kind !== 'spiritwolf') { o.alive = false; g.particles.push({ kind: 'ring', x: o.x, y: o.y, r: 14, life: 0.5, max: 0.5, color: '#c8b8a0' }); }
    this.msg('De orks schrikken zich een hoedje en rennen de berg af!', '#ffe2a0');
    this.tip('Gewone wapens doen weinig tegen steen. De magie van de Wizard des te meer.');
  }
  // magie doet extra schade tegen de golem
  attackMul(u, t) { return t.kind === 'steenhart' && u.kind === 'professor' ? PROEF.golemMagic : 1; }
  focus() { return null; }

  watchHero() {
    const g = this.g, w = this.wiz; if (!w || w.alive) return;
    if (this.reviveAt == null) { this.reviveAt = this.t + PROEF.revive; this.msg(`De Wizard is gevallen! Over ${PROEF.revive} seconden staat hij weer op.`, '#ff9070'); return; }
    if (this.t < this.reviveAt) return;
    const n = g.addUnit('professor', 'human', 56, 51); n.maxHp = Math.round(n.maxHp * PROEF.wizHp); n.hp = Math.round(n.maxHp / 2); n.noFood = true; n.guard = [n.x, n.y];
    this.wiz = n; g.hero = n; this.reviveAt = null;
    this.msg('The Wizard of Oss: "Ik was niet dood. Ik deed een experiment."', '#e0c8ff');
  }
  lost() { return !this.wiz.alive && !this.humans().some(u => u !== this.wiz); }
  onWin() { this.msg('The Wizard of Oss: "Geslaagd! Met lof, uiteraard. Zie je wel, ik zei het toch."', '#e0c8ff'); }
}

// Vriendenmissies: gaan open zodra die vriend zich bij je heeft gevoegd
export const SIDE = [
  {
    nr: 'K', side: true, friend: 'knekkenbreut', after: 'wyler', id: 'schoenendief', title: 'De schoenendief', place: 'Schoenenspoor', at: [72, 50], scene: 'polder',
    kicker: 'VRIENDENMISSIE · KNEKKENBREUT',
    teaser: 'Jaag Sluipvoet en zijn gestolen schoenen op.',
    briefing: 'Iemand heeft ingebroken in het huis van heer Knekkenbreut. Alle negentien paar schoenen zijn weg, ook de gouden gevechtsschoenen. Het spoor van modderige pootjes leidt naar Sluipvoet, de vlugste dief van de Ooijpolder. Hij rent weg zodra je dichtbij komt, en laat in zijn haast schoenen vallen.',
    goals: ['Vind de 6 verloren paar schoenen', 'Jaag Sluipvoet naar zijn kamp in de Ooijpolder', 'Eindbaas: Sluipvoet de Schoenendief', 'In Wyler kun je voetsoldaten trainen', 'Beloning: Knekkenbreuts gevechtsschoenen duren in de grote slag 6 seconden langer en slaan harder'],
    win: 'Alle schoenen zijn terug! In de grote slag zijn Knekkenbreuts gouden gevechtsschoenen sterker.',
    lose: 'Sluipvoet is ontkomen, met alle schoenen. Knekkenbreut loopt voorlopig op sokken.',
    script: () => new SchoenendiefScript(),
  },
  {
    nr: 'C', side: true, friend: 'koen', after: 'zyfflich', id: 'band', title: 'De band van Aalten', place: 'De batterijen', at: [86, 62], scene: 'polder',
    kicker: 'VRIENDENMISSIE · KOEN UIT AALTEN',
    teaser: 'Schakel de ork-blijdes uit die Wyler bestoken.',
    briefing: 'Op de hellingen boven Wyler hebben de orks vier blijdes neergezet. Om de paar seconden slaat er een steen in het dorp. Koen en zijn Easy Company gaan ze één voor één uitschakelen. Een blijde zonder bewakers kun je veroveren en omdraaien tegen de volgende. Bonkbaard de Blijdemeester zit in zijn commandopost aan de bosrand.',
    goals: ['Schakel de vier ork-blijdes uit (kapot of veroverd)', 'Houd het raadhuis van Wyler overeind', 'Eindbaas: Bonkbaard de Blijdemeester', 'Je boeren kunnen gebouwen repareren', 'Beloning: Volg mij! duurt in de grote slag langer en reikt verder'],
    win: 'De blijdes zwijgen. In de grote slag duurt Koens Volg mij! langer en reikt hij verder.',
    lose: 'Wyler ligt in puin. Bonkbaard poetst trots zijn blijdes.',
    script: () => new BandScript(),
  },
  {
    nr: 'O', side: true, friend: 'professor', after: 'zyfflich', id: 'toverproef', title: 'De toverproef', place: 'De toverberg', at: [38, 32], scene: 'polder',
    kicker: 'VRIENDENMISSIE · THE WIZARD OF OSS',
    teaser: 'Los het raadsel van de vier vuurschalen op.',
    briefing: 'Elke tovenaar die iets voorstelt, heeft de proef van de berg gedaan, zegt The Wizard of Oss. Op de Duivelsberg staan vier vuurschalen met runen. Steek ze met een vuurbal aan, in de volgorde van het raadsel op de steen. Een fout maakt de geesten van de berg boos. En als het lukt, ontwaakt de bewaker van de berg.',
    goals: ['Steek de vier vuurschalen aan in de volgorde van het raadsel', 'Gooi met Q een vuurbal op een schaal (laadt hier sneller op)', 'Eindbaas: Steenhart de Golem (magie doet extra schade)', 'Valt de Wizard, dan staat hij na 25 seconden weer op', 'Beloning: de vuurbal laadt in de grote slag sneller op en doet meer schade'],
    win: 'Geslaagd! In de grote slag laadt de vuurbal van de Wizard sneller op en doet hij meer schade.',
    lose: 'De proef is mislukt. De Wizard noemt het "een interessant resultaat".',
    script: () => new ProefScript(),
  },
  {
    nr: 'A', side: true, friend: 'arend', after: 'ooijpolder', id: 'schaduw', title: 'Schaduw over Nijmegen', place: 'De westmuur', at: [3, 34], scene: 'polder',
    kicker: 'VRIENDENMISSIE · DE AREND',
    teaser: 'Sluip alleen door de bezette stad.',
    briefing: 'Voor de grote slag moet iemand Nijmegen in. Alleen, bij nacht, zonder gezien te worden. De Arend kent elke steeg van zijn stad. Steel de krijgsplannen van Gorbak, blaas het kruitmagazijn op en pak de sleutel van de waterpoort af van Grauwoog de Speurder. Die ruikt je van ver, en hij heeft een lantaarn.',
    goals: ['Steel de krijgsplannen, blaas het kruitmagazijn op en pak de sleutel', 'Ontsnap via de waterpoort naar de boot', 'Eindbaas: Grauwoog de Speurder', 'Je speelt alleen met de Arend. Valt hij, dan is het voorbij', 'Beloning: in de grote slag laadt Verkenning twee keer zo snel op en gooit de Arend harder'],
    win: 'Met de krijgsplannen in handen kent heer Bommel elke zet van Gorbak. In de grote slag is de Arend sterker.',
    lose: 'De Arend is gevangen. De orks hangen zijn mantel op als trofee.',
    script: () => new SchaduwScript(),
  },
  {
    nr: 'W', side: true, friend: 'wilbo', after: 'waalbrug', id: 'karavaan', title: 'De karavaan uit Dubai', place: 'Heumensoord', at: [8, 90], scene: 'polder',
    kicker: 'VRIENDENMISSIE · WILBO',
    teaser: 'Begeleid Wilbo\'s kamelen naar Wyler.',
    briefing: 'Wilbo is niet met lege handen uit Dubai gekomen. Vier lastkamelen vol goud, dadels en tapijten wachten in het Heumensoord. Breng ze veilig naar Wyler. De kamelen lopen alleen als er iemand bij ze is, en bij orks blijven ze stokstijf staan. En Grijpgraag de Struikrover heeft de karavaan al gezien.',
    goals: ['Breng minstens 2 van de 4 lastkamelen naar Wyler', 'Brand het rovershol langs de weg plat (mag, hoeft niet)', 'Eindbaas: Grijpgraag de Struikrover', 'Je bouwt in deze missie niets', 'Beloning: Wilbo neemt in de grote slag 2 extra kamelenruiters mee'],
    win: 'De karavaan is in Wyler! In de grote slag neemt Wilbo voortaan 2 extra kamelenruiters mee.',
    lose: 'De karavaan is verloren. Grijpgraag telt tevreden zijn buit.',
    script: () => new KaravaanScript(),
  },
];
export const ALL_MISSIONS = [...MISSIONS, ...SIDE];
