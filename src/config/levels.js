// levels.js - mission data. Adding a mission = adding an object here (no gameplay code changes).
//
// segments:  ordered biome stretches; level length = sum of segment lengths (use multiples of 24).
// difficulty 0..1 scales spawn density ramps; trafficDensity / obstacleDensity are base multipliers.
// weather:   'clear' | 'random' | 'rain'   (random = timed toggles as in the original game)
// stars:     star 1 = complete; stars 2 and 3 are rules evaluated at mission end:
//            { type:'coins' }              coins collected >= targetCoins
//            { type:'maxHits', value:n }   hits taken <= n
//            { type:'time', value:sec }    finished within sec seconds
//            { type:'closeCalls', value:n } at least n close calls
export const LEVELS = [
  {
    id: 1, name: 'Sunset Dunes', difficultyLabel: 'Easy',
    description: 'Deliver an important package across the desert.',
    segments: [{ biome: 'desert', length: 960 }],
    difficulty: 0.1, trafficDensity: 0.2, obstacleDensity: 0.15,
    targetCoins: 15, maxHealth: 3, weather: 'clear', rewardCoins: 100,
    objectives: ['Learn the driving controls', 'Collect 15 coins', 'Reach the delivery point', 'Avoid traffic'],
    stars: [{ type: 'complete' }, { type: 'coins' }, { type: 'maxHits', value: 1 }]
  },
  {
    id: 2, name: 'Green Valley', difficultyLabel: 'Easy to Medium',
    description: 'Wind through the valley while traffic picks up.',
    segments: [{ biome: 'green', length: 1200 }],
    difficulty: 0.3, trafficDensity: 0.4, obstacleDensity: 0.3,
    targetCoins: 20, maxHealth: 3, weather: 'random', rewardCoins: 150,
    objectives: ['Collect 20 coins', 'Avoid moving traffic', 'Finish with limited damage'],
    stars: [{ type: 'complete' }, { type: 'coins' }, { type: 'maxHits', value: 1 }]
  },
  {
    id: 3, name: 'Wild Jungle', difficultyLabel: 'Medium',
    description: 'Fragile cargo, thick trees and tricky traffic.',
    segments: [{ biome: 'jungle', length: 1440 }],
    difficulty: 0.5, trafficDensity: 0.55, obstacleDensity: 0.5,
    targetCoins: 25, maxHealth: 3, weather: 'random', rewardCoins: 200,
    objectives: ['Collect 25 coins', 'Navigate tough traffic patterns', 'Avoid obstacles', 'Protect the cargo'],
    stars: [{ type: 'complete' }, { type: 'coins' }, { type: 'maxHits', value: 0 }]
  },
  {
    id: 4, name: 'Ocean Bridge', difficultyLabel: 'Hard',
    description: 'A long bridge over open water. Keep off the rails.',
    segments: [{ biome: 'desert', length: 240 }, { biome: 'sea', length: 1200 }, { biome: 'desert', length: 240 }],
    difficulty: 0.7, trafficDensity: 0.6, obstacleDensity: 0.4,
    targetCoins: 30, maxHealth: 3, weather: 'random', rewardCoins: 300,
    objectives: ['Collect 30 coins', 'Cross the ocean bridge', 'Avoid scraping the rails', 'Dodge moving traffic'],
    stars: [{ type: 'complete' }, { type: 'coins' }, { type: 'maxHits', value: 1 }]
  },
  {
    id: 5, name: 'Grand Delivery', difficultyLabel: 'Expert',
    description: 'The long haul: every biome, rising difficulty.',
    segments: [
      { biome: 'desert', length: 480 }, { biome: 'green', length: 480 }, { biome: 'jungle', length: 480 },
      { biome: 'sea', length: 480 }, { biome: 'desert', length: 480 }
    ],
    difficulty: 0.9, trafficDensity: 0.7, obstacleDensity: 0.6,
    targetCoins: 40, maxHealth: 3, weather: 'random', rewardCoins: 500,
    objectives: ['Complete the long delivery', 'Collect 40 coins', 'Handle every environment', 'Reach the final destination'],
    stars: [{ type: 'complete' }, { type: 'coins' }, { type: 'maxHits', value: 1 }]
  }
];

