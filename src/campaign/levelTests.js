// levelTests.js - run with: node src/campaign/levelTests.js
import { LEVELS } from '../config/levels.js';
import { createLevelManager, validateLevel, buildLevel } from './LevelManager.js';

let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };

const lm = createLevelManager(LEVELS);
ok('all 5 shipped levels valid', lm.problems.length === 0 && lm.all().length === 5);
if (lm.problems.length) console.log(lm.problems.join('\n'));

const L = Object.fromEntries(lm.all().map(l => [l.id, l]));
ok('lengths: 960 / 1200 / 1440 / 1680 / 2400', [1, 2, 3, 4, 5].map(i => L[i].length).join() === '960,1200,1440,1680,2400');
ok('level 1 has no sea', L[1].seaZones.length === 0);
ok('level 4 sea is 240..1440', L[4].seaZones.length === 1 && L[4].seaZones[0].start === 240 && L[4].seaZones[0].end === 1440);
ok('level 5 sea matches the old route 1440..1920', L[5].seaZones[0].start === 1440 && L[5].seaZones[0].end === 1920);
ok('target coins 15/20/25/30/40', [1, 2, 3, 4, 5].map(i => L[i].targetCoins).join() === '15,20,25,30,40');

lm.load(5);
ok('biomeAt on level 5', lm.biomeAt(0) === 'desert' && lm.biomeAt(500) === 'green' && lm.biomeAt(1000) === 'jungle' && lm.biomeAt(1500) === 'sea' && lm.biomeAt(2000) === 'desert');
ok('biomeAt past finish keeps last biome', lm.biomeAt(9999) === 'desert');
ok('onBridge', lm.onBridge(1500) && !lm.onBridge(1000) && !lm.onBridge(1440));
lm.load(1);
ok('level switch changes biomes', lm.biomeAt(500) === 'desert' && !lm.onBridge(500));
ok('unknown id returns null and keeps active', lm.load(99) === null && lm.active.id === 1);
lm.unload();
ok('unload clears active', lm.active === null && lm.biomeAt(100) === 'desert');

// validator rejects bad data
ok('rejects bad biome', validateLevel({ ...LEVELS[0], segments: [{ biome: 'moon', length: 480 }] }).length > 0);
ok('rejects length not multiple of 24', validateLevel({ ...LEVELS[0], segments: [{ biome: 'desert', length: 100 }] }).length > 0);
ok('rejects wrong star count', validateLevel({ ...LEVELS[0], stars: [{ type: 'complete' }] }).length > 0);
ok('rejects star 1 not "complete"', validateLevel({ ...LEVELS[0], stars: [{ type: 'coins' }, { type: 'coins' }, { type: 'coins' }] }).length > 0);
ok('rejects unknown star type', validateLevel({ ...LEVELS[0], stars: [{ type: 'complete' }, { type: 'luck' }, { type: 'coins' }] }).length > 0);
ok('rejects bad weather', validateLevel({ ...LEVELS[0], weather: 'snow' }).length > 0);
ok('duplicate ids reported', createLevelManager([LEVELS[0], LEVELS[0]]).problems.includes('duplicate level ids'));

// a new mission needs only data
const extra = { ...LEVELS[0], id: 6, name: 'Test Run', segments: [{ biome: 'jungle', length: 240 }, { biome: 'sea', length: 240 }] };
const lm2 = createLevelManager([...LEVELS, extra]);
ok('adding a level needs no code', lm2.get(6).length === 480 && lm2.get(6).seaZones[0].start === 240);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

