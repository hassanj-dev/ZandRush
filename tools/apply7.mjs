// Phase 7.1-7.3 wiring: GameState, GameManager, Spawner, HUD, main. All-or-nothing (nothing is written if any anchor fails), safe to run twice.
// Run from the game folder: node tools/apply7.mjs
import fs from 'node:fs';
const F = { gs: 'src/game/GameState.js', gm: 'src/game/GameManager.js', sp: 'src/world/Spawner.js', hud: 'src/ui/HUD.js', mn: 'src/main.js' };
const args = process.argv.slice(2); Object.keys(F).forEach((k, i) => { if (args[i]) F[k] = args[i]; });
const MARK = '/*7*/';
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
const regexAll = (re, to, min) => s => {
  const n = (s.match(re) || []).length;
  if (n < min) throw new Error(`regex ${re} matched ${n}x (need >= ${min})`);
  return s.replace(re, to);
};

const GS = [
  rep('  slow: 0,                  // post-hit slowdown (renamed in Phase 7 before Slow Motion exists)',
      '  hitSlow: 0,               // post-hit slowdown ' + MARK + '\n  mega: 0, shield: 0, slowmo: 0, slowK: 0,   // power-up timers (s) and the smoothed slow-motion factor 0..1\n  dmg: 0,                   // fractional damage carried between hits (vehicle durability)')
];

const GM = [
  rep("import { applyDamage, hitSpeedMul, hitKnockMul } from './vehicleTuning.js';",
      "import { applyDamage, hitSpeedMul, hitKnockMul } from './vehicleTuning.js';\nimport { POWERUPS } from '../config/powerups.js'; " + MARK + "\nimport { applyPickup, tickPowers, absorbHit, boostAdd, trafficVz } from '../world/powerLogic.js';"),
  regexAll(/\bS\.slow\b/g, 'S.hitSlow', 4),                              // rename: post-hit slowdown is NOT slow-motion
  rep('magnet: 0, slow: 0, spawnZ: FIRST_OBSTACLE_Z,', 'magnet: 0, hitSlow: 0, mega: 0, shield: 0, slowmo: 0, slowK: 0, spawnZ: FIRST_OBSTACLE_Z,'),
  rep('scene.add(playerGroup);',
      `scene.add(playerGroup);
  // shield bubble: one shared sphere, scaled to the car's hitbox each frame
  const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x38d6b3, transparent: true, opacity: 0.28, depthWrite: false, fog: false }));
  shieldMesh.visible = false; shieldMesh.position.y = 0.8; playerGroup.add(shieldMesh);`),
  rep('  function updateEntities(dt, playing) {',
`  // ---------- power-ups (table: config/powerups.js, rules: world/powerLogic.js) ----------
  function collectPower(e) {
    const def = POWERUPS[e.type];
    if (!def) return;
    const r = applyPickup(S, e.type, { baseMax: levelManager.active ? levelManager.active.maxHealth : S.maxHearts });
    S.score += r.score;
    if (def.meter) S.nitro = addNitro(S.nitro, def.meter);
    if (r.hearts) hud.updateHearts();
    if (def.toast) hud.toast(def.toast, 1000);
    hud.pop(r.note);
  }

  function updateEntities(dt, playing) {`),
  rep('function hurt(e) {', "function hurt(e) {\n    if (absorbHit(S)) { knock(e, 0); S.invuln = 1; S.shake = Math.max(S.shake, 0.3); hud.pop('SHIELD BLOCKED!'); return; }   // shield: absorbs one hit, then pops"),
  rep('if (e.vz) e.z += e.vz * dt;', "if (e.vz) e.z += (e.type === 'car' ? trafficVz(e.vz, S.speed, S.slowK) : e.vz) * dt;   // slow-mo only changes moving traffic"),
  rep("} else if (e.type === 'nitro' || e.type === 'magnet' || e.type === 'repair') {", '} else if (POWERUPS[e.type]) {'),
  between("else if (e.type === 'nitro') {", 'else if (S.boost > 0) smash(e);', 'else if (POWERUPS[e.type]) { collectPower(e); store.remove(i); }\n      '),
  rep('S.invuln = Math.max(0, S.invuln - dt);',
      'S.invuln = Math.max(0, S.invuln - dt);\n      tickPowers(S, dt); S.slowK += ((S.slowmo > 0 ? 1 : 0) - S.slowK) * (1 - Math.exp(-4 * dt));'),
  rep('boost: S.boost > 0 ? BOOST_ADD : 0,', 'boost: boostAdd(S),'),
  rep('vehicles.updateFlames(S.boost > 0);',
      `vehicles.updateFlames(S.boost > 0);
    shieldMesh.visible = S.shield > 0 && (S.shield > 2 || Math.floor(S.time * 8) % 2 === 0);   // blinks in the last 2 s
    if (shieldMesh.visible) shieldMesh.scale.set(S.hw * 1.7, 1.0, S.hd * 1.45);`),
  rep('return { init, start, update, onModelsReady, resetGame, loadActive, getBest: () => best };',
      "return { init, start, update, onModelsReady, resetGame, loadActive, getBest: () => best,\n    givePower: id => { if (!POWERUPS[id]) return null; collectPower({ type: id }); return { boost: +S.boost.toFixed(1), mega: +S.mega.toFixed(1), shield: +S.shield.toFixed(1), slowmo: +S.slowmo.toFixed(1), magnet: +S.magnet.toFixed(1), hearts: S.hearts, maxHearts: S.maxHearts }; } };")
];

const SP = [
  rep("import { rampChance, rampBarricadeZ, rampCoinsZ } from './rampLogic.js';", "import { rampChance, rampBarricadeZ, rampCoinsZ } from './rampLogic.js';\nimport { pickPowerup } from './powerLogic.js'; " + MARK),
  between('      const p = Math.random(), x = laneX(Math.floor(rnd(0, 4)));', '    }\n    return 0;',
`      const x = laneX(Math.floor(rnd(0, 4)));                  // pickup: weighted table pick (config/powerups.js)
      const id = pickPowerup(Math.random(), { hearts: S.hearts, maxHearts: S.maxHearts || MAX_HEARTS, baseMax: level ? level.maxHealth : MAX_HEARTS, progress: level ? clamp(S.pz / level.length, 0, 1) : 0 });
      powerups.spawn(id, x, z);
`)
];

const HUD = [
  rep("import { S, mult } from '../game/GameState.js';", "import { S, mult } from '../game/GameState.js';\nimport { activeChips } from '../world/powerLogic.js'; " + MARK + "\nimport { ICONS } from '../config/powerups.js';"),
  between('    const parts = [];', '    if (str !== lastPow)',
`    const str = activeChips(S).map(c => \`<span style="border-color:\${c.color}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="\${c.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px"><path d="\${ICONS[c.icon]}"/></svg>\${c.name} \${c.left.toFixed(1)}s</span>\`).join('');
`)
];

const MN = [
  rep('god() { S.hearts = 99; hud.updateHearts(); },',
      "god() { S.hearts = 99; hud.updateHearts(); },\n      power: id => game.givePower(id),                          // dev: apply a power-up now (nitro|mega|magnet|shield|slowmo|repair|life) " + MARK + "\n      drop: id => powerups.spawn(id, 0, S.pz + 25),             // dev: place a pickup 25 m ahead in the middle of the road")
];

function run(file, steps) {
  const s0 = fs.readFileSync(file, 'utf8');
  if (s0.includes(MARK)) { console.log(file + ': already patched'); return null; }
  return steps.reduce((s, f) => f(s), s0);
}
const jobs = [[F.gs, GS], [F.gm, GM], [F.sp, SP], [F.hud, HUD], [F.mn, MN]], out = [];
try { for (const [f, st] of jobs) out.push([f, run(f, st)]); }
catch (e) { console.error('NOT patched (nothing written): ' + e.message); process.exit(1); }
for (const [f, s] of out) if (s !== null) { fs.writeFileSync(f, s); console.log('patched ' + f); }
