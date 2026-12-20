// cameraControllerTests.js - exercise controller ownership and transitions with a small Three.js-compatible test double.
import assert from 'node:assert/strict';
import { createCameraController } from './CameraController.js';

class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { return this.set(v.x, v.y, v.z); }
  clone() { return new Vector3(this.x, this.y, this.z); }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  applyQuaternion() { return this; }
  normalize() { const n = Math.hypot(this.x, this.y, this.z) || 1; return this.set(this.x / n, this.y / n, this.z / n); }
  lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
}
class Quaternion {}
globalThis.THREE = { Vector3, Quaternion };

const anchor = (x, y, z) => ({ name: 'DriverCamera', userData: {}, getWorldPosition: target => target.set(x + carGroup.position.x, y + carGroup.position.y, z + carGroup.position.z) });
const carGroup = {
  position: new Vector3(), children: [],
  traverse(fn) { fn(this); this.children.forEach(fn); },
  updateMatrixWorld() {},
  getWorldQuaternion(target) { return target; },
  localToWorld(v) { return v.addScaledVector(this.position, 1); }
};
const camera = {
  position: new Vector3(16, 17, -16), fov: 26, near: 0.5,
  lookAt() {}, getWorldDirection(target) { return target.set(0, 0, 1); }, updateProjectionMatrix() {}
};
const engine = { camera, baseFov: 26 };
const vehicles = { group: carGroup, current: { id: 'car-a', h: 2, hd: 1.5 } };
const state = { state: 'play', paused: false, prefs: { cam: 1, reduceMotion: false }, px: 0, py: 0, pz: 0, vx: 0, speed: 19, boost: 0, shake: 0, time: 0, hd: 1.5 };
const changes = [];
const controller = createCameraController({ engine, vehicles, state, baseSpeed: 19, onModeChange: (mode, label) => changes.push([mode, label]) });

assert.equal(controller.getMode(), 'thirdPerson');
controller.setPreferredMode('hood');
controller.beginRun();
assert.equal(controller.getMode(), 'hood');
assert.equal(camera.near, 0.1);
assert.equal(changes.length, 0, 'saved starting-camera selection does not flash a switch notice at run start');
controller.nextMode();
assert.equal(controller.getMode(), 'thirdPerson');
assert.equal(camera.near, 0.5);
assert.equal(changes[0][0], 'thirdPerson');
controller.nextMode();
assert.equal(controller.getMode(), 'classic');
assert.equal(camera.near, 0.5);
controller.nextMode();
assert.equal(controller.getMode(), 'firstPerson');

carGroup.children = [anchor(7, 1.6, 2.5)];
assert.equal(controller.hasCockpitCameraAnchor(), true);
controller.setMode('hood', { instant: true });
controller.setMode('firstPerson', { instant: true });
assert.deepEqual([camera.position.x, camera.position.y, camera.position.z], [7, 1.6, 2.5]);

// A forced cosmetic re-clone can keep the same vehicle ID but replace all mesh nodes; cache keys by vehicle object identity.
carGroup.children = [anchor(9, 1.8, 3.2)];
vehicles.current = { id: 'car-a', h: 2, hd: 1.5 };
controller.setMode('hood', { instant: true });
controller.setMode('firstPerson', { instant: true });
assert.deepEqual([camera.position.x, camera.position.y, camera.position.z], [9, 1.8, 3.2]);

controller.suspend();
camera.position.set(25, 4, -12); // simulate the camera after the garage preview has taken ownership
const previewPose = camera.position.clone();
state.px = 50; carGroup.position.x = 50;
controller.update(1 / 30);
assert.deepEqual([camera.position.x, camera.position.y, camera.position.z], [previewPose.x, previewPose.y, previewPose.z], 'garage suspension prevents gameplay camera writes');
controller.resume();
controller.update(1 / 30);
assert.ok(camera.position.x > previewPose.x && camera.position.x < 59, 'gameplay camera eases back from the garage preview pose instead of snapping');

// A close camera must stay with a fast car (smoothing the absolute position used to leave it ~5 m behind).
carGroup.children = []; vehicles.current = { id: 'car-b', h: 2, hd: 1.5 };
state.px = 0; state.pz = 0; carGroup.position.x = 0;
controller.setMode('hood', { instant: true });
for (let i = 0; i < 180; i++) { state.pz += 30 / 60; state.time += 1 / 60; controller.update(1 / 60); }
assert.ok(Math.abs(camera.position.z - (state.pz + 1.5 * 0.35)) < 0.2, 'hood camera does not trail the car');
// Starting a run always takes the camera back from a stuck garage suspension.
controller.suspend(); controller.beginRun();
assert.equal(controller.isSuspended(), false, 'beginRun resumes the gameplay camera');
state.state = 'win'; controller.setMode('firstPerson', { instant: true });
for (let i = 0; i < 90; i++) controller.update(1 / 60);
assert.ok(camera.position.y > 10, 'first-person view switches to the chase pose during the win spin');

console.log('cameraControllerTests: all assertions passed');


// Third person is a real chase camera: behind and above the car, looking down the road.
{
  carGroup.children = []; state.state = 'play'; state.px = 0; state.py = 0; state.pz = 100; carGroup.position.x = 0;
  controller.setMode('thirdPerson', { instant: true });
  assert.ok(camera.position.z < state.pz - 5, 'chase camera sits behind the car');
  assert.ok(camera.position.y > 2 && camera.position.y < 6, 'chase camera sits above the car, not isometric');
  // First person hides the car shell so the camera is never inside the mesh; leaving restores it.
  const shell = { userData: { isVehicle: true }, visible: true };
  carGroup.children = [shell];
  controller.setMode('firstPerson', { instant: true });
  assert.equal(shell.visible, false, 'car body hidden in first person');
  controller.setMode('hood', { instant: true });
  controller.update(1 / 60);
  assert.equal(shell.visible, true, 'car body visible again in hood view');
  controller.setMode('firstPerson', { instant: true });
  controller.suspend();
  assert.equal(shell.visible, true, 'garage suspension restores the car body');
  controller.resume();
  console.log('cameraControllerTests (chase + hidden body): passed');
}
