// GameState.js - shared mutable run state. Leaf module: imports only config.
// Everything that used to be a top-level `let` in game.js lives here as S.<name>.
import { MAX_HEARTS, FIRST_OBSTACLE_Z } from '../config/GameConfig.js';

export const S = {
  state: 'menu',            // 'menu' | 'play' | 'over' | 'win'
  loaded: false,
  px: 0, pz: 0, vx: 0, speed: 0, time: 0,
  hearts: MAX_HEARTS, coins: 0,
  invuln: 0, boost: 0, magnet: 0,
  slow: 0,                  // post-hit slowdown (renamed in Phase 7 before Slow Motion exists)
  spawnZ: FIRST_OBSTACLE_Z,
  score: 0, combo: 0, comboT: 0, closeCalls: 0, shake: 0
};
