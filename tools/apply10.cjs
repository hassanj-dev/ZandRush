// tools/apply10.cjs - wires Phase 10 (achievements + daily challenges). All-or-nothing: every anchor is checked before anything is written.
// Run from the game folder AFTER extracting phase10.zip:  node tools/apply10.cjs      Backups: *.10.bak. Safe to run twice.
const fs = require('fs');
const plan = [
  { file: 'src/campaign/MissionTracker.js', edits: [
    { done: 'boostTime: 0', find: 'driftDistance: 0, time: 0, maxCombo: 0 });', repl: 'driftDistance: 0, time: 0, maxCombo: 0, boostTime: 0 });' },
    { done: 'boost: on(', find: 'tick: on(dt => { t.time += dt; }),', repl: 'tick: on(dt => { t.time += dt; }),\n    boost: on(dt => { t.boostTime += dt; }),                // seconds spent under nitro / mega boost (Nitro Master)' }
  ] },
  { file: 'src/game/GameManager.js', edits: [
    { done: 'hud, levelManager, vehicles, rewards, achievements', find: 'hud, levelManager, vehicles, rewards }) {', repl: 'hud, levelManager, vehicles, rewards, achievements, challenges }) {' },
    { done: 'tracker.boost(', find: 'S.nitro = nt.meter; S.boost = nt.boost;', repl: 'S.nitro = nt.meter; S.boost = nt.boost;\n      if (S.boost > 0) tracker.boost(dt);' },
    { done: 'achievements.recordRun', find: 'runToken = 0; lastResults = res;', repl: [
      'runToken = 0; lastResults = res;',
      '    if (achievements || challenges) {                          // Phase 10: after rewards.claim(), so progress already knows the mission is done',
      '      const lv = levelManager.active, snap = tracker.snapshot();',
      '      const run = { ...res, boostTime: snap.boostTime, hearts: S.hearts, maxHearts: S.maxHearts, length: lv.length, levelId: lv.id, biomes: lv.segments.map(s => s.biome) };',
      '      const a = achievements ? achievements.recordRun(run) : { unlocked: [] }, c = challenges ? challenges.recordRun(run) : { completed: [] };',
      '      res.unlocked = a.unlocked; res.challengesDone = c.completed;   // available to the result screen',
      '    }'].join('\n') }
  ] },
  { file: 'src/main.js', edits: [
    { done: 'createAchievements }', find: "import { createVehicleManager } from './game/VehicleManager.js';", repl: [
      "import { createVehicleManager } from './game/VehicleManager.js';",
      "import { createAchievements } from './campaign/AchievementSystem.js';",
      "import { createChallenges } from './campaign/ChallengeSystem.js';",
      "import { createAchievementToast } from './ui/AchievementToast.js';"].join('\n') },
    { done: 'const achievements = ', find: 'const rewards = createRewards({ saveSys, progress });', repl: [
      'const rewards = createRewards({ saveSys, progress });',
      '  const toasts = createAchievementToast();                    // Phase 10',
      '  const achievements = createAchievements({ saveSys, rewards, progress, levelIds: LEVELS.map(l => l.id),',
      "    onUnlock: list => toasts.show(list.map(d => ({ kicker: 'Achievement unlocked', title: d.name, sub: '+' + d.reward + ' coins', icon: d.icon }))) });",
      '  const challenges = createChallenges({ saveSys, rewards,',
      "    onComplete: list => toasts.show(list.map(c => ({ kicker: 'Daily challenge complete', title: c.title, sub: '+' + c.reward + ' coins', icon: 'star' }))) });",
      '  achievements.check({ silent: true });                       // saves made before Phase 10 unlock retroactively, without a toast at boot'].join('\n') },
    { done: 'vehicles, rewards, achievements, challenges });', find: 'game = createGame({ engine, env, sea, weather, store, spawner, particles, input, hud, levelManager, vehicles, rewards });',
      repl: 'game = createGame({ engine, env, sea, weather, store, spawner, particles, input, hud, levelManager, vehicles, rewards, achievements, challenges });' },
    { done: 'bump: (k', find: 'window.__dbg = {', optional: true, repl: [
      'window.__dbg = {',
      '      achievements: () => achievements.list(), challenges: () => challenges.today(), bump: (k, n = 1) => achievements.add(k, n),   // dev (Phase 10)'].join('\n') }
  ] },
  { file: 'index.html', edits: [
    { done: 'achievements.css', find: '<link rel="stylesheet" href="controls.css">', repl: '<link rel="stylesheet" href="controls.css">\n  <link rel="stylesheet" href="achievements.css">' }
  ] }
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
  if (n) { fs.writeFileSync(p.file + '.10.bak', p.text); fs.writeFileSync(p.file, t); console.log(p.file + ': ' + n + ' edit(s) applied'); }
  else console.log(p.file + ': already applied');
}
