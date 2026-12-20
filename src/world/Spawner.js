// Spawner.js - decides WHAT appears WHERE ahead of the player, from the active level's data.
import { SPAWN_AHEAD, MAX_HEARTS } from '../config/GameConfig.js';
import { rnd, clamp, shuffle, laneX } from '../utils.js';
import { S } from '../game/GameState.js';
import { patternThresholds, rampFactor, multiLaneChance, spawnGap } from './worldMath.js';
import { rampChance, rampBarricadeZ, rampCoinsZ } from './rampLogic.js';
import { pickPowerup } from './powerLogic.js'; /*7*/
import { createPlanner, endlessDifficulty, endlessCruise } from './endlessLogic.js'; /*11*/

export function createSpawner({ obstacles, traffic, powerups, ramps, levelManager }) {
  let bossSpawnedFor = 0;
  // Ramp, a barricade to jump, coins after the landing. Returns how far past z the pattern reaches.
  function spawnRamp(z) {
    const x = laneX(Math.floor(rnd(0, 4))), r = ramps.addRamp(x, z + 3);
    obstacles.addBarricade(x, rampBarricadeZ(r.z, r.hd));
    const cz = rampCoinsZ(r.z, r.hd);
    for (let i = 0; i < 4; i++) powerups.addCoin(x, cz + i * 2.4);
    return cz + 4 * 2.4 - z;
  }

  // returns extra metres to leave free after this pattern (0 for ordinary patterns)
  function spawnPattern(z, ramp) {
    const level = levelManager.active, bridge = levelManager.onBridge(z);
    if (Math.random() < rampChance(level, ramp, bridge, z)) return spawnRamp(z);
    const th = patternThresholds(level, bridge), r = Math.random();
    if (r < th[0]) {
      powerups.spawnCoinLine(z);
      if (bridge && Math.random() < 0.35) powerups.spawnCoinLine(z + 22);
    } else if (r < th[1]) {
      const n = Math.random() < multiLaneChance('obstacle', ramp, bridge) ? 2 : 1;
      shuffle([0, 1, 2, 3]).slice(0, n).forEach(l => (Math.random() < 0.5 ? obstacles.addBarricade : obstacles.addCones)(laneX(l), z));
    } else if (r < th[2]) {
      const n = Math.random() < multiLaneChance('traffic', ramp, bridge) ? 2 : 1;
      shuffle([0, 1, 2, 3]).slice(0, n).forEach((l, i) => traffic.addTraffic(laneX(l), z + i * 3));
    } else {
      const x = laneX(Math.floor(rnd(0, 4)));                  // pickup: weighted table pick (config/powerups.js)
      const id = pickPowerup(Math.random(), { hearts: S.hearts, maxHearts: S.maxHearts || MAX_HEARTS, baseMax: level ? level.maxHealth : MAX_HEARTS, progress: level ? clamp(S.pz / level.length, 0, 1) : 0 });
      powerups.spawn(id, x, z);
    }
    return 0;
  }

  // Endless Drive: rows come from the fair-pattern planner (open lane + reaction gap guaranteed, see endlessLogic.js)
  const planner = createPlanner();
  function updateEndless(level) {
    const dd = endlessDifficulty(S.pz);
    while (S.spawnZ < S.pz + SPAWN_AHEAD) {
      const z = S.spawnZ, row = planner.next(z, { pz: S.pz, speed: Math.max(S.speed, endlessCruise(z)) });
      if (row.kind === 'coins') { const x = laneX(row.open); for (let i = 0; i < 8; i++) powerups.addCoin(x, z + i * 2.4); }
      else if (row.kind === 'obstacle') row.lanes.forEach(l => (Math.random() < 0.5 ? obstacles.addBarricade : obstacles.addCones)(laneX(l), z));
      else if (row.kind === 'traffic') row.lanes.forEach((l, i) => traffic.addTraffic(laneX(l), z + i * 3));
      else if (row.kind === 'pickup') powerups.spawn(pickPowerup(Math.random(), { hearts: S.hearts, maxHearts: S.maxHearts || MAX_HEARTS, baseMax: level.maxHealth, progress: dd.ramp }), laneX(row.open), z);
      S.spawnZ += row.gap;
    }
  }

  function update() {
    const level = levelManager.active;
    if (!level) return;
    if (level.endless) { updateEndless(level); return; }
    const L = level.length, ramp = rampFactor(level, clamp(S.pz / L, 0, 1));
    const boss = level.boss;
    while (S.spawnZ < S.pz + SPAWN_AHEAD && S.spawnZ < L - 50) {
      if (boss && bossSpawnedFor !== level.id && S.spawnZ >= boss.start - 26) {
        // the boss owns this stretch: spawn it once, leave a clear window around it, then carry on
        traffic.addBoss(laneX((level.id + 1) % 4), boss.start, boss);
        bossSpawnedFor = level.id;
        S.spawnZ = Math.max(S.spawnZ, boss.start + 30);
        continue;
      }
      const extra = spawnPattern(S.spawnZ, ramp);
      S.spawnZ += spawnGap(ramp, levelManager.onBridge(S.spawnZ), Math.random(), S.speed) + extra;
    }
  }

  function reset() { bossSpawnedFor = 0; planner.reset && planner.reset(); }
  return { spawnPattern, update, reset };
}


