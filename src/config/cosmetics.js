// cosmetics.js - paint / wheel / nitro-trail options. Data only. All free; each is saved per vehicle.
export const PAINTS = [
  { id: 'orange', name: 'Sunset Orange', hex: '#ff873e' }, { id: 'teal', name: 'Lagoon', hex: '#38d6b3' },
  { id: 'blue', name: 'Cobalt', hex: '#3a7bff' }, { id: 'red', name: 'Racing Red', hex: '#ee3b3b' },
  { id: 'yellow', name: 'Canary', hex: '#ffc857' }, { id: 'violet', name: 'Violet', hex: '#9b6bff' },
  { id: 'black', name: 'Midnight', hex: '#2a3140' }, { id: 'white', name: 'Pearl', hex: '#f4f7fc' }
];
export const WHEELS = [
  { id: 'stock', name: 'Stock', color: null }, { id: 'chrome', name: 'Chrome', color: '#d5dde8' },
  { id: 'gold', name: 'Gold', color: '#ffc857' }, { id: 'red', name: 'Red', color: '#ee5a5a' }, { id: 'teal', name: 'Teal', color: '#38d6b3' }
];
export const TRAILS = [
  { id: 'fire', name: 'Fire', color: 0xff8a1a }, { id: 'ice', name: 'Ice', color: 0x7fd0ff },
  { id: 'toxic', name: 'Toxic', color: 0x7dff4f }, { id: 'violet', name: 'Violet', color: 0xc86bff }, { id: 'gold', name: 'Gold', color: 0xffd23f }
];
export const DEFAULT_TRAIL = 'fire';
export const isHex = s => typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s);
export const getWheel = id => WHEELS.find(w => w.id === id) || null;
export const getTrail = id => TRAILS.find(t => t.id === id) || null;

