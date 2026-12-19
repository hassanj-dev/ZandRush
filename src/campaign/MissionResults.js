// MissionResults.js - star rules, grade and the results object the UI / RewardManager consume. Pure.
export function evaluateRule(rule, level, st) {
  switch (rule.type) {
    case 'coins': { const n = rule.value ?? level.targetCoins; return { ok: st.coins >= n, label: `Collect ${n} coins`, progress: `${st.coins}/${n}` }; }
    case 'maxHits': { const n = rule.value; return { ok: st.hits <= n, label: n === 0 ? 'No damage' : `At most ${n} hit${n === 1 ? '' : 's'}`, progress: `${st.hits} hit${st.hits === 1 ? '' : 's'}` }; }
    case 'time': return { ok: st.time <= rule.value, label: `Finish within ${rule.value}s`, progress: `${Math.round(st.time)}s` };
    case 'closeCalls': return { ok: st.closeCalls >= rule.value, label: `${rule.value} close calls`, progress: `${st.closeCalls}/${rule.value}` };
    default: return { ok: false, label: 'Complete the mission', progress: '' };
  }
}

// Star 1 = delivered. A failed run earns no stars at all.
export function evaluateStars(level, st, won) {
  const rules = level.stars.map((r, i) => {
    const e = i === 0 ? { ok: won, label: 'Deliver the cargo', progress: won ? 'done' : 'not delivered' } : evaluateRule(r, level, st);
    return { label: e.label, progress: e.progress, earned: won && e.ok };
  });
  return { stars: rules.filter(r => r.earned).length, rules };
}
export function gradeFor(won, stars, hits) {
  if (!won) return 'D';
  return stars >= 3 ? (hits === 0 ? 'S' : 'A') : stars === 2 ? 'B' : 'C';
}

// opts: { level, won, stats (tracker snapshot), score, reason }
export function buildResults({ level, won, stats, score, reason }) {
  const ev = evaluateStars(level, stats, won);
  const perfect = won && stats.hits === 0;                      // shield-blocked hits never damage the cargo
  return {
    missionId: level.id, name: level.name, won, reason: reason || (won ? 'finished' : 'destroyed'),
    stars: ev.stars, starRules: ev.rules, grade: gradeFor(won, ev.stars, stats.hits), perfect,
    score: Math.floor(score), coins: stats.coins, targetCoins: level.targetCoins,
    hits: stats.hits, heartsLost: stats.heartsLost, shieldBlocks: stats.shieldBlocks, closeCalls: stats.closeCalls,
    driftDistance: Math.round(stats.driftDistance), maxCombo: stats.maxCombo, time: +stats.time.toFixed(1),
    cargo: Math.round(Math.max(0, Math.min(100, 100 - stats.heartsLost * (100 / level.maxHealth)))),
    missionReward: level.rewardCoins || 0, payout: null
  };
}
// Exactly what RewardManager.claim(token, result) expects.
export const claimInput = r => ({ won: r.won, runCoins: r.coins, stars: r.stars, score: r.score, time: r.time, grade: r.grade, perfect: r.perfect, missionReward: r.missionReward });

export const fmtTime = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export function summaryLines(r) {
  const L = [`Score: <b>${r.score}</b>`];
  if (r.won) L.push(`Stars: <b>${r.stars}/3</b> &nbsp; Grade: <b>${r.grade}</b>${r.perfect ? ' &nbsp; PERFECT' : ''}`, ...r.starRules.map(s => `${s.earned ? '\u2713' : '\u2717'} ${s.label}`));
  else L.push(`Cargo lost on ${r.name}`);
  L.push(`Coins: ${r.coins}/${r.targetCoins} &nbsp; Close calls: ${r.closeCalls}`, `Drift: ${r.driftDistance} m &nbsp; Time: ${fmtTime(r.time)}`, `Cargo: ${r.cargo}%`);
  if (r.payout) L.push(`Earned: <b>+${r.payout.coins}</b> coins, +${r.payout.xp} XP`);
  return L;
}

