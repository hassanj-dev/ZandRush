// VehicleStore.js - buy / select / cosmetics rules over the save. Pure logic (no THREE, no DOM).
// Only owned vehicles can be selected or customised; buying checks unlock + wallet and pays through RewardManager.spend.
import { getVehicle, canBuy, canSelect, isUnlocked } from '../config/vehicles.js';
import { isHex, getWheel, getTrail } from '../config/cosmetics.js';

export function createVehicleStore({ saveSys, rewards, progress }) {
  const D = () => saveSys.data, V = () => D().vehicles, C = () => D().cosmetics;
  const ctx = () => ({ completed: id => progress.isCompleted(id), totalStars: () => progress.totalStars(), level: () => D().level });
  const fail = reason => ({ ok: false, reason });
  const ownedCheck = id => (V().owned.includes(id) ? null : fail('Not owned'));

  const owned = () => [...V().owned];
  const isOwned = id => V().owned.includes(id);
  const selected = () => (getVehicle(V().selected) && V().owned.includes(V().selected) ? V().selected : 'sedan');
  const unlocked = id => { const def = getVehicle(id); return !!def && isUnlocked(def, ctx()); };

  function buy(id) {
    const def = getVehicle(id), chk = canBuy(def, V().owned, rewards.wallet, ctx());
    if (!chk.ok) return chk;
    if (def.price > 0 && !rewards.spend(def.price)) return fail('Not enough coins');
    V().owned.push(def.id); saveSys.save();
    return { ok: true, spent: def.price };
  }
  function select(id) {
    if (!canSelect(getVehicle(id), V().owned)) return fail('Not owned');
    V().selected = id; saveSys.save();
    return { ok: true };
  }

  // cosmetics: stored per vehicle id, validated on write AND on read (a corrupt save never reaches the renderer)
  const paint = id => (isHex(C().paint[id]) ? C().paint[id] : null);
  const wheels = id => (getWheel(C().wheels[id]) ? C().wheels[id] : null);
  const trail = id => (getTrail(C().trail[id]) ? C().trail[id] : null);
  function setCosmetic(kind, id, value, valid) {
    const o = ownedCheck(id); if (o) return o;
    if (value === null || value === undefined) delete C()[kind][id];
    else if (!valid(value)) return fail('Invalid option');
    else C()[kind][id] = value;
    saveSys.save();
    return { ok: true };
  }
  const setPaint = (id, hex) => setCosmetic('paint', id, hex, isHex);
  const setWheels = (id, wid) => setCosmetic('wheels', id, wid, v => !!getWheel(v));
  const setTrail = (id, tid) => setCosmetic('trail', id, tid, v => !!getTrail(v));

  return { owned, isOwned, selected, isUnlocked: unlocked, buy, select, paint, wheels, trail, setPaint, setWheels, setTrail };
}


