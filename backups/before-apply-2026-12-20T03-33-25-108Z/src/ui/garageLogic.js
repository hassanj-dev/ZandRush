// garageLogic.js - pure view-models for the Garage (Phase 9.7). No DOM, no THREE: tested in Node.
// Guesses about VehicleStore / config export names live in catalogFrom + createGarageData; check them with the probe commands.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const firstFn = (o, names) => { for (const n of names) if (o && typeof o[n] === 'function') return o[n].bind(o); return null; };

export const STAT_KEYS = [['maxSpeed', 'Top speed'], ['acceleration', 'Acceleration'], ['handling', 'Handling'], ['durability', 'Durability']];

// First export that is a list (array, or { id: {...} } map) of objects with ids and passes test(list, exportName).
export function catalogFrom(mod, test) {
  for (const [name, val] of Object.entries(mod || {})) {
    let list = null;
    if (Array.isArray(val)) list = val;
    else if (isObj(val)) list = Object.entries(val).map(([k, v]) => (isObj(v) ? { id: k, ...v } : null)).filter(Boolean);
    if (list && list.length && list.every(x => isObj(x) && x.id !== undefined) && test(list, name)) return list;
  }
  return [];
}

export function normalizeVehicle(v) {
  const s = isObj(v.stats) ? v.stats : v, n = x => Number(x) || 0;
  return { id: v.id, name: v.name || v.label || v.title || String(v.id), price: n(v.price),
    stats: { maxSpeed: n(s.maxSpeed), acceleration: n(s.acceleration ?? s.accel), handling: n(s.handling), durability: n(s.durability) } };
}
export function normalizeCosmetic(c) {
  let hex = c.hex || c.color || c.value || null;
  if (typeof hex === 'number') hex = '#' + hex.toString(16).padStart(6, '0');
  return { id: c.id, name: c.name || c.label || String(c.id), hex, price: Number(c.price) || 0 };
}

// Per vehicle: [{ key, label, frac }] where frac = value / best value in the catalog (0..1).
export function statBars(list) {
  const max = {}; STAT_KEYS.forEach(([k]) => { max[k] = Math.max(0, ...list.map(v => v.stats[k])); });
  return list.map(v => STAT_KEYS.map(([k, label]) => ({ key: k, label, frac: max[k] > 0 ? clamp(v.stats[k] / max[k], 0, 1) : 0 })));
}

export function buyState({ owned, selected, unlocked = true, price, wallet }) {
  if (owned && selected) return { kind: 'equipped', label: 'Equipped', need: 0 };
  if (owned) return { kind: 'equip', label: 'Equip', need: 0 };
  if (!unlocked) return { kind: 'locked', label: 'Locked', need: 0 };
  if (wallet >= price) return { kind: 'buy', label: 'Buy', need: 0 };
  return { kind: 'poor', label: 'Buy', need: price - wallet };
}
export const cycle = (i, n, d) => (n <= 0 ? 0 : (((i + d) % n) + n) % n);

export function createGarageData({ vstore, vehicles, rewards, vehicleMod, cosmeticMod }) {
  const list = catalogFrom(vehicleMod, l => l.some(v => 'price' in v || 'maxSpeed' in v || (isObj(v.stats) && 'maxSpeed' in v.stats))).map(normalizeVehicle);
  const pick = re => catalogFrom(cosmeticMod, (l, name) => re.test(name)).map(normalizeCosmetic);
  const cosmetics = { paint: pick(/paint|colou?r/i), wheels: pick(/wheel/i), trail: pick(/trail|flame|nitro/i) };

  function owned(id) {
    const fn = firstFn(vstore, ['owns', 'isOwned', 'has', 'hasVehicle']);
    if (fn) { const r = fn(id); if (typeof r === 'boolean') return r; }
    for (const p of ['owned', 'ownedIds', 'inventory']) {
      const o = vstore && vstore[p];
      if (Array.isArray(o)) return o.includes(id);
      if (o instanceof Set) return o.has(id);
      if (isObj(o)) return !!o[id];
    }
    const v = list.find(x => x.id === id);
    return !!v && v.price === 0;
  }
  function selectedId() {
    for (const p of ['selected', 'selectedId', 'current', 'equipped']) if (vstore && typeof vstore[p] === 'string') return vstore[p];
    const fn = firstFn(vstore, ['selected', 'getSelected', 'selectedId', 'getSelectedId', 'getEquipped']);
    const r = fn ? fn() : null;
    return typeof r === 'string' ? r : isObj(r) && r.id ? r.id : (list[0] && list[0].id);
  }
  function wallet() {
    let w = rewards && rewards.wallet;
    if (typeof w !== 'number') { const fn = firstFn(rewards, ['getWallet', 'balance', 'coins']); if (fn) w = fn(); }
    if (isObj(w)) w = w.coins !== undefined ? w.coins : w.balance;
    return Number.isFinite(w) ? w : 0;
  }
  const unlockFn = firstFn(vstore, ['isUnlocked', 'unlocked']);
  const unlocked = id => unlockFn ? unlockFn(id) === true : true;
  const cosmeticValue = (kind, id) => {
    const fn = firstFn(vstore, [kind]);
    if (!fn) return null;
    const value = fn(id);
    // VehicleStore returns wheel/trail definitions, while the garage catalog is keyed by id.
    return isObj(value) ? (value.id ?? null) : value;
  };
  const result = r => ({ ok: r === true || !!(r && r.ok !== false && !r.error), msg: (r && (r.reason || r.error || r.message)) || '' });
  return {
    list, bars: statBars(list), cosmetics, owned, selectedId, wallet, unlocked, cosmeticValue,
    buy: id => { const r = result(vstore.buy(id)); return r.ok ? r : { ok: false, msg: r.msg || 'Not enough coins' }; },
    select: id => { const r = result(vstore.select(id)); if (r.ok) vehicles.equipSelected(); return r; },
    preview: id => vehicles.equip(id),                       // ignores ownership: look before you buy
    restore: () => vehicles.equipSelected(),
    setCosmetic(kind, item) {
      if (kind === 'paint') return vehicles.setPaint(item.hex);
      if (kind === 'wheels') return vehicles.setWheels(item.id);
      if (kind === 'trail') return vehicles.setTrail(item.id);
      return { ok: false, reason: 'Unknown cosmetic type' };
    }
  };
}

