// Engine.js - owns renderer, scene, camera, lights and quality tiers.
// THREE is a global. Nothing runs at import time: call createEngine() after bootGuard().
import { $, lin } from './utils.js';

export const IS_MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (window.matchMedia && matchMedia('(pointer: coarse)').matches);

export const QUALITY = [
  { name: 'LOW',  shadows: false, shadowSize: 512,  pr: 1,    fogMul: 0.7,  ahead: 130, rain: 350 },
  { name: 'MED',  shadows: true,  shadowSize: 1024, pr: 1.25, fogMul: 0.85, ahead: 180, rain: 600 },
  { name: 'HIGH', shadows: true,  shadowSize: 2048, pr: 2,    fogMul: 1,    ahead: 220, rain: 900 }
];

export function createEngine() {
  // ?q=0|1|2 forces a level (no auto-adjust)
  const qParam = /[?&]q=([0-2])/.exec(location.search);
  const startLevel = qParam ? +qParam[1] : (IS_MOBILE ? 1 : 2);

  const engine = {
    qLevel: startLevel,
    Q: QUALITY[startLevel],
    qLocked: !!qParam,
    baseFov: 26,
    _qListeners: []
  };

  const renderer = new THREE.WebGLRenderer({ antialias: !IS_MOBILE && startLevel === 2 });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, engine.Q.pr));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = engine.Q.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0xf2a867);
  renderer.localClippingEnabled = true;
  $('game').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(lin('#f2a867'), 70, 150);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 400);

  const hemi = new THREE.HemisphereLight(0xfff0dc, 0xc77a45, 0.65);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, 0.85);
  sun.castShadow = engine.Q.shadows;
  sun.shadow.mapSize.set(engine.Q.shadowSize, engine.Q.shadowSize);
  Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 120 });
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  // Not added to the scene here: the game parents it to the player group.
  const headlight = new THREE.SpotLight(0xfff2cc, 0, 55, 0.55, 0.5, 1);
  headlight.position.set(0, 1.3, 1.5);
  headlight.target.position.set(0, 0, 16);

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    engine.baseFov = w < h ? 44 : 26;
    camera.fov = engine.baseFov;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', onResize);
  onResize();

  function applyQuality(l) {
    engine.qLevel = l;
    engine.Q = QUALITY[l];
    const Q = engine.Q;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pr));
    renderer.shadowMap.enabled = Q.shadows;
    sun.castShadow = Q.shadows;
    if (sun.shadow.mapSize.x !== Q.shadowSize) {
      sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    onResize();
    engine._qListeners.forEach(fn => fn(Q, l));
  }

  // Lets upper layers react to quality changes (e.g. weather sets rain draw range).
  engine.onQualityChange = fn => { engine._qListeners.push(fn); };

  Object.assign(engine, { renderer, scene, camera, hemi, sun, headlight, onResize, applyQuality });
  return engine;
}

