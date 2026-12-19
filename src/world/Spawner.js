// Spawner.js - decides WHAT appears WHERE ahead of the player.
// Still uses the temporary fixed route constants; Phase 4 swaps them for level data.
import { SPAWN_AHEAD, LEVEL_LENGTH, SEA_START, SEA_END, MAX_HEARTS } from '../config/GameConfig.js';
import { rnd, clamp, shuffle, laneX } from '../utils.js';
import { S } from '../game/GameState.js';

export function createSpawner({ obstacles, traffic, powerups }) {
  function spawnPattern(z, prog) {
    const bridge = z >= SEA_START && z < SEA_END;                // bridge: fewer blockers, more coins
    const t1 = bridge ? 0.55 : 0.30, t2 = bridge ? 0.69 : 0.60, t3 = bridge ? 0.80 : 0.84;
    const r = Math.random();
    if (r < t1) {
      powerups.spawnCoinLine(z);
      if (bridge && Math.random() < 0.35) powerups.spawnCoinLine(z + 22);
    } else if (r < t2) {
      const n = !bridge && Math.random() < 0.35 + 0.4 * prog ? 2 : 1;
      shuffle([0, 1, 2, 3]).slice(0, n).forEach(l => (Math.random() < 0.5 ? obstacles.addBarricade : obstacles.addCones)(laneX(l), z));
    } else if (r < t3) {
      const n = !bridge && Math.random() < 0.25 + 0.35 * prog ? 2 : 1;
      shuffle([0, 1, 2, 3]).slice(0, n).forEach((l, i) => traffic.addTraffic(laneX(l), z + i * 3));
    } else {
      const p = Math.random(), x = laneX(Math.floor(rnd(0, 4)));
      if (p < 0.55) powerups.addNitro(x, z);
      else if (p < 0.8) powerups.addMagnet(x, z);
      else if (S.hearts < MAX_HEARTS) powerups.addRepair(x, z);
      else powerups.addNitro(x, z);
    }
  }

  function update() {
    const prog = clamp(S.pz / LEVEL_LENGTH, 0, 1);
    while (S.spawnZ < S.pz + SPAWN_AHEAD && S.spawnZ < LEVEL_LENGTH - 50) {
      spawnPattern(S.spawnZ, prog);
      S.spawnZ += rnd(11, 17) * (1 - 0.3 * prog) * (S.spawnZ >= SEA_START && S.spawnZ < SEA_END ? 0.8 : 1);
    }
  }

  return { spawnPattern, update };
}
