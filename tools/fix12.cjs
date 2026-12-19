// tools/fix12.cjs - fixes the review findings in Phase 11.4-12. All-or-nothing, safe to run twice. Backups: *.fix12.bak
// Run from the game folder:  node tools/fix12.cjs
const fs = require('fs');
const plan = [
 { file: 'src/ui/HUD.js', edits: [
  { done: '50 - (Number(lateral)', find: '50 + (Number(lateral) || 0) * 2.8', repl: '50 - (Number(lateral) || 0) * 2.8' },   // screen-right = world -X
  { done: 'floaters.size >= 6', find: 'layer.appendChild(el);', repl: "layer.appendChild(el);\n    while (floaters.size >= 6) { const [old, t] = floaters.entries().next().value; clearTimeout(t); old.remove(); floaters.delete(old); }   // fix12: cap DOM popups" } ] },
 { file: 'src/game/GameManager.js', edits: [
  { done: 'roadCoins = Math.max(0, Math.floor(res.coins));', find: 'const reward = timeTrialReward(elapsed), roadCoins = Math.max(0, Math.floor(res.coins * 2));', repl: 'const roadCoins = Math.max(0, Math.floor(res.coins));   // fix12: 1:1 like the campaign' },
  { done: 'if (false) rewards.earn', find: 'if (rewards) rewards.earn(roadCoins + reward);', repl: 'if (false) rewards.earn(0);   // fix12: paid below, after the record is known' },
  { done: 'record.newBestTime ? timeTrialReward', find: 'const record = timeTrialStore ? timeTrialStore.record(elapsed) : { newBestTime: false, bestTime: 0 };',
    repl: 'const record = timeTrialStore ? timeTrialStore.record(elapsed) : { newBestTime: false, bestTime: 0 };\n        const reward = record.newBestTime ? timeTrialReward(elapsed) : Math.min(25, timeTrialReward(elapsed));   // fix12: full tier only for a new personal best (no farming)\n        if (rewards) rewards.earn(roadCoins + reward);' },
  { done: 'achievements && !timeTrial', find: 'const a = achievements ? achievements.recordRun(run)', repl: 'const a = achievements && !timeTrial ? achievements.recordRun(run)' },   // fix12: Time Trial is not a campaign mission
  { done: '/* fix12 banner */', find: 'hud.transitionBanner(weather.BIOMES[biomeNow].label);', repl: '{ /* fix12 banner */ }   // WeatherSystem already announces the biome' },
  { done: "hud.floatPopup('+' + Math.round(10 * mult())", find: "hud.floatPopup('+1 COIN', 'coin', S.px); ", repl: '' } ] },
 { file: 'style.css', edits: [
  { done: 'fix12 timer', find: '/* Phase 12: short lived score/pickup text layer', repl: '/* fix12 timer: keep the race clock clear of the progress bar / objective strip */\n#timeTrialTimer { top: calc(var(--sat) + 150px); }\n@media (max-height: 480px) and (orientation: landscape) { #timeTrialTimer { top: calc(var(--sat) + 84px); } }\n\n/* Phase 12: short lived score/pickup text layer' } ] }
];
const problems = [];
for (const p of plan) {
  if (!fs.existsSync(p.file)) { problems.push(p.file + ': not found (run from the game folder)'); continue; }
  p.text = fs.readFileSync(p.file, 'utf8'); p.nl = p.text.includes('\r\n') ? '\r\n' : '\n';
  for (const e of p.edits) { e.skip = p.text.includes(e.done);
    if (!e.skip && p.text.split(e.find).length !== 2) problems.push(p.file + ': anchor must appear exactly once -> ' + e.find.slice(0, 70)); }
}
if (problems.length) { console.error('NOT APPLIED (nothing written):\n  ' + problems.join('\n  ')); process.exit(1); }
for (const p of plan) {
  let t = p.text, n = 0;
  for (const e of p.edits) if (!e.skip) { t = t.replace(e.find, () => e.repl.replace(/\n/g, p.nl)); n++; }
  if (n) { fs.writeFileSync(p.file + '.fix12.bak', p.text); fs.writeFileSync(p.file, t); console.log(p.file + ': ' + n + ' edit(s)'); } else console.log(p.file + ': already applied');
}
