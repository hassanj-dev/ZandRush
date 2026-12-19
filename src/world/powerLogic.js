// powerLogic.js - pure power-up rules over the shared state object S (no THREE, no DOM): testable in Node.
// State fields used: boost (nitro timer, also kept alive by the held nitro key), mega, magnet, shield, slowmo (seconds),
// slowK (smoothed 0..1 slow-motion factor), hearts, maxHearts.
import { POWERUPS, MAX_EXTRA_HEARTS } from '../config/powerups.js';

// ---- boost group: nitro (rank 1) and mega nitro (rank 2) never stack; the stronger one wins ----
export const boostRank = st => (st.mega > 0 ? 2 : st.boost > 0 ? 1 : 0);
export const boostAdd = st => (st.mega > 0 ? POWERUPS.mega.boostAdd : st.boost > 0 ? POWERUPS.nitro.boostAdd : 0);

// Applies one pickup. ctx.baseMax = the level's own maxHealth (heart cap for Extra Life).
// Returns { score, note, hearts } - score/meter rewards are always paid, even when the boost itself is absorbed.
export function applyPickup(st, id, ctx = {}) {
  const def = POWERUPS[id];
  if (!def) return { score: 0, note: '', hearts: false };
  const out = { score: def.score || 0, note: def.hint, hearts: false };

  if (def.stacking === 'strongest') {
    if (def.rank < boostRank(st)) { out.note = 'Stronger boost already active'; return out; }   // weaker pickup absorbed
    if (def.rank === 2) st.mega = def.duration;
    st.boost = Math.max(st.boost, def.duration);                                                  // flames / smash / camera follow boost
  } else if (def.stacking === 'refresh') {
    st[id] = def.duration;                                                                        // one timer per effect, never summed
  } else if (id === 'repair') {
    if (st.hearts < st.maxHearts) { st.hearts++; out.hearts = true; } else { out.score = 50; out.note = '+50'; }
  } else if (id === 'life') {
    const cap = (ctx.baseMax || st.maxHearts) + MAX_EXTRA_HEARTS;
    if (st.hearts < cap) { st.hearts++; st.maxHearts = Math.max(st.maxHearts, st.hearts); out.hearts = true; }
    else { out.score = 100; out.note = '+100'; }
  }
  return out;
}

// Counts timers down (boost is owned by stepNitro). Call once per playing frame.
export function tickPowers(st, dt) {
  st.mega = Math.max(0, st.mega - dt);
  st.shield = Math.max(0, st.shield - dt);
  st.slowmo = Math.max(0, st.slowmo - dt);
}

// Shield absorbs exactly one hit, then is gone. Returns true when the hit was absorbed.
export function absorbHit(st) {
  if (st.shield > 0) { st.shield = 0; return true; }
  return false;
}

// Slow-motion only affects moving traffic, and never the player: it shrinks the traffic's speed RELATIVE to the car.
// k = smoothed 0..1 factor. k=0 -> unchanged; k=1 -> relative speed multiplied by POWERUPS.slowmo.factor.
export const trafficVz = (vz, playerSpeed, k) => vz + (playerSpeed - vz) * (1 - POWERUPS.slowmo.factor) * k;

// Weighted random pickup. r in [0,1). ctx = { hearts, maxHearts, baseMax, progress }.
export function pickPowerup(r, ctx) {
  const list = Object.values(POWERUPS).filter(d => {
    if (!(d.spawnWeight > 0) || ctx.progress < d.minProgress) return false;
    if (d.id === 'repair') return ctx.hearts < ctx.maxHearts;
    if (d.id === 'life') return ctx.maxHearts < ctx.baseMax + MAX_EXTRA_HEARTS;
    return true;
  });
  const total = list.reduce((a, d) => a + d.spawnWeight, 0);
  if (!total) return 'nitro';
  let acc = 0;
  for (const d of list) { acc += d.spawnWeight / total; if (r < acc) return d.id; }
  return list[list.length - 1].id;
}

// HUD chips, in a stable order.
export function activeChips(st) {
  const chips = [], add = (id, left) => chips.push({ id, name: POWERUPS[id].name, icon: POWERUPS[id].icon, color: POWERUPS[id].color, left });
  if (st.mega > 0) add('mega', st.mega); else if (st.boost > 0.2) add('nitro', st.boost);
  if (st.magnet > 0) add('magnet', st.magnet);
  if (st.shield > 0) add('shield', st.shield);
  if (st.slowmo > 0) add('slowmo', st.slowmo);
  return chips;
}

