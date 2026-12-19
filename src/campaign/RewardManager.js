// RewardManager.js - the economy. Pays out each run exactly once.
import { REWARD_RULES } from '../config/ProgressionConfig.js';

export function createRewards({ saveSys, progress }) {
  const D = () => saveSys.data;
  let nextToken = 1;
  const open = new Map();            // token -> { missionId, claimed }

  // Call when a mission starts. Opening a menu never creates a token, so menus cannot pay.
  function startRun(missionId) {
    const token = nextToken++;
    open.set(token, { missionId, claimed: false });
    return token;
  }

  function spend(amount) {
    amount = Math.floor(amount);
    if (!(amount > 0) || D().wallet < amount) return false;
    D().wallet -= amount; saveSys.save(); return true;
  }
  function earn(amount) {
    amount = Math.max(0, Math.floor(amount));
    D().wallet += amount; D().lifetimeCoins += amount;
  }

  // result: { won, runCoins, stars, score, time, grade, perfect, missionReward }
  // Returns the payout breakdown, or null if this token was already claimed / unknown.
  function claim(token, result) {
    const run = open.get(token);
    if (!run || run.claimed) return null;
    run.claimed = true;
    open.delete(token);

    const R = REWARD_RULES, id = run.missionId, p = { coins: 0, xp: 0, parts: [] };
    const runCoins = Math.max(0, Math.floor(result.runCoins || 0));

    if (!result.won) {
      // A failed run keeps the coins picked up on the road, but gets no mission reward or stars.
      p.parts.push({ label: 'Coins collected', coins: runCoins * R.coinsPerPickup });
      p.xp = R.failXp;
    } else {
      const rec = progress.recordCompletion(id, result);
      p.parts.push({ label: 'Coins collected', coins: runCoins * R.coinsPerPickup });
      if (rec.firstCompletion) p.parts.push({ label: 'Mission reward', coins: Math.max(0, result.missionReward || 0) });
      if (rec.newStars > 0) p.parts.push({ label: 'New stars', coins: rec.newStars * R.starBonusCoins });
      if (result.perfect) p.parts.push({ label: 'Perfect delivery', coins: R.perfectDeliveryBonus });
      const gb = R.gradeBonus[result.grade] || 0;
      if (gb > 0) p.parts.push({ label: 'Grade ' + result.grade, coins: gb });
      p.xp = R.xpBase + R.xpPerStar * (result.stars || 0) + R.xpPerCoin * runCoins;
      p.record = rec;
    }

    p.coins = p.parts.reduce((a, x) => a + x.coins, 0);
    earn(p.coins);
    p.level = progress.addXp(p.xp);
    saveSys.save();
    return p;
  }

  return { startRun, claim, spend, earn,
    get wallet() { return D().wallet; },
    get lifetime() { return D().lifetimeCoins; } };
}

