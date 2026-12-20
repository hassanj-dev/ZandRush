// WeatherSystem.js - biome x (clear|rain) blending, rain particles. Biome and weather mode come from the active level.
// Talks to the UI only through the injected `hud` (toast, pop, setWeatherTag).
import { BIOME_LOOKAHEAD } from '../config/GameConfig.js';

import { rnd } from '../utils.js';
import { S } from '../game/GameState.js';
import { nextWeather } from './worldMath.js';

export const RAIN_PARTICLE_CAP = 900;

export function createWeather({ engine, env, sea, hud, levelManager }) {
  const { scene, renderer, hemi, sun, headlight } = engine;
  const C = h => new THREE.Color(h);

  const BIOMES = {
    desert: {
      label: '\u{1F3DC}\uFE0F DESERT', hint: 'Hot and dry!',
      clear: { sky: C('#f2a867'), ground: C('#e8924d'), sunCol: C('#ffffff'), fogNear: 70, fogFar: 150, hemi: 0.65, sun: 0.85, dark: 0 },
      rain:  { sky: C('#b09a8a'), ground: C('#b5784f'), sunCol: C('#cfd8ff'), fogNear: 42, fogFar: 115, hemi: 0.50, sun: 0.35, dark: 0.2 }
    },
    green: {
      label: '\u{1F33F} GREEN VALLEY', hint: 'Fresh air!',
      clear: { sky: C('#8fd3f4'), ground: C('#7cc04f'), sunCol: C('#fff6d8'), fogNear: 75, fogFar: 160, hemi: 0.70, sun: 0.90, dark: 0 },
      rain:  { sky: C('#8a9db0'), ground: C('#5f9440'), sunCol: C('#d8e4ff'), fogNear: 42, fogFar: 115, hemi: 0.52, sun: 0.35, dark: 0.2 }
    },
    jungle: {
      label: '\u{1F334} JUNGLE', hint: 'Watch the wildlife!',
      clear: { sky: C('#6fbf9a'), ground: C('#2f7d3a'), sunCol: C('#e8ffcf'), fogNear: 45, fogFar: 120, hemi: 0.55, sun: 0.60, dark: 0.1 },
      rain:  { sky: C('#4f7a6a'), ground: C('#235f2f'), sunCol: C('#bfe0d0'), fogNear: 32, fogFar: 95,  hemi: 0.42, sun: 0.30, dark: 0.35 }
    },
    sea: {
      label: '\u{1F30A} SEA BRIDGE', hint: 'Mind the rails!',
      clear: { sky: C('#8fdcff'), ground: C('#e7d6a3'), sunCol: C('#ffffff'), fogNear: 80, fogFar: 170, hemi: 0.72, sun: 0.90, dark: 0, water: C('#1b78b0') },
      rain:  { sky: C('#7b97ab'), ground: C('#b8aa84'), sunCol: C('#d0e0ff'), fogNear: 45, fogFar: 120, hemi: 0.52, sun: 0.35, dark: 0.2, water: C('#2a5878') }
    }
  };
  const DEF_WATER = C('#1b78b0');
  const NUM_KEYS = ['fogNear', 'fogFar', 'hemi', 'sun', 'dark'];
  const gTmp = new THREE.Color();

  // current blended environment (read by game logic: W.rain, W.dark)
  const W = { water: C('#1b78b0'), sky: C('#f2a867'), ground: C('#e8924d'), sunCol: C('#ffffff'), fogNear: 70, fogFar: 150, hemi: 0.65, sun: 0.85, rain: 0, dark: 0 };
  const wx = { curBiome: 'desert', raining: false, wTimer: 12 };

  // 'clear' never rains, 'rain' always rains, 'random' toggles on a timer (as in the original game)
  const mode = () => (levelManager.active ? levelManager.active.weather : 'clear');
  const envTarget = () => BIOMES[wx.curBiome][wx.raining ? 'rain' : 'clear'];
  function refreshTag() {
    hud.setWeatherTag(wx.raining ? 'RAIN  ·  LOW GRIP' : '');
  }
  function snap() {
    const T = envTarget();
    W.sky.copy(T.sky); W.ground.copy(T.ground); W.sunCol.copy(T.sunCol); W.water.copy(T.water || DEF_WATER);
    NUM_KEYS.forEach(k => { W[k] = T[k]; });
    W.rain = wx.raining ? 1 : 0;
  }
  function setBiome(name, announce) {
    wx.curBiome = name; refreshTag();
    if (announce) hud.transitionBanner(BIOMES[name].label, BIOMES[name].hint);
  }
  function announceRain() {
    refreshTag();
    hud.toast(wx.raining ? '\u{1F327}\uFE0F RAIN' : '\u2600\uFE0F CLEAR', 1500);
    hud.pop(wx.raining ? 'Slippery road!' : 'The road is drying up');
  }
  function reset() {
    wx.curBiome = levelManager.biomeAt(0);
    wx.raining = mode() === 'rain';
    wx.wTimer = rnd(12, 16);
    snap(); refreshTag();
  }
  function update(dt) {
    if (S.state === 'play') {
      const ahead = levelManager.biomeAt(S.pz + BIOME_LOOKAHEAD);
      if (ahead !== wx.curBiome) setBiome(ahead, true);
      const w = nextWeather(mode(), wx.raining, wx.wTimer, dt, rnd);
      const forcedWeatherChange = w.raining !== wx.raining && !w.toggled;
      wx.raining = w.raining; wx.wTimer = w.timer;
      if (forcedWeatherChange) refreshTag(); // reflect the new forced clear/rain state
      if (w.toggled) announceRain();
    }
    const T = envTarget(), k = 1 - Math.exp(-1.6 * dt), Q = engine.Q;
    W.sky.lerp(T.sky, k); W.ground.lerp(T.ground, k); W.sunCol.lerp(T.sunCol, k); W.water.lerp(T.water || DEF_WATER, k);
    NUM_KEYS.forEach(p => { W[p] += (T[p] - W[p]) * k; });
    W.rain += ((wx.raining ? 1 : 0) - W.rain) * k;
    renderer.setClearColor(W.sky);
    scene.fog.color.copy(W.sky).convertSRGBToLinear();
    scene.fog.near = W.fogNear * Q.fogMul; scene.fog.far = W.fogFar * Q.fogMul;
    env.setGroundColor(gTmp.copy(W.ground).convertSRGBToLinear());
    sea.waterMat.color.copy(W.water).convertSRGBToLinear();
    hemi.intensity = W.hemi; sun.intensity = W.sun; sun.color.copy(W.sunCol);
    env.roadMat.color.setScalar(1 - 0.22 * W.rain - 0.12 * W.dark);
    headlight.intensity = 2.2 * W.dark;
  }

  // ---- rain particles ----
  const RAIN_N = RAIN_PARTICLE_CAP;
  const fx = new THREE.Group(); scene.add(fx);
  const rainP = new Float32Array(RAIN_N * 3), rainPos = new Float32Array(RAIN_N * 6);
  for (let i = 0; i < RAIN_N; i++) { rainP[i * 3] = rnd(-30, 30); rainP[i * 3 + 1] = rnd(0, 26); rainP[i * 3 + 2] = rnd(-20, 40); }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xd6e6ff, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; fx.add(rain);

  engine.onQualityChange(Q => rainGeo.setDrawRange(0, Q.rain * 2));

  function updateFX(dt) {
    fx.position.set(S.px, 0, S.pz);
    if (W.rain > 0.02) {
      rain.visible = true; rainMat.opacity = 0.6 * W.rain;
      for (let i = 0; i < engine.Q.rain; i++) {
        let x = rainP[i * 3], y = rainP[i * 3 + 1] - 45 * dt, z = rainP[i * 3 + 2] - S.speed * dt;
        if (y < 0) { y += 26; x = rnd(-30, 30); }
        if (z < -20) z += 60;
        rainP[i * 3] = x; rainP[i * 3 + 1] = y; rainP[i * 3 + 2] = z;
        const o = i * 6;
        rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
        rainPos[o + 3] = x; rainPos[o + 4] = y + 1.3; rainPos[o + 5] = z + 0.7;
      }
      rainGeo.attributes.position.needsUpdate = true;
    } else rain.visible = false;
  }

  return { W, wx, BIOMES, reset, update, updateFX, refreshTag };
}
