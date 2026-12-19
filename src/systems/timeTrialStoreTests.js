import assert from 'node:assert/strict';
import { createSaveSystem } from './SaveSystem.js';
import { createTimeTrialStore } from './TimeTrialStore.js';

function storageMock(seed) {
  const map = new Map(Object.entries(seed || {}));
  return {
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  };
}
const storage = storageMock();
const saveSys = createSaveSystem(storage);
saveSys.load();
const times = createTimeTrialStore({ saveSys });
assert.equal(times.getBest(), 0);
assert.deepEqual(times.record(0), { newBestTime: false, bestTime: 0 });
assert.deepEqual(times.record(43.2), { newBestTime: true, bestTime: 43.2 });
assert.deepEqual(times.record(48), { newBestTime: false, bestTime: 43.2 });
assert.deepEqual(times.record(39.1), { newBestTime: true, bestTime: 39.1 });
assert.equal(saveSys.data.timeTrial.bestTime, 39.1);
const reloadedSave = createSaveSystem(storage);
reloadedSave.load();
assert.equal(createTimeTrialStore({ saveSys: reloadedSave }).getBest(), 39.1);
let saves = 0;
const fake = { data: { timeTrial: { bestTime: 20 } }, save() { saves++; return true; } };
const noImprove = createTimeTrialStore({ saveSys: fake });
assert.deepEqual(noImprove.record(25), { newBestTime: false, bestTime: 20 });
assert.equal(saves, 1);
console.log('timeTrialStoreTests: 9 assertions passed');
