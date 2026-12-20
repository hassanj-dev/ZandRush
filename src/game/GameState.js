// GameState.js - shared mutable run state. Leaf module: imports only config.
import { MAX_HEARTS, FIRST_OBSTACLE_Z, PLAYER_HW, PLAYER_HD } from '../config/GameConfig.js';
import { comboMult } from './comboLogic.js'; /*7B*/

export const S = {
  state: 'menu',            // 'menu' | 'play' | 'over' | 'win'
  loaded: false,
  paused: false,
  levelId: 1,               // mission that the next start() will play
  px: 0, pz: 0, vx: 0, steerIn: 0, speed: 0, time: 0,
  hearts: MAX_HEARTS, maxHearts: MAX_HEARTS, coins: 0,
  invuln: 0,
  boost: 0,                 // seconds of nitro boost left (pickup timer or held-key keep-alive)
  nitro: 0,                 // nitro meter 0..100 (VehiclePhysics NITRO.max)
  magnet: 0,
  drifting: false, driftRun: 0, driftTotal: 0,   // handbrake slide: current run (m) and run total (m)
  hw: PLAYER_HW, hd: PLAYER_HD,   // hitbox half width / half depth of the active vehicle (set when the model is built)
  py: 0, vy: 0, grounded: true, slope: 0, airT: 0,   // vertical axis (ramps, jumps)
  pitch: 0, pitchV: 0, roll: 0, rollV: 0, susp: 0, suspV: 0,   // visual suspension springs
  hitSlow: 0,               // post-hit slowdown /*7*/
  mega: 0, shield: 0, slowmo: 0, slowK: 0,   // power-up timers (s) and the smoothed slow-motion factor 0..1
  dmg: 0,                   // fractional damage carried between hits (vehicle durability)
  coinStreak: 0, coinStreakT: 0,   // consecutive-coin streak and its window timer
  spawnZ: FIRST_OBSTACLE_Z,
  score: 0, combo: 0, comboT: 0, closeCalls: 0, shake: 0,
  perfWarm: 0               // auto-quality warm-up timer
};

export const mult = () => comboMult(S.combo);


