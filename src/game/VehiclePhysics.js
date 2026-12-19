// VehiclePhysics.js - arcade speed + steering maths. Pure (no THREE, no DOM): testable in Node.
// Phase 5A: throttle / brake / auto-cruise, speed limits, steering inertia.
// Later sub-phases add handbrake drift, wet grip, vertical axis and per-vehicle stats here.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const PHYS = {
  minSpeed: 9,        // brake floor (m/s): you can slow down a lot but never stop
  topSpeed: 32,       // throttle ceiling without nitro
  accel: 18,          // m/s^2 while holding throttle
  coastAccel: 14,     // m/s^2 when auto-cruise speeds you up
  brakeDecel: 34,     // m/s^2 while braking or after a hit
  coastDecel: 9       // m/s^2 when auto-cruise slows you down
};

// Speed the car is trying to reach. Brake beats throttle; no input = auto-cruise (game playable without W).
// boost = extra m/s from nitro, slowMul = post-hit slowdown multiplier (1 = none).
export function targetSpeed({ cruise, throttle, brake, boost = 0, slowMul = 1 }, phys = PHYS) {
  let t = cruise;
  if (brake) t = phys.minSpeed;
  else if (throttle) t = Math.max(cruise, phys.topSpeed);
  return Math.max(0, (t + boost) * slowMul);
}

// Moves speed toward target at a constant rate (never overshoots, never negative).
export function stepSpeed(speed, target, dt, { throttle = false, brake = false, forced = false } = {}, phys = PHYS) {
  if (target > speed) return Math.min(target, speed + (throttle ? phys.accel : phys.coastAccel) * dt);
  return Math.max(target, speed - ((brake || forced) ? phys.brakeDecel : phys.coastDecel) * dt);
}

// Steering with inertia. dir in -1..1 (screen-right = +1, which moves the car toward world -X).
// Returns the new smoothed input and lateral velocity.
//  - input is smoothed so keyboard taps feel analog,
//  - steering is weaker at low speed,
//  - rain (0..1) slows the response (long slide).
export function stepSteer(input, vx, dir, speed, dt, { steerSpeed = 11, rain = 0, sens = 1, ref = 19 } = {}) {
  const inp = input + (dir - input) * (1 - Math.exp(-14 * dt));
  const speedF = clamp(0.55 + 0.45 * speed / ref, 0.55, 1.1);
  const k = 9 - 6 * rain;
  const target = -inp * steerSpeed * speedF * sens;
  return { input: inp, vx: vx + (target - vx) * (1 - Math.exp(-k * dt)) };
}
