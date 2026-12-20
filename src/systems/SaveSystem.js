// SaveSystem.js - versioned, safe, migrating save. No THREE, no DOM.
// createSaveSystem(storage) works with window.localStorage or any {getItem,setItem,removeItem}.
import { SAVE_KEY, LEGACY_BEST_KEY, SAVE_VERSION } from '../config/ProgressionConfig.js';
import { REMOVED_VEHICLES } from '../config/vehicles.js';

export function defaultSave() {
  return {
    v: SAVE_VERSION,
    wallet: 0,                 // spendable coins
    lifetimeCoins: 0,          // total ever earned (never decreases)
    xp: 0,
    level: 1,
    missions: {},              // id -> { stars, bestScore, bestTime, completions }
    endless: { bestScore: 0, bestDistance: 0 },
    timeTrial: { bestTime: 0 },
    lastMission: 0,
    vehicles: { owned: ['sedan'], selected: 'sedan' },
    cosmetics: { paint: {}, wheels: {}, trail: {} },   // per vehicle id
    achievements: {},          // id -> { unlockedAt }
    counters: {},              // lifetime counters used by achievements
    challenges: { day: '', claimed: [] },
    settings: {
      quality: 'auto', cameraSensitivity: 1, steeringSensitivity: 1,
      vibration: false, uiScale: 1, reduceMotion: false, controls: 'auto'
    }
  };
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

// Fill every missing field from defaults, drop wrong types, keep valid data.
export function sanitize(raw) {
  const d = defaultSave();
  const s = isObj(raw) ? raw : {};
  const out = defaultSave();
  out.wallet = Math.max(0, Math.floor(num(s.wallet, d.wallet)));
  out.lifetimeCoins = Math.max(out.wallet, Math.floor(num(s.lifetimeCoins, d.lifetimeCoins)));
  out.xp = Math.max(0, Math.floor(num(s.xp, 0)));
  out.level = Math.max(1, Math.floor(num(s.level, 1)));
  out.lastMission = Math.max(0, Math.floor(num(s.lastMission, 0)));

  if (isObj(s.missions)) {
    for (const [id, m] of Object.entries(s.missions)) {
      if (!isObj(m)) continue;
      out.missions[id] = {
        stars: Math.min(3, Math.max(0, Math.floor(num(m.stars, 0)))),
        bestScore: Math.max(0, Math.floor(num(m.bestScore, 0))),
        bestTime: Math.max(0, num(m.bestTime, 0)),
        completions: Math.max(0, Math.floor(num(m.completions, 0)))
      };
    }
  }
  if (isObj(s.endless)) {
    out.endless.bestScore = Math.max(0, Math.floor(num(s.endless.bestScore, 0)));
    out.endless.bestDistance = Math.max(0, Math.floor(num(s.endless.bestDistance, 0)));
  }
  if (isObj(s.timeTrial)) out.timeTrial.bestTime = Math.max(0, num(s.timeTrial.bestTime, 0));

  if (isObj(s.vehicles)) {
    const owned = Array.isArray(s.vehicles.owned) ? s.vehicles.owned.filter(x => typeof x === 'string') : [];
    if (!owned.includes('sedan')) owned.unshift('sedan');            // the starter car is always owned
    // a car that was removed from the roster is refunded once (it disappears from the saved list on the next save)
    const kept = owned.filter(id => { if (REMOVED_VEHICLES[id] === undefined) return true; out.wallet += REMOVED_VEHICLES[id]; out.lifetimeCoins = Math.max(out.lifetimeCoins, out.wallet); return false; });
    out.vehicles.owned = [...new Set(kept)];
    out.vehicles.selected = out.vehicles.owned.includes(s.vehicles.selected) ? s.vehicles.selected : 'sedan';
  }
  if (isObj(s.cosmetics)) {
    for (const k of ['paint', 'wheels', 'trail']) if (isObj(s.cosmetics[k])) out.cosmetics[k] = { ...s.cosmetics[k] };
  }
  if (isObj(s.achievements)) out.achievements = { ...s.achievements };
  if (isObj(s.counters)) {
    for (const [k, v] of Object.entries(s.counters)) if (Number.isFinite(v)) out.counters[k] = v;
  }
  if (isObj(s.challenges)) {
    out.challenges.day = typeof s.challenges.day === 'string' ? s.challenges.day : '';
    out.challenges.claimed = Array.isArray(s.challenges.claimed) ? s.challenges.claimed.filter(x => typeof x === 'string') : [];
  }
  if (isObj(s.settings)) {
    const st = s.settings, o = out.settings;
    if (['auto', 'low', 'med', 'high'].includes(st.quality)) o.quality = st.quality;
    o.cameraSensitivity = Math.min(2, Math.max(0.5, num(st.cameraSensitivity, 1)));
    o.steeringSensitivity = Math.min(2, Math.max(0.5, num(st.steeringSensitivity, 1)));
    o.uiScale = Math.min(1.25, Math.max(0.8, num(st.uiScale, 1)));
    o.vibration = st.vibration === true;           // off unless explicitly saved as true
    o.reduceMotion = st.reduceMotion === true;
    if (['auto', 'keyboard', 'touch'].includes(st.controls)) o.controls = st.controls;
  }
  return out;
}

// Migration chain: each step takes version n data and returns version n+1.
const MIGRATIONS = {
  // v1 had no JSON blob at all (only the legacy best-score key), handled in load().
  // Future: 2: s => ({ ...s, v: 3, newField: ... })
};
function migrate(data) {
  let v = Number.isFinite(data.v) ? data.v : 1;
  let cur = data;
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) break;                // unknown gap: sanitize() fills defaults
    cur = step(cur); v = cur.v;
  }
  return cur;
}

export function createSaveSystem(storage) {
  let data = defaultSave();
  let persistent = true;
  let writeBlocked = false;          // true when a corrupt save could not be backed up

  function readLegacyBest() {
    try { return Math.max(0, parseInt(storage.getItem(LEGACY_BEST_KEY) || '0', 10) || 0); }
    catch (e) { return 0; }
  }

  function load() {
    let text = null;
    try { text = storage.getItem(SAVE_KEY); }
    catch (e) { persistent = false; data = defaultSave(); return data; }

    if (text == null) {
      // First launch on v2: carry over the old best score (the old key is left untouched).
      data = defaultSave();
      const best = readLegacyBest();
      data.endless.bestScore = best;                 // the old game was one continuous run
      data.legacyBest = best;                        // kept so the UI can still show "Best score"
      return data;
    }

    let parsed;
    try { parsed = JSON.parse(text); }
    catch (e) { return handleCorrupt(text); }
    if (!isObj(parsed)) return handleCorrupt(text);

    if ((parsed.v | 0) > SAVE_VERSION) {
      // Saved by a NEWER build: do not downgrade or overwrite it.
      writeBlocked = true;
      data = sanitize(parsed);
      return data;
    }
    data = sanitize(migrate(parsed));
    const legacy = readLegacyBest();
    data.legacyBest = Math.max(legacy, Number(parsed.legacyBest) || 0);
    return data;
  }

  function handleCorrupt(text) {
    let backedUp = false;
    try {
      storage.setItem(SAVE_KEY + '.corrupt.' + Date.now(), text);
      backedUp = true;
    } catch (e) { /* storage full or blocked */ }
    writeBlocked = !backedUp;        // never overwrite unrecoverable data
    data = defaultSave();
    const best = readLegacyBest();
    data.endless.bestScore = best; data.legacyBest = best;
    return data;
  }

  function save() {
    if (writeBlocked) return false;
    try { storage.setItem(SAVE_KEY, JSON.stringify(data)); persistent = true; return true; }
    catch (e) { persistent = false; return false; }
  }

  // Wipe progress (Settings > Reset). The legacy best key is intentionally kept.
  function reset() {
    data = defaultSave();
    data.legacyBest = readLegacyBest();
    writeBlocked = false;
    return save();
  }

  return {
    load, save, reset,
    get data() { return data; },
    get persistent() { return persistent; },
    get writeBlocked() { return writeBlocked; }
  };
}


