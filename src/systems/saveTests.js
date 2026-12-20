// saveTests.js - run with: node src/systems/saveTests.js
import { createSaveSystem, defaultSave } from './SaveSystem.js';
import { createProgress } from '../campaign/ProgressManager.js';
import { createRewards } from '../campaign/RewardManager.js';
import { SAVE_KEY } from '../config/ProgressionConfig.js';

const fakeStore = (init = {}) => {
  const m = { ...init };
  return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, _m: m };
};
const LEVELS = [{ id: 1 }, { id: 2 }, { id: 3 }];
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name); };

function setup(init) {
  const st = fakeStore(init), saveSys = createSaveSystem(st); saveSys.load();
  const progress = createProgress({ saveSys, levels: LEVELS });
  return { st, saveSys, progress, rewards: createRewards({ saveSys, progress }) };
}
const win = (o = {}) => ({ won: true, runCoins: 10, stars: 1, score: 500, time: 60, grade: 'C', perfect: false, missionReward: 100, ...o });

// 1. legacy best score migrates and the old key is untouched
{
  const { st, saveSys } = setup({ desertRacerBest: '4200' });
  ok('legacy best migrated', saveSys.data.endless.bestScore === 4200 && saveSys.data.legacyBest === 4200);
  saveSys.save();
  ok('legacy key still present', st.getItem('desertRacerBest') === '4200');
  ok('new save written with v2', JSON.parse(st.getItem(SAVE_KEY)).v === 2);
}
// 2. corrupt JSON: backed up, defaults used, then saving works
{
  const { st, saveSys } = setup({ [SAVE_KEY]: '{not json', desertRacerBest: '900' });
  const backup = Object.keys(st._m).find(k => k.startsWith(SAVE_KEY + '.corrupt.'));
  ok('corrupt save backed up', !!backup && st.getItem(backup) === '{not json');
  ok('defaults used after corrupt', saveSys.data.wallet === 0 && saveSys.data.legacyBest === 900);
  ok('write allowed after backup', saveSys.save() === true);
}
// 3. corrupt JSON and storage that cannot write: must NOT overwrite
{
  const st = fakeStore({ [SAVE_KEY]: 'garbage' });
  const origSet = st.setItem; st.setItem = () => { throw new Error('quota'); };
  const saveSys = createSaveSystem(st); saveSys.load();
  ok('write blocked when backup failed', saveSys.writeBlocked === true && saveSys.save() === false);
  ok('original garbage untouched', st.getItem(SAVE_KEY) === 'garbage');
  st.setItem = origSet;
}
// 4. blocked storage does not crash
{
  const st = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const saveSys = createSaveSystem(st); const d = saveSys.load();
  ok('blocked storage: defaults, not persistent', d.wallet === 0 && saveSys.persistent === false && saveSys.save() === false);
}
// 5. save from a newer build is not overwritten
{
  const { st, saveSys } = setup({ [SAVE_KEY]: JSON.stringify({ v: 99, wallet: 5 }) });
  ok('future-version save is write-protected', saveSys.writeBlocked && saveSys.save() === false && JSON.parse(st.getItem(SAVE_KEY)).v === 99);
}
// 6. sanitize: bad types fall back, vibration defaults off, starter car always owned
{
  const { saveSys } = setup({ [SAVE_KEY]: JSON.stringify({ v: 2, wallet: 'lots', missions: { 1: { stars: 9 } }, vehicles: { owned: ['taxi'], selected: 'suv' }, settings: { vibration: 'yes' } }) });
  const d = saveSys.data;
  ok('bad wallet -> 0', d.wallet === 0);
  ok('stars clamped to 3', d.missions[1].stars === 3);
  ok('starter car forced owned, bad selection reset', d.vehicles.owned.includes('sedan') && d.vehicles.selected === 'sedan');
  ok('vibration stays off unless true', d.settings.vibration === false);
}
// 7. double claim pays once
{
  const { rewards } = setup();
  const t = rewards.startRun(1);
  const a = rewards.claim(t, win()), b = rewards.claim(t, win());
  ok('first claim pays', a && a.coins > 0);
  ok('second claim on same token returns null', b === null);
  ok('wallet equals single payout', rewards.wallet === a.coins);
}
// 8. lower-star replay never lowers stars or best score
{
  const { rewards, progress } = setup();
  rewards.claim(rewards.startRun(1), win({ stars: 3, score: 900 }));
  rewards.claim(rewards.startRun(1), win({ stars: 1, score: 200 }));
  ok('stars kept at 3', progress.getStars(1) === 3);
  ok('best score kept at 900', progress.getBest(1) === 900);
}
// 9. mission reward only on first completion; replay gives coins but no mission bonus
{
  const { rewards } = setup();
  const first = rewards.claim(rewards.startRun(1), win({ runCoins: 0 }));
  const again = rewards.claim(rewards.startRun(1), win({ runCoins: 0 }));
  ok('first clear includes mission reward', first.parts.some(p => p.label === 'Mission reward'));
  ok('replay has no mission reward', !again.parts.some(p => p.label === 'Mission reward'));
}
// 10. failed run: coins kept, no stars, no mission progress
{
  const { rewards, progress } = setup();
  const p = rewards.claim(rewards.startRun(1), { won: false, runCoins: 7 });
  ok('fail pays run coins only', p.coins === 7 && progress.getStars(1) === 0 && !progress.isCompleted(1));
}
// 11. unlocking
{
  const { rewards, progress } = setup();
  ok('1 open, 2 locked at start', progress.isUnlocked(1) && !progress.isUnlocked(2));
  rewards.claim(rewards.startRun(1), win());
  ok('beating 1 unlocks 2, not 3', progress.isUnlocked(2) && !progress.isUnlocked(3));
  ok('nextAvailable is 2', progress.nextAvailable() === 2);
}
// 12. spending
{
  const { rewards } = setup();
  rewards.earn(100);
  ok('cannot overspend', rewards.spend(500) === false && rewards.wallet === 100);
  ok('spend works, lifetime unchanged', rewards.spend(40) === true && rewards.wallet === 60 && rewards.lifetime === 100);
}
// 13. xp levels up and never goes backward
{
  const { progress, saveSys } = setup();
  const r = progress.addXp(260);
  ok('260 xp -> level 3 (100 + 150)', saveSys.data.level === 3 && r.levelsGained === 2 && saveSys.data.xp === 10);
}
// 14. reset keeps the legacy key
{
  const { st, saveSys } = setup({ desertRacerBest: '777' });
  saveSys.data.wallet = 50; saveSys.save(); saveSys.reset();
  ok('reset clears progress', saveSys.data.wallet === 0);
  ok('reset keeps legacy key', st.getItem('desertRacerBest') === '777');
}

// removed car (Bolide) is refunded once and leaves the saved list
{ const { saveSys } = setup({ [SAVE_KEY]: JSON.stringify({ v: 2, wallet: 100, lifetimeCoins: 100, vehicles: { owned: ['sedan', 'sports', 'bolide'], selected: 'bolide' } }) });
  const d = saveSys.data;
  ok('removed car is refunded and dropped, selection falls back to the starter', d.wallet === 2600 && !d.vehicles.owned.includes('bolide') && d.vehicles.owned.includes('sports') && d.vehicles.selected === 'sedan');
  saveSys.save(); const again = createSaveSystem(saveSys.storage || fakeStore({ [SAVE_KEY]: JSON.stringify(saveSys.data) }));
  again.load(); ok('the refund is not paid a second time after saving', again.data.wallet === 2600); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);


