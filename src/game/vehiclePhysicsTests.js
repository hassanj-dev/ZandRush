// vehiclePhysicsTests.js - run with: node src/game/vehiclePhysicsTests.js
import { PHYS, DRIFT, NITRO, AIR, targetSpeed, stepSpeed, stepSteer, driftDrag, addNitro, stepNitro, stepSpring, hitKnock, railLimit, rampHeight, launchVelocity, clearsObstacle, stepVertical } from './VehiclePhysics.js';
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


// --- handbrake drift ---
ok('drift: slower response early on than normal steering', Math.abs(steer(1, 19, 0.15, { drift: true }).vx) < Math.abs(steer(1, 19, 0.15).vx));
ok('drift: reaches a bigger sideways speed in the end', Math.abs(steer(1, 19, 4, { drift: true }).vx) > Math.abs(steer(1, 19, 4).vx) * 1.2);
ok('drift in rain slides even longer', Math.abs(steer(1, 19, 0.3, { drift: true, rain: 1 }).vx) < Math.abs(steer(1, 19, 0.3, { drift: true }).vx));
ok('driftDrag loses speed but never below brake floor', driftDrag(20, 0.5) < 20 && driftDrag(20, 100) === PHYS.minSpeed);
ok('driftDrag never speeds a slow car up', driftDrag(5, 1) === 5);

// --- nitro ---
ok('nitro: not held -> meter unchanged, boost decays', (() => { const r = stepNitro(50, 1, false, 0.5); return r.meter === 50 && near(r.boost, 0.5); })());
ok('nitro: holding burns the meter at the burn rate', near(stepNitro(100, 0, true, 1).meter, 100 - NITRO.burn));
ok('nitro: holding keeps boost on', stepNitro(100, 0, true, 0.016).boost > 0);
ok('nitro: empty meter cannot boost', stepNitro(0, 0, true, 0.1).boost === 0);
ok('nitro: meter never negative, ends after a few seconds', (() => { let m = 100, b = 0, t = 0; while (m > 0 && t < 20) { const r = stepNitro(m, b, true, 0.033); m = r.meter; b = r.boost; t += 0.033; } return m === 0 && t > 3.5 && t < 4.5; })());
ok('nitro: boost fades right after release', (() => { let r = stepNitro(50, 0, true, 0.033); for (let i = 0; i < 20; i++) r = stepNitro(r.meter, r.boost, false, 0.033); return r.boost === 0; })());
ok('addNitro caps at max, never below 0', addNitro(90, 50) === NITRO.max && addNitro(5, -50) === 0);
ok('pickup gives a shorter 4.5 s boost and a quarter meter', NITRO.pickupBoost === 4.5 && NITRO.pickupFill === 25);

// --- suspension spring ---
ok('spring converges to target', (() => { let s = { pos: 0, vel: 0 }; for (let i = 0; i < 120; i++) s = stepSpring(s.pos, s.vel, 0.1, 1 / 60); return near(s.pos, 0.1, 0.002); })());
ok('spring stable at big dt', (() => { let s = { pos: 0, vel: 0 }; for (let i = 0; i < 300; i++) { s = stepSpring(s.pos, s.vel, 0.2, 0.033); if (!Number.isFinite(s.pos) || Math.abs(s.pos) > 1) return false; } return true; })());
ok('spring overshoot is small', (() => { let s = { pos: 0, vel: 0 }, mx = 0; for (let i = 0; i < 120; i++) { s = stepSpring(s.pos, s.vel, 0.1, 1 / 60); mx = Math.max(mx, s.pos); } return mx < 0.1 * 1.3; })());

// --- hits and rails ---
ok('knock pushes away from the obstacle', hitKnock(1, 0, 20) > 0 && hitKnock(-1, 0, 20) < 0);
ok('knock strength is bounded 3..6', Math.abs(hitKnock(1, 0, 0)) === 3 && Math.abs(hitKnock(1, 0, 100)) === 6);
ok('railLimit matches the old constant for the old hitbox', near(railLimit(0.8), 5.66));
ok('wider car has a smaller rail limit', railLimit(1.0) < railLimit(0.8));

// --- ramps + vertical ---
ok('ramp: start edge 0, top edge rh, middle rh/2', near(rampHeight(0, 100, 1.5, 2.2, 1.4, 0, 97.8), 0) && near(rampHeight(0, 100, 1.5, 2.2, 1.4, 0, 102.2), 1.4) && near(rampHeight(0, 100, 1.5, 2.2, 1.4, 0, 100), 0.7));
ok('ramp: null outside its footprint', rampHeight(0, 100, 1.5, 2.2, 1.4, 2, 100) === null && rampHeight(0, 100, 1.5, 2.2, 1.4, 0, 110) === null);
ok('launch velocity is bounded', launchVelocity(0.3, 5) === AIR.minVy && launchVelocity(0.5, 60) === AIR.maxVy);
ok('clearsObstacle: high enough clears, low does not, undefined never', clearsObstacle(1.3, 1.35) && !clearsObstacle(0.2, 1.35) && !clearsObstacle(5, undefined));
ok('grounded on flat ground stays at 0', (() => { const r = stepVertical(0, 0, true, 0, 0, 20, 0.016); return r.py === 0 && r.grounded && !r.landed; })());
ok('climbing a ramp follows the surface', (() => { const r = stepVertical(0.5, 0, true, 0.8, 0.3, 20, 0.016); return r.py === 0.8 && r.grounded; })());
ok('leaving the ramp top launches the car', (() => { const r = stepVertical(1.4, 0, true, 0, 0.32, 20, 0.016); return !r.grounded && r.vy > 5; })());
ok('flight lands, never goes below ground, has airtime 0.5..1.5 s, reports impact', (() => {
  let st = { py: 1.4, vy: 0, grounded: true }, t = 0, impact = 0, minPy = 9;
  for (let i = 0; i < 400 && t < 5; i++) {
    st = stepVertical(st.py, st.vy, st.grounded, 0, 0.32, 20, 0.016); t += 0.016; minPy = Math.min(minPy, st.py);
    if (st.landed) { impact = st.impact; break; }
  }
  return st.landed && minPy >= 0 && t > 0.5 && t < 1.5 && impact > 5;
})());
ok('flat-ground car with slope 0 never jumps', (() => { const r = stepVertical(0.3, 0, true, 0, 0, 20, 0.016); return r.vy <= 0; })());
ok('apex of a typical launch clears a 1.35 m barricade', (() => { let st = { py: 1.4, vy: 0, grounded: true }, mx = 0; for (let i = 0; i < 200; i++) { st = stepVertical(st.py, st.vy, st.grounded, 0, 0.32, 20, 0.016); mx = Math.max(mx, st.py); if (st.landed) break; } return mx > 1.5; })());

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

