// main.js - entry point. Guards, then builds and wires everything (one owner per resource).
import { $, showFatal } from './utils.js';
import { FIRST_OBSTACLE_Z, BASE_SPEED } from './config/GameConfig.js';
import { LEVELS } from './config/levels.js';
import { createLevelManager } from './campaign/LevelManager.js';
import { createEngine } from './Engine.js';
import { loadModels } from './ModelLibrary.js';
import { S } from './game/GameState.js';
import { createEntityStore } from './world/EntityStore.js';
import { createEnvironment } from './world/EnvironmentManager.js';
import { createSea } from './world/SeaSystem.js';
import { createPowerUps } from './world/PowerUpManager.js';
import { createObstacles } from './world/ObstacleManager.js';
import { createRamps } from './world/RampManager.js';
import { createTraffic } from './world/TrafficManager.js';
import { createSpawner } from './world/Spawner.js';
import { createWeather } from './world/WeatherSystem.js';
import { createParticles } from './systems/ParticleSystem.js';
import { createInput } from './InputManager.js';
import { createHUD } from './ui/HUD.js';
import { mountIcons } from './ui/icons.js'; /*8*/
import { createUIManager } from './ui/UIManager.js';
import { createGame } from './game/GameManager.js';
import { createCameraController } from './game/CameraController.js';
import { createAudioManager } from './systems/AudioManager.js';
import { createPauseScreen } from './ui/PauseScreen.js';
import { createGameLoop } from './game/GameLoop.js';
import { createSaveSystem } from './systems/SaveSystem.js'; /*6C*/
import { createProgress } from './campaign/ProgressManager.js';
import { createRewards } from './campaign/RewardManager.js';
import { createVehicleStore } from './systems/VehicleStore.js';
import { createVehicleManager } from './game/VehicleManager.js';
import { createAchievements } from './campaign/AchievementSystem.js';
import { createChallenges } from './campaign/ChallengeSystem.js';
import { createAchievementToast } from './ui/AchievementToast.js';
import { createAchievementsScreen } from './ui/AchievementsScreen.js';
import { createDailyScreen } from './ui/DailyScreen.js';
import { ENDLESS_ID, ENDLESS_LEVEL } from './world/endlessLogic.js';
import { createEndlessStore } from './systems/EndlessStore.js';
import { createTimeTrialStore } from './systems/TimeTrialStore.js';
import { TIME_TRIAL_ID, makeTimeTrialLevel } from './world/timeTrialLogic.js';
import { createTimeTrialResult } from './ui/TimeTrialResult.js';
import { createEndlessResult } from './ui/EndlessResult.js';
import { createLoadTracker, hookGLTFLoader, bindLoadingScreen } from './ui/LoadingScreen.js';
import { createScreenData } from './ui/screenLogic.js';
import { createCampaignScreen } from './ui/CampaignScreen.js';
import { createResultScreens } from './ui/ResultScreens.js';
import { createSettings, createApplier, resetProgress } from './systems/SettingsStore.js';
import { BEST_KEY as BEST_SCORE_KEY } from './config/GameConfig.js';
import * as VEHICLE_CONFIG from './config/vehicles.js';
import * as COSMETIC_CONFIG from './config/cosmetics.js';
import { createGarageData } from './ui/garageLogic.js';
import { createGarageScreen } from './ui/GarageScreen.js';
import { createGaragePreview } from './ui/GaragePreview.js';
import { createSettingsScreen, createConfirm } from './ui/SettingsScreen.js';
const loadTracker = createLoadTracker();
// CDN scripts may fail. Do not reference THREE until bootGuard() can show the fatal message.
if (typeof THREE !== 'undefined' && THREE.GLTFLoader) hookGLTFLoader(THREE, loadTracker);
const loading = bindLoadingScreen(loadTracker);

function bootGuard() {
  if (location.protocol === 'file:') {
    showFatal('Open this game through a local server (not by double-clicking the file). Run: python -m http.server 8000 in this folder, then visit http://localhost:8000');
    return false;
  }
  if (typeof THREE === 'undefined' || !THREE.GLTFLoader) {
    showFatal('Could not load three.js (or GLTFLoader) from the CDN. Check your internet connection and reload.');
    return false;
  }
  return true;
}

function boot() {
  try { localStorage.removeItem('desertRacerMute'); } catch (e) {}   // remove the one-time legacy preference
  const levelManager = createLevelManager([...LEVELS, ENDLESS_LEVEL, makeTimeTrialLevel(LEVELS[0])]); // specialist modes are valid levels, not campaign missions
  if (!levelManager.get(1)) { showFatal('Level data is invalid: ' + levelManager.problems.join('; ')); return; }

  // Temporary dev launcher: ?level=N starts level N as soon as the models are loaded.
  const lv = /[?&]level=(\d+)/.exec(location.search);
  const devLevel = lv && levelManager.get(+lv[1]) ? +lv[1] : 0;
  if (devLevel) S.levelId = devLevel;

  const engine = createEngine();
  const audio = createAudioManager();
  audio.attach(document);
  audio.setScene('menu');
  mountIcons();                                               // SVG sprite for icon()
  const ui = createUIManager();                               // screen registry + back-stack
  const menuEl = $('menu');
  if (!menuEl || !ui.register({ id: 'menu', el: menuEl })) {
    showFatal('The main menu element (#menu) is missing or could not be registered.');
    return;
  }
  ui.show('menu');                                             // the legacy overlay is the real navigation root
  const syncMenuChrome = ({ top }) => document.body.classList.toggle('menu-open', top === 'menu');
  ui.onChange(syncMenuChrome); syncMenuChrome({ top: ui.current() });
  const hud = createHUD();
  const env = createEnvironment(engine, levelManager);
  const sea = createSea(engine);
  const store = createEntityStore(engine.scene);
  const powerups = createPowerUps({ store, renderer: engine.renderer });
  const obstacles = createObstacles({ store, renderer: engine.renderer });
  const ramps = createRamps({ store, renderer: engine.renderer });
  const traffic = createTraffic({ store });
  const spawner = createSpawner({ obstacles, traffic, powerups, ramps, levelManager });
  const weather = createWeather({ engine, env, sea, hud, levelManager });
  const particles = createParticles(engine);
  let storage;                                                // save + vehicles (Phase 6). Blocked localStorage falls back to memory.
  try { storage = window.localStorage; storage.getItem('desertDeliverySave'); }
  catch (e) { const m = {}; storage = { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
  const saveSys = createSaveSystem(storage); saveSys.load();
  const progress = createProgress({ saveSys, levels: LEVELS });
  const rewards = createRewards({ saveSys, progress });
  const toasts = createAchievementToast();                    // Phase 10
  const achievements = createAchievements({ saveSys, rewards, progress, levelIds: LEVELS.map(l => l.id),
    onUnlock: list => toasts.show(list.map(d => ({ kicker: 'Achievement unlocked', title: d.name, sub: '+' + d.reward + ' coins', icon: d.icon }))) });
  const challenges = createChallenges({ saveSys, rewards,
    onComplete: list => toasts.show(list.map(c => ({ kicker: 'Daily challenge complete', title: c.title, sub: '+' + c.reward + ' coins', icon: 'star' }))) });
  achievements.check({ silent: true });                       // saves made before Phase 10 unlock retroactively, without a toast at boot
  const vstore = createVehicleStore({ saveSys, rewards, progress });
  const vehicles = createVehicleManager({ engine, store: vstore, state: S });
  let cameraNoticeTimer = 0;
  const cameraController = createCameraController({ engine, vehicles, state: S, baseSpeed: BASE_SPEED, onModeChange: (mode, label) => {
    const notice = $('cameraModeNotice');
    if (!notice) return;
    notice.textContent = label; notice.classList.add('is-on');
    if (document.documentElement.dataset.reduceMotion === 'true') notice.classList.add('reduce-motion');
    clearTimeout(cameraNoticeTimer); cameraNoticeTimer = setTimeout(() => notice.classList.remove('is-on'), 1250);
  } });

  let game;                                                   // input needs game.start, game needs input
  let openPause = () => {};
  const input = createInput({ onStart: () => startSelectedMode(), onCamera: () => cameraController.nextMode(), onBack: () => {
    if (ui.current() === 'pause') { ui.back(); return true; }
    if (ui.back()) return true;
    if (S.state === 'play' && !S.paused) { openPause(); return true; }
    if (['garage', 'settings', 'campaign', 'achievements', 'daily'].includes(ui.current())) { ui.home('menu'); return true; }
    return false;
  } });
  const endlessStore = createEndlessStore({ saveSys });
  const timeTrialStore = createTimeTrialStore({ saveSys });
  game = createGame({ engine, env, sea, weather, store, spawner, particles, input, hud, levelManager, vehicles, rewards, achievements, challenges, endlessStore, timeTrialStore, cameraController, audio });
  const loop = createGameLoop({ engine, game, hud });

  // ---- Phase 9.4-9.6: campaign map, Mission Complete, Game Over ----
  const screenData = createScreenData({ levelManager, progress, levels: LEVELS, state: S });
  const menuId = () => ['mainMenu', 'menu', 'main'].find(i => ui.has(i)) || null;      // 9.3 main-menu screen id (looked up lazily)
  const updateMenuWallet = () => { const el = $('menuCoinBalance'); if (el) el.textContent = Math.max(0, Number(rewards.wallet) || 0).toLocaleString('en-US'); };
  const idle = () => { game.resetGame(); S.state = 'menu'; hud.touchShow(false); audio.setPaused(false); audio.setScene('menu'); updateMenuWallet(); };    // calm scene before showing menus
  const playLevel = id => { ui.clear(); game.start(id); };
  const campaign = createCampaignScreen({ ui, data: screenData, onPlay: playLevel, onBack: () => { const m = menuId(); if (m) ui.home(m); } });
  const results = createResultScreens({ ui, data: screenData,
    onRetry: () => playLevel(S.levelId), onNext: playLevel,
    onCampaign: () => { idle(); campaign.openHome(); },
    onMenu: () => { idle(); const m = menuId(); if (m) ui.home(m); else campaign.openHome(); } });
  const legacyHideEnd = hud.hideEnd;
  hud.showEnd = () => results.show(game.getResults());                                // GameManager calls hud.showEnd() after a win/loss
  hud.hideEnd = () => { legacyHideEnd(); results.hideAll(); };

  // ---- Phase 9.7-9.9 + Phase 2-4: garage, settings, camera and audio ----
  const settings = createSettings({ storage });
  cameraController.setPreferredMode(settings.get().preferredCamera);
  const applyPrefs = createApplier({ engine, ui, state: S, doc: document });
  settings.onChange(applyPrefs); applyPrefs(settings.get());
  const syncMuteButton = p => {
    const muted = !!p.muted;
    ['muteBtn', 'menuMuteBtn'].forEach(id => {
      const button = $(id); if (!button) return;
      button.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio'); button.setAttribute('aria-pressed', String(muted));
    });
  };
  const applyAudioAndCamera = p => { cameraController.setPreferredMode(p.preferredCamera); audio.applySettings(p); syncMuteButton(p); };
  settings.onChange(applyAudioAndCamera); applyAudioAndCamera(settings.get());
  ['muteBtn', 'menuMuteBtn'].forEach(id => {
    const muteButton = $(id);
    if (muteButton) muteButton.addEventListener('click', () => { muteButton.blur(); settings.set({ muted: !settings.get().muted }); });
  });
  const cameraButton = $('cameraBtn');
  if (cameraButton) cameraButton.addEventListener('click', () => { cameraButton.blur(); cameraController.nextMode(); });
  const confirmDialog = createConfirm({ ui });
  const toMenu = () => { const m = menuId(); if (m) ui.home(m); };
  const settingsScreen = createSettingsScreen({ ui, settings, confirm: confirmDialog, onBack: toMenu,
    onResetProgress: () => { resetProgress(storage, { extra: [BEST_SCORE_KEY] }); location.reload(); } });
  const garagePreview = createGaragePreview({ engine, vehicles, state: S });
  const garageData = createGarageData({ vstore, vehicles, rewards, vehicleMod: VEHICLE_CONFIG, cosmeticMod: COSMETIC_CONFIG });
  const garage = createGarageScreen({ ui, data: garageData, onBack: toMenu,
    onOpen: () => { cameraController.suspend(); garagePreview.start(); audio.setScene('garage'); },
    onClose: () => { garagePreview.stop(); cameraController.resume(); audio.setScene('menu'); updateMenuWallet(); },
    onPurchase: () => audio.play('purchase', 0.65), onSelect: () => audio.play('vehicleSelect', 0.45) });
  const baseUpdate = game.update;
  game.update = dt => {
    baseUpdate(dt);
    garagePreview.tick(dt);
    audio.update(dt, { active: S.state === 'play', paused: S.paused, speed: S.speed, throttle: input.getThrottle(), brake: input.getBrake(), boost: S.boost > 0, drifting: S.drifting });
  };                    // garage camera/spin runs after the game update
  const pauseScreen = createPauseScreen({ ui,
    onResume: () => { game.resume(); audio.setPaused(false); },
    onRestart: () => { game.resume(); audio.setPaused(false); S.state = 'menu'; game.start(S.levelId); },
    onMenu: () => { game.resume(); audio.setPaused(false); ui.clear(); idle(); const m = menuId(); if (m) ui.show(m); }
  });
  openPause = () => { if (!game.pause()) return; audio.setPaused(true); pauseScreen.open(); };
  hud.onPause(openPause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (S.state === 'play' && !S.paused) openPause(); audio.setPaused(true); }   // never keep playing in a hidden tab
    else if (!S.paused) audio.setPaused(false);                                                     // stay silent if the pause menu is open
  });

  const baseFlash = hud.flashRed;
  hud.flashRed = () => { baseFlash(); settings.vibrate(60); };

  // ---- Phase 10.5: Achievements + Daily Challenges screens ----
  const closeToMenu = () => { const m = menuId(); if (m) ui.home(m); else ui.clear(); };
  const achScreen = createAchievementsScreen({ ui, achievements, onBack: closeToMenu });
  const dailyScreen = createDailyScreen({ ui, challenges, onBack: closeToMenu });
  // ---- Phase 11: Endless Drive ----
  const leaveEndless = () => {                                                      // back to the start card / menu, with a campaign mission selected again
    S.levelId = progress.nextAvailable(); game.loadActive(S.levelId); idle(); endlessResult.hide();
    const m = menuId(); if (m) ui.home(m); else { ui.clear(); $('menu').classList.remove('hidden'); }
  };
  const startEndless = () => { ui.clear(); game.start(ENDLESS_ID); };
  const endlessResult = createEndlessResult({ ui, onRetry: startEndless, onMenu: leaveEndless });
  const startTimeTrial = () => { ui.clear(); game.start(TIME_TRIAL_ID); };
  const leaveTimeTrial = () => {
    S.levelId = progress.nextAvailable(); game.loadActive(S.levelId); idle(); timeTrialResult.hide();
    const m = menuId(); if (m) ui.home(m); else { ui.clear(); $('menu').classList.remove('hidden'); }
  };
  const timeTrialResult = createTimeTrialResult({ ui, onRetry: startTimeTrial, onMenu: leaveTimeTrial });
  const campaignShowEnd = hud.showEnd, campaignHideEnd = hud.hideEnd;
  hud.showEnd = () => {
    updateMenuWallet();
    if (S.levelId === ENDLESS_ID) return endlessResult.show(game.getResults());
    if (S.levelId === TIME_TRIAL_ID) return timeTrialResult.show(game.getResults());
    return campaignShowEnd();
  };
  hud.hideEnd = () => { campaignHideEnd(); endlessResult.hide(); timeTrialResult.hide(); };

  // 11.5: mode selection is locked during model loading. All modes are enabled only after a successful load.
  const driveModeButtons = [...document.querySelectorAll('[data-drive-mode]')];
  let selectedDriveMode = 'campaign';
  const modeNames = { campaign: 'PLAY CAMPAIGN', endless: 'START ENDLESS', timeTrial: 'START TIME TRIAL' };
  function selectDriveMode(mode) {
    const button = driveModeButtons.find(b => b.dataset.driveMode === mode);
    if (!button || button.disabled) return;
    selectedDriveMode = mode;
    driveModeButtons.forEach(b => {
      const active = b.dataset.driveMode === mode;
      b.classList.toggle('is-selected', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const play = $('playBtn');
    if (play && !play.disabled) play.textContent = modeNames[mode] || 'PLAY';
  }
  function enableDriveModes() {
    for (const b of driveModeButtons) b.disabled = false;
    selectDriveMode(selectedDriveMode);
  }
  driveModeButtons.forEach(b => b.addEventListener('click', () => { b.blur(); selectDriveMode(b.dataset.driveMode); }));
  function startSelectedMode() {
    if (selectedDriveMode === 'endless') return startEndless();
    if (selectedDriveMode === 'timeTrial') return startTimeTrial();
    const id = progress.nextAvailable(); S.levelId = id; ui.clear(); game.start(id);
  }

  const garageBtn = $('garageBtn'), settingsBtn = $('settingsBtn');
  const achBtn = $('achBtn'), dailyBtn = $('dailyBtn');
  const levelsBtn = $('levelsBtn');
  if (levelsBtn) levelsBtn.addEventListener('click', () => { levelsBtn.blur(); campaign.open(); });   // level-select map
  if (garageBtn) garageBtn.addEventListener('click', () => { garageBtn.blur(); garage.open(); });
  if (settingsBtn) settingsBtn.addEventListener('click', () => { settingsBtn.blur(); settingsScreen.open(); });
  if (achBtn) achBtn.addEventListener('click', () => { achBtn.blur(); achScreen.open(); });
  if (dailyBtn) dailyBtn.addEventListener('click', () => { dailyBtn.blur(); dailyScreen.open(); });

  $('playBtn').addEventListener('click', () => startSelectedMode());
  $('restartBtn').addEventListener('click', () => startSelectedMode());

  updateMenuWallet();
  game.init();                                                // loads S.levelId and builds the route preview
  engine.applyQuality(engine.qLevel);                         // also fires the rain draw-range listener
  loop.start();

  loadModels().then(() => {
    game.onModelsReady(); loading.finish(); enableDriveModes();
    { const pb = $('playBtn'); if (pb && ui.current() === 'menu') pb.focus({ preventScroll: true }); }
    if (devLevel) { ui.clear(); game.start(devLevel); }
  }).catch(err => {
    console.error(err);
    showFatal(err.message + '. Make sure you run a local server (python -m http.server 8000) and that the models/ folder is intact.');
  });

  // Dev helpers: open the page with ?debug, then use __dbg in the console.
  if (/[?&]debug/.test(location.search)) {
    window.__dbg = {
      endless: () => startEndless(), endlessBest: () => endlessStore.get(), timeTrial: () => startTimeTrial(), timeTrialBest: () => timeTrialStore.getBest(),
      achScreen: () => achScreen.open(), dailyScreen: () => dailyScreen.open(),
      achievements: () => achievements.list(), challenges: () => challenges.today(), bump: (k, n = 1) => achievements.add(k, n),   // dev (Phase 10)
      garage: () => garage.open(), settings: () => settingsScreen.open(), prefs: () => settings.get(), camera: cameraController, audio, vstore, garageData,
      screens: () => ({ nodes: screenData.nodes(), last: screenData.resultView(game.getResults()) }),
      campaign: () => campaign.open(),
      levels: filter => {   // dev: list campaign levels - levels() | levels('boss') | levels('open') | levels('locked') | levels(12)
        const keep = l => filter === undefined || (filter === 'boss' ? !!l.boss : filter === 'open' ? progress.isUnlocked(l.id) : filter === 'locked' ? !progress.isUnlocked(l.id) : l.id === +filter);
        const rows = LEVELS.filter(keep).map(l => {
          const b = levelManager.get(l.id);
          return { id: l.id, name: l.name, tier: l.difficultyLabel, valid: !!b, length: b ? b.length : 0,
            route: l.segments.map(s => s.biome[0].toUpperCase() + s.length).join(' '),   // D=desert G=green J=jungle S=sea
            weather: l.weather, coins: l.targetCoins, hearts: l.maxHealth, boss: l.boss ? l.boss.name : '',
            unlocked: progress.isUnlocked(l.id), stars: progress.getStars(l.id) };
        });
        console.table(rows);
        if (levelManager.problems.length) console.warn('[levels] problems to fix:\n' + levelManager.problems.join('\n'));
        else console.log('[levels] ' + rows.length + ' shown, no data problems');
        return rows;
      },
      level: id => { if (!levelManager.get(+id)) return 'no such level: ' + id; ui.clear(); game.start(+id); return 'started level ' + id; },   // dev: ignores unlocks
      progress,
      hearts: n => { S.hearts = n; hud.updateHearts(); return S.hearts; },
      preview: (won = true, stars = 3) => results.show({ won, stars, reason: 'destroyed', score: 12345, bestScore: 20000, newBest: won, stats: { closeCalls: 4, coins: 12, time: 83 }, payout: { coins: 150 } }),
      ui,
      god() { S.hearts = 99; hud.updateHearts(); },
      power: id => game.givePower(id),                          // dev: apply a power-up now (nitro|mega|magnet|shield|slowmo|repair|life) /*7*/
      drop: id => powerups.spawn(id, 0, S.pz + 25),             // dev: place a pickup 25 m ahead in the middle of the road
      car(id) { const c = vehicles.equip(id); return { id: c.id, hitbox: [+c.hw.toFixed(2), +c.hd.toFixed(2)], tuning: vehicles.tuning }; },   // dev: ignores ownership
      coins(n) { rewards.earn(n); return rewards.wallet; },
      buy: id => vstore.buy(id), select: id => { const r = vstore.select(id); if (r.ok) vehicles.equipSelected(); return r; },
      paint: hex => vehicles.setPaint(hex), wheels: id => vehicles.setWheels(id), trail: id => vehicles.setTrail(id),
      results: () => game.getResults(),                            // dev: last mission results object /*7B*/
      finish() { S.pz = levelManager.active ? levelManager.active.length : 0; },   // dev: jump to the finish line
      warp(z) { store.clear(); env.warpScenery(z); S.pz = z; S.spawnZ = z + FIRST_OBSTACLE_Z; },
      rain(on) { weather.wx.raining = !!on; weather.wx.wTimer = 999; weather.refreshTag(); },
      jump() { const r = ramps.addRamp(0, S.pz + 40); obstacles.addBarricade(0, r.z + r.hd + 6); return { z: r.z, hw: r.hw, hd: r.hd, h: r.h }; },
      counts: () => ({ sceneChildren: engine.scene.children.length, entities: store.entities.length, boats: sea.boatCount() }),
      info: () => ({ state: S.state, level: S.levelId, pz: Math.round(S.pz), speed: +S.speed.toFixed(1), py: +S.py.toFixed(2), air: !S.grounded, hearts: S.hearts, coins: S.coins, score: Math.floor(S.score), combo: S.combo, nitro: Math.round(S.nitro), raining: weather.wx.raining, biome: weather.wx.curBiome, boats: sea.boatCount(), hitbox: [+S.hw.toFixed(2), +S.hd.toFixed(2)] })
    };
  }
}

if (bootGuard()) boot();



