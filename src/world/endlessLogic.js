// endlessLogic.js - pure rules for Endless Drive (no THREE, no DOM): level data, difficulty ramp, fair pattern planner.
// Lives in world/ so Spawner can use it; GameManager (a higher layer) imports the ramp/cruise/bonus helpers from here.
import { BASE_SPEED, MAX_SPEED, LANES } from '../config/GameConfig.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const ENDLESS_ID = 100;
export const ENDLESS = {
  rampDistance: 6000,                         // metres until difficulty / cruise speed reach their maximum
  biomes: ['desert', 'green', 'jungle'], segmentLength: 480, cycles: 120,   // 3 x 480 x 120 = 172,800 m of scenery (no sea: keeps ground draw calls at 1)
  reaction: 0.55, shiftTime: 0.4, gapPad: 4,  // reaction-gap model (see minRowGap)
  trafficMaxSpeed: 12, maxLocks: 2,           // fastest traffic car (m/s); max lanes that moving traffic may "reserve" at once
  rewardPer100m: 2, rewardCap: 400
};

// Level data in the same shape as config/levels.js, so LevelManager validates and builds it like any mission.
export function makeEndlessLevel() {
  const segments = [];
  for (let c = 0; c < ENDLESS.cycles; c++) for (const biome of ENDLESS.biomes) segments.push({ biome, length: ENDLESS.segmentLength });
  return {
    id: ENDLESS_ID, name: 'Endless Drive', endless: true, difficultyLabel: 'Endless',
    description: 'No finish line. Drive as far as you can while the road gets faster and busier.',
    segments, difficulty: 0.5, trafficDensity: 0.5, obstacleDensity: 0.5,
    targetCoins: 0, maxHealth: 3, weather: 'random', rewardCoins: 0,
    objectives: ['Survive as long as possible', 'Beat your best distance'],
    stars: [{ type: 'complete' }, { type: 'coins' }, { type: 'maxHits', value: 1 }]
  };
}
export const ENDLESS_LEVEL = makeEndlessLevel();

// ---- difficulty ----
export const endlessRamp = d => { const t = clamp((Number(d) || 0) / ENDLESS.rampDistance, 0, 1); return t * t * (3 - 2 * t); };   // 0..1, smoothstep
export const endlessCruise = (d, topSpeed = MAX_SPEED) => BASE_SPEED + (Math.max(BASE_SPEED, Number(topSpeed) || MAX_SPEED) - BASE_SPEED) * endlessRamp(d);
export function endlessDifficulty(d) {
  const ramp = endlessRamp(d);
  return { ramp, maxBlocked: ramp < 0.2 ? 1 : ramp < 0.55 ? 2 : 3,       // lanes blocked per row: never more than LANES - 1
    weights: { coins: 0.30 - 0.10 * ramp, obstacle: 0.22 + 0.06 * ramp, traffic: 0.20 + 0.12 * ramp, pickup: 0.18 - 0.02 * ramp } };
}
export const endlessBonus = d => Math.min(ENDLESS.rewardCap, Math.floor(Math.max(0, Number(d) || 0) / 100) * ENDLESS.rewardPer100m);

// ---- fairness ----
// Minimum distance between two blocking rows: reaction time plus the time to change `shift` lanes, at the given speed.
export const minRowGap = (speed, shift) => clamp(Number(speed) || 0, 10, 45) * (ENDLESS.reaction + ENDLESS.shiftTime * shift) + ENDLESS.gapPad;
export const baseGap = (ramp, r) => (11 + 6 * r) * (1 - 0.3 * ramp);
// How far past its spawn z a moving traffic car can still be met (it drives the same direction, so it slides forward while we close in).
export const trafficLockLength = (dist, speed) => {
  const v = ENDLESS.trafficMaxSpeed, sp = Math.max(speed, v + 6), k = sp / (sp - v);
  return v * (Math.max(0, dist) + 6) / (sp - v) + 4 * k + 4;   // meeting point + (4 m hit zone, stretched by the closing-speed ratio) + slack; +6 m = second car of a row
};

// Plans one "row" at spawn z. Rows are:
//   none     nothing (used to wait until the reaction gap is satisfied)
//   coins    coin line in the open lane      pickup  power-up in the open lane
//   obstacle barricades/cones in `lanes`     traffic cars in `lanes`
// Guarantees for every obstacle/traffic row: the `open` lane is never blocked, is never reserved by moving traffic, is at most
// one lane away from the previous row's open lane, and the distance to the previous blocking row is >= minRowGap(speed, shift).
// Assumes the player keeps at least the planned speed (ctx.speed); braking below it can let slow traffic catch up.
export function createPlanner({ rnd = Math.random, lanes = LANES } = {}) {
  let st;
  const init = () => { st = { open: 1 + Math.floor(rnd() * 2), lastBlockZ: -Infinity, lastZ: -Infinity, locks: [] }; };
  init();
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const roll = w => {
    const t = w.coins + w.obstacle + w.traffic + w.pickup; let r = rnd() * t;
    for (const k of ['coins', 'obstacle', 'traffic', 'pickup']) { r -= w[k]; if (r < 0) return k; }
    return 'coins';
  };

  function next(z, ctx = {}) {
    if (z < st.lastZ) init();                                       // a new run starts again near z = 45
    st.lastZ = z;
    const speed = Number.isFinite(ctx.speed) ? ctx.speed : BASE_SPEED, pz = Number.isFinite(ctx.pz) ? ctx.pz : z - 130;
    const d = endlessDifficulty(z), gap = baseGap(d.ramp, rnd());
    st.locks = st.locks.filter(l => l.until > z);
    let kind = roll(d.weights);
    if (kind === 'coins' || kind === 'pickup') return { kind, open: st.open, lanes: [], gap };

    const locked = new Set(st.locks.map(l => l.lane)), since = z - st.lastBlockZ;
    const cands = [0, -1, 1].map(s => st.open + s).filter(l => l >= 0 && l < lanes && !locked.has(l));
    if (!cands.length) return { kind: 'none', open: st.open, lanes: [], gap };
    const need = l => minRowGap(speed, Math.abs(l - st.open)), ok = cands.filter(l => since >= need(l));
    if (!ok.length) return { kind: 'none', open: st.open, lanes: [], gap: Math.max(0.5, Math.min(...cands.map(need)) - since) };   // wait for the reaction gap

    const open = ok[Math.floor(rnd() * ok.length)];
    const others = shuffle([...Array(lanes).keys()].filter(l => l !== open));
    let k = Math.min(lanes - 1, 1 + Math.floor(rnd() * d.maxBlocked)), chosen = [];
    if (kind === 'traffic') {
      k = Math.min(k, 2);
      const active = new Set(locked);
      for (const l of others) { if (chosen.length >= k) break; if (active.has(l) || active.size < ENDLESS.maxLocks) { chosen.push(l); active.add(l); } }
      if (chosen.length) {
        const until = z + trafficLockLength(z - pz, speed);
        chosen.forEach(l => { const ex = st.locks.find(x => x.lane === l); if (ex) ex.until = Math.max(ex.until, until); else st.locks.push({ lane: l, until }); });
      } else kind = 'obstacle';
    }
    if (kind === 'obstacle') chosen = others.slice(0, k);
    st.open = open; st.lastBlockZ = z;
    return { kind, open, lanes: chosen, gap };
  }
  return { next, reset: init, state: () => ({ open: st.open, lastBlockZ: st.lastBlockZ, locks: st.locks.map(l => ({ ...l })) }) };
}


