// tools/apply9C.cjs - wires Phase 9.7-9.9. All-or-nothing: every anchor is checked before anything is written. Backups: *.9c.bak
const fs = require('fs');
const plan = [
  { file: 'src/main.js', edits: [
    { done: 'createGarageScreen', find: "import { createResultScreens } from './ui/ResultScreens.js';", repl: [
      "import { createResultScreens } from './ui/ResultScreens.js';",
      "import { createSettings, createApplier, resetProgress } from './systems/SettingsStore.js';",
      "import { BEST_KEY as BEST_SCORE_KEY } from './config/GameConfig.js';",
      "import * as VEHICLE_CONFIG from './config/vehicles.js';",
      "import * as COSMETIC_CONFIG from './config/cosmetics.js';",
      "import { createGarageData } from './ui/garageLogic.js';",
      "import { createGarageScreen } from './ui/GarageScreen.js';",
      "import { createGaragePreview } from './ui/GaragePreview.js';",
      "import { createSettingsScreen, createConfirm } from './ui/SettingsScreen.js';"].join('\n') },
    { done: 'const garageData = ', find: 'hud.hideEnd = () => { legacyHideEnd(); results.hideAll(); };', repl: [
      'hud.hideEnd = () => { legacyHideEnd(); results.hideAll(); };',
      '',
      '  // ---- Phase 9.7-9.9: garage, settings, touch controls ----',
      '  const settings = createSettings({ storage });',
      '  const applyPrefs = createApplier({ engine, ui, state: S, doc: document });',
      '  settings.onChange(applyPrefs); applyPrefs(settings.get());',
      '  const confirmDialog = createConfirm({ ui });',
      '  const toMenu = () => { const m = menuId(); if (m) ui.home(m); };',
      '  const settingsScreen = createSettingsScreen({ ui, settings, confirm: confirmDialog, onBack: toMenu,',
      '    onResetProgress: () => { resetProgress(storage, { extra: [BEST_SCORE_KEY] }); location.reload(); } });',
      '  const garagePreview = createGaragePreview({ engine, vehicles, state: S });',
      '  const garageData = createGarageData({ vstore, vehicles, rewards, vehicleMod: VEHICLE_CONFIG, cosmeticMod: COSMETIC_CONFIG });',
      '  const garage = createGarageScreen({ ui, data: garageData, onBack: toMenu, onOpen: () => garagePreview.start(), onClose: () => garagePreview.stop() });',
      '  const baseUpdate = game.update;',
      '  game.update = dt => { baseUpdate(dt); garagePreview.tick(dt); };                    // garage camera/spin runs after the game update',
      '  const baseFlash = hud.flashRed;',
      '  hud.flashRed = () => { baseFlash(); settings.vibrate(60); };                        // haptic on hit (off unless enabled in Settings)'].join('\n') },
    { done: 'garage: () =>', find: 'window.__dbg = {', repl: [
      'window.__dbg = {',
      '      garage: () => garage.open(), settings: () => settingsScreen.open(), prefs: () => settings.get(), vstore, garageData,'].join('\n'), optional: true }
  ] },
  { file: 'src/InputManager.js', edits: [
    { done: 'systems/touchLogic.js', find: "import { S } from './game/GameState.js';", repl: "import { S } from './game/GameState.js';\nimport { isUiTarget, axis } from './systems/touchLogic.js';" },
    { done: '[?&]touch(&|$)', find: "const isTouch = 'ontouchstart' in window ||", repl: "const isTouch = /[?&]touch(&|$)/.test(location.search) || 'ontouchstart' in window ||" },
    { done: 'axis({', find: 'const getDir = () => clamp((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touchDir, -1, 1);', repl: 'const getDir = () => axis({ keyLeft: keys.left, keyRight: keys.right, btnLeft: held.steerL, btnRight: held.steerR, zone: touchDir });' },
    { done: 'isUiTarget(e.target)', find: "if (S.state !== 'play' || e.target.closest('button')) return;", repl: "if (S.state !== 'play' || S.paused || isUiTarget(e.target) || (S.prefs && S.prefs.zones === false)) return;   // a tap on any UI never steers" },
    { done: 'held.steerL = held.steerR = false', find: 'touchDir = 0; touchId = null;', repl: 'touchDir = 0; touchId = null; held.steerL = held.steerR = false;' },
    { done: 'steer buttons (9.9)', find: 'const setTouch =', repl: [
      '// steer buttons (9.9): real pointer buttons with their own pointer capture, so one thumb steers while the other uses nitro',
      "  [['btnL', 'steerL'], ['btnR', 'steerR']].forEach(([id, k]) => {",
      '    const b = $(id); if (!b) return;',
      '    const on = e => { e.preventDefault(); held[k] = true; try { b.setPointerCapture(e.pointerId); } catch (err) {} };',
      '    const off = () => { held[k] = false; };',
      "    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);",
      "    b.addEventListener('contextmenu', e => e.preventDefault());",
      '  });',
      '',
      '  const setTouch ='].join('\n') },
    { done: '.screen.is-open', find: "(S.state === 'menu' || S.state === 'over' || S.state === 'win')) onStart();", repl: "(S.state === 'menu' || S.state === 'over' || S.state === 'win') &&\n        !document.querySelector('.screen.is-open')) onStart();   // Space/Enter must not start a run behind garage/settings/campaign" }
  ] },
  { file: 'src/game/GameManager.js', edits: [
    { done: 'S.prefs.steer', find: '{ steerSpeed: vehicles.tuning.steerSpeed,', repl: '{ steerSpeed: vehicles.tuning.steerSpeed * ((S.prefs && S.prefs.steer) || 1),' },
    { done: 'S.prefs.cam', find: 'const k = 1 - Math.exp(-5 * dt);', repl: 'const k = 1 - Math.exp(-5 * ((S.prefs && S.prefs.cam) || 1) * dt);' }
  ] },
  { file: 'index.html', edits: [
    { done: 'controls.css', find: '<link rel="stylesheet" href="screens.css">', repl: '<link rel="stylesheet" href="screens.css">\n  <link rel="stylesheet" href="controls.css">' }
  ] }
];

const problems = [];
for (const p of plan) {
  p.text = fs.readFileSync(p.file, 'utf8'); p.nl = p.text.includes('\r\n') ? '\r\n' : '\n';
  for (const e of p.edits) {
    e.skip = p.text.includes(e.done);
    if (!e.skip && !p.text.includes(e.find)) { if (e.optional) { e.skip = true; console.warn('note: optional anchor missing in ' + p.file + ': ' + e.find); } else problems.push(p.file + ': anchor not found -> ' + e.find.slice(0, 80)); }
  }
}
if (problems.length) { console.error('NOT APPLIED (nothing was written):\n  ' + problems.join('\n  ')); process.exit(1); }
for (const p of plan) {
  let t = p.text, n = 0;
  for (const e of p.edits) if (!e.skip) { t = t.replace(e.find, () => e.repl.replace(/\n/g, p.nl)); n++; }
  if (n) { fs.writeFileSync(p.file + '.9c.bak', p.text); fs.writeFileSync(p.file, t); console.log(p.file + ': ' + n + ' edit(s) applied'); }
  else console.log(p.file + ': already applied');
}