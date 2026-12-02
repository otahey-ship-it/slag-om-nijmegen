// Spelwereld: units, gebouwen, gevecht, grondstoffen, fog of war.
import { TILE, MAPN, idx, inMap, distToRect, pick } from './util.js';
import { UNITS, BUILDINGS, START, GATHER, VOICES } from './config.js';
import { GameMap, CITY } from './map.js';
import { findPath, nearestFree } from './path.js';
import { OrcAI } from './ai.js';

let NEXT_ID = 1;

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
  }
  get tx() { return Math.floor(this.x / TILE); }
  get ty() { return Math.floor(this.y / TILE); }
  get rect() { return [this.tx, this.ty, 1, 1]; }
  get name() { return this.stats.name; }
  get sprite() {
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
  constructor() {
    this.map = new GameMap();
    this.units = []; this.buildings = []; this.projectiles = []; this.particles = []; this.decals = []; this.floaters = [];
    this.players = { human: { gold: START.gold, wood: START.wood }, orc: { gold: 4000, wood: 4000 } };
    this.visible = new Uint8Array(MAPN * MAPN); this.explored = new Uint8Array(MAPN * MAPN);
    this.time = 0; this.fogT = 0; this.messages = []; this.alertT = 0; this.pings = [];
    this.state = 'play'; this.selection = []; this.groups = {};
    this.stats = { trained: 0, lost: 0, killed: 0, gold: 0, wood: 0, built: 0 };
    this.sfx = () => {};
    this.setup();
    this.ai = new OrcAI(this);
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
  }

  addUnit(kind, team, tx, ty) {
    let p = this.map.passable(tx, ty) ? [tx, ty] : nearestFree(this.map, tx, ty);
    if (!p) p = [tx, ty];
    const u = new Unit(this, kind, team, p[0], p[1]);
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
    for (const u of this.units) if (u.alive && u.team === team) f += u.stats.food || 0;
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
    if (!this.canAfford(b.team, s.cost)) { if (b.team === 'human') this.msg('Niet genoeg grondstoffen.', '#ff9070'); return false; }
    if (this.foodUsed(b.team) + s.food > this.foodCap(b.team)) { if (b.team === 'human') this.msg('Niet genoeg voedsel. Bouw een boerderij.', '#ff9070'); return false; }
    this.pay(b.team, s.cost);
    b.queue.push(kind);
    return true;
  }

  cancelTrain(b) {
    if (!b.queue.length) return;
    const k = b.queue.pop();
    this.pay(b.team, UNITS[k].cost, -1);
    if (!b.queue.length) b.trainT = 0;
  }

  cancelConstruction(b) {
    if (b.built) return;
    this.pay(b.team, b.stats.cost, -1);
    this.destroyBuilding(b, false);
  }

  // ---------- update ----------
  update(dt) {
    if (this.state !== 'play') return;
    this.time += dt;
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
    if (!this.greathall.alive) { this.state = 'won'; this.sfx('win'); }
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
    const step = u.stats.speed * TILE * dt;
    if (Math.abs(dx) > 0.5) u.dir = dx > 0 ? 'right' : 'left';
    u.walk += dt;
    if (d <= step) { u.x = px; u.y = py; u.path.shift(); return u.path.length === 0; }
    u.x += dx / d * step; u.y += dy / d * step;
    return false;
  }

  updateUnit(u, dt) {
    u.cd -= dt; u.atkAnim -= dt; u.repath -= dt; u.scan -= dt;
    if (u.hidden && (!u.order || (u.order.stage !== 'inmine' && u.order.type !== 'constructing'))) u.hidden = false;
    const o = u.order;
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
    }
  }

  idle(u, dt) {
    if (u.stats.worker) return;
    if (u.scan > 0) return;
    u.scan = 0.4 + Math.random() * 0.2;
    const e = this.findEnemy(u, u.stats.sight);
    if (e) { u.order = { type: 'attack', target: e, leash: true }; u.path = null; if (!u.guard) u.guard = [u.x, u.y]; }
  }

  findEnemy(u, range) {
    let best = null, bd = 1e9;
    const ux = u.x / TILE, uy = u.y / TILE;
    for (const e of this.units) {
      if (!e.alive || e.hidden || e.team === u.team || e.team === 'neutral') continue;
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

  doAttack(u, o, dt) {
    const t = o.target;
    if (!t.alive || t.hidden) { u.order = o.after || null; u.path = null; if (!u.order) u.guard = u.guard || [u.x, u.y]; return; }
    // terug naar de wachtpost als een idle unit te ver achtervolgt
    if (o.leash && u.guard && Math.hypot(u.x - u.guard[0], u.y - u.guard[1]) > 9 * TILE) {
      u.order = { type: 'move', tx: Math.floor(u.guard[0] / TILE), ty: Math.floor(u.guard[1] / TILE) }; u.path = null; return;
    }
    const [rx, ry, rw, rh] = t.rect;
    const range = u.stats.range;
    const d = distToRect(u.x / TILE, u.y / TILE, rx, ry, rw, rh);
    if (d <= (range > 1 ? range : 1.0)) {
      u.path = null;
      if (Math.abs(t.x - u.x) > 1) u.dir = t.x > u.x ? 'right' : 'left';
      if (u.cd <= 0) {
        u.cd = u.stats.cd; u.atkAnim = 0.2;
        if (u.stats.ranged) this.shoot(u, t, u.stats.dmg, u.stats.ranged);
        else { this.damage(u, t, u.stats.dmg); this.sfx('hit'); }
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
    this.projectiles.push({ x: u.x, y: u.y, ox: u.x, oy: u.y, target: t, tx: t.x, ty: t.y, dmg, type, src: u, speed: type === 'arrow' ? 180 : 140, spin: 0 });
    this.sfx(type === 'arrow' ? 'arrow' : 'throw');
  }

  damage(src, t, base) {
    if (!t.alive) return;
    const armor = t.stats.armor || 0;
    const dmg = Math.max(1, Math.round((base - armor) * (0.6 + Math.random() * 0.4)));
    t.hp -= dmg; t.flash = 0.12;
    this.floaters.push({ x: t.x + (Math.random() * 6 - 3), y: t.y - 10, text: '-' + dmg, color: t.team === 'human' ? '#ff6050' : '#ffe080', life: 0.9 });
    if (t.isUnit) for (let i = 0; i < 4; i++) this.particles.push({ kind: 'blood', x: t.x, y: t.y - 4, vx: (Math.random() - 0.5) * 40, vy: -Math.random() * 40, life: 0.5 });
    else for (let i = 0; i < 2; i++) this.particles.push({ kind: 'chip', x: t.x + (Math.random() - 0.5) * t.size * 10, y: t.y, vx: (Math.random() - 0.5) * 30, vy: -Math.random() * 40, life: 0.5 });
    if (t.team === 'human' && this.alertT <= 0 && src && src.team === 'orc') {
      this.alertT = 10; this.msg('We worden aangevallen!', '#ff7060'); this.sfx('alert');
      this.pings.push({ x: t.x / TILE, y: t.y / TILE, t: this.time });
    }
    // terugvechten
    if (t.isUnit && src && src.alive && !t.stats.worker && (!t.order || t.order.type === 'move' && t.team === 'orc')) {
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
      this.decals.push({ kind: 'corpse', x: t.x, y: t.y, t: this.time });
      this.sfx('die');
      if (t.team === 'human') this.stats.lost++; else this.stats.killed++;
      if (t === this.gorbak) this.msg('Gorbak Schedelbreker is verslagen!', '#ffe080');
      if (t === this.hero) this.msg('Heer Bommel is gevallen...', '#ff7060');
    } else this.destroyBuilding(t, true, src);
  }

  destroyBuilding(b, rubble = true) {
    b.alive = false;
    this.map.setOcc(b, -1);
    if (rubble) { this.decals.push({ kind: 'rubble', x: b.tx * TILE, y: b.ty * TILE, size: b.size, t: this.time }); this.sfx('collapse');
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
          if (adjRect(tx, ty, 1, 1)(u.tx, u.ty)) { o.stage = 'chop'; u.timer = GATHER.woodTime; u.path = null; u.dir = tx * TILE + 8 > u.x ? 'right' : 'left'; }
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
    if (b.queue.length) {
      const k = b.queue[0], s = UNITS[k];
      b.trainT += dt;
      if (b.trainT >= s.time) {
        const p = nearestFree(this.map, b.tx + Math.floor(b.size / 2), b.ty + b.size);
        if (p) {
          b.queue.shift(); b.trainT = 0;
          const u = this.addUnit(k, b.team, p[0], p[1]);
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
          if (!e.alive || e.hidden || e.team === b.team || e.team === 'neutral') continue;
          const d = distToRect(e.x / TILE, e.y / TILE, b.tx, b.ty, b.size, b.size);
          if (d <= atk.range && d < bd) { bd = d; best = e; }
        }
        if (best) {
          b.cd = atk.cd;
          this.projectiles.push({ x: b.x, y: b.y, ox: b.x, oy: b.y, target: best, tx: best.x, ty: best.y, dmg: atk.dmg, type: atk.ranged, src: b, speed: 170, spin: 0 });
          this.sfx('arrow');
        } else b.cd = 0.3;
      }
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
      if (p.target.alive) { p.tx = p.target.x; p.ty = p.target.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), step = p.speed * dt;
      p.spin += dt * 20;
      p.ang = Math.atan2(dy, dx);
      if (d <= step) {
        p.done = true;
        if (p.target.alive) this.damage(p.src, p.target, p.dmg);
      } else { p.x += dx / d * step; p.y += dy / d * step; }
    }
    this.projectiles = this.projectiles.filter(p => !p.done);
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'blood' || p.kind === 'chip') p.vy += 160 * dt;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.y -= 14 * dt; }
    this.floaters = this.floaters.filter(f => f.life > 0);
    this.decals = this.decals.filter(d => this.time - d.t < (d.kind === 'corpse' ? 40 : 180));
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
    const V = this.visible, E = this.explored;
    V.fill(0);
    const mark = (cx, cy, r) => {
      const r2 = r * r;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r2 + r) continue;
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= MAPN || y >= MAPN) continue;
        const i = y * MAPN + x;
        if (!E[i]) { E[i] = 1; this.exploredDirty = true; }
        V[i] = 1;
      }
    };
    for (const u of this.units) if (u.alive && u.team === 'human') mark(u.tx, u.ty, u.stats.sight + 1);
    for (const b of this.buildings) if (b.alive && b.team === 'human') mark(Math.floor(b.x / TILE), Math.floor(b.y / TILE), b.stats.sight + Math.ceil(b.size / 2));
    if (first) this.exploredDirty = true;
  }

  isVisible(e) {
    if (e.team === 'human') return true;
    if (e.isUnit) return !!this.visible[idx(e.tx, e.ty)];
    for (let j = 0; j < e.size; j++) for (let i = 0; i < e.size; i++) if (this.explored[idx(e.tx + i, e.ty + j)]) return true;
    return false;
  }
}
