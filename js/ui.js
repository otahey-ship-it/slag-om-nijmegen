// Paneel links (minimap, info, knoppen), bovenbalk en alle muis/toetsenbord-invoer.
import { W, H, TILE, MAPN, PANEL, TOPBAR, VIEW_X, VIEW_Y, VIEW_W, VIEW_H, idx, h2, vn, canvas, inMap } from './util.js';
import { UNITS, BUILDINGS, BUILD_MENU, MAX_SELECT } from './config.js';
import { UNIT_SPRITES, BUILDING_SPRITES, ICONS } from './sprites.js';

const MM = { x: 8, y: 18 };
const INFO = { x: 4, y: 119, w: 104, h: 58 };
const BTN = { x: 6, y: 182, w: 32, h: 24, gx: 34, gy: 26 };
const TIP = { x: 4, y: 262, w: 104, h: 35 };
const BUILD_KEYS = { farm: 'f', barracks: 'k', lumbermill: 'h', tower: 't', townhall: 'r' };
const TRAIN_KEYS = { peasant: 'b', footman: 'v', archer: 'o', knight: 'r', peon: 'p', grunt: 'g', spear: 's', wolf: 'w' };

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
    this.fogMini = canvas(MAPN, MAPN); this.fogT = 0;
  }

  // ---------- achtergronden ----------
  makePanel() {
    const c = canvas(PANEL, H), x = c.getContext('2d');
    for (let y = TOPBAR; y < H; y++) for (let i = 0; i < PANEL - 2; i++) {
      const row = Math.floor(y / 6), off = (row % 2) * 6, bx = Math.floor((i + off) / 12);
      let col;
      if (y % 6 === 0 || (i + off) % 12 === 0) col = '#2a2218';
      else { const v = h2(bx, row) * 0.6 + vn(i, y, 3) * 0.4; col = v > 0.66 ? '#62553f' : v > 0.4 ? '#56493a' : '#4a3f32'; }
      x.fillStyle = col; x.fillRect(i, y, 1, 1);
    }
    x.fillStyle = '#6a4a18'; x.fillRect(PANEL - 2, TOPBAR, 1, H);
    x.fillStyle = '#d8b050'; x.fillRect(PANEL - 1, TOPBAR, 1, H);
    const frame = (fx, fy, w, h, fill) => {
      if (fill) { x.fillStyle = fill; x.fillRect(fx, fy, w, h); }
      x.fillStyle = '#d8b050'; x.fillRect(fx, fy, w, 1); x.fillRect(fx, fy, 1, h);
      x.fillStyle = '#6a4a18'; x.fillRect(fx, fy + h - 1, w, 1); x.fillRect(fx + w - 1, fy, 1, h);
    };
    frame(MM.x - 2, MM.y - 2, 100, 100, '#000');
    frame(INFO.x, INFO.y, INFO.w, INFO.h, '#2a2218');
    frame(TIP.x, TIP.y, TIP.w, TIP.h, '#2a2218');
    return c;
  }

  makeTop() {
    const c = canvas(W, TOPBAR), x = c.getContext('2d');
    for (let y = 0; y < TOPBAR - 2; y++) for (let i = 0; i < W; i++) {
      const v = vn(i, y * 8, 14) * 0.7 + h2(i, y) * 0.3;
      x.fillStyle = v > 0.62 ? '#553417' : v > 0.38 ? '#44290f' : '#341f0c'; x.fillRect(i, y, 1, 1);
    }
    x.fillStyle = '#6a4a18'; x.fillRect(0, TOPBAR - 2, W, 1);
    x.fillStyle = '#d8b050'; x.fillRect(0, TOPBAR - 1, W, 1);
    return c;
  }

  get ownSel() { return this.g.selection.filter(e => e.team === 'human'); }
  get ownUnits() { return this.g.selection.filter(e => e.team === 'human' && e.isUnit); }

  // ---------- knoppen ----------
  buttons() {
    const g = this.g, own = this.ownSel, out = [];
    const cancel = (label, act) => ({ slot: 8, icon: 'cancel', label, key: 'Escape', enabled: true, act });
    if (this.placing || this.targeting) return [cancel('Annuleren', () => this.cancelMode())];
    if (!own.length) return out;
    const units = own.filter(e => e.isUnit);
    if (units.length) {
      const workers = units.filter(u => u.stats.worker);
      if (this.menu === 'build' && workers.length) {
        for (const k of BUILD_MENU) {
          const s = BUILDINGS[k], ok = !s.req || g.hasBuilding('human', s.req);
          out.push({ bsprite: k, label: s.name, cost: s.cost, key: BUILD_KEYS[k], enabled: ok, req: s.req, act: () => this.startPlacing(k) });
        }
        out.push(cancel('Terug', () => { this.menu = 'main'; }));
        return out;
      }
      out.push({ icon: 'move', label: 'Verplaatsen', key: 'm', enabled: true, act: () => { this.targeting = 'move'; } });
      out.push({ icon: 'stop', label: 'Stoppen', key: 's', enabled: true, act: () => g.commandStop(units) });
      out.push({ icon: 'attack', label: 'Aanvallen', key: 'a', enabled: true, act: () => { this.targeting = 'attack'; } });
      if (workers.length) {
        out.push({ icon: 'gather', label: 'Oogsten (mijn of boom)', key: 'o', enabled: true, act: () => { this.targeting = 'gather'; } });
        out.push({ icon: 'build', label: 'Bouwen', key: 'b', enabled: true, act: () => { this.menu = 'build'; } });
      }
      return out;
    }
    const b = own[0];
    if (own.length === 1 && !b.isUnit) {
      if (!b.built) return [cancel('Bouw annuleren', () => g.cancelConstruction(b))];
      for (const k of b.stats.trains || []) {
        const s = UNITS[k], ok = !s.req || g.hasBuilding('human', s.req);
        out.push({ usprite: k, label: `${s.name} trainen`, cost: s.cost, key: TRAIN_KEYS[k], enabled: ok, req: s.req, act: () => { if (g.train(b, k)) this.s.play('click'); else this.s.play('error'); } });
      }
      if (b.queue.length) out.push(cancel('Training annuleren', () => g.cancelTrain(b)));
    }
    return out;
  }

  layout(btns) {
    let slot = 0;
    return btns.map(b => {
      const s = b.slot != null ? b.slot : slot++;
      return { ...b, x: BTN.x + (s % 3) * BTN.gx, y: BTN.y + Math.floor(s / 3) * BTN.gy };
    });
  }

  cancelMode() { this.placing = null; this.targeting = null; this.menu = 'main'; }

  startPlacing(k) {
    const s = BUILDINGS[k];
    if (!this.g.canAfford('human', s.cost)) { this.g.msg('Niet genoeg grondstoffen.', '#ff9070'); this.s.play('error'); return; }
    this.placing = k;
  }

  // ---------- invoer ----------
  inView(x, y) { return x >= VIEW_X && y >= VIEW_Y && x < W && y < H; }
  inMini(x, y) { return x >= MM.x && y >= MM.y && x < MM.x + MAPN && y < MM.y + MAPN; }

  onMouseDown(x, y, button, shift) {
    this.s.init();
    const g = this.g;
    if (button === 2) {
      if (this.placing || this.targeting) { this.cancelMode(); return; }
      if (this.inMini(x, y)) { const tx = x - MM.x, ty = y - MM.y; this.moveCommand(tx, ty); return; }
      if (this.inView(x, y)) this.rightClick(x, y);
      return;
    }
    if (this.inMini(x, y)) { this.mmDrag = true; this.r.centerOn((x - MM.x) * TILE, (y - MM.y) * TILE); return; }
    for (const b of this.layout(this.buttons())) {
      if (x >= b.x && y >= b.y && x < b.x + BTN.w && y < b.y + BTN.h) { this.pressButton(b); return; }
    }
    if (!this.inView(x, y)) return;
    if (this.placing) { this.tryPlace(); return; }
    if (this.targeting) { this.doTarget(x, y); return; }
    this.drag = { x, y, shift }; this.dragging = false;
  }

  onMouseMove(x, y) {
    this.mouse.x = x; this.mouse.y = y; this.mouse.inside = x >= 0 && y >= 0 && x < W && y < H;
    if (this.mmDrag) this.r.centerOn((Math.max(0, Math.min(MAPN - 1, x - MM.x))) * TILE, (Math.max(0, Math.min(MAPN - 1, y - MM.y))) * TILE);
    if (this.drag && (Math.abs(x - this.drag.x) > 3 || Math.abs(y - this.drag.y) > 3)) this.dragging = true;
  }

  onMouseUp(x, y, button, dbl) {
    if (button !== 0) return;
    this.mmDrag = false;
    if (!this.drag) return;
    const d = this.drag; this.drag = null;
    if (this.dragging) { this.dragging = false; this.selectBox(d.x, d.y, x, y, d.shift); }
    else this.selectAt(x, y, d.shift, dbl);
  }

  pressButton(b) {
    if (!b.enabled) {
      this.g.msg(b.req ? `Eerst een ${BUILDINGS[b.req].name.toLowerCase()} bouwen.` : 'Dat kan nu niet.', '#ff9070');
      this.s.play('error'); return;
    }
    this.s.play('click');
    b.act();
  }

  selectAt(x, y, add, dbl) {
    const g = this.g, [wx, wy] = this.r.toWorld(x, y);
    const u = g.unitAtPx(wx, wy, u => g.isVisible(u));
    let pick = u;
    if (!pick) { const b = g.buildingAt(Math.floor(wx / TILE), Math.floor(wy / TILE)); if (b && g.isVisible(b)) pick = b; }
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
      g.voice(pick, c.n >= 5 ? 'annoyed' : 'select');
      this.s.play('select');
    } else this.s.play('click');
  }

  onScreen(e) { return e.x >= this.r.cam.x && e.y >= this.r.cam.y && e.x < this.r.cam.x + VIEW_W && e.y < this.r.cam.y + VIEW_H; }

  selectBox(x0, y0, x1, y1, add) {
    const g = this.g;
    const [ax, ay] = this.r.toWorld(Math.min(x0, x1), Math.min(y0, y1));
    const [bx, by] = this.r.toWorld(Math.max(x0, x1), Math.max(y0, y1));
    let list = g.units.filter(u => u.alive && !u.hidden && u.team === 'human' && u.x >= ax - 3 && u.x <= bx + 3 && u.y >= ay - 3 && u.y <= by + 6);
    if (list.some(u => !u.stats.worker)) list = list.filter(u => !u.stats.worker).concat(list.filter(u => u.stats.worker));
    if (!list.length) return;
    g.selection = (add ? [...new Set([...g.selection.filter(e => e.isUnit && e.team === 'human'), ...list])] : list).slice(0, MAX_SELECT);
    this.menu = 'main';
    g.voice(g.selection[0], 'select');
    this.s.play('select');
  }

  targetAt(x, y) {
    const g = this.g, [wx, wy] = this.r.toWorld(x, y), tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
    const u = g.unitAtPx(wx, wy, u => u.team !== 'human' && g.isVisible(u));
    const b = g.buildingAt(tx, ty);
    const tree = inMap(tx, ty) && g.map.wood[idx(tx, ty)] > 0 && g.explored[idx(tx, ty)] ? [tx, ty] : null;
    return { wx, wy, tx, ty, enemy: u || (b && b.team === 'orc' && g.isVisible(b) ? b : null), building: b && g.isVisible(b) ? b : null, tree };
  }

  rightClick(x, y) {
    const g = this.g, units = this.ownUnits, t = this.targetAt(x, y);
    if (!units.length) {
      const own = this.ownSel;
      if (own.length === 1 && !own[0].isUnit && own[0].stats.trains) {
        own[0].rally = { tx: t.tx, ty: t.ty, mine: t.building && t.building.kind === 'goldmine' ? t.building : null, tree: t.tree };
        this.r.markers.push({ x: Math.round(t.wx), y: Math.round(t.wy), t: g.time, color: '#3cff3c' });
        this.s.play('order');
      }
      return;
    }
    const workers = units.filter(u => u.stats.worker), others = units.filter(u => !u.stats.worker);
    if (t.enemy) {
      g.commandAttack(units, t.enemy);
      this.r.markers.push({ x: Math.round(t.wx), y: Math.round(t.wy), t: g.time, color: '#ff3c3c' });
    } else if (t.building && t.building.kind === 'goldmine' && workers.length) {
      g.commandGather(workers, t.building);
      if (others.length) g.commandMove(others, t.tx, t.ty);
    } else if (t.tree && workers.length) {
      g.commandGather(workers, t.tree);
      if (others.length) g.commandMove(others, t.tx, t.ty);
    } else if (t.building && t.building.team === 'human' && !t.building.built && workers.length) {
      g.commandMove(units, t.tx, t.ty);
    } else if (t.building && t.building.team === 'human' && t.building.stats.dropoff && workers.some(w => w.carry)) {
      for (const w of workers) if (w.carry) { const prev = w.order; w.order = { type: 'gather', res: w.carry.type, stage: 'return', mine: prev && prev.mine, tree: prev && prev.tree || [w.tx, w.ty] }; w.path = null; }
      if (others.length) g.commandMove(others, t.tx, t.ty);
    } else {
      g.commandMove(units, t.tx, t.ty);
      this.r.markers.push({ x: Math.round(t.wx), y: Math.round(t.wy), t: g.time, color: '#3cff3c' });
    }
    g.voice(units[0], 'order');
    this.s.play('order');
  }

  moveCommand(tx, ty) {
    const units = this.ownUnits;
    if (!units.length) return;
    this.g.commandMove(units, tx, ty);
    this.s.play('order');
  }

  doTarget(x, y) {
    const g = this.g, units = this.ownUnits, t = this.targetAt(x, y), mode = this.targeting;
    this.targeting = null;
    if (!units.length) return;
    if (mode === 'move') { g.commandMove(units, t.tx, t.ty); }
    else if (mode === 'attack') {
      if (t.enemy) g.commandAttack(units, t.enemy);
      else { g.commandMove(units.filter(u => !u.stats.worker), t.tx, t.ty, true); }
    } else if (mode === 'gather') {
      if (t.building && t.building.kind === 'goldmine') g.commandGather(units, t.building);
      else if (t.tree) g.commandGather(units, t.tree);
      else { g.msg('Klik op een goudmijn of een boom.', '#ff9070'); this.s.play('error'); return; }
    }
    this.r.markers.push({ x: Math.round(t.wx), y: Math.round(t.wy), t: g.time, color: mode === 'attack' ? '#ff3c3c' : '#3cff3c' });
    g.voice(units[0], 'order');
    this.s.play('order');
  }

  tryPlace() {
    const g = this.g, k = this.placing, s = BUILDINGS[k];
    const [bx, by] = this.placeTile || [0, 0];
    let explored = true;
    for (let j = 0; j < s.size; j++) for (let i = 0; i < s.size; i++) if (!inMap(bx + i, by + j) || !g.explored[idx(bx + i, by + j)]) explored = false;
    if (!explored || !g.map.canBuild(bx, by, s.size)) { g.msg('Je kunt hier niet bouwen.', '#ff9070'); this.s.play('error'); return; }
    const workers = this.ownUnits.filter(u => u.stats.worker);
    if (!workers.length) { this.cancelMode(); return; }
    workers.sort((a, b) => Math.hypot(a.tx - bx, a.ty - by) - Math.hypot(b.tx - bx, b.ty - by));
    if (g.commandBuild(workers[0], k, bx, by)) {
      g.voice(workers[0], 'order'); this.s.play('order');
      if (!this.keys.has('Shift')) { this.placing = null; this.menu = 'main'; }
    } else this.s.play('error');
  }

  onKey(e, down) {
    const k = e.key;
    if (down) this.keys.add(k); else { this.keys.delete(k); return; }
    this.s.init();
    const g = this.g;
    if (k === 'F1' || k === '?') { this.help = !this.help; e.preventDefault(); return; }
    if (k === 'p' || k === 'P' || k === 'Pause') { this.paused = !this.paused; return; }
    if (k === 'n' || k === 'N') { const on = this.s.toggle(); g.msg(on ? 'Geluid aan' : 'Geluid uit'); return; }
    if (k === 'Escape') { if (this.help) this.help = false; else if (this.placing || this.targeting || this.menu !== 'main') this.cancelMode(); else g.selection = []; return; }
    if (k === ' ') { const e0 = g.selection[0] || g.townhall; if (e0) this.r.centerOn(e0.x, e0.y); e.preventDefault(); return; }
    if (/^[0-9]$/.test(k)) {
      if (e.ctrlKey || e.metaKey) { g.groups[k] = this.ownSel.filter(e => e.isUnit); g.msg(`Groep ${k} opgeslagen.`); e.preventDefault(); return; }
      const grp = (g.groups[k] || []).filter(u => u.alive);
      if (grp.length) {
        g.selection = grp;
        const now = performance.now();
        if (this.lastGroupKey.k === k && now - this.lastGroupKey.t < 400) this.r.centerOn(grp[0].x, grp[0].y);
        this.lastGroupKey = { k, t: now };
      }
      return;
    }
    if (k.startsWith('Arrow')) { e.preventDefault(); return; }
    const lk = k.toLowerCase();
    for (const b of this.buttons()) if (b.key && b.key.toLowerCase() === lk) { this.pressButton(b); return; }
  }

  update(dt) {
    const sp = 320 * dt;
    let dx = 0, dy = 0;
    if (this.keys.has('ArrowLeft')) dx -= sp; if (this.keys.has('ArrowRight')) dx += sp;
    if (this.keys.has('ArrowUp')) dy -= sp; if (this.keys.has('ArrowDown')) dy += sp;
    const m = this.mouse;
    if (m.inside && !this.drag && !this.mmDrag) {
      if (m.x <= 2) dx -= sp; if (m.x >= W - 3) dx += sp;
      if (m.y <= 2) dy -= sp; if (m.y >= H - 3) dy += sp;
    }
    if (dx || dy) this.r.scroll(dx, dy);
    this.hoverBtn = null;
    for (const b of this.layout(this.buttons())) if (m.x >= b.x && m.y >= b.y && m.x < b.x + BTN.w && m.y < b.y + BTN.h) this.hoverBtn = b;
    this.fogT -= dt;
    if (this.fogT <= 0) { this.fogT = 0.25; this.updateFogMini(); }
  }

  updateFogMini() {
    const g = this.g, c = this.fogMini.getContext('2d'), img = c.createImageData(MAPN, MAPN), D = img.data;
    for (let i = 0; i < MAPN * MAPN; i++) {
      D[i * 4 + 3] = !g.explored[i] ? 255 : !g.visible[i] ? 110 : 0;
    }
    c.putImageData(img, 0, 0);
  }

  // ---------- tekenen ----------
  draw(ctx) {
    const g = this.g, r = this.r, p = g.players.human;
    ctx.drawImage(this.topBg, 0, 0);
    ctx.drawImage(this.panelBg, 0, 0);
    // bovenbalk
    const icon = (x, col, col2) => { ctx.fillStyle = '#120c06'; ctx.fillRect(x - 1, 2, 8, 7); ctx.fillStyle = col; ctx.fillRect(x, 3, 6, 5); ctx.fillStyle = col2; ctx.fillRect(x + 1, 4, 2, 2); };
    icon(122, '#e8c040', '#fff0a0'); r.text(`Goud ${Math.floor(p.gold)}`, 132, 6, '#f0d890');
    icon(190, '#8a5a2a', '#c8a060'); r.text(`Hout ${Math.floor(p.wood)}`, 200, 6, '#f0d890');
    icon(256, '#b04030', '#e07060');
    const fu = g.foodUsed('human'), fc = g.foodCap('human');
    r.text(`Voedsel ${fu}/${fc}`, 266, 6, fu >= fc ? '#ff8060' : '#f0d890');
    r.text('F1 help  P pauze  N geluid', W - 4, 6, '#c8a878', 7, 'right');
    r.text('Slag om Nijmegen', 4, 6, '#f0d890', 7);

    // minimap
    ctx.drawImage(g.map.mini, MM.x, MM.y);
    for (const b of g.buildings) {
      if (!b.alive || !g.isVisible(b)) continue;
      ctx.fillStyle = b.team === 'human' ? '#5090ff' : b.team === 'orc' ? '#ff4030' : '#f0d040';
      ctx.fillRect(MM.x + b.tx, MM.y + b.ty, b.size, b.size);
    }
    ctx.drawImage(this.fogMini, MM.x, MM.y);
    for (const u of g.units) {
      if (!u.alive || u.hidden || !g.isVisible(u)) continue;
      ctx.fillStyle = u.team === 'human' ? '#80c0ff' : '#ff5040';
      ctx.fillRect(MM.x + u.tx, MM.y + u.ty, 1, 1);
    }
    for (const pg of g.pings) {
      const age = g.time - pg.t;
      if (age > 3) continue;
      const rr = Math.round(2 + (age * 4) % 4);
      ctx.strokeStyle = '#ff3c3c'; ctx.strokeRect(MM.x + pg.x - rr + 0.5, MM.y + pg.y - rr + 0.5, rr * 2, rr * 2);
    }
    g.pings = g.pings.filter(pg => g.time - pg.t < 3);
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(MM.x + Math.floor(r.cam.x / TILE) + 0.5, MM.y + Math.floor(r.cam.y / TILE) + 0.5, Math.round(VIEW_W / TILE) - 1, Math.round(VIEW_H / TILE) - 1);

    this.drawInfo(ctx);

    // knoppen
    for (const b of this.layout(this.buttons())) this.drawButton(ctx, b);

    // tooltip
    const hb = this.hoverBtn;
    if (hb) {
      r.text(hb.label, TIP.x + 4, TIP.y + 8, hb.enabled ? '#f0d890' : '#a08870');
      if (hb.cost) r.text(`Goud ${hb.cost.gold}  Hout ${hb.cost.wood}`, TIP.x + 4, TIP.y + 17, '#c8b898');
      if (!hb.enabled && hb.req) r.text(`Vereist: ${BUILDINGS[hb.req].name}`, TIP.x + 4, TIP.y + 26, '#ff9070');
      else if (hb.key) r.text(`Sneltoets: ${hb.key === 'Escape' ? 'Esc' : hb.key.toUpperCase()}`, TIP.x + 4, TIP.y + 26, '#8a7a60');
    } else if (this.placing) {
      r.text('Klik om te bouwen', TIP.x + 4, TIP.y + 8, '#f0d890');
      r.text('Rechtsklik: annuleren', TIP.x + 4, TIP.y + 17, '#c8b898');
    } else if (this.targeting) {
      r.text({ move: 'Klik waar ze heen moeten', attack: 'Klik op een vijand of plek', gather: 'Klik op mijn of boom' }[this.targeting], TIP.x + 4, TIP.y + 8, '#f0d890');
    } else {
      const m = Math.floor(g.time / 60), s = Math.floor(g.time % 60);
      r.text(`Tijd ${m}:${String(s).padStart(2, '0')}`, TIP.x + 4, TIP.y + 8, '#c8b898');
      r.text(`Verslagen: ${g.stats.killed}`, TIP.x + 4, TIP.y + 17, '#c8b898');
      r.text(`Golf ${g.ai.wave}  volgende ~${Math.max(0, Math.ceil(g.ai.waveT))}s`, TIP.x + 4, TIP.y + 26, '#8a7a60');
    }
    // cursor bij doelmodus
    if (this.targeting && this.inView(this.mouse.x, this.mouse.y)) {
      ctx.fillStyle = this.targeting === 'attack' ? '#ff3c3c' : '#3cff3c';
      const { x, y } = this.mouse;
      ctx.fillRect(x - 4, y, 3, 1); ctx.fillRect(x + 2, y, 3, 1); ctx.fillRect(x, y - 4, 1, 3); ctx.fillRect(x, y + 2, 1, 3);
    }
    if (this.help) this.drawHelp(ctx);
    if (this.paused) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(VIEW_X, VIEW_Y, VIEW_W, VIEW_H); r.text('PAUZE', VIEW_X + VIEW_W / 2, VIEW_Y + VIEW_H / 2, '#f0d890', 20, 'center'); r.text('Druk op P om verder te spelen', VIEW_X + VIEW_W / 2, VIEW_Y + VIEW_H / 2 + 16, '#c8b898', 8, 'center'); }
  }

  drawButton(ctx, b) {
    const { x, y } = b, w = BTN.w, h = BTN.h;
    const hover = this.hoverBtn && this.hoverBtn.x === x && this.hoverBtn.y === y;
    ctx.fillStyle = '#120c06'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hover ? '#6a5a44' : '#5a4a36'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = '#a08860'; ctx.fillRect(x + 1, y + 1, w - 2, 1); ctx.fillRect(x + 1, y + 1, 1, h - 2);
    ctx.fillStyle = '#241a10'; ctx.fillRect(x + 1, y + h - 2, w - 2, 1); ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
    if (!b.enabled) ctx.globalAlpha = 0.35;
    if (b.icon) { const ic = ICONS[b.icon]; ctx.drawImage(ic, x + Math.floor((w - ic.width) / 2), y + Math.floor((h - ic.height) / 2)); }
    if (b.usprite) { const s = UNIT_SPRITES[UNITS[b.usprite].sprite].right[0]; ctx.drawImage(s, x + Math.floor((w - s.width) / 2), y + Math.floor((h - s.height) / 2)); }
    if (b.bsprite) { const s = BUILDING_SPRITES[b.bsprite].img, sc = Math.min((w - 6) / s.width, (h - 4) / s.height); ctx.drawImage(s, x + Math.round((w - s.width * sc) / 2), y + Math.round((h - s.height * sc) / 2), Math.round(s.width * sc), Math.round(s.height * sc)); }
    ctx.globalAlpha = 1;
  }

  drawInfo(ctx) {
    const g = this.g, r = this.r, sel = g.selection;
    if (!sel.length) {
      r.text('Niets geselecteerd', INFO.x + 6, INFO.y + 10, '#8a7a60');
      r.text('Sleep een kader om', INFO.x + 6, INFO.y + 24, '#8a7a60');
      r.text('units te kiezen.', INFO.x + 6, INFO.y + 33, '#8a7a60');
      return;
    }
    if (sel.length > 1) {
      sel.forEach((u, i) => {
        const cx = INFO.x + 4 + (i % 6) * 16, cy = INFO.y + 4 + Math.floor(i / 6) * 26;
        ctx.fillStyle = '#1a140e'; ctx.fillRect(cx, cy, 15, 22);
        const s = UNIT_SPRITES[u.sprite] || UNIT_SPRITES[u.stats.sprite], img = s.right[0];
        const sc = Math.min(1, 14 / img.width);
        ctx.drawImage(img, cx + Math.round((15 - img.width * sc) / 2), cy + 2, Math.round(img.width * sc), Math.round(img.height * sc));
        const hp = u.hp / u.maxHp;
        ctx.fillStyle = '#400'; ctx.fillRect(cx + 1, cy + 19, 13, 2);
        ctx.fillStyle = hp > 0.5 ? '#40d030' : hp > 0.25 ? '#e0c020' : '#e03020'; ctx.fillRect(cx + 1, cy + 19, Math.max(1, Math.round(13 * hp)), 2);
      });
      return;
    }
    const e = sel[0];
    // portret
    ctx.fillStyle = e.team === 'human' ? '#3a5a8a' : e.team === 'orc' ? '#6a2a1a' : '#5a5040';
    ctx.fillRect(INFO.x + 4, INFO.y + 4, 32, 32);
    if (e.isUnit) {
      const s = UNIT_SPRITES[e.sprite] || UNIT_SPRITES[e.stats.sprite], img = s.right[0];
      const sc = Math.min(3, Math.floor(30 / Math.max(img.width, img.height)));
      ctx.drawImage(img, INFO.x + 4 + Math.round((32 - img.width * sc) / 2), INFO.y + 4 + Math.round((32 - img.height * sc) / 2), img.width * sc, img.height * sc);
    } else {
      const img = BUILDING_SPRITES[e.kind].img, sc = 30 / img.width;
      ctx.drawImage(img, INFO.x + 5, INFO.y + 5 + Math.round((30 - img.height * sc) / 2), 30, Math.round(img.height * sc));
    }
    const nx = INFO.x + 40;
    const name = e.name.length > 15 ? e.name.slice(0, 14) + '.' : e.name;
    r.text(name, nx, INFO.y + 8, '#f0d890');
    if (e.kind !== 'goldmine') {
      const hp = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#401010'; ctx.fillRect(nx, INFO.y + 14, 60, 4);
      ctx.fillStyle = hp > 0.5 ? '#40c030' : hp > 0.25 ? '#e0c020' : '#e03020'; ctx.fillRect(nx, INFO.y + 14, Math.max(1, Math.round(60 * hp)), 4);
      r.text(`${Math.ceil(e.hp)}/${e.maxHp}`, nx, INFO.y + 24, '#c8b898', 7);
    }
    if (e.isUnit) {
      const s = e.stats;
      r.text(`Schade ${s.dmg}  Pantser ${s.armor}`, INFO.x + 6, INFO.y + 44, '#c8b898', 7);
      const st = e.carry ? `Draagt ${e.carry.amount} ${e.carry.type === 'gold' ? 'goud' : 'hout'}` : s.ranged ? `Bereik ${s.range}` : `Snelheid ${s.speed}`;
      r.text(st, INFO.x + 6, INFO.y + 52, '#c8b898', 7);
    } else if (e.kind === 'goldmine') {
      r.text(`Goud: ${e.gold}`, nx, INFO.y + 20, '#f0d040');
    } else if (!e.built) {
      r.text(`Bouwen... ${Math.floor(e.progress * 100)}%`, INFO.x + 6, INFO.y + 44, '#c8b898', 7);
      this.bar(ctx, INFO.x + 6, INFO.y + 49, 92, e.progress);
    } else if (e.queue.length) {
      const k = e.queue[0], s = UNITS[k];
      r.text(`Traint: ${s.name}`, INFO.x + 6, INFO.y + 42, '#c8b898', 7);
      this.bar(ctx, INFO.x + 6, INFO.y + 46, 60, e.trainT / s.time);
      e.queue.slice(1).forEach((q, i) => { const img = UNIT_SPRITES[UNITS[q].sprite].right[0]; ctx.drawImage(img, INFO.x + 70 + i * 8, INFO.y + 42, 8, 10); });
    } else if (e.stats.attack) {
      r.text(`Schade ${e.stats.attack.dmg}  Bereik ${e.stats.attack.range}`, INFO.x + 6, INFO.y + 44, '#c8b898', 7);
    } else if (e.stats.food) {
      r.text(`Voedsel +${e.stats.food}`, INFO.x + 6, INFO.y + 44, '#c8b898', 7);
    }
  }

  bar(ctx, x, y, w, f) {
    ctx.fillStyle = '#120c06'; ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#d8b050'; ctx.fillRect(x + 1, y + 1, Math.max(0, Math.round((w - 2) * Math.min(1, f))), 3);
  }

  drawHelp(ctx) {
    const r = this.r, x = VIEW_X + 24, y = VIEW_Y + 16, w = VIEW_W - 48, h = VIEW_H - 32;
    ctx.fillStyle = 'rgba(20,14,8,0.92)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#d8b050'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const lines = [
      ['Besturing', '#f0d890'],
      ['Linksklik / sleep een kader: selecteren', '#c8b898'],
      ['Dubbelklik: alle units van dat soort', '#c8b898'],
      ['Rechtsklik: lopen, aanvallen, oogsten', '#c8b898'],
      ['Boer + rechtsklik op mijn of boom: oogsten', '#c8b898'],
      ['B = bouwmenu, daarna F/K/H/T/R', '#c8b898'],
      ['M lopen  S stop  A aanvallen (ook naar een plek)', '#c8b898'],
      ['Ctrl+1..9 groep maken, 1..9 groep kiezen', '#c8b898'],
      ['Pijltjes of muis aan de rand: scrollen', '#c8b898'],
      ['Spatie: naar je selectie springen', '#c8b898'],
      ['', '#c8b898'],
      ['Doel', '#f0d890'],
      ['Verwoest de burcht op het Valkhof in Nijmegen.', '#c8b898'],
      ['Verlies je raadhuis in Wyler, dan is het voorbij.', '#c8b898'],
      ['', '#c8b898'],
      ['Tip: bouw eerst boerderijen en een kazerne.', '#a0d890'],
      ['De orks vallen in golven aan. F1 sluit dit venster.', '#a0d890'],
    ];
    lines.forEach(([t, c], i) => r.text(t, x + 10, y + 12 + i * 14, c, 8));
  }
}
