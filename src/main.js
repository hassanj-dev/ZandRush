// main.js - entry point. Guards, then builds and wires everything (one owner per resource).
import { $, showFatal } from './utils.js';
import { FIRST_OBSTACLE_Z } from './config/GameConfig.js';
import { createEngine } from './Engine.js';
import { loadModels } from './ModelLibrary.js';
import { S } from './game/GameState.js';
import { createEntityStore } from './world/EntityStore.js';
import { createEnvironment } from './world/EnvironmentManager.js';
import { createSea } from './world/SeaSystem.js';
import { createPowerUps } from './world/PowerUpManager.js';
import { createObstacles } from './world/ObstacleManager.js';
import { createTraffic } from './world/TrafficManager.js';
import { createSpawner } from './world/Spawner.js';
import { createWeather } from './world/WeatherSystem.js';
import { createParticles } from './systems/ParticleSystem.js';
import { createInput } from './InputManager.js';
import { createHUD } from './ui/HUD.js';
import { createGame } from './game/GameManager.js';
import { createGameLoop } from './game/GameLoop.js';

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
  try { localStorage.removeItem('desertRacerMute'); } catch (e) {}   // legacy sound preference, removed in Phase 2
  const engine = createEngine();
  const hud = createHUD();
  const env = createEnvironment(engine);
  const sea = createSea(engine);
  const store = createEntityStore(engine.scene);
  const powerups = createPowerUps({ store, renderer: engine.renderer });
  const obstacles = createObstacles({ store, renderer: engine.renderer });
  const traffic = createTraffic({ store });
  const spawner = createSpawner({ obstacles, traffic, powerups });
  const weather = createWeather({ engine, env, sea, hud });
  const particles = createParticles(engine);

  let game;                                                   // input needs game.start, game needs input
  const input = createInput({ onStart: () => game.start() });
  game = createGame({ engine, env, sea, weather, store, spawner, particles, input, hud });
  const loop = createGameLoop({ engine, game, hud });

  $('playBtn').addEventListener('click', () => game.start());
  $('restartBtn').addEventListener('click', () => game.start());

  game.init();
  engine.applyQuality(engine.qLevel);                         // also fires the rain draw-range listener
  hud.buildRoute(weather.BIOMES);
  loop.start();

  loadModels().then(() => game.onModelsReady()).catch(err => {
    console.error(err);
    showFatal(err.message + '. Make sure you run a local server (python -m http.server 8000) and that the models/ folder is intact.');
  });

  // Dev helpers: open the page with ?debug, then use __dbg in the console.
  if (/[?&]debug/.test(location.search)) {
    window.__dbg = {
      god() { S.hearts = 99; hud.updateHearts(); },
      warp(z) { store.clear(); env.warpScenery(z); S.pz = z; S.spawnZ = z + FIRST_OBSTACLE_Z; },
      rain(on) { weather.wx.raining = !!on; weather.wx.wTimer = 999; weather.refreshTag(); },
      info: () => ({ state: S.state, pz: Math.round(S.pz), speed: +S.speed.toFixed(1), hearts: S.hearts, coins: S.coins, score: Math.floor(S.score), combo: S.combo, raining: weather.wx.raining, biome: weather.wx.curBiome })
    };
  }
}

if (bootGuard()) boot();

