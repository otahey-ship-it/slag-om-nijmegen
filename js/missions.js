// Campagne: de zes missies, en de scripts die een missie aansturen.
// Een missiescript vervangt de ork-AI: het regelt golven, doelen, tips en winst/verlies.
import { TILE } from './util.js';
import { MISSION1 } from './config.js';

export const MISSIONS = [
  {
    nr: 1, id: 'wyler', title: 'Wyler in nood', place: 'Wyler', at: [78, 74], scene: 'poort', playable: true,
    teaser: 'Bouw het dorp op en sla drie aanvallen af.',
    briefing: 'Heer Bommel, de orks zijn de Waal over en Nijmegen is gevallen. Hun verkenners zitten al in de bossen van de Duivelsberg, boven Wyler. Verzamel de dorpelingen, bouw het dorp op en houd stand.',
    goals: ['Bouw een boerderij', 'Bouw een kazerne', 'Train 6 voetsoldaten', 'Overleef 3 aanvalsgolven'],
    win: 'De orks zijn teruggeslagen. Wyler staat nog, en heer Knekkenbreut heeft zich bij je gevoegd.',
    script: () => new WylerScript(),
  },
  { nr: 2, id: 'duivelsberg', title: 'De Duivelsberg', place: 'Duivelsberg', at: [56, 34], playable: false, teaser: 'Verover de uitkijkpost op de stuwwal.' },
  { nr: 3, id: 'zyfflich', title: 'De kerk van Zyfflich', place: 'Zyfflich', at: [80, 22], playable: false, teaser: 'Breek het beleg van de dorpskerk.' },
  { nr: 4, id: 'ooijpolder', title: 'Nacht over de Ooijpolder', place: 'Ooij', at: [56, 13], playable: false, teaser: 'Steek in het donker de polder over.' },
  { nr: 5, id: 'waalbrug', title: 'De Waalbrug', place: 'Waalbrug', at: [21, 7], playable: false, teaser: 'Snijd de orks af van hun aanvoer.' },
  {
    nr: 6, id: 'nijmegen', title: 'Het beleg van Nijmegen', place: 'Nijmegen', at: [22, 27], scene: 'nijmegen', playable: true, skirmish: true,
    teaser: 'De grote slag, met je held en vrienden.',
    briefing: 'Daar ligt ze, de oudste stad van het land. Gorbak Schedelbreker zit op het Valkhof en zijn orks bewaken de muren. Vandaag halen we haar terug.',
    goals: ['Verwoest de burcht op het Valkhof', 'Houd het raadhuis in Wyler overeind'],
    win: 'De rode vlag op het Valkhof is gestreken. Nijmegen is vrij!',
  },
];

// ---------- voortgang (blijft bewaard in de browser) ----------
const KEY = 'slag-om-nijmegen.campagne';
export function loadProgress() {
  try { const p = JSON.parse(localStorage.getItem(KEY) || '{}'); return { done: p.done || [] }; } catch { return { done: [] }; }
}
export function saveWin(id) {
  const p = loadProgress();
  if (!p.done.includes(id)) p.done.push(id);
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* opslaan lukt niet, geen probleem */ }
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
    const units = w.units.map((k, i) => { const u = g.addUnit(k, 'orc', M.spawn[0] + (i % 3), M.spawn[1] + Math.floor(i / 3)); this.attackers.add(u); return u; });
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
    g.msg('Orkse brandstichters hebben een boerderij in brand gestoken!', '#ff7060');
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
