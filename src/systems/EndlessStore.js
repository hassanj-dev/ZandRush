// EndlessStore.js - best score / best distance for Endless Drive, kept in save.endless. Pure over saveSys (no DOM, no THREE).
export function createEndlessStore({ saveSys }) {
  const E = () => {
    const d = saveSys.data;
    if (!d.endless || typeof d.endless !== 'object') d.endless = { bestScore: 0, bestDistance: 0 };
    if (!Number.isFinite(d.endless.bestScore)) d.endless.bestScore = 0;
    if (!Number.isFinite(d.endless.bestDistance)) d.endless.bestDistance = 0;
    return d.endless;
  };
  const whole = v => Math.max(0, Math.floor(Number.isFinite(v) ? v : 0));
  return {
    get: () => ({ bestScore: E().bestScore, bestDistance: E().bestDistance }),
    // Bests only ever go up. Returns what changed, plus the bests after this run.
    record({ score, distance }) {
      const e = E(), s = whole(score), m = whole(distance);
      const newBestScore = s > e.bestScore, newBestDistance = m > e.bestDistance;
      if (newBestScore) e.bestScore = s;
      if (newBestDistance) e.bestDistance = m;
      saveSys.save();
      return { newBestScore, newBestDistance, bestScore: e.bestScore, bestDistance: e.bestDistance };
    }
  };
}

