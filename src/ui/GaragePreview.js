// GaragePreview.js - spins the live player car and parks the camera beside it while the garage is open (Phase 9.7).
// No THREE access (only camera.position / lookAt). tick(dt) runs AFTER game.update, so it wins the frame.
export function createGaragePreview({ engine, vehicles, state }) {
  let on = false, spin = 0;
  return {
    start() { on = true; spin = 0.5; },
    stop() { on = false; },
    isOn: () => on,
    tick(dt) {
      if (!on || state.state === 'play') return;
      spin += dt * 0.7;
      const g = vehicles.group, cam = engine.camera, portrait = window.innerWidth < window.innerHeight;
      const cx = state.px + 5, cz = state.pz - 6, fx = state.px - cx, fz = state.pz - cz, len = Math.hypot(fx, fz) || 1;
      const shift = portrait ? 0 : 1.9;                       // look past the car so it sits beside the panel
      g.rotation.set(0, spin, 0);
      const delta = Math.min(0.1, Math.max(0, Number(dt) || 0));
      const alpha = 1 - Math.exp(-6 * delta);
      if (cam.position && typeof cam.position.lerp === 'function') cam.position.lerp({ x: cx, y: 2.8, z: cz }, alpha);
      else cam.position.set(cx, 2.8, cz);
      cam.lookAt(state.px + (-fz / len) * shift, portrait ? -0.3 : 0.8, state.pz + (fx / len) * shift);
    }
  };
}
