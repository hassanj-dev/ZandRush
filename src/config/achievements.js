// achievements.js - achievement table. Data only, imports nothing. Adding an achievement = adding a row.
//   counter  key in the saved lifetime counters (save.counters), updated by campaign/achievementLogic.js
//   target   counter value that unlocks it           reward  wallet coins paid once, at unlock
//   icon     name in ui/icons.js                     unit    optional suffix for progress text ('m', 's')
export const ACHIEVEMENTS = [
  { id: 'first_delivery',    name: 'First Delivery',    desc: 'Complete your first mission.',                        icon: 'flag',   counter: 'missionsCompleted', target: 1,    reward: 50 },
  { id: 'perfect_driver',    name: 'Perfect Driver',    desc: 'Complete 3 missions without taking a single hit.',    icon: 'shield', counter: 'perfectRuns',       target: 3,    reward: 150 },
  { id: 'coin_collector',    name: 'Coin Collector',    desc: 'Collect 500 coins on the road.',                      icon: 'coin',   counter: 'coinsCollected',    target: 500,  reward: 200 },
  { id: 'nitro_master',      name: 'Nitro Master',      desc: 'Spend 120 seconds boosting with nitro.',              icon: 'flame',  counter: 'boostSeconds',      target: 120,  reward: 150, unit: 's' },
  { id: 'drift_master',      name: 'Drift Master',      desc: 'Drift a total of 2,000 metres.',                      icon: 'gauge',  counter: 'driftMeters',       target: 2000, reward: 200, unit: 'm' },
  { id: 'risk_taker',        name: 'Risk Taker',        desc: 'Pull off 100 close calls.',                           icon: 'bolt',   counter: 'closeCalls',        target: 100,  reward: 200 },
  { id: 'jungle_explorer',   name: 'Jungle Explorer',   desc: 'Deliver your cargo through the jungle.',              icon: 'tree',   counter: 'jungleDeliveries',  target: 1,    reward: 100 },
  { id: 'ocean_explorer',    name: 'Ocean Explorer',    desc: 'Cross the ocean bridge and deliver your cargo.',      icon: 'waves',  counter: 'oceanDeliveries',   target: 1,    reward: 100 },
  { id: 'campaign_complete', name: 'Campaign Complete', desc: 'Complete every campaign mission.',                    icon: 'trophy', counter: 'campaignComplete',  target: 1,    reward: 500 }
];

