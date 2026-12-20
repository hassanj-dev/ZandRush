// apply_all_fixes.mjs - run from the project root:  node apply_all_fixes.mjs
// 1) copies the Phase 1 patch files over the project  2) applies 3 extra fixes  3) reports what changed
import fs from 'node:fs';
import path from 'node:path';

const PKG = '_patch/zandrush-phase0-phase1-package/changes';
if (!fs.existsSync(PKG)) { console.error('Missing ' + PKG + ' - extract the zip into ./_patch first.'); process.exit(1); }
if (!fs.existsSync('src/main.js') || !fs.existsSync('index.html')) { console.error('Run this from the project root (index.html + src/).'); process.exit(1); }

// backup of the 9 files about to be overwritten + the ones edited afterwards
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const bdir = 'backups/before-apply-' + stamp;
const files = ['index.html','src/main.js','src/InputManager.js','src/ui/HUD.js','src/ui/garageLogic.js','src/ui/GarageScreen.js','src/systems/VehicleStore.js','src/ui/phase97Tests.js','src/systems/vehicleStoreTests.js'];
for (const f of files) { fs.mkdirSync(path.dirname(path.join(bdir, f)), { recursive: true }); fs.copyFileSync(f, path.join(bdir, f)); }
console.log('Backup saved in ' + bdir);

// step 1: patch files
for (const f of files) fs.copyFileSync(path.join(PKG, f), f);
console.log('Step 1: copied 9 patched files');

// step 2: extra fixes (exact-string replace; each must match once)
let failed = 0;
function edit(file, from, to, label) {
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes(to)) { console.log('  skip (already applied): ' + label); return; }
  if (s.split(from).length !== 2) { console.error('  FAILED (text not found exactly once): ' + label); failed++; return; }
  fs.writeFileSync(file, s.replace(from, () => to)); console.log('  ok: ' + label);
}
console.log('Step 2: extra fixes');
edit('index.html', '<button id="playBtn" class="btn" disabled>', '<button id="playBtn" class="btn" data-autofocus disabled>', 'Play button gets autofocus (Enter/Space start works)');
edit('src/main.js',
  '    game.onModelsReady(); loading.finish(); enableDriveModes();\n',
  '    game.onModelsReady(); loading.finish(); enableDriveModes();\n    { const pb = $(\'playBtn\'); if (pb && ui.current() === \'menu\') pb.focus({ preventScroll: true }); }\n',
  'focus Play after models load');
edit('src/main.js',
  'onBack: () => ui.back() });',
  "onBack: () => {\n    if (ui.back()) return true;\n    if (['garage', 'settings', 'campaign', 'achievements', 'daily'].includes(ui.current())) { ui.home('menu'); return true; }\n    return false;\n  } });",
  'Escape returns to menu from root-level screens');
edit('src/InputManager.js',
  "if (activeScreen && typeof onBack === 'function') { e.preventDefault(); onBack(); return; }",
  "if (activeScreen && typeof onBack === 'function') { if (onBack() !== false) e.preventDefault(); return; }",
  'Escape only swallowed when it did something');

if (failed) { console.error('\n' + failed + ' fix(es) failed. Restore from ' + bdir + ' and send me the error.'); process.exit(2); }
console.log('\nDone. Next: npm install && npm test && npm run test:dom, then python -m http.server 8000');
