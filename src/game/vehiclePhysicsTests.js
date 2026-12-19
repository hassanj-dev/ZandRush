// vehiclePhysicsTests.js - run with: node src/game/vehiclePhysicsTests.js
import { PHYS, targetSpeed, stepSpeed, stepSteer } from './VehiclePhysics.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const run = (speed, o, seconds, dt = 1 / 60) => {
  const t = targetSpeed(o);
  for (let i = 0; i < seconds / dt; i++) speed = stepSpeed(speed, t, dt, o);
  return speed;
};

// --- targets ---
ok('no input -> target is the cruise speed', targetSpeed({ cruise: 21 }) === 21);
ok('throttle -> top speed (above cruise)', targetSpeed({ cruise: 21, throttle: true }) === PHYS.topSpeed);
ok('throttle never lowers a cruise above top', targetSpeed({ cruise: 40, throttle: true }) === 40);
ok('brake -> min speed', targetSpeed({ cruise: 21, brake: true }) === PHYS.minSpeed);
ok('brake beats throttle', targetSpeed({ cruise: 21, throttle: true, brake: true }) === PHYS.minSpeed);
ok('nitro adds on top', targetSpeed({ cruise: 21, boost: 16 }) === 37);
ok('hit slowdown multiplies the whole target', near(targetSpeed({ cruise: 20, boost: 0, slowMul: 0.55 }), 11));
ok('target never negative', targetSpeed({ cruise: 5, slowMul: 0 }) === 0);

// --- speed integration ---
ok('auto-cruise: converges to cruise with no keys', near(run(10, { cruise: 20 }, 5), 20));
ok('auto-cruise: also from above', near(run(30, { cruise: 20 }, 5), 20));
ok('throttle reaches top speed and stays', near(run(19, { cruise: 19, throttle: true }, 5), PHYS.topSpeed));
ok('throttle accel ~ 18 m/s^2 (19 -> 32 in ~0.72 s)', run(19, { cruise: 19, throttle: true }, 0.4) > 25 && run(19, { cruise: 19, throttle: true }, 0.4) < 27);
ok('brake reaches min speed and never goes below', near(run(30, { cruise: 20, brake: true }, 5), PHYS.minSpeed));
ok('braking is faster than coasting down', run(30, { cruise: 20, brake: true }, 0.3) < run(30, { cruise: 20 }, 0.3));
ok('huge dt does not overshoot', stepSpeed(10, 20, 5, { throttle: true }) === 20 && stepSpeed(30, 9, 5, { brake: true }) === 9);
ok('forced (after a hit) slows at brake rate', near(stepSpeed(20, 0, 0.1, { forced: true }), 20 - PHYS.brakeDecel * 0.1));
ok('speed never NaN or negative over a long random run', (() => {
  let s = 19;
  for (let i = 0; i < 5000; i++) {
    const o = { cruise: 19 + Math.random() * 7, throttle: Math.random() < 0.5, brake: Math.random() < 0.3, boost: Math.random() < 0.1 ? 16 : 0, slowMul: Math.random() < 0.1 ? 0.55 : 1 };
    s = stepSpeed(s, targetSpeed(o), 0.033, o);
    if (!Number.isFinite(s) || s < 0) return false;
  }
  return true;
})());

// --- steering ---
const steer = (dir, speed, seconds, o = {}) => {
  let st = { input: 0, vx: 0 };
  for (let i = 0; i < seconds * 60; i++) st = stepSteer(st.input, st.vx, dir, speed, 1 / 60, o);
  return st;
};
ok('screen-right moves toward world -X', steer(1, 19, 1).vx < -5);
ok('screen-left moves toward world +X', steer(-1, 19, 1).vx > 5);
ok('input is smoothed (not instant)', stepSteer(0, 0, 1, 19, 1 / 60).input < 0.3);
ok('steering has inertia (vx not instant)', Math.abs(stepSteer(0, 0, 1, 19, 1 / 60).vx) < 2);
ok('full lock reaches about steerSpeed at cruise', near(Math.abs(steer(1, 19, 3).vx), 11, 0.3));
ok('slow car steers weaker', Math.abs(steer(1, 6, 3).vx) < Math.abs(steer(1, 19, 3).vx) * 0.8);
ok('fast car steers a little stronger, capped', Math.abs(steer(1, 40, 3).vx) <= 11 * 1.1 + 0.3);
ok('rain slows the response', Math.abs(steer(1, 19, 0.15, { rain: 1 }).vx) < Math.abs(steer(1, 19, 0.15, { rain: 0 }).vx));
ok('releasing the keys returns vx to ~0', Math.abs((() => { let st = steer(1, 19, 1); for (let i = 0; i < 180; i++) st = stepSteer(st.input, st.vx, 0, 19, 1 / 60); return st.vx; })()) < 0.05);
ok('sensitivity scales steering', Math.abs(steer(1, 19, 3, { sens: 1.5 }).vx) > Math.abs(steer(1, 19, 3, { sens: 1 }).vx) * 1.4);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
