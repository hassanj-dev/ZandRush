// LevelManager.js - turns level data into geometry (boundaries, sea zones) and tracks the ACTIVE level.
// No THREE, no DOM: testable in Node.
import { BAND } from '../config/GameConfig.js';

const BIOMES = ['desert', 'green', 'jungle', 'sea'];
const STAR_TYPES = ['complete', 'coins', 'maxHits', 'time', 'closeCalls'];

// Returns a list of problems (empty = valid). Run on every level at startup.
export function validateLevel(l) {
  const e = [], id = 'level ' + (l && l.id);
  if (!l || !Number.isInteger(l.id) || l.id < 1) return ['invalid id'];
  if (typeof l.name !== 'string' || !l.name) e.push(id + ': missing name');
  if (!Array.isArray(l.segments) || !l.segments.length) e.push(id + ': no segments');
  else l.segments.forEach((s, i) => {
    if (!BIOMES.includes(s.biome)) e.push(`${id}: segment ${i} unknown biome "${s.biome}"`);
    if (!(s.length > 0) || s.length % BAND !== 0) e.push(`${id}: segment ${i} length must be a positive multiple of ${BAND}`);
  });
  if (!(l.targetCoins >= 0)) e.push(id + ': targetCoins');
  if (!(l.maxHealth >= 1)) e.push(id + ': maxHealth');
  if (!['clear', 'random', 'rain'].includes(l.weather)) e.push(id + ': weather must be clear|random|rain');
  if (l.boss) {
    const totalLength = Array.isArray(l.segments) ? l.segments.reduce((a, s) => a + (s.length || 0), 0) : 0;
    if (typeof l.boss.name !== 'string' || !l.boss.name) e.push(id + ': boss needs a name');
    if (!(l.boss.start > 0 && l.boss.end > l.boss.start && l.boss.end <= totalLength)) e.push(id + ': boss start/end must be inside the route');
  }
  if (!Array.isArray(l.stars) || l.stars.length !== 3) e.push(id + ': stars needs exactly 3 rules');
  else l.stars.forEach((r, i) => { if (!STAR_TYPES.includes(r.type)) e.push(`${id}: star ${i + 1} unknown type "${r.type}"`); });
  if (l.stars && l.stars[0] && l.stars[0].type !== 'complete') e.push(id + ': star 1 must be "complete"');
  return e;
}

// Adds computed fields: length, bounds[] ({biome,start,end}), seaZones[] ({start,end}).
export function buildLevel(def) {
  let z = 0;
  const bounds = def.segments.map(s => { const b = { biome: s.biome, start: z, end: z + s.length }; z += s.length; return b; });
  return { ...def, length: z, bounds, seaZones: bounds.filter(b => b.biome === 'sea').map(b => ({ start: b.start, end: b.end })) };
}

export function createLevelManager(defs) {
  const problems = defs.flatMap(validateLevel);
  const ids = defs.map(d => d.id);
  if (new Set(ids).size !== ids.length) problems.push('duplicate level ids');
  if (problems.length) console.warn('[levels] problems:\n' + problems.join('\n'));

  const built = new Map(defs.filter(d => !validateLevel(d).length).map(d => [d.id, buildLevel(d)]));
  let active = null;

  const get = id => built.get(id) || null;
  function load(id) { const l = get(id); if (!l) return null; active = l; return l; }
  function unload() { active = null; }

  // Helpers used by world systems once Step B wires them (all take metres along the route).
  const biomeAt = z => {
    if (!active) return 'desert';
    const b = active.bounds;
    for (let i = 0; i < b.length; i++) if (z < b[i].end) return b[i].biome;
    return b[b.length - 1].biome;                          // past the finish: keep the last biome
  };
  const onBridge = z => !!active && active.seaZones.some(s => z > s.start && z < s.end);

  return {
    problems, load, unload, get,
    all: () => [...built.values()],
    get active() { return active; },
    biomeAt, onBridge
  };
}


