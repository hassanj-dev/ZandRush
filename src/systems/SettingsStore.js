// SettingsStore.js - persisted player settings (Phase 9.8). Pure: storage / navigator are injected, so it is tested in Node.
import { resolveReduceMotion, safeVibrationDuration } from './MotionSettings.js';
export const SETTINGS_KEY = 'desertDeliverySettings';
export const DEFAULTS = Object.freeze({ quality: 'auto', camera: 1, steer: 1, zones: true, touchButtons: true, vibration: false, uiScale: 1, reduceMotion: 'system', preferredCamera: 'thirdPerson', masterVolume: 0.7, musicVolume: 0.15, sfxVolume: 0.5, musicEnabled: true, sfxEnabled: true, muted: false });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, lo, hi, d) => { if (v === null || v === undefined || v === '') return d; const n = Number(v); return Number.isFinite(n) ? clamp(n, lo, hi) : d; };
const bool = (v, d) => (typeof v === 'boolean' ? v : d);

export function sanitize(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, d = DEFAULTS;
  return {
    quality: ['auto', 'low', 'medium', 'high'].includes(r.quality) ? r.quality : d.quality,
    camera: num(r.camera, 0.5, 1.5, d.camera), steer: num(r.steer, 0.6, 1.4, d.steer),
    zones: bool(r.zones, d.zones), touchButtons: bool(r.touchButtons, d.touchButtons), vibration: bool(r.vibration, d.vibration),
    uiScale: num(r.uiScale, 0.8, 1.25, d.uiScale),
    reduceMotion: ['system', 'on', 'off'].includes(r.reduceMotion) ? r.reduceMotion : d.reduceMotion,
    preferredCamera: ['firstPerson', 'hood', 'thirdPerson', 'classic'].includes(r.preferredCamera) ? r.preferredCamera : d.preferredCamera,
    masterVolume: num(r.masterVolume, 0, 1, d.masterVolume),
    musicVolume: num(r.musicVolume, 0, 1, d.musicVolume),
    sfxVolume: num(r.sfxVolume, 0, 1, d.sfxVolume),
    musicEnabled: bool(r.musicEnabled, d.musicEnabled),
    sfxEnabled: bool(r.sfxEnabled, d.sfxEnabled),
    muted: bool(r.muted, d.muted)
  };
}

export function createSettings({ storage, key = SETTINGS_KEY, getNav = () => (typeof navigator !== 'undefined' ? navigator : null) } = {}) {
  const subs = [];
  const load = () => { try { const t = storage && storage.getItem(key); return sanitize(t ? JSON.parse(t) : null); } catch (e) { return sanitize(null); } };
  let cur = load();
  const save = () => { try { if (storage) storage.setItem(key, JSON.stringify(cur)); } catch (e) {} };
  const emit = () => subs.slice().forEach(f => f({ ...cur }));
  return {
    get: () => ({ ...cur }),
    set(patch) { cur = sanitize({ ...cur, ...patch }); save(); emit(); return { ...cur }; },
    reset() { cur = sanitize(null); try { if (storage) storage.removeItem(key); } catch (e) {} emit(); return { ...cur }; },
    onChange: f => { subs.push(f); },
    // haptics: off unless the player turned it on AND the browser supports it
    vibrate(ms) {
      if (!cur.vibration) return false;
      const duration = safeVibrationDuration(ms);
      if (!duration) return false;
      const n = getNav();
      if (!n || typeof n.vibrate !== 'function') return false;
      try { return !!n.vibrate(duration); } catch (e) { return false; }
    }
  };
}

const QUALITY_LEVELS = { low: 0, medium: 1, high: 2 };
export function applyQuality(engine, q) {
  try {
    if (q === 'auto') { engine.qLocked = false; return; }
    if (QUALITY_LEVELS[q] === undefined) return;
    engine.qLocked = true; engine.applyQuality(QUALITY_LEVELS[q]);
  } catch (e) { console.warn('[settings] quality change failed', e); }
}

// Pushes settings into the running game. Quality is only touched once the player changes it (so ?q=N and auto keep working).
export function createApplier({ engine, ui, state, doc }) {
  let lastQ = 'auto', lastReduceMode = 'system', motionQuery = null, motionListenerAttached = false;
  const updateSystemMotion = matches => {
    if (lastReduceMode !== 'system') return;
    const reduceMotion = resolveReduceMotion('system', matches);
    state.prefs = { ...(state.prefs || {}), reduceMotion };
    if (reduceMotion) state.shake = 0;
  };
  function watchSystemMotion() {
    if (motionListenerAttached || !doc || !doc.defaultView || typeof doc.defaultView.matchMedia !== 'function') return;
    try {
      motionQuery = doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
      if (typeof motionQuery.addEventListener === 'function') motionQuery.addEventListener('change', e => updateSystemMotion(!!e.matches));
      else if (typeof motionQuery.addListener === 'function') motionQuery.addListener(e => updateSystemMotion(!!e.matches));
      motionListenerAttached = true;
    } catch (e) { motionQuery = null; }
  }
  return function apply(p) {
    lastReduceMode = p.reduceMotion;
    watchSystemMotion();
    let systemReduced = false;
    try { systemReduced = !!(motionQuery ? motionQuery.matches : doc && doc.defaultView && doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    const reduce = resolveReduceMotion(p.reduceMotion, systemReduced);
    state.prefs = { ...(state.prefs || {}), steer: p.steer, cam: p.camera, zones: p.zones, reduceMotion: reduce, cameraMode: p.preferredCamera };
    if (reduce) state.shake = 0;
    ui.setUiScale(p.uiScale);
    ui.setReduceMotion(p.reduceMotion === 'system' ? null : p.reduceMotion === 'on');
    if (doc && doc.documentElement) doc.documentElement.dataset.touchUi = p.touchButtons ? 'on' : 'off';
    if (p.quality !== lastQ) { lastQ = p.quality; applyQuality(engine, p.quality); }
  };
}

// Save-data keys for "reset progress". Never includes the settings key.
export function progressKeys(storage, { settingsKey = SETTINGS_KEY, extra = [] } = {}) {
  const set = new Set(['desertDeliverySave'].concat(extra));
  try {
    if (storage && typeof storage.length === 'number' && typeof storage.key === 'function')
      for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k && /^desert(Delivery|Racer)/.test(k)) set.add(k); }
  } catch (e) {}
  set.delete(settingsKey);
  return [...set];
}
export function resetProgress(storage, opts) {
  const keys = progressKeys(storage, opts);
  keys.forEach(k => { try { storage.removeItem(k); } catch (e) {} });
  return keys;
}

