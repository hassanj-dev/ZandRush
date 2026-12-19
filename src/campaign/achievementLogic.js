// achievementLogic.js - pure counter + unlock rules (no THREE, no DOM, no save): testable in Node.
const num = v => (Number.isFinite(v) && v > 0 ? v : 0);

// What one finished run adds to the lifetime counters. run = the results object plus
// { boostTime, biomes[] } (see GameManager.endGame). Failed runs still count coins, drift, close calls and boost time.
export function runDeltas(run) {
  const r = run && typeof run === 'object' ? run : {}, won = r.won === true, biomes = Array.isArray(r.biomes) ? r.biomes : [];
  return {
    runsPlayed: 1,
    missionsCompleted: won ? 1 : 0,
    perfectRuns: won && r.perfect === true ? 1 : 0,
    coinsCollected: num(r.coins),
    boostSeconds: num(r.boostTime),
    driftMeters: num(r.driftDistance),
    closeCalls: num(r.closeCalls),
    jungleDeliveries: won && biomes.includes('jungle') ? 1 : 0,
    oceanDeliveries: won && biomes.includes('sea') ? 1 : 0
  };
}

// Returns a NEW counters object (input untouched); junk values in the save are treated as 0.
export function applyRun(counters, run) {
  const out = { ...(counters || {}) };
  for (const [k, v] of Object.entries(runDeltas(run))) out[k] = num(out[k]) + v;
  return out;
}

export const progressOf = (def, counters) => Math.min(def.target, num(counters && counters[def.counter]));
export const evaluate = (defs, counters, unlocked) =>
  defs.filter(d => !(unlocked && unlocked[d.id]) && num(counters && counters[d.counter]) >= d.target);

// UI row for one achievement.
export function viewModel(def, counters, unlocked) {
  const p = progressOf(def, counters), u = unlocked && unlocked[def.id];
  return { id: def.id, name: def.name, desc: def.desc, icon: def.icon, reward: def.reward, unit: def.unit || '',
    target: def.target, progress: u ? def.target : Math.floor(p), frac: u ? 1 : p / def.target, unlocked: !!u, unlockedAt: u ? u.unlockedAt || 0 : 0 };
}

