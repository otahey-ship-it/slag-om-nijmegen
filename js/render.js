// Tekent de wereld (terrein, bomen, gebouwen, units, effecten, fog of war).
import { TILE, MAPN, VIEW_X, VIEW_Y, VIEW_W, VIEW_H, idx, clamp, canvas } from './util.js';
import { UNIT_SPRITES, BUILDING_SPRITES, TREES, STUMP, CORPSE, RUBBLE } from './sprites.js';
import { BUILDINGS } from './config.js';

function ditherTile(level) {
  const c = canvas(TILE, TILE), x = c.getContext('2d');
  x.fillStyle = '#000';
  for (let y = 0; y < TILE; y++) for (let i = 0; i < TILE; i++) {
    const on = level === 2 ? (i + y) % 2 === 0 : level === 3 ? !(i % 2 === 1 && y % 2 === 1) : (i % 2 === 0 && y % 2 === 0);
    if (on) x.fillRect(i, y, 1, 1);
  }
  return c;
}

export class Renderer {
  constructor(game, ctx) {
    this.g = game; this.ctx = ctx;
    this.cam = { x: 0, y: 0 };
    this.texts = [];
    this.D50 = ditherTile(2); this.D75 = ditherTile(3); this.D25 = ditherTile(1);
    this.markers = [];
  }

  centerOn(px, py) {
    this.cam.x = clamp(Math.round(px - VIEW_W / 2), 0, MAPN * TILE - VIEW_W);
    this.cam.y = clamp(Math.round(py - VIEW_H / 2), 0, MAPN * TILE - VIEW_H);
  }

  scroll(dx, dy) { this.centerOn(this.cam.x + VIEW_W / 2 + dx, this.cam.y + VIEW_H / 2 + dy); }

  text(str, x, y, color = '#f0e0b0', size = 8, align = 'left') { this.texts.push({ str, x, y, color, size, align }); }

  toWorld(ix, iy) { return [ix - VIEW_X + this.cam.x, iy - VIEW_Y + this.cam.y]; }

  draw(ui, fog = true, full = false) {
    const g = this.g, ctx = this.ctx, map = g.map, cam = this.cam;
    const VX = full ? 0 : VIEW_X, VY = full ? 0 : VIEW_Y, VW = full ? 480 : VIEW_W, VH = full ? 300 : VIEW_H;
    cam.x = Math.round(cam.x); cam.y = Math.round(cam.y);
    const ox = VX - cam.x, oy = VY - cam.y;
    ctx.save();
    ctx.beginPath(); ctx.rect(VX, VY, VW, VH); ctx.clip();
    ctx.drawImage(map.canvas, cam.x, cam.y, VW, VH, VX, VY, VW, VH);

    const tx0 = Math.max(0, Math.floor(cam.x / TILE) - 1), ty0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const tx1 = Math.min(MAPN - 1, Math.ceil((cam.x + VW) / TILE) + 1), ty1 = Math.min(MAPN - 1, Math.ceil((cam.y + VH) / TILE) + 1);

    // decals
    for (const d of g.decals) {
      if (d.kind === 'rubble') ctx.drawImage(RUBBLE[d.size], d.x + ox, d.y + oy);
      else { ctx.globalAlpha = Math.max(0, 1 - (g.time - d.t) / 40); ctx.drawImage(CORPSE, Math.round(d.x - 7 + ox), Math.round(d.y - 2 + oy)); ctx.globalAlpha = 1; }
    }
    // stronken
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (map.stump[idx(tx, ty)]) ctx.drawImage(STUMP, tx * TILE + 4 + ox, ty * TILE + 9 + oy);

    // alles wat gesorteerd getekend moet worden
    const list = [];
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const i = idx(tx, ty);
      if (map.wood[i] > 0) list.push({ y: ty * TILE + 15, tree: TREES[map.treeVar[i]], tx, ty });
    }
    for (const b of g.buildings) {
      if (!b.alive || (fog && !g.isVisible(b))) continue;
      if (b.tx > tx1 || b.ty > ty1 || b.tx + b.size < tx0 || b.ty + b.size < ty0) continue;
      list.push({ y: (b.ty + b.size) * TILE, b });
    }
    for (const u of g.units) {
      if (!u.alive || u.hidden || (fog && !g.isVisible(u))) continue;
      if (u.x < cam.x - 20 || u.y < cam.y - 20 || u.x > cam.x + VW + 20 || u.y > cam.y + VH + 20) continue;
      list.push({ y: u.y + 4, u });
    }
    list.sort((a, b) => a.y - b.y);
    const sel = new Set(g.selection);
    for (const it of list) {
      if (it.tree) {
        const x = it.tx * TILE - 4 + ox, y = it.ty * TILE - 6 + oy;
        ctx.globalAlpha = 0.3; ctx.drawImage(it.tree.shadow, x + 3, y + 3); ctx.globalAlpha = 1;
        ctx.drawImage(it.tree.img, x, y);
      } else if (it.b) this.drawBuilding(it.b, ox, oy, sel.has(it.b));
      else this.drawUnit(it.u, ox, oy, sel.has(it.u));
    }

    // projectielen
    for (const p of g.projectiles) {
      const c = Math.cos(p.ang || 0), s = Math.sin(p.ang || 0);
      if (p.type === 'arrow') {
        for (let i = 0; i < 6; i++) { ctx.fillStyle = i === 0 ? '#e8e8f0' : '#c8a878'; ctx.fillRect(Math.round(p.x + ox - c * i), Math.round(p.y + oy - s * i), 1, 1); }
      } else {
        const a = p.spin;
        for (let i = -3; i <= 3; i++) { ctx.fillStyle = Math.abs(i) === 3 ? '#d0d0d8' : '#7a5a34'; ctx.fillRect(Math.round(p.x + ox + Math.cos(a) * i), Math.round(p.y + oy + Math.sin(a) * i), 1, 1); }
      }
    }
    // deeltjes
    for (const p of g.particles) {
      const x = Math.round(p.x + ox), y = Math.round(p.y + oy);
      if (p.kind === 'blood') { ctx.fillStyle = '#b01818'; ctx.fillRect(x, y, 1, 1); }
      else if (p.kind === 'chip') { ctx.fillStyle = '#a07848'; ctx.fillRect(x, y, 1, 1); }
      else if (p.kind === 'smoke') { const r = Math.round(2 + (1.5 - p.life) * 2); ctx.fillStyle = p.life > 0.8 ? '#6e6e6e' : '#8a8a8a'; ctx.globalAlpha = Math.min(1, p.life); ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; }
      else if (p.kind === 'fire') { ctx.fillStyle = p.life > 0.8 ? '#f8d848' : p.life > 0.4 ? '#f07818' : '#c02810'; ctx.fillRect(x, y, 2, 2); }
    }
    // klikmarkeringen
    for (const m of this.markers) {
      const k = Math.max(0, 1 - (g.time - m.t) / 0.5), r = Math.round(2 + k * 4);
      ctx.fillStyle = m.color;
      for (let i = -r; i <= r; i++) { ctx.fillRect(m.x + ox + i, m.y + oy + i, 1, 1); ctx.fillRect(m.x + ox + i, m.y + oy - i, 1, 1); }
    }
    this.markers = this.markers.filter(m => g.time - m.t < 0.5);

    // fog of war
    if (fog) {
      const V = g.visible, E = g.explored;
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const i = idx(tx, ty), x = tx * TILE + ox, y = ty * TILE + oy;
        if (!E[i]) {
          const edge = (tx > 0 && E[i - 1]) || (tx < MAPN - 1 && E[i + 1]) || (ty > 0 && E[i - MAPN]) || (ty < MAPN - 1 && E[i + MAPN]);
          if (edge) ctx.drawImage(this.D75, x, y); else { ctx.fillStyle = '#000'; ctx.fillRect(x, y, TILE, TILE); }
        } else if (!V[i]) {
          ctx.drawImage(this.D50, x, y);
        }
      }
    }

    // schadegetallen
    for (const f of g.floaters) if (!fog || g.visible[idx(Math.floor(f.x / TILE), Math.floor(f.y / TILE))]) this.text(f.text, f.x + ox, f.y + oy, f.color, 7, 'center');

    // gebouw plaatsen
    if (ui && ui.placing) {
      const s = BUILDINGS[ui.placing];
      const [wx, wy] = this.toWorld(ui.mouse.x, ui.mouse.y);
      const bx = Math.floor(wx / TILE - s.size / 2 + 0.5), by = Math.floor(wy / TILE - s.size / 2 + 0.5);
      ui.placeTile = [bx, by];
      ctx.globalAlpha = 0.6; ctx.drawImage(BUILDING_SPRITES[ui.placing].img, bx * TILE - 1 + ox, by * TILE - 1 + oy); ctx.globalAlpha = 0.35;
      for (let j = 0; j < s.size; j++) for (let i = 0; i < s.size; i++) {
        ctx.fillStyle = map.canBuild(bx + i, by + j, 1) && E_ok(g, bx + i, by + j) ? '#30ff30' : '#ff3030';
        ctx.fillRect((bx + i) * TILE + ox, (by + j) * TILE + oy, TILE, TILE);
      }
      ctx.globalAlpha = 1;
    }
    // sleepkader
    if (ui && ui.drag && ui.dragging) {
      const x0 = Math.min(ui.drag.x, ui.mouse.x), y0 = Math.min(ui.drag.y, ui.mouse.y);
      const w = Math.abs(ui.mouse.x - ui.drag.x), h = Math.abs(ui.mouse.y - ui.drag.y);
      ctx.strokeStyle = '#3cff3c'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w, h);
    }
    // berichten linksboven in beeld
    const msgs = full ? [] : g.messages.filter(m => g.time - m.t < 7);
    msgs.forEach((m, i) => this.text(m.text, VIEW_X + 4, VIEW_Y + 8 + i * 9, m.color, 8));
    ctx.restore();
  }

  drawBuilding(b, ox, oy, selected) {
    const ctx = this.ctx, spr = BUILDING_SPRITES[b.kind];
    const x = b.tx * TILE - 1 + ox, y = b.ty * TILE - 1 + oy, w = spr.img.width, h = spr.img.height;
    if (b.built) {
      ctx.globalAlpha = 0.35; ctx.drawImage(spr.shadow, x + 3, y + 3); ctx.globalAlpha = 1;
      ctx.drawImage(spr.img, x, y);
    } else {
      const px = b.size * TILE;
      ctx.fillStyle = '#5a3a1a'; ctx.fillRect(x + 2, y + h - px * 0.4, w - 4, px * 0.4 - 2);
      if (b.progress > 0.25) {
        const vh = Math.round(h * Math.min(1, (b.progress - 0.25) / 0.75));
        ctx.drawImage(spr.img, 0, h - vh, w, vh, x, y + h - vh, w, vh);
      }
      ctx.fillStyle = '#8a6038';
      for (let i = 3; i < w - 2; i += 8) ctx.fillRect(x + i, y + 4, 1, h - 6);
      for (let j = 6; j < h - 2; j += 7) ctx.fillRect(x + 2, y + j, w - 4, 1);
    }
    if (b.flash > 0) { ctx.globalAlpha = 0.5; ctx.drawImage(spr.white, x, y); ctx.globalAlpha = 1; }
    if (selected) {
      ctx.strokeStyle = b.team === 'human' ? '#3cff3c' : b.team === 'orc' ? '#ff3c3c' : '#f0e040';
      ctx.strokeRect(b.tx * TILE + ox + 0.5, b.ty * TILE + oy + 0.5, b.size * TILE - 1, b.size * TILE - 1);
      if (b.rally && b.team === 'human') {
        const rx = b.rally.tx * TILE + 8 + ox, ry = b.rally.ty * TILE + 8 + oy;
        ctx.fillStyle = '#3a2a1a'; ctx.fillRect(rx, ry - 8, 1, 9);
        ctx.fillStyle = '#3cff3c'; ctx.fillRect(rx + 1, ry - 8, 4, 3);
      }
    }
  }

  drawUnit(u, ox, oy, selected) {
    const ctx = this.ctx, set = UNIT_SPRITES[u.sprite] || UNIT_SPRITES[u.stats.sprite];
    const moving = u.path && u.path.length;
    let f = 0;
    if (u.atkAnim > 0) f = 2;
    else if (u.chopping) f = Math.floor(this.g.time * 4) % 2 ? 2 : 0;
    else if (moving) f = Math.floor(u.walk * 6) % 2;
    const img = set[u.dir][f];
    const scale = u.kind === 'gorbak' ? 1.5 : 1;
    const w = Math.round(set.w * scale), h = Math.round(set.h * scale);
    const x = Math.round(u.x - w / 2 + ox), y = Math.round(u.y - h + 5 + oy - (f === 1 ? 1 : 0));
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(Math.round(u.x + ox) - 4, Math.round(u.y + oy) + 3, 9, 2);
    ctx.fillRect(Math.round(u.x + ox) - 3, Math.round(u.y + oy) + 2, 7, 4);
    ctx.drawImage(img, x, y, w, h);
    if (selected) {
      ctx.strokeStyle = u.team === 'human' ? '#3cff3c' : '#ff3c3c';
      ctx.strokeRect(x - 1.5, y - 1.5, w + 2, h + 2);
      const hp = u.hp / u.maxHp;
      ctx.fillStyle = '#300'; ctx.fillRect(x, y - 4, w, 2);
      ctx.fillStyle = hp > 0.5 ? '#40d030' : hp > 0.25 ? '#e0c020' : '#e03020'; ctx.fillRect(x, y - 4, Math.max(1, Math.round(w * hp)), 2);
    }
  }
}

function E_ok(g, x, y) { return x >= 0 && y >= 0 && x < MAPN && y < MAPN && g.explored[idx(x, y)]; }
