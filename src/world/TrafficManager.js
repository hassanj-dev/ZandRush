// TrafficManager.js - moving traffic cars.
import { rnd, pick } from '../utils.js';
import { templates, TRAFFIC_MODELS } from '../ModelLibrary.js';

export function createTraffic({ store }) {
  function addTraffic(x, z) {
    const name = pick(TRAFFIC_MODELS), t = templates[name];
    const truck = name === 'delivery' || name === 'van';
    store.add({ type: 'car', mesh: t.obj.clone(), x, z, hw: t.hw * 0.9, hd: t.hd * 0.9, vz: truck ? rnd(6, 9) : rnd(8, 12) });
  }
  return { addTraffic };
}

