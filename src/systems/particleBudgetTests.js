// particleBudgetTests.js - run with: node src/systems/particleBudgetTests.js
import assert from 'node:assert/strict';
import { PARTICLE_LIMITS, PARTICLE_TOTAL_CAP } from './ParticleSystem.js';
import { SEA_FX_LIMITS } from '../world/SeaSystem.js';
import { RAIN_PARTICLE_CAP } from '../world/WeatherSystem.js';

assert.deepEqual(PARTICLE_LIMITS, { confetti: 180, skids: 160, dust: 56, smoke: 40, nitro: 64 });
assert.equal(PARTICLE_TOTAL_CAP, 500);
assert.equal(SEA_FX_LIMITS.wakeFoam, 260);
assert.equal(SEA_FX_LIMITS.foamOpacitySteps, 12);
assert.equal(SEA_FX_LIMITS.railSparks, 32);
assert.equal(RAIN_PARTICLE_CAP, 900);
assert.ok(Object.values(PARTICLE_LIMITS).every(n => Number.isInteger(n) && n > 0));
console.log('particleBudgetTests: 7 assertions passed');
