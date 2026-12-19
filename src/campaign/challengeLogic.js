// challengeLogic.js - pure: date -> daily set, and run -> challenge check (no THREE, no DOM, no save): testable in Node.
export function hashStr(s) {                                  // FNV-1a, 32 bit
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
export function mulberry32(a) {
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Local calendar day ("YYYY-MM-DD"): the set changes at the player's own midnight. A bad date never throws.
export function dayKey(when) {
  const d = when instanceof Date ? when : new Date(when);
  if (Number.isNaN(d.getTime())) return 'unknown';
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

// Same key + same pool = same set on every device. Seeded Fisher-Yates, first `count` entries.
export function dailySet(key, pool, count) {
  const rng = mulberry32(hashStr('desert-delivery-daily:' + key)), a = pool.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, Math.max(0, Math.min(count, a.length)));
}

const num = v => (Number.isFinite(v) ? v : 0);
// Stats a rule can look at. run = results object + { hearts, maxHearts, length }.
export function runStats(run) {
  const r = run || {}, time = num(r.time), length = num(r.length);
  const missing = Number.isFinite(r.hearts) && Number.isFinite(r.maxHearts) ? Math.max(0, r.maxHearts - r.hearts) : num(r.heartsLost);
  return { coins: num(r.coins), hits: num(r.hits), heartsMissing: missing, avgSpeed: time > 0 && length > 0 ? length / time : 0,
    closeCalls: num(r.closeCalls), driftDistance: num(r.driftDistance) };
}
export function ruleMet(rule, stats) {
  const v = stats[rule.stat];
  if (!Number.isFinite(v)) return false;
  return (rule.min === undefined || v >= rule.min) && (rule.max === undefined || v <= rule.max);
}
export const evaluateRun = (def, run) => !!run && !(def.requiresWin && run.won !== true) && ruleMet(def.rule, runStats(run));

