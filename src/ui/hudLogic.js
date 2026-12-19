// hudLogic.js - pure HUD rules (no DOM, no THREE): testable in Node.
export const kmh = ms => Math.max(0, Math.round((Number(ms) || 0) * 3.6));

// Objective strip. Coins first (until the mission target is met), then the delivery distance.
export function objectiveInfo(level, s) {
  if (!level) return { label: '', value: '', coinsDone: false };
  if (level.endless) return { label: 'Endless Drive', value: Math.floor(s.pz || 0) + ' m', coinsDone: false };
  const target = level.targetCoins || 0, left = Math.max(0, Math.round((level.length || 0) - (s.pz || 0)));
  if (target > 0 && s.coins < target) return { label: `Collect ${target} coins`, value: `${s.coins}/${target}`, coinsDone: false };
  return { label: 'Reach the delivery point', value: `${left} m`, coinsDone: true };
}

export const coinTargetText = level => (level && level.targetCoins > 0 ? `/ ${level.targetCoins}` : '');
export const coinsDone = (coins, level) => !!level && level.targetCoins > 0 && coins >= level.targetCoins;

// true = full heart, false = lost heart. Never negative, never more than max.
export function heartStates(hearts, max) {
  const m = Math.max(0, Math.floor(max || 0)), h = Math.max(0, Math.min(m, Math.floor(hearts || 0)));
  return Array.from({ length: m }, (_, i) => i < h);
}
export const lowHealth = (hearts, max) => max > 1 && hearts === 1;

