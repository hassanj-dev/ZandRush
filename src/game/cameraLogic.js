// cameraLogic.js - pure camera mode definitions and selection helpers.
export const CAMERA_MODES = Object.freeze([
  Object.freeze({ id: 'firstPerson', label: 'FIRST PERSON', fov: 68 }),
  Object.freeze({ id: 'hood', label: 'HOOD CAMERA', fov: 62 }),
  Object.freeze({ id: 'thirdPerson', label: 'THIRD PERSON', fov: 60 }),
  Object.freeze({ id: 'classic', label: 'CLASSIC VIEW', fov: null })   // the original high isometric camera
]);

export const DEFAULT_CAMERA_MODE = 'thirdPerson';
const IDS = new Set(CAMERA_MODES.map(mode => mode.id));

export function normalizeCameraMode(value) {
  return IDS.has(value) ? value : DEFAULT_CAMERA_MODE;
}

export function nextCameraMode(value) {
  const current = normalizeCameraMode(value);
  const index = CAMERA_MODES.findIndex(mode => mode.id === current);
  return CAMERA_MODES[(index + 1) % CAMERA_MODES.length].id;
}

export function cameraLerpAlpha(dt, sensitivity = 1) {
  const delta = Number.isFinite(Number(dt)) ? Math.max(0, Number(dt)) : 0;
  const speed = Number.isFinite(Number(sensitivity)) ? Math.min(2, Math.max(0.5, Number(sensitivity))) : 1;
  return 1 - Math.exp(-5 * speed * delta);
}

