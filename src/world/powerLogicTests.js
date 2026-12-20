// powerLogicTests.js - run with: node src/world/powerLogicTests.js
import { POWERUPS, ICONS } from '../config/powerups.js';
import { boostRank, boostAdd, applyPickup, tickPowers, absorbHit, trafficVz, pickPowerup, activeChips } from './powerLogic.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const near = (a, b) => Math.abs(a - b) < 1e-9;
const mk = (o = {}) => ({ boost: 0, mega: 0, magnet: 0, shield: 0, slowmo: 0, slowK: 0, hearts: 3, maxHearts: 3, ...o });

// table sanity
ok('table: ids match keys, icons exist, durations sane', Object.entries(POWERUPS).every(([k, d]) => d.id === k && ICONS[d.icon] && (d.stacking === 'instant' ? d.duration === 0 : d.duration > 0)));
ok('table: all 7 pickups present', ['nitro', 'mega', 'magnet', 'shield', 'slowmo', 'repair', 'life'].every(k => POWERUPS[k]));
ok('mega is stronger than nitro in rank and speed', POWERUPS.mega.rank > POWERUPS.nitro.rank && POWERUPS.mega.boostAdd > POWERUPS.nitro.boostAdd);
ok('nitro is deliberately rarer and smaller (16 m/s, 4.5 s, +25 meter)', POWERUPS.nitro.boostAdd === 16 && POWERUPS.nitro.duration === 4.5 && POWERUPS.nitro.meter === 25 && POWERUPS.nitro.spawnWeight === 12);
ok('mega nitro also has a reduced pickup weight and meter refill', POWERUPS.mega.spawnWeight === 3 && POWERUPS.mega.meter === 40);

// boost group: stronger wins, no stacking
{ const s = mk(); applyPickup(s, 'nitro');
  ok('nitro: boost 4.5 s, add 16, rank 1', s.boost === 4.5 && boostAdd(s) === 16 && boostRank(s) === 1);
  applyPickup(s, 'mega');
  ok('mega over nitro: upgrades (rank 2, add 22, not 16+22)', s.mega === 4.5 && boostAdd(s) === 22 && boostRank(s) === 2);
  const r = applyPickup(s, 'nitro');
  ok('nitro while mega active is absorbed (no timer change) but still pays score', s.mega === 4.5 && s.boost === 4.5 && boostAdd(s) === 22 && r.score === 100);
  tickPowers(s, 6); s.boost = Math.max(0, s.boost - 6);
  ok('when mega runs out the nitro timer is also expired at the reduced duration', s.mega === 0 && s.boost === 0 && boostAdd(s) === 0); }
{ const s = mk(); applyPickup(s, 'mega'); applyPickup(s, 'mega');
  ok('mega twice refreshes, never adds time', s.mega === 4.5 && s.boost === 4.5); }
{ const s = mk({ boost: 3 }); applyPickup(s, 'nitro');
  ok('nitro twice refreshes to 4.5 (max, not 7.5)', s.boost === 4.5); }
ok('no boost -> add 0', boostAdd(mk()) === 0);

// refresh effects
{ const s = mk(); applyPickup(s, 'shield'); tickPowers(s, 5); applyPickup(s, 'shield');
  ok('shield pickup twice = one charge, timer reset to 12 (not summed)', s.shield === 12); }
{ const s = mk(); applyPickup(s, 'slowmo'); tickPowers(s, 2); applyPickup(s, 'slowmo'); applyPickup(s, 'magnet');
  ok('slow-mo / magnet refresh to their duration', s.slowmo === 5 && s.magnet === 7); }
{ const s = mk(); applyPickup(s, 'shield'); applyPickup(s, 'slowmo'); applyPickup(s, 'nitro');
  ok('different effects coexist', s.shield > 0 && s.slowmo > 0 && s.boost > 0); }
{ const s = mk({ shield: 1, slowmo: 1, mega: 1 }); tickPowers(s, 10);
  ok('timers expire at 0 and never go negative', s.shield === 0 && s.slowmo === 0 && s.mega === 0); }

// shield
{ const s = mk({ shield: 8 });
  ok('shield absorbs exactly one hit', absorbHit(s) === true && s.shield === 0 && absorbHit(s) === false);
  ok('no shield: nothing absorbed', absorbHit(mk()) === false); }

// slow-mo only affects traffic, relative to the player
ok('k=0: traffic unchanged', trafficVz(8, 22, 0) === 8);
ok('k=1: relative speed halves (22-8=14 -> 7)', near(22 - trafficVz(8, 22, 1), 7));
ok('k=0.5: halfway', near(22 - trafficVz(8, 22, 0.5), 10.5));
ok('traffic never moves backwards relative to its own direction (still > 0 while player is fast)', trafficVz(8, 22, 1) > 0);
ok('slow-mo never touches the player (function has no player output)', trafficVz.length === 3);

// hearts
{ const s = mk({ hearts: 2 }); const r = applyPickup(s, 'repair');
  ok('repair heals one heart below max', s.hearts === 3 && r.hearts); }
{ const s = mk(); const r = applyPickup(s, 'repair');
  ok('repair at full health gives +50 score, no heart', s.hearts === 3 && r.score === 50 && !r.hearts); }
{ const s = mk(); applyPickup(s, 'life', { baseMax: 3 });
  ok('extra life at full health raises hearts AND max (4/4)', s.hearts === 4 && s.maxHearts === 4); }
{ const s = mk(); for (let i = 0; i < 5; i++) applyPickup(s, 'life', { baseMax: 3 });
  ok('extra life capped at base + 2 (5/5), then score', s.hearts === 5 && s.maxHearts === 5 && applyPickup(s, 'life', { baseMax: 3 }).score === 100); }
{ const s = mk({ hearts: 1 }); applyPickup(s, 'life', { baseMax: 3 });
  ok('extra life when hurt: +1 heart without raising max', s.hearts === 2 && s.maxHearts === 3); }
ok('unknown id is harmless', applyPickup(mk(), 'bogus').score === 0);

// spawn picking
const ctxOk = { hearts: 2, maxHearts: 3, baseMax: 3, progress: 1 };
const seen = new Set(); for (let r = 0; r < 1; r += 0.001) seen.add(pickPowerup(r, ctxOk));
ok('every pickup can spawn when allowed', seen.size === 7);
const noRepair = new Set(); for (let r = 0; r < 1; r += 0.001) noRepair.add(pickPowerup(r, { ...ctxOk, hearts: 3 }));
ok('no repair at full health', !noRepair.has('repair'));
const noLife = new Set(); for (let r = 0; r < 1; r += 0.001) noLife.add(pickPowerup(r, { ...ctxOk, maxHearts: 5 }));
ok('no extra life at the heart cap', !noLife.has('life'));
const early = new Set(); for (let r = 0; r < 1; r += 0.001) early.add(pickPowerup(r, { ...ctxOk, progress: 0 }));
ok('no mega / life / slow-mo at the very start', !early.has('mega') && !early.has('life') && !early.has('slowmo') && early.has('nitro'));
ok('r near 1 never crashes', typeof pickPowerup(0.9999999, ctxOk) === 'string');
{ const c = {}; for (let r = 0; r < 1; r += 0.0005) { const id = pickPowerup(r, ctxOk); c[id] = (c[id] || 0) + 1; }
  ok('nitro and mega remain rare compared with utility pickups', c.nitro < c.magnet && c.nitro < c.repair && c.mega < c.magnet && c.mega < c.repair); }

// HUD chips
{ const s = mk({ boost: 4, magnet: 2, shield: 9, slowmo: 3 });
  ok('chips in stable order with times', activeChips(s).map(c => c.id).join() === 'nitro,magnet,shield,slowmo' && activeChips(s)[2].left === 9); }
ok('mega replaces the nitro chip (one boost chip)', activeChips(mk({ boost: 4, mega: 3 })).filter(c => c.id === 'nitro' || c.id === 'mega').map(c => c.id).join() === 'mega');
ok('held-key keepalive (0.15 s) shows no flickering chip', activeChips(mk({ boost: 0.15 })).length === 0);
ok('nothing active -> no chips', activeChips(mk()).length === 0);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);


