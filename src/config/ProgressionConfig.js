// ProgressionConfig.js - XP curve and reward rules. Data only, imports nothing.

export const SAVE_KEY = 'desertDeliverySave';
export const LEGACY_BEST_KEY = 'desertRacerBest';
export const SAVE_VERSION = 2;

// XP needed to go from level n to n+1: 100 + 50*(n-1)  (100, 150, 200, ...)
export const xpForLevel = n => 100 + 50 * (n - 1);
export const MAX_LEVEL = 50;

// Mission result -> rewards.
export const REWARD_RULES = {
  coinsPerPickup: 1,          // run coins are added to the wallet 1:1
  starBonusCoins: 25,         // extra wallet coins per NEW star earned (first time only)
  perfectDeliveryBonus: 50,   // finished with full health and no collisions
  gradeBonus: { S: 60, A: 40, B: 20, C: 0, D: 0 },
  xpBase: 40,                 // XP for any completed mission
  xpPerStar: 20,
  xpPerCoin: 1,
  failXp: 5                   // small consolation XP for a failed run (never coins)
};

// Score thresholds are per mission (levels.js); grade is derived from stars + damage.
export const GRADES = ['D', 'C', 'B', 'A', 'S'];

