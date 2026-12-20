// worldMath.js - pure helpers for world spawning / weather; no THREE, no DOM.
export function landSpans(seaZones) {
  const spans = []; let from = -Infinity;
  for (const z of seaZones || []) { spans.push([from, z.start]); from = z.end; }
  spans.push([from, Infinity]);
  return spans;
}

// Conservative arcade mix: more open road and coin lines, fewer blockers.
export function patternThresholds(level, bridge) {
  const od = level ? level.obstacleDensity : 0.35, td = level ? level.trafficDensity : 0.35;
  const w = bridge ? [0.62, 0.09 * od / 0.35, 0.10 * td / 0.35, 0.19]
                   : [0.36, 0.16 * od / 0.35, 0.30 * td / 0.35, 0.18];
  const sum = w.reduce((a, b) => a + b, 0); let acc = 0;
  return w.map(x => (acc += x / sum));
}
export function rampFactor(level, prog) {
  const d = level ? level.difficulty : 0.5;
  return Math.min(1, Math.max(0, prog * (0.5 + d)));
}
export function multiLaneChance(kind, ramp, bridge) {
  if (bridge) return 0;
  return kind === 'traffic' ? 0.14 + 0.22 * ramp : 0.08 + 0.18 * ramp;
}
// Longer reaction windows keep a clear lane available, especially at higher speeds.
// speed (m/s, optional): faster cars get proportionally more room, so the reaction TIME stays fair in the 45 m/s cars.
export function spawnGap(ramp, bridge, r, speed = 0) {
  const speedK = Math.min(2.2, Math.max(1, (Number(speed) || 0) / 20));
  return (14 + 6 * r) * (1 - 0.18 * ramp) * (bridge ? 0.9 : 1) * speedK;
}
export function nextWeather(mode, raining, timer, dt, rnd) {
  if (mode === 'clear') return { raining: false, timer, toggled: false };
  if (mode === 'rain') return { raining: true, timer, toggled: false };
  timer -= dt;
  if (timer > 0) return { raining, timer, toggled: false };
  const now = !raining;
  return { raining: now, timer: now ? rnd(10, 16) : rnd(14, 22), toggled: true };
}
