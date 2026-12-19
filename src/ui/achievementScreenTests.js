// achievementScreenTests.js - run with: node src/ui/achievementScreenTests.js
import { fmtNum, progressText, progressPct, summarize, dailySummary, msUntilNextDay, countdownText, dayLabel } from './achievementScreenLogic.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const vm = (o = {}) => ({ id: 'x', name: 'X', reward: 100, unit: '', target: 500, progress: 125, frac: 0.25, unlocked: false, ...o });

ok('fmtNum groups thousands, junk -> 0', fmtNum(2000) === '2,000' && fmtNum(NaN) === '0' && fmtNum(undefined) === '0' && fmtNum(12.6) === '13');
ok('progressText: plain, with unit, unlocked', progressText(vm()) === '125 / 500' && progressText(vm({ unit: 'm', target: 2000, progress: 34 })) === '34 / 2,000 m' && progressText(vm({ unlocked: true })) === 'Unlocked');
ok('progressPct rounds and clamps', progressPct(vm()) === 25 && progressPct(vm({ frac: 7 })) === 100 && progressPct(vm({ frac: -1 })) === 0 && progressPct(vm({ frac: NaN })) === 0);
{ const s = summarize([vm({ unlocked: true, reward: 50 }), vm({ reward: 150 }), vm({ reward: 200 })]);
  ok('summarize counts and coins', s.total === 3 && s.unlocked === 1 && s.pct === 33 && s.coinsEarned === 50 && s.coinsLeft === 350); }
ok('summarize empty list is safe', summarize([]).pct === 0 && summarize([]).total === 0);
{ const t = { items: [{ claimed: true, reward: 40 }, { claimed: false, reward: 60 }, { claimed: false, reward: 50 }] };
  const s = dailySummary(t);
  ok('dailySummary counts', s.total === 3 && s.done === 1 && s.coinsEarned === 40 && s.coinsLeft === 110 && !s.allDone);
  ok('dailySummary allDone', dailySummary({ items: [{ claimed: true, reward: 1 }] }).allDone && !dailySummary({ items: [] }).allDone && !dailySummary(null).allDone); }
const at = (h, mi = 0) => new Date(2026, 11, 19, h, mi, 0);
ok('msUntilNextDay: noon = 12 h (no DST in Dec)', msUntilNextDay(at(12)) === 12 * 3600e3);
ok('msUntilNextDay: 23:59 = 1 min, 00:00 = 24 h, always > 0', msUntilNextDay(at(23, 59)) === 60e3 && msUntilNextDay(at(0)) === 24 * 3600e3 && msUntilNextDay(at(23, 59)) > 0);
ok('msUntilNextDay: month / year rollover', msUntilNextDay(new Date(2026, 11, 31, 18, 0)) === 6 * 3600e3 && msUntilNextDay(new Date(2026, 1, 28, 18, 0)) === 6 * 3600e3);
ok('msUntilNextDay: accepts ms, bad input = 0', msUntilNextDay(at(12).getTime()) === 12 * 3600e3 && msUntilNextDay('nope') === 0 && msUntilNextDay(NaN) === 0);
ok('countdownText', countdownText(5 * 3600e3 + 12 * 60e3) === 'Resets in 5h 12m' && countdownText(59e3) === 'Resets in 1m' && countdownText(0) === 'Resets now' && countdownText(NaN) === 'Resets now' && countdownText(24 * 3600e3) === 'Resets in 24h 0m');
ok('dayLabel: valid is non-empty text, junk is empty', /Dec/.test(dayLabel('2026-12-19')) && dayLabel('unknown') === '' && dayLabel('') === '' && dayLabel(undefined) === '' && !/NaN|Invalid/.test(dayLabel('2026-12-19')));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

