// hudTests.js - run with: node src/ui/hudTests.js
import { kmh, objectiveInfo, coinTargetText, coinsDone, heartStates, lowHealth } from './hudLogic.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const L = { targetCoins: 15, length: 960 };

ok('kmh converts m/s and rounds', kmh(19) === 68 && kmh(0) === 0 && kmh(37) === 133);
ok('kmh is never negative or NaN', kmh(-5) === 0 && kmh(undefined) === 0 && kmh(NaN) === 0);
ok('objective: coins first', JSON.stringify(objectiveInfo(L, { coins: 3, pz: 100 })) === JSON.stringify({ label: 'Collect 15 coins', value: '3/15', coinsDone: false }));
ok('objective: after the target, distance left', (() => { const o = objectiveInfo(L, { coins: 15, pz: 360 }); return o.label === 'Reach the delivery point' && o.value === '600 m' && o.coinsDone; })());
ok('objective: distance never negative past the finish', objectiveInfo(L, { coins: 20, pz: 1200 }).value === '0 m');
ok('objective: level with no coin target goes straight to distance', objectiveInfo({ targetCoins: 0, length: 480 }, { coins: 0, pz: 0 }).value === '480 m');
ok('objective: no level = empty', objectiveInfo(null, { coins: 0, pz: 0 }).label === '');
ok('coin target text', coinTargetText(L) === '/ 15' && coinTargetText({ targetCoins: 0 }) === '' && coinTargetText(null) === '');
ok('coinsDone', coinsDone(15, L) && !coinsDone(14, L) && !coinsDone(5, null) && !coinsDone(5, { targetCoins: 0 }));
ok('hearts: 2 of 3', heartStates(2, 3).join() === 'true,true,false');
ok('hearts: clamped', heartStates(9, 3).join() === 'true,true,true' && heartStates(-2, 3).join() === 'false,false,false' && heartStates(1, 0).length === 0);
ok('hearts: extra life above the default max', heartStates(5, 5).length === 5);
ok('low health only with 1 heart of several', lowHealth(1, 3) && !lowHealth(2, 3) && !lowHealth(1, 1) && !lowHealth(0, 3));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

