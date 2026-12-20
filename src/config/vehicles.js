// vehicles.js - ordered garage roster. Data only, imports nothing.
// Cars are ordered from slowest to fastest. Every car is bought with coins only (unlock = start), so saving coins is the progression.
// (The mission / stars / level unlock types still exist in isUnlocked() for future use.)
// REMOVED_VEHICLES: cars taken out of the roster; SaveSystem refunds a player who already bought one.
export const REMOVED_VEHICLES = { bolide: 2500 };
export const STARTER_ID = 'sedan';
export const VEHICLES = [
  { id: 'sedan', name: 'Starter', model: 'sedan', price: 0, unlock: { type: 'start' }, stats: { maxSpeed: 27, accel: 15, handling: 1.0, durability: 1.0 } },
  { id: 'sports', name: 'Sports', model: 'hatchback-sports', price: 600, unlock: { type: 'start' }, stats: { maxSpeed: 30, accel: 17, handling: 1.08, durability: 0.95 } },
  { id: 'van', name: 'Cargo Van', model: 'van', price: 800, unlock: { type: 'start' }, stats: { maxSpeed: 32, accel: 17.5, handling: 0.88, durability: 1.5 } },
  { id: 'suv', name: 'Explorer', model: 'suv', price: 1200, unlock: { type: 'start' }, stats: { maxSpeed: 34, accel: 19, handling: 0.98, durability: 1.3 } },
  { id: 'taxi', name: 'City Taxi', model: 'taxi', price: 1500, unlock: { type: 'start' }, stats: { maxSpeed: 36, accel: 20.5, handling: 1.05, durability: 1.05 } },
  { id: 'future', name: 'Future GT', model: 'race-future', price: 3500, unlock: { type: 'start' }, stats: { maxSpeed: 39, accel: 23, handling: 1.16, durability: 1.1 } },
  { id: 'race', name: 'Racer', model: 'race', price: 5000, unlock: { type: 'start' }, stats: { maxSpeed: 42, accel: 25, handling: 1.2, durability: 1.0 }, optional: true },
  { id: 'sportslite', name: 'Sports Lite', model: 'sk_sportslite', price: 7000, unlock: { type: 'start' }, stats: { maxSpeed: 45, accel: 27, handling: 1.24, durability: 0.95 }, optional: true }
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
