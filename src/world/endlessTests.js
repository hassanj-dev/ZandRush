// endlessTests.js - run with: node src/world/endlessTests.js   (Phase 11: Endless Drive logic, store, results view)
import { ENDLESS, ENDLESS_ID, ENDLESS_LEVEL, endlessRamp, endlessCruise, endlessDifficulty, endlessBonus, minRowGap, baseGap, trafficLockLength, createPlanner } from './endlessLogic.js';
import { createEndlessStore } from '../systems/EndlessStore.js';
import { endlessResultView } from '../ui/endlessResultLogic.js';
import { createLevelManager, validateLevel } from '../campaign/LevelManager.js';
import { objectiveInfo } from '../ui/hudLogic.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const mulberry = a => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- level data ----
ok('endless level passes the normal level validator', validateLevel(ENDLESS_LEVEL).length === 0 && ENDLESS_LEVEL.id === ENDLESS_ID && ENDLESS_LEVEL.endless === true);
{ const lm = createLevelManager([ENDLESS_LEVEL]), l = lm.load(ENDLESS_ID);
  ok('builds: huge length, NO sea zones (single ground mesh)', lm.problems.length === 0 && l.length === 3 * 480 * 120 && l.seaZones.length === 0);
  ok('biomes cycle desert / green / jungle', lm.biomeAt(100) === 'desert' && lm.biomeAt(600) === 'green' && lm.biomeAt(1000) === 'jungle' && lm.biomeAt(1500) === 'desert' && !lm.onBridge(5000)); }
ok('level id does not collide with campaign ids 1..5', ENDLESS_ID > 5);

// ---- ramp / cruise ----
ok('ramp: 0 at start, 1 at rampDistance and beyond, monotonic', endlessRamp(0) === 0 && endlessRamp(ENDLESS.rampDistance) === 1 && endlessRamp(1e9) === 1 && (() => { let p = -1; for (let d = 0; d <= 7000; d += 50) { const r = endlessRamp(d); if (r < p) return false; p = r; } return true; })());
ok('ramp ignores junk input', endlessRamp(-50) === 0 && endlessRamp(NaN) === 0 && endlessRamp(undefined) === 0);
ok('cruise rises from 19 to 26 m/s by default and respects vehicle top speed', endlessCruise(0) === 19 && endlessCruise(1e6) === 26 && endlessCruise(3000) > 19 && endlessCruise(3000) < 26 && endlessCruise(1e6, 45) === 45);
ok('max blocked lanes grows 1 -> 3, never 4', endlessDifficulty(0).maxBlocked === 1 && endlessDifficulty(3000).maxBlocked === 2 && endlessDifficulty(1e6).maxBlocked === 3);
ok('weights stay positive over the whole ramp', [0, 1000, 3000, 6000, 1e6].every(d => Object.values(endlessDifficulty(d).weights).every(w => w > 0)));
ok('traffic + obstacles rise and coins reduce later', endlessDifficulty(1e6).weights.traffic > endlessDifficulty(0).weights.traffic && endlessDifficulty(1e6).weights.obstacle > endlessDifficulty(0).weights.obstacle && endlessDifficulty(1e6).weights.coins < endlessDifficulty(0).weights.coins);
ok('endless obstacle share stays below one third for a clearer road', [0, 3000, 1e6].every(d => { const w = endlessDifficulty(d).weights, sum = Object.values(w).reduce((a, b) => a + b, 0); return w.obstacle / sum < 0.32; }));
ok('reward: 2 coins / 100 m, capped, never negative', endlessBonus(99) === 0 && endlessBonus(100) === 2 && endlessBonus(1234) === 24 && endlessBonus(1e9) === ENDLESS.rewardCap && endlessBonus(-5) === 0 && endlessBonus(NaN) === 0);

// ---- reaction gap ----
ok('gap grows with speed and with lanes to change', minRowGap(30, 0) > minRowGap(19, 0) && minRowGap(19, 1) > minRowGap(19, 0));
ok('gap is at least ~0.55 s of travel + pad (19 m/s, no shift = 14.45 m)', Math.abs(minRowGap(19, 0) - 14.45) < 1e-9);
ok('base gap shrinks with ramp (original 11..17 m at ramp 0)', baseGap(1, 0.5) < baseGap(0, 0.5) && baseGap(0, 0) === 11 && baseGap(0, 1) === 17);
ok('traffic lock covers the meeting point: v=19 vs 12 m/s from 130 m', trafficLockLength(130, 19) > 12 * 130 / 7);

// ---- planner invariants over many seeds / speeds ----
function simulate(seed, speedMul) {
  const rnd = mulberry(seed), pl = createPlanner({ rnd }), bad = [], cars = [], blocks = [];
  let z = 45, prev = null, counts = { none: 0, coins: 0, pickup: 0, obstacle: 0, traffic: 0 };
  for (let i = 0; i < 4000; i++) {
    const speed = Math.max(19, endlessCruise(z)) * speedMul, D = 100 + rnd() * 30, pz = z - D;
    const row = pl.next(z, { pz, speed }), s = pl.state();
    counts[row.kind]++;
    if (!(row.gap > 0)) bad.push('gap <= 0');
    if (row.kind === 'obstacle' || row.kind === 'traffic') {
      if (row.lanes.includes(row.open)) bad.push('open lane blocked @' + z);
      if (new Set(row.lanes).size !== row.lanes.length) bad.push('duplicate lanes');
      if (row.lanes.length < 1 || row.lanes.length > 3) bad.push('blocked count ' + row.lanes.length);
      if (row.lanes.some(l => l < 0 || l > 3) || row.open < 0 || row.open > 3) bad.push('lane out of range');
      if (s.locks.some(l => l.lane === row.open)) bad.push('open lane reserved by traffic @' + z);
      if (new Set(s.locks.map(l => l.lane)).size > ENDLESS.maxLocks) bad.push('too many reserved lanes');
      if (prev) {
        const shift = Math.abs(row.open - prev.open);
        if (shift > 1) bad.push('open lane jumped ' + shift);
        if (z - prev.z < minRowGap(speed, shift) - 1e-6) bad.push(`reaction gap ${(z - prev.z).toFixed(1)} < ${minRowGap(speed, shift).toFixed(1)}`);
      }
      prev = { z, open: row.open };
      blocks.push({ z, open: row.open });
      if (row.kind === 'traffic') row.lanes.forEach((l, k) => [6, 9, 12].forEach(vz => cars.push({ lane: l, z0: z + 3 * k, vz, pz, speed })));
    }
    z += row.gap;
  }
  // safety of the traffic lock: the player (constant planned speed) never meets a moving car in a later row's open lane
  for (const c of cars) for (const b of blocks) {
    if (b.z <= c.z0 || b.open !== c.lane) continue;
    const carZ = c.z0 + c.vz * (b.z - c.pz) / c.speed;
    if (Math.abs(carZ - b.z) < 3.5) { bad.push('traffic car meets open lane @' + b.z.toFixed(0)); break; }
  }
  return { bad, counts, blocks: blocks.length };
}
{ let all = [], tot = { none: 0, coins: 0, pickup: 0, obstacle: 0, traffic: 0 };
  for (let seed = 1; seed <= 40; seed++) for (const sm of [1, 1.3]) { const r = simulate(seed, sm); all.push(...r.bad); for (const k in tot) tot[k] += r.counts[k]; }
  ok('open lane never blocked, reachable (<= 1 lane/row), reaction gap kept, no traffic in the open lane (80 runs x 4000 rows)', all.length === 0);
  if (all.length) console.log('  first problems:', all.slice(0, 5));
  ok('every row kind actually occurs', Object.values(tot).every(n => n > 0));
  ok('blocking rows are common enough to be a real game', (tot.obstacle + tot.traffic) / Object.values(tot).reduce((a, b) => a + b, 0) > 0.25); }
{ const pl = createPlanner({ rnd: mulberry(7) });
  for (let z = 45; z < 4000; z += 15) pl.next(z, { pz: z - 130, speed: 25 });
  const before = pl.state();
  pl.next(45, { pz: 0, speed: 19 });
  const after = pl.state();
  ok('planner resets itself when a new run starts again near z = 45', before.lastBlockZ > 1000 && after.lastBlockZ < 100 && after.locks.length <= 2); }
{ const pl = createPlanner({ rnd: mulberry(3) }), rows = []; let z = 45;
  for (let i = 0; i < 40; i++) { const r = pl.next(z, { pz: z - 130, speed: 19 }); rows.push(r); z += r.gap; }
  ok('start of a run (ramp 0) blocks at most 1 lane per row', rows.every(r => r.lanes.length <= 1)); }
{ const pl = createPlanner({ rnd: mulberry(11) }); let z = 45, max = 0;
  for (let i = 0; i < 3000; i++) { const r = pl.next(z, { pz: z - 130, speed: 30 }); max = Math.max(max, r.lanes.length); z += r.gap; }
  ok('late game does block 2-3 lanes, but never all 4', max >= 2 && max <= 3); }
ok('planner works with no ctx at all', (() => { const pl = createPlanner({ rnd: mulberry(1) }); const r = pl.next(45); return typeof r.kind === 'string' && r.gap > 0; })());

// ---- store ----
const mkSave = d => ({ data: d, n: 0, save() { this.n++; return true; } });
{ const s = mkSave({ endless: { bestScore: 100, bestDistance: 500 } }), st = createEndlessStore({ saveSys: s });
  let r = st.record({ score: 300, distance: 400 });
  ok('score record only: distance best kept', r.newBestScore && !r.newBestDistance && r.bestScore === 300 && r.bestDistance === 500);
  r = st.record({ score: 10, distance: 900.7 });
  ok('distance record only, floored; score best kept', !r.newBestScore && r.newBestDistance && r.bestDistance === 900 && r.bestScore === 300);
  r = st.record({ score: 300, distance: 900 });
  ok('equal is not a record; bests never go down', !r.newBestScore && !r.newBestDistance && st.get().bestScore === 300 && st.get().bestDistance === 900);
  ok('every record() saves', s.n === 3); }
{ const s = mkSave({}), st = createEndlessStore({ saveSys: s });
  ok('missing endless block is created', st.record({ score: 5, distance: 20 }).newBestScore && s.data.endless.bestDistance === 20); }
{ const s = mkSave({ endless: { bestScore: 'x', bestDistance: null } }), st = createEndlessStore({ saveSys: s });
  ok('corrupt bests are treated as 0', st.get().bestScore === 0 && st.record({ score: NaN, distance: -4 }).newBestScore === false && st.get().bestDistance === 0); }
{ const s = mkSave({ endless: { bestScore: 4200, bestDistance: 0 } }), st = createEndlessStore({ saveSys: s });
  ok('migrated legacy best score is respected', !st.record({ score: 4000, distance: 100 }).newBestScore && st.record({ score: 4300, distance: 100 }).newBestScore); }

// ---- results view ----
{ const v = endlessResultView({ score: 12345.6, closeCalls: 7, coins: 31, time: 125, driftDistance: 88.4,
    payout: { coins: 77 }, endless: { distance: 2468.9, bonus: 48, records: { newBestDistance: true, newBestScore: false, bestDistance: 2468, bestScore: 20000 } } });
  const row = l => (v.rows.find(r => r.label === l) || {}).value;
  ok('view: distance headline floored + grouped', v.distanceText === '2,468 m' && v.distance === 2468);
  ok('view: rows formatted', row('Score') === '12,346' && row('Time') === '2:05' && row('Close calls') === '7' && row('Coins collected') === '31' && row('Drift') === '88 m');
  ok('view: bests + record badges', row('Best distance') === '2,468 m' && row('Best score') === '20,000' && v.records.join() === 'New best distance');
  ok('view: reward with distance bonus', v.reward.coins === 77 && v.reward.bonus === 48); }
{ const v = endlessResultView(null);
  ok('view: null result never throws / prints NaN', v.distanceText === '0 m' && v.reward === null && !/NaN|undefined/.test(JSON.stringify(v))); }
ok('view: both records can show', endlessResultView({ endless: { distance: 1, records: { newBestDistance: true, newBestScore: true } } }).records.length === 2);

// ---- HUD objective (needs the one-line hudLogic patch from apply11) ----
ok('hud objective shows distance for endless', (() => { const o = objectiveInfo({ endless: true, length: 172800, targetCoins: 0 }, { pz: 1234.7, coins: 0 }); return o.label === 'Endless Drive' && o.value === '1234 m' && o.coinsDone === false; })());
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);


