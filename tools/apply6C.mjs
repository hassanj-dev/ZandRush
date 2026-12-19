// Phase 6.3-6.6 wiring: patches src/game/GameManager.js and src/main.js. All-or-nothing, safe to run twice.
// Run from the game folder: node tools/apply6C.mjs   (or: node tools/apply6C.mjs <GameManager.js> <main.js>)
import fs from 'node:fs';
const gmF = process.argv[2] || 'src/game/GameManager.js', mnF = process.argv[3] || 'src/main.js';
const MARK = '/*6C*/';
const rep = (a, b) => s => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`anchor found ${n}x (need exactly 1): ${a.slice(0, 80)}`);
  return s.replace(a, () => b);
};
const replaceFunction = (startMark, endMark, text) => s => {
  const i = s.indexOf(startMark), j = s.indexOf(endMark);
  if (i < 0 || j < i || s.indexOf(startMark, i + 1) >= 0) throw new Error('cannot find unique function: ' + startMark);
  return s.slice(0, i) + text + s.slice(j);
};
const GM = [
  rep("} from './VehiclePhysics.js';", "} from './VehiclePhysics.js';\nimport { applyDamage, hitSpeedMul, hitKnockMul } from './vehicleTuning.js'; " + MARK),
  rep('hud, levelManager }) {', 'hud, levelManager, vehicles }) {'),
  rep('const playerGroup = new THREE.Group();', 'const playerGroup = vehicles.group;                         // the vehicle manager owns the car model, flames and group'),
  rep('S.hearts--; S.invuln = INVULN_TIME; S.slow = 0.9; S.speed *= 0.7;',
      'const dm = applyDamage(S.dmg || 0, vehicles.tuning.durability); S.dmg = dm.acc; S.hearts = Math.max(0, S.hearts - dm.lost);   // durability scales damage\n    S.invuln = INVULN_TIME; S.slow = 0.9; S.speed *= hitSpeedMul(vehicles.tuning.durability);'),
  rep('S.vx = hitKnock(S.px, e.x, S.speed);', 'S.vx = hitKnock(S.px, e.x, S.speed) * hitKnockMul(vehicles.tuning.durability);'),
  rep('skidAcc = 0; winT = 0; winWave = 0; railCd = 0; S.perfWarm = 0;', 'skidAcc = 0; winT = 0; winWave = 0; railCd = 0; S.perfWarm = 0; S.dmg = 0;'),
  rep('slowMul: S.slow > 0 ? 0.55 : 1 });', 'slowMul: S.slow > 0 ? 0.55 : 1 }, vehicles.tuning.phys);'),
  rep('forced: S.slow > 0 });', 'forced: S.slow > 0 }, vehicles.tuning.phys);'),
  rep('steerSpeed: STEER_SPEED,', 'steerSpeed: vehicles.tuning.steerSpeed,'),
  rep('flames.forEach(f => { f.visible = S.boost > 0; f.scale.set(1, 0.8 + Math.random() * 0.7, 1); });', 'vehicles.updateFlames(S.boost > 0);'),
  replaceFunction('  function buildPlayer() {', '  function onModelsReady() {',
    '  function buildPlayer() {\n    vehicles.equipSelected();                                  // model, hitbox (S.hw/S.hd), flames, headlight, tuning\n  }\n\n')
];
const MN = [
  rep("import { createGameLoop } from './game/GameLoop.js';", "import { createGameLoop } from './game/GameLoop.js';\nimport { createSaveSystem } from './systems/SaveSystem.js'; " + MARK + "\nimport { createProgress } from './campaign/ProgressManager.js';\nimport { createRewards } from './campaign/RewardManager.js';\nimport { createVehicleStore } from './systems/VehicleStore.js';\nimport { createVehicleManager } from './game/VehicleManager.js';"),
  rep('const particles = createParticles(engine);',
`const particles = createParticles(engine);
  let storage;                                                // save + vehicles (Phase 6). Blocked localStorage falls back to memory.
  try { storage = window.localStorage; storage.getItem('desertDeliverySave'); }
  catch (e) { const m = {}; storage = { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
  const saveSys = createSaveSystem(storage); saveSys.load();
  const progress = createProgress({ saveSys, levels: LEVELS });
  const rewards = createRewards({ saveSys, progress });
  const vstore = createVehicleStore({ saveSys, rewards, progress });
  const vehicles = createVehicleManager({ engine, store: vstore, state: S });`),
  rep('particles, input, hud, levelManager });', 'particles, input, hud, levelManager, vehicles });'),
  rep('god() { S.hearts = 99; hud.updateHearts(); },',
`god() { S.hearts = 99; hud.updateHearts(); },
      car(id) { const c = vehicles.equip(id); return { id: c.id, hitbox: [+c.hw.toFixed(2), +c.hd.toFixed(2)], tuning: vehicles.tuning }; },   // dev: ignores ownership
      coins(n) { rewards.earn(n); return rewards.wallet; },
      buy: id => vstore.buy(id), select: id => { const r = vstore.select(id); if (r.ok) vehicles.equipSelected(); return r; },
      paint: hex => vehicles.setPaint(hex), wheels: id => vehicles.setWheels(id), trail: id => vehicles.setTrail(id),`)
];
function run(file, steps) {
  const s0 = fs.readFileSync(file, 'utf8');
  if (s0.includes(MARK)) { console.log(file + ': already patched'); return null; }
  return steps.reduce((s, f) => f(s), s0);
}
let a, b;
try { a = run(gmF, GM); b = run(mnF, MN); } catch (e) { console.error('NOT patched (nothing written): ' + e.message); process.exit(1); }
if (a !== null) { fs.writeFileSync(gmF, a); console.log('patched ' + gmF); }
if (b !== null) { fs.writeFileSync(mnF, b); console.log('patched ' + mnF); }
