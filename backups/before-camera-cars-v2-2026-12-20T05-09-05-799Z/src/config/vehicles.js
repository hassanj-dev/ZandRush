// vehicles.js - the car roster. Data only, imports nothing.
// id = save/store id, model = key in templates (models/<model>.glb), stats feed VehicleManager.tuningFor().
//   maxSpeed   top speed with throttle (m/s)      accel      m/s^2 on throttle
//   handling   steering multiplier                 durability >1 = hits cost less speed and knock back less
// unlock: { type:'start' } | { type:'mission', id } (that mission completed) | { type:'stars', n } | { type:'level', n } (player level)
// A car is usable when it is owned; "unlocked" only means it may be bought. optional:true = model file may be missing.
export const STARTER_ID = 'sedan';
export const VEHICLES = [
  { id: 'sedan',  name: 'Starter',    model: 'sedan',            price: 0,    unlock: { type: 'start' },            stats: { maxSpeed: 32, accel: 18, handling: 1.0,  durability: 1.0 } },
  { id: 'sports', name: 'Sports',     model: 'hatchback-sports', price: 600,  unlock: { type: 'mission', id: 1 },    stats: { maxSpeed: 34, accel: 21, handling: 1.12, durability: 0.9 } },
  { id: 'van',    name: 'Cargo Van',  model: 'van',              price: 800,  unlock: { type: 'mission', id: 2 },    stats: { maxSpeed: 29, accel: 14, handling: 0.85, durability: 1.5 } },
  { id: 'suv',    name: 'Explorer',   model: 'suv',              price: 1200, unlock: { type: 'mission', id: 3 },    stats: { maxSpeed: 31, accel: 16, handling: 0.95, durability: 1.3 } },
  { id: 'taxi',   name: 'City Taxi',  model: 'taxi',             price: 1500, unlock: { type: 'stars', n: 6 },       stats: { maxSpeed: 33, accel: 19, handling: 1.05, durability: 1.0 } },
  { id: 'future', name: 'Future GT',  model: 'race-future',      price: 3500, unlock: { type: 'mission', id: 4 },    stats: { maxSpeed: 37, accel: 24, handling: 1.2,  durability: 1.1 } },
  { id: 'race',   name: 'Racer',      model: 'race',             price: 5000, unlock: { type: 'level', n: 10 },      stats: { maxSpeed: 35, accel: 22, handling: 1.15, durability: 1.0 }, optional: true },
  // Sketchfab cars (models/sk_*.glb). Unlocked from the start so you can try them; raise price / change unlock later.
  { id: 'stylized',   name: 'Stylized',   model: 'sk_stylized',   price: 400,  unlock: { type: 'start' }, stats: { maxSpeed: 32, accel: 19, handling: 1.05, durability: 1.0 }, optional: true },
  { id: 'sportslite', name: 'Sports Lite', model: 'sk_sportslite', price: 900,  unlock: { type: 'start' }, stats: { maxSpeed: 34, accel: 21, handling: 1.1,  durability: 0.95 }, optional: true },
  { id: 'bolide',     name: 'Bolide',     model: 'sk_bolide',     price: 2500, unlock: { type: 'start' }, stats: { maxSpeed: 38, accel: 24, handling: 1.2,  durability: 0.9 }, optional: true },
  { id: 'porsche',    name: 'Carrera 4S', model: 'sk_porsche',    price: 3000, unlock: { type: 'start' }, stats: { maxSpeed: 36, accel: 23, handling: 1.15, durability: 1.0 }, optional: true }
];
export const getVehicle = id => VEHICLES.find(v => v.id === id) || null;

// ctx = { completed(id)->bool, totalStars()->n, level()->n }. Pure.
export function isUnlocked(def, ctx) {
  const u = def.unlock || { type: 'start' };
  if (u.type === 'start') return true;
  if (u.type === 'mission') return !!ctx.completed(u.id);
  if (u.type === 'stars') return ctx.totalStars() >= u.n;
  if (u.type === 'level') return ctx.level() >= u.n;
  return false;
}
// Buy/select rules. owned = array of ids. Returns { ok, reason? }.
export function canBuy(def, owned, wallet, ctx) {
  if (!def) return { ok: false, reason: 'Unknown vehicle' };
  if (owned.includes(def.id)) return { ok: false, reason: 'Already owned' };
  if (!isUnlocked(def, ctx)) return { ok: false, reason: 'Locked' };
  if (wallet < def.price) return { ok: false, reason: 'Not enough coins' };
  return { ok: true };
}
export const canSelect = (def, owned) => !!def && owned.includes(def.id);


