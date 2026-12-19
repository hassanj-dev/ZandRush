// rampLogic.js - pure rules for where jump ramps appear (no THREE, no DOM): testable in Node.
export const RAMP = { hw: 1.5, hd: 2.2, h: 1.4, minZ: 120, barricadeAfter: 6, coinsAfter: 14 };

// Chance that a spawn slot becomes a ramp pattern. Never on bridges, never near the start.
export function rampChance(level, ramp, bridge, z) {
  if (bridge || z < RAMP.minZ) return 0;
  const d = level ? level.difficulty : 0.5;
  return 0.05 + 0.06 * d + 0.03 * ramp;
}
// z of the barricade placed after a ramp centred at rz: it must be cleared by a normal-speed jump.
export const rampBarricadeZ = (rz, hd) => rz + hd + RAMP.barricadeAfter;
// z where the reward coins after the landing start / how far the pattern extends past its spawn z.
export const rampCoinsZ = (rz, hd) => rz + hd + RAMP.coinsAfter;

