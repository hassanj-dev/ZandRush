// missionTests.js - run with: node src/campaign/missionTests.js
import { comboMult, onCoin, COIN_STREAK, driftComboGain } from '../game/comboLogic.js';
import { createTracker } from './MissionTracker.js';
import { evaluateStars, gradeFor, buildResults, claimInput, summaryLines } from './MissionResults.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const lvl = { id: 1, name: 'T', targetCoins: 15, maxHealth: 3, rewardCoins: 100, stars: [{ type: 'complete' }, { type: 'coins' }, { type: 'maxHits', value: 1 }] };
const st = (o = {}) => ({ coins: 0, hits: 0, heartsLost: 0, shieldBlocks: 0, closeCalls: 0, driftDistance: 0, time: 60, maxCombo: 0, ...o });

// combo
ok('mult: x1 at 0..3, x2 at 4, capped x5', comboMult(0) === 1 && comboMult(3) === 1 && comboMult(4) === 2 && comboMult(16) === 5 && comboMult(999) === 5 && comboMult(-5) === 1);
ok('coin streak pays on every 5th coin, growing, capped', onCoin(3).bonus === 0 && onCoin(4).bonus === 20 && onCoin(9).bonus === 40 && onCoin(99).bonus === COIN_STREAK.maxBonus);
ok('drift combo gain 1..3', driftComboGain(8) === 1 && driftComboGain(45) === 2 && driftComboGain(500) === 3 && driftComboGain(-1) === 1);

// tracker
{ const t = createTracker();
  t.coin(); t.tick(1);
  ok('events before start() are ignored', t.snapshot().coins === 0 && t.snapshot().time === 0);
  t.start(); t.coin(); t.coin(); t.hit(1); t.hit(0); t.closeCall(); t.drift(12.5); t.drift(7.5); t.combo(6); t.combo(3); t.shield(); t.tick(0.5); t.tick(0.25);
  const s = t.snapshot();
  ok('counts', s.coins === 2 && s.hits === 2 && s.heartsLost === 1 && s.closeCalls === 1 && s.shieldBlocks === 1);
  ok('drift distance sums, max combo keeps the peak, time sums dt', s.driftDistance === 20 && s.maxCombo === 6 && s.time === 0.75);
  t.stop(); t.coin(); t.tick(5);
  ok('stop() freezes the run (no pause/finish leakage)', t.snapshot().coins === 2 && t.snapshot().time === 0.75);
  t.start(); ok('start() resets everything', t.snapshot().coins === 0 && t.snapshot().time === 0);
  const a = t.snapshot(); a.coins = 99; ok('snapshot is a copy', t.snapshot().coins === 0); }

// stars
ok('failed run: 0 stars even with everything met', evaluateStars(lvl, st({ coins: 99 }), false).stars === 0);
ok('delivered only = 1 star (2 hits, few coins)', evaluateStars(lvl, st({ hits: 2, coins: 3 }), true).stars === 1);
ok('coins rule met = 2 stars', evaluateStars(lvl, st({ coins: 15, hits: 2 }), true).stars === 2);
ok('all three', evaluateStars(lvl, st({ coins: 20, hits: 1 }), true).stars === 3);
ok('maxHits 0 means any hit loses the star', evaluateStars({ ...lvl, stars: [{ type: 'complete' }, { type: 'coins' }, { type: 'maxHits', value: 0 }] }, st({ coins: 20, hits: 1 }), true).stars === 2);
ok('time and closeCalls rules', (() => { const l = { ...lvl, stars: [{ type: 'complete' }, { type: 'time', value: 50 }, { type: 'closeCalls', value: 3 }] };
  return evaluateStars(l, st({ time: 49, closeCalls: 3 }), true).stars === 3 && evaluateStars(l, st({ time: 51, closeCalls: 2 }), true).stars === 1; })());
ok('rules carry label + progress for the UI', evaluateStars(lvl, st({ coins: 7 }), true).rules[1].progress === '7/15');
ok('grades', gradeFor(false, 0, 0) === 'D' && gradeFor(true, 1, 3) === 'C' && gradeFor(true, 2, 1) === 'B' && gradeFor(true, 3, 1) === 'A' && gradeFor(true, 3, 0) === 'S');

// results
{ const r = buildResults({ level: lvl, won: true, stats: st({ coins: 20, hits: 0, time: 61.234, driftDistance: 33.6 }), score: 1234.9 });
  ok('perfect win: 3 stars, S, perfect, cargo 100', r.stars === 3 && r.grade === 'S' && r.perfect && r.cargo === 100);
  ok('numbers rounded', r.score === 1234 && r.time === 61.2 && r.driftDistance === 34);
  const c = claimInput(r);
  ok('claim input matches RewardManager fields', c.won && c.runCoins === 20 && c.stars === 3 && c.grade === 'S' && c.perfect && c.missionReward === 100 && c.time === 61.2);
  ok('summary lines render (no payout yet)', summaryLines(r).length >= 5 && !summaryLines(r).some(l => l.startsWith('Earned')));
  r.payout = { coins: 250, xp: 120 }; ok('summary shows payout', summaryLines(r).some(l => l.includes('+250'))); }
{ const r = buildResults({ level: lvl, won: false, stats: st({ coins: 9, hits: 3, heartsLost: 3 }), score: 50 });
  ok('loss: 0 stars, D, not perfect, cargo 0, reason destroyed', r.stars === 0 && r.grade === 'D' && !r.perfect && r.cargo === 0 && r.reason === 'destroyed'); }
ok('shield-blocked hits keep the delivery perfect', buildResults({ level: lvl, won: true, stats: st({ shieldBlocks: 2 }), score: 1 }).perfect === true);
ok('cargo scales with hearts lost (1 of 3 -> 67%)', buildResults({ level: lvl, won: true, stats: st({ hits: 1, heartsLost: 1 }), score: 1 }).cargo === 67);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

