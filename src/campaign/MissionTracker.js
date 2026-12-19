// MissionTracker.js - per-run counters for the mission. Pure; GameManager feeds it events, only while playing.
// time advances only through tick(dt), so pause (which stops update) freezes it. stop() freezes everything at the finish.
export function createTracker() {
  const blank = () => ({ coins: 0, hits: 0, heartsLost: 0, shieldBlocks: 0, closeCalls: 0, driftDistance: 0, time: 0, maxCombo: 0, boostTime: 0 });
  let t = blank(), active = false;
  const on = f => (...a) => { if (active) f(...a); };
  return {
    start() { t = blank(); active = true; },
    stop() { active = false; },
    get active() { return active; },
    coin: on(() => { t.coins++; }),
    hit: on((lost = 1) => { t.hits++; t.heartsLost += Math.max(0, lost); }),
    shield: on(() => { t.shieldBlocks++; }),
    closeCall: on(() => { t.closeCalls++; }),
    drift: on(m => { t.driftDistance += Math.max(0, m); }),
    combo: on(n => { t.maxCombo = Math.max(t.maxCombo, n); }),
    tick: on(dt => { t.time += dt; }),
    boost: on(dt => { t.boostTime += dt; }),                // seconds spent under nitro / mega boost (Nitro Master)
    snapshot: () => ({ ...t })
  };
}

