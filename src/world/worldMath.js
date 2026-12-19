// worldMath.js - pure helpers for the world systems (no THREE, no DOM): testable in Node.

// Land stretches = the complement of the sea zones. n zones -> n+1 spans (outer ends are +-Infinity).
export function landSpans(seaZones) {
  const spans = []; let from = -Infinity;
  for (const z of seaZones || []) { spans.push([from, z.start]); from = z.end; }
  spans.push([from, Infinity]);
  return spans;
}

// Cumulative thresholds [coins, obstacles, traffic, pickups] for one spawn roll r in [0,1).
// density 0.5 reproduces the original game's mix exactly; bridge = fewer blockers, more coins.
export function patternThresholds(level, bridge) {
  const od = level ? level.obstacleDensity : 0.5, td = level ? level.trafficDensity : 0.5;
  const w = bridge ? [0.55, 0.14 * od / 0.5, 0.11 * td / 0.5, 0.20]
                   : [0.30, 0.30 * od / 0.5, 0.24 * td / 0.5, 0.16];
  const sum = w.reduce((a, b) => a + b, 0); let acc = 0;
  return w.map(x => (acc += x / sum));
}

// Difficulty ramp 0..1 for a point in the level. difficulty 0.5 reproduces the original ramp (= progress).
export function rampFactor(level, prog) {
  const d = level ? level.difficulty : 0.5;
  return Math.min(1, Math.max(0, prog * (0.5 + d)));
}
// Chance that one spawn pattern uses 2 lanes (kind: 'obstacle' | 'traffic'). Never on bridges.
export function multiLaneChance(kind, ramp, bridge) {
  if (bridge) return 0;
  return kind === 'traffic' ? 0.25 + 0.35 * ramp : 0.35 + 0.4 * ramp;
}
// Distance to the next spawn pattern. r in [0,1) is one random roll (lets tests be deterministic).
export function spawnGap(ramp, bridge, r) {
  return (11 + 6 * r) * (1 - 0.3 * ramp) * (bridge ? 0.8 : 1);
}

// Weather rules. 'clear' never rains, 'rain' always rains, 'random' toggles on a timer.
// rnd(a,b) is injected so tests are deterministic. Returns the new state; toggled = a random toggle happened.
export function nextWeather(mode, raining, timer, dt, rnd) {
  if (mode === 'clear') return { raining: false, timer, toggled: false };
  if (mode === 'rain') return { raining: true, timer, toggled: false };
  timer -= dt;
  if (timer > 0) return { raining, timer, toggled: false };
  const now = !raining;
  return { raining: now, timer: now ? rnd(10, 16) : rnd(14, 22), toggled: true };
}

