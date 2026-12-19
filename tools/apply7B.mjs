// Phase 7.4-7.8 wiring: GameState, GameManager, main. All-or-nothing, safe to run twice.
// Run from the game folder: node tools/apply7B.mjs
import fs from 'node:fs';
const F = { gs: 'src/game/GameState.js', gm: 'src/game/GameManager.js', mn: 'src/main.js' };
const MARK = '/*7B*/';
const rep = (a, b) => s => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`anchor found ${n}x (need exactly 1): ${a.slice(0, 90)}`);
  return s.replace(a, () => b);
};
const between = (startMark, endMark, text) => s => {
  const i = s.indexOf(startMark), j = s.indexOf(endMark, i + 1);
  if (i < 0 || j < 0 || s.indexOf(startMark, i + 1) >= 0) throw new Error('cannot find unique region: ' + startMark.slice(0, 60));
  return s.slice(0, i) + text + s.slice(j);
};

const GS = [
  rep("import { MAX_HEARTS, FIRST_OBSTACLE_Z, PLAYER_HW, PLAYER_HD } from '../config/GameConfig.js';",
      "import { MAX_HEARTS, FIRST_OBSTACLE_Z, PLAYER_HW, PLAYER_HD } from '../config/GameConfig.js';\nimport { comboMult } from './comboLogic.js'; " + MARK),
  rep('// fractional damage carried between hits (vehicle durability)',
      '// fractional damage carried between hits (vehicle durability)\n  coinStreak: 0, coinStreakT: 0,   // consecutive-coin streak and its window timer'),
  rep('export const mult = () => Math.min(5, 1 + Math.floor(S.combo / 4));', 'export const mult = () => comboMult(S.combo);')
];

const GM = [
  rep("trafficVz } from '../world/powerLogic.js';",
      "trafficVz } from '../world/powerLogic.js';\nimport { createTracker } from '../campaign/MissionTracker.js'; " + MARK +
      "\nimport { buildResults, claimInput, summaryLines } from '../campaign/MissionResults.js';\nimport { COIN_STREAK, onCoin, driftComboGain } from './comboLogic.js';"),
  rep('levelManager, vehicles }) {', 'levelManager, vehicles, rewards }) {'),
  rep('const levelLength = () => (levelManager.active ? levelManager.active.length : 0);',
      'const levelLength = () => (levelManager.active ? levelManager.active.length : 0);\n  const tracker = createTracker();                            // per-run mission counters (7.6)\n  let runToken = 0, lastResults = null;                       // RewardManager claim token + last results object (7.8)'),
  rep('function addCombo(n = 1) { S.combo += n; S.comboT = COMBO_TIME; hud.updateCombo(); }',
      'function addCombo(n = 1) { S.combo += n; S.comboT = COMBO_TIME; tracker.combo(S.combo); hud.updateCombo(); }'),
  rep("S.score += pts; addCombo(1); hud.pop('DRIFT +' + pts);", "S.score += pts; addCombo(driftComboGain(S.driftRun)); hud.pop('DRIFT +' + pts);"),
  rep('S.driftTotal += S.driftRun;', 'S.driftTotal += S.driftRun; tracker.drift(S.driftRun);'),
  rep('if (absorbHit(S)) { knock(e, 0);', 'if (absorbHit(S)) { tracker.shield(); knock(e, 0);'),
  rep('S.dmg = dm.acc; S.hearts = Math.max(0, S.hearts - dm.lost);', 'S.dmg = dm.acc; S.hearts = Math.max(0, S.hearts - dm.lost); tracker.hit(dm.lost); S.coinStreak = 0;'),
  rep('S.closeCalls++; addCombo(1);', 'S.closeCalls++; tracker.closeCall(); addCombo(1);'),
  rep('function updateEntities(dt, playing) {',
`function collectCoin() {
    S.coins++; tracker.coin(); addCombo(1); S.score += 10 * mult(); hud.updateCoins();
    const c = onCoin(S.coinStreak); S.coinStreak = c.streak; S.coinStreakT = COIN_STREAK.window;
    if (c.bonus) { S.score += c.bonus; hud.pop('COIN STREAK x' + c.streak + ' +' + c.bonus); }
  }

  function updateEntities(dt, playing) {`),
  rep("if (e.type === 'coin') { S.coins++; addCombo(1); S.score += 10 * mult(); hud.updateCoins(); store.remove(i); }",
      "if (e.type === 'coin') { collectCoin(); store.remove(i); }"),
  rep('if (S.combo > 0) { S.comboT -= dt; if (S.comboT <= 0) { S.combo = 0; hud.updateCombo(); } }',
      'if (S.combo > 0) { S.comboT -= dt; if (S.comboT <= 0) { S.combo = 0; hud.updateCombo(); } }\n      S.coinStreakT = Math.max(0, S.coinStreakT - dt); if (S.coinStreakT === 0) S.coinStreak = 0;\n      tracker.tick(dt);                                       // mission time: only advances while playing (pause freezes it)'),
  rep('store.clear(); env.clearScenery(); sea.clearSea(); particles.clearConfetti(); particles.clearSkids();',
      'store.clear(); env.clearScenery(); sea.clearSea(); particles.clearConfetti(); particles.clearSkids(); tracker.start();'),
  rep('score: 0, combo: 0, comboT: 0, closeCalls: 0, shake: 0', 'score: 0, combo: 0, comboT: 0, closeCalls: 0, shake: 0, coinStreak: 0, coinStreakT: 0'),
  rep("S.state = 'play';", "S.state = 'play'; lastResults = null; runToken = rewards ? rewards.startRun(S.levelId) : 0;   // one claim token per mission start"),
  between('  function endGame(won) {', '  // ---------- player model ----------',
`  function endGame(won) {
    if (S.state !== 'play') return;                            // a hit and the finish in the same frame must not end the run twice
    if (S.drifting) endDrift();
    tracker.stop();
    S.state = won ? 'win' : 'over';
    const finalScore = Math.floor(S.score), isBest = finalScore > best;
    if (isBest) { best = finalScore; try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {} }
    hud.updateBest(best);
    const res = buildResults({ level: levelManager.active, won, stats: tracker.snapshot(), score: finalScore, reason: won ? 'finished' : 'destroyed' });
    res.bestScore = best; res.newBest = isBest;                // (legacy global best until Phase 9 shows per-mission bests)
    res.payout = rewards && runToken ? rewards.claim(runToken, claimInput(res)) : null;   // pays exactly once per token
    runToken = 0; lastResults = res;
    if (won) { winT = 0; winWave = 0; particles.burstConfetti(90, env.finishH, levelLength()); hud.toast('\\u{1F3C1} FINISH!', 2200); }
    hud.hideCombo(); hud.clearPowers();
    hud.setEnd(won ? 'DELIVERED! \\u{1F3C1}' : 'GAME OVER', summaryLines(res).join('<br>') + (isBest ? '<br>New best score!' : ''));
    hud.touchShow(false);
    const expected = won ? 'win' : 'over';
    setTimeout(() => { if (S.state === expected) hud.showEnd(); }, won ? 2800 : 700);
  }

`),
  rep('return { init, start, update, onModelsReady, resetGame, loadActive, getBest: () => best,', 'return { init, start, update, onModelsReady, resetGame, loadActive, getBest: () => best, getResults: () => lastResults,')
];

const MN = [
  rep('particles, input, hud, levelManager, vehicles });', 'particles, input, hud, levelManager, vehicles, rewards });'),
  rep('warp(z) {', 'results: () => game.getResults(),                            // dev: last mission results object ' + MARK + '\n      finish() { S.pz = levelManager.active ? levelManager.active.length : 0; },   // dev: jump to the finish line\n      warp(z) {')
];

function run(file, steps) {
  const s0 = fs.readFileSync(file, 'utf8');
  if (s0.includes(MARK)) { console.log(file + ': already patched'); return null; }
  return steps.reduce((s, f) => f(s), s0);
}
const jobs = [[F.gs, GS], [F.gm, GM], [F.mn, MN]], out = [];
try { for (const [f, st] of jobs) out.push([f, run(f, st)]); }
catch (e) { console.error('NOT patched (nothing written): ' + e.message); process.exit(1); }
for (const [f, s] of out) if (s !== null) { fs.writeFileSync(f, s); console.log('patched ' + f); }
