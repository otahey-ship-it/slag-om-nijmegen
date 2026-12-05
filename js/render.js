// Isometrische weergave van de spelwereld.
import { MAPN, TILE, idx, h2 } from './util.js';
import { SW, VIEW_TOP, VIEW_BOTTOM, VIEW_H } from './layout.js';
import { iso, fromIso, TW, TH, BUILD, TREES, STUMP, CORPSE, RUBBLE, WALL_BLOCK, WALL_TOWER, UNITS_ART, chunkJob, resetGround, CHUNK_W, CHUNK_H, ORIGIN_X, poly } from './art.js';
import { T, WALL_TOWERS } from './map.js';
import { BUILDINGS, ATMOS, ZOOM, IMPACT } from './config.js';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export class Renderer {
  constructor(game) {
    this.g = game;
    this.cam = { x: 0, y: 0 };
    this.zoom = 1; this.chunks = new Map(); this.jobs = new Map(); this.silCache = new Map(); this.maskCache = new Map(); this.face = new WeakMap(); resetGround();
    this.fog = mk(MAPN, MAPN); this.fogT = 0;
    this.markers = [];
    this.towerSet = new Set(WALL_TOWERS.map(([x, y]) => y * MAPN + x));
  }

  // ---------- camera & coördinaten ----------
  // Zoomen: de wereld wordt getekend in 'wereldbeeld'-coördinaten (toScreen) en daarna geschaald met this.zoom.
  // toView geeft de echte plek op het scherm, unzoom rekent een echte schermplek terug naar het wereldbeeld.
  get vw() { return SW / this.zoom; }
  get vh() { return VIEW_H / this.zoom; }
  toScreen(tx, ty) { const [X, Y] = iso(tx, ty); return [X - this.cam.x, Y - this.cam.y + VIEW_TOP]; }
  toView(tx, ty) { const [X, Y] = iso(tx, ty); return [(X - this.cam.x) * this.zoom, (Y - this.cam.y) * this.zoom + VIEW_TOP]; }
  unzoom(sx, sy) { return [sx / this.zoom, (sy - VIEW_TOP) / this.zoom + VIEW_TOP]; }
  toTile(sx, sy) { return fromIso(sx / this.zoom + this.cam.x, (sy - VIEW_TOP) / this.zoom + this.cam.y); }
  // inzoomen rond de muis: het punt onder de cursor blijft op zijn plek
  zoomAt(f, sx, sy) {
    const z = this.zoom, wx = sx / z + this.cam.x, wy = (sy - VIEW_TOP) / z + this.cam.y;
    const nz = Math.max(ZOOM.min, Math.min(ZOOM.max, Math.round(z * f * 100) / 100)); if (nz === z) return;
    this.zoom = nz; this.cam.x = wx - sx / nz; this.cam.y = wy - (sy - VIEW_TOP) / nz; this.clamp();
  }
  drawNight(o) {
    const g = this.g;
    const NW = Math.ceil(this.vw), NH = Math.ceil(this.vh);
    if (!this.nightC || this.nightC.width !== NW || this.nightC.height !== NH) { this.nightC = document.createElement('canvas'); this.nightC.width = NW; this.nightC.height = NH; }
    const c = this.nightC, n = c.getContext('2d');
    n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, NW, NH);
    n.fillStyle = `rgba(6,12,40,${0.78 * g.darkness})`; n.fillRect(0, 0, NW, NH);
    n.globalCompositeOperation = 'destination-out';
    const hole = (tx, ty, r) => {
      const [sx, sy0] = this.toScreen(tx, ty), sy = sy0 - VIEW_TOP;
      if (sx < -r || sx > NW + r || sy < -r || sy > NH + r) return;
      const gr = n.createRadialGradient(sx, sy, r * 0.25, sx, sy, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      n.fillStyle = gr; n.beginPath(); n.ellipse(sx, sy, r, r * 0.6, 0, 0, 7); n.fill();
    };
    const fires = [];
    for (const u of g.units) if (u.alive && !u.hidden && u.team === 'human') hole(u.x / TILE, u.y / TILE, 120);
    for (const b of g.buildings) if (b.alive && (b.team === 'human' || (b.brazier && !b.doused))) { hole(b.x / TILE, b.y / TILE, b.brazier ? 230 : 150); if (b.brazier) fires.push(b); }
    // lantaarns van orks (zoals Grauwoog) en gedoofde vuurkorven
    for (const u of g.units) if (u.alive && u.lantern && g.isVisible(u)) hole(u.x / TILE, u.y / TILE, 100);
    // brandende gebouwen geven licht
    for (const b of g.buildings) if (b.alive && b.burning && g.isVisible(b)) hole(b.x / TILE, b.y / TILE, 170 * (0.9 + Math.sin(g.time * 11 + b.id) * 0.1));
    o.drawImage(c, 0, VIEW_TOP);
    // warme ramen in de gebouwen
    o.save(); o.globalCompositeOperation = 'lighter';
    for (const b of g.buildings) {
      if (!b.alive || !b.built || b.team === 'neutral' || b.kind === 'goldmine' || b.kind === 'orctower' || b.kind === 'tower' || !g.isVisible(b)) continue;
      const [sx, sy] = this.toScreen(b.tx + b.size / 2, b.ty + b.size), n2 = b.size >= 4 ? 3 : 2;
      for (let i = 0; i < n2; i++) {
        const wx = sx - 14 * (n2 - 1) / 2 + i * 14 + (b.size - 2) * -4, wy = sy - 18 - b.size * 4, f = 0.75 + 0.25 * Math.sin(g.time * (2 + i) + b.id * 1.7);
        const gr = o.createRadialGradient(wx, wy, 0, wx, wy, 14); gr.addColorStop(0, `rgba(255,200,110,${0.55 * f})`); gr.addColorStop(1, 'rgba(255,160,60,0)');
        o.fillStyle = gr; o.beginPath(); o.arc(wx, wy, 14, 0, 7); o.fill();
      }
    }
    o.restore();
    // gloed van de vuurkorven
    o.save(); o.globalCompositeOperation = 'lighter';
    for (const b of fires) {
      if (!g.explored[idx(b.tx + 1, b.ty + 1)]) continue;
      const [sx, sy] = this.toScreen(b.x / TILE, b.y / TILE), f = 0.85 + Math.sin(g.time * 9 + b.id) * 0.08 + Math.sin(g.time * 23 + b.id * 3) * 0.05;
      const gr = o.createRadialGradient(sx, sy - 40, 4, sx, sy - 20, 150 * f); gr.addColorStop(0, 'rgba(255,170,70,0.5)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
      o.fillStyle = gr; o.beginPath(); o.ellipse(sx, sy - 20, 150 * f, 90 * f, 0, 0, 7); o.fill();
    }
    o.restore();
  }

  get atmo() { return ATMOS[this.g.missionId] || ATMOS.default; }
  // wolkenschaduwen die langzaam over het land drijven (overdag)
  drawClouds(o) {
    const g = this.g, A = this.atmo; if (!A.clouds || g.darkness > 0.3 || this.lowFx) return;
    const sx0 = 6800, sy0 = 3500, t = g.time;
    for (let i = 0; i < 16; i++) {
      const wx = ((i * 1733 + t * 16) % sx0 + sx0) % sx0 - 3400, wy = ((i * 911 + t * 6) % sy0 + sy0) % sy0 - 200;
      const sx = wx - this.cam.x, sy = wy - this.cam.y + VIEW_TOP;
      if (sx < -420 || sx > this.vw + 420 || sy < VIEW_TOP - 260 || sy > VIEW_TOP + this.vh + 260) continue;
      const rx = 240 + (i % 3) * 70; o.drawImage(this.blob('cloud', 'rgba(10,20,40,0.16)'), sx - rx, sy - rx * 0.5, rx * 2, rx);
    }
  }
  // kleur, mist, as en vogels: de sfeer van de missie, over de wereld maar onder de knoppen
  drawAtmo(o, dt) {
    const g = this.g, A = this.atmo, t = g.time;
    if (A.mist > 0 && !this.lowFx) {
      for (let i = 0; i < 4; i++) {
        const x = ((i * 397 + t * (8 + i * 2)) % (SW + 700)) - 350, y = VIEW_TOP + 80 + ((i * 197) % (VIEW_H - 120)) + Math.sin(t * 0.2 + i) * 20, rx = 300 + (i % 2) * 90;
        o.drawImage(this.blob('mist' + A.mist, `rgba(225,230,240,${0.16 * A.mist})`), x - rx, y - rx * 0.32, rx * 2, rx * 0.64);
      }
    }
    if (A.embers > 0) {
      o.save(); o.globalCompositeOperation = 'lighter';
      const n = Math.round(26 * A.embers);
      for (let i = 0; i < n; i++) {
        const k = ((t * 0.07 + i * 0.137) % 1), x = ((i * 211.7 + Math.sin(t * 0.6 + i) * 30) % SW + SW) % SW, y = VIEW_BOTTOM - k * (VIEW_H + 40);
        o.fillStyle = `rgba(255,${140 + (i % 4) * 25},60,${0.65 * Math.sin(k * Math.PI)})`; o.fillRect(x, y, 2, 2);
      }
      o.restore();
    }
    // vogels die af en toe overvliegen
    if (g.darkness < 0.3 && !this.lowFx) {
      if (!this.birds || t > this.birds.end) { const dir = Math.random() < 0.5 ? 1 : -1; this.birds = { t0: t + 18 + Math.random() * 25, dir, y: VIEW_TOP + 60 + Math.random() * (VIEW_H * 0.5), n: 4 + Math.floor(Math.random() * 4) }; this.birds.end = this.birds.t0 + 14; }
      const B = this.birds;
      if (t > B.t0) {
        const k = (t - B.t0) / 14, bx = B.dir > 0 ? -60 + k * (SW + 120) : SW + 60 - k * (SW + 120), by = B.y - k * 40;
        o.strokeStyle = 'rgba(30,30,36,0.75)'; o.lineWidth = 1.4;
        for (let i = 0; i < B.n; i++) {
          const ox = -B.dir * (Math.floor((i + 1) / 2) * 16), oy = (i % 2 ? -1 : 1) * Math.floor((i + 1) / 2) * 7, fl = Math.sin(t * 9 + i * 1.3) * 3;
          const x = bx + ox, y = by + oy;
          o.beginPath(); o.moveTo(x - 5, y - fl); o.quadraticCurveTo(x - 2, y - 2, x, y); o.quadraticCurveTo(x + 2, y - 2, x + 5, y - fl); o.stroke();
        }
      }
    }
    // kleurtint en donkere randen: één vooraf getekende laag per missie
    const key = this.g.missionId || 'default';
    if (!this.grade || this.gradeKey !== key) {
      this.gradeKey = key; this.grade = document.createElement('canvas'); this.grade.width = SW; this.grade.height = VIEW_H;
      const v = this.grade.getContext('2d');
      if (A.tint) { const [r, gg, b, a] = A.tint; v.fillStyle = `rgba(${r},${gg},${b},${a * 0.7})`; v.fillRect(0, 0, SW, VIEW_H); }
      if (A.vignette > 0) { const gr = v.createRadialGradient(SW / 2, VIEW_H / 2, VIEW_H * 0.35, SW / 2, VIEW_H / 2, SW * 0.62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(8,4,0,${A.vignette})`); v.fillStyle = gr; v.fillRect(0, 0, SW, VIEW_H); }
    }
    o.drawImage(this.grade, 0, VIEW_TOP);
  }
  // een zachte vlek (voor wolken en mist), één keer getekend en daarna geschaald
  blob(key, color) {
    this.blobs = this.blobs || new Map(); let c = this.blobs.get(key);
    if (!c) { c = document.createElement('canvas'); c.width = 128; c.height = 128; const v = c.getContext('2d'), gr = v.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, color); gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); v.fillStyle = gr; v.fillRect(0, 0, 128, 128); this.blobs.set(key, c); }
    return c;
  }

  centerOn(tx, ty) { const [X, Y] = iso(tx, ty); this.cam.x = X - this.vw / 2; this.cam.y = Y - this.vh / 2; this.clamp(); }
  scroll(dx, dy) { this.cam.x += dx / this.zoom; this.cam.y += dy / this.zoom; this.clamp(); }
  clamp() {
    const vw = this.vw, vh = this.vh, cx = this.cam.x + vw / 2, cy = this.cam.y + vh / 2;
    const b = this.g.bounds, left = iso(b.x0, b.y1 + 1)[0], right = iso(b.x1 + 1, b.y0)[0], top = iso(b.x0, b.y0)[1], bottom = iso(b.x1 + 1, b.y1 + 1)[1];
    const mx = (right - left) * 0.04;
    const ncx = Math.max(left + mx, Math.min(right - mx, cx));
    const ncy = Math.max(top + vh * 0.25, Math.min(bottom - vh * 0.25, cy));
    this.cam.x = Math.round((ncx - vw / 2) * 4) / 4; this.cam.y = Math.round((ncy - vh / 2) * 4) / 4;
  }

  // ---------- grond ----------
  chunkKeysInView(margin = 0) {
    const out = [];
    const ci0 = Math.floor((this.cam.x + ORIGIN_X - margin) / CHUNK_W), ci1 = Math.floor((this.cam.x + this.vw + ORIGIN_X + margin) / CHUNK_W);
    const cj0 = Math.floor((this.cam.y - margin) / CHUNK_H), cj1 = Math.floor((this.cam.y + this.vh + margin) / CHUNK_H);
    for (let j = Math.max(0, cj0); j <= Math.min(Math.ceil(MAPN * TH * 2 / CHUNK_H), cj1); j++)
      for (let i = Math.max(0, ci0); i <= Math.min(Math.ceil(ORIGIN_X * 2 / CHUNK_W), ci1); i++) out.push([i, j]);
    return out;
  }
  job(i, j) {
    const k = i + ',' + j;
    if (this.chunks.has(k)) return null;
    if (!this.jobs.has(k)) this.jobs.set(k, chunkJob(this.g.map, i, j));
    return this.jobs.get(k);
  }
  work(budget) {
    const t0 = performance.now();
    const keys = [...this.chunkKeysInView(0), ...this.chunkKeysInView(700)];
    for (const [i, j] of keys) {
      const left = budget - (performance.now() - t0);
      if (left <= 0) return;
      const jb = this.job(i, j);
      if (jb && jb.step(left)) { this.chunks.set(i + ',' + j, jb.canvas); this.jobs.delete(i + ',' + j); }
    }
  }
  warmup() { for (const [i, j] of this.chunkKeysInView(0)) { const jb = this.job(i, j); if (jb) { jb.step(1e9); this.chunks.set(i + ',' + j, jb.canvas); this.jobs.delete(i + ',' + j); } } }

  // ---------- fog ----------
  updateFog() {
    const g = this.g, c = this.fog.getContext('2d'), img = c.createImageData(MAPN, MAPN), D = img.data;
    for (let i = 0; i < MAPN * MAPN; i++) D[i * 4 + 3] = !g.explored[i] ? 255 : !g.visible[i] ? 120 : 0;
    c.putImageData(img, 0, 0);
  }

  tileBounds() {
    const corners = [[0, VIEW_TOP], [SW, VIEW_TOP], [0, VIEW_BOTTOM], [SW, VIEW_BOTTOM]].map(([x, y]) => this.toTile(x, y));
    const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
    return [Math.max(0, Math.floor(Math.min(...xs)) - 3), Math.max(0, Math.floor(Math.min(...ys)) - 3), Math.min(MAPN - 1, Math.ceil(Math.max(...xs)) + 3), Math.min(MAPN - 1, Math.ceil(Math.max(...ys)) + 3)];
  }

  // ---------- tekenen ----------
  draw(o, ui, dt) {
    const g = this.g, map = g.map, fog = !ui || !ui.noFog;
    if (g.mapDirty) { g.mapDirty = false; resetGround(); this.chunks.clear(); this.jobs.clear(); this.warmup(); }
    this.work(dt > 0.03 ? 4 : 7);
    // vangnet voor trage computers: loopt het spel een paar seconden achter, dan gaan mist, wolken en vogels uit
    if (dt > 0) { this.fps = (this.fps || 0.016) * 0.97 + dt * 0.03; if (this.fps > 0.026) this.slowT = (this.slowT || 0) + dt; else this.slowT = Math.max(0, (this.slowT || 0) - dt); if (this.slowT > 3 && !this.lowFx) this.lowFx = true; }
    if (g.camGoal) {
      const [X, Y] = iso(g.camGoal.tx, g.camGoal.ty), k = Math.min(1, dt * 1.2);
      this.cam.x += (X - this.vw / 2 - this.cam.x) * k; this.cam.y += (Y - this.vh / 2 - this.cam.y) * k; this.clamp();
    }
    this.fogT -= dt; if (this.fogT <= 0) { this.fogT = 0.2; this.updateFog(); }
    o.save();
    o.beginPath(); o.rect(0, VIEW_TOP, SW, VIEW_H); o.clip();
    o.fillStyle = '#0c0a08'; o.fillRect(0, VIEW_TOP, SW, VIEW_H);
    // schermschudden: elke klap telt mee naar hoe dichtbij hij bij het beeld is
    if (g.quakes.length) {
      const [cx, cy] = this.toTile(SW / 2, (VIEW_TOP + VIEW_BOTTOM) / 2), reach = 14 / this.zoom + 6;
      for (const q of g.quakes) { const d = Math.hypot(q.x / TILE - cx, q.y / TILE - cy), k = Math.max(0, 1 - d / reach); this.shakeA = Math.min(IMPACT.max, Math.max(this.shakeA || 0, q.amt * k)); }
      g.quakes.length = 0;
    }
    if (this.shakeA > 0.3) { this.shakeA *= Math.exp(-dt * 7); } else this.shakeA = 0;
    o.save();
    if (this.shakeA) { const t = g.time * 60; o.translate(Math.sin(t * 1.7) * this.shakeA, Math.cos(t * 2.3) * this.shakeA * 0.7); }
    if (this.zoom !== 1) { o.translate(0, VIEW_TOP); o.scale(this.zoom, this.zoom); o.translate(0, -VIEW_TOP); }
    for (const [i, j] of this.chunkKeysInView(0)) {
      const c = this.chunks.get(i + ',' + j);
      if (c) o.drawImage(c, i * CHUNK_W - ORIGIN_X - this.cam.x, j * CHUNK_H - this.cam.y + VIEW_TOP);
    }
    const [x0, y0, x1, y1] = this.tileBounds();
    const visT = (x, y) => !fog || g.explored[idx(x, y)];

    // water: golfjes die meedeinen met de stroming, en glinsteringen
    const tq = Math.floor(g.time * 1.5), wt = g.time;
    o.lineWidth = 1.2; o.lineCap = 'round';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (map.terrain[idx(x, y)] !== T.WATER || !visT(x, y)) continue;
      const hh = h2(x * 13, y * 7);
      if (hh > 0.45) {
        const ph = wt * 0.9 + hh * 6.283, k = (Math.sin(ph) + 1) / 2;
        const [sx, sy] = this.toScreen(x + 0.2 + 0.5 * ((wt * 0.12 + hh) % 1), y + 0.5);
        o.strokeStyle = `rgba(220,240,255,${0.12 + 0.22 * k})`;
        o.beginPath(); o.moveTo(sx - 7, sy); o.quadraticCurveTo(sx - 3, sy - 2.5 * k - 1, sx, sy); o.quadraticCurveTo(sx + 3, sy + 2.5 * k + 1, sx + 7, sy); o.stroke();
      }
      if (h2(x * 31 + y, tq) > 0.93) { const [sx, sy] = this.toScreen(x + h2(x, tq), y + h2(y, tq)); o.fillStyle = 'rgba(255,255,255,0.75)'; o.beginPath(); o.ellipse(sx, sy, 5, 1.3, 0, 0, 7); o.fill(); }
    }
    // decals
    for (const d of g.decals) {
      if (d.kind === 'collapse') continue;
      if (d.kind === 'rubble') { if (g.time < d.t) continue; const r = RUBBLE[d.size], [sx, sy] = this.toScreen(d.x / TILE, d.y / TILE); o.drawImage(r.img, sx - r.ax, sy - r.ay); }
      else {
        const [sx, sy] = this.toScreen(d.x / TILE, d.y / TILE), age = g.time - d.t, art = d.sprite && UNITS_ART[d.sprite];
        if (art && age < 0.55 && age >= 0) {
          // omvallen: kantelen rond de voeten en wegzakken
          const k = Math.min(1, age / 0.45), ease = k * k, img = art[d.dir === 'left' ? 'left' : 'right'][0], sc = d.sc || 1, dir = d.dir === 'left' ? 1 : -1;
          o.save(); o.translate(sx, sy); o.rotate(dir * ease * 1.45); o.globalAlpha = 1 - Math.max(0, (age - 0.4) / 0.15) * 0.6;
          o.drawImage(img, -art.ax * sc, -art.ay * sc + ease * 4, img.width * sc, img.height * sc); o.restore(); o.globalAlpha = 1;
        } else { o.globalAlpha = Math.max(0, Math.min(1, art ? (age - 0.4) / 0.2 : 1)) * Math.max(0, 1 - age / 40); o.drawImage(CORPSE, sx - 22, sy - 12); o.globalAlpha = 1; }
      }
    }
    // stronken
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (map.stump[idx(x, y)] && visT(x, y)) { const [sx, sy] = this.toScreen(x + 0.5, y + 0.5); o.drawImage(STUMP, sx - 15, sy - 12); }

    // selectie op de grond
    for (const e of g.selection) {
      if (e.isUnit) {
        if (e.hidden) continue;
        const [sx, sy] = this.toScreen(e.x / TILE, e.y / TILE), big = e.stats.speed > 3 || e.stats.hero || e.stats.big;
        o.strokeStyle = e.team === 'human' ? 'rgba(255,255,255,0.95)' : 'rgba(255,90,70,0.95)'; o.lineWidth = 1.6;
        o.beginPath(); o.ellipse(sx, sy, big ? 18 : 13, big ? 8 : 6, 0, 0, 7); o.stroke();
      } else {
        const pts = [[e.tx, e.ty], [e.tx + e.size, e.ty], [e.tx + e.size, e.ty + e.size], [e.tx, e.ty + e.size]].map(([a, b]) => this.toScreen(a, b));
        poly(o, pts, null, e.team === 'human' ? 'rgba(255,255,255,0.9)' : e.team === 'orc' ? 'rgba(255,90,70,0.9)' : 'rgba(240,220,90,0.9)', 2);
      }
    }

    // objecten, op diepte gesorteerd
    const items = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = idx(x, y);
      if (!visT(x, y)) continue;
      if (map.wood[i] > 0) items.push({ d: x + y + 1, k: 0, x, y });
      else if (map.terrain[i] === T.WALL) items.push({ d: x + y + 1, k: this.towerSet.has(i) ? 2 : 1, x, y });
    }
    for (const b of g.buildings) {
      if (!b.alive || (fog && !g.isVisible(b))) continue;
      if (b.tx > x1 + 4 || b.ty > y1 + 4 || b.tx + b.size < x0 || b.ty + b.size < y0) continue;
      items.push({ d: b.tx + b.ty + 2 * b.size - 1, b });
    }
    for (const w of g.decals) if (w.kind === 'collapse' && BUILD[w.b] && (!fog || g.isVisible(w))) items.push({ d: w.tx + w.ty + 2 * w.size - 1, w });
    for (const u of g.units) {
      if (!u.alive || u.hidden || (fog && !g.isVisible(u))) continue;
      const tx = u.x / TILE, ty = u.y / TILE;
      if (tx < x0 - 1 || ty < y0 - 1 || tx > x1 + 1 || ty > y1 + 1) continue;
      items.push({ d: tx + ty + 0.05, u });
    }
    items.sort((a, b) => a.d - b.d);
    { const m = o.getTransform(); this.k0a = m.a; this.k0e = m.e; this.k0f = m.f; }
    for (const it of items) {
      if (it.u) this.drawUnit(o, it.u);
      else if (it.b) this.drawBuilding(o, it.b);
      else if (it.w) this.drawCollapse(o, it.w);
      else if (it.k === 0) {
        // bomen wuiven zachtjes in de wind, elk in een eigen ritme
        const tr = TREES[(it.x * 7 + it.y * 3) % TREES.length], [sx, sy] = this.toScreen(it.x + 0.5, it.y + 0.5);
        const sw = Math.sin(g.time * 1.3 + it.x * 0.7 + it.y * 0.45) * 0.035 + Math.sin(g.time * 3.1 + it.x) * 0.008;
        o.setTransform(this.k0a, 0, -sw * this.k0a, this.k0a, sx * this.k0a + this.k0e, sy * this.k0a + this.k0f); o.drawImage(tr.img, -tr.ax, -tr.ay); o.setTransform(this.k0a, 0, 0, this.k0a, this.k0e, this.k0f);
      }
      else if (it.k === 1) { const [sx, sy] = this.toScreen(it.x, it.y); o.drawImage(WALL_BLOCK.img, sx - WALL_BLOCK.ax, sy - WALL_BLOCK.ay); }
      else { const tw = WALL_TOWER.orc, [sx, sy] = this.toScreen(it.x + 0.5, it.y + 0.5); o.drawImage(tw.img, sx - tw.ax, sy - tw.ay); }
    }
    // eigen troepen achter een gebouw, boom of muur: als doorschijnend silhouet zichtbaar, zodat je ze kunt vinden en aanklikken
    for (const it of items) if (it.u && it.u.team === 'human' && this.occluded(it.u)) this.drawXray(o, it.u, g.selection.includes(it.u));

    this.drawClouds(o);
    // kruitvaten met brandend lontje
    for (const bm of g.bombs) {
      const [sx, sy] = this.toScreen(bm.x / TILE, bm.y / TILE);
      o.fillStyle = '#6a4424'; o.beginPath(); o.ellipse(sx, sy - 6, 7, 9, 0, 0, 7); o.fill();
      o.strokeStyle = '#3a2414'; o.lineWidth = 1.5; for (const dy of [-11, -2]) { o.beginPath(); o.ellipse(sx, sy + dy, 6.5, 2, 0, 0, 7); o.stroke(); }
      const left = bm.at - g.time;
      o.fillStyle = left < 1.5 && Math.floor(g.time * 8) % 2 ? '#ff3020' : '#ffe080'; o.beginPath(); o.arc(sx + 2, sy - 18, 2.5 + Math.random() * 1.5, 0, 7); o.fill();
    }
    // projectielen (met boogbaan)
    for (const p of g.projectiles) {
      const ox = p.ox ?? p.x, oy = p.oy ?? p.y;
      const tot = Math.hypot(p.tx - ox, p.ty - oy) || 1, rem = Math.hypot(p.tx - p.x, p.ty - p.y);
      const prog = Math.max(0, Math.min(1, 1 - rem / tot)), z = Math.sin(Math.PI * prog) * Math.min(60, tot * 0.35) + 18;
      const [sx, sy] = this.toScreen(p.x / TILE, p.y / TILE), [tx2, ty2] = this.toScreen(p.tx / TILE, p.ty / TILE);
      const ang = Math.atan2(ty2 - sy - (prog < 0.5 ? -20 : 20), tx2 - sx);
      if (p.type === 'bolt') {
        const [ax, ay] = this.toScreen(p.ox / TILE, p.oy / TILE);
        o.save(); o.globalCompositeOperation = 'lighter'; o.strokeStyle = 'rgba(140,240,255,0.95)'; o.lineWidth = 2.2; o.beginPath(); o.moveTo(ax, ay - 30);
        for (let i = 1; i <= 6; i++) { const t = i / 6; o.lineTo(ax + (sx - ax) * t + (i < 6 ? (Math.random() - 0.5) * 14 : 0), ay - 30 + (sy - 18 - ay + 30) * t + (i < 6 ? (Math.random() - 0.5) * 14 : 0)); }
        o.stroke(); o.restore();
      }
      else if (p.type === 'holy') {
        const yy = sy - z * 0.5; o.save(); o.globalCompositeOperation = 'lighter';
        const gr = o.createRadialGradient(sx, yy, 0, sx, yy, 9); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.4, 'rgba(255,220,120,0.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        o.fillStyle = gr; o.beginPath(); o.arc(sx, yy, 9, 0, 7); o.fill(); o.restore();
      }
      else if (p.type === 'boulder') {
        const zz = Math.sin(Math.PI * prog) * Math.min(110, tot * 0.6) + 18;
        o.fillStyle = 'rgba(0,0,0,0.25)'; o.beginPath(); o.ellipse(sx, sy, 6, 3, 0, 0, 7); o.fill();
        const gr = o.createRadialGradient(sx - 2, sy - zz - 2, 1, sx, sy - zz, 7); gr.addColorStop(0, '#d8d0c0'); gr.addColorStop(1, '#5a5248');
        o.fillStyle = gr; o.beginPath(); o.arc(sx, sy - zz, 6, 0, 7); o.fill();
      }
      else if (p.type === 'arrow') { o.strokeStyle = '#e8dcc0'; o.lineWidth = 1.6; o.beginPath(); o.moveTo(sx, sy - z); o.lineTo(sx - Math.cos(ang) * 12, sy - z - Math.sin(ang) * 12); o.stroke(); }
      else if (p.type === 'knife') { o.save(); o.translate(sx, sy - z * 0.6); o.rotate(p.spin * 1.5); o.fillStyle = '#e8ecf4'; o.beginPath(); o.moveTo(-6, 0); o.lineTo(4, -2); o.lineTo(7, 0); o.lineTo(4, 2); o.closePath(); o.fill(); o.fillStyle = '#3a2a1a'; o.fillRect(-8, -1.5, 4, 3); o.restore(); }
      else if (p.type === 'magic' || p.type === 'fireball') {
        const big = p.type === 'fireball', yy = sy - (big ? z * 1.2 : z * 0.5);
        o.save(); o.globalCompositeOperation = 'lighter';
        const r = big ? 16 : 9, gr = o.createRadialGradient(sx, yy, 0, sx, yy, r);
        gr.addColorStop(0, big ? 'rgba(255,250,200,1)' : 'rgba(240,220,255,1)');
        gr.addColorStop(0.35, big ? 'rgba(255,160,40,0.9)' : 'rgba(170,110,255,0.85)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        o.fillStyle = gr; o.beginPath(); o.arc(sx, yy, r, 0, 7); o.fill();
        if (!big) { o.fillStyle = 'rgba(200,170,255,0.5)'; for (let i = 0; i < 3; i++) { const a = p.spin + i * 2.1; o.fillRect(sx + Math.cos(a) * 7, yy + Math.sin(a) * 7, 2, 2); } }
        o.restore();
      }
      else { o.save(); o.translate(sx, sy - z); o.rotate(p.spin); o.strokeStyle = '#7a5a34'; o.lineWidth = 2; o.beginPath(); o.moveTo(-7, 0); o.lineTo(7, 0); o.stroke(); o.fillStyle = '#d0d0d8'; o.fillRect(5, -3, 4, 6); o.restore(); }
    }
    // deeltjes (x/y van het spel = grondpositie bij ontstaan, verschuiving = hoogte)
    for (const p of g.particles) {
      if (p.gx === undefined) { p.gx = p.x; p.gy = p.y; }
      const [sx, sy] = this.toScreen(p.gx / TILE, p.gy / TILE);
      const x = sx + (p.x - p.gx) * 1.6, y = sy - 14 - (p.gy - p.y) * 1.6;
      if (p.kind === 'blood') { o.fillStyle = '#b01818'; o.fillRect(x, y, 2, 2); }
      else if (p.kind === 'chip') { o.fillStyle = '#b08050'; o.fillRect(x, y, 2, 2); }
      else if (p.kind === 'spark') { o.globalCompositeOperation = 'lighter'; o.strokeStyle = p.life > 0.12 ? '#fff4b0' : '#ffa030'; o.lineWidth = 1.5; o.beginPath(); o.moveTo(x, y); o.lineTo(x - (p.vx || 0) * 0.03, y + (p.vy || 0) * 0.03); o.stroke(); o.globalCompositeOperation = 'source-over'; }
      else if (p.kind === 'dust') { const k = 1 - p.life / (p.max || 1), r = 3 + k * 9; o.fillStyle = `rgba(170,150,115,${Math.max(0, 0.38 * (1 - k))})`; o.beginPath(); o.ellipse(x, y + 12, r, r * 0.6, 0, 0, 7); o.fill(); }
      else if (p.kind === 'smoke') { const r = Math.max(2, 5 + (1.6 - p.life) * 8); o.fillStyle = `rgba(110,110,110,${Math.min(0.5, p.life * 0.4)})`; o.beginPath(); o.arc(x, y - 30, r, 0, 7); o.fill(); }
      else if (p.kind === 'flame') { o.globalCompositeOperation = 'lighter'; o.fillStyle = p.life > 0.5 ? 'rgba(255,230,140,0.9)' : p.life > 0.25 ? 'rgba(255,140,40,0.8)' : 'rgba(200,50,20,0.5)'; o.beginPath(); o.arc(x, y + 6, 3 + p.life * 6, 0, 7); o.fill(); o.globalCompositeOperation = 'source-over'; }
      else if (p.kind === 'heart') { o.fillStyle = `rgba(255,140,190,${Math.min(1, p.life)})`; o.beginPath(); o.arc(x - 2, y, 2.6, 0, 7); o.arc(x + 2, y, 2.6, 0, 7); o.moveTo(x - 4.6, y + 0.6); o.lineTo(x, y + 5); o.lineTo(x + 4.6, y + 0.6); o.fill(); }
      else if (p.kind === 'ring') { const k = 1 - p.life / p.max, r = 6 + k * p.r * 1.6; o.globalAlpha = Math.max(0, 1 - k); o.strokeStyle = p.color; o.lineWidth = 3 * (1 - k) + 1; o.beginPath(); o.ellipse(sx, sy, r, r / 2, 0, 0, 7); o.stroke(); o.globalAlpha = 1; }
      else if (p.kind === 'fire') { o.globalCompositeOperation = 'lighter'; o.fillStyle = p.life > 0.8 ? 'rgba(255,230,120,0.9)' : p.life > 0.4 ? 'rgba(255,140,40,0.8)' : 'rgba(200,50,20,0.6)'; o.beginPath(); o.arc(x, y - 30, 4, 0, 7); o.fill(); o.globalCompositeOperation = 'source-over'; }
    }
    // klikmarkeringen
    for (const m of this.markers) {
      const k = Math.max(0, 1 - (g.time - m.t) / 0.5), [sx, sy] = this.toScreen(m.tx, m.ty);
      o.strokeStyle = m.color; o.lineWidth = 2; o.globalAlpha = k; o.beginPath(); o.ellipse(sx, sy, 6 + (1 - k) * 14, 3 + (1 - k) * 7, 0, 0, 7); o.stroke(); o.globalAlpha = 1;
    }
    this.markers = this.markers.filter(m => g.time - m.t < 0.5);

    // fog of war (zachte randen door de ruit-transformatie)
    if (fog) {
      const [ox, oy] = this.toScreen(0, 0);
      o.save(); o.transform(TW, TH, -TW, TH, ox, oy); o.imageSmoothingEnabled = true; o.drawImage(this.fog, 0, 0); o.restore();
    }

    // nacht: donker over alles, met licht rond je eigen troepen en de vuurkorven van de orks
    if (g.darkness > 0.01) this.drawNight(o);

    // levensbalken van de selectie
    for (const e of g.selection) {
      if (!e.alive || (e.isUnit && e.hidden) || e.kind === 'goldmine') continue;
      let sx, sy, w;
      if (e.isUnit) { [sx, sy] = this.toScreen(e.x / TILE, e.y / TILE); sy -= (e.stats.speed > 3 || ['hero', 'koen', 'camel'].includes(e.kind) ? 54 : 44) * (e.stats.scale || 1); w = 30; }
      else { [sx, sy] = this.toScreen(e.tx + e.size / 2, e.ty + e.size / 2); sy -= 60 + e.size * 18; w = 60; }
      this.hpBar(o, sx, sy, w, e.hp / e.maxHp, e.team);
    }
    // schadegetallen
    o.textAlign = 'center'; o.font = 'bold 17px Georgia, serif';
    for (const f of g.floaters) {
      if (fog && !g.visible[idx(Math.floor(f.x / TILE), Math.floor(f.y / TILE))]) continue;
      const [sx, sy] = this.toScreen(f.x / TILE, (f.y + 10) / TILE), lift = (0.9 - f.life) * 40;
      if (f.big) o.font = 'bold 26px Georgia, serif';
      o.lineWidth = 3; o.strokeStyle = '#000'; o.strokeText(f.text, sx, sy - 40 - lift); o.fillStyle = f.color; o.fillText(f.text, sx, sy - 40 - lift);
      if (f.big) o.font = 'bold 17px Georgia, serif';
    }

    if (ui && ui.placing) this.drawGhost(o, ui);
    o.restore();
    // vanaf hier weer in echte schermcoördinaten
    this.drawAtmo(o, dt);
    if (ui && ui.drag && ui.dragging) {
      const x = Math.min(ui.drag.x, ui.mouse.x), y = Math.min(ui.drag.y, ui.mouse.y), w = Math.abs(ui.mouse.x - ui.drag.x), h = Math.abs(ui.mouse.y - ui.drag.y);
      o.fillStyle = 'rgba(255,255,255,0.06)'; o.fillRect(x, y, w, h);
      o.strokeStyle = 'rgba(255,255,255,0.9)'; o.lineWidth = 1.5; o.strokeRect(x + 0.5, y + 0.5, w, h);
    }
    o.restore();
  }

  hpBar(o, x, y, w, f, team) {
    o.fillStyle = 'rgba(0,0,0,0.7)'; o.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
    o.fillStyle = team === 'orc' ? '#e04030' : f > 0.5 ? '#40c030' : f > 0.25 ? '#e0c020' : '#e03020';
    o.fillRect(x - w / 2, y, Math.max(1, w * Math.max(0, f)), 4);
  }

  // instortend gebouw: zakt schuddend weg in de grond en wordt donkerder, in een stofwolk
  drawCollapse(o, w) {
    const art = BUILD[w.b], age = this.g.time - w.t, k = Math.max(0, Math.min(1, age / IMPACT.collapseTime));
    if (k >= 1) return;
    const [sx, sy] = this.toScreen(w.tx, w.ty), img = art.img, h = img.height;
    const ease = k < 0.15 ? 0 : Math.pow((k - 0.15) / 0.85, 1.6), vis = Math.max(1, Math.round(h * (1 - ease * 0.92)));
    const jit = (1 - k) * 2.5, x = Math.round(sx - art.ax + Math.sin(age * 60) * jit), y = Math.round(sy - art.ay + (h - vis));
    o.save(); o.globalAlpha = 1 - Math.max(0, (k - 0.75) / 0.25);
    o.translate(x + img.width / 2, y + vis); o.rotate(Math.sin(w.tx * 3.1 + w.ty) * 0.06 * ease); o.translate(-img.width / 2, -vis);
    o.drawImage(img, 0, 0, img.width, vis, 0, 0, img.width, vis);
    o.globalAlpha *= 0.25 + ease * 0.5; o.drawImage(this.silhouette(img, '#1c1008'), 0, 0, img.width, vis, 0, 0, img.width, vis);
    o.restore();
    // stof kruipt langs de voet omhoog
    if (this.g.state === 'play' && Math.random() < 0.6) this.g.particles.push({ kind: 'dust', x: w.x + (Math.random() - 0.5) * w.size * 14, y: w.y + w.size * 4 + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 20, vy: -6 - Math.random() * 6, life: 0.8 + Math.random() * 0.4, max: 1.2 });
  }

  drawBuilding(o, b) {
    const art = BUILD[b.kind], [sx, sy] = this.toScreen(b.tx, b.ty);
    const x = Math.round(sx - art.ax), y = Math.round(sy - art.ay);
    if (b.built) {
      o.drawImage(art.img, x, y);
      // zwaar beschadigd: zwartgeblakerd
      const r = b.hp / b.maxHp;
      if (r < 0.5 && b.team !== 'neutral') { o.globalAlpha = Math.min(0.55, (0.5 - r) * 1.3); o.drawImage(this.silhouette(art.img, '#1c1008'), x, y); o.globalAlpha = 1; }
      if (b.flash > 0) { o.globalCompositeOperation = 'lighter'; o.globalAlpha = 0.25; o.drawImage(art.img, x, y); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; }
      return;
    }
    const pts = [[b.tx, b.ty], [b.tx + b.size, b.ty], [b.tx + b.size, b.ty + b.size], [b.tx, b.ty + b.size]].map(([a, c]) => this.toScreen(a, c));
    poly(o, pts, '#7a5a34', '#3a2414', 2);
    if (b.progress > 0.2) {
      const h = art.img.height, vis = Math.round(h * Math.min(1, (b.progress - 0.2) / 0.8));
      o.drawImage(art.img, 0, h - vis, art.img.width, vis, x, y + h - vis, art.img.width, vis);
    }
    o.strokeStyle = '#8a6038'; o.lineWidth = 2;
    const hgt = 30 + b.size * 12;
    for (const p of pts) { o.beginPath(); o.moveTo(p[0], p[1]); o.lineTo(p[0], p[1] - hgt); o.stroke(); }
    for (let k = 1; k <= 3; k++) { o.beginPath(); o.moveTo(pts[3][0], pts[3][1] - hgt * k / 3); o.lineTo(pts[2][0], pts[2][1] - hgt * k / 3); o.lineTo(pts[1][0], pts[1][1] - hgt * k / 3); o.stroke(); }
  }

  drawUnit(o, u) {
    const art = UNITS_ART[u.sprite] || UNITS_ART[u.stats.sprite], g = this.g;
    const moving = u.path && u.path.length;
    let f = 0;
    if (u.atkAnim > 0) f = 3;
    else if (u.chopping) f = Math.floor(g.time * 4) % 2 ? 3 : 0;
    else if (moving) f = 1 + (Math.floor(u.walk * 6) % 2);
    // loopt hij van je af (omhoog op het scherm)? Dan van achteren laten zien, als die tekening er is
    const back = this.facingBack(u, moving) && f !== 3 && art.makeBack;
    if (back && !art.backRight) art.makeBack();
    const img = back ? (u.dir === 'left' ? art.backLeft : art.backRight)[f] : art[u.dir][f];
    let [sx, sy] = this.toScreen(u.x / TILE, u.y / TILE);
    const sc = u.stats.scale || 1;
    // uitval bij een aanval: even naar het doel toe
    const tg = u.order && u.order.target;
    if (u.atkAnim > 0 && tg && tg.alive !== false && !u.stats.ranged && tg.x !== undefined) {
      const [tx2, ty2] = this.toScreen(tg.x / TILE, tg.y / TILE), d = Math.hypot(tx2 - sx, ty2 - sy) || 1, k = Math.sin(Math.min(1, u.atkAnim / 0.3) * Math.PI) * 3.5;
      sx += (tx2 - sx) / d * k; sy += (ty2 - sy) / d * k;
    }
    // meeveren tijdens het lopen, ademen in rust
    let sy2 = sy, hk = 1;
    if (moving && u.stats.speed > 0) sy2 -= Math.abs(Math.sin(u.walk * 9)) * 1.6;
    else if (u.stats.speed > 0 && !u.stats.passive) hk = 1 + Math.sin(g.time * 2.2 + u.id * 1.7) * 0.018;
    const bf = u.buffed;
    if (bf) {
      o.save(); o.globalCompositeOperation = 'lighter'; o.globalAlpha = 0.45 + 0.2 * Math.sin(this.g.time * 8);
      const gr = o.createRadialGradient(sx, sy, 0, sx, sy, 22); gr.addColorStop(0, bf.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      o.fillStyle = gr; o.beginPath(); o.ellipse(sx, sy, 22, 11, 0, 0, 7); o.fill(); o.restore();
    }
    if (u.stats.hero && u.team === 'human') { o.strokeStyle = 'rgba(255,215,90,0.55)'; o.lineWidth = 1.2; o.beginPath(); o.ellipse(sx, sy, 15, 7, 0, 0, 7); o.stroke(); }
    if (u.sneak) o.globalAlpha = u.team === 'human' ? 0.6 : 0.3;
    const dx = Math.round(sx - art.ax * sc), dw = img.width * sc, dh = img.height * sc * hk, dy = Math.round(sy2 - art.ay * sc * hk);
    o.drawImage(img, dx, dy, dw, dh);
    o.globalAlpha = 1;
    // even wit oplichten als hij geraakt wordt
    if (u.hurtT && g.time - u.hurtT < 0.12 && g.time >= u.hurtT) { o.globalAlpha = 0.55 * (1 - (g.time - u.hurtT) / 0.12); o.drawImage(this.silhouette(img, '#ffffff'), dx, dy, dw, dh); o.globalAlpha = 1; }
  }
  // kijkrichting met wat traagheid, zodat hij niet heen en weer flipt
  facingBack(u, moving) {
    let st = this.face.get(u); if (!st) { st = { x: u.x, y: u.y, back: false }; this.face.set(u, st); }
    const dx = u.x - st.x, dy = u.y - st.y; st.x = u.x; st.y = u.y;
    if (!moving) { st.back = false; return false; }
    if (Math.abs(dx) + Math.abs(dy) > 0.05) { const up = dx + dy, side = Math.abs(dx - dy); st.back = st.back ? up < 0.15 * side : up < -0.45 * side; }
    return st.back;
  }
  silhouette(img, color) {
    let m = this.silCache.get(img); if (!m) { m = new Map(); this.silCache.set(img, m); }
    let c = m.get(color);
    if (!c) { c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); m.set(color, c); }
    return c;
  }

  // staat er iets vóór deze unit? We kijken per pixel of een gebouw, boom of muur die later getekend wordt
  // over zijn voeten, lijf of hoofd heen valt. Twee van de drie bedekt = verstopt.
  occluded(u) {
    const g = this.g, map = g.map, tx = u.x / TILE, ty = u.y / TILE, fx = Math.floor(tx), fy = Math.floor(ty), d = tx + ty + 0.05;
    const [sx, sy] = this.toScreen(tx, ty), sc = u.stats.scale || 1;
    const pts = [[sx, sy - 3], [sx, sy - 14 * sc], [sx, sy - 26 * sc]], hit = [0, 0, 0];
    const test = (img, x, y) => { const m = this.mask(img); pts.forEach(([px, py], k) => { const ix = Math.round(px - x), iy = Math.round(py - y); if (ix >= 0 && iy >= 0 && ix < m.w && iy < m.h && m.a[iy * m.w + ix] > 120) hit[k] = 1; }); };
    for (let dy = 0; dy <= 3; dy++) for (let dx = 0; dx <= 3; dx++) {
      const x = fx + dx, y = fy + dy; if (x >= MAPN || y >= MAPN || x + y + 1 <= d) continue;
      const i = idx(x, y); if (!g.explored[i]) continue;
      if (map.wood[i] > 0) { const tr = TREES[(x * 7 + y * 3) % TREES.length], [qx, qy] = this.toScreen(x + 0.5, y + 0.5); test(tr.img, qx - tr.ax, qy - tr.ay); }
      else if (map.terrain[i] === T.WALL) { const [qx, qy] = this.toScreen(x, y); test(WALL_BLOCK.img, qx - WALL_BLOCK.ax, qy - WALL_BLOCK.ay); }
    }
    for (const b of g.buildings) {
      if (!b.alive || !b.built || b.tx + b.ty + 2 * b.size - 1 <= d || b.tx > fx + 6 || b.ty > fy + 6 || b.tx + b.size < fx - 1 || b.ty + b.size < fy - 1) continue;
      const art = BUILD[b.kind], [qx, qy] = this.toScreen(b.tx, b.ty); test(art.img, Math.round(qx - art.ax), Math.round(qy - art.ay));
    }
    return hit[0] + hit[1] + hit[2] >= 2;
  }
  // doorzichtigheid van een plaatje, eenmalig uitgelezen
  mask(img) {
    let m = this.maskCache.get(img);
    if (!m) {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
      m = { w: c.width, h: c.height, a }; this.maskCache.set(img, m);
    }
    return m;
  }
  drawXray(o, u, selected) {
    const art = UNITS_ART[u.sprite] || UNITS_ART[u.stats.sprite]; if (!art) return;
    const img = art[u.dir][0], [sx, sy] = this.toScreen(u.x / TILE, u.y / TILE), sc = u.stats.scale || 1;
    const sil = this.silhouette(img, '#d4eaff');
    o.globalAlpha = selected ? 0.85 : 0.65;
    o.drawImage(sil, Math.round(sx - art.ax * sc), Math.round(sy - art.ay * sc), img.width * sc, img.height * sc);
    o.globalAlpha = 1;
    if (selected) { o.strokeStyle = 'rgba(255,255,255,0.9)'; o.lineWidth = 1.4; o.beginPath(); o.ellipse(sx, sy, 13 * sc, 6 * sc, 0, 0, 7); o.stroke(); }
  }

  drawGhost(o, ui) {
    const s = BUILDINGS[ui.placing], [tx, ty] = this.toTile(ui.mouse.x, ui.mouse.y);
    const bx = Math.floor(tx - s.size / 2 + 0.5), by = Math.floor(ty - s.size / 2 + 0.5);
    ui.placeTile = [bx, by];
    const g = this.g;
    for (let j = 0; j < s.size; j++) for (let i = 0; i < s.size; i++) {
      const cx = Math.max(0, Math.min(MAPN - 1, bx + i)), cy = Math.max(0, Math.min(MAPN - 1, by + j));
      const ok = g.map.canBuild(bx + i, by + j, 1) && g.explored[idx(cx, cy)];
      poly(o, [[bx + i, by + j], [bx + i + 1, by + j], [bx + i + 1, by + j + 1], [bx + i, by + j + 1]].map(([a, b]) => this.toScreen(a, b)), ok ? 'rgba(60,255,60,0.35)' : 'rgba(255,50,50,0.4)');
    }
    const art = BUILD[ui.placing], [sx, sy] = this.toScreen(bx, by);
    o.globalAlpha = 0.6; o.drawImage(art.img, sx - art.ax, sy - art.ay); o.globalAlpha = 1;
  }

  // ---------- selectie-hulp voor de invoer ----------
  // welke unit zit onder de muis? Het klikvlak groeit mee met de grootte van de unit; mis je net, dan telt de dichtstbijzijnde binnen een kleine marge.
  unitAt(sx, sy, filter) {
    [sx, sy] = this.unzoom(sx, sy);
    let best = null, bd = 1e9, near = null, nd = 1e9;
    for (const u of this.g.units) {
      if (!u.alive || u.hidden || !filter(u)) continue;
      const [x, y] = this.toScreen(u.x / TILE, u.y / TILE), sc = u.stats.scale || 1, wide = u.stats.speed > 3 || u.stats.hero || u.stats.big ? 1.25 : 1;
      const cy = y - 18 * sc, dx = sx - x, dy = sy - cy;
      if (Math.abs(dx) < 15 * sc * wide && dy > -26 * sc && dy < 20) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = u; } }
      else { const d = dx * dx + dy * dy; if (d < nd) { nd = d; near = u; } }
    }
    if (best) return best;
    return nd < 26 * 26 ? near : null;
  }
  buildingAt(sx, sy, filter) {
    const [tx, ty] = this.toTile(sx, sy);
    const direct = this.g.buildingAt(Math.floor(tx), Math.floor(ty));
    if (direct && filter(direct)) return direct;
    [sx, sy] = this.unzoom(sx, sy);
    let best = null, bd = -1;
    for (const b of this.g.buildings) {
      if (!b.alive || !filter(b)) continue;
      const [, ny] = this.toScreen(b.tx, b.ty), [wx] = this.toScreen(b.tx, b.ty + b.size), [ex] = this.toScreen(b.tx + b.size, b.ty), [, syy] = this.toScreen(b.tx + b.size, b.ty + b.size);
      const top = ny - 30 - b.size * 20;
      if (sx >= wx && sx <= ex && sy >= top && sy <= syy) { const d = b.tx + b.ty; if (d > bd) { bd = d; best = b; } }
    }
    return best;
  }
}
