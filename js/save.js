// Opslaan en laden van een lopend spel, in de browser (localStorage).
// Units en gebouwen verwijzen naar elkaar (bevelen, groepen); die verwijzingen
// bewaren we als { $e: id } en zetten we bij het laden weer om.
import { Game, Unit, Building, getNextId, setNextId } from './game.js';
import { UNITS, BUILDINGS, HEROES } from './config.js';
import { ALL_MISSIONS } from './missions.js';

const KEY = 'slag-om-nijmegen.opslag';
const VERSION = 1;

const isEntity = v => v instanceof Unit || v instanceof Building;

function enc(v) {
  if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
  if (isEntity(v)) return { $e: v.id };
  if (v instanceof Set) return { $set: [...v].map(enc) };
  if (Array.isArray(v)) return v.map(enc);
  const o = {};
  for (const [k, x] of Object.entries(v)) { const e = enc(x); if (e !== undefined) o[k] = e; }
  return o;
}

function dec(v, ref) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => dec(x, ref));
  if ('$e' in v) return ref(v.$e);
  if ('$set' in v) return new Set(v.$set.map(x => dec(x, ref)));
  const o = {};
  for (const [k, x] of Object.entries(v)) o[k] = dec(x, ref);
  return o;
}

function fields(obj, skip) {
  const o = {};
  for (const [k, x] of Object.entries(obj)) if (!skip.includes(k)) { const e = enc(x); if (e !== undefined) o[k] = e; }
  return o;
}

function b64(ta) {
  const b = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(str, Type) {
  const s = atob(str), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new Type(b.buffer);
}

const ENTITY_SKIP = ['game', 'stats'];
const AI_SKIP = ['g', 'objectives', 'bounds', 'tech', 'title'];
const GAME_REFS = ['hero', 'hero2', 'townhall', 'greathall', 'gorbak', 'orcMine'];
const GAME_FIELDS = ['time', 'players', 'stats', 'trainedKinds', 'heroId', 'friends', 'friendT', 'revealUntil', 'goldAcc', 'state', 'groups',
  'darkness', 'sightMul', 'orcDmgMul', 'wolfDmgMul', 'bombs', 'choice', 'bridge', 'orcIncome', 'upgrades', 'difficulty', 'items', 'weapon', 'missionId', 'freeBomb', 'startBuffs', 'sideDone'];

export function serialize(game, missionId) {
  const m = game.map;
  return {
    v: VERSION, mission: missionId, savedAt: Date.now(), nextId: getNextId(),
    game: Object.fromEntries([...GAME_FIELDS, ...GAME_REFS].map(k => [k, enc(game[k] ?? null)])),
    units: game.units.filter(u => u.alive).map(u => fields(u, ENTITY_SKIP)),
    buildings: game.buildings.filter(b => b.alive).map(b => fields(b, ENTITY_SKIP)),
    ai: fields(game.ai, AI_SKIP),
    map: { terrain: b64(m.terrain), wood: b64(m.wood), stump: b64(m.stump), occ: b64(m.occ) },
    explored: b64(game.explored),
  };
}

export function restore(data) {
  const mission = ALL_MISSIONS.find(x => x.id === data.mission) || ALL_MISSIONS[5];
  const G = data.game;
  const g = new Game({ mission: mission.script ? mission.script() : null, bridge: G.bridge || null, difficulty: G.difficulty, items: G.items || [], weapon: G.weapon, missionId: G.missionId, sideDone: G.sideDone || [] });
  const byId = new Map();
  const make = (raw, Cls, table) => {
    const e = Object.create(Cls.prototype);
    Object.assign(e, raw); e.game = g; e.stats = table[raw.kind];
    byId.set(e.id, e); return e;
  };
  const units = data.units.map(r => make(r, Unit, UNITS));
  const buildings = data.buildings.map(r => make(r, Building, BUILDINGS));
  // verwijzing naar iets dat al dood was: een lege, dode plaatsvervanger
  const ref = id => byId.get(id) || { id, alive: false, hp: 0, x: 0, y: 0, tx: 0, ty: 0, size: 1, rect: [0, 0, 1, 1], isUnit: true };
  for (const e of [...units, ...buildings]) for (const k of Object.keys(e)) if (!ENTITY_SKIP.includes(k)) e[k] = dec(e[k], ref);
  g.units = units; g.buildings = buildings;
  g.projectiles = []; g.particles = []; g.floaters = []; g.decals = []; g.selection = []; g.messages = []; g.pings = [];
  for (const [k, v] of Object.entries(data.game)) g[k] = dec(v, ref);
  if (g.heroId) g.heroInfo = HEROES.find(h => h.id === g.heroId);
  Object.assign(g.ai, dec(data.ai, ref));
  const m = g.map;
  m.terrain.set(unb64(data.map.terrain, Uint8Array));
  m.wood.set(unb64(data.map.wood, Int16Array));
  m.stump.set(unb64(data.map.stump, Uint8Array));
  m.occ.set(unb64(data.map.occ, Int32Array));
  m.renderMinimap();
  g.explored.set(unb64(data.explored, Uint8Array));
  setNextId(data.nextId);
  g.updateFog(true);
  return { game: g, mission };
}

// ---------- één opslagplek in de browser ----------
export function saveGame(game, missionId) {
  try { localStorage.setItem(KEY, JSON.stringify(serialize(game, missionId))); return true; }
  catch (e) { console.warn('Opslaan mislukt', e); return false; }
}
export function savedInfo() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!d || d.v !== VERSION) return null;
    return { mission: d.mission, time: d.game.time, savedAt: d.savedAt, data: d };
  } catch { return null; }
}
export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* niets */ } }
