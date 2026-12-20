// phase97Tests.js - run with: node src/ui/phase97Tests.js   (settings store, garage logic, touch logic)
import { sanitize, DEFAULTS, createSettings, createApplier, progressKeys, resetProgress, SETTINGS_KEY } from '../systems/SettingsStore.js';
import { catalogFrom, normalizeVehicle, normalizeCosmetic, statBars, buyState, cycle, createGarageData } from './garageLogic.js';
import * as VEHICLE_CONFIG from '../config/vehicles.js';
import { isUiTarget, zoneDir, axis, UI_SELECTOR } from '../systems/touchLogic.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, get length() { return Object.keys(m).length; }, key: i => Object.keys(m)[i] }; };

// ---- settings ----
ok('defaults: auto quality, vibration OFF, touch UI on', eq(sanitize(null), { ...DEFAULTS }) && sanitize(undefined).vibration === false && DEFAULTS.quality === 'auto');
{ const s = sanitize({ camera: 9, steer: 0, uiScale: 'x', quality: 'ultra', zones: 'yes', reduceMotion: 'maybe' });
  ok('sanitize clamps and rejects junk', s.camera === 1.5 && s.steer === 0.6 && s.uiScale === 1 && s.quality === 'auto' && s.zones === true && s.reduceMotion === 'system');
  ok('null / empty numbers fall back to defaults', sanitize({ camera: null }).camera === 1 && sanitize({ steer: '' }).steer === 1); }
{ const p = sanitize({ preferredCamera: 'hood', masterVolume: 1.4, musicVolume: -1, sfxVolume: 0.35 });
  ok('new camera/audio preferences are normalized safely', p.preferredCamera === 'hood' && p.masterVolume === 1 && p.musicVolume === 0 && p.sfxVolume === 0.35);
  const legacy = sanitize({ quality: 'high', camera: 1.2 });
  ok('legacy settings migrate with new options defaulted without changing camera sensitivity', legacy.quality === 'high' && legacy.camera === 1.2 && legacy.preferredCamera === 'thirdPerson' && legacy.masterVolume === 0.7 && legacy.musicVolume === 0.15); }
{ const m = mem(), a = createSettings({ storage: m }); a.set({ quality: 'high', vibration: true, steer: 1.2 });
  const b = createSettings({ storage: m }).get();
  ok('settings persist across sessions', b.quality === 'high' && b.vibration === true && b.steer === 1.2);
  m.setItem(SETTINGS_KEY, '{bad json');
  ok('corrupt saved settings fall back to defaults', eq(createSettings({ storage: m }).get(), { ...DEFAULTS })); }
{ const m = mem(), s = createSettings({ storage: m }); let got = null; s.onChange(p => { got = p; });
  s.set({ camera: 0.7 }); ok('onChange fires with the new values', got && got.camera === 0.7);
  s.reset(); ok('reset restores defaults and removes the key', s.get().camera === 1 && m.getItem(SETTINGS_KEY) === null); }
{ let calls = [], nav = { vibrate: ms => { calls.push(ms); return true; } };
  const s = createSettings({ storage: mem(), getNav: () => nav });
  ok('vibrate does nothing while off', s.vibrate(60) === false && calls.length === 0);
  s.set({ vibration: true });
  ok('vibrate works once enabled', s.vibrate(60) === true && eq(calls, [60]));
  ok('vibration duration is bounded and invalid pulses are ignored', s.vibrate(900) === true && s.vibrate(-1) === false && eq(calls, [60, 250]));
  ok('vibrate without browser support is safe', createSettings({ storage: mem(), getNav: () => ({}) }).set({ vibration: true }) && createSettings({ storage: mem(), getNav: () => null }).vibrate(5) === false); }
{ const engine = { qLocked: false, last: undefined, applyQuality(l) { this.last = l; } }, ui = { scale: 0, reduce: 'unset', setUiScale(v) { this.scale = v; }, setReduceMotion(v) { this.reduce = v; } };
  const state = {}, doc = { documentElement: { dataset: {} } }, apply = createApplier({ engine, ui, state, doc });
  apply({ ...DEFAULTS });
  ok('auto quality at boot leaves the engine alone (?q=N keeps working)', engine.last === undefined && engine.qLocked === false);
  ok('prefs reach the game state', eq(state.prefs, { steer: 1, cam: 1, zones: true, reduceMotion: false, cameraMode: 'thirdPerson' }) && doc.documentElement.dataset.touchUi === 'on' && ui.scale === 1 && ui.reduce === null);
  apply({ ...DEFAULTS, quality: 'high', reduceMotion: 'on', touchButtons: false, uiScale: 1.1 });
  ok('manual quality locks auto-step-down and sets the level', engine.last === 2 && engine.qLocked === true && ui.reduce === true && doc.documentElement.dataset.touchUi === 'off' && ui.scale === 1.1);
  apply({ ...DEFAULTS, quality: 'low', reduceMotion: 'off' });
  ok('low = level 0, reduce motion off = false', engine.last === 0 && ui.reduce === false);
  apply({ ...DEFAULTS, quality: 'auto' });
  ok('back to auto unlocks the quality governor', engine.qLocked === false); }
{ const changes = [], mq = { matches: false, addEventListener(type, fn) { if (type === 'change') changes.push(fn); } };
  const engine = { qLocked: false, applyQuality() {} }, ui = { setUiScale() {}, setReduceMotion() {} },
    state = { shake: 0.6 }, doc = { documentElement: { dataset: {} }, defaultView: { matchMedia: () => mq } };
  const apply = createApplier({ engine, ui, state, doc });
  apply({ ...DEFAULTS, reduceMotion: 'system' });
  mq.matches = true; changes[0]({ matches: true });
  ok('system reduce-motion preference updates while the game is running and clears active shake', state.prefs.reduceMotion === true && state.shake === 0);
  apply({ ...DEFAULTS, reduceMotion: 'off' }); mq.matches = false; changes[0]({ matches: false });
  ok('explicit reduce-motion Off overrides later OS preference changes', state.prefs.reduceMotion === false); }
{ const m = mem(); ['desertDeliverySave', 'desertDeliverySave.bak', 'desertRacerBest', SETTINGS_KEY, 'other', 'myBest'].forEach(k => m.setItem(k, '1'));
  const keys = progressKeys(m, { extra: ['myBest'] });
  ok('progressKeys: save + legacy + extra, never settings or foreign keys', ['desertDeliverySave', 'desertDeliverySave.bak', 'desertRacerBest', 'myBest'].every(k => keys.includes(k)) && !keys.includes(SETTINGS_KEY) && !keys.includes('other'));
  resetProgress(m, { extra: ['myBest'] });
  ok('resetProgress keeps settings and foreign keys', m.getItem(SETTINGS_KEY) === '1' && m.getItem('other') === '1' && m.getItem('desertDeliverySave') === null && m.getItem('myBest') === null);
  ok('resetProgress works on a storage without key()/length', eq(resetProgress({ removeItem() {} }, {}), ['desertDeliverySave'])); }

// ---- garage ----
{ const mod = { ICONS: { a: 'x' }, VEHICLES: [{ id: 'sedan', price: 0, stats: { maxSpeed: 30 } }, { id: 'van', price: 500, stats: { maxSpeed: 25 } }] };
  ok('catalogFrom finds the vehicle array, skips non-lists', catalogFrom(mod, l => l.some(v => 'price' in v)).length === 2);
  ok('catalogFrom accepts an id-keyed map', catalogFrom({ CARS: { sedan: { price: 0, maxSpeed: 30 } } }, l => true)[0].id === 'sedan');
  ok('catalogFrom: nothing found = []', eq(catalogFrom({}, () => true), []) && eq(catalogFrom(null, () => true), [])); }
{ const n = normalizeVehicle({ id: 'v', name: 'Van', price: '500', stats: { maxSpeed: 25, handling: 3 } });
  ok('normalizeVehicle: nested stats, numeric price, defaults', n.name === 'Van' && n.price === 500 && n.stats.maxSpeed === 25 && n.stats.durability === 0);
  ok('normalizeVehicle: project accel field maps to garage acceleration', normalizeVehicle({ id: 'x', stats: { accel: 21 } }).stats.acceleration === 21);
  ok('normalizeVehicle: flat stats + name fallback', normalizeVehicle({ id: 'x', maxSpeed: 9 }).name === 'x' && normalizeVehicle({ id: 'x', maxSpeed: 9 }).stats.maxSpeed === 9);
  ok('normalizeCosmetic: numeric colours become #rrggbb', normalizeCosmetic({ id: 'r', color: 0xff0000 }).hex === '#ff0000' && normalizeCosmetic({ id: 'b', color: 0x0000ff }).hex === '#0000ff' && normalizeCosmetic({ id: 'w' }).hex === null); }
{ const L = [{ id: 'a', stats: { maxSpeed: 30, acceleration: 0, handling: 4, durability: 2 } }, { id: 'b', stats: { maxSpeed: 15, acceleration: 0, handling: 4, durability: 1 } }];
  const bars = statBars(L), f = (i, k) => bars[i].find(b => b.key === k).frac;
  ok('statBars: relative to best in catalog, zero max is 0 (no NaN)', f(0, 'maxSpeed') === 1 && f(1, 'maxSpeed') === 0.5 && f(0, 'acceleration') === 0 && f(1, 'durability') === 0.5 && bars[0].length === 4); }
ok('buyState: equipped / equip / buy / poor', buyState({ owned: true, selected: true, price: 0, wallet: 0 }).kind === 'equipped' && buyState({ owned: true, selected: false, price: 9, wallet: 0 }).kind === 'equip' && buyState({ owned: false, selected: false, price: 100, wallet: 100 }).kind === 'buy' && eq(buyState({ owned: false, selected: false, price: 100, wallet: 40 }), { kind: 'poor', label: 'Buy', need: 60 }));
ok('buyState: locked vehicles cannot appear purchasable', buyState({ owned: false, selected: false, unlocked: false, price: 0, wallet: 99999 }).kind === 'locked');
ok('cycle wraps both ways, empty list safe', cycle(0, 3, -1) === 2 && cycle(2, 3, 1) === 0 && cycle(1, 3, 1) === 2 && cycle(0, 0, 1) === 0);
{ const calls = [], owned = ['sedan'], rewards = { wallet: 600 }; let selectedId = 'sedan';
  const vstore = {
    owned, selected: () => selectedId,
    isUnlocked: id => id !== 'locked',
    paint: id => id === 'sedan' ? '#f00' : null,
    wheels: id => id === 'sedan' ? { id: 'chrome', name: 'Chrome' } : null,
    trail: id => id === 'sedan' ? { id: 'blue', name: 'Blue' } : null,
    buy(id) { if (rewards.wallet < 500) return { ok: false, reason: 'poor' }; rewards.wallet -= 500; owned.push(id); return { ok: true }; },
    select(id) { if (!owned.includes(id)) return { ok: false, reason: 'not owned' }; selectedId = id; return { ok: true }; }
  };
  const vehicles = { equip: id => calls.push(['equip', id]), equipSelected: () => calls.push(['restore']), setPaint: h => { calls.push(['paint', h]); return { ok: true }; }, setWheels: i => { calls.push(['wheels', i]); return { ok: true }; }, setTrail: i => { calls.push(['trail', i]); return { ok: true }; } };
  const g = createGarageData({ vstore, vehicles, rewards, vehicleMod: { VEHICLES: [{ id: 'sedan', price: 0, stats: { maxSpeed: 30, accel: 18 } }, { id: 'van', price: 500, stats: { maxSpeed: 25 } }] }, cosmeticMod: { PAINTS: [{ id: 'red', hex: '#f00' }], WHEELS: [{ id: 'chrome' }], TRAILS: [{ id: 'blue' }] } });
  ok('garage data: list, ownership, method-based selection, wallet', g.list.length === 2 && g.owned('sedan') && !g.owned('van') && g.selectedId() === 'sedan' && g.wallet() === 600);
  ok('garage data: project acceleration stat is available', g.list[0].stats.acceleration === 18);
  ok('garage data: cosmetic catalog and saved choices are read', g.cosmetics.paint.length === 1 && g.cosmetics.wheels.length === 1 && g.cosmetics.trail.length === 1 && g.cosmeticValue('paint', 'sedan') === '#f00' && g.cosmeticValue('wheels', 'sedan') === 'chrome' && g.cosmeticValue('trail', 'sedan') === 'blue');
  ok('garage data: locked state comes from vehicle store', g.unlocked('locked') === false && g.unlocked('van') === true);
  ok('selecting an unowned car fails and does not re-equip', g.select('van').ok === false && !calls.some(c => c[0] === 'restore'));
  ok('buy then select equips through the vehicle manager', g.buy('van').ok && g.owned('van') && g.wallet() === 100 && g.select('van').ok && g.selectedId() === 'van' && calls.some(c => c[0] === 'restore'));
  ok('buying without coins reports a message', g.buy('van').ok === false && g.buy('van').msg.length > 0);
  g.preview('van'); g.setCosmetic('paint', { hex: '#f00' }); g.setCosmetic('wheels', { id: 'chrome' }); g.setCosmetic('trail', { id: 'blue' });
  ok('preview ignores ownership, cosmetics route to the right setter', eq(calls.slice(-4), [['equip', 'van'], ['paint', '#f00'], ['wheels', 'chrome'], ['trail', 'blue']])); }
{ const g = createGarageData({ vstore: { isUnlocked: id => id === 'sedan' }, vehicles: {}, rewards: {}, vehicleMod: { VEHICLES: VEHICLE_CONFIG.VEHICLES }, cosmeticMod: {} });
  ok('real vehicle roster: acceleration is non-zero and locked unlocks are respected', g.list.find(v => v.id === 'sports').stats.acceleration > 0 && g.unlocked('sports') === false && g.unlocked('sedan') === true); }
ok('garage data with no config does not throw', createGarageData({ vstore: {}, vehicles: {}, rewards: {}, vehicleMod: {}, cosmeticMod: {} }).list.length === 0);

// ---- touch ----
ok('isUiTarget: UI elements yes, empty / odd inputs no', isUiTarget({ closest: s => (s.includes('button') ? {} : null) }) && !isUiTarget({ closest: () => null }) && !isUiTarget(null) && !isUiTarget({}));
ok('selector covers screens, overlays, touch pads, pause', ['.screen', '.overlay', '#touch', '#actions', '#pauseBtn', 'button', '[data-no-steer]'].every(s => UI_SELECTOR.includes(s)));
ok('zoneDir: left half / right half / zero width', zoneDir(10, 100) === -1 && zoneDir(60, 100) === 1 && zoneDir(0, 0) === 1);
ok('axis: keys, buttons, zones combine and clamp', axis({ keyLeft: true }) === -1 && axis({ keyLeft: true, btnRight: true }) === 0 && axis({ zone: 1, btnRight: true }) === 1 && axis({}) === 0 && axis({ keyRight: true, zone: 1 }) === 1);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);



