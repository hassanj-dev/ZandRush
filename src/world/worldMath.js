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
