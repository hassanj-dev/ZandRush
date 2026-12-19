// rampTests.js - run with: node src/world/rampTests.js
import { RAMP, rampChance, rampBarricadeZ, rampCoinsZ } from './rampLogic.js';
import { stepVertical, clearsObstacle, rampHeight } from '../game/VehiclePhysics.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const lv = { difficulty: 0.5 };
ok('no ramps on bridges', rampChance(lv, 0.5, true, 500) === 0);
ok('no ramps near the start', rampChance(lv, 0.5, false, RAMP.minZ - 1) === 0);
ok('chance is small but positive on land', rampChance(lv, 0, false, 500) > 0.03 && rampChance(lv, 1, false, 500) < 0.2);
ok('harder level / later ramp gives more ramps', rampChance({ difficulty: 0.9 }, 0.5, false, 500) > rampChance({ difficulty: 0.1 }, 0.5, false, 500) && rampChance(lv, 1, false, 500) > rampChance(lv, 0, false, 500));
ok('null level does not crash', rampChance(null, 0, false, 500) > 0);
ok('barricade is after the ramp top, coins after the barricade', rampBarricadeZ(100, 2.2) > 100 + 2.2 && rampCoinsZ(100, 2.2) > rampBarricadeZ(100, 2.2));

// Full simulation: drive up a default ramp at several speeds, then check the barricade placed by rampBarricadeZ.
function jump(speed, brakeLate) {
  const rz = 100, hd = RAMP.hd, slope = RAMP.h / (2 * hd), barZ = rampBarricadeZ(rz, hd), barH = 1.35;
  let z = rz - hd - 6, py = 0, vy = 0, grounded = true, cleared = false, hit = false, landedAt = null, dt = 1 / 60;
  for (let i = 0; i < 600; i++) {
    const h = rampHeight(0, rz, RAMP.hw, hd, RAMP.h, 0, z);
    const r = stepVertical(py, vy, grounded, h === null ? 0 : h, slope, speed, dt);
    py = r.py; vy = r.vy; grounded = r.grounded; z += speed * dt;
    if (Math.abs(z - barZ) < 0.3 + 1.7) { if (clearsObstacle(py, barH)) cleared = true; else hit = true; }
    if (r.landed) { landedAt = z; break; }
  }
  return { cleared, hit, landedAt, barZ };
}
for (const sp of [19, 22, 26, 32]) { const r = jump(sp); ok(`speed ${sp}: lands after the barricade`, r.landedAt > r.barZ + 1.7); }
ok('speed 19: barricade is cleared (no hit overlap)', !jump(19).hit);
ok('speed 26: barricade is cleared (no hit overlap)', !jump(26).hit);
ok('speed 32: barricade is cleared (no hit overlap)', !jump(32).hit);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

