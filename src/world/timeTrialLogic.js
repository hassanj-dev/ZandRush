// Time Trial rules and a short, reproducible course definition. Pure: no DOM or THREE.
export const TIME_TRIAL_ID = 101;

/** Build a separately tracked time-trial copy of the first campaign route. */
export function makeTimeTrialLevel(baseLevel) {
  if (!baseLevel || !Array.isArray(baseLevel.segments) || !baseLevel.segments.length) {
    throw new TypeError('Time Trial needs a valid base level with segments');
  }
  return {
    ...baseLevel,
    id: TIME_TRIAL_ID,
    name: 'Time Trial',
    timeTrial: true,
    endless: false,
    difficultyLabel: 'Time Trial',
    description: 'Reach the finish gate as quickly as possible. Your best time and finish reward are saved.',
    segments: baseLevel.segments.map(s => ({ ...s })),
    targetCoins: 0,
    rewardCoins: 0,
    objectives: ['Reach the finish gate', 'Beat your personal best'],
    stars: [{ type: 'complete' }, { type: 'time', value: 45 }, { type: 'time', value: 35 }]
  };
}

/** Speed-tier reward for a successful finish; wrecked runs pay no time bonus. */
export function timeTrialReward(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  if (seconds <= 35) return 500;
  if (seconds <= 45) return 350;
  if (seconds <= 55) return 250;
  if (seconds <= 70) return 150;
  return 75;
}

export function formatTimeTrialTime(seconds) {
  const t = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const minutes = Math.floor(t / 60);
  const wholeSeconds = Math.floor(t % 60);
  const tenths = Math.floor((t - Math.floor(t)) * 10);
  return `${minutes}:${String(wholeSeconds).padStart(2, '0')}.${tenths}`;
}
