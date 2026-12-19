// tools/apply11.cjs - wires Phase 11 (Endless Drive). All-or-nothing: every anchor is checked before anything is written.
// Run from the game folder AFTER extracting phase11.zip:  node tools/apply11.cjs      Backups: *.11.bak. Safe to run twice.
const fs = require('fs');
const plan = [
  { file: 'src/ui/hudLogic.js', edits: [
    { done: 'Endless Drive', find: "if (!level) return { label: '', value: '', coinsDone: false };",
      repl: "if (!level) return { label: '', value: '', coinsDone: false };\n  if (level.endless) return { label: 'Endless Drive', value: Math.floor(s.pz || 0) + ' m', coinsDone: false };" } ] },
  { file: 'src/ui/HUD.js', edits: [
    { done: 'level.endless', find: 'if (!level) return;',
      repl: "if (!level) return;\n    if (level.endless) { $('progress').style.background = ''; return; }   // endless: no route tiles, the bar shows the difficulty ramp" } ] },
  { file: 'src/world/Spawner.js', edits: [
    { done: 'endlessLogic.js', find: "import { pickPowerup } from './powerLogic.js'; /*7*/",
      repl: "import { pickPowerup } from './powerLogic.js'; /*7*/\nimport { createPlanner, endlessDifficulty, endlessCruise } from './endlessLogic.js'; /*11*/" },
    { done: 'function updateEndless', find: 'function update() {', repl: [
      '// Endless Drive: rows come from the fair-pattern planner (open lane + reaction gap guaranteed, see endlessLogic.js)',
      '  const planner = createPlanner();',
      '  function updateEndless(level) {',
      '    const dd = endlessDifficulty(S.pz);',
      '    while (S.spawnZ < S.pz + SPAWN_AHEAD) {',
      '      const z = S.spawnZ, row = planner.next(z, { pz: S.pz, speed: Math.max(S.speed, endlessCruise(z)) });',
      "      if (row.kind === 'coins') { const x = laneX(row.open); for (let i = 0; i < 8; i++) powerups.addCoin(x, z + i * 2.4); }",
      "      else if (row.kind === 'obstacle') row.lanes.forEach(l => (Math.random() < 0.5 ? obstacles.addBarricade : obstacles.addCones)(laneX(l), z));",
      "      else if (row.kind === 'traffic') row.lanes.forEach((l, i) => traffic.addTraffic(laneX(l), z + i * 3));",
      "      else if (row.kind === 'pickup') powerups.spawn(pickPowerup(Math.random(), { hearts: S.hearts, maxHearts: S.maxHearts || MAX_HEARTS, baseMax: level.maxHealth, progress: dd.ramp }), laneX(row.open), z);",
      '      S.spawnZ += row.gap;',
      '    }',
      '  }',
      '',
      '  function update() {'].join('\n') },
    { done: 'updateEndless(level);', find: 'const L = level.length, ramp = rampFactor(level, clamp(S.pz / L, 0, 1));',
      repl: 'if (level.endless) { updateEndless(level); return; }\n    const L = level.length, ramp = rampFactor(level, clamp(S.pz / L, 0, 1));' } ] },
  { file: 'src/game/GameManager.js', edits: [
    { done: 'endlessLogic.js', find: "import { COIN_STREAK, onCoin, driftComboGain } from './comboLogic.js'; /*6C*/",
      repl: "import { COIN_STREAK, onCoin, driftComboGain } from './comboLogic.js'; /*6C*/\nimport { endlessCruise, endlessRamp, endlessBonus } from '../world/endlessLogic.js'; /*11*/" },
    { done: 'challenges, endlessStore })', find: 'vehicles, rewards, achievements, challenges }) {', repl: 'vehicles, rewards, achievements, challenges, endlessStore }) {' },
    { done: 'const isEndless', find: 'const levelLength = () => (levelManager.active ? levelManager.active.length : 0);',
      repl: 'const levelLength = () => (levelManager.active ? levelManager.active.length : 0);\n  const isEndless = () => !!(levelManager.active && levelManager.active.endless);   // Phase 11: no finish line, difficulty from distance' },
    { done: 'endlessCruise(S.pz)', find: 'const cruise = BASE_SPEED + (MAX_SPEED - BASE_SPEED) * clamp(S.pz / L, 0, 1);',
      repl: 'const cruise = isEndless() ? endlessCruise(S.pz) : BASE_SPEED + (MAX_SPEED - BASE_SPEED) * clamp(S.pz / L, 0, 1);' },
    { done: 'endlessRamp(S.pz) * 100', find: 'hud.setProgress(clamp(S.pz / L * 100, 0, 100));',
      repl: 'hud.setProgress(isEndless() ? endlessRamp(S.pz) * 100 : clamp(S.pz / L * 100, 0, 100));' },
    { done: '!isEndless() && S.pz >= L', find: 'if (playing && S.pz >= L) { hud.setProgress(100); endGame(true); }',
      repl: 'if (playing && !isEndless() && S.pz >= L) { hud.setProgress(100); endGame(true); }' },
    { done: 'isBest = !isEndless()', find: 'const finalScore = Math.floor(S.score), isBest = finalScore > best;',
      repl: 'const finalScore = Math.floor(S.score), isBest = !isEndless() && finalScore > best;   // endless keeps its own bests (EndlessStore)' },
    { done: 'res.endless = {', find: 'runToken = 0; lastResults = res;', repl: [
      'runToken = 0; lastResults = res;',
      '    if (isEndless()) {                                         // Phase 11: distance bonus + own bests',
      '      const dist = Math.floor(S.pz), bonus = endlessBonus(dist);',
      '      if (bonus > 0 && rewards) { rewards.earn(bonus); if (res.payout) { res.payout.coins += bonus; res.payout.parts.push({ label: \'Distance bonus\', coins: bonus }); } }',
      '      res.endless = { distance: dist, bonus, records: endlessStore ? endlessStore.record({ score: finalScore, distance: dist }) : null };   // record() also saves',
      '    }'].join('\n') } ] },
  { file: 'src/main.js', edits: [
    { done: 'createEndlessResult }', find: "import { createDailyScreen } from './ui/DailyScreen.js';", repl: [
      "import { createDailyScreen } from './ui/DailyScreen.js';",
      "import { ENDLESS_ID, ENDLESS_LEVEL } from './world/endlessLogic.js';",
      "import { createEndlessStore } from './systems/EndlessStore.js';",
      "import { createEndlessResult } from './ui/EndlessResult.js';"].join('\n') },
    { done: '[...LEVELS, ENDLESS_LEVEL]', find: 'const levelManager = createLevelManager(LEVELS);', repl: 'const levelManager = createLevelManager([...LEVELS, ENDLESS_LEVEL]);   // endless is a level object too, but not part of the campaign list' },
    { done: 'const endlessStore = ', find: 'game = createGame({ engine, env, sea, weather, store, spawner, particles, input, hud, levelManager, vehicles, rewards, achievements, challenges });',
      repl: 'const endlessStore = createEndlessStore({ saveSys });\n  game = createGame({ engine, env, sea, weather, store, spawner, particles, input, hud, levelManager, vehicles, rewards, achievements, challenges, endlessStore });' },
    { done: 'const endlessResult = ', find: "const achBtn = $('achBtn'), dailyBtn = $('dailyBtn');", repl: [
      '// ---- Phase 11: Endless Drive ----',
      '  const leaveEndless = () => {                                                      // back to the start card / menu, with a campaign mission selected again',
      '    S.levelId = progress.nextAvailable(); game.loadActive(S.levelId); idle(); endlessResult.hide();',
      "    const m = menuId(); if (m) ui.home(m); else { ui.clear(); $('menu').classList.remove('hidden'); }",
      '  };',
      '  const startEndless = () => { ui.clear(); game.start(ENDLESS_ID); };',
      '  const endlessResult = createEndlessResult({ ui, onRetry: startEndless, onMenu: leaveEndless });',
      '  const campaignShowEnd = hud.showEnd, campaignHideEnd = hud.hideEnd;',
      '  hud.showEnd = () => (S.levelId === ENDLESS_ID ? endlessResult.show(game.getResults()) : campaignShowEnd());',
      '  hud.hideEnd = () => { campaignHideEnd(); endlessResult.hide(); };',
      "  const endlessBtn = $('endlessBtn');                                              // disabled until the models are loaded",
      "  if (endlessBtn) endlessBtn.addEventListener('click', () => { endlessBtn.blur(); startEndless(); });",
      '',
      "  const achBtn = $('achBtn'), dailyBtn = $('dailyBtn');"].join('\n') },
    { done: 'endlessBtn.disabled = false', find: 'loadModels().then(() => { game.onModelsReady(); loading.finish();', repl: 'loadModels().then(() => { game.onModelsReady(); loading.finish(); if (endlessBtn) endlessBtn.disabled = false;' },
    { done: 'endless: () =>', optional: true, find: 'window.__dbg = {', repl: 'window.__dbg = {\n      endless: () => startEndless(), endlessBest: () => endlessStore.get(),' } ] },
  { file: 'index.html', edits: [
    { done: 'id="endlessBtn"', find: '<button id="dailyBtn" class="btn btn--secondary btn--sm" type="button">Daily challenges</button>',
      repl: '<button id="dailyBtn" class="btn btn--secondary btn--sm" type="button">Daily challenges</button><button id="endlessBtn" class="btn btn--secondary btn--sm" type="button" disabled>Endless Drive</button>' } ] }
];
const problems = [];
for (const p of plan) {
  if (!fs.existsSync(p.file)) { problems.push(p.file + ': file not found (run from the game folder)'); continue; }
  p.text = fs.readFileSync(p.file, 'utf8'); p.nl = p.text.includes('\r\n') ? '\r\n' : '\n';
  for (const e of p.edits) {
    e.skip = p.text.includes(e.done);
    if (!e.skip && p.text.split(e.find).length !== 2) {
      if (e.optional) { e.skip = true; console.warn('note: optional anchor missing in ' + p.file + ': ' + e.find); }
      else problems.push(p.file + ': anchor must appear exactly once -> ' + e.find.slice(0, 80));
    }
  }
}
if (problems.length) { console.error('NOT APPLIED (nothing was written):\n  ' + problems.join('\n  ')); process.exit(1); }
for (const p of plan) {
  let t = p.text, n = 0;
  for (const e of p.edits) if (!e.skip) { t = t.replace(e.find, () => e.repl.replace(/\n/g, p.nl)); n++; }
  if (n) { fs.writeFileSync(p.file + '.11.bak', p.text); fs.writeFileSync(p.file, t); console.log(p.file + ': ' + n + ' edit(s) applied'); }
  else console.log(p.file + ': already applied');
}
