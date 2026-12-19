// motionSettingsTests.js - run with: node src/systems/motionSettingsTests.js
import assert from 'node:assert/strict';
import { resolveReduceMotion, safeVibrationDuration, shakeImpulse, cameraShakeAmount, cameraFovTarget } from './MotionSettings.js';

assert.equal(resolveReduceMotion('on', false), true);
assert.equal(resolveReduceMotion('off', true), false);
assert.equal(resolveReduceMotion('system', true), true);
assert.equal(resolveReduceMotion('system', false), false);
assert.equal(safeVibrationDuration(60), 60);
assert.equal(safeVibrationDuration(0), 0);
assert.equal(safeVibrationDuration(-5), 0);
assert.equal(safeVibrationDuration(Infinity), 0);
assert.equal(safeVibrationDuration(900), 250);
assert.equal(shakeImpulse(0.7, true), 0);
assert.equal(shakeImpulse(0.7, false), 0.7);
assert.equal(cameraShakeAmount(0.4, true, true), 0);
assert.ok(Math.abs(cameraShakeAmount(0.4, true, false) - 0.48) < 1e-9);
assert.equal(cameraFovTarget({ baseFov: 44, boosted: true, won: true, speed: 30, baseSpeed: 19, reduceMotion: true }), 44);
assert.equal(cameraFovTarget({ baseFov: 26, boosted: true, won: false, speed: 19, baseSpeed: 19 }), 35);
assert.equal(cameraFovTarget({ baseFov: 26, speed: 34, baseSpeed: 19 }), 29);
console.log('motionSettingsTests: 16 assertions passed');
