// A* pathfinding over de tilemap (8 richtingen, geen hoeken afsnijden).
import { MAPN } from './util.js';

const N = MAPN * MAPN;
const gScore = new Float32Array(N);
const came = new Int32Array(N);
const stamp = new Uint32Array(N);
const closed = new Uint32Array(N);
let gen = 1;

const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

class Heap {
  constructor() { this.a = []; }
  push(n, f) {
    const a = this.a; a.push([f, n]);
    let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top[1];
  }
  get size() { return this.a.length; }
}

// goal(x,y) => true als het doel bereikt is. hx,hy = richtpunt voor de heuristiek.
// Geeft een lijst tiles terug (zonder de starttile). Onbereikbaar doel: pad naar het dichtstbijzijnde punt.
export function findPath(map, sx, sy, goal, hx, hy, maxNodes = 5000) {
  gen++;
  if (gen > 4e9) { gen = 1; stamp.fill(0); closed.fill(0); }
  const start = sy * MAPN + sx;
  if (goal(sx, sy)) return [];
  const h = (x, y) => { const dx = Math.abs(x - hx), dy = Math.abs(y - hy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const open = new Heap();
  stamp[start] = gen; gScore[start] = 0; came[start] = -1;
  open.push(start, h(sx, sy));
  let best = start, bestH = h(sx, sy), visited = 0, found = -1;
  while (open.size) {
    const cur = open.pop();
    if (closed[cur] === gen) continue;
    closed[cur] = gen;
    const cx = cur % MAPN, cy = (cur / MAPN) | 0;
    if (goal(cx, cy)) { found = cur; break; }
    const ch = h(cx, cy);
    if (ch < bestH) { bestH = ch; best = cur; }
    if (++visited > maxNodes) break;
    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= MAPN || ny >= MAPN) continue;
      if (!map.passable(nx, ny) && !goal(nx, ny)) continue;
      if (!map.passable(nx, ny)) continue;
      if (dx && dy && (!map.passable(cx + dx, cy) || !map.passable(cx, cy + dy))) continue;
      const ni = ny * MAPN + nx;
      if (closed[ni] === gen) continue;
      const ng = gScore[cur] + cost;
      if (stamp[ni] !== gen || ng < gScore[ni]) {
        stamp[ni] = gen; gScore[ni] = ng; came[ni] = cur;
        open.push(ni, ng + h(nx, ny));
      }
    }
  }
  let end = found >= 0 ? found : best;
  if (end === start) return found >= 0 ? [] : null;
  const path = [];
  while (end !== start && end >= 0) { path.push([end % MAPN, (end / MAPN) | 0]); end = came[end]; }
  path.reverse();
  path.partial = found < 0;
  return path;
}

// zoek de dichtstbijzijnde vrije tile rond (x,y)
export function nearestFree(map, x, y, taken = null, maxR = 12) {
  for (let r = 0; r <= maxR; r++) {
    let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = x + dx, ny = y + dy;
      if (!map.passable(nx, ny)) continue;
      if (taken && taken.has(ny * MAPN + nx)) continue;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = [nx, ny]; }
    }
    if (best) return best;
  }
  return null;
}
