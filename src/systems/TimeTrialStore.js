// TimeTrialStore.js - saved personal-best time for the standalone Time Trial mode.
export function createTimeTrialStore({ saveSys }) {
  if (!saveSys || !saveSys.data) throw new TypeError('TimeTrialStore needs a loaded save system');
  const getBest = () => {
    const t = saveSys.data.timeTrial && saveSys.data.timeTrial.bestTime;
    return Number.isFinite(t) && t > 0 ? t : 0;
  };
  function record(seconds) {
    const time = Number(seconds);
    const previous = getBest();
    if (!(Number.isFinite(time) && time > 0)) return { newBestTime: false, bestTime: previous };
    const newBestTime = previous === 0 || time < previous;
    if (newBestTime) {
      if (!saveSys.data.timeTrial || typeof saveSys.data.timeTrial !== 'object') saveSys.data.timeTrial = { bestTime: 0 };
      saveSys.data.timeTrial.bestTime = time;
    }
    saveSys.save();
    return { newBestTime, bestTime: getBest() };
  }
  return { getBest, record };
}
