// Spelwereld: units, gebouwen, gevecht, grondstoffen, fog of war.
import { TILE, MAPN, idx, inMap, distToRect, pick } from './util.js';
import { UNITS, BUILDINGS, START, GATHER, VOICES, HEROES, ABILITIES, HERO_BONUS, FRIENDS, REPAIR, BOSS, UPGRADES, DIFFICULTY, KEES, ITEMS, BURCHT, KARAVAAN, SCHOENENDIEF, SCHADUW, BAND, PROEF, IMPACT } from './config.js';
import { GameMap, CITY } from './map.js';
import { findPath, nearestFree } from './path.js';
import { OrcAI } from './ai.js';

let NEXT_ID = 1;
// units waarvan je de upgrades ook ziet (pantser en wapens)
export const UPGRADE_LOOK = ['footman', 'archer', 'crossbow', 'halberd', 'knight'];
export const getNextId = () => NEXT_ID;
export const setNextId = n => { NEXT_ID = Math.max(NEXT_ID, n); };

export class Unit {
  constructor(game, kind, team, tx, ty) {
    const s = UNITS[kind];
    this.game = game; this.id = NEXT_ID++; this.kind = kind; this.team = team; this.stats = s;
    this.x = tx * TILE + 8; this.y = ty * TILE + 8;
    this.hp = s.hp; this.maxHp = s.hp;
    this.dir = 'right'; this.order = null; this.path = null; this.cd = Math.random() * 0.5;
    this.carry = null; this.hidden = false; this.alive = true; this.isUnit = true;
    this.walk = 0; this.atkAnim = 0; this.scan = Math.random() * 0.5; this.repath = 0;
    this.guard = null; this.timer = 0; this.chopping = false;
    this.abilityCd = 0; this.buff = null; this.noFood = false;
  }
  // een missie kan een unit een andere vaardigheid geven (abilityId), bijvoorbeeld de rookbom van de Arend
  get abilityKey() { return this.abilityId || this.stats.ability; }
  get ability() { return this.abilityKey ? ABILITIES[this.abilityKey] : null; }
  get buffed() { return this.buff && this.buff.until > this.game.time ? this.buff : null; }
  get speedMul() { const b = this.buffed; return b ? b.speed : 1; }
  get dmgMul() { const b = this.buffed; return b ? b.dmg : 1; }
  get tx() { return Math.floor(this.x / TILE); }
  get ty() { return Math.floor(this.y / TILE); }
  get rect() { return [this.tx, this.ty, 1, 1]; }
  get name() { return this.title || this.stats.name; }
  get sprite() {
    if (this.look) return this.look;
    if (this.kind === 'vuurschaal' && this.rune) return `vuurschaal~${this.rune}${this.lit ? '~lit' : ''}`;
    if (this.kind === 'hero' && this.game.weapon && this.game.weapon !== 'hamer') return 'hero~' + this.game.weapon;
    if (this.team === 'human' && UPGRADE_LOOK.includes(this.kind)) {
      const up = this.game.upgrades.human, a = up.armor, w = this.stats.ranged ? up.ranged : up.melee;
      if (a || w) return `${this.kind}~${a}${w}`;
    }
    if (this.carry && (this.kind === 'peasant' || this.kind === 'peon')) return this.kind + '_' + this.carry.type;
    return this.stats.sprite;
  }
}

export class Building {
  constructor(game, kind, team, tx, ty, built = true) {
    const s = BUILDINGS[kind];
    this.game = game; this.id = NEXT_ID++; this.kind = kind; this.team = team; this.stats = s;
    this.tx = tx; this.ty = ty; this.size = s.size;
    this.maxHp = s.hp; this.hp = built ? s.hp : Math.max(1, s.hp * 0.1);
    this.built = built; this.progress = built ? 1 : 0;
    this.queue = []; this.trainT = 0; this.rally = null; this.cd = 0; this.builder = null;
    this.alive = true; this.isUnit = false; this.gold = kind === 'goldmine' ? GATHER.mineGold : 0;
    this.flash = 0;
  }
  get rect() { return [this.tx, this.ty, this.size, this.size]; }
  get x() { return (this.tx + this.size / 2) * TILE; }
  get y() { return (this.ty + this.size / 2) * TILE; }
  get name() { return this.stats.name; }
}

const adjRect = (rx, ry, rw, rh) => (x, y) => x >= rx - 1 && x <= rx + rw && y >= ry - 1 && y <= ry + rh && !(x >= rx && x < rx + rw && y >= ry && y < ry + rh);
const inRangeOf = (rx, ry, rw, rh, range) => (x, y) => distToRect(x + 0.5, y + 0.5, rx, ry, rw, rh) <= range;

export class Game {
  // opts.mission: een missiescript uit missions.js (leeg = de grote slag om Nijmegen)
  constructor(opts = {}) {
    this.script = opts.mission || null;
    this.bounds = this.script ? this.script.bounds : { x0: 0, y0: 0, x1: MAPN - 1, y1: MAPN - 1 };
    this.tech = this.script ? this.script.tech : null;
    this.trainedKinds = {};
    this.map = new GameMap();
    this.units = []; this.buildings = []; this.projectiles = []; this.particles = []; this.decals = []; this.floaters = []; this.quakes = [];
    this.players = { human: { gold: START.gold, wood: START.wood }, orc: { gold: 4000, wood: 4000 } };
    this.visible = new Uint8Array(MAPN * MAPN); this.explored = new Uint8Array(MAPN * MAPN);
    this.time = 0; this.fogT = 0; this.messages = []; this.alertT = 0; this.pings = [];
    this.state = 'play'; this.selection = []; this.groups = {};
    this.stats = { trained: 0, lost: 0, killed: 0, gold: 0, wood: 0, built: 0 };
    this.sfx = () => {};
    this.heroId = 'bommel'; this.friends = []; this.friendT = FRIENDS.first; this.revealUntil = 0; this.goldAcc = 0;
    // missie-effecten: nacht, zicht, schade per kant, kruitvaten, een keuzevenster, camera
    this.darkness = 0; this.sightMul = 1; this.orcDmgMul = 1; this.wolfDmgMul = 1; this.bombs = []; this.choice = null; this.camGoal = null;
    this.bridge = opts.bridge || null; this.orcIncome = 1;
    this.upgrades = { human: { melee: 0, armor: 0, ranged: 0 }, orc: { melee: 0, armor: 0, ranged: 0 } };
    // keuzes van de speler: moeilijkheid, voorwerpen van Kees, wapen en bonussen uit de burcht
    this.difficulty = DIFFICULTY[opts.difficulty] ? opts.difficulty : 'normal';
    this.items = opts.items || []; this.weapon = opts.weapon || 'hamer'; this.missionId = opts.missionId || null;
    this.freeBomb = this.items.includes('kruitkist'); this.sideDone = opts.sideDone || []; this.keesT = 0; this.onFind = () => {};
    if (this.script) { this.script.g = this; this.script.setup(this); this.ai = this.script; }
    else { this.setup(); this.ai = new OrcAI(this); }
    this.applyStart();
    this.updateFog(true);
    // de eigen goudmijn is vanaf het begin bekend
    for (let y = 63; y < 72; y++) for (let x = 83; x < 92; x++) this.explored[idx(x, y)] = 1;
  }

  // ---------- opbouw van de beginsituatie ----------
  setup() {
    const B = (k, t, x, y) => this.addBuilding(k, t, x, y, true);
    const U = (k, t, x, y) => this.addUnit(k, t, x, y);
    // Wyler
    this.townhall = B('townhall', 'human', 76, 72);
    B('goldmine', 'neutral', 86, 66);
    // tweede goudmijn verderop (moet je zelf ontdekken)
    const spot = [[62, 86], [60, 84], [64, 88], [58, 86], [66, 84], [56, 82]].find(([x, y]) => this.map.canBuild(x - 1, y - 1, 5));
    if (spot) B('goldmine', 'neutral', spot[0], spot[1]);
    B('farm', 'human', 82, 78);
    [[74, 77], [75, 78], [77, 78], [79, 77]].forEach(([x, y]) => U('peasant', 'human', x, y));
    U('footman', 'human', 72, 74); U('footman', 'human', 72, 76);
    this.hero = U('hero', 'human', 74, 70);
    // Nijmegen (orks)
    this.greathall = B('greathall', 'orc', 31, 14);
    this.orcMine = B('goldmine', 'neutral', 7, 15);
    B('orcbarracks', 'orc', 14, 30); B('orcbarracks', 'orc', 26, 33);
    B('pigfarm', 'orc', 8, 36); B('pigfarm', 'orc', 24, 20); B('pigfarm', 'orc', 16, 17); B('pigfarm', 'orc', 10, 26); B('pigfarm', 'orc', 32, 36);
    B('orctower', 'orc', 35, 23); B('orctower', 'orc', 24, 39); B('orctower', 'orc', 17, 13);
    // uitkijkpost op de Duivelsberg
    B('orctower', 'orc', 53, 31);
    [[52, 34], [55, 34], [51, 30]].forEach(([x, y]) => U('spear', 'orc', x, y));
    U('grunt', 'orc', 54, 29);
    // verdedigers
    [[12, 19], [13, 20], [11, 21], [6, 20]].forEach(([x, y]) => U('peon', 'orc', x, y));
    [[28, 24], [30, 25], [20, 28], [22, 29], [34, 30], [33, 28]].forEach(([x, y]) => U('grunt', 'orc', x, y));
    [[29, 27], [19, 24], [23, 36], [31, 21]].forEach(([x, y]) => U('spear', 'orc', x, y));
    [[18, 34], [27, 29]].forEach(([x, y]) => U('wolf', 'orc', x, y));
    this.gorbak = U('gorbak', 'orc', 32, 19);
    for (const u of this.units) u.guard = [u.x, u.y];
    // gevolg van de keuze bij de Waalbrug (missie 5)
    if (this.bridge === 'opgeblazen') {
      for (let y = 0; y < CITY.y0 - 1; y++) for (let x = 19; x <= 23; x++) if (this.map.terrain[idx(x, y)] === 6) this.map.terrain[idx(x, y)] = 2;
      this.map.renderMinimap();
      this.orcIncome = 0.7;
    }
  }

  get diff() { return DIFFICULTY[this.difficulty]; }

  // moeilijkheid, voorwerpen en burchtbonussen bij de start van een spel
  get hasBase() { return this.buildings.some(b => b.team === 'human' && b.kind === 'townhall'); }
  applyStart() {
    const D = this.diff;
    if (this.hasBase) this.players.human.gold = Math.max(0, this.players.human.gold + D.gold + (this.items.includes('muis') ? 300 : 0));
    this.orcIncome *= D.income;
    // Kees verstoppen, of meenemen als hij al zes keer gevonden is
    const k = KEES[this.missionId];
    if (k && !this.items.includes(k.item)) { const c = this.addUnit('kees', 'neutral', k.at[0], k.at[1]); c.hiding = true; }
    if (Object.values(KEES).every(x => this.items.includes(x.item)) && this.hero) { const c = this.addUnit('kees', 'human', this.hero.tx + 1, this.hero.ty + 1); c.guard = [c.x, c.y]; }
  }

  // bonussen uit de burcht, bij de echte start van de missie
  applyBuffs(buffs = {}) {
    this.startBuffs = buffs;
    if (this.hasBase && buffs.gold) this.players.human.gold += Math.min(BURCHT.goldMax, buffs.gold);
    const heroes = this.units.filter(u => u.team === 'human' && u.stats.hero);
    if (buffs.cafeine) for (const h of heroes) h.buff = { until: this.time + BURCHT.cafeine.dur, speed: BURCHT.cafeine.speed, dmg: 1, color: '#ffd090' };
    if (buffs.gepompt) for (const h of heroes) { h.maxHp = Math.round(h.maxHp * BURCHT.gepompt); h.hp = h.maxHp; }
  }

  // aantal orks in een golf aanpassen aan de moeilijkheid (bazen blijven altijd één)
  scaleWave(kinds) {
    const m = this.diff.waveMul; if (m === 1) return kinds;
    const boss = kinds.filter(k => UNITS[k].boss), rest = kinds.filter(k => !UNITS[k].boss);
    const n = Math.max(1, Math.round(rest.length * m)), out = [];
    for (let i = 0; i < n; i++) out.push(rest[i % rest.length]);
    return rest.length ? [...out, ...boss] : boss;
  }

  updateKees(dt) {
    this.keesT -= dt; if (this.keesT > 0) return; this.keesT = 0.4;
    for (const c of this.units) {
      if (!c.alive || !c.hiding) continue;
      let near = Infinity;
      for (const u of this.units) if (u.alive && u.team === 'human') near = Math.min(near, Math.hypot(u.x - c.x, u.y - c.y) / TILE);
      if (near <= 1.8) {
        const k = KEES[this.missionId], it = ITEMS[k.item];
        c.alive = false; this.items.push(k.item); this.onFind(k.item);
        for (let i = 0; i < 10; i++) this.particles.push({ kind: 'heart', x: c.x, y: c.y - 8, vx: (Math.random() - 0.5) * 30, vy: -25 - Math.random() * 20, life: 1.2 });
        this.msg(`Je hebt Kees gevonden, ${k.where}! Hij had iets bij zich: ${it.name}.`, '#ffd0f0');
        this.msg(`${it.name}: ${it.text}.`, '#ffd0f0');
        this.sfx('meow'); this.sfx('done');
      } else if (near <= 7 && !(c.meowT > this.time)) {
        c.meowT = this.time + 7;
        this.floaters.push({ x: c.x, y: c.y, text: 'miauw?', color: '#ffd0f0', life: 1.6 });
        this.sfx('meow');
      }
    }
  }

  // ---------- helden ----------
  // Vervangt heer Bommel door de gekozen held en zet de bonus klaar.
  chooseHero(id) {
    const h = HEROES.find(x => x.id === id) || HEROES[0];
    this.heroId = h.id; this.heroInfo = h;
    if (h.unit !== 'hero') {
      const old = this.hero; old.alive = false;
      this.units = this.units.filter(u => u !== old);
      this.hero = this.addUnit(h.unit, 'human', old.tx, old.ty);
      this.hero.guard = [this.hero.x, this.hero.y];
    }
    if (h.id === 'bommel') this.players.human.gold += HERO_BONUS.bommelGold;
    if (h.id === 'arend') this.explore(CITY.x0 + 8, CITY.y0 + 6, CITY.x1 - 6, CITY.y1 - 4, 0.45);
    this.friends = HEROES.filter(x => x.id !== h.id).map(x => x.id);
    this.friendT = FRIENDS.first;
  }

  explore(x0, y0, x1, y1, chance = 1) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inMap(x, y) && Math.random() < chance) this.explored[idx(x, y)] = 1;
    this.exploredDirty = true;
  }

  inBounds(x, y) { const b = this.bounds; return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1; }
  allowed(kind) { return !this.tech || this.tech.build.includes(kind) || this.tech.units.includes(kind); }

  get woodTime() { return GATHER.woodTime * (this.heroId === 'knekkenbreut' ? HERO_BONUS.woodTime : 1); }
  get towerMul() { return this.heroId === 'professor' ? HERO_BONUS.towerDmg : 1; }
  unitCost(kind, team = 'human') {
    const c = UNITS[kind].cost;
    if (team === 'human' && kind === 'knight' && this.heroId === 'koen') return { gold: Math.round(c.gold * HERO_BONUS.knightDiscount), wood: Math.round(c.wood * HERO_BONUS.knightDiscount) };
    return c;
  }

  // Een vriend komt te hulp. Ze komen van verschillende kanten de kaart op.
  friendArrives(id, at = null, dest = [78, 74]) {
    const SPOTS = {
      bommel: { at: [93, 70], text: 'Heer Bommel de Beuker rijdt met getrokken beukhamer uit Wyler binnen!', unit: 'hero' },
      knekkenbreut: { at: [90, 50], text: 'Heer Knekkenbreut komt uit de Ooijpolder, op zijn gevechtsschoenen!', unit: 'knekkenbreut' },
      arend: { at: [64, 60], text: 'De Arend glipt ongezien uit Nijmegen en meldt zich.', unit: 'arend' },
      koen: { at: [94, 80], text: 'Koen uit Aalten arriveert met zijn ridders te paard. "Volg mij, mannen!"', unit: 'koen', escort: ['knight', 'knight', 'knight'] },
      professor: { at: [46, 76], text: 'The Wizard of Oss verschijnt in een wolk rook. "Ik was precies op tijd, zoals berekend."', unit: 'professor' },
      wilbo: { at: [80, 94], text: 'Wilbo is terug uit Dubai, met kamelenruiters! "Hallo schatten!"', unit: 'wilbo', escort: ['camel', 'camel', 'camel'] },
    };
    const f = SPOTS[id]; if (!f) return;
    const [x, y] = at || f.at;
    const team = [this.addUnit(f.unit, 'human', x, y)];
    const escort = [...(f.escort || []), ...(id === 'wilbo' && this.sideDone.includes('karavaan') ? Array(KARAVAAN.reward).fill('camel') : [])];
    for (const k of escort) { const u = this.addUnit(k, 'human', x, y); u.noFood = true; team.push(u); }
    if (id === 'bommel') this.hero2 = team[0];
    if (dest) this.commandMove(team, dest[0], dest[1]); else for (const u of team) u.guard = [u.x, u.y];
    for (const u of team) { this.particles.push({ kind: 'ring', x: u.x, y: u.y, r: 26, life: 0.8, max: 0.8, color: '#ffe080' }); }
    this.explore(x - 3, y - 3, x + 3, y + 3);
    this.msg(f.text, '#ffe080');
    this.pings.push({ x, y, t: this.time, color: '#ffe080' });
    this.sfx('friend');
  }

  // ---------- vaardigheden ----------
  abilityAllowed(u) {
    if (!u.ability) return false;
    if (u.stats.hero || !this.tech) return true;
    return !!(this.tech.abilities && this.tech.abilities.includes(u.abilityKey));
  }

  useAbility(u, tx, ty) {
    const a = u.ability; if (!a || !u.alive || !this.abilityAllowed(u)) return false;
    if (a.cost && !(this.freeBomb && u.abilityKey === 'kruitvat') && !this.canAfford(u.team, a.cost)) { if (u.team === 'human') this.msg('Niet genoeg goud voor een kruitvat.', '#ff9070'); return false; }
    if (u.abilityCd > 0) { if (u.team === 'human') this.msg(`${a.name} is nog niet klaar (${Math.ceil(u.abilityCd)} s).`, '#ff9070'); return false; }
    if (a.target) {
      if (tx == null) return false;
      this.leaveTask(u);
      u.order = { type: 'cast', tx, ty }; u.path = null; u.guard = null;
      return true;
    }
    this.castAbility(u);
    return true;
  }

  castAbility(u, tx, ty) {
    const id = u.abilityKey, a = ABILITIES[id];
    if (a.cost) { if (this.freeBomb && id === 'kruitvat') { this.freeBomb = false; this.msg('Een gratis kruitvat uit de kruitkist van Kees!', '#ffd0f0'); } else { if (!this.canAfford(u.team, a.cost)) return; this.pay(u.team, a.cost); } }
    u.abilityCd = a.cd * (id === 'verkenning' && u.team === 'human' && this.sideDone.includes('schaduw') ? SCHADUW.reward.cd : 1); u.atkAnim = 0.3;
    if (id === 'rookbom') { if (this.script && this.script.smoke) this.script.smoke(u); return; }
    if (id === 'kruitvat') {
      this.bombs.push({ x: tx * TILE + 8, y: ty * TILE + 8, at: this.time + a.fuse, team: u.team });
      this.sfx('place');
      return;
    }
    if (id === 'heilig') {
      for (const v of this.units) {
        if (!v.alive || v.hidden || Math.hypot(v.x - u.x, v.y - u.y) > a.radius * TILE) continue;
        if (v.team === u.team) { const h = Math.min(a.heal, v.maxHp - v.hp); if (h > 0) { v.hp += h; this.floaters.push({ x: v.x, y: v.y - 10, text: '+' + Math.round(h), color: '#90ff90', life: 0.9 }); } }
        else if (v.team !== 'neutral' && (v.stats.summoned || v.kind === 'shaman')) this.damage(u, v, a.dmg);
      }
      this.particles.push({ kind: 'ring', x: u.x, y: u.y, r: a.radius * TILE * 1.4, life: 0.7, max: 0.7, color: '#fff8c0' });
      this.sfx('spell');
      return;
    }
    const quote = { beukslag: 'BEUK!', schoenen: 'Tijd om mijn gevechtsschoenen aan te doen!', verkenning: 'Ik weet precies waar ze zitten.', volgmij: 'Volg mij! Currahee!', vuurbal: 'Ignis... eh, vuurbal!', kamelen: 'Schatjes, kom maar hierheen!' }[id];
    if (u.team === 'human') this.msg(`${u.name}: ${quote}`, '#ffe8a0');
    if (id === 'beukslag') {
      const ham = u.kind === 'hero' && this.weapon === 'hamer', rad = a.radius + (ham ? 0.6 : 0);
      for (const e of this.units) if (e.alive && !e.hidden && e.team === 'orc' && Math.hypot(e.x - u.x, e.y - u.y) <= rad * TILE) this.damage(u, e, a.dmg * (ham ? 1.5 : 1));
      this.particles.push({ kind: 'ring', x: u.x, y: u.y, r: rad * TILE * 1.4, life: 0.5, max: 0.5, color: '#fff0c0' });
      for (let i = 0; i < 14; i++) { const an = Math.random() * 6.28; this.particles.push({ kind: 'chip', x: u.x + Math.cos(an) * 10, y: u.y + Math.sin(an) * 6, vx: Math.cos(an) * 50, vy: -30 - Math.random() * 40, life: 0.6 }); }
      this.sfx('collapse');
    } else if (id === 'schoenen') {
      const R = u.team === 'human' && this.sideDone.includes('schoenendief') ? SCHOENENDIEF.reward : { dur: 0, dmg: 0 };
      u.buff = { until: this.time + a.dur + R.dur, speed: a.speed, dmg: a.dmgMul + R.dmg, color: R.dur ? '#ffd860' : '#90d0ff' };
      this.particles.push({ kind: 'ring', x: u.x, y: u.y, r: 20, life: 0.6, max: 0.6, color: '#90d0ff' });
      this.sfx('spell');
    } else if (id === 'verkenning') {
      this.explore(CITY.x0, CITY.y0, CITY.x1, CITY.y1);
      this.revealUntil = this.time + a.dur;
      this.updateFog();
      this.sfx('spell');
    } else if (id === 'volgmij') {
      const R = u.team === 'human' && this.sideDone.includes('band') ? BAND.reward : { dur: 0, radius: 0 }, rad = a.radius + R.radius;
      for (const v of this.units) if (v.alive && v.team === u.team && !v.stats.worker && Math.hypot(v.x - u.x, v.y - u.y) <= rad * TILE) {
        v.buff = { until: this.time + a.dur + R.dur, speed: a.speed, dmg: a.dmgMul, color: '#a0ff90' };
      }
      this.particles.push({ kind: 'ring', x: u.x, y: u.y, r: rad * TILE * 1.4, life: 0.7, max: 0.7, color: '#a0ff90' });
      this.sfx('ready');
    } else if (id === 'vuurbal') {
      const x = tx * TILE + 8, y = ty * TILE + 8;
      if (this.script && this.script.onSpell) this.script.onSpell(u, id, tx, ty, Math.hypot(x - u.x, y - u.y) / 150);
      const PR = u.team === 'human' && this.sideDone.includes('toverproef') ? PROEF.reward : { dmg: 1, cd: 1 };
      u.abilityCd = a.cd * PR.cd;
      this.projectiles.push({ x: u.x, y: u.y, ox: u.x, oy: u.y, target: { x, y, alive: true, point: true }, tx: x, ty: y, dmg: a.dmg * PR.dmg, type: 'fireball', aoe: a.radius, src: u, speed: 150, spin: 0 });
      this.sfx('spell');
    } else if (id === 'kamelen') {
      const n = a.count + (u.team === 'human' && this.sideDone.includes('karavaan') ? KARAVAAN.reward : 0);
      for (let i = 0; i < n; i++) {
        const c = this.addUnit('camel', u.team, u.tx + (i - 1), u.ty + 1); c.noFood = true; c.guard = [c.x, c.y];
        this.particles.push({ kind: 'ring', x: c.x, y: c.y, r: 18, life: 0.6, max: 0.6, color: '#ff9ac8' });
      }
      this.sfx('friend');
    }
  }

  // schermschudden: de renderer kijkt hoe dichtbij het is (wordt niet bewaard)
  quake(amt, x, y) { this.quakes.push({ amt, x, y }); if (this.quakes.length > 12) this.quakes.shift(); }
  dust(x, y, n, sp = 30) { for (let i = 0; i < n; i++) { const an = Math.random() * 6.28; this.particles.push({ kind: 'dust', x: x + Math.cos(an) * 6, y: y + Math.sin(an) * 4, vx: Math.cos(an) * sp * (0.4 + Math.random()), vy: Math.sin(an) * sp * 0.5 - 4, life: 0.7 + Math.random() * 0.5, max: 1.2 }); } }

  areaDamage(src, x, y, radius, dmg, bldMul = 0.6, team = null) {
    const mine = team || (src ? src.team : 'human'), foe = e => e.team !== mine && e.team !== 'neutral';
    for (const e of this.units) if (e.alive && !e.hidden && foe(e) && Math.hypot(e.x - x, e.y - y) <= radius * TILE) this.damage(src, e, dmg);
    for (const b of this.buildings) if (b.alive && foe(b) && distToRect(x / TILE, y / TILE, b.tx, b.ty, b.size, b.size) <= radius) this.damage(src, b, dmg * bldMul);
    this.particles.push({ kind: 'ring', x, y, r: radius * TILE * 1.4, life: 0.5, max: 0.5, color: '#ffa040' });
    this.quake(IMPACT.blast, x, y); this.dust(x, y, 6, 40);
    for (let i = 0; i < 18; i++) this.particles.push({ kind: 'flame', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 40, life: 0.6 + Math.random() * 0.5 });
    this.sfx('collapse');
  }

  doCast(u, o, dt) {
    const range = u.ability.range;
    const d = Math.hypot(u.x / TILE - (o.tx + 0.5), u.y / TILE - (o.ty + 0.5));
    if (d <= range) {
      u.path = null; u.dir = o.tx * TILE + 8 > u.x ? 'right' : 'left';
      this.castAbility(u, o.tx, o.ty); u.order = null; u.guard = [u.x, u.y];
      return;
    }
    if (!u.path || u.repath <= 0) {
      if (!this.setPath(u, inRangeOf(o.tx, o.ty, 1, 1, range - 0.5), o.tx, o.ty)) { u.order = null; return; }
    }
    if (this.moveAlong(u, dt) && u.path && u.path.length === 0) u.path = null;
  }

  addUnit(kind, team, tx, ty) {
    let p = this.map.passable(tx, ty) ? [tx, ty] : nearestFree(this.map, tx, ty);
    if (!p) p = [tx, ty];
    const u = new Unit(this, kind, team, p[0], p[1]);
    if (team === 'orc' && this.difficulty) {
      const D = this.diff;
      u.maxHp = u.hp = Math.round(u.maxHp * D.orcHp);
      if (u.stats.boss && D.bossExtra) { const extra = ['warcry', 'stomp', 'heal'].find(a => !u.stats.boss.includes(a)); u.bossList = [...u.stats.boss, extra]; }
    }
    this.units.push(u);
    return u;
  }

  addBuilding(kind, team, tx, ty, built) {
    const b = new Building(this, kind, team, tx, ty, built);
    this.map.clearTrees(tx, ty, b.size);
    this.buildings.push(b);
    this.map.setOcc(b, b.id);
    return b;
  }

  byId(id) { return this.buildings.find(b => b.id === id); }
  buildingAt(tx, ty) { const id = inMap(tx, ty) ? this.map.occ[idx(tx, ty)] : -1; return id >= 0 ? this.byId(id) : null; }
  unitAtPx(px, py, filter = () => true) {
    let best = null, bd = 9;
    for (const u of this.units) {
      if (!u.alive || u.hidden || !filter(u)) continue;
      const d = Math.hypot(u.x - px, u.y - 3 - py);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }

  // ---------- economie ----------
  foodCap(team) { let f = 0; for (const b of this.buildings) if (b.team === team && b.built && b.stats.food) f += b.stats.food; return Math.min(f, 99); }
  foodUsed(team) {
    let f = 0;
    for (const u of this.units) if (u.alive && u.team === team && !u.noFood) f += u.stats.food || 0;
    for (const b of this.buildings) if (b.team === team) f += b.queue.length;
    return f;
  }
  hasBuilding(team, kind) { return this.buildings.some(b => b.team === team && b.kind === kind && b.built && b.alive); }
  canAfford(team, cost) { const p = this.players[team]; return p.gold >= cost.gold && p.wood >= cost.wood; }
  pay(team, cost, sign = 1) { const p = this.players[team]; p.gold -= sign * cost.gold; p.wood -= sign * cost.wood; }

  msg(text, color = '#f0e0b0') {
    this.messages.push({ text, color, t: this.time });
    if (this.messages.length > 4) this.messages.shift();
  }

  voice(u, kind) {
    if (u.team !== 'human') return;
    const v = VOICES[u.stats.voice];
    if (v) this.msg(`${u.name}: ${pick(v[kind])}`, '#c8d8ff');
  }

  // ---------- commando's (vanuit de speler of AI) ----------
  commandMove(units, tx, ty, attackMove = false) {
    const bb = this.bounds;
    tx = Math.max(bb.x0, Math.min(bb.x1, tx)); ty = Math.max(bb.y0, Math.min(bb.y1, ty));
    const taken = new Set();
    const list = units.filter(u => u.alive);
    list.sort((a, b) => Math.hypot(a.tx - tx, a.ty - ty) - Math.hypot(b.tx - tx, b.ty - ty));
    for (const u of list) {
      let dest = [tx, ty];
      if (list.length > 1 || !this.map.passable(tx, ty)) {
        const f = nearestFree(this.map, tx, ty, taken, 8);
        if (f) dest = f;
      }
      taken.add(dest[1] * MAPN + dest[0]);
      this.leaveTask(u);
      u.order = { type: attackMove ? 'attackmove' : 'move', tx: dest[0], ty: dest[1] };
      u.path = null; u.guard = null;
    }
  }

  commandAttack(units, target) {
    for (const u of units) { if (!u.alive || u === target) continue; this.leaveTask(u); u.order = { type: 'attack', target }; u.path = null; u.guard = null; }
  }

  commandStop(units) { for (const u of units) { this.leaveTask(u); u.order = null; u.path = null; u.guard = [u.x, u.y]; } }

  commandGather(units, target) {
    // target: goudmijn (Building) of boom [tx,ty]
    for (const u of units) {
      if (!u.stats.worker) continue;
      this.leaveTask(u);
      if (Array.isArray(target)) u.order = { type: 'gather', res: 'wood', tree: target, stage: u.carry ? 'return' : 'go' };
      else u.order = { type: 'gather', res: 'gold', mine: target, stage: u.carry ? 'return' : 'go' };
      if (u.carry && u.carry.type !== u.order.res) u.order.stage = 'return';
      u.path = null;
    }
  }

  commandRepair(units, b) {
    for (const u of units) {
      if (!u.stats.worker) continue;
      this.leaveTask(u);
      u.order = { type: 'repair', b }; u.path = null;
    }
  }

  doRepair(u, o, dt) {
    const b = o.b;
    if (!b.alive || b.hp >= b.maxHp) { u.order = null; u.chopping = false; return; }
    const goal = adjRect(...b.rect);
    if (!goal(u.tx, u.ty)) {
      u.chopping = false;
      if (!u.path || u.repath <= -3) { if (!this.setPath(u, goal, b.tx + b.size / 2, b.ty + b.size / 2)) { u.order = null; return; } }
      if (this.moveAlong(u, dt) && !goal(u.tx, u.ty)) u.path = null;
      return;
    }
    u.path = null; u.chopping = true; u.dir = b.x > u.x ? 'right' : 'left';
    b.hp = Math.min(b.maxHp, b.hp + b.maxHp * REPAIR.speed * dt / b.stats.time);
    if (b.burning && b.hp > b.maxHp * 0.6) { b.burning = false; if (b.team === 'human') this.msg(`De brand in de ${b.name.toLowerCase()} is geblust.`, '#a0ff90'); }
    if (Math.random() < dt * 3) { this.particles.push({ kind: 'chip', x: b.x + (Math.random() - 0.5) * 12, y: b.y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, life: 0.4 }); this.sfx('chop'); }
  }

  commandBuild(u, kind, tx, ty) {
    const s = BUILDINGS[kind];
    if (!this.canAfford(u.team, s.cost)) { this.msg('Niet genoeg grondstoffen.', '#ff9070'); return false; }
    if (!this.map.canBuild(tx, ty, s.size)) { this.msg('Je kunt hier niet bouwen.', '#ff9070'); return false; }
    this.pay(u.team, s.cost);
    this.leaveTask(u);
    u.order = { type: 'build', kind, tx, ty, paid: true }; u.path = null;
    return true;
  }

  leaveTask(u) {
    const o = u.order;
    if (o && o.type === 'build' && o.paid) this.pay(u.team, BUILDINGS[o.kind].cost, -1);
    if (u.hidden && o && o.stage === 'inmine') { u.hidden = false; }
  }

  train(b, kind) {
    const s = UNITS[kind];
    if (b.queue.length >= 5) return false;
    if (s.req && !this.hasBuilding(b.team, s.req)) { if (b.team === 'human') this.msg(`Eerst een ${BUILDINGS[s.req].name.toLowerCase()} bouwen.`, '#ff9070'); return false; }
    const cost = this.unitCost(kind, b.team);
    if (!this.canAfford(b.team, cost)) { if (b.team === 'human') this.msg('Niet genoeg grondstoffen.', '#ff9070'); return false; }
    if (this.foodUsed(b.team) + s.food > this.foodCap(b.team)) { if (b.team === 'human') this.msg('Niet genoeg voedsel. Bouw een boerderij.', '#ff9070'); return false; }
    this.pay(b.team, cost);
    b.queue.push(kind);
    return true;
  }

  cancelTrain(b) {
    if (!b.queue.length) return;
    const k = b.queue.pop();
    this.pay(b.team, this.unitCost(k, b.team), -1);
    if (!b.queue.length) b.trainT = 0;
  }

  // ---------- onderzoek in de smederij ----------
  researching(team, id) { return this.buildings.some(b => b.alive && b.team === team && b.research && b.research.id === id); }
  canResearch(b, id) { const lvl = this.upgrades[b.team][id]; return lvl < UPGRADES[id].cost.length && !b.research && !this.researching(b.team, id); }
  research(b, id) {
    if (!this.canResearch(b, id)) return false;
    const cost = UPGRADES[id].cost[this.upgrades[b.team][id]];
    if (!this.canAfford(b.team, cost)) { if (b.team === 'human') this.msg('Niet genoeg grondstoffen.', '#ff9070'); return false; }
    this.pay(b.team, cost);
    b.research = { id, t: 0, cost };
    return true;
  }
  cancelResearch(b) { if (!b.research) return; this.pay(b.team, b.research.cost, -1); b.research = null; }

  cancelConstruction(b) {
    if (b.built) return;
    this.pay(b.team, b.stats.cost, -1);
    this.destroyBuilding(b, false);
  }

  // ---------- update ----------
  update(dt) {
    if (this.state !== 'play' || this.choice) return;
    this.time += dt;
    for (const bm of this.bombs) if (bm.at <= this.time) {
      bm.done = true; this.quake(bm.big ? IMPACT.bigBomb : IMPACT.bomb, bm.x, bm.y); this.dust(bm.x, bm.y, bm.big ? 16 : 8, bm.big ? 70 : 45);
      this.areaDamage(null, bm.x, bm.y, bm.radius || ABILITIES.kruitvat.radius, bm.dmg || ABILITIES.kruitvat.dmg, 1.5, bm.team);
      if (bm.big) for (let i = 0; i < 30; i++) { const an = Math.random() * 6.28, sp = 40 + Math.random() * 80; this.particles.push({ kind: 'flame', x: bm.x, y: bm.y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp * 0.5 - 30, life: 0.8 + Math.random() * 0.6 }); }
      for (let i = 0; i < 16; i++) this.particles.push({ kind: 'smoke', x: bm.x + (Math.random() - 0.5) * 30, y: bm.y + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 20, life: 1 + Math.random() });
    }
    this.bombs = this.bombs.filter(bm => !bm.done);
    this.updateKees(dt);
    if (this.items.includes('halsband')) for (const u of this.units) if (u.alive && u.team === 'human' && u.stats.hero && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + dt * 0.6);
    if (this.heroId === 'wilbo') {
      this.goldAcc += dt * HERO_BONUS.wilboGold;
      if (this.goldAcc >= 1) { const g = Math.floor(this.goldAcc); this.goldAcc -= g; this.players.human.gold += g; this.stats.gold += g; }
    }
    if (this.friends.length) {
      this.friendT -= dt;
      if (this.friendT <= 0) { this.friendT = FRIENDS.every; this.friendArrives(this.friends.shift()); }
    }
    for (const u of this.units) if (u.alive) this.updateUnit(u, dt);
    this.separate();
    for (const b of this.buildings) if (b.alive) this.updateBuilding(b, dt);
    this.updateProjectiles(dt);
    this.updateParticles(dt);
    this.ai.update(dt);
    this.fogT -= dt;
    if (this.fogT <= 0) { this.fogT = 0.2; this.updateFog(); }
    this.alertT -= dt;
    this.units = this.units.filter(u => u.alive);
    this.buildings = this.buildings.filter(b => b.alive);
    this.selection = this.selection.filter(e => e.alive);
    this.checkEnd();
  }

  checkEnd() {
    if (this.script) {
      const r = this.script.checkEnd(this);
      if (r) { this.state = r; this.sfx(r === 'won' ? 'win' : 'lose'); }
      return;
    }
    if (!this.greathall.alive && this.gorbak && this.gorbak.alive && !this.gorbakWarned) { this.gorbakWarned = true; this.msg('De burcht is gevallen, maar Gorbak Schedelbreker leeft nog! Versla hem.', '#ffb080'); }
    if (!this.greathall.alive && !(this.gorbak && this.gorbak.alive)) { this.state = 'won'; this.sfx('win'); }
    else if (!this.buildings.some(b => b.team === 'human' && b.kind === 'townhall' && b.built)) { this.state = 'lost'; this.sfx('lose'); }
  }

  setPath(u, goal, hx, hy) {
    u.path = findPath(this.map, u.tx, u.ty, goal, hx, hy);
    u.repath = 0.8 + Math.random() * 0.4;
    return u.path;
  }

  // beweeg langs pad, true = aangekomen (pad leeg)
  moveAlong(u, dt) {
    if (!u.path || !u.path.length) return true;
    const [nx, ny] = u.path[0];
    if (!this.map.passable(nx, ny)) { u.path = null; return false; }
    const px = nx * TILE + 8, py = ny * TILE + 8;
    const dx = px - u.x, dy = py - u.y, d = Math.hypot(dx, dy);
    const step = u.stats.speed * u.speedMul * TILE * dt;
    if (Math.abs(dx) > 0.5) u.dir = dx > 0 ? 'right' : 'left';
    u.walk += dt;
    if (u.stats.speed >= 3 && Math.random() < dt * IMPACT.dust) this.particles.push({ kind: 'dust', x: u.x - dx / (d || 1) * 6, y: u.y + 2, vx: -dx / (d || 1) * 10 + (Math.random() - 0.5) * 8, vy: -4 - Math.random() * 4, life: 0.6 + Math.random() * 0.3, max: 0.9 });
    if (d <= step) { u.x = px; u.y = py; u.path.shift(); return u.path.length === 0; }
    u.x += dx / d * step; u.y += dy / d * step;
    return false;
  }

  updateUnit(u, dt) {
    if (u.expire && this.time >= u.expire) {
      u.alive = false;
      for (let i = 0; i < 6; i++) this.particles.push({ kind: 'smoke', x: u.x, y: u.y - 6, vx: (Math.random() - 0.5) * 20, vy: -15, life: 0.8 });
      return;
    }
    const sm = u.stats.summon;
    if (sm) {
      u.summonCd = (u.summonCd ?? 6) - dt;
      if (u.summonCd <= 0 && this.findEnemy(u, u.stats.sight)) {
        u.summonCd = sm.cd;
        for (let i = 0; i < sm.count; i++) {
          const w = this.addUnit(sm.kind, u.team, u.tx + (i ? 1 : -1), u.ty + 1);
          w.expire = this.time + sm.life; w.noFood = true;
          this.particles.push({ kind: 'ring', x: w.x, y: w.y, r: 20, life: 0.6, max: 0.6, color: '#80f0ff' });
          if (this.ai.onTrained) this.ai.onTrained(w, true);
        }
        this.sfx('spell');
      }
    }
    u.cd -= dt; u.atkAnim -= dt; u.repath -= dt; u.scan -= dt;
    if (u.abilityCd > 0) u.abilityCd -= dt;
    if (u.stats.boss) this.bossAct(u, dt);
    if (u.hidden && (!u.order || (u.order.stage !== 'inmine' && u.order.type !== 'constructing'))) u.hidden = false;
    const o = u.order;
    if (u.team === 'neutral') return; // wacht tot hij bevrijd wordt
    if (!o) return this.idle(u, dt);
    switch (o.type) {
      case 'move': {
        if (!u.path) { if (!this.setPath(u, (x, y) => x === o.tx && y === o.ty, o.tx, o.ty)) { u.order = null; break; } }
        if (this.moveAlong(u, dt)) { u.order = null; u.path = null; u.guard = [u.x, u.y]; }
        break;
      }
      case 'attackmove': {
        if (u.scan <= 0) {
          u.scan = 0.3;
          const e = this.findEnemy(u, u.stats.sight);
          if (e) { u.order = { type: 'attack', target: e, after: o }; u.path = null; break; }
        }
        if (!u.path) { if (!this.setPath(u, (x, y) => x === o.tx && y === o.ty, o.tx, o.ty)) { u.order = null; break; } }
        if (this.moveAlong(u, dt)) { u.order = null; u.path = null; u.guard = [u.x, u.y]; }
        break;
      }
      case 'attack': this.doAttack(u, o, dt); break;
      case 'gather': this.doGather(u, o, dt); break;
      case 'build': this.doBuild(u, o, dt); break;
      case 'constructing': break;
      case 'cast': this.doCast(u, o, dt); break;
      case 'repair': this.doRepair(u, o, dt); break;
      case 'heal': this.doHeal(u, o, dt); break;
    }
  }

  idle(u, dt) {
    if (u.stats.worker || u.stats.passive || (u.holdFire && u.sneak)) return;
    if (u.scan > 0) return;
    u.scan = 0.4 + Math.random() * 0.2;
    if (u.stats.heal) {
      const h = this.injuredAlly(u, u.stats.sight);
      if (h) { u.order = { type: 'heal', target: h }; u.path = null; if (!u.guard) u.guard = [u.x, u.y]; return; }
    }
    const e = this.findEnemy(u, u.stats.sight);
    if (e) { u.order = { type: 'attack', target: e, leash: true }; u.path = null; if (!u.guard) u.guard = [u.x, u.y]; }
  }

  findEnemy(u, range) {
    let best = null, bd = 1e9;
    const ux = u.x / TILE, uy = u.y / TILE;
    if (!u.stats.onlyBuildings) for (const e of this.units) {
      if (!e.alive || e.hidden || e.team === u.team || e.team === 'neutral' || e.stats.stealth || e.sneak) continue;
      const d = Math.hypot(e.x / TILE - ux, e.y / TILE - uy);
      if (d <= range && d < bd) { bd = d; best = e; }
    }
    if (best) return best;
    for (const b of this.buildings) {
      if (!b.alive || b.team === u.team || b.team === 'neutral') continue;
      const d = distToRect(ux, uy, b.tx, b.ty, b.size, b.size);
      if (d <= range && d < bd) { bd = d; best = b; }
    }
    return best;
  }

  // ---------- eindbazen ----------
  shout(u, text) { this.floaters.push({ x: u.x, y: u.y - 36, text, color: '#ffd040', life: 1.4, big: true }); }

  bossAct(u, dt) {
    if (!u.bcd) u.bcd = {};
    if (!u.announced && u.team === 'orc' && this.isVisible(u)) {
      u.announced = true; this.msg(`${u.name} verschijnt!`, '#ff9040'); this.sfx('alert');
      this.pings.push({ x: u.x / TILE, y: u.y / TILE, t: this.time });
    }
    const foes = (r) => this.units.filter(e => e.alive && !e.hidden && e.team !== u.team && e.team !== 'neutral' && Math.hypot(e.x - u.x, e.y - u.y) <= r * TILE);
    for (const ab of u.bossList || u.stats.boss) {
      const B = BOSS[ab];
      if (B) { u.bcd[ab] = (u.bcd[ab] ?? B.cd * 0.5) - dt; if (u.bcd[ab] > 0) continue; }
      if (ab === 'stomp') {
        const near = foes(B.radius); if (!near.length) continue;
        u.bcd[ab] = B.cd; u.atkAnim = 0.4; this.shout(u, B.text);
        for (const e of near) {
          this.damage(u, e, B.dmg);
          const d = Math.hypot(e.x - u.x, e.y - u.y) || 1, nx = e.x + (e.x - u.x) / d * B.push * TILE, ny = e.y + (e.y - u.y) / d * B.push * TILE;
          if (e.alive && this.map.passable(Math.floor(nx / TILE), Math.floor(ny / TILE))) { e.x = nx; e.y = ny; e.path = null; }
        }
        this.particles.push({ kind: 'ring', x: u.x, y: u.y, r: B.radius * TILE * 1.4, life: 0.5, max: 0.5, color: '#e0c080' });
        this.quake(IMPACT.stomp, u.x, u.y); this.dust(u.x, u.y, 12, 60);
        for (let i = 0; i < 16; i++) { const an = Math.random() * 6.28; this.particles.push({ kind: 'chip', x: u.x + Math.cos(an) * 12, y: u.y + Math.sin(an) * 7, vx: Math.cos(an) * 60, vy: -30 - Math.random() * 40, life: 0.6 }); }
        this.sfx('collapse');
      } else if (ab === 'warcry' || ab === 'howl') {
        if (!foes(u.stats.sight).length) continue;
        u.bcd[ab] = B.cd; this.shout(u, B.text); this.sfx('alert');
        for (const v of this.units) if (v.alive && v.team === u.team && Math.hypot(v.x - u.x, v.y - u.y) <= B.radius * TILE) v.buff = { until: this.time + B.dur, speed: B.speed, dmg: B.dmg, color: '#ff5030' };
        this.particles.push({ kind: 'ring', x: u.x, y: u.y, r: B.radius * TILE * 1.4, life: 0.7, max: 0.7, color: '#ff6040' });
      } else if (ab === 'chain') {
        let from = u, hit = [], t = foes(B.range)[0]; if (!t) continue;
        u.bcd[ab] = B.cd; u.atkAnim = 0.3;
        for (let j = 0; j < B.jumps && t; j++) {
          this.projectiles.push({ x: from.x, y: from.y, ox: from.x, oy: from.y, target: t, tx: t.x, ty: t.y, dmg: B.dmg, type: 'bolt', src: u, speed: 600, spin: 0 });
          hit.push(t); from = t;
          t = this.units.filter(e => e.alive && !e.hidden && e.team !== u.team && e.team !== 'neutral' && !hit.includes(e) && Math.hypot(e.x - from.x, e.y - from.y) <= 4 * TILE)[0];
        }
        this.sfx('zap');
      } else if (ab === 'heal') {
        const hurt = this.units.filter(v => v.alive && v.team === u.team && v.hp < v.maxHp && Math.hypot(v.x - u.x, v.y - u.y) <= B.radius * TILE);
        if (!hurt.length) continue;
        u.bcd[ab] = B.cd;
        for (const v of hurt) { const h = Math.min(B.amount, v.maxHp - v.hp); v.hp += h; this.floaters.push({ x: v.x, y: v.y - 10, text: '+' + Math.round(h), color: '#c090ff', life: 0.8 }); }
        this.particles.push({ kind: 'ring', x: u.x, y: u.y, r: B.radius * TILE * 1.4, life: 0.6, max: 0.6, color: '#c090ff' });
      } else if (ab === 'call') {
        const c = u.stats.call;
        if (u.called || u.hp > u.maxHp * c.at) continue;
        u.called = true; this.shout(u, 'HELP, JONGENS!');
        const grp = c.kinds.map((k, i) => this.addUnit(k, u.team, u.tx + (i % 2 ? 1 : -1), u.ty + (i > 1 ? 1 : -1)));
        for (const v of grp) { this.particles.push({ kind: 'ring', x: v.x, y: v.y, r: 18, life: 0.6, max: 0.6, color: '#ff6040' }); v.guard = [v.x, v.y]; const e = this.findEnemy(v, 8); if (e) v.order = { type: 'attack', target: e }; }
        this.msg(`${u.name} roept versterking!`, '#ff9070');
      }
    }
  }

  injuredAlly(u, range) {
    let best = null, bf = 1;
    for (const v of this.units) {
      if (!v.alive || v.hidden || v.team !== u.team || v === u || v.hp >= v.maxHp || v.stats.summoned) continue;
      if (Math.hypot(v.x - u.x, v.y - u.y) > range * TILE) continue;
      const f = v.hp / v.maxHp; if (f < bf) { bf = f; best = v; }
    }
    return best;
  }

  doHeal(u, o, dt) {
    const t = o.target, H = u.stats.heal;
    if (!t.alive || t.hidden || t.hp >= t.maxHp) { u.order = null; u.path = null; return; }
    const d = Math.hypot(t.x - u.x, t.y - u.y) / TILE;
    if (d <= H.range) {
      u.path = null; if (Math.abs(t.x - u.x) > 1) u.dir = t.x > u.x ? 'right' : 'left';
      if (u.cd <= 0) {
        u.cd = H.cd; u.atkAnim = 0.25;
        const h = Math.min(H.amount * (this.items.includes('wijwater') ? 1.5 : 1), t.maxHp - t.hp); t.hp += h;
        this.floaters.push({ x: t.x, y: t.y - 10, text: '+' + Math.round(h), color: '#90ff90', life: 0.8 });
        this.particles.push({ kind: 'ring', x: t.x, y: t.y, r: 12, life: 0.4, max: 0.4, color: '#c0ffb0' });
      }
      return;
    }
    if (!u.path || u.repath <= 0) { if (!this.setPath(u, (x, y) => Math.hypot(x - t.tx, y - t.ty) <= H.range - 0.5, t.tx, t.ty)) { u.order = null; return; } }
    this.moveAlong(u, dt);
  }

  // bereik met bonus van de heuvel (missie 2)
  rangeOf(u) {
    const r = u.stats.range;
    return r > 1 && this.script && this.script.hill && this.script.hill(u.tx, u.ty) ? r + this.script.hillBonus : r;
  }
  // pantser en schade inclusief upgrades uit de smederij
  armorOf(t) {
    const a = t.stats.armor || 0;
    if (!t.isUnit || t.stats.worker || !this.upgrades[t.team]) return a;
    return a + this.upgrades[t.team].armor * UPGRADES.armor.bonus;
  }
  dmgOf(u) {
    let d = u.stats.dmg * u.dmgMul;
    const up = this.upgrades[u.team];
    if (up && !u.stats.worker && !u.stats.boss && !u.stats.siege) d += u.stats.ranged ? up.ranged * UPGRADES.ranged.bonus : up.melee * UPGRADES.melee.bonus;
    if (u.team === 'orc') { d *= this.orcDmgMul * this.diff.orcDmg; if (u.kind === 'wolf') d *= this.wolfDmgMul; }
    if (u.kind === 'hero' && this.weapon === 'bijl' && u.order && u.order.target && !u.order.target.isUnit) d *= 2;
    if (u.kind === 'arend' && u.team === 'human' && this.sideDone.includes('schaduw')) d *= SCHADUW.reward.dmg;
    return d;
  }

  doAttack(u, o, dt) {
    const t = o.target;
    if (!t.alive || t.hidden || (t.sneak && t.team !== u.team)) { u.order = o.after || null; u.path = null; if (!u.order) u.guard = u.guard || [u.x, u.y]; return; }
    // terug naar de wachtpost als een idle unit te ver achtervolgt
    if (o.leash && u.guard && Math.hypot(u.x - u.guard[0], u.y - u.guard[1]) > 9 * TILE) {
      u.order = { type: 'move', tx: Math.floor(u.guard[0] / TILE), ty: Math.floor(u.guard[1] / TILE) }; u.path = null; return;
    }
    const [rx, ry, rw, rh] = t.rect;
    const range = this.rangeOf(u);
    const d = distToRect(u.x / TILE, u.y / TILE, rx, ry, rw, rh);
    if (d <= (range > 1 ? range : 1.0)) {
      u.path = null;
      if (Math.abs(t.x - u.x) > 1) u.dir = t.x > u.x ? 'right' : 'left';
      if (u.cd <= 0) {
        u.cd = u.stats.cd * (u.kind === 'hero' && this.weapon === 'zwaard' ? 0.75 : 1); u.atkAnim = 0.2;
        let dmg = this.dmgOf(u);
        if (this.script && this.script.attackMul) dmg *= this.script.attackMul(u, t);
        if (u.stats.siege && !t.isUnit) dmg *= u.stats.siege;
        if (u.stats.ranged) this.shoot(u, t, dmg, u.stats.ranged);
        else { this.damage(u, t, dmg); this.sfx('hit'); }
      }
      return;
    }
    if (!u.path || u.repath <= 0 || (u.path.length === 0)) {
      const goal = range > 1 ? inRangeOf(rx, ry, rw, rh, range - 0.3) : adjRect(rx, ry, rw, rh);
      if (!this.setPath(u, goal, rx + rw / 2, ry + rh / 2) || (u.path.partial && u.path.length === 0)) { u.order = o.after || null; return; }
    }
    this.moveAlong(u, dt);
  }

  shoot(u, t, dmg, type) {
    const speed = { arrow: 180, magic: 160, holy: 170, bolt: 320, boulder: 110 }[type] || 140;
    this.projectiles.push({ x: u.x, y: u.y, ox: u.x, oy: u.y, target: t, tx: t.x, ty: t.y, dmg, type, src: u, speed, spin: 0, splash: u.stats.splash || 0 });
    this.sfx(type === 'arrow' ? 'arrow' : type === 'magic' || type === 'holy' || type === 'bolt' ? 'zap' : 'throw');
  }

  damage(src, t, base) {
    if (!t.alive) return;
    const ss = src && src.stats;
    if (ss && ss.vsBig && t.stats.big) base *= ss.vsBig;
    const armor = Math.max(0, this.armorOf(t) - ((ss && ss.pierce) || 0));
    const dmg = Math.max(1, Math.round((base - armor) * (0.6 + Math.random() * 0.4)));
    if (t.isUnit) t.hurtT = this.time;
    if (ss && ss.boss && ss.boss.includes('fire') && !t.isUnit && t.team === 'human' && t.built && !t.burning) { t.burning = true; this.msg(`${src.name} steekt de ${t.name.toLowerCase()} in brand!`, '#ff7060'); }
    t.hp -= dmg; t.flash = 0.12;
    this.floaters.push({ x: t.x + (Math.random() * 6 - 3), y: t.y - 10, text: '-' + dmg, color: t.team === 'human' ? '#ff6050' : '#ffe080', life: 0.9 });
    // vonken als een klap op metaal of steen landt (melee tegen pantser of een gebouw)
    if (ss && ss.range <= 1.5 && src.isUnit && (!t.isUnit || this.armorOf(t) > 0)) {
      const hx = t.x + (src.x - t.x) * 0.3, hy = t.y + (src.y - t.y) * 0.3;
      for (let i = 0; i < 5; i++) { const an = Math.random() * 6.28; this.particles.push({ kind: 'spark', x: hx, y: hy - (t.isUnit ? 6 : 10), vx: Math.cos(an) * (50 + Math.random() * 60), vy: Math.sin(an) * 40 - 30, life: 0.18 + Math.random() * 0.15 }); }
    }
    if (t.isUnit) for (let i = 0; i < 4; i++) this.particles.push({ kind: 'blood', x: t.x, y: t.y - 4, vx: (Math.random() - 0.5) * 40, vy: -Math.random() * 40, life: 0.5 });
    else for (let i = 0; i < 2; i++) this.particles.push({ kind: 'chip', x: t.x + (Math.random() - 0.5) * t.size * 10, y: t.y, vx: (Math.random() - 0.5) * 30, vy: -Math.random() * 40, life: 0.5 });
    if (t.team === 'human' && this.alertT <= 0 && src && src.team === 'orc') {
      this.alertT = 10; this.msg('We worden aangevallen!', '#ff7060'); this.sfx('alert');
      this.pings.push({ x: t.x / TILE, y: t.y / TILE, t: this.time });
    }
    // terugvechten
    if (t.isUnit && src && src.alive && !t.stats.worker && !t.stats.onlyBuildings && (!t.order || t.order.type === 'move' && t.team === 'orc')) {
      if (!t.order) { t.order = { type: 'attack', target: src, leash: true }; t.path = null; if (!t.guard) t.guard = [t.x, t.y]; }
    }
    if (t.isUnit && t.stats.worker && !t.order && src && src.isUnit) {
      // werkers vluchten niet, maar AI-verdediging wordt gewaarschuwd
    }
    if (t.team === 'orc' && src) this.ai.onAttacked(t, src);
    if (t.hp <= 0) this.kill(t, src);
  }

  kill(t, src) {
    t.alive = false;
    if (t.isUnit) {
      if (!t.stats.summoned) this.decals.push({ kind: 'corpse', x: t.x, y: t.y, t: this.time, sprite: t.sprite, dir: t.dir, sc: t.stats.scale || 1 });
      this.sfx('die');
      if (t.team === 'human') this.stats.lost++; else this.stats.killed++;
      if (t.stats.boss) { this.msg(`${t.name} is verslagen!`, '#ffe080'); this.sfx('done'); this.quake(IMPACT.bossDie, t.x, t.y); this.dust(t.x, t.y, 14, 50); for (let i = 0; i < 20; i++) this.particles.push({ kind: 'flame', x: t.x + (Math.random() - 0.5) * 24, y: t.y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 30, life: 0.6 + Math.random() * 0.5 }); }
      if (t.stats.hero && t.team === 'human') this.msg(`${t.name} is gevallen...`, '#ff7060');
    } else this.destroyBuilding(t, true, src);
  }

  destroyBuilding(b, rubble = true) {
    b.alive = false;
    this.map.setOcc(b, -1);
    if (rubble) {
      // instorten: het gebouw zakt in elkaar, daarna blijft puin liggen
      const ct = IMPACT.collapseTime;
      if (b.built && b.stats.size) { this.decals.push({ kind: 'collapse', b: b.kind, tx: b.tx, ty: b.ty, size: b.size, x: b.x, y: b.y, t: this.time }); this.quake(IMPACT.collapse + b.size * 1.5, b.x, b.y); this.dust(b.x, b.y + b.size * 4, 10 + b.size * 4, 30 + b.size * 10); }
      this.decals.push({ kind: 'rubble', x: b.tx * TILE, y: b.ty * TILE, size: b.size, t: this.time + (b.built ? ct * 0.6 : 0) }); this.sfx('collapse');
      for (let i = 0; i < 14; i++) this.particles.push({ kind: 'smoke', x: b.x + (Math.random() - 0.5) * b.size * 14, y: b.y + (Math.random() - 0.5) * b.size * 10, vx: (Math.random() - 0.5) * 8, vy: -10 - Math.random() * 10, life: 1.5 + Math.random() });
      if (b.team === 'orc') this.stats.killed++;
    }
    if (b.builder) { const u = b.builder; u.hidden = false; u.order = null; const p = nearestFree(this.map, b.tx, b.ty); if (p) { u.x = p[0] * TILE + 8; u.y = p[1] * TILE + 8; } b.builder = null; }
    if (b.kind === 'goldmine') this.msg('Een goudmijn is uitgeput.', '#f0e0b0');
  }

  // ---------- verzamelen ----------
  nearestDropoff(u, res) {
    let best = null, bd = 1e9;
    for (const b of this.buildings) {
      if (!b.alive || b.team !== u.team || !b.built || !b.stats.dropoff || !b.stats.dropoff.includes(res)) continue;
      const d = distToRect(u.x / TILE, u.y / TILE, b.tx, b.ty, b.size, b.size);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  nearestTree(x, y, r = 14) {
    let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const tx = x + dx, ty = y + dy;
      if (!inMap(tx, ty) || this.map.wood[idx(tx, ty)] <= 0) continue;
      // moet een vrije buurtile hebben
      let open = false;
      for (let j = -1; j <= 1 && !open; j++) for (let i = -1; i <= 1; i++) if (this.map.passable(tx + i, ty + j)) { open = true; break; }
      if (!open) continue;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = [tx, ty]; }
    }
    return best;
  }

  doGather(u, o, dt) {
    const map = this.map;
    if (o.stage === 'go') {
      if (o.res === 'gold') {
        const m = o.mine;
        if (!m.alive) { u.order = null; return; }
        if (!u.path) { if (!this.setPath(u, adjRect(...m.rect), m.tx + 1, m.ty + 1)) { u.order = null; return; } }
        if (this.moveAlong(u, dt)) {
          if (adjRect(...m.rect)(u.tx, u.ty)) { o.stage = 'inmine'; u.hidden = true; u.timer = GATHER.goldTime; u.path = null; }
          else u.path = null;
        }
      } else {
        let [tx, ty] = o.tree;
        if (map.wood[idx(tx, ty)] <= 0) {
          const t = this.nearestTree(tx, ty);
          if (!t) { u.order = null; return; }
          o.tree = t; u.path = null; [tx, ty] = t;
        }
        if (!u.path) { if (!this.setPath(u, adjRect(tx, ty, 1, 1), tx, ty)) { u.order = null; return; } }
        if (this.moveAlong(u, dt)) {
          if (adjRect(tx, ty, 1, 1)(u.tx, u.ty)) { o.stage = 'chop'; u.timer = this.woodTime; u.path = null; u.dir = tx * TILE + 8 > u.x ? 'right' : 'left'; }
          else { // onbereikbaar: ander bomen proberen
            const t = this.nearestTree(u.tx, u.ty, 6); if (!t) { u.order = null; return; }
            o.tree = t; u.path = null;
          }
        }
      }
      return;
    }
    if (o.stage === 'inmine') {
      u.timer -= dt;
      if (u.timer <= 0) {
        const m = o.mine;
        u.hidden = false;
        if (!m.alive) { u.order = null; return; }
        const got = Math.min(GATHER.carry, m.gold);
        m.gold -= got;
        u.carry = { type: 'gold', amount: got };
        if (m.gold <= 0) this.destroyBuilding(m, false);
        const drop = this.nearestDropoff(u, 'gold');
        const p = nearestFree(map, drop ? Math.floor(drop.x / TILE) : m.tx + 1, drop ? Math.floor(drop.y / TILE) : m.ty + 3, null, 1) || nearestFree(map, m.tx + 1, m.ty + 3);
        // zet de werker naast de mijn, aan de kant van het depot
        const side = this.sideTile(m, drop);
        if (side) { u.x = side[0] * TILE + 8; u.y = side[1] * TILE + 8; } else if (p) { u.x = p[0] * TILE + 8; u.y = p[1] * TILE + 8; }
        o.stage = 'return'; u.path = null;
      }
      return;
    }
    if (o.stage === 'chop') {
      u.timer -= dt; u.chopping = true;
      if (Math.random() < dt * 2) { this.particles.push({ kind: 'chip', x: o.tree[0] * TILE + 8, y: o.tree[1] * TILE + 10, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, life: 0.4 }); this.sfx('chop', u); }
      if (map.wood[idx(o.tree[0], o.tree[1])] <= 0) { o.stage = 'go'; u.chopping = false; return; }
      if (u.timer <= 0) {
        u.chopping = false;
        const got = map.chop(o.tree[0], o.tree[1], GATHER.carry);
        u.carry = { type: 'wood', amount: got };
        o.stage = 'return'; u.path = null;
      }
      return;
    }
    if (o.stage === 'return') {
      if (!u.carry) { o.stage = 'go'; return; }
      const drop = this.nearestDropoff(u, u.carry.type);
      if (!drop) { u.order = null; if (u.team === 'human') this.msg('Er is geen gebouw om grondstoffen af te leveren.', '#ff9070'); return; }
      if (!u.path || u.repath <= -5) { if (!this.setPath(u, adjRect(...drop.rect), drop.tx + 1, drop.ty + 1)) { u.order = null; return; } }
      if (this.moveAlong(u, dt)) {
        if (adjRect(...drop.rect)(u.tx, u.ty)) {
          const p = this.players[u.team];
          p[u.carry.type] += u.carry.amount;
          if (u.team === 'human') this.stats[u.carry.type] += u.carry.amount;
          u.carry = null; o.stage = 'go'; u.path = null;
          if (o.res === 'gold' && !o.mine.alive) u.order = null;
        } else u.path = null;
      }
    }
  }

  sideTile(m, drop) {
    // vrije tile rond de mijn, het dichtst bij het depot
    const tx = drop ? drop.x / TILE : m.x / TILE, ty = drop ? drop.y / TILE : m.y / TILE + 4;
    let best = null, bd = 1e9;
    for (let y = m.ty - 1; y <= m.ty + m.size; y++) for (let x = m.tx - 1; x <= m.tx + m.size; x++) {
      if (!adjRect(...m.rect)(x, y) || !this.map.passable(x, y)) continue;
      const d = Math.hypot(x + 0.5 - tx, y + 0.5 - ty);
      if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  }

  // ---------- bouwen ----------
  doBuild(u, o, dt) {
    const s = BUILDINGS[o.kind];
    const goal = adjRect(o.tx, o.ty, s.size, s.size);
    if (!u.path) { if (!this.setPath(u, goal, o.tx + s.size / 2, o.ty + s.size / 2)) { this.failBuild(u, o); return; } }
    if (!this.moveAlong(u, dt)) return;
    if (!goal(u.tx, u.ty)) { u.path = null; if (u.repath < -3) this.failBuild(u, o); return; }
    // units uit de weg duwen
    for (const v of this.units) {
      if (v === u || !v.alive || v.hidden) continue;
      if (v.tx >= o.tx && v.tx < o.tx + s.size && v.ty >= o.ty && v.ty < o.ty + s.size) {
        const p = nearestFree(this.map, o.tx + s.size, o.ty + s.size);
        if (p) { v.x = p[0] * TILE + 8; v.y = p[1] * TILE + 8; v.path = null; }
      }
    }
    if (!this.map.canBuild(o.tx, o.ty, s.size)) { this.failBuild(u, o); return; }
    const b = this.addBuilding(o.kind, u.team, o.tx, o.ty, false);
    b.builder = u; u.hidden = true; u.order = { type: 'constructing', b }; u.path = null;
    this.sfx('place');
  }

  failBuild(u, o) {
    this.pay(u.team, BUILDINGS[o.kind].cost, -1);
    if (u.team === 'human') this.msg('Bouwen mislukt: de plek is niet bereikbaar of bezet.', '#ff9070');
    u.order = null; u.path = null;
  }

  updateBuilding(b, dt) {
    b.flash -= dt;
    if (!b.built) {
      if (!b.builder || !b.builder.alive) return;
      b.progress += dt / b.stats.time;
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.9 * dt / b.stats.time);
      if (b.progress >= 1) {
        b.progress = 1; b.built = true;
        const u = b.builder; b.builder = null;
        u.hidden = false; u.order = null;
        const p = nearestFree(this.map, b.tx + Math.floor(b.size / 2), b.ty + b.size);
        if (p) { u.x = p[0] * TILE + 8; u.y = p[1] * TILE + 8; }
        if (b.team === 'human') { this.msg(`${b.name} is klaar.`, '#a0ff90'); this.sfx('done'); this.stats.built++; }
      }
      return;
    }
    if (b.research) {
      const R = b.research, U = UPGRADES[R.id];
      R.t += dt;
      if (R.t >= U.time) {
        const lvl = ++this.upgrades[b.team][R.id]; b.research = null;
        if (b.team === 'human') { this.msg(`${U.name} niveau ${lvl} is klaar! ${U.text}`, '#a0ff90'); this.sfx('done'); }
        for (let i = 0; i < 12; i++) this.particles.push({ kind: 'flame', x: b.x + (Math.random() - 0.5) * 20, y: b.y, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 30, life: 0.6 });
      }
    }
    if (b.queue.length) {
      const k = b.queue[0], s = UNITS[k];
      b.trainT += dt;
      if (b.trainT >= s.time) {
        const p = nearestFree(this.map, b.tx + Math.floor(b.size / 2), b.ty + b.size);
        if (p) {
          b.queue.shift(); b.trainT = 0;
          const u = this.addUnit(k, b.team, p[0], p[1]);
          this.trainedKinds[k] = (this.trainedKinds[k] || 0) + (b.team === 'human' ? 1 : 0);
          if (b.team === 'human') { this.stats.trained++; this.msg(`${s.name} is klaar voor de strijd.`, '#a0ff90'); this.sfx('ready'); }
          if (b.rally) {
            if (b.rally.mine && u.stats.worker) this.commandGather([u], b.rally.mine);
            else if (b.rally.tree && u.stats.worker) this.commandGather([u], b.rally.tree);
            else this.commandMove([u], b.rally.tx, b.rally.ty);
          } else u.guard = [u.x, u.y];
          if (b.team === 'orc') this.ai.onTrained(u);
        }
      }
    }
    const atk = b.stats.attack;
    if (atk) {
      b.cd -= dt;
      if (b.cd <= 0) {
        let best = null, bd = 1e9;
        for (const e of this.units) {
          if (!e.alive || e.hidden || e.team === b.team || e.team === 'neutral' || e.stats.stealth || e.sneak) continue;
          const d = distToRect(e.x / TILE, e.y / TILE, b.tx, b.ty, b.size, b.size);
          if (d <= atk.range + (this.script && this.script.hill && this.script.hill(b.tx, b.ty) ? this.script.hillBonus : 0) && d < bd) { bd = d; best = e; }
        }
        if (best) {
          b.cd = atk.cd;
          this.projectiles.push({ x: b.x, y: b.y, ox: b.x, oy: b.y, target: best, tx: best.x, ty: best.y, dmg: (atk.dmg + (this.upgrades[b.team] ? this.upgrades[b.team].ranged * UPGRADES.ranged.bonus : 0)) * (b.team === 'human' ? this.towerMul : 1), type: atk.ranged, src: b, speed: 170, spin: 0 });
          this.sfx('arrow');
        } else b.cd = 0.3;
      }
    }
    if (b.burning) {
      b.hp -= REPAIR.burn * dt;
      if (Math.random() < dt * 12) this.particles.push({ kind: 'fire', x: b.x + (Math.random() - 0.5) * b.size * 10, y: b.ty * TILE + 8 + Math.random() * 6, vx: 4 + Math.random() * 4, vy: -14 - Math.random() * 8, life: 1.2 });
      if (b.hp <= 0) { this.kill(b, null); return; }
    }
    // rook en vuur bij schade
    const r = b.hp / b.maxHp;
    if (b.built && r < 0.5 && Math.random() < dt * (r < 0.25 ? 10 : 4)) {
      this.particles.push({ kind: r < 0.25 ? 'fire' : 'smoke', x: b.x + (Math.random() - 0.5) * b.size * 10, y: b.ty * TILE + 8 + Math.random() * 6, vx: 4 + Math.random() * 4, vy: -14 - Math.random() * 8, life: 1.2 });
    }
  }

  // ---------- projectielen & deeltjes ----------
  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.target.alive && !p.target.point) { p.tx = p.target.x; p.ty = p.target.y; }
      if (p.type === 'fireball' && Math.random() < 0.6) this.particles.push({ kind: 'flame', x: p.x, y: p.y, vx: (Math.random() - 0.5) * 10, vy: -10, life: 0.35 });
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), step = p.speed * dt;
      p.spin += dt * 20;
      p.ang = Math.atan2(dy, dx);
      if (d <= step) {
        p.done = true;
        if (p.aoe) this.areaDamage(p.src, p.tx, p.ty, p.aoe, p.dmg);
        else {
          if (p.target.alive) this.damage(p.src, p.target, p.dmg);
          if (p.splash && p.src) {
            const mine = p.src.team;
            for (const e of this.units) if (e.alive && e !== p.target && !e.hidden && e.team !== mine && e.team !== 'neutral' && Math.hypot(e.x - p.tx, e.y - p.ty) <= p.splash * TILE) this.damage(p.src, e, p.dmg * 0.4);
            this.quake(IMPACT.siege, p.tx, p.ty); this.dust(p.tx, p.ty, 5, 35);
            for (let i = 0; i < 8; i++) this.particles.push({ kind: 'chip', x: p.tx, y: p.ty, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, life: 0.6 });
            this.sfx('collapse');
          }
        }
      } else { p.x += dx / d * step; p.y += dy / d * step; }
    }
    this.projectiles = this.projectiles.filter(p => !p.done);
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
      if (p.kind === 'blood' || p.kind === 'chip') p.vy += 160 * dt;
      else if (p.kind === 'spark') p.vy += 220 * dt;
      else if (p.kind === 'dust') { p.vx *= 1 - dt * 2.5; p.vy *= 1 - dt * 2.5; }
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.y -= 14 * dt; }
    this.floaters = this.floaters.filter(f => f.life > 0);
    this.decals = this.decals.filter(d => this.time - d.t < (d.kind === 'corpse' ? 40 : d.kind === 'collapse' ? IMPACT.collapseTime : 180));
  }

  // units een beetje uit elkaar duwen zodat ze niet op één pixel staan
  separate() {
    const us = this.units;
    for (let i = 0; i < us.length; i++) {
      const a = us[i]; if (!a.alive || a.hidden) continue;
      for (let j = i + 1; j < us.length; j++) {
        const b = us[j]; if (!b.alive || b.hidden) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (Math.abs(dx) > 8 || Math.abs(dy) > 8) continue;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d >= 8) continue;
        const push = (8 - d) * 0.25, nx = dx / d, ny = dy / d;
        const aMove = a.path && a.path.length, bMove = b.path && b.path.length;
        if (!aMove) this.nudge(a, -nx * push, -ny * push);
        if (!bMove) this.nudge(b, nx * push, ny * push);
      }
    }
  }
  nudge(u, dx, dy) {
    const nx = u.x + dx, ny = u.y + dy;
    if (this.map.passable(Math.floor(nx / TILE), Math.floor(ny / TILE))) { u.x = nx; u.y = ny; }
  }

  // ---------- fog of war ----------
  updateFog(first = false) {
    const V = this.visible, E = this.explored, bb = this.bounds;
    V.fill(0);
    const mark = (cx, cy, r) => {
      const r2 = r * r;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r2 + r) continue;
        const x = cx + dx, y = cy + dy;
        if (x < bb.x0 || y < bb.y0 || x > bb.x1 || y > bb.y1) continue;
        const i = y * MAPN + x;
        if (!E[i]) { E[i] = 1; this.exploredDirty = true; }
        V[i] = 1;
      }
    };
    const sm = this.darkness > 0 && this.items.includes('lantaarn') ? Math.min(1, this.sightMul + 0.25) : this.sightMul, kijker = this.items.includes('verrekijker') ? 2 : 0;
    for (const u of this.units) if (u.alive && u.team === 'human') mark(u.tx, u.ty, Math.max(2, Math.round((u.stats.sight + 1 + (u.stats.hero ? kijker : 0)) * sm)));
    for (const b of this.buildings) if (b.alive && b.team === 'human') mark(Math.floor(b.x / TILE), Math.floor(b.y / TILE), b.stats.sight + Math.ceil(b.size / 2));
    if (this.time < this.revealUntil) for (let y = CITY.y0; y <= CITY.y1; y++) for (let x = CITY.x0; x <= CITY.x1; x++) V[y * MAPN + x] = 1;
    if (first) this.exploredDirty = true;
  }

  isVisible(e) {
    if (e.team === 'human') return true;
    if (e.isUnit) return !!this.visible[idx(e.tx, e.ty)];
    for (let j = 0; j < e.size; j++) for (let i = 0; i < e.size; i++) if (this.explored[idx(e.tx + i, e.ty + j)]) return true;
    return false;
  }
}
