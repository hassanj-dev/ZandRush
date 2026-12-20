// vehicleStoreTests.js - run with: node src/systems/vehicleStoreTests.js
// Uses small fakes of saveSys / rewards / progress (only the surface the store touches).
import { createVehicleStore } from './VehicleStore.js';
import { defaultSave } from './SaveSystem.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
function setup({ wallet = 0, done = [], stars = 0, level = 1 } = {}) {
  const data = defaultSave(); data.wallet = wallet; data.level = level;
  let saves = 0;
  const saveSys = { data, save() { saves++; return true; } };
  const rewards = { get wallet() { return data.wallet; }, spend(a) { a = Math.floor(a); if (!(a > 0) || data.wallet < a) return false; data.wallet -= a; return true; } };
  const progress = { isCompleted: id => done.includes(id), totalStars: () => stars };
  return { data, store: createVehicleStore({ saveSys, rewards, progress }), saves: () => saves };
}
{ const { store } = setup();
  ok('starter owned + selected by default', store.owned().join() === 'sedan' && store.selected() === 'sedan');
  ok('unlock status is exposed for garage presentation', store.isUnlocked('sedan') === true && store.isUnlocked('sports') === true && store.isUnlocked('unknown') === false);
  ok('cannot select a car you do not own', !store.select('sports').ok && store.selected() === 'sedan');
  ok('cannot select an unknown id', !store.select('nope').ok);
  ok('cannot paint / wheel / trail a non-owned car', !store.setPaint('van', '#ff0000').ok && !store.setWheels('van', 'gold').ok && !store.setTrail('van', 'ice').ok); }
{ const { store, data } = setup({ wallet: 5000 });
  ok('coins alone buy any car (no mission gate): Sports Lite costs 7000', store.buy('sports').ok && data.wallet === 4400 && store.isOwned('sports') && store.buy('sportslite').reason === 'Not enough coins' && data.wallet === 4400); }
{ const { store, data, saves } = setup({ wallet: 100, done: [1] });
  ok('cannot buy without enough coins (wallet untouched)', store.buy('sports').reason === 'Not enough coins' && data.wallet === 100);
  data.wallet = 650; const s0 = saves();
  const r = store.buy('sports');
  ok('buy succeeds: pays once, owned, saved', r.ok && data.wallet === 50 && store.isOwned('sports') && saves() > s0);
  ok('cannot buy twice / charged once', store.buy('sports').reason === 'Already owned' && data.wallet === 50);
  ok('select owned works and saves', store.select('sports').ok && store.selected() === 'sports');
  ok('owned has no duplicates', new Set(store.owned()).size === store.owned().length); }
{ const { store } = setup({ wallet: 99999, stars: 6, done: [1, 2, 3, 4], level: 10 });
  ok('stars / mission / level unlocks all buyable', ['sports', 'van', 'suv', 'taxi', 'future', 'race'].every(id => store.buy(id).ok)); }
{ const { store } = setup();
  ok('paint: valid hex saved, read back', store.setPaint('sedan', '#ff873e').ok && store.paint('sedan') === '#ff873e');
  ok('paint: junk rejected, old value kept', !store.setPaint('sedan', 'red; drop').ok && store.paint('sedan') === '#ff873e');
  ok('paint: null resets', store.setPaint('sedan', null).ok && store.paint('sedan') === null);
  ok('wheels / trail: valid saved, unknown rejected', store.setWheels('sedan', 'chrome').ok && store.wheels('sedan') === 'chrome' && !store.setWheels('sedan', 'neon').ok && store.setTrail('sedan', 'ice').ok && store.trail('sedan') === 'ice' && !store.setTrail('sedan', 'x').ok); }
{ const { store, data } = setup();
  data.cosmetics.paint.sedan = '<script>'; data.cosmetics.wheels.sedan = 42; data.cosmetics.trail.sedan = 'bogus';
  ok('corrupt saved cosmetics read as null (never reach the renderer)', store.paint('sedan') === null && store.wheels('sedan') === null && store.trail('sedan') === null); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);



