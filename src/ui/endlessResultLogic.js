// endlessResultLogic.js - pure view-model for the Endless results screen (no DOM): testable in Node.
const num = v => (Number.isFinite(v) ? v : 0);
const fmt = n => Math.round(num(n)).toLocaleString('en-US');
const fmtTime = s => { const t = Math.max(0, Math.floor(num(s))); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

export function endlessResultView(res) {
  const r = res || {}, e = r.endless || {}, rec = e.records || {};
  const distance = Math.max(0, Math.floor(num(e.distance)));
  const rows = [
    { icon: 'trophy', label: 'Score', value: fmt(r.score) },
    { icon: 'bolt', label: 'Close calls', value: fmt(r.closeCalls) },
    { icon: 'coin', label: 'Coins collected', value: fmt(r.coins) },
    { icon: 'clock', label: 'Time', value: fmtTime(r.time) },
    { icon: 'gauge', label: 'Drift', value: fmt(r.driftDistance) + ' m' }
  ];
  if (Number.isFinite(rec.bestDistance)) rows.push({ icon: 'flag', label: 'Best distance', value: fmt(rec.bestDistance) + ' m' });
  if (Number.isFinite(rec.bestScore)) rows.push({ icon: 'star', label: 'Best score', value: fmt(rec.bestScore) });
  const records = [];
  if (rec.newBestDistance) records.push('New best distance');
  if (rec.newBestScore) records.push('New best score');
  const coins = r.payout && Number.isFinite(r.payout.coins) ? r.payout.coins : null;
  return { title: 'Run Over', distance, distanceText: fmt(distance) + ' m', rows, records,
    reward: coins === null ? null : { coins, bonus: num(e.bonus) }, reasonText: 'Your vehicle was wrecked.' };
}

