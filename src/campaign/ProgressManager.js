// ProgressManager.js - unlocking, stars, best scores, XP/level. Pure logic over the save data.
import { xpForLevel, MAX_LEVEL } from '../config/ProgressionConfig.js';

export function createProgress({ saveSys, levels }) {
  const D = () => saveSys.data;
  const order = () => levels.map(l => l.id).sort((a, b) => a - b);

  const rec = id => D().missions[id] || (D().missions[id] = { stars: 0, bestScore: 0, bestTime: 0, completions: 0 });

  // Mission 1 is always open; mission N opens when N-1 has at least one star (completed).
  function isUnlocked(id) {
    const ids = order(), i = ids.indexOf(id);
    if (i < 0) return false;
    if (i === 0) return true;
    return (D().missions[ids[i - 1]]?.stars || 0) >= 1;
  }
  const isCompleted = id => (D().missions[id]?.stars || 0) >= 1;
  const getStars = id => D().missions[id]?.stars || 0;
  const getBest = id => D().missions[id]?.bestScore || 0;
  const totalStars = () => Object.values(D().missions).reduce((a, m) => a + m.stars, 0);
  const campaignComplete = () => order().every(isCompleted);

  // The mission the "Continue" button should open: first unlocked-but-not-completed, else the last one.
  function nextAvailable() {
    const ids = order();
    for (const id of ids) if (isUnlocked(id) && !isCompleted(id)) return id;
    return ids[ids.length - 1];
  }

  // Records a finished mission. Returns what actually changed (used for rewards and the results screen).
  // Stars and best score only ever increase.
  function recordCompletion(id, { stars, score, time }) {
    const m = rec(id);
    const prevStars = m.stars, prevBest = m.bestScore, prevTime = m.bestTime;
    m.stars = Math.max(m.stars, Math.min(3, Math.max(0, Math.floor(stars || 0))));
    m.bestScore = Math.max(m.bestScore, Math.floor(score || 0));
    if (time > 0 && (m.bestTime === 0 || time < m.bestTime)) m.bestTime = time;
    m.completions += 1;
    D().lastMission = id;
    return {
      newStars: m.stars - prevStars,
      firstCompletion: prevStars === 0 && m.stars >= 1,
      newBest: m.bestScore > prevBest,
      newBestTime: time > 0 && (prevTime === 0 || time < prevTime),
      bestScore: m.bestScore, stars: m.stars
    };
  }

  // XP -> level. Returns { levelsGained }. Level never decreases.
  function addXp(amount) {
    const d = D(), before = d.level;
    d.xp += Math.max(0, Math.floor(amount));
    while (d.level < MAX_LEVEL && d.xp >= xpForLevel(d.level)) { d.xp -= xpForLevel(d.level); d.level++; }
    if (d.level >= MAX_LEVEL) d.xp = Math.min(d.xp, xpForLevel(MAX_LEVEL) - 1);
    return { levelsGained: d.level - before };
  }
  const xpProgress = () => ({ level: D().level, xp: D().xp, need: xpForLevel(D().level) });

  return { isUnlocked, isCompleted, getStars, getBest, totalStars, campaignComplete, nextAvailable, recordCompletion, addXp, xpProgress };
}

