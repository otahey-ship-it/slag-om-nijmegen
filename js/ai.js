// De ork-AI: verzamelt goud, traint troepen en stuurt steeds grotere aanvalsgolven naar Wyler.
import { TILE, distToRect } from './util.js';
import { BUILDINGS } from './config.js';
import { CITY } from './map.js';

export class OrcAI {
  constructor(game) {
    this.g = game; this.t = 0;
    this.waveT = 210;          // eerste golf na 3,5 minuut
    this.wave = 0; this.trainT = 3; this.thinkT = 0; this.defT = 0; this.farmT = 30;
    this.attackers = new Set();
    for (const u of game.units) if (u.team === 'orc' && u.x / TILE > 45) u.outpost = true;
  }

  orcs() { return this.g.units.filter(u => u.alive && u.team === 'orc'); }

  update(dt) {
    const g = this.g;
    this.t += dt;
    if (!this.started) {
      this.started = true;
      g.commandGather(this.orcs().filter(u => u.stats.worker), g.orcMine);
    }
    // de orks plunderen de omgeving: een klein vast inkomen
    g.players.orc.gold += dt * 2.5 * g.orcIncome;
    g.players.orc.wood += dt * 3 * g.orcIncome;
    // bezette Waalbrug: Gorbak stuurt één grote golf van over de rivier
    if (g.bridge === 'bezet' && !this.bridgeWave && this.t > 540) {
      this.bridgeWave = true;
      const kinds = ['grunt', 'grunt', 'grunt', 'spear', 'spear', 'wolf', 'wolf', 'grunt'];
      const group = kinds.map((k, i) => g.addUnit(k, 'orc', 20 + (i % 3), 1 + Math.floor(i / 3)));
      const target = this.humanTarget(21, 4);
      if (target) g.commandMove(group, Math.floor(target.x / TILE), Math.floor(target.y / TILE), true);
      for (const u of group) this.attackers.add(u);
      g.msg('Over de Waalbrug trekt een grote orkenhorde de stad in!', '#ff7060'); g.sfx('alert');
      g.pings.push({ x: 21, y: 3, t: g.time });
    }

    // de orks smeden ook betere wapens en pantser naarmate het spel duurt
    const ou = g.upgrades.orc;
    if (this.t > 480 && ou.armor < 1) { ou.armor = 1; }
    if (this.t > 720 && ou.melee < 1) { ou.melee = 1; }
    if (this.t > 1000 && ou.armor < 2) { ou.armor = 2; }
    this.trainT -= dt;
    if (this.trainT <= 0) { this.trainT = 5; this.trainTroops(); }

    this.farmT -= dt;
    if (this.farmT <= 0) { this.farmT = 40; this.buildFarm(); }

    this.waveT -= dt;
    if (this.waveT <= 0) { this.launchWave(); this.waveT = Math.max(80, 150 - this.wave * 10); }

    this.thinkT -= dt;
    if (this.thinkT <= 0) { this.thinkT = 2; this.think(); }
  }

  trainTroops() {
    const g = this.g;
    const peons = this.orcs().filter(u => u.stats.worker).length;
    const hall = g.greathall;
    if (hall.alive && peons < 4 && !hall.queue.length) g.train(hall, 'peon');
    for (const b of g.buildings) {
      if (!b.alive || b.team !== 'orc' || b.kind !== 'orcbarracks' || b.queue.length >= 2) continue;
      const r = Math.random();
      const kind = this.t > 600 && r < 0.08 ? 'ram' : this.t > 480 && r < 0.18 ? 'troll' : this.t > 360 && r < 0.32 ? 'wolf' : r < 0.45 ? 'berserker' : r < 0.72 ? 'grunt' : 'spear';
      g.train(b, kind);
    }
  }

  buildFarm() {
    const g = this.g;
    if (g.foodCap('orc') - g.foodUsed('orc') > 3 || g.foodCap('orc') >= 34) return;
    if (!g.canAfford('orc', { gold: 500, wood: 250 })) return;
    const peon = this.orcs().find(u => u.stats.worker && (!u.order || u.order.type === 'gather'));
    if (!peon) return;
    for (let tries = 0; tries < 40; tries++) {
      const x = CITY.x0 + 2 + Math.floor(Math.random() * (CITY.x1 - CITY.x0 - 4));
      const y = CITY.y0 + 2 + Math.floor(Math.random() * (CITY.y1 - CITY.y0 - 4));
      if (g.map.canBuild(x - 1, y - 1, 4)) { g.commandBuild(peon, 'pigfarm', x, y); return; }
    }
  }

  humanTarget(fromX, fromY) {
    let best = null, bd = 1e9;
    for (const b of this.g.buildings) {
      if (!b.alive || b.team !== 'human') continue;
      const d = Math.hypot(b.x / TILE - fromX, b.y / TILE - fromY);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  launchWave() {
    const g = this.g;
    const army = this.orcs().filter(u => !u.stats.worker && !u.stats.hero && !u.outpost && !this.attackers.has(u));
    const keep = 4;
    const size = Math.min(army.length - keep, Math.round((3 + this.wave * 2) * g.diff.waveMul));
    if (size < 2) return;
    this.wave++;
    army.sort((a, b) => Math.hypot(a.tx - 39, a.ty - 27) - Math.hypot(b.tx - 39, b.ty - 27));
    const group = army.slice(0, size);
    const target = this.humanTarget(39, 27);
    if (!target) return;
    g.commandMove(group, Math.floor(target.x / TILE), Math.floor(target.y / TILE), true);
    for (const u of group) this.attackers.add(u);
  }

  think() {
    const g = this.g;
    for (const u of [...this.attackers]) {
      if (!u.alive) { this.attackers.delete(u); continue; }
      if (!u.order) {
        const t = this.humanTarget(u.tx, u.ty);
        if (t) g.commandMove([u], Math.floor(t.x / TILE), Math.floor(t.y / TILE), true);
      }
    }
    // luie peons weer aan het werk
    const idlePeons = this.orcs().filter(u => u.stats.worker && !u.order);
    if (idlePeons.length && g.orcMine.alive) g.commandGather(idlePeons, g.orcMine);
  }

  onTrained(u) {
    u.guard = [u.x, u.y];
    if (u.stats.worker && this.g.orcMine.alive) this.g.commandGather([u], this.g.orcMine);
  }

  // verdedig gebouwen en units die aangevallen worden
  onAttacked(t, src) {
    if (!src || !src.alive || this.t < this.defT) return;
    this.defT = this.t + 1.5;
    const g = this.g;
    for (const u of this.orcs()) {
      if (u.stats.worker || this.attackers.has(u)) continue;
      if (u.order && u.order.type === 'attack') continue;
      const d = Math.hypot(u.x - t.x, u.y - t.y) / TILE;
      if (d < 14) { u.order = { type: 'attack', target: src, leash: !!u.guard }; u.path = null; if (!u.guard) u.guard = [u.x, u.y]; }
    }
  }
}
