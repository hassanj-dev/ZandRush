// worldTests.js - run with: node src/world/worldTests.js
import { landSpans, patternThresholds, rampFactor, multiLaneChance, spawnGap, nextWeather } from './worldMath.js';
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
ok('land mix favors open road and coins', t0[0] > 0.3 && (t0[1] - t0[0]) < 0.2 && t0[3] === 1);
ok('bridge mix is even more open', t1[0] > t0[0] && (t1[1] - t1[0]) < (t0[1] - t0[0]) && t1[3] === 1);
const easy = patternThresholds({ obstacleDensity: 0.15, trafficDensity: 0.2 }, false);
ok('easy level has smaller obstacle share', (easy[1] - easy[0]) < (t0[1] - t0[0]));
ok('easy level has smaller traffic share', (easy[2] - easy[1]) < (t0[2] - t0[1]));
ok('thresholds ascend and end at 1', easy.every((v, i) => i === 0 || v > easy[i - 1]) && near(easy[3], 1));
ok('null level falls back to original mix', near(patternThresholds(null, false)[1], 0.52));

// --- difficulty ramp ---
ok('difficulty 0.5 ramp = progress', near(rampFactor({ difficulty: 0.5 }, 0.4), 0.4));
ok('hard level ramps faster than easy', rampFactor({ difficulty: 0.9 }, 0.5) > rampFactor({ difficulty: 0.1 }, 0.5));
ok('ramp is clamped 0..1', rampFactor({ difficulty: 0.9 }, 1) === 1 && rampFactor({ difficulty: 0.1 }, -1) === 0);
ok('no multi-lane patterns on bridge', multiLaneChance('obstacle', 1, true) === 0 && multiLaneChance('traffic', 1, true) === 0);
ok('multi-lane chance grows with ramp', multiLaneChance('traffic', 1, false) > multiLaneChance('traffic', 0, false));
ok('gap shrinks with ramp, bridge gaps shorter', spawnGap(1, false, 0.5) < spawnGap(0, false, 0.5) && spawnGap(0, true, 0.5) < spawnGap(0, false, 0.5));
ok('gap gives a longer reaction window at ramp 0', near(spawnGap(0, false, 0), 14) && near(spawnGap(0, false, 1), 20));
ok('gap grows with car speed so reaction TIME stays fair (capped, junk-safe)', near(spawnGap(0, false, 0, 20), 14) && near(spawnGap(0, false, 0, 40), 28) && near(spawnGap(0, false, 0, 500), 14 * 2.2) && near(spawnGap(0, false, 0, NaN), 14) && near(spawnGap(0, false, 0, -5), 14));
ok('reaction time at the fastest car (45 m/s) is at least 0.55 s', spawnGap(1, false, 0, 45) / 45 >= 0.55);

// --- weather rules ---
const rn = (a, b) => a;                                   // deterministic: lower bound
ok("'clear' never rains, even if it was raining", nextWeather('clear', true, 0, 1, rn).raining === false);
ok("'clear' never toggles over a long time", (() => { let r = false, t = 5; for (let i = 0; i < 1000; i++) { const w = nextWeather('clear', r, t, 1, rn); if (w.raining || w.toggled) return false; r = w.raining; t = w.timer; } return true; })());
ok("'rain' always rains and never toggles", (() => { let r = false, t = 5; for (let i = 0; i < 1000; i++) { const w = nextWeather('rain', r, t, 1, rn); if (!w.raining || w.toggled) return false; r = w.raining; t = w.timer; } return true; })());
ok("'random' waits for the timer", nextWeather('random', false, 5, 1, rn).toggled === false && nextWeather('random', false, 5, 1, rn).timer === 4);
ok("'random' starts rain when the timer ends and picks a 10..16 s rain timer", (() => { const w = nextWeather('random', false, 0.5, 1, rn); return w.toggled && w.raining && w.timer === 10; })());
ok("'random' stops rain with a 14..22 s dry timer", (() => { const w = nextWeather('random', true, 0.5, 1, rn); return w.toggled && !w.raining && w.timer === 14; })());

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);


