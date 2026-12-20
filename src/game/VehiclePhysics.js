// VehiclePhysics.js - arcade speed + steering maths. Pure (no THREE, no DOM): testable in Node.
// Phase 5A: throttle / brake / auto-cruise, speed limits, steering inertia.
// Later sub-phases add handbrake drift, wet grip, vertical axis and per-vehicle stats here.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const DRIFT = { minSpeed: 12, minLateral: 2.2, steerBoost: 1.35, gripK: 0.5, speedLoss: 7, scorePerMetre: 0.6, nitroPerSec: 5, minRun: 8 };
export const NITRO = { max: 100, burn: 26, pickupFill: 25, pickupBoost: 4.5, closeCallFill: 4, start: 12 };
export const AIR = { gravity: 24, launchBoost: 1.5, minVy: 6, maxVy: 12, clearK: 0.9 };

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
export function stepSteer(input, vx, dir, speed, dt, { steerSpeed = 11, rain = 0, sens = 1, ref = 19, drift = false } = {}) {
  const inp = input + (dir - input) * (1 - Math.exp(-14 * dt));
  const speedF = clamp(0.55 + 0.45 * speed / ref, 0.55, 1.1);
  const k = (9 - 6 * rain) * (drift ? DRIFT.gripK : 1);                 // handbrake: grip loss, long slide
  const target = -inp * steerSpeed * (drift ? DRIFT.steerBoost : 1) * speedF * sens;
  return { input: inp, vx: vx + (target - vx) * (1 - Math.exp(-k * dt)) };
}

// ---- handbrake drift ----
// Speed lost while the handbrake slides the car (never pushes you below the brake floor).
export const driftDrag = (speed, dt) => (speed <= PHYS.minSpeed ? speed : Math.max(PHYS.minSpeed, speed - DRIFT.speedLoss * dt));

// ---- nitro: a meter (0..max) burned by holding the key; pickups also give a timed boost ----
export const addNitro = (meter, amount) => clamp(meter + amount, 0, NITRO.max);
export function stepNitro(meter, boost, want, dt) {
  boost = Math.max(0, boost - dt);
  if (want && meter > 0) { meter = Math.max(0, meter - NITRO.burn * dt); boost = Math.max(boost, 0.15); }
  return { meter, boost };
}

// ---- suspension: critically-ish damped spring for visual pitch / roll ----
export function stepSpring(pos, vel, target, dt, k = 140, c = 16) {
  dt = Math.min(dt, 0.05);
  vel += (k * (target - pos) - c * vel) * dt;
  return { pos: pos + vel * dt, vel };
}

// ---- hits / rails ----
export const hitKnock = (px, ex, speed) => (px >= ex ? 1 : -1) * clamp(3 + speed * 0.1, 3, 6);
export const railLimit = (hw, railX = 6.6, thick = 0.28) => railX - thick / 2 - hw;

// ---- vertical axis + ramps ----
// Ramp surface height under (px,pz), or null when the point is not on the ramp. The ramp rises toward +Z.
export function rampHeight(rx, rz, hw, hd, rh, px, pz) {
 if (Math.abs(px - rx) > hw + 1e-6 || Math.abs(pz - rz) > hd + 1e-6) return null;
  return clamp(rh * (pz - (rz - hd)) / (2 * hd), 0, rh);
}
export const launchVelocity = (slope, speed) => clamp(slope * speed * AIR.launchBoost, AIR.minVy, AIR.maxVy);
// Low obstacles are cleared when the car is high enough. h undefined = not clearable.
export const clearsObstacle = (py, h) => h !== undefined && py >= h * AIR.clearK;

// One vertical step. grounded cars follow the ground height gy; when the ground drops away (end of a ramp) the car launches.
export function stepVertical(py, vy, grounded, gy, slope, speed, dt) {
  if (grounded) {
    if (gy >= py - 0.12) return { py: gy, vy: 0, grounded: true, landed: false, impact: 0 };
    vy = slope > 0 ? launchVelocity(slope, speed) : 0; grounded = false;
  }
  vy -= AIR.gravity * dt; py += vy * dt;
  if (py <= gy && vy <= 0) return { py: gy, vy: 0, grounded: true, landed: true, impact: -vy };
  return { py, vy, grounded: false, landed: false, impact: 0 };
}

