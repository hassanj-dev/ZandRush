import assert from 'node:assert/strict';
import { TIME_TRIAL_ID, makeTimeTrialLevel, timeTrialReward, formatTimeTrialTime } from './timeTrialLogic.js';

const base = {
  id: 1, name: 'Starter Route', segments: [{ biome: 'desert', length: 960 }],
  targetCoins: 12, rewardCoins: 80, stars: [{ type: 'complete' }, { type: 'coins' }, { type: 'maxHits', value: 0 }]
};
const trial = makeTimeTrialLevel(base);
assert.equal(TIME_TRIAL_ID, 101);
assert.equal(trial.id, TIME_TRIAL_ID);
assert.equal(trial.timeTrial, true);
assert.equal(trial.endless, false);
assert.equal(trial.targetCoins, 0);
assert.equal(trial.rewardCoins, 0);
assert.deepEqual(trial.segments, base.segments);
assert.notEqual(trial.segments, base.segments, 'trial route must not share mutable array with the campaign definition');
assert.equal(timeTrialReward(0), 0);
assert.equal(timeTrialReward(35), 500);
assert.equal(timeTrialReward(35.1), 350);
assert.equal(timeTrialReward(45), 350);
assert.equal(timeTrialReward(45.1), 250);
assert.equal(timeTrialReward(55.1), 150);
assert.equal(timeTrialReward(70.1), 75);
assert.equal(timeTrialReward(NaN), 0);
assert.equal(formatTimeTrialTime(0), '0:00.0');
assert.equal(formatTimeTrialTime(63.29), '1:03.2');
assert.equal(formatTimeTrialTime(-1), '0:00.0');
assert.throws(() => makeTimeTrialLevel(null), /valid base level/);
console.log('timeTrialTests: 18 assertions passed');
