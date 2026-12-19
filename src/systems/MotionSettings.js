// MotionSettings.js - pure helpers for accessible motion and optional haptics.
export function resolveReduceMotion(mode, systemPrefersReduced = false) {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return !!systemPrefersReduced;
}

export function safeVibrationDuration(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(250, Math.max(1, Math.round(n)));
}

export function shakeImpulse(amount, reduceMotion = false) {
  if (reduceMotion) return 0;
  const n = Number(amount);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function cameraShakeAmount(shake, boosted, reduceMotion = false) {
  if (reduceMotion) return 0;
  const n = Number(shake);
  return (Number.isFinite(n) && n > 0 ? n : 0) + (boosted ? 0.08 : 0);
}

export function cameraFovTarget({ baseFov, boosted = false, won = false, speed = 0, baseSpeed = 0, reduceMotion = false }) {
  const base = Number.isFinite(Number(baseFov)) ? Number(baseFov) : 26;
  if (reduceMotion) return base;
  const v = Number(speed), b = Number(baseSpeed);
  const speedPunch = Number.isFinite(v) && Number.isFinite(b) ? Math.min(3, Math.max(0, (v - b) * 0.2)) : 0;
  return base + (boosted ? 9 : 0) + (won ? 5 : 0) + speedPunch;
}
