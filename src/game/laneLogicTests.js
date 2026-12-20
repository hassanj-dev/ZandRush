// laneLogicTests.js - discrete steering bounds and direction checks.
import { nearestLaneIndex, stepLaneIndex, laneDeltaForScreenDirection } from './laneLogic.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const lanes = [-5.1, -1.7, 1.7, 5.1];
ok('finds the closest current lane', nearestLaneIndex(-1.6, lanes) === 1 && nearestLaneIndex(4.9, lanes) === 3);
ok('left press changes exactly one visible lane to the left', stepLaneIndex(-1.7, laneDeltaForScreenDirection(-1), lanes) === 2);
ok('right press changes exactly one visible lane to the right', stepLaneIndex(-1.7, laneDeltaForScreenDirection(1), lanes) === 0);
ok('lane changes clamp at both road edges', stepLaneIndex(-5.1, laneDeltaForScreenDirection(1), lanes) === 0 && stepLaneIndex(5.1, laneDeltaForScreenDirection(-1), lanes) === 3);
ok('zero direction preserves current lane', stepLaneIndex(1.7, 0, lanes) === 2);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
