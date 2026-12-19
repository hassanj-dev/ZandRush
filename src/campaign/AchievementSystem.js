// AchievementSystem.js - lifetime counters, unlocks, rewards, save. No THREE, no DOM (the toast is the injected onUnlock).
// recordRun(run) must be called AFTER rewards.claim(), so ProgressManager already knows the mission is completed.
import { ACHIEVEMENTS } from '../config/achievements.js';
import { applyRun, evaluate, viewModel } from './achievementLogic.js';

export function createAchievements({ saveSys, rewards = null, progress = null, levelIds = [], defs = ACHIEVEMENTS, now = () => Date.now(), onUnlock = null }) {
  const D = () => saveSys.data;

  // Counters that mirror existing progress, so saves made before Phase 10 unlock retroactively.
  function sync() {
    const d = D();
    if (!d.counters || typeof d.counters !== 'object') d.counters = {};
    if (!d.achievements || typeof d.achievements !== 'object') d.achievements = {};
    if (!progress) return;
    if (levelIds.length && typeof progress.isCompleted === 'function') {
      const c = levelIds.filter(id => progress.isCompleted(id)).length;
      if (c > (d.counters.missionsCompleted || 0)) d.counters.missionsCompleted = c;
    }
    if (typeof progress.campaignComplete === 'function' && progress.campaignComplete()) d.counters.campaignComplete = 1;
  }

  // Unlocks everything that is now satisfied. Pays each reward exactly once (the id is stored before the next check).
  function unlockNew(silent) {
    const d = D(), fresh = evaluate(defs, d.counters, d.achievements), t = now();
    fresh.forEach(def => { d.achievements[def.id] = { unlockedAt: t }; if (def.reward > 0 && rewards) rewards.earn(def.reward); });
    saveSys.save();
    const out = fresh.map(def => ({ id: def.id, name: def.name, icon: def.icon, reward: def.reward }));
    if (out.length && !silent && onUnlock) { try { onUnlock(out); } catch (e) { console.warn('[achievements] onUnlock failed', e); } }
    return out;
  }

  function recordRun(run) {
    if (!run || typeof run !== 'object') return { unlocked: [], coins: 0 };
    sync();
    D().counters = applyRun(D().counters, run);
    sync();
    const unlocked = unlockNew(false);
    return { unlocked, coins: unlocked.reduce((a, x) => a + x.reward, 0) };
  }
  function check({ silent = false } = {}) { sync(); return unlockNew(silent); }
  function add(counter, n = 1) { sync(); D().counters[counter] = (Number.isFinite(D().counters[counter]) ? D().counters[counter] : 0) + n; return unlockNew(false); }   // dev helper
  const list = () => { sync(); return defs.map(def => viewModel(def, D().counters, D().achievements)); };
  const unlockedCount = () => defs.filter(def => D().achievements && D().achievements[def.id]).length;

  return { recordRun, check, add, list, unlockedCount, total: defs.length };
}

