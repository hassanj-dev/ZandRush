// achievementScreenLogic.js - pure view helpers for the Achievements and Daily Challenges screens (no DOM, no THREE): testable in Node.
export const fmtNum = n => Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-US');

// "125 / 500", "34 / 120 s", or "Unlocked".
export function progressText(vm) {
  if (vm.unlocked) return 'Unlocked';
  return `${fmtNum(vm.progress)} / ${fmtNum(vm.target)}${vm.unit ? ' ' + vm.unit : ''}`;
}
export const progressPct = vm => Math.round(Math.max(0, Math.min(1, Number.isFinite(vm.frac) ? vm.frac : 0)) * 100);

export function summarize(list) {
  const total = list.length, unlocked = list.filter(v => v.unlocked).length;
  const coinsEarned = list.filter(v => v.unlocked).reduce((a, v) => a + (v.reward || 0), 0);
  const coinsLeft = list.filter(v => !v.unlocked).reduce((a, v) => a + (v.reward || 0), 0);
  return { total, unlocked, pct: total ? Math.round(unlocked / total * 100) : 0, coinsEarned, coinsLeft };
}
export function dailySummary(today) {
  const items = (today && today.items) || [], done = items.filter(i => i.claimed).length;
  return { total: items.length, done, coinsEarned: items.filter(i => i.claimed).reduce((a, i) => a + i.reward, 0), coinsLeft: items.filter(i => !i.claimed).reduce((a, i) => a + i.reward, 0), allDone: items.length > 0 && done === items.length };
}

// Milliseconds until the player's next LOCAL midnight (the moment the daily set changes). Always > 0.
export function msUntilNextDay(now) {
  const d = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(d.getTime())) return 0;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - d.getTime();
}
export function countdownText(ms) {
  if (!(ms > 0)) return 'Resets now';
  const m = Math.ceil(ms / 60000), h = Math.floor(m / 60), mm = m % 60;
  return h > 0 ? `Resets in ${h}h ${mm}m` : `Resets in ${mm}m`;
}
// 'YYYY-MM-DD' -> 'Saturday, Dec 19'. Anything unparseable -> ''.
export function dayLabel(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key));
  if (!m) return '';
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

