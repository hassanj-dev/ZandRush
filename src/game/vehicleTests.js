// vehicleTests.js - run with: node src/game/vehicleTests.js  (pure roster + unlock rules)
import { VEHICLES, getVehicle, isUnlocked, canBuy, canSelect } from '../config/vehicles.js';
import { tuningFor, hitSpeedMul, hitKnockMul, applyDamage } from './vehicleTuning.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const ctx = (o = {}) => ({ completed: id => (o.done || []).includes(id), totalStars: () => o.stars || 0, level: () => o.level || 1 });
ok('8 cars, unique ids, removed final Bolide entry', VEHICLES.length === 8 && new Set(VEHICLES.map(v => v.id)).size === 8 && !getVehicle('bolide'));
ok('garage top speed strictly increases from first car to last', VEHICLES.every((v, i) => i === 0 || v.stats.maxSpeed > VEHICLES[i - 1].stats.maxSpeed));
ok('starter is free and always unlocked', getVehicle('sedan').price === 0 && isUnlocked(getVehicle('sedan'), ctx()));
ok('prices rise with top speed (excl. starter/van)', getVehicle('future').price > getVehicle('sports').price);
ok('every car is coin-only: unlocked from the start, no mission / star / level gate', VEHICLES.every(v => v.unlock.type === 'start' && isUnlocked(v, ctx())));
ok('unlock rules still work for future cars', !isUnlocked({ unlock: { type: 'mission', id: 1 } }, ctx()) && isUnlocked({ unlock: { type: 'mission', id: 1 } }, ctx({ done: [1] })) && isUnlocked({ unlock: { type: 'stars', n: 6 } }, ctx({ stars: 6 })) && !isUnlocked({ unlock: { type: 'level', n: 10 } }, ctx({ level: 9 })));
ok('prices strictly rise with top speed (coins are the only gate)', VEHICLES.every((v, i) => i === 0 || v.price > VEHICLES[i - 1].price));
ok('cannot buy when broke / owned, can buy with just enough coins', !canBuy(getVehicle('sports'), ['sedan'], 599, ctx()).ok && !canBuy(getVehicle('sedan'), ['sedan'], 99, ctx()).ok && canBuy(getVehicle('sports'), ['sedan'], 600, ctx()).ok && canBuy(getVehicle('sportslite'), ['sedan'], 7000, ctx()).ok);
ok('select only if owned', canSelect(getVehicle('sedan'), ['sedan']) && !canSelect(getVehicle('van'), ['sedan']) && !canSelect(null, ['sedan']));
ok('stats really change physics', tuningFor(getVehicle('future')).phys.topSpeed > tuningFor(getVehicle('van')).phys.topSpeed && tuningFor(getVehicle('future')).phys.accel > tuningFor(getVehicle('van')).phys.accel);
ok('handling scales steering, van heavier+tougher', tuningFor(getVehicle('sports')).steerSpeed > tuningFor(getVehicle('van')).steerSpeed && tuningFor(getVehicle('van')).durability > tuningFor(getVehicle('sports')).durability);
ok('starter tuning matches the new entry-level speed', tuningFor(getVehicle('sedan')).phys.topSpeed === 27 && tuningFor(getVehicle('sedan')).phys.accel === 15 && tuningFor(getVehicle('sedan')).steerSpeed === 11);
// durability -> damage
ok('durability 1 = the old hit (x0.7 speed, 1 heart each)', hitSpeedMul(1) === 0.7 && hitKnockMul(1) === 1 && applyDamage(0, 1).lost === 1 && applyDamage(0, 1).acc === 0);
ok('tougher car loses less speed + less knockback', hitSpeedMul(1.5) > hitSpeedMul(1) && hitKnockMul(1.5) < 1);
ok('fragile car loses more speed', hitSpeedMul(0.9) < 0.7);
const hitsToLose3 = d => { let acc = 0, hearts = 3, n = 0; while (hearts > 0 && n < 99) { const r = applyDamage(acc, d); acc = r.acc; hearts -= r.lost; n++; } return n; };
ok('van (1.5) survives more hits than the starter, sports (0.9) fewer or equal', hitsToLose3(1.5) > hitsToLose3(1) && hitsToLose3(0.9) <= hitsToLose3(1));
ok('starter needs exactly 3 hits for 3 hearts', hitsToLose3(1) === 3);
ok('van needs 5 hits for 3 hearts (1/1.5 damage per hit)', hitsToLose3(1.5) === 5);
ok('absurd durability is clamped, damage stays finite and >= 0', applyDamage(0, 0).lost === 2 && applyDamage(0, 1e9).lost === 0 && applyDamage(0, 1e9).acc > 0);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);



