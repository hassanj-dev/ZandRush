// powerups.js - the power-up table. Data only, imports nothing. Adding a pickup = adding a row here (+ a model in PowerUpManager).
//   id / entity type    same string (store entity type === table id)
//   duration            seconds the effect lasts (0 = instant)
//   stacking            'refresh'   picking up again resets the timer to `duration` (never adds time)
//                       'strongest' pickups share a `group`; only the highest `rank` is active, a weaker pickup is absorbed
//                       'instant'   applied once, nothing to expire
//   icon                key into ICONS (inline SVG path, 24x24 viewBox, stroke style) used by the HUD chips
//   spawnWeight/minProgress   how often it appears among pickups, and the earliest level progress (0..1) it may spawn at
//   score / meter       flat score and nitro-meter fill granted on pickup
export const ICONS = {
  flame:  'M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z',
  bolt:   'M13 2L4 14h7l-1 8 9-12h-7z',
  magnet: 'M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  clock:  'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  heart:  'M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z',
  plus:   'M12 5v14M5 12h14'
};

export const POWERUPS = {
  nitro:  { id: 'nitro',  name: 'Nitro',      duration: 4.5, stacking: 'strongest', group: 'boost', rank: 1, boostAdd: 16, icon: 'flame',  color: '#FF873E', spawnWeight: 12, minProgress: 0,    score: 100, meter: 25, toast: 'NITRO!',      hint: 'Short speed boost' },
  mega:   { id: 'mega',   name: 'Mega Nitro', duration: 4.5, stacking: 'strongest', group: 'boost', rank: 2, boostAdd: 22, icon: 'bolt',   color: '#FFC857', spawnWeight: 3,  minProgress: 0.25, score: 150, meter: 40, toast: 'MEGA NITRO!', hint: 'Short mega boost' },
  magnet: { id: 'magnet', name: 'Magnet',     duration: 7,  stacking: 'refresh',   icon: 'magnet', color: '#F06464', spawnWeight: 15, minProgress: 0,    score: 0, meter: 0, toast: null, hint: 'MAGNET!' },
  shield: { id: 'shield', name: 'Shield',     duration: 12, stacking: 'refresh',   icon: 'shield', color: '#38D6B3', spawnWeight: 14, minProgress: 0.05, score: 0, meter: 0, toast: 'SHIELD!', hint: 'Blocks one hit' },
  slowmo: { id: 'slowmo', name: 'Slow-Mo',    duration: 5,  stacking: 'refresh',   icon: 'clock',  color: '#7FD0FF', spawnWeight: 10, minProgress: 0.1,  score: 0, meter: 0, toast: 'SLOW-MO!', hint: 'Traffic slows down', factor: 0.5 },
  repair: { id: 'repair', name: 'Repair',     duration: 0,  stacking: 'instant',   icon: 'plus',   color: '#38D6B3', spawnWeight: 15, minProgress: 0,    score: 0, meter: 0, toast: null, hint: '+1 HEART' },
  life:   { id: 'life',   name: 'Extra Life', duration: 0,  stacking: 'instant',   icon: 'heart',  color: '#F06464', spawnWeight: 5,  minProgress: 0.15, score: 0, meter: 0, toast: 'EXTRA LIFE!', hint: '+1 heart' }
};
export const MAX_EXTRA_HEARTS = 2;      // Extra Life can raise max hearts at most this far above the level's own maxHealth


