// screenTests.js - run with: node src/ui/screenTests.js
import { starCount, starFlags, nodeState, difficultyOf, starLabels, readStars, buildNodes, buildResultView, nextLevelId, fmtTime, gradeFor, reasonText, createScreenData } from './screenLogic.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LV = [1, 2, 3, 4, 5].map(i => ({ id: i, name: 'M' + i, segments: [{ biome: 'desert', length: 480 }, { biome: i > 3 ? 'sea' : 'green', length: 480 }], targetCoins: 10 * i, maxHealth: 3, weather: 'clear', rewardCoins: 50 * i, stars: ['Deliver', 'Collect coins', 'No hits'] }));

ok('starCount variants', starCount(2) === 2 && starCount(9) === 3 && starCount(-1) === 0 && starCount(NaN) === 0 && starCount([true, false, true]) === 2 && starCount([{ earned: true }, { done: true }]) === 2 && starCount({ count: 3 }) === 3 && starCount(null) === 0 && starCount('x') === 0);
ok('starFlags from count and array', eq(starFlags(2), [true, true, false]) && eq(starFlags([false, true, true]), [false, true, true]));
ok('nodeState', nodeState(false, false) === 'locked' && nodeState(false, true) === 'locked' && nodeState(true, false) === 'available' && nodeState(true, true) === 'complete');
ok('difficulty ranks 1..5 across 5 levels', eq([0, 1, 2, 3, 4].map(i => difficultyOf({}, i, 5).rank), [1, 2, 3, 4, 5]) && difficultyOf({}, 0, 5).label === 'Easy' && difficultyOf({}, 4, 5).label === 'Insane');
ok('difficulty string from data wins, single level is safe', difficultyOf({ difficulty: 'hard' }, 0, 5).label === 'Hard' && difficultyOf({}, 0, 1).rank === 1);
ok('starLabels: strings / objects / none', eq(starLabels({ stars: ['A', 'B', 'C'] }), ['A', 'B', 'C']) && eq(starLabels({ starRules: [{ label: 'X' }, { text: 'Y' }, { type: 'coins', value: 20 }] }), ['X', 'Y', 'coins: 20']) && eq(starLabels({}), []) && eq(starLabels(null), []));
ok('readStars: several API names, none, non-function', readStars({ getStars: () => 2 }, 1) === 2 && readStars({ stars: () => 3 }, 1) === 3 && readStars({ stars: 5 }, 1) === 0 && readStars(null, 1) === 0 && readStars({ getLevel: () => ({ stars: 1 }) }, 1) === 1);

{ const n = buildNodes(LV, { getStars: id => ({ 1: 2 })[id] || 0 });
  ok('fallback unlock: 1 complete, 2 available, rest locked', eq(n.map(x => x.state), ['complete', 'available', 'locked', 'locked', 'locked']));
  ok('current marker = first available', n[1].current && n.filter(x => x.current).length === 1);
  ok('star flags per node', eq(n[0].flags, [true, true, false]) && n[0].stars === 2);
  ok('node fields: length, biomes, reward, hint', n[0].length === 960 && eq(n[0].biomes.map(b => b.id), ['desert', 'green']) && n[3].biomes[1].id === 'sea' && n[2].reward === 150 && n[1].unlockHint === 'Complete mission 1 to unlock' && n[0].unlockHint === '');
  ok('star goals carry on/off', eq(n[0].starGoals.map(g => g.on), [true, true, false])); }
ok('isUnlocked() boolean wins', buildNodes(LV, { getStars: () => 0, isUnlocked: () => true }).every(x => x.state === 'available'));
ok('isUnlocked() returning undefined falls back', eq(buildNodes(LV, { isUnlocked: () => undefined }).map(x => x.state), ['available', 'locked', 'locked', 'locked', 'locked']));
ok('all complete = no current node', buildNodes(LV, { getStars: () => 3 }).every(x => x.state === 'complete' && !x.current));
ok('built level length overrides segments', buildNodes(LV, null, () => ({ length: 1440 }))[0].length === 1440);
ok('empty / missing levels do not throw', eq(buildNodes([], null), []) && eq(buildNodes(null, null), []));

ok('fmtTime', fmtTime(5) === '0:05' && fmtTime(83.4) === '1:23' && fmtTime(600) === '10:00' && fmtTime(NaN) === '' && fmtTime(-3) === '0:00');
ok('gradeFor', gradeFor(true, 3, 100) === 'S' && gradeFor(true, 3, 67) === 'A' && gradeFor(true, 2, 100) === 'B' && gradeFor(true, 1, 50) === 'C' && gradeFor(true, 0, 50) === 'D' && gradeFor(false, 3, 100) === 'F');
ok('nextLevelId', nextLevelId(LV, 1) === 2 && nextLevelId(LV, 5) === null && nextLevelId(LV, 99) === null);
ok('reasonText has a default', reasonText('destroyed').includes('wrecked') && reasonText('???') === 'The delivery failed.');

{ const res = { won: true, stars: 3, score: 12345, bestScore: 20000, newBest: false, stats: { closeCalls: 4, coins: 12, time: 83.4 }, payout: { coins: 150, xp: 40 } };
  const v = buildResultView(res, { level: LV[0], levels: LV, hearts: 2, maxHearts: 3, isUnlocked: () => true });
  const row = l => (v.rows.find(r => r.label === l) || {}).value;
  ok('win: title, stars, grade A at 67% cargo', v.won && v.title === 'Mission Complete' && v.starCount === 3 && v.grade === 'A' && v.cargoPct === 67);
  ok('win: rows formatted', row('Score') === '12,345' && row('Cargo condition') === '67%' && row('Close calls') === '4' && row('Coins collected') === '12 / 10' && row('Time') === '1:23' && row('Best score') === '20,000');
  ok('win: reward mapped, next available', eq(v.reward, { coins: 150, xp: 40 }) && v.nextId === 2 && v.canNext && !v.isLast);
  ok('win: star goals follow earned flags', eq(v.starGoals.map(g => g.on), [true, true, true]));
  ok('win: perfect cargo + 3 stars = S', buildResultView(res, { level: LV[0], levels: LV, hearts: 3, maxHearts: 3 }).grade === 'S');
  ok('win: res.grade overrides', buildResultView({ ...res, grade: 'B+' }, { level: LV[0], levels: LV }).grade === 'B+');
  ok('win: stars as array of flags', buildResultView({ won: true, stars: [true, true, false] }, { level: LV[0], levels: LV }).grade === 'B');
  ok('win: new best label', buildResultView({ ...res, newBest: true }, { level: LV[0], levels: LV }).rows.some(r => r.label === 'New best score')); }
{ const v = buildResultView({ won: true, stars: 1 }, { level: LV[4], levels: LV });
  ok('last level: no next, isLast', v.nextId === null && !v.canNext && v.isLast);
  ok('next locked: canNext false', buildResultView({ won: true, stars: 0 }, { level: LV[0], levels: LV, isUnlocked: () => false }).canNext === false); }
{ const v = buildResultView({ won: false, reason: 'destroyed', score: 500, stats: { closeCalls: 1, coins: 3 } }, { level: LV[2], levels: LV, hearts: 0, maxHearts: 3, progressPct: 42.4 });
  ok('loss: title, grade F, reason, progress', !v.won && v.title === 'Game Over' && v.grade === 'F' && v.reasonText.includes('wrecked') && v.progressPct === 42);
  ok('loss: no cargo row, no next', !v.rows.some(r => r.label === 'Cargo condition') && v.nextId === null);
  ok('loss: no payout = reward null', v.reward === null); }
{ const v = buildResultView({ won: true }, { level: LV[0], levels: LV, hearts: 3, maxHearts: 3 });
  ok('sparse results never print undefined / NaN', !/undefined|NaN|null/.test(JSON.stringify(v.rows))); }
ok('null result / null ctx do not throw', buildResultView(null, null).title === 'Game Over' && buildResultView(undefined, undefined).rows.length === 0);
ok('progressPct clamps', buildResultView({}, { progressPct: 180 }).progressPct === 100 && buildResultView({}, { progressPct: -4 }).progressPct === 0 && buildResultView({}, {}).progressPct === null);

{ const lm = { get: () => ({ length: 960 }) }, pg = { getStars: id => (id === 1 ? 3 : 0) };
  const st = { levelId: 1, state: 'win', hearts: 3, maxHearts: 3, pz: 960 };
  const d = createScreenData({ levelManager: lm, progress: pg, levels: LV, state: st });
  const v = d.resultView({ won: true, stars: 3, score: 100 });
  ok('createScreenData: win flow (S grade, next unlocked)', v.grade === 'S' && v.nextId === 2 && v.canNext);
  Object.assign(st, { levelId: 2, state: 'over', hearts: 0, pz: 480 });
  ok('createScreenData: loss progress uses live state', d.resultView({ won: false, reason: 'destroyed' }).progressPct === 50);
  ok('createScreenData: nodes are live', d.nodes().length === 5 && d.nodes()[1].state === 'available'); }

console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
