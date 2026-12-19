// comboLogic.js - pure combo / streak rules (no THREE, no DOM): testable in Node.
export const COMBO = { time: 3, step: 4, maxMult: 5 };           // multiplier = 1 + combo/4, capped at x5
export const comboMult = c => Math.min(COMBO.maxMult, 1 + Math.floor(Math.max(0, c) / COMBO.step));

// Coin streak: coins picked up within `window` seconds of each other. Every 5th coin pays a growing bonus.
export const COIN_STREAK = { window: 2, every: 5, bonus: 20, maxBonus: 100 };
export function onCoin(streak) {
  const s = streak + 1, hit = s % COIN_STREAK.every === 0;
  return { streak: s, bonus: hit ? Math.min(COIN_STREAK.maxBonus, COIN_STREAK.bonus * (s / COIN_STREAK.every)) : 0 };
}

// A long slide extends the combo by more than 1 (1 per 40 m, max 3).
export const driftComboGain = run => Math.min(3, 1 + Math.floor(Math.max(0, run) / 40));

