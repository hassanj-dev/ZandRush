// TrafficManager.js - moving traffic cars and boss road rivals.
import { rnd, pick } from '../utils.js';
import { templates, TRAFFIC_MODELS } from '../ModelLibrary.js';

function cloneBossMaterials(root) {
  const owned = [];                                           // cloned materials: the store disposes them when the boss leaves
  root.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const tint = m => {
      const copy = m.clone(); owned.push(copy);
      if (copy.color) copy.color.setHex(0x9f3434);
      if (copy.emissive) copy.emissive.setHex(0x351010);
      return copy;
    };
    o.material = Array.isArray(o.material) ? o.material.map(tint) : tint(o.material);
    o.castShadow = true; o.receiveShadow = true;
  });
  return () => owned.forEach(m => m.dispose && m.dispose());
}

export function createTraffic({ store }) {
  function addTraffic(x, z) {
    const name = pick(TRAFFIC_MODELS), t = templates[name];
    if (!t) return null;
    const truck = name === 'delivery' || name === 'van';
    return store.add({ type: 'car', mesh: t.obj.clone(), x, z, hw: t.hw * 0.9, hd: t.hd * 0.9, vz: truck ? rnd(6, 9) : rnd(8, 12) });
  }

  function addBoss(x, z, def = {}) {
    const modelName = templates[def.model] ? def.model : templates.delivery ? 'delivery' : templates.van ? 'van' : TRAFFIC_MODELS.find(n => templates[n]);
    const t = modelName && templates[modelName];
    if (!t) return null;
    const mesh = t.obj.clone(), scale = Math.max(1.15, Math.min(1.7, Number(def.scale) || 1.35));
    mesh.scale.multiplyScalar(scale); const dispose = cloneBossMaterials(mesh);
    return store.add({
      type: 'car', boss: true, bossName: def.name || 'Road Boss', bossRewardCoins: Math.max(0, Math.floor(def.rewardCoins || 0)),
      mesh, dispose, x, z, hw: t.hw * scale * 0.92, hd: t.hd * scale * 0.95, vz: rnd(6, 8),
      bossTargetX: x, bossShiftAt: 0, bossShiftSeconds: Math.max(1.8, Number(def.laneChangeSeconds) || 2.6)
    });
  }
  return { addTraffic, addBoss };
}
