// Spawner.js - decides WHAT appears WHERE ahead of the player, from the active level's data.
import { SPAWN_AHEAD, MAX_HEARTS } from '../config/GameConfig.js';
import { rnd, clamp, shuffle, laneX } from '../utils.js';
import { S } from '../game/GameState.js';
import { patternThresholds, rampFactor, multiLaneChance, spawnGap } from './worldMath.js';
import { rampChance, rampBarricadeZ, rampCoinsZ } from './rampLogic.js';

export function createSpawner({ obstacles, traffic, powerups, ramps, levelManager }) {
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
      const p = Math.random(), x = laneX(Math.floor(rnd(0, 4)));
      if (p < 0.55) powerups.addNitro(x, z);
      else if (p < 0.8) powerups.addMagnet(x, z);
      else if (S.hearts < (S.maxHearts || MAX_HEARTS)) powerups.addRepair(x, z);
      else powerups.addNitro(x, z);
    }
    return 0;
  }

  function update() {
    const level = levelManager.active;
    if (!level) return;
    const L = level.length, ramp = rampFactor(level, clamp(S.pz / L, 0, 1));
    while (S.spawnZ < S.pz + SPAWN_AHEAD && S.spawnZ < L - 50) {
      const extra = spawnPattern(S.spawnZ, ramp);
      S.spawnZ += spawnGap(ramp, levelManager.onBridge(S.spawnZ), Math.random()) + extra;
    }
  }

  return { spawnPattern, update };
}
