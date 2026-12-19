// challenges.js - pool of optional challenges. Data only. The daily set is DAILY_COUNT of these, picked by date (campaign/challengeLogic.js).
// rule: { stat, min?, max? } is checked against the finished run's stats:
//   coins, hits, heartsMissing (max hearts - hearts at the end), avgSpeed (m/s over the whole route), closeCalls, driftDistance (m)
// requiresWin: the run must reach the finish line (otherwise any finished run counts, even a failed one).
export const DAILY_COUNT = 3;
export const CHALLENGE_POOL = [
  { id: 'coins25',     title: 'Coin Rush',       desc: 'Collect 25 coins in a single run.',                      rule: { stat: 'coins', min: 25 },           requiresWin: false, reward: 40 },
  { id: 'no_hits',     title: 'Untouchable',     desc: 'Complete a mission without a single collision.',         rule: { stat: 'hits', max: 0 },             requiresWin: true,  reward: 60 },
  { id: 'full_hearts', title: 'Mint Condition',  desc: 'Reach the finish with every heart intact.',              rule: { stat: 'heartsMissing', max: 0 },    requiresWin: true,  reward: 50 },
  { id: 'speed_run',   title: 'Speed Run',       desc: 'Finish a mission at an average of 86 km/h or faster.',   rule: { stat: 'avgSpeed', min: 24 },        requiresWin: true,  reward: 60 },
  { id: 'close5',      title: 'Edge of Control', desc: 'Pull off 5 close calls in a single run.',                rule: { stat: 'closeCalls', min: 5 },        requiresWin: false, reward: 40 },
  { id: 'drift150',    title: 'Sideways',        desc: 'Drift 150 metres in a single run.',                      rule: { stat: 'driftDistance', min: 150 },  requiresWin: false, reward: 50 }
];

