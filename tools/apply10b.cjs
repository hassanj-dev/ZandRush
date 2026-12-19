// tools/apply10b.cjs - wires the Achievements + Daily Challenges screens (Phase 10.5). Requires apply10.cjs to have run first.
// All-or-nothing: every anchor is checked before anything is written. Backups: *.10b.bak. Safe to run twice.
const fs = require('fs');
const plan = [
  { file: 'src/main.js', edits: [
    { done: 'createAchievementsScreen }', find: "import { createAchievementToast } from './ui/AchievementToast.js';", repl: [
      "import { createAchievementToast } from './ui/AchievementToast.js';",
      "import { createAchievementsScreen } from './ui/AchievementsScreen.js';",
      "import { createDailyScreen } from './ui/DailyScreen.js';"].join('\n') },
    { done: 'const achScreen = ', find: 'hud.flashRed = () => { baseFlash(); settings.vibrate(60); };', repl: [
      'hud.flashRed = () => { baseFlash(); settings.vibrate(60); };',
      '',
      '  // ---- Phase 10.5: Achievements + Daily Challenges screens ----',
      '  const closeToMenu = () => { const m = menuId(); if (m) ui.home(m); else ui.clear(); };',
      '  const achScreen = createAchievementsScreen({ ui, achievements, onBack: closeToMenu });',
      '  const dailyScreen = createDailyScreen({ ui, challenges, onBack: closeToMenu });',
      "  const achBtn = $('achBtn'), dailyBtn = $('dailyBtn');                              // buttons on the old start card (a real main menu can call .open() too)",
      "  if (achBtn) achBtn.addEventListener('click', () => { achBtn.blur(); achScreen.open(); });",
      "  if (dailyBtn) dailyBtn.addEventListener('click', () => { dailyBtn.blur(); dailyScreen.open(); });"].join('\n') },
    { done: 'dailyScreen: () =>', find: 'window.__dbg = {', optional: true, repl: [
      'window.__dbg = {',
      '      achScreen: () => achScreen.open(), dailyScreen: () => dailyScreen.open(),'].join('\n') }
  ] },
  { file: 'index.html', edits: [
    { done: 'achscreens.css', find: '<link rel="stylesheet" href="achievements.css">', repl: '<link rel="stylesheet" href="achievements.css">\n  <link rel="stylesheet" href="achscreens.css">' },
    { done: 'id="achBtn"', find: '<button id="playBtn" class="btn" disabled>Loading...</button>', repl: [
      '<button id="playBtn" class="btn" disabled>Loading...</button>',
      '      <div class="menu-extra"><button id="achBtn" class="btn btn--secondary btn--sm" type="button">Achievements</button><button id="dailyBtn" class="btn btn--secondary btn--sm" type="button">Daily challenges</button></div>'].join('\n') }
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
  if (n) { fs.writeFileSync(p.file + '.10b.bak', p.text); fs.writeFileSync(p.file, t); console.log(p.file + ': ' + n + ' edit(s) applied'); }
  else console.log(p.file + ': already applied');
}
