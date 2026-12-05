// Interface in RTS-stijl: bovenbalk met grondstoffen, onderpaneel met knoppen, selectie en minimap.
import { MAPN, TILE, idx, inMap, h2 } from './util.js';
import { SW, SH, TOP, PANEL_H, VIEW_TOP, VIEW_BOTTOM, FONT, FONT_TITLE } from './layout.js';
import { UNITS, BUILDINGS, BUILD_MENU, MAX_SELECT, ABILITIES, UPGRADES, ZOOM } from './config.js';
import { UNITS_ART, BUILD, ICONS, poly } from './art.js';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const PY = SH - PANEL_H;
const BTN = { x: 20, y: PY + 20, w: 56, h: 52, gx: 62, gy: 58 };
const INFO = { x: 350, y: PY + 14, w: 650, h: 168 };
const MM = { cx: 1222, cy: PY + 98, hw: 196, hh: 98 };
const BUILD_KEYS = { farm: 'f', barracks: 'k', lumbermill: 'h', blacksmith: 'm', tower: 't', townhall: 'r' };
const RESEARCH_KEYS = { melee: 'z', armor: 'p', ranged: 'i' };
const ABILITY_KEYS = ['q', 'e', 'r', 't', 'y', 'u'];
let PORTRAIT = () => null;
export function setPortraits(fn) { PORTRAIT = fn; }
const TRAIN_KEYS = { peasant: 'b', footman: 'v', archer: 'o', crossbow: 'x', halberd: 'e', knight: 'r', catapult: 'c', priest: 'p', peon: 'p', grunt: 'g', spear: 's', wolf: 'w' };

export class UI {
  constructor(game, rend, sound) {
    this.g = game; this.r = rend; this.s = sound;
    this.mouse = { x: 0, y: 0, inside: false };
    this.drag = null; this.dragging = false; this.mmDrag = false;
    this.placing = null; this.targeting = null; this.menu = 'main';
    this.hoverBtn = null; this.help = false; this.paused = false;
    this.clicks = { id: 0, n: 0, t: 0 }; this.lastGroupKey = { k: null, t: 0 };
    this.keys = new Set();
    this.panelBg = this.makePanel(); this.topBg = this.makeTop();
  }

  // ---------- achtergronden ----------
  makeTop() {
    const c = mk(SW, TOP + 6), o = c.getContext('2d');
    const g = o.createLinearGradient(0, 0, 0, TOP); g.addColorStop(0, '#4e3822'); g.addColorStop(1, '#271a0e');
    o.fillStyle = g; o.fillRect(0, 0, SW, TOP);
    for (let i = 0; i < 260; i++) { o.fillStyle = `rgba(0,0,0,${h2(i, 3) * 0.18})`; o.fillRect(h2(i, 1) * SW, h2(i, 2) * TOP, 20 + h2(i, 4) * 60, 1); }
    o.fillStyle = '#d0a850'; o.fillRect(0, TOP, SW, 2); o.fillStyle = '#5a3e14'; o.fillRect(0, TOP + 2, SW, 2);
    o.fillStyle = 'rgba(0,0,0,0.35)'; o.fillRect(0, TOP + 4, SW, 2);
    return c;
  }
  makePanel() {
    const c = mk(SW, PANEL_H), o = c.getContext('2d');
    const g = o.createLinearGradient(0, 0, 0, PANEL_H); g.addColorStop(0, '#5c4630'); g.addColorStop(1, '#2a1e12');
    o.fillStyle = g; o.fillRect(0, 0, SW, PANEL_H);
    for (let y = 0; y < PANEL_H; y += 4) for (let i = 0; i < 40; i++) { o.fillStyle = `rgba(0,0,0,${h2(i, y) * 0.12})`; o.fillRect(h2(i * 3, y) * SW, y, 40 + h2(i, y + 1) * 90, 2); }
    o.fillStyle = 'rgba(0,0,0,0.4)'; o.fillRect(0, 0, SW, 8);
    o.fillStyle = '#d0a850'; o.fillRect(0, 0, SW, 3); o.fillStyle = '#5a3e14'; o.fillRect(0, 3, SW, 2);
    // vakken
    const box = (x, y, w, h) => { o.fillStyle = 'rgba(0,0,0,0.35)'; o.beginPath(); o.roundRect(x, y, w, h, 10); o.fill(); o.strokeStyle = '#a8844a'; o.lineWidth = 2; o.stroke(); o.strokeStyle = 'rgba(0,0,0,0.5)'; o.lineWidth = 1; o.beginPath(); o.roundRect(x + 3, y + 3, w - 6, h - 6, 8); o.stroke(); };
    box(10, 10, 326, 176); box(INFO.x, INFO.y, INFO.w, INFO.h);
    // minimap-ruit
    o.fillStyle = '#0a0806';
    poly(o, [[MM.cx, MM.cy - PY - MM.hh - 4], [MM.cx + MM.hw + 8, MM.cy - PY], [MM.cx, MM.cy - PY + MM.hh + 4], [MM.cx - MM.hw - 8, MM.cy - PY]], '#0a0806', '#d0a850', 3);
    return c;
  }

  get ownSel() { return this.g.selection.filter(e => e.team === 'human'); }
  get ownUnits() { return this.g.selection.filter(e => e.team === 'human' && e.isUnit); }

  // ---------- knoppen ----------
  buttons() {
    const g = this.g, own = this.ownSel, out = [];
    const cancel = (label, act, ic = 'cancel') => ({ slot: 14, icon: ic, label, key: 'Escape', enabled: true, act });
    if (this.placing || this.targeting) return [cancel('Annuleren', () => this.cancelMode())];
    if (!own.length) return out;
    const units = own.filter(e => e.isUnit);
    if (units.length) {
      const workers = units.filter(u => u.stats.worker);
      if (this.menu === 'build' && workers.length) {
        for (const k of BUILD_MENU.filter(k => g.allowed(k))) {
          const s = BUILDINGS[k], ok = !s.req || g.hasBuilding('human', s.req);
          out.push({ bsprite: k, label: s.name, cost: s.cost, key: BUILD_KEYS[k], enabled: ok, req: s.req, act: () => this.startPlacing(k) });
        }
        out.push(cancel('Terug', () => { this.menu = 'main'; }, 'back'));
        return out;
      }
      out.push({ icon: 'move', label: 'Verplaatsen', key: 'm', enabled: true, act: () => { this.targeting = 'move'; } });
      out.push({ icon: 'stop', label: 'Stoppen', key: 's', enabled: true, act: () => g.commandStop(units) });
      out.push({ icon: 'attack', label: 'Aanvallen', key: 'a', enabled: true, act: () => { this.targeting = 'attack'; } });
      if (workers.length) {
        out.push({ icon: 'gather', label: 'Oogsten (goudmijn of boom)', key: 'o', enabled: true, act: () => { this.targeting = 'gather'; } });
        out.push({ icon: 'build', label: 'Bouwen', key: 'b', enabled: true, act: () => { this.menu = 'build'; } });
      }
      // vaardigheden van de helden in de selectie
      // één knop per soort vaardigheid (bij gewone units: de eerste die klaar is)
      const byAb = [];
      for (const u of units) {
        if (!u.ability || !g.abilityAllowed(u)) continue;
        const k = u.stats.hero ? 'h' + u.id : u.abilityKey, e = byAb.find(x => x.k === k);
        if (!e) byAb.push({ k, u }); else if (e.u.abilityCd > 0 && u.abilityCd <= 0) e.u = u;
      }
      byAb.slice(0, ABILITY_KEYS.length).forEach(({ u }, i) => {
        const a = u.ability;
        out.push({ slot: 5 + i, icon: u.abilityKey, label: u.stats.hero ? `${a.name} (${u.name})` : a.name, desc: a.text, cdTotal: a.cd, unit: u, key: ABILITY_KEYS[i], enabled: true,
          act: () => {
            if (u.abilityCd > 0) { g.msg(`${a.name} is nog niet klaar (${Math.ceil(u.abilityCd)} s).`, '#ff9070'); this.s.play('error'); return; }
            if (a.target) { this.targeting = 'spell'; this.spellUnit = u; this.spellText = u.abilityKey === 'kruitvat' ? 'Klik waar het kruitvat moet komen' : 'Klik waar de vuurbal moet landen'; } else g.useAbility(u);
          } });
      });
      return out;
    }
    const b = own[0];
    if (own.length === 1 && !b.isUnit) {
      if (!b.built) return [cancel('Bouw annuleren', () => g.cancelConstruction(b))];
      for (const k of (b.stats.trains || []).filter(k => g.allowed(k))) {
        const s = UNITS[k], ok = !s.req || g.hasBuilding('human', s.req);
        out.push({ usprite: k, label: `${s.name} trainen`, cost: g.unitCost(k), key: TRAIN_KEYS[k], enabled: ok, req: s.req, act: () => { if (g.train(b, k)) this.s.play('click'); else this.s.play('error'); } });
      }
      for (const id of b.stats.research || []) {
        const U = UPGRADES[id], lvl = g.upgrades.human[id], max = U.cost.length;
        if (lvl >= max) { out.push({ icon: 'up_' + id, label: `${U.name}: hoogste niveau bereikt`, desc: U.text, level: lvl, max, enabled: false, act: () => {} }); continue; }
        const busy = g.researching('human', id) || !!b.research;
        out.push({ icon: 'up_' + id, label: `${U.name} niveau ${lvl + 1} smeden`, desc: U.text, cost: U.cost[lvl], level: lvl, max, key: RESEARCH_KEYS[id], enabled: !busy,
          act: () => { if (g.research(b, id)) this.s.play('click'); else this.s.play('error'); } });
      }
      if (b.research) out.push(cancel('Smeden annuleren', () => g.cancelResearch(b)));
      if (b.queue.length) out.push(cancel('Training annuleren', () => g.cancelTrain(b)));
    }
    return out;
  }
  layout(btns) {
    let slot = 0;
    return btns.map(b => { const s = b.slot != null ? b.slot : slot++; return { ...b, x: BTN.x + (s % 5) * BTN.gx, y: BTN.y + Math.floor(s / 5) * BTN.gy }; });
  }
  cancelMode() { this.placing = null; this.targeting = null; this.menu = 'main'; }
  startPlacing(k) {
    if (!this.g.canAfford('human', BUILDINGS[k].cost)) { this.g.msg('Niet genoeg grondstoffen.', '#ff9070'); this.s.play('error'); return; }
    this.placing = k;
  }

  // ---------- invoer ----------
  inView(x, y) { return x >= 0 && x < SW && y >= VIEW_TOP && y < VIEW_BOTTOM; }
  inMini(x, y) { return Math.abs(x - MM.cx) / MM.hw + Math.abs(y - MM.cy) / MM.hh <= 1; }
  get mm() { const b = this.g.bounds, n = Math.max(b.x1 - b.x0, b.y1 - b.y0) + 1; return { x0: b.x0, y0: b.y0, n, ms: MM.hw / n }; }
  miniToTile(x, y) { const m = this.mm, u = (x - MM.cx) / m.ms, v = (y - (MM.cy - MM.hh)) / (m.ms / 2); return [(u + v) / 2 + m.x0, (v - u) / 2 + m.y0]; }

  onMouseDown(x, y, button, shift) {
    this.s.init();
    if (this.g.choice) {
      const c = this.choiceRects && this.choiceRects.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      if (c && button === 0) { this.s.play('click'); this.g.script.choose(c.id); this.g.choice = null; }
      return;
    }
    const sb = this.saveBtn;
    if (button === 0 && sb && x >= sb.x && x < sb.x + sb.w && y >= sb.y && y < sb.y + sb.h) { if (this.onSave) this.onSave(); return; }
    if (button === 2) {
      if (this.placing || this.targeting) { this.cancelMode(); return; }
      if (this.inMini(x, y)) { const [tx, ty] = this.miniToTile(x, y); this.moveCommand(Math.floor(tx), Math.floor(ty)); return; }
      if (this.inView(x, y)) this.rightClick(x, y);
      return;
    }
    if (this.inMini(x, y)) { this.mmDrag = true; const [tx, ty] = this.miniToTile(x, y); this.r.centerOn(tx, ty); return; }
    for (const b of this.layout(this.buttons())) if (x >= b.x && y >= b.y && x < b.x + BTN.w && y < b.y + BTN.h) { this.pressButton(b); return; }
    if (!this.inView(x, y)) return;
    if (this.placing) { this.tryPlace(); return; }
    if (this.targeting) { this.doTarget(x, y); return; }
    this.drag = { x, y, shift }; this.dragging = false;
  }
  onMouseMove(x, y) {
    this.mouse.x = x; this.mouse.y = y; this.mouse.inside = x >= 0 && y >= 0 && x < SW && y < SH;
    if (this.mmDrag && this.inMini(x, y)) { const [tx, ty] = this.miniToTile(x, y); this.r.centerOn(tx, ty); }
    if (this.drag && (Math.abs(x - this.drag.x) > 4 || Math.abs(y - this.drag.y) > 4)) this.dragging = true;
  }
  onMouseUp(x, y, button, dbl) {
    if (button !== 0) return;
    this.mmDrag = false;
    if (!this.drag) return;
    const d = this.drag; this.drag = null;
    if (this.dragging) { this.dragging = false; this.selectBox(d.x, d.y, x, Math.min(y, VIEW_BOTTOM), d.shift); }
    else this.selectAt(x, y, d.shift, dbl);
  }
  pressButton(b) {
    if (!b.enabled) { this.g.msg(b.req ? `Eerst een ${BUILDINGS[b.req].name.toLowerCase()} bouwen.` : 'Dat kan nu niet.', '#ff9070'); this.s.play('error'); return; }
    this.s.play('click'); b.act();
  }

  pick(x, y, filterU = () => true, filterB = () => true) {
    const g = this.g;
    const u = this.r.unitAt(x, y, v => g.isVisible(v) && filterU(v));
    if (u) return u;
    return this.r.buildingAt(x, y, b => g.isVisible(b) && filterB(b));
  }

  selectAt(x, y, add, dbl) {
    const g = this.g, pick = this.pick(x, y);
    this.menu = 'main';
    if (!pick) { if (!add) g.selection = []; return; }
    if (dbl && pick.isUnit && pick.team === 'human') {
      g.selection = g.units.filter(v => v.alive && !v.hidden && v.team === 'human' && v.kind === pick.kind && this.onScreen(v)).slice(0, MAX_SELECT);
      return;
    }
    if (add && pick.isUnit && pick.team === 'human') {
      if (g.selection.includes(pick)) g.selection = g.selection.filter(e => e !== pick);
      else if (g.selection.every(e => e.isUnit && e.team === 'human') && g.selection.length < MAX_SELECT) g.selection.push(pick);
      return;
    }
    g.selection = [pick];
    if (pick.isUnit && pick.team === 'human') {
      const c = this.clicks;
      if (c.id === pick.id && g.time - c.t < 2.5) c.n++; else c.n = 1;
      c.id = pick.id; c.t = g.time;
      g.voice(pick, c.n >= 5 ? 'annoyed' : 'select'); this.s.play('select');
    } else this.s.play('click');
  }
  onScreen(e) { const [x, y] = this.r.toView(e.x / TILE, e.y / TILE); return x >= 0 && x < SW && y >= VIEW_TOP && y < VIEW_BOTTOM; }
  selectBox(x0, y0, x1, y1, add) {
    const g = this.g, ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1);
    let list = g.units.filter(u => { if (!u.alive || u.hidden || u.team !== 'human') return false; const [x, y] = this.r.toView(u.x / TILE, u.y / TILE), z = this.r.zoom; return x >= ax - 6 && x <= bx + 6 && y - 16 * z >= ay - 14 && y - 16 * z <= by + 14; });
    if (list.some(u => !u.stats.worker)) list = list.filter(u => !u.stats.worker).concat(list.filter(u => u.stats.worker));
    if (!list.length) return;
    g.selection = (add ? [...new Set([...g.selection.filter(e => e.isUnit && e.team === 'human'), ...list])] : list).slice(0, MAX_SELECT);
    this.menu = 'main';
    g.voice(g.selection[0], 'select'); this.s.play('select');
  }

  targetAt(x, y) {
    const g = this.g, [ftx, fty] = this.r.toTile(x, y), tx = Math.floor(ftx), ty = Math.floor(fty);
    const enemyU = this.r.unitAt(x, y, u => u.team === 'orc' && g.isVisible(u));
    const b = this.r.buildingAt(x, y, b => g.isVisible(b));
    let tree = null;
    for (const [dx, dy] of [[0, 0], [-1, -1], [0, -1], [-1, 0]]) { const a = tx + dx, c = ty + dy; if (inMap(a, c) && g.map.wood[idx(a, c)] > 0 && g.explored[idx(a, c)]) { tree = [a, c]; break; } }
    return { tx, ty, ftx, fty, enemy: enemyU || (b && b.team === 'orc' ? b : null), building: b, tree };
  }

  rightClick(x, y) {
    const g = this.g, units = this.ownUnits, t = this.targetAt(x, y);
    if (!units.length) {
      const own = this.ownSel;
      if (own.length === 1 && !own[0].isUnit && own[0].stats.trains) {
        own[0].rally = { tx: t.tx, ty: t.ty, mine: t.building && t.building.kind === 'goldmine' ? t.building : null, tree: t.tree };
        this.r.markers.push({ tx: t.ftx, ty: t.fty, t: g.time, color: '#60ff60' }); this.s.play('order');
      }
      return;
    }
    const workers = units.filter(u => u.stats.worker), others = units.filter(u => !u.stats.worker);
    let color = '#60ff60';
    if (t.enemy) { g.commandAttack(units, t.enemy); color = '#ff5040'; }
    else if (t.building && t.building.kind === 'goldmine' && workers.length) { g.commandGather(workers, t.building); if (others.length) g.commandMove(others, t.tx, t.ty); }
    else if (t.tree && workers.length) { g.commandGather(workers, t.tree); if (others.length) g.commandMove(others, t.tx, t.ty); }
    else if (t.building && t.building.team === 'human' && t.building.built && t.building.hp < t.building.maxHp && workers.length && !workers.some(w => w.carry)) {
      g.commandRepair(workers, t.building); if (others.length) g.commandMove(others, t.tx, t.ty);
    }
    else if (t.building && t.building.team === 'human' && t.building.stats.dropoff && workers.some(w => w.carry)) {
      for (const w of workers) if (w.carry) { const prev = w.order; w.order = { type: 'gather', res: w.carry.type, stage: 'return', mine: prev && prev.mine, tree: (prev && prev.tree) || [w.tx, w.ty] }; w.path = null; }
      if (others.length) g.commandMove(others, t.tx, t.ty);
    } else g.commandMove(units, t.tx, t.ty);
    this.r.markers.push({ tx: t.ftx, ty: t.fty, t: g.time, color });
    g.voice(units[0], 'order'); this.s.play('order');
  }
  moveCommand(tx, ty) { const units = this.ownUnits; if (!units.length) return; this.g.commandMove(units, tx, ty); this.s.play('order'); }

  doTarget(x, y) {
    const g = this.g, units = this.ownUnits, t = this.targetAt(x, y), mode = this.targeting;
    this.targeting = null;
    if (!units.length) return;
    if (mode === 'move') g.commandMove(units, t.tx, t.ty);
    else if (mode === 'attack') { if (t.enemy) g.commandAttack(units, t.enemy); else g.commandMove(units.filter(u => !u.stats.worker), t.tx, t.ty, true); }
    else if (mode === 'spell') {
      const u = this.spellUnit; this.spellUnit = null;
      if (u && u.alive) { g.useAbility(u, t.tx, t.ty); this.r.markers.push({ tx: t.ftx, ty: t.fty, t: g.time, color: '#ffa040' }); }
      return;
    }
    else if (mode === 'gather') {
      if (t.building && t.building.kind === 'goldmine') g.commandGather(units, t.building);
      else if (t.tree) g.commandGather(units, t.tree);
      else { g.msg('Klik op een goudmijn of een boom.', '#ff9070'); this.s.play('error'); return; }
    }
    this.r.markers.push({ tx: t.ftx, ty: t.fty, t: g.time, color: mode === 'attack' ? '#ff5040' : '#60ff60' });
    g.voice(units[0], 'order'); this.s.play('order');
  }

  tryPlace() {
    const g = this.g, k = this.placing, s = BUILDINGS[k], [bx, by] = this.placeTile || [0, 0];
    let explored = true;
    for (let j = 0; j < s.size; j++) for (let i = 0; i < s.size; i++) if (!inMap(bx + i, by + j) || !g.explored[idx(bx + i, by + j)]) explored = false;
    if (!explored || !g.map.canBuild(bx, by, s.size)) { g.msg('Je kunt hier niet bouwen.', '#ff9070'); this.s.play('error'); return; }
    const workers = this.ownUnits.filter(u => u.stats.worker);
    if (!workers.length) { this.cancelMode(); return; }
    workers.sort((a, b) => Math.hypot(a.tx - bx, a.ty - by) - Math.hypot(b.tx - bx, b.ty - by));
    if (g.commandBuild(workers[0], k, bx, by)) { g.voice(workers[0], 'order'); this.s.play('order'); if (!this.keys.has('Shift')) { this.placing = null; this.menu = 'main'; } }
    else this.s.play('error');
  }

  onKey(e, down) {
    const k = e.key;
    if (down) this.keys.add(k); else { this.keys.delete(k); return; }
    this.s.init();
    const g = this.g;
    if (k === 'F1' || k === '?') { this.help = !this.help; e.preventDefault(); return; }
    if (k === 'p' || k === 'P' || k === 'Pause') { this.paused = !this.paused; return; }
    if (k === '+' || k === '=' || k === '-' || k === '_') { this.r.zoomAt(k === '-' || k === '_' ? 1 / ZOOM.step : ZOOM.step, SW / 2, (VIEW_TOP + VIEW_BOTTOM) / 2); e.preventDefault(); return; }
    if (k === 'n' || k === 'N') { const on = this.s.toggle(); g.msg(on ? 'Geluid aan' : 'Geluid uit'); return; }
    if (k === 'Escape') { if (this.help) this.help = false; else if (this.placing || this.targeting || this.menu !== 'main') this.cancelMode(); else g.selection = []; return; }
    if (k === ' ') { const e0 = g.selection[0] || g.townhall; if (e0) this.r.centerOn(e0.x / TILE, e0.y / TILE); e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && (k === 's' || k === 'S')) { e.preventDefault(); if (this.onSave) this.onSave(); return; }
    if (/^[0-9]$/.test(k)) {
      if (e.ctrlKey || e.metaKey) { g.groups[k] = this.ownSel.filter(e2 => e2.isUnit); g.msg(`Groep ${k} opgeslagen.`); e.preventDefault(); return; }
      const grp = (g.groups[k] || []).filter(u => u.alive);
      if (grp.length) {
        g.selection = grp;
        const now = performance.now();
        if (this.lastGroupKey.k === k && now - this.lastGroupKey.t < 400) this.r.centerOn(grp[0].x / TILE, grp[0].y / TILE);
        this.lastGroupKey = { k, t: now };
      }
      return;
    }
    if (k.startsWith('Arrow')) { e.preventDefault(); return; }
    const lk = k.toLowerCase();
    for (const b of this.buttons()) if (b.key && b.key.toLowerCase() === lk) { this.pressButton(b); return; }
  }

  update(dt) {
    const sp = 950 * dt; let dx = 0, dy = 0;
    if (this.keys.has('ArrowLeft')) dx -= sp; if (this.keys.has('ArrowRight')) dx += sp;
    if (this.keys.has('ArrowUp')) dy -= sp; if (this.keys.has('ArrowDown')) dy += sp;
    const m = this.mouse;
    if (m.inside && !this.drag && !this.mmDrag) { if (m.x <= 4) dx -= sp; if (m.x >= SW - 5) dx += sp; if (m.y <= 4) dy -= sp; if (m.y >= SH - 5) dy += sp; }
    if (dx || dy) this.r.scroll(dx, dy);
    this.hoverBtn = null;
    for (const b of this.layout(this.buttons())) if (m.x >= b.x && m.y >= b.y && m.x < b.x + BTN.w && m.y < b.y + BTN.h) this.hoverBtn = b;
  }

  // ---------- tekenen ----------
  text(o, s, x, y, { size = 18, color = '#f0e6d0', align = 'left', font = FONT, bold = false, shadow = true } = {}) {
    o.font = `${bold ? '700 ' : '500 '}${size}px ${font}`; o.textAlign = align; o.textBaseline = 'middle';
    if (shadow) { o.fillStyle = 'rgba(0,0,0,0.8)'; o.fillText(s, x + 1.5, y + 1.5); }
    o.fillStyle = color; o.fillText(s, x, y);
  }

  resIcon(o, kind, x, y) {
    o.save(); o.translate(x, y);
    if (kind === 'wood') { o.fillStyle = '#8a5a2a'; o.save(); o.rotate(-0.4); o.fillRect(-12, -4, 24, 8); o.fillStyle = '#d8b080'; o.beginPath(); o.ellipse(12, 0, 3, 4, 0, 0, 7); o.fill(); o.restore(); o.fillStyle = '#6a4424'; o.save(); o.rotate(0.3); o.fillRect(-11, 2, 22, 6); o.restore(); }
    else if (kind === 'food') { o.fillStyle = '#e0c060'; for (let i = -2; i <= 2; i++) { o.save(); o.rotate(i * 0.22); o.beginPath(); o.ellipse(0, -9, 3, 7, 0, 0, 7); o.fill(); o.fillRect(-0.8, -4, 1.6, 14); o.restore(); } o.fillStyle = '#8a6a2a'; o.fillRect(-6, 2, 12, 3); }
    else { const g = o.createRadialGradient(-3, -3, 1, 0, 0, 11); g.addColorStop(0, '#fff6c0'); g.addColorStop(0.5, '#f0c030'); g.addColorStop(1, '#8a6010'); o.fillStyle = g; o.beginPath(); o.arc(0, 0, 10, 0, 7); o.fill(); o.strokeStyle = '#6a4a08'; o.lineWidth = 1; o.stroke(); }
    o.restore();
  }

  draw(o) {
    const g = this.g, p = g.players.human;
    // berichten
    const msgs = g.messages.filter(m => g.time - m.t < 7);
    msgs.forEach((m, i) => this.text(o, m.text, 18, VIEW_TOP + 26 + i * 26, { size: 20, color: m.color }));
    // bovenbalk
    o.drawImage(this.topBg, 0, 0);
    const fu = g.foodUsed('human'), fc = g.foodCap('human');
    const res = [['wood', 'Hout', Math.floor(p.wood), '#f0e6d0'], ['food', 'Voedsel', `${fu}/${fc}`, fu >= fc && (fc > 0 || fu > 0) ? '#ff8a70' : '#f0e6d0'], ['gold', 'Goud', Math.floor(p.gold), '#f0e6d0']];
    res.forEach(([k, label, v, col], i) => {
      const x = 16 + i * 168;
      o.fillStyle = 'rgba(0,0,0,0.35)'; o.beginPath(); o.roundRect(x, 7, 152, 30, 7); o.fill(); o.strokeStyle = 'rgba(208,168,80,0.45)'; o.lineWidth = 1; o.stroke();
      this.resIcon(o, k, x + 20, 22);
      this.text(o, String(v), x + 40, 23, { size: 21, color: col, bold: true });
      this.text(o, label, x + 144, 23, { size: 13, color: '#bca880', align: 'right' });
    });
    this.text(o, g.script ? g.script.title : 'De Slag om Nijmegen', 680, 22, { size: 22, color: '#f0cc6a', align: 'center', font: FONT_TITLE, bold: true });
    const mm = Math.floor(g.time / 60), ss = String(Math.floor(g.time % 60)).padStart(2, '0');
    const st = g.ai.status || `golf ${g.ai.wave}, volgende over ${Math.max(0, Math.ceil(g.ai.waveT))} s`;
    this.text(o, `${mm}:${ss}  ·  ${st}`, 880, 23, { size: 16, color: '#d8c8a8' });
    if (g.script) this.drawObjectives(o);
    this.drawBossBar(o);
    this.text(o, 'F1 help · P pauze · N geluid', SW - 16, 23, { size: 15, color: '#bca880', align: 'right' });
    // knop Opslaan
    const sb = this.saveBtn = { x: SW - 318, y: 8, w: 104, h: 28 }, hov = this.mouse.x >= sb.x && this.mouse.x < sb.x + sb.w && this.mouse.y >= sb.y && this.mouse.y < sb.y + sb.h;
    o.fillStyle = hov ? 'rgba(240,204,106,0.28)' : 'rgba(240,204,106,0.12)'; o.beginPath(); o.roundRect(sb.x, sb.y, sb.w, sb.h, 6); o.fill();
    o.strokeStyle = 'rgba(240,204,106,0.6)'; o.lineWidth = 1; o.stroke();
    this.text(o, 'Opslaan', sb.x + sb.w / 2, 23, { size: 16, color: '#f0cc6a', align: 'center', bold: true });

    // onderpaneel
    o.drawImage(this.panelBg, 0, PY);
    this.drawMinimap(o);
    this.drawInfo(o);
    for (const b of this.layout(this.buttons())) this.drawButton(o, b);
    this.drawTooltip(o);
    if (this.targeting && this.inView(this.mouse.x, this.mouse.y)) {
      const { x, y } = this.mouse; o.strokeStyle = this.targeting === 'attack' ? '#ff5040' : this.targeting === 'spell' ? '#ffa040' : '#60ff60'; o.lineWidth = 2;
      o.beginPath(); o.arc(x, y, 9, 0, 7); o.moveTo(x - 14, y); o.lineTo(x - 5, y); o.moveTo(x + 5, y); o.lineTo(x + 14, y); o.moveTo(x, y - 14); o.lineTo(x, y - 5); o.moveTo(x, y + 5); o.lineTo(x, y + 14); o.stroke();
    }
    if (this.help) this.drawHelp(o);
    if (g.choice) this.drawChoice(o);
    if (this.paused) {
      o.fillStyle = 'rgba(0,0,0,0.5)'; o.fillRect(0, VIEW_TOP, SW, VIEW_BOTTOM - VIEW_TOP);
      this.text(o, 'Pauze', SW / 2, 360, { size: 54, color: '#f0cc6a', align: 'center', font: FONT_TITLE, bold: true });
      this.text(o, 'Druk op P om verder te spelen', SW / 2, 410, { size: 22, align: 'center' });
    }
  }

  // levensbalk van een eindbaas die in beeld is geweest
  drawBossBar(o) {
    const b = this.g.units.find(u => u.alive && u.stats.boss && u.announced);
    if (!b) return;
    const w = 460, x = (SW - w) / 2, y = VIEW_BOTTOM - 66, f = Math.max(0, b.hp / b.maxHp);
    o.fillStyle = 'rgba(14,6,4,0.8)'; o.beginPath(); o.roundRect(x - 10, y, w + 20, 52, 9); o.fill(); o.strokeStyle = '#b0281c'; o.lineWidth = 1.5; o.stroke();
    this.text(o, b.name, SW / 2, y + 15, { size: 18, color: '#ffb080', align: 'center', font: FONT_TITLE, bold: true });
    o.fillStyle = '#2a0a06'; o.fillRect(x, y + 28, w, 14);
    const gr = o.createLinearGradient(0, y + 28, 0, y + 42); gr.addColorStop(0, '#ff5030'); gr.addColorStop(1, '#8a1408');
    o.fillStyle = gr; o.fillRect(x, y + 28, w * f, 14); o.strokeStyle = 'rgba(255,200,150,0.5)'; o.lineWidth = 1; o.strokeRect(x, y + 28, w, 14);
  }

  drawObjectives(o) {
    const g = this.g, list = g.script.objectives, h = 52 + list.length * 30;
    o.font = `500 18px ${FONT}`;
    const w = Math.min(560, Math.max(330, ...list.map(ob => o.measureText(ob.text(g)).width + 62))), x = SW - w - 14, y = VIEW_TOP + 14;
    o.fillStyle = 'rgba(14,10,8,0.72)'; o.beginPath(); o.roundRect(x, y, w, h, 10); o.fill(); o.strokeStyle = 'rgba(208,168,80,0.7)'; o.lineWidth = 1.5; o.stroke();
    this.text(o, 'Doelen', x + 16, y + 22, { size: 20, color: '#f0cc6a', font: FONT_TITLE, bold: true });
    list.forEach((ob, i) => {
      const done = ob.done(g), yy = y + 54 + i * 30;
      // een regel met hint: true is geen doel maar een aanwijzing (zoals het raadsel van de Wizard)
      if (ob.hint) { this.text(o, ob.text(g), x + 16, yy, { size: 17, color: '#d8c0ff', italic: true }); return; }
      o.strokeStyle = done ? '#90e070' : '#c8b898'; o.lineWidth = 2; o.strokeRect(x + 16, yy - 8, 16, 16);
      if (done) { o.strokeStyle = '#a0ff80'; o.lineWidth = 3; o.beginPath(); o.moveTo(x + 18, yy); o.lineTo(x + 23, yy + 5); o.lineTo(x + 33, yy - 9); o.stroke(); }
      this.text(o, ob.text(g), x + 42, yy, { size: 18, color: done ? '#a0d890' : '#f0e6d0' });
    });
  }

  drawMinimap(o) {
    const g = this.g, r = this.r;
    o.save();
    o.beginPath(); o.moveTo(MM.cx, MM.cy - MM.hh); o.lineTo(MM.cx + MM.hw, MM.cy); o.lineTo(MM.cx, MM.cy + MM.hh); o.lineTo(MM.cx - MM.hw, MM.cy); o.closePath(); o.clip();
    const m = this.mm, MS = m.ms;
    o.transform(MS, MS / 2, -MS, MS / 2, MM.cx, MM.cy - MM.hh); o.translate(-m.x0, -m.y0);
    o.imageSmoothingEnabled = false;
    o.drawImage(g.map.mini, 0, 0);
    for (const b of g.buildings) { if (!b.alive || !g.isVisible(b)) continue; o.fillStyle = b.team === 'human' ? '#5a9cff' : b.team === 'orc' ? '#ff4a30' : '#f0d040'; o.fillRect(b.tx, b.ty, b.size, b.size); }
    o.imageSmoothingEnabled = true; o.drawImage(r.fog, 0, 0);
    for (const u of g.units) { if (!u.alive || u.hidden || !g.isVisible(u)) continue; o.fillStyle = u.team === 'human' ? '#a0d0ff' : '#ff6a50'; o.fillRect(u.tx - 0.3, u.ty - 0.3, 1.6, 1.6); }
    for (const pg of g.pings) { const age = g.time - pg.t; if (age > 3) continue; o.strokeStyle = pg.color || '#ff3c3c'; o.lineWidth = 0.6; const rr = 2 + (age * 4) % 4; o.strokeRect(pg.x - rr, pg.y - rr, rr * 2, rr * 2); }
    o.restore();
    g.pings = g.pings.filter(pg => g.time - pg.t < 3);
    // camerabeeld
    const corners = [[0, VIEW_TOP], [SW, VIEW_TOP], [SW, VIEW_BOTTOM], [0, VIEW_BOTTOM]].map(([x, y]) => r.toTile(x, y)).map(([tx, ty]) => [MM.cx + ((tx - m.x0) - (ty - m.y0)) * MS, MM.cy - MM.hh + ((tx - m.x0) + (ty - m.y0)) * MS / 2]);
    o.save(); o.beginPath(); o.moveTo(MM.cx, MM.cy - MM.hh); o.lineTo(MM.cx + MM.hw, MM.cy); o.lineTo(MM.cx, MM.cy + MM.hh); o.lineTo(MM.cx - MM.hw, MM.cy); o.closePath(); o.clip();
    poly(o, corners, null, '#ffffff', 1.5); o.restore();
  }

  drawButton(o, b) {
    const { x, y } = b, w = BTN.w, h = BTN.h, hover = this.hoverBtn && this.hoverBtn.x === x && this.hoverBtn.y === y;
    const g = o.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, hover ? '#7a6248' : '#6a5440'); g.addColorStop(1, hover ? '#3a2a1a' : '#2a1e14');
    o.fillStyle = g; o.beginPath(); o.roundRect(x, y, w, h, 7); o.fill();
    o.strokeStyle = hover ? '#f0d080' : '#a8844a'; o.lineWidth = 2; o.stroke();
    if (!b.enabled) o.globalAlpha = 0.35;
    if (b.icon) o.drawImage(ICONS[b.icon], x + 8, y + 6, 40, 40);
    if (b.max) for (let i = 0; i < b.max; i++) { o.fillStyle = i < b.level ? '#f0cc4a' : 'rgba(0,0,0,0.55)'; o.beginPath(); o.arc(x + 9 + i * 8, y + h - 8, 3, 0, 7); o.fill(); o.strokeStyle = '#3a2a14'; o.lineWidth = 1; o.stroke(); }
    if (b.usprite) { const img = UNITS_ART[UNITS[b.usprite].sprite].right[0]; o.drawImage(img, 20, 18, 44, 56, x + 6, y - 2, 44, 56); }
    if (b.bsprite) { const a = BUILD[b.bsprite].img, sc = Math.min((w - 6) / a.width, (h - 4) / a.height) * 1.25; o.drawImage(a, x + (w - a.width * sc) / 2, y + (h - a.height * sc) / 2 - 2, a.width * sc, a.height * sc); }
    o.globalAlpha = 1;
    if (b.unit && b.unit.abilityCd > 0) {
      const f = b.unit.abilityCd / b.cdTotal;
      o.save(); o.beginPath(); o.roundRect(x, y, w, h, 7); o.clip();
      o.fillStyle = 'rgba(0,0,0,0.62)'; o.beginPath(); o.moveTo(x + w / 2, y + h / 2); o.arc(x + w / 2, y + h / 2, 50, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); o.closePath(); o.fill(); o.restore();
      this.text(o, String(Math.ceil(b.unit.abilityCd)), x + w / 2, y + h / 2 + 2, { size: 20, align: 'center', bold: true, color: '#fff' });
    } else if (b.unit) { o.strokeStyle = `rgba(255,220,120,${0.5 + 0.4 * Math.sin(this.g.time * 4)})`; o.lineWidth = 2; o.beginPath(); o.roundRect(x - 1, y - 1, w + 2, h + 2, 8); o.stroke(); }
    if (b.key && b.key !== 'Escape') this.text(o, b.key.toUpperCase(), x + w - 8, y + 10, { size: 13, color: '#ffe9b0', align: 'right', bold: true });
  }

  drawTooltip(o) {
    const hb = this.hoverBtn;
    let lines = null;
    if (hb) { lines = [[hb.label, '#f0cc6a', 19]]; if (hb.cost) lines.push([`Goud ${hb.cost.gold}   Hout ${hb.cost.wood}`, '#e0d4bc', 16]); if (hb.desc) lines.push([hb.desc, '#e0d4bc', 16]); if (hb.cdTotal) lines.push([`Afkoeltijd ${hb.cdTotal} s`, '#a89878', 15]); if (!hb.enabled && hb.req) lines.push([`Vereist: ${BUILDINGS[hb.req].name}`, '#ff9070', 16]); else if (hb.key) lines.push([`Sneltoets: ${hb.key === 'Escape' ? 'Esc' : hb.key.toUpperCase()}`, '#a89878', 15]); }
    else if (this.placing) lines = [['Klik om te bouwen', '#f0cc6a', 19], ['Shift: meer bouwen · rechtsklik: annuleren', '#e0d4bc', 15]];
    else if (this.targeting) lines = [[{ move: 'Klik waar ze heen moeten', attack: 'Klik op een vijand of een plek', spell: this.spellText || 'Klik op een plek', gather: 'Klik op een goudmijn of boom' }[this.targeting], '#f0cc6a', 19]];
    if (!lines) return;
    const x = 14, h = 16 + lines.length * 24, y = PY - h - 8;
    o.fillStyle = 'rgba(14,10,8,0.88)'; o.beginPath(); o.roundRect(x, y, 330, h, 8); o.fill(); o.strokeStyle = '#a8844a'; o.lineWidth = 1.5; o.stroke();
    lines.forEach(([t, c, sz], i) => this.text(o, t, x + 14, y + 20 + i * 24, { size: sz, color: c, bold: i === 0 }));
  }

  drawInfo(o) {
    const g = this.g, sel = g.selection, X = INFO.x, Y = INFO.y;
    if (!sel.length) {
      this.text(o, 'Niets geselecteerd', X + 24, Y + 40, { size: 22, color: '#c8b898', font: FONT_TITLE });
      this.text(o, 'Sleep een kader om units te kiezen, of klik op een gebouw.', X + 24, Y + 78, { size: 17, color: '#a89878' });
      this.text(o, 'Rechtsklik geeft bevelen: lopen, aanvallen, oogsten.', X + 24, Y + 104, { size: 17, color: '#a89878' });
      return;
    }
    if (sel.length > 1) {
      sel.forEach((u, i) => {
        const cx = X + 16 + (i % 8) * 78, cy = Y + 14 + Math.floor(i / 8) * 76;
        o.fillStyle = 'rgba(40,52,80,0.9)'; o.beginPath(); o.roundRect(cx, cy, 70, 68, 6); o.fill(); o.strokeStyle = '#a8844a'; o.lineWidth = 1; o.stroke();
        const img = (UNITS_ART[u.sprite] || UNITS_ART[u.stats.sprite]).right[0];
        o.drawImage(img, 16, 16, 48, 54, cx + 11, cy + 2, 48, 54);
        const f = u.hp / u.maxHp; o.fillStyle = '#300'; o.fillRect(cx + 6, cy + 58, 58, 5); o.fillStyle = f > 0.5 ? '#40c030' : f > 0.25 ? '#e0c020' : '#e03020'; o.fillRect(cx + 6, cy + 58, 58 * f, 5);
      });
      return;
    }
    const e = sel[0];
    o.fillStyle = e.team === 'human' ? 'rgba(40,60,110,0.95)' : e.team === 'orc' ? 'rgba(110,40,30,0.95)' : 'rgba(80,70,50,0.95)';
    o.beginPath(); o.roundRect(X + 16, Y + 16, 136, 136, 10); o.fill(); o.strokeStyle = '#d0a850'; o.lineWidth = 2; o.stroke();
    o.save(); o.beginPath(); o.roundRect(X + 16, Y + 16, 136, 136, 10); o.clip();
    const pf = e.isUnit && e.team === 'human' ? PORTRAIT(e.kind) : null;
    if (pf) {
      const [img, [sx, sy, sw, sh]] = pf, sc = 128 / Math.max(sw, sh);
      const bg = o.createRadialGradient(X + 84, Y + 70, 10, X + 84, Y + 84, 90); bg.addColorStop(0, '#5a4a7a'); bg.addColorStop(1, '#151020'); o.fillStyle = bg; o.fillRect(X + 16, Y + 16, 136, 136);
      o.imageSmoothingEnabled = false; o.drawImage(img, sx, sy, sw, sh, X + 84 - sw * sc / 2, Y + 20, sw * sc, sh * sc); o.imageSmoothingEnabled = true;
    } else if (e.isUnit) { const img = (UNITS_ART[e.sprite] || UNITS_ART[e.stats.sprite]).right[0]; o.drawImage(img, 10, 10, 60, 64, X + 24, Y + 10, 120, 128); }
    else { const a = BUILD[e.kind].img, sc = Math.min(128 / a.width, 128 / a.height) * 1.15; o.drawImage(a, X + 84 - a.width * sc / 2, Y + 84 - a.height * sc / 2, a.width * sc, a.height * sc); }
    o.restore();
    const nx = X + 172;
    this.text(o, e.name, nx, Y + 32, { size: 26, color: '#f0cc6a', font: FONT_TITLE, bold: true });
    this.text(o, e.team === 'human' ? (e.stats.hero ? 'Held van Wyler' : 'Wyler') : e.team === 'orc' ? 'Orks van Gorbak' : 'Neutraal', nx, Y + 60, { size: 16, color: '#bca880' });
    if (e.kind !== 'goldmine') {
      const f = Math.max(0, e.hp / e.maxHp);
      o.fillStyle = 'rgba(0,0,0,0.6)'; o.beginPath(); o.roundRect(nx, Y + 76, 300, 16, 8); o.fill();
      const hg = o.createLinearGradient(0, Y + 76, 0, Y + 92); hg.addColorStop(0, f > 0.5 ? '#9df07a' : f > 0.25 ? '#f0d060' : '#f07050'); hg.addColorStop(1, f > 0.5 ? '#2f9a38' : f > 0.25 ? '#a08010' : '#a02010');
      o.fillStyle = hg; o.beginPath(); o.roundRect(nx, Y + 76, Math.max(8, 300 * f), 16, 8); o.fill();
      this.text(o, `${Math.ceil(e.hp)} / ${e.maxHp}`, nx + 150, Y + 85, { size: 14, align: 'center', bold: true, color: '#fff' });
    }
    if (e.isUnit) {
      const s = e.stats;
      const bf = e.buffed;
      const ua = this.g.armorOf(e) - s.armor, ud = Math.round(this.g.dmgOf(e) - s.dmg * e.dmgMul);
      this.text(o, `Aanval ${Math.round(this.g.dmgOf(e))}${ud > 0 ? ` (+${ud})` : ''}    Pantser ${this.g.armorOf(e)}${ua > 0 ? ` (+${ua})` : ''}    ${s.ranged ? 'Bereik ' + s.range : 'Snelheid ' + +(s.speed * e.speedMul).toFixed(1)}`, nx, Y + 116, { size: 17, color: bf ? '#a0ff90' : '#f0e6d0' });
      if (e.ability) this.text(o, `Q: ${e.ability.name}${e.abilityCd > 0 ? ` (nog ${Math.ceil(e.abilityCd)} s)` : ' (klaar)'}`, nx, Y + 144, { size: 17, color: e.abilityCd > 0 ? '#a89878' : '#ffe080' });
      else if (e.carry) this.text(o, `Draagt ${e.carry.amount} ${e.carry.type === 'gold' ? 'goud' : 'hout'}`, nx, Y + 144, { size: 17, color: '#f0d080' });
      else if (e.order) this.text(o, { move: 'Onderweg', attackmove: 'Valt aan onderweg', attack: 'In gevecht', gather: 'Aan het oogsten', build: 'Gaat bouwen', repair: 'Repareert', cast: 'Gaat toveren' }[e.order.type] || '', nx, Y + 144, { size: 16, color: '#a89878' });
    } else if (e.kind === 'goldmine') this.text(o, `Goud: ${e.gold}`, nx, Y + 100, { size: 20, color: '#f0d040', bold: true });
    else if (!e.built) { this.text(o, `Wordt gebouwd: ${Math.floor(e.progress * 100)}%`, nx, Y + 116, { size: 17 }); this.bar(o, nx, Y + 132, 300, e.progress); }
    else if (e.research) { const U = UPGRADES[e.research.id]; this.text(o, `Smeedt: ${U.name} niveau ${this.g.upgrades.human[e.research.id] + 1}`, nx, Y + 112, { size: 17 }); this.bar(o, nx, Y + 126, 300, e.research.t / U.time); }
    else if (e.kind === 'blacksmith') { const u = this.g.upgrades.human; this.text(o, `Zwaarden ${u.melee}/2    Pantser ${u.armor}/2    Pijlen ${u.ranged}/2`, nx, Y + 116, { size: 17 }); }
    else if (e.queue.length) {
      const s = UNITS[e.queue[0]];
      this.text(o, `Traint: ${s.name}`, nx, Y + 112, { size: 17 }); this.bar(o, nx, Y + 126, 300, e.trainT / s.time);
      e.queue.slice(1).forEach((q, i) => { const img = UNITS_ART[UNITS[q].sprite].right[0]; o.fillStyle = 'rgba(40,52,80,0.9)'; o.fillRect(nx + i * 40, Y + 140, 36, 26); o.drawImage(img, 22, 30, 36, 40, nx + i * 40 + 4, Y + 138, 28, 30); });
    } else if (e.stats.attack) this.text(o, `Aanval ${e.stats.attack.dmg}    Bereik ${e.stats.attack.range}`, nx, Y + 116, { size: 17 });
    else if (e.stats.food) this.text(o, `Voedsel +${e.stats.food}`, nx, Y + 116, { size: 17 });
    else if (e.stats.dropoff) this.text(o, 'Hier leveren boeren hout af.', nx, Y + 116, { size: 17 });
  }

  bar(o, x, y, w, f) {
    o.fillStyle = 'rgba(0,0,0,0.6)'; o.beginPath(); o.roundRect(x, y, w, 10, 5); o.fill();
    o.fillStyle = '#e0b850'; o.beginPath(); o.roundRect(x, y, Math.max(6, w * Math.min(1, f)), 10, 5); o.fill();
  }

  // keuzevenster van een missie (bijvoorbeeld de Waalbrug)
  drawChoice(o) {
    const c = this.g.choice, w = 900, h = 330, x = (SW - w) / 2, y = 190;
    o.fillStyle = 'rgba(0,0,0,0.55)'; o.fillRect(0, 0, SW, SH);
    o.fillStyle = 'rgba(22,16,12,0.96)'; o.beginPath(); o.roundRect(x, y, w, h, 14); o.fill(); o.strokeStyle = '#d0a850'; o.lineWidth = 2; o.stroke();
    this.text(o, c.title, SW / 2, y + 44, { size: 34, color: '#ffe2a0', align: 'center', font: FONT_TITLE, bold: true });
    this.text(o, c.text, SW / 2, y + 92, { size: 21, color: '#f0e6d0', align: 'center' });
    this.choiceRects = c.options.map((op, i) => ({ id: op.id, x: x + 40 + i * 420, y: y + 130, w: 400, h: 160 }));
    c.options.forEach((op, i) => {
      const r = this.choiceRects[i], on = this.mouse.x >= r.x && this.mouse.x < r.x + r.w && this.mouse.y >= r.y && this.mouse.y < r.y + r.h;
      o.fillStyle = on ? 'rgba(120,40,24,0.95)' : 'rgba(70,28,18,0.9)'; o.beginPath(); o.roundRect(r.x, r.y, r.w, r.h, 10); o.fill();
      o.strokeStyle = on ? '#ffe08a' : 'rgba(208,168,80,0.6)'; o.lineWidth = on ? 3 : 1.5; o.stroke();
      this.text(o, op.label, r.x + r.w / 2, r.y + 36, { size: 28, color: '#fff0d0', align: 'center', font: FONT_TITLE, bold: true });
      op.desc.forEach((ln, k) => this.text(o, ln, r.x + r.w / 2, r.y + 78 + k * 26, { size: 18, color: '#e8d8b8', align: 'center' }));
    });
  }

  drawHelp(o) {
    const x = SW / 2 - 380, y = 110, w = 760, h = 520;
    o.fillStyle = 'rgba(16,12,8,0.94)'; o.beginPath(); o.roundRect(x, y, w, h, 14); o.fill(); o.strokeStyle = '#d0a850'; o.lineWidth = 2; o.stroke();
    this.text(o, 'Besturing', x + 34, y + 40, { size: 28, color: '#f0cc6a', font: FONT_TITLE, bold: true });
    const lines = [
      'Linksklik of een kader slepen: units selecteren',
      'Dubbelklik: alle units van dat soort in beeld',
      'Rechtsklik: lopen, aanvallen, met een boer oogsten of een gebouw repareren',
      'B = bouwmenu, daarna F/K/H/T/R voor het gebouw',
      'M lopen · S stoppen · A aanvallen (ook naar een plek)',
      'Ctrl+1..9 groep maken, 1..9 groep kiezen (2x: camera erheen)',
      'Pijltjestoetsen, muis aan de rand of klik op de minimap: camera',
      'Muiswiel of + en -: in- en uitzoomen',
      'Q: vaardigheid van je held (bij meer helden ook E, R, T)',
      'Spatie: naar je selectie springen · P pauze · N geluid · Ctrl+S opslaan',
    ];
    lines.forEach((l, i) => this.text(o, l, x + 34, y + 90 + i * 32, { size: 19 }));
    this.text(o, 'Doel', x + 34, y + 368, { size: 24, color: '#f0cc6a', font: FONT_TITLE, bold: true });
    this.text(o, 'Verwoest de burcht op het Valkhof in Nijmegen. Verlies je het raadhuis in Wyler, dan is het voorbij.', x + 34, y + 404, { size: 18 });
    this.text(o, 'Tip: laat boeren goud en hout halen, bouw boerderijen voor voedsel en een kazerne voor soldaten.', x + 34, y + 440, { size: 17, color: '#a8d890' });
    this.text(o, 'F1 of Esc sluit dit venster.', x + 34, y + 480, { size: 16, color: '#a89878' });
  }
}
