// cameraLogicTests.js - pure camera selection tests.
import assert from 'node:assert/strict';
import { CAMERA_MODES, DEFAULT_CAMERA_MODE, normalizeCameraMode, nextCameraMode, cameraLerpAlpha } from './cameraLogic.js';

assert.equal(CAMERA_MODES.length, 4);
assert.equal(DEFAULT_CAMERA_MODE, 'thirdPerson');
assert.equal(normalizeCameraMode('hood'), 'hood');
assert.equal(normalizeCameraMode('unknown'), 'thirdPerson');
assert.equal(nextCameraMode('firstPerson'), 'hood');
assert.equal(nextCameraMode('hood'), 'thirdPerson');
assert.equal(nextCameraMode('thirdPerson'), 'classic');
assert.equal(nextCameraMode('classic'), 'firstPerson');
assert.ok(cameraLerpAlpha(1 / 60) > 0 && cameraLerpAlpha(1 / 60) < 1);
assert.equal(cameraLerpAlpha(0), 0);
assert.ok(cameraLerpAlpha(0.1, 1.5) > cameraLerpAlpha(0.1, 0.5));
console.log('cameraLogicTests: 10 assertions passed');

