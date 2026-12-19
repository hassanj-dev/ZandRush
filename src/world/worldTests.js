// worldTests.js - run with: node src/world/worldTests.js
import { landSpans, patternThresholds } from './worldMath.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const near = (a, b) => Math.abs(a - b) < 1e-9;

ok('no sea -> one infinite span', JSON.stringify(landSpans([])) === JSON.stringify([[-Infinity, Infinity]]));
ok('undefined zones ok', landSpans(undefined).length === 1);
const one = landSpans([{ start: 240, end: 1440 }]);
ok('one zone -> 2 spans', one.length === 2 && one[0][1] === 240 && one[1][0] === 1440 && one[0][0] === -Infinity && one[1][1] === Infinity);
const two = landSpans([{ start: 100, end: 200 }, { start: 300, end: 400 }]);
ok('two zones -> 3 spans with middle land', two.length === 3 && two[1][0] === 200 && two[1][1] === 300);

const base = { obstacleDensity: 0.5, trafficDensity: 0.5 };
const t0 = patternThresholds(base, false), t1 = patternThresholds(base, true);
ok('density 0.5 land = original .30/.60/.84', near(t0[0], .30) && near(t0[1], .60) && near(t0[2], .84) && near(t0[3], 1));
ok('density 0.5 bridge = original .55/.69/.80', near(t1[0], .55) && near(t1[1], .69) && near(t1[2], .80) && near(t1[3], 1));
const easy = patternThresholds({ obstacleDensity: 0.15, trafficDensity: 0.2 }, false);
ok('easy level has smaller obstacle share', (easy[1] - easy[0]) < (t0[1] - t0[0]));
ok('easy level has smaller traffic share', (easy[2] - easy[1]) < (t0[2] - t0[1]));
ok('thresholds ascend and end at 1', easy.every((v, i) => i === 0 || v > easy[i - 1]) && near(easy[3], 1));
ok('null level falls back to original mix', near(patternThresholds(null, false)[1], .60));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
