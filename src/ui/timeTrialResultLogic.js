import { formatTimeTrialTime } from '../world/timeTrialLogic.js';
const num = n => Number.isFinite(n) ? n : 0;
const fmt = n => Math.max(0, Math.floor(num(n))).toLocaleString('en-US');

export function timeTrialResultView(result) {
  const r = result || {}, t = r.timeTrial || {};
  const time = Math.max(0, num(t.time));
  const best = Math.max(0, num(t.bestTime));
  const won = !!r.won;
  const rows = [
    { icon: 'clock', label: 'Finish time', value: formatTimeTrialTime(time) },
    { icon: 'trophy', label: 'Personal best', value: best > 0 ? formatTimeTrialTime(best) : '—' },
    { icon: 'star', label: 'Score', value: fmt(r.score) },
    { icon: 'coin', label: 'Road coins', value: fmt(r.coins) }
  ];
  return {
    won,
    title: won ? 'Finish gate reached' : 'Run ended',
    reason: won ? (t.newBestTime ? 'New personal best!' : 'Nice run. Can you go faster?') : 'Your car was wrecked before reaching the finish gate.',
    rows,
    newBest: !!t.newBestTime,
    reward: Math.max(0, Math.floor(num(t.reward))),
    payout: r.payout && Number.isFinite(r.payout.coins) ? Math.max(0, Math.floor(r.payout.coins)) : 0
  };
}
