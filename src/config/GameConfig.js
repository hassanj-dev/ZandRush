// GameConfig.js - constants only. Imports nothing.
// Route constants (ZONE_LEN, BIOME_SEQ, LEVEL_LENGTH, SEA_*) were removed in Phase 4B: see config/levels.js.

// --- road / lanes ---
export const LANE_WIDTH = 3.4;
export const LANES = 4;
export const ROAD_HALF = LANE_WIDTH * LANES / 2;      // 6.8
export const MAX_X = ROAD_HALF - 1.4;                 // player clamp
export const TEX_LEN = 8;
export const ROAD_LEN = 320;

// --- speed / steering ---
export const BASE_SPEED = 19;
export const MAX_SPEED = 26;
export const STEER_SPEED = 11;

// --- power-ups / health / combo ---
export const BOOST_ADD = 16;
export const BOOST_TIME = 4;
export const MAGNET_TIME = 7;
export const INVULN_TIME = 1.8;
export const MAX_HEARTS = 3;                          // default; each level sets its own maxHealth
export const COMBO_TIME = 3;
export const NEAR_GAP = 0.75;

// --- spawning / scenery ---
export const SPAWN_AHEAD = 130;
export const FIRST_OBSTACLE_Z = 45;
export const BAND = 24;
export const SCENERY_AHEAD = 220;
export const KEEP_BEHIND = 40;

// --- player hitbox (becomes per-vehicle in Phase 6) ---
export const PLAYER_HW = 0.8;
export const PLAYER_HD = 1.7;

// --- storage ---
export const BEST_KEY = 'desertRacerBest';

// --- biome lookahead (metres before a biome border at which the weather/tag switches) ---
export const BIOME_LOOKAHEAD = 60;

// --- sea / bridge ---
export const WATER_Y = -3;
export const RAIL_X = 6.6;
export const RAIL_THICK = 0.28;
export const RAIL_LIMIT = RAIL_X - RAIL_THICK / 2 - PLAYER_HW;
export const BOAT_BOW = 1;                            // set to -1 if boat models sail backwards

