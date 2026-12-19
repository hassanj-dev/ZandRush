// Spawner.js - decides WHAT appears WHERE ahead of the player, from the active level's data.
import { SPAWN_AHEAD, MAX_HEARTS } from '../config/GameConfig.js';
import { rnd, clamp, shuffle, laneX } from '../utils.js';
import { S } from '../game/GameState.js';
import { patternThresholds, rampFactor, multiLaneChance, spawnGap } from './worldMath.js';

export function createSpawner({ obstacles, traffic, powerups, levelManager }) {
  function spawnPattern(z, ramp) {
    const level = levelManager.active, bridge = levelManager.onBridge(z);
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
  }

  function update() {
    const level = levelManager.active;
    if (!level) return;
    const L = level.length, ramp = rampFactor(level, clamp(S.pz / L, 0, 1));
    while (S.spawnZ < S.pz + SPAWN_AHEAD && S.spawnZ < L - 50) {
      spawnPattern(S.spawnZ, ramp);
      S.spawnZ += spawnGap(ramp, levelManager.onBridge(S.spawnZ), Math.random());
    }
  }

  return { spawnPattern, update };
}
