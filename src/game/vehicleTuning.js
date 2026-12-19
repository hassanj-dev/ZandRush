// vehicleTuning.js - pure (no THREE/DOM): vehicle stats -> physics numbers and damage rules.
import { PHYS } from './VehiclePhysics.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Stats really change the physics: phys is passed to targetSpeed/stepSpeed, steerSpeed to stepSteer.
export function tuningFor(def) {
  const s = def.stats;
  return {
    phys: { ...PHYS, topSpeed: s.maxSpeed, accel: s.accel, coastAccel: PHYS.coastAccel * (s.accel / 18) },
    steerSpeed: 11 * s.handling,
    durability: s.durability,
    maxSpeed: s.maxSpeed
  };
}
// Durability 1 reproduces the old hit: speed x0.7, normal knockback, every hit costs a heart.
export const hitSpeedMul = d => clamp(1 - 0.3 / d, 0.5, 0.9);
export const hitKnockMul = d => clamp(1 / d, 0.6, 1.3);
// Damage accumulates: each hit adds 1/durability. Tough cars absorb some hits, fragile ones occasionally lose 2 hearts.
// Returns { lost: whole hearts to remove now, acc: leftover damage to carry }.
export function applyDamage(acc, d) {
  acc += 1 / clamp(d, 0.5, 3);
  const lost = Math.floor(acc + 1e-9);
  return { lost, acc: Math.max(0, acc - lost) };
}

