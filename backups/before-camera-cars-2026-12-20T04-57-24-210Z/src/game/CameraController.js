// CameraController.js - the sole owner of the gameplay camera.
// GaragePreview deliberately remains a separate owner while the garage is open.
import { cameraShakeAmount, cameraFovTarget } from '../systems/MotionSettings.js';
import { CAMERA_MODES, DEFAULT_CAMERA_MODE, cameraLerpAlpha, nextCameraMode, normalizeCameraMode } from './cameraLogic.js';

const DRIVER_ANCHOR_NAMES = /^(drivercamera|cockpitcamera|driverview|cockpitview|drivercameraanchor)$/i;

export function createCameraController({ engine, vehicles, state, baseSpeed = 19, onModeChange = null }) {
  const camera = engine.camera;
  const carGroup = vehicles.group;
  const currentLook = new THREE.Vector3(0, 0, 8);
  const shakeOffset = new THREE.Vector3();
  const targetPosition = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  const carPos = new THREE.Vector3();
  const relPos = new THREE.Vector3();
  const relLook = new THREE.Vector3();
  const rig = { firstPerson: { y: 1.1, z: 0.0, look: 38, drop: 0.35 }, hood: { y: 1.0, z: 0.45, look: 42, drop: 0.8 } };   // z is a fraction of the hitbox half-length; tune live with __dbg.camera.tune()
  let mode = 'thirdPerson';
  let preferredMode = DEFAULT_CAMERA_MODE;
  let initialized = false;
  let suspended = false;
  let wasClose = false;
  let anchorCache = null;
  let anchorVehicleRef = null;
  let anchorSearchedAt = -Infinity;

  function findDriverAnchor() {
    const vehicleRef = vehicles.current || null;
    const now = Date.now();
    if (vehicleRef === anchorVehicleRef && (anchorCache || now - anchorSearchedAt < 1000)) return anchorCache;   // a missing anchor is retried (the GLB may finish loading late)
    anchorVehicleRef = vehicleRef; anchorSearchedAt = now;
    anchorCache = null;
    carGroup.traverse(node => {
      if (anchorCache) return;
      const name = String(node.name || '').replace(/[\s_-]/g, '');
      if ((node.userData && node.userData.cameraAnchor === true) || DRIVER_ANCHOR_NAMES.test(name)) anchorCache = node;
    });
    return anchorCache;
  }

  // Poses are built in world space from the game state (not from the car's pitch/roll/spin), so they never lag, spin or jitter with the body.
  function poseInto(modeId, outPos, outLook) {
    if (modeId === 'thirdPerson') {
      outPos.set(state.px + 16, 17 + state.py * 0.5, state.pz - 16);
      outLook.set(state.px, state.py * 0.6, state.pz + 8);
      return;
    }
    const r = rig[modeId] || rig.hood;
    const hd = Math.max(1.0, Number(state.hd) || 1.5);
    const yaw = ((carGroup.rotation && carGroup.rotation.y) || 0) * 0.6;   // soften drift swing so the view stays readable
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const anchor = modeId === 'firstPerson' ? findDriverAnchor() : null;
    if (anchor) { carGroup.updateMatrixWorld(true); anchor.getWorldPosition(outPos); }
    else { const zo = r.z * hd; outPos.set(state.px + sin * zo, state.py + r.y, state.pz + cos * zo); }
    const rise = Math.max(-5, Math.min(5, -(Number(state.pitch) || 0) * r.look * 0.5));   // look up a ramp, down a landing
    outLook.set(outPos.x + sin * r.look, outPos.y - r.drop + rise, outPos.z + cos * r.look);
  }

  function applyFov(dt, won, reduceMotion) {
    const modeDef = CAMERA_MODES.find(item => item.id === mode) || CAMERA_MODES[2];
    const baseFov = modeDef.fov === null ? engine.baseFov : modeDef.fov;
    const target = cameraFovTarget({
      baseFov,
      boosted: state.boost > 0,
      won,
      speed: state.speed,
      baseSpeed,
      reduceMotion
    });
    if (Math.abs(camera.fov - target) > 0.01) {
      camera.fov += (target - camera.fov) * (1 - Math.exp(-6 * Math.max(0, dt)));
      camera.updateProjectionMatrix();
    }
  }

  function setMode(next, { instant = false, announce = true } = {}) {
    const normalized = normalizeCameraMode(next);
    if (normalized === mode) return false;
    mode = normalized;
    camera.near = mode === 'thirdPerson' ? 0.5 : 0.1;
    camera.updateProjectionMatrix();
    if (announce && typeof onModeChange === 'function') onModeChange(mode, CAMERA_MODES.find(item => item.id === mode).label);
    if (instant) snapToMode();
    return true;
  }

  function snapToMode() {
    poseInto(mode, targetPosition, targetLook);
    camera.position.copy(targetPosition);
    currentLook.copy(targetLook);
    camera.lookAt(currentLook);
    const def = CAMERA_MODES.find(item => item.id === mode) || CAMERA_MODES[2];
    camera.fov = def.fov === null ? engine.baseFov : def.fov;
    camera.updateProjectionMatrix();
    initialized = true; wasClose = false;
    shakeOffset.set(0, 0, 0);
  }

  function update(dt) {
    if (suspended || state.paused) return;
    const delta = Math.min(0.1, Math.max(0, Number(dt) || 0));
    const reducedMotion = !!(state.prefs && state.prefs.reduceMotion);
    const sensitivity = (state.prefs && state.prefs.cam) || 1;
    const alpha = cameraLerpAlpha(delta, sensitivity);
    const won = state.state === 'win';
    const effective = won ? 'thirdPerson' : mode;   // the victory spin would swing a cockpit camera 360 degrees
    const close = effective !== 'thirdPerson';

    // Remove the prior frame's shake before calculating the next camera position.
    camera.position.sub(shakeOffset);
    shakeOffset.set(0, 0, 0);

    poseInto(effective, targetPosition, targetLook);
    if (close && !reducedMotion) {
      targetPosition.x += Math.max(-0.035, Math.min(0.035, state.vx * 0.002));
      targetPosition.y += Math.sin(state.time * 7.5) * Math.min(0.012, Math.max(0, state.speed * 0.0002));
    }

    if (!initialized) {
      camera.position.copy(targetPosition); currentLook.copy(targetLook); initialized = true;
    } else if (close) {
      // Smooth only the OFFSET from the car. Smoothing the absolute position lags a 25 m/s car by ~5 m (camera ends up behind it).
      carPos.set(state.px, state.py, state.pz);
      if (!wasClose) { relPos.copy(camera.position).sub(carPos); relLook.copy(currentLook).sub(carPos); }
      relPos.lerp(targetPosition.sub(carPos), alpha);
      relLook.lerp(targetLook.sub(carPos), alpha);
      camera.position.copy(carPos).add(relPos);
      currentLook.copy(carPos).add(relLook);
    } else {
      // Chase view keeps the original trailing follow (absolute, frame-rate independent).
      camera.position.lerp(targetPosition, alpha);
      currentLook.lerp(targetLook, alpha);
    }
    wasClose = close;

    if (effective === 'thirdPerson') {
      const shake = cameraShakeAmount(state.shake, state.boost > 0, reducedMotion);
      if (shake > 0.01) {
        shakeOffset.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        camera.position.add(shakeOffset);
      }
    }
    // Always decay the gameplay shake accumulator, even in close camera modes.
    state.shake *= Math.exp(-6 * delta);

    camera.lookAt(currentLook);
    applyFov(delta, won, reducedMotion);
  }

  function reset() {
    mode = 'thirdPerson';
    camera.near = 0.5;
    camera.position.set(16, 17, -16);
    currentLook.set(0, 0, 8);
    camera.lookAt(currentLook);
    camera.fov = engine.baseFov;
    camera.updateProjectionMatrix();
    shakeOffset.set(0, 0, 0);
    initialized = true; wasClose = false;
  }

  return {
    update,
    reset,
    setMode,
    nextMode() { return setMode(nextCameraMode(mode)); },
    beginRun() { suspended = false; setMode(preferredMode, { announce: false }); snapToMode(); },   // a run can never start with the camera still owned by the garage
    setPreferredMode(value) { preferredMode = normalizeCameraMode(value); return preferredMode; },
    getMode: () => mode,
    getPreferredMode: () => preferredMode,
    getModeLabel: () => (CAMERA_MODES.find(item => item.id === mode) || CAMERA_MODES[2]).label,
    suspend() { suspended = true; },
    resume() { suspended = false; },
    isSuspended: () => suspended,
    tune(patch = {}) { ['firstPerson', 'hood'].forEach(k => { if (patch[k]) Object.assign(rig[k], patch[k]); }); return JSON.parse(JSON.stringify(rig)); },   // dev: __dbg.camera.tune({ hood: { y: 1.1, z: 0.5 } })
    hasCockpitCameraAnchor: () => !!findDriverAnchor()
  };
}
