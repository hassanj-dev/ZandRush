// ChallengeSystem.js - today's challenges, completion and payout. No THREE, no DOM (the toast is the injected onComplete).
// Completing a challenge pays it immediately and records it in save.challenges.claimed, so it pays once per day.
import { CHALLENGE_POOL, DAILY_COUNT } from '../config/challenges.js';
import { dayKey, dailySet, evaluateRun } from './challengeLogic.js';

export function createChallenges({ saveSys, rewards = null, pool = CHALLENGE_POOL, count = DAILY_COUNT, now = () => Date.now(), onComplete = null }) {
  const D = () => saveSys.data;

  // New local day -> new set, nothing claimed.
  function roll() {
    const d = D();
    if (!d.challenges || typeof d.challenges !== 'object') d.challenges = { day: '', claimed: [] };
    if (!Array.isArray(d.challenges.claimed)) d.challenges.claimed = [];
    const key = dayKey(now());
    if (d.challenges.day !== key) { d.challenges.day = key; d.challenges.claimed = []; saveSys.save(); }
    return key;
  }

  function today() {
    const key = roll(), claimed = D().challenges.claimed;
    const items = dailySet(key, pool, count).map(c => ({ id: c.id, title: c.title, desc: c.desc, reward: c.reward, claimed: claimed.includes(c.id) }));
    return { day: key, items, allDone: items.length > 0 && items.every(i => i.claimed) };
  }

  // run = results object + { hearts, maxHearts, length }. Call once per finished run.
  function recordRun(run) {
    const key = roll(), claimed = D().challenges.claimed, completed = [];
    for (const def of dailySet(key, pool, count)) {
      if (claimed.includes(def.id) || !evaluateRun(def, run)) continue;
      claimed.push(def.id);
      if (def.reward > 0 && rewards) rewards.earn(def.reward);
      completed.push({ id: def.id, title: def.title, reward: def.reward });
    }
    if (completed.length) {
      saveSys.save();
      if (onComplete) { try { onComplete(completed); } catch (e) { console.warn('[challenges] onComplete failed', e); } }
    }
    return { completed, coins: completed.reduce((a, c) => a + c.reward, 0) };
  }

  return { today, recordRun };
}

