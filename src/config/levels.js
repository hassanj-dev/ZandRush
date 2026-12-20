// levels.js - 50 campaign missions, generated from the original five route templates.
// The original route shapes for missions 1-5 are preserved; later levels extend those routes.
// Difficulty, traffic and obstacle density scale gradually through the full campaign.
const ROUTE_TEMPLATES = [
  { id: 1, name: 'Sunset Dunes', description: 'Deliver an important package across the desert.', segments: [{ biome: 'desert', length: 960 }], targetCoins: 15, maxHealth: 3, weather: 'clear', rewardCoins: 100, objectives: ['Learn the driving controls', 'Collect 15 coins', 'Reach the delivery point', 'Avoid traffic'] },
  { id: 2, name: 'Green Valley', description: 'Wind through the valley while traffic picks up.', segments: [{ biome: 'green', length: 1200 }], targetCoins: 20, maxHealth: 3, weather: 'random', rewardCoins: 150, objectives: ['Collect 20 coins', 'Avoid moving traffic', 'Finish with limited damage'] },
  { id: 3, name: 'Wild Jungle', description: 'Fragile cargo, thick trees and tricky traffic.', segments: [{ biome: 'jungle', length: 1440 }], targetCoins: 25, maxHealth: 3, weather: 'random', rewardCoins: 200, objectives: ['Collect 25 coins', 'Navigate traffic', 'Avoid obstacles', 'Protect the cargo'] },
  { id: 4, name: 'Ocean Bridge', description: 'A long bridge over open water. Keep off the rails.', segments: [{ biome: 'desert', length: 240 }, { biome: 'sea', length: 1200 }, { biome: 'desert', length: 240 }], targetCoins: 30, maxHealth: 3, weather: 'random', rewardCoins: 300, objectives: ['Collect 30 coins', 'Cross the ocean bridge', 'Avoid the rails', 'Dodge moving traffic'] },
  { id: 5, name: 'Grand Delivery', description: 'The long haul: every biome, rising difficulty.', segments: [{ biome: 'desert', length: 480 }, { biome: 'green', length: 480 }, { biome: 'jungle', length: 480 }, { biome: 'sea', length: 480 }, { biome: 'desert', length: 480 }], targetCoins: 40, maxHealth: 3, weather: 'random', rewardCoins: 500, objectives: ['Complete the long delivery', 'Collect 40 coins', 'Handle every environment', 'Reach the destination'] }
];

const NAMES = [
  'Sunset Dunes', 'Green Valley', 'Wild Jungle', 'Ocean Bridge', 'Grand Delivery',
  'Red Rock Pass', 'Cactus Run', 'Canyon Sprint', 'Dusty Crossing', 'Iron Jaw Convoy',
  'Pine Trail', 'River Bend', 'Jungle Outpost', 'Temple Road', 'Emerald Passage',
  'Monsoon Track', 'Wild Crossing', 'Broken Bridge', 'Deep Canopy', 'Jungle Guardian',
  'Coastline Run', 'Bluewater Causeway', 'Salt Flats', 'Harbor Rush', 'Tideway Tunnel',
  'Stormfront Road', 'Dune Switchback', 'Sunken Bridge', 'Coastal Freight', 'Sea Warden',
  'Ashen Canyon', 'Thunder Mesa', 'Blackstone Route', 'Red Sand Rally', 'Mirage Highway',
  'Scorching Pass', 'Dust Devil Run', 'Fireline Ridge', 'Outlaw Crossing', 'Iron Titan',
  'Last Frontier', 'Wasteland Express', 'Razorback Run', 'Crimson Dunes', 'Shifting Sands',
  'Eclipse Highway', 'Dragon Spine', 'Final Ascent', 'The Last Delivery', 'Grand Overlord'
];

const BOSS_BY_LEVEL = {
  10: { name: 'Iron Jaw', model: 'delivery', rewardCoins: 160, scale: 1.35 },
  20: { name: 'Jungle Guardian', model: 'delivery', rewardCoins: 220, scale: 1.4 },
  30: { name: 'Sea Warden', model: 'delivery', rewardCoins: 300, scale: 1.45 },
  40: { name: 'Iron Titan', model: 'delivery', rewardCoins: 380, scale: 1.5 },
  50: { name: 'Grand Overlord', model: 'delivery', rewardCoins: 550, scale: 1.6 }
};

// Boss missions get a route that matches the boss (and always contain the boss stretch in that biome).
const BOSS_ROUTES = {
  10: [{ biome: 'desert', length: 1440 }],
  20: [{ biome: 'jungle', length: 1680 }],
  30: [{ biome: 'desert', length: 240 }, { biome: 'sea', length: 1440 }, { biome: 'desert', length: 240 }],
  40: [{ biome: 'desert', length: 720 }, { biome: 'green', length: 480 }, { biome: 'desert', length: 720 }],
  50: [{ biome: 'desert', length: 480 }, { biome: 'green', length: 480 }, { biome: 'jungle', length: 480 }, { biome: 'sea', length: 720 }, { biome: 'desert', length: 480 }]
};
const roundBand = n => Math.max(120, Math.round(n / 24) * 24);
const difficultyLabel = id => id <= 10 ? 'Easy' : id <= 20 ? 'Normal' : id <= 30 ? 'Medium' : id <= 40 ? 'Hard' : id < 50 ? 'Expert' : 'Final Boss';
const makeSegments = (base, id) => {
  if (id <= 5) return base.segments.map(s => ({ ...s }));
  if (BOSS_ROUTES[id]) return BOSS_ROUTES[id].map(s => ({ ...s }));
  const scale = 1 + (id - 5) * 0.0055;
  return base.segments.map(s => ({ biome: s.biome, length: roundBand(s.length * scale) }));
};

export const LEVELS = Array.from({ length: 50 }, (_, index) => {
  const id = index + 1, base = ROUTE_TEMPLATES[index % ROUTE_TEMPLATES.length];
  const difficulty = 0.06 + (index / 49) * 0.88;
  const bossDef = BOSS_BY_LEVEL[id];
  const segments = makeSegments(base, id);
  const length = segments.reduce((sum, s) => sum + s.length, 0);
  const targetCoins = id <= 5 ? base.targetCoins : Math.round(18 + id * 1.05);
  const maxHealth = id <= 25 ? 3 : 2;
  const objectives = [`Collect ${targetCoins} coins`, 'Avoid traffic and road hazards', 'Reach the delivery point'];
  if (bossDef) objectives.push(`Overtake the ${bossDef.name} road boss`);
  return {
    id,
    name: NAMES[index],
    difficultyLabel: difficultyLabel(id),
    description: bossDef ? `Boss challenge: face ${bossDef.name} and get the delivery through.` : (id <= 5 ? base.description : `A longer route with tighter traffic and tougher road hazards. Mission ${id} of 50.`),
    segments,
    difficulty,
    trafficDensity: 0.22 + difficulty * 0.40,
    obstacleDensity: 0.08 + difficulty * 0.24,
    targetCoins,
    maxHealth: bossDef ? Math.max(2, maxHealth) : maxHealth,
    weather: id <= 5 ? base.weather : bossDef && id >= 30 ? 'rain' : (id % 3 === 0 ? 'random' : 'clear'),
    rewardCoins: (id <= 5 ? base.rewardCoins : 90 + id * 18) + (bossDef ? bossDef.rewardCoins : 0),
    objectives,
    stars: [
      { type: 'complete' },
      { type: 'coins', label: `Collect ${targetCoins} coins` },
      { type: 'maxHits', value: id <= 20 ? 1 : 0, label: id <= 20 ? 'Take no more than 1 hit' : 'Finish without taking damage' }
    ],
    ...(bossDef ? { boss: { ...bossDef, start: roundBand(length * 0.66), end: roundBand(length * 0.84), laneChangeSeconds: Math.max(1.8, 3.0 - difficulty * 0.8) } } : {})
  };
});
