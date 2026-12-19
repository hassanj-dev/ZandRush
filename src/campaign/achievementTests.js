// achievementTests.js - run with: node src/campaign/achievementTests.js   (Phase 10: achievements + daily challenges)
import { ACHIEVEMENTS } from '../config/achievements.js';
import { CHALLENGE_POOL, DAILY_COUNT } from '../config/challenges.js';
import { runDeltas, applyRun, evaluate, viewModel } from './achievementLogic.js';
import { createAchievements } from './AchievementSystem.js';
import { dayKey, dailySet, runStats, evaluateRun } from './challengeLogic.js';
import { createChallenges } from './ChallengeSystem.js';
import { createSaveSystem } from '../systems/SaveSystem.js';
import { hasIcon } from '../ui/icons.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; };
const win = (o = {}) => ({ won: true, perfect: false, coins: 0, hits: 1, heartsLost: 1, closeCalls: 0, driftDistance: 0, boostTime: 0, time: 60, hearts: 2, maxHearts: 3, length: 960, biomes: ['desert'], ...o });
const lose = (o = {}) => win({ won: false, hearts: 0, heartsLost: 3, hits: 3, ...o });
function setup({ storage = mem(), done = [], campaign = false } = {}) {
  const saveSys = createSaveSystem(storage); saveSys.load();
  const earned = []; const rewards = { earn: a => { earned.push(a); saveSys.data.wallet += a; } };
  const progress = { isCompleted: id => done.includes(id), campaignComplete: () => campaign };
  const shown = []; const ach = createAchievements({ saveSys, rewards, progress, levelIds: [1, 2, 3, 4, 5], onUnlock: l => shown.push(l) });
  return { storage, saveSys, rewards, earned, shown, ach, progress };
}

// ---- tables ----
ok('9 achievements, unique ids, valid targets / rewards', ACHIEVEMENTS.length === 9 && new Set(ACHIEVEMENTS.map(a => a.id)).size === 9 && ACHIEVEMENTS.every(a => a.target > 0 && a.reward > 0 && a.name && a.desc));
ok('the nine requested names exist', ['First Delivery', 'Perfect Driver', 'Coin Collector', 'Nitro Master', 'Drift Master', 'Risk Taker', 'Jungle Explorer', 'Ocean Explorer', 'Campaign Complete'].every(n => ACHIEVEMENTS.some(a => a.name === n)));
ok('every achievement icon exists in the sprite', ACHIEVEMENTS.every(a => hasIcon(a.icon)));
ok('challenge pool covers the six requested kinds', CHALLENGE_POOL.length === 6 && ['coins', 'hits', 'heartsMissing', 'avgSpeed', 'closeCalls', 'driftDistance'].every(s => CHALLENGE_POOL.some(c => c.rule.stat === s)) && CHALLENGE_POOL.find(c => c.rule.stat === 'closeCalls').rule.min === 5 && CHALLENGE_POOL.find(c => c.rule.stat === 'coins').rule.min === 25);
ok('pool ids unique, daily count 3 fits the pool', new Set(CHALLENGE_POOL.map(c => c.id)).size === 6 && DAILY_COUNT === 3);

// ---- counter logic ----
{ const d = runDeltas(win({ perfect: true, coins: 12, boostTime: 7.5, driftDistance: 30, closeCalls: 4, biomes: ['desert', 'jungle', 'sea'] }));
  ok('win delta: mission, perfect, biomes, numbers', d.missionsCompleted === 1 && d.perfectRuns === 1 && d.jungleDeliveries === 1 && d.oceanDeliveries === 1 && d.coinsCollected === 12 && d.boostSeconds === 7.5 && d.driftMeters === 30 && d.closeCalls === 4 && d.runsPlayed === 1);
  const l = runDeltas(lose({ coins: 9, driftDistance: 50, closeCalls: 2, perfect: true, biomes: ['jungle', 'sea'] }));
  ok('failed run: no mission / perfect / biome credit, but coins + drift + close calls count', l.missionsCompleted === 0 && l.perfectRuns === 0 && l.jungleDeliveries === 0 && l.oceanDeliveries === 0 && l.coinsCollected === 9 && l.driftMeters === 50 && l.closeCalls === 2); }
ok('junk run values are ignored', (() => { const d = runDeltas({ won: true, coins: NaN, closeCalls: -4, driftDistance: 'x', boostTime: Infinity, biomes: 'jungle' }); return d.coinsCollected === 0 && d.closeCalls === 0 && d.driftMeters === 0 && d.boostSeconds === 0 && d.jungleDeliveries === 0; })());
ok('null run does not throw', runDeltas(null).missionsCompleted === 0 && applyRun(undefined, undefined).runsPlayed === 1);
{ const c = { coinsCollected: 10 }, o = applyRun(c, win({ coins: 5 }));
  ok('applyRun adds, never mutates the input', o.coinsCollected === 15 && c.coinsCollected === 10 && o.missionsCompleted === 1); }
ok('corrupt saved counter is treated as 0', applyRun({ coinsCollected: 'abc', closeCalls: -5 }, win({ coins: 3, closeCalls: 1 })).coinsCollected === 3 && applyRun({ closeCalls: -5 }, win({ closeCalls: 1 })).closeCalls === 1);
ok('evaluate: threshold, excludes already-unlocked', evaluate(ACHIEVEMENTS, { missionsCompleted: 1 }, {}).map(a => a.id).join() === 'first_delivery' && evaluate(ACHIEVEMENTS, { missionsCompleted: 1 }, { first_delivery: {} }).length === 0 && evaluate(ACHIEVEMENTS, {}, {}).length === 0);
ok('viewModel: progress capped, frac, unlocked', (() => { const a = ACHIEVEMENTS.find(x => x.id === 'coin_collector'); const v = viewModel(a, { coinsCollected: 125 }, {}); const u = viewModel(a, { coinsCollected: 9999 }, { coin_collector: { unlockedAt: 5 } }); return v.progress === 125 && v.frac === 0.25 && !v.unlocked && u.unlocked && u.frac === 1 && u.progress === 500 && u.unlockedAt === 5; })());

// ---- AchievementSystem ----
{ const s = setup(), r = s.ach.recordRun(win());
  ok('first win unlocks First Delivery, pays 50, reports it', r.unlocked.length === 1 && r.unlocked[0].id === 'first_delivery' && r.coins === 50 && s.earned.join() === '50' && s.shown.length === 1 && s.shown[0][0].name === 'First Delivery');
  const r2 = s.ach.recordRun(win());
  ok('second win does not pay or toast again', r2.unlocked.length === 0 && s.earned.length === 1 && s.shown.length === 1);
  const s2 = setup({ storage: s.storage });
  ok('unlock + counters survive a reload (real SaveSystem)', !!s2.saveSys.data.achievements.first_delivery && s2.saveSys.data.counters.missionsCompleted === 2 && s2.saveSys.data.wallet === 50);
  ok('a reloaded save does not re-unlock or re-pay', s2.ach.check().length === 0 && s2.earned.length === 0 && s2.ach.recordRun(win()).unlocked.length === 0); }
{ const s = setup(); const r = s.ach.recordRun(lose({ coins: 20 }));
  ok('a failed run unlocks nothing but still counts coins', r.unlocked.length === 0 && s.saveSys.data.counters.coinsCollected === 20 && !s.saveSys.data.counters.missionsCompleted); }
{ const s = setup(); let n = 0;
  for (let i = 0; i < 4; i++) n += s.ach.recordRun(lose({ coins: 100 })).unlocked.length;
  ok('Coin Collector: not before 500', n === 0 && !s.saveSys.data.achievements.coin_collector);
  const r = s.ach.recordRun(lose({ coins: 100 }));
  ok('Coin Collector unlocks at exactly 500 (cumulative over runs)', r.unlocked.map(x => x.id).join() === 'coin_collector'); }
{ const s = setup(); s.ach.recordRun(win({ boostTime: 119 })); const a = s.saveSys.data.achievements.nitro_master;
  const r = s.ach.recordRun(win({ boostTime: 1.5 }));
  ok('Nitro Master unlocks past 120 s of boost, not before', !a && r.unlocked.some(x => x.id === 'nitro_master')); }
{ const s = setup(); s.ach.recordRun(win({ driftDistance: 1999 })); const r1 = s.saveSys.data.achievements.drift_master; const r = s.ach.recordRun(lose({ driftDistance: 5 }));
  ok('Drift Master counts drift even from a failed run', !r1 && r.unlocked.some(x => x.id === 'drift_master')); }
{ const s = setup(); s.ach.recordRun(win({ closeCalls: 99 })); ok('Risk Taker waits for 100', !s.saveSys.data.achievements.risk_taker); ok('...and unlocks at 100', s.ach.recordRun(lose({ closeCalls: 1 })).unlocked.some(x => x.id === 'risk_taker')); }
{ const s = setup();
  s.ach.recordRun(win({ perfect: true })); s.ach.recordRun(win({ perfect: true }));
  ok('Perfect Driver needs 3 perfect deliveries', !s.saveSys.data.achievements.perfect_driver);
  s.ach.recordRun(win({ perfect: false }));
  ok('a damaged win does not count as perfect', !s.saveSys.data.achievements.perfect_driver);
  ok('third perfect win unlocks it', s.ach.recordRun(win({ perfect: true })).unlocked.some(x => x.id === 'perfect_driver')); }
{ const s = setup();
  ok('jungle failed run: nothing', s.ach.recordRun(lose({ biomes: ['jungle'] })).unlocked.length === 0);
  ok('jungle delivery unlocks Jungle Explorer only', s.ach.recordRun(win({ biomes: ['jungle'] })).unlocked.map(x => x.id).sort().join() === 'first_delivery,jungle_explorer');
  ok('sea delivery unlocks Ocean Explorer', s.ach.recordRun(win({ biomes: ['desert', 'sea', 'desert'] })).unlocked.map(x => x.id).join() === 'ocean_explorer'); }
{ const s = setup({ done: [1, 2, 3, 4, 5], campaign: true }); const r = s.ach.recordRun(win());
  ok('Campaign Complete comes from ProgressManager', r.unlocked.some(x => x.id === 'campaign_complete') && s.saveSys.data.counters.campaignComplete === 1); }
{ const s = setup({ done: [1, 2] });
  ok('retro-unlock from an existing save is silent (no toast) but saved + paid', s.ach.check({ silent: true }).map(x => x.id).join() === 'first_delivery' && s.shown.length === 0 && s.earned.join() === '50' && s.saveSys.data.counters.missionsCompleted === 2); }
{ const s = setup(), l = s.ach.list();
  ok('list(): 9 rows with progress fractions', l.length === 9 && l.every(x => x.frac === 0 && !x.unlocked) && s.ach.unlockedCount() === 0);
  s.ach.recordRun(win({ coins: 50 })); const v = s.ach.list().find(x => x.id === 'coin_collector');
  ok('list(): progress follows counters', v.progress === 50 && Math.abs(v.frac - 0.1) < 1e-9 && s.ach.list().find(x => x.id === 'first_delivery').unlocked && s.ach.unlockedCount() === 1); }
{ const s = setup(); const r = s.ach.add('closeCalls', 100);
  ok('dev add() unlocks through the same path', r.some(x => x.id === 'risk_taker') && s.shown.length === 1); }
{ const saveSys = createSaveSystem(mem()); saveSys.load(); const a = createAchievements({ saveSys, rewards: { earn() {} }, onUnlock: () => { throw new Error('toast broke'); } });
  ok('a throwing toast never breaks the run or the save', a.recordRun(win()).unlocked.length === 1 && !!saveSys.data.achievements.first_delivery); }
ok('bad input is ignored', setup().ach.recordRun(null).unlocked.length === 0 && setup().ach.recordRun('x').coins === 0);
{ const saveSys = createSaveSystem(mem()); saveSys.load(); saveSys.data.counters = null; saveSys.data.achievements = null;
  ok('null counters in memory are repaired, not fatal', createAchievements({ saveSys, rewards: { earn() {} } }).recordRun(win()).unlocked.length === 1); }

// ---- challenge logic ----
const noon = (y, m, d, h = 12) => new Date(y, m - 1, d, h, 0, 0);
ok('dayKey: local YYYY-MM-DD, accepts Date or ms', dayKey(noon(2026, 12, 19)) === '2026-12-19' && dayKey(noon(2026, 1, 5).getTime()) === '2026-01-05' && dayKey(noon(2026, 12, 19, 0)) === '2026-12-19' && dayKey(noon(2026, 12, 19, 23)) === '2026-12-19');
ok('dayKey: next local day differs, bad date is safe', dayKey(noon(2026, 12, 20)) !== dayKey(noon(2026, 12, 19)) && dayKey('nope') === 'unknown' && dayKey(NaN) === 'unknown');
{ const a = dailySet('2026-12-19', CHALLENGE_POOL, 3), b = dailySet('2026-12-19', CHALLENGE_POOL, 3);
  ok('daily set: deterministic for a day, 3 distinct pool entries', a.map(c => c.id).join() === b.map(c => c.id).join() && a.length === 3 && new Set(a.map(c => c.id)).size === 3 && a.every(c => CHALLENGE_POOL.includes(c))); }
{ const keys = [], sets = [];
  for (let i = 0; i < 60; i++) { const k = dayKey(noon(2026, 12, 1 + i)); keys.push(k); sets.push(dailySet(k, CHALLENGE_POOL, 3).map(c => c.id).join('|')); }
  const sorted = sets.map(s => s.split('|').sort().join('|'));
  ok('daily set really changes: >= 12 different sets over 60 days', new Set(sets).size >= 12);
  ok('daily set changes between most adjacent days (>= 85%)', sets.filter((s, i) => i && s !== sets[i - 1]).length >= 0.85 * 59);
  ok('as unordered sets it still varies (>= 8 different)', new Set(sorted).size >= 8);
  ok('every pool challenge shows up within 60 days', CHALLENGE_POOL.every(c => sets.some(s => s.split('|').includes(c.id)))); }
ok('dailySet count is clamped to the pool', dailySet('k', CHALLENGE_POOL.slice(0, 2), 3).length === 2 && dailySet('k', CHALLENGE_POOL, 0).length === 0 && dailySet('k', [], 3).length === 0);
{ const P = Object.fromEntries(CHALLENGE_POOL.map(c => [c.id, c])), ev = (id, r) => evaluateRun(P[id], r);
  ok('coins25: >= 25 even on a failed run, 24 fails', ev('coins25', lose({ coins: 25 })) && !ev('coins25', win({ coins: 24 })));
  ok('no_hits: needs a win and zero hits', ev('no_hits', win({ hits: 0 })) && !ev('no_hits', win({ hits: 1 })) && !ev('no_hits', lose({ hits: 0 })));
  ok('full_hearts: all hearts at the finish (repair counts), a missing heart fails', ev('full_hearts', win({ hearts: 3, maxHearts: 3, heartsLost: 1 })) && !ev('full_hearts', win({ hearts: 2, maxHearts: 3 })) && !ev('full_hearts', lose({ hearts: 3, maxHearts: 3 })));
  ok('full_hearts falls back to heartsLost without hearts info', ev('full_hearts', { won: true, heartsLost: 0 }) && !ev('full_hearts', { won: true, heartsLost: 1 }));
  ok('speed_run: 960 m in 40 s = 24 m/s passes, 41 s fails, time 0 fails', ev('speed_run', win({ length: 960, time: 40 })) && !ev('speed_run', win({ length: 960, time: 41 })) && !ev('speed_run', win({ time: 0 })) && !ev('speed_run', lose({ length: 960, time: 30 })));
  ok('close5: 5 passes, 4 fails, failed run counts', ev('close5', lose({ closeCalls: 5 })) && !ev('close5', win({ closeCalls: 4 })));
  ok('drift150: 150 passes, 149 fails', ev('drift150', win({ driftDistance: 150 })) && !ev('drift150', win({ driftDistance: 149.9 })));
  ok('empty / null run never satisfies anything', CHALLENGE_POOL.every(c => !evaluateRun(c, null)) && runStats(undefined).coins === 0 && CHALLENGE_POOL.filter(c => evaluateRun(c, {})).every(c => c.rule.max === 0)); }

// ---- ChallengeSystem ----
function csetup({ pool = CHALLENGE_POOL, count = 3, start = noon(2026, 12, 19), storage = mem() } = {}) {
  const saveSys = createSaveSystem(storage); saveSys.load();
  let t = start.getTime(); const earned = [], done = [];
  const rewards = { earn: a => { earned.push(a); saveSys.data.wallet += a; } };
  const ch = createChallenges({ saveSys, rewards, pool, count, now: () => t, onComplete: l => done.push(l) });
  return { saveSys, ch, earned, done, storage, setTime: d => { t = d.getTime(); } };
}
const coinsOnly = CHALLENGE_POOL.filter(c => c.id === 'coins25'), twoPool = CHALLENGE_POOL.filter(c => c.id === 'coins25' || c.id === 'close5');
{ const c = csetup(), t = c.ch.today();
  ok('today(): 3 unclaimed items with reward, title, desc', t.items.length === 3 && t.day === '2026-12-19' && t.items.every(i => !i.claimed && i.reward > 0 && i.title && i.desc) && !t.allDone); }
{ const c = csetup({ pool: coinsOnly, count: 1 }), r = c.ch.recordRun(win({ coins: 30 }));
  ok('completing a challenge pays it and reports it', r.completed.length === 1 && r.coins === 40 && c.earned.join() === '40' && c.done.length === 1 && c.done[0][0].id === 'coins25');
  ok('it shows as claimed in today()', c.ch.today().items[0].claimed && c.ch.today().allDone);
  const r2 = c.ch.recordRun(win({ coins: 40 }));
  ok('a second qualifying run the same day pays nothing (claim once)', r2.completed.length === 0 && c.earned.length === 1 && c.done.length === 1);
  const c2 = csetup({ pool: coinsOnly, count: 1, storage: c.storage });
  ok('claimed state survives a reload (real SaveSystem), no double pay', c2.ch.today().items[0].claimed && c2.ch.recordRun(win({ coins: 99 })).completed.length === 0 && c2.earned.length === 0 && c2.saveSys.data.wallet === 40);
  c2.setTime(noon(2026, 12, 20));
  ok('next day: claimed list resets and it can be earned again', !c2.ch.today().items[0].claimed && c2.ch.recordRun(win({ coins: 25 })).completed.length === 1 && c2.earned.join() === '40'); }
{ const c = csetup({ pool: twoPool, count: 2 }), r = c.ch.recordRun(win({ coins: 25, closeCalls: 5 }));
  ok('one run can complete several challenges', r.completed.length === 2 && r.coins === 80 && c.done.length === 1 && c.done[0].length === 2);
  ok('allDone when every item is claimed', c.ch.today().allDone); }
{ const c = csetup({ pool: coinsOnly, count: 1 }); const r = c.ch.recordRun(win({ coins: 3 }));
  ok('a run that does not qualify pays nothing', r.completed.length === 0 && c.earned.length === 0 && c.done.length === 0); }
{ const c = csetup({ pool: coinsOnly, count: 1 }); c.ch.today(); c.saveSys.data.challenges.claimed = ['old_id']; 
  ok('unknown ids in the saved claimed list are harmless', c.ch.recordRun(win({ coins: 25 })).completed.length === 1); }
{ const saveSys = createSaveSystem(mem()); saveSys.load(); saveSys.data.challenges = null;
  const ch = createChallenges({ saveSys, rewards: { earn() {} }, pool: coinsOnly, count: 1, now: () => Date.now() });
  ok('null challenges in memory are repaired', ch.today().items.length === 1 && ch.recordRun(win({ coins: 25 })).completed.length === 1); }
{ const saveSys = createSaveSystem(mem()); saveSys.load();
  const ch = createChallenges({ saveSys, rewards: { earn() {} }, pool: coinsOnly, count: 1, now: () => NaN, onComplete: () => { throw new Error('x'); } });
  ok('bad clock + throwing toast do not crash', ch.recordRun(win({ coins: 25 })).completed.length === 1 && ch.today().day === 'unknown'); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

