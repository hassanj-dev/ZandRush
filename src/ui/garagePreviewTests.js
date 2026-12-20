// garagePreviewTests.js - camera handoff eases into the live vehicle presentation.
import assert from 'node:assert/strict';
import { createGaragePreview } from './GaragePreview.js';

globalThis.window = { innerWidth: 1280, innerHeight: 720 };

class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  lerp(target, alpha) {
    this.x += (target.x - this.x) * alpha;
    this.y += (target.y - this.y) * alpha;
    this.z += (target.z - this.z) * alpha;
    return this;
  }
}
const camera = {
  position: new Vector3(0, 0, 0),
  lookTarget: null,
  lookAt(x, y, z) { this.lookTarget = [x, y, z]; }
};
const rotation = { set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
const engine = { camera };
const vehicles = { group: { rotation } };
const state = { state: 'menu', px: 0, pz: 0 };
const preview = createGaragePreview({ engine, vehicles, state });

preview.start();
preview.tick(1 / 60);
assert.ok(camera.position.x > 0 && camera.position.x < 5, 'garage camera moves toward its preview position gradually');
assert.ok(camera.position.y > 0 && camera.position.y < 2.8, 'garage camera height eases instead of snapping');
assert.ok(camera.lookTarget && camera.lookTarget.length === 3, 'preview keeps the vehicle framed');
for (let i = 0; i < 240; i++) preview.tick(1 / 60);
assert.ok(Math.abs(camera.position.x - 5) < 0.02, 'garage camera reaches the preview position');
assert.ok(Math.abs(camera.position.z + 6) < 0.02, 'garage camera reaches the preview depth');
assert.ok(rotation.y > 0.5, 'vehicle continues rotating in the live preview');

state.state = 'play';
camera.position.set(100, 100, 100);
preview.tick(1 / 60);
assert.deepEqual([camera.position.x, camera.position.y, camera.position.z], [100, 100, 100], 'garage preview does not write over active gameplay');
preview.stop();
state.state = 'menu';
preview.tick(1 / 60);
assert.deepEqual([camera.position.x, camera.position.y, camera.position.z], [100, 100, 100], 'stopped preview releases the camera');

console.log('garagePreviewTests: all assertions passed');
