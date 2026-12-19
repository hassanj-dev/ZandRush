(() => {
'use strict';

// ============================================================
// 1. CONSTANTS
// ============================================================
const LANE_WIDTH = 3.4, LANES = 4;
const BASE_SPEED = 19, MAX_SPEED = 26;
const ROAD_HALF = LANE_WIDTH * LANES / 2;       // 6.8
const MAX_X = ROAD_HALF - 1.4;                  // player clamp
const STEER_SPEED = 11;
const BOOST_ADD = 16, BOOST_TIME = 4, MAGNET_TIME = 7, INVULN_TIME = 1.8, MAX_HEARTS = 3;
const COMBO_TIME = 3, NEAR_GAP = 0.75;
const TEX_LEN = 8, ROAD_LEN = 320;
const SPAWN_AHEAD = 130, FIRST_OBSTACLE_Z = 45, BAND = 24, SCENERY_AHEAD = 220, KEEP_BEHIND = 40;
const PLAYER_HW = 0.8, PLAYER_HD = 1.7;
const BEST_KEY = 'desertRacerBest';
const ZONE_LEN = 480;                           // each biome lasts this many metres (20 bands)
const BIOME_SEQ = ['desert', 'green', 'jungle', 'sea', 'desert'];
const LEVEL_LENGTH = ZONE_LEN * BIOME_SEQ.length;
const SEA_START = ZONE_LEN * BIOME_SEQ.indexOf('sea'), SEA_END = SEA_START + ZONE_LEN;
const WATER_Y = -3;                             // sea surface (the bridge deck is at y = 0)
const RAIL_X = 6.6, RAIL_THICK = 0.28;
const RAIL_LIMIT = RAIL_X - RAIL_THICK / 2 - PLAYER_HW;   // the car's side touches the rail here
const BOAT_BOW = 1;                             // set to -1 if the boat models sail backwards
const BIOME_LOOKAHEAD = 60;                     // sky/fog start fading this far before the border

// Cars / props: normalised to a length or height (metres) when loaded.
const MODEL_SPECS = {
  'hatchback-sports': { length: 3.5 }, race: { length: 3.5 }, 'race-future': { length: 3.5 },
  delivery: { length: 4.6 }, van: { length: 3.9 }, sedan: { length: 3.3 }, taxi: { length: 3.3 },
  suv: { length: 3.4 }, cone: { height: 1.1 }
};
// Scenery models (all optional: if a file is missing the game still runs).
const SCENERY_SPECS = {
  'sv_tree': { height: 5.5 },
  'ft_tree-high-round': { height: 6.5 },
  'sv_tree-tall': { height: 10 },
  'sv_grass-large': { width: 3, noShadow: true },
  'sv_patch-grass': { width: 2.6, noShadow: true },
  'pet_animal-monkey': { height: 2.0 },
  'pet_animal-parrot': { height: 1.5 },
  'pet_animal-tiger': { height: 2.1 },
  'pet_animal-giraffe': { height: 4.8 }
};
const BOAT_INFO = {
  'wc_boat-speed-a':      { len: 4.6, v: [10, 15],  wake: 1.0 },
  'wc_boat-speed-b':      { len: 4.4, v: [10, 15],  wake: 1.0 },
  'wc_boat-speed-c':      { len: 4.2, v: [11, 16],  wake: 1.0 },
  'wc_boat-speed-d':      { len: 4.8, v: [9, 14],   wake: 1.0 },
  'wc_boat-sail-a':       { len: 5.2, v: [3, 5.5],  wake: 0.45 },
  'wc_boat-sail-b':       { len: 5.6, v: [3, 5.5],  wake: 0.45 },
  'wc_boat-fishing-small': { len: 5.0, v: [2, 3.5], wake: 0.4 },
  'wc_boat-row-small':    { len: 3.2, v: [1, 2],    wake: 0.2 },
  'wc_ship-small':        { len: 9.0, v: [3, 5],    wake: 0.8, big: true },
  'wc_ship-cargo-a':      { len: 15,  v: [2.5, 4],  wake: 0.9, big: true }
};
const BOAT_SPECS = {};
Object.keys(BOAT_INFO).forEach(n => { BOAT_SPECS[n] = { length: BOAT_INFO[n].len, orient: true }; });
const SEA_SPECS = Object.assign({
  'wc_buoy': { height: 1.4, noShadow: true },
  'wc_buoy-flag': { height: 2.3, noShadow: true },
  'wc_gate-finish': { width: 15.6, spanX: true },
  // bridge tiles are stretched to the deck width / tile length and hung under the road (top at y = -0.05)
  'castle_bridge-straight': { fit: { w: 14.6, l: BAND / 3, maxH: 3.2, top: -0.05 }, orient: true },
  'castle_bridge-straight-pillar': { fit: { w: 14.6, l: BAND / 3, maxH: 10, top: -0.05 }, orient: true }
}, BOAT_SPECS);
Object.assign(MODEL_SPECS, SCENERY_SPECS, SEA_SPECS);
const OPTIONAL_MODELS = new Set(['race', 'race-future', ...Object.keys(SCENERY_SPECS), ...Object.keys(SEA_SPECS)]);
const PLAYER_PREFERENCE = ['race', 'race-future', 'hatchback-sports'];
const TRAFFIC_MODELS = ['delivery', 'delivery', 'van', 'suv', 'sedan', 'taxi'];
const JUNGLE_ANIMALS = ['pet_animal-monkey', 'pet_animal-parrot', 'pet_animal-tiger', 'pet_animal-giraffe'];

// ============================================================
// 2. HELPERS / DOM
// ============================================================
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const laneX = i => (i - (LANES - 1) / 2) * LANE_WIDTH;

function showFatal(msg) {
  const d = document.createElement('div');
  d.id = 'fatal'; d.textContent = msg; document.body.appendChild(d);
}
if (location.protocol === 'file:') {
  showFatal('Open this game through a local server (not by double-clicking the file). Run: python -m http.server 8000 in this folder, then visit http://localhost:8000');
  return;
}
if (typeof THREE === 'undefined' || !THREE.GLTFLoader) {
  showFatal('Could not load three.js (or GLTFLoader) from the CDN. Check your internet connection and reload.');
  return;
}
const lin = hex => new THREE.Color(hex).convertSRGBToLinear();

// ============================================================
// 3. RENDERER, SCENE, CAMERA, LIGHTS
// ============================================================
const IS_MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
const QUALITY = [
  { name: 'LOW',  shadows: false, shadowSize: 512,  pr: 1,    fogMul: 0.7,  ahead: 130, rain: 350 },
  { name: 'MED',  shadows: true,  shadowSize: 1024, pr: 1.25, fogMul: 0.85, ahead: 180, rain: 600 },
  { name: 'HIGH', shadows: true,  shadowSize: 2048, pr: 2,    fogMul: 1,    ahead: 220, rain: 900 }
];
const qParam = /[?&]q=([0-2])/.exec(location.search);          // ?q=0|1|2 forces a level (no auto-adjust)
let qLevel = qParam ? +qParam[1] : (IS_MOBILE ? 1 : 2);
let Q = QUALITY[qLevel];
const renderer = new THREE.WebGLRenderer({ antialias: !IS_MOBILE && qLevel === 2 });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pr));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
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
sun.castShadow = Q.shadows;
sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 120 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

const headlight = new THREE.SpotLight(0xfff2cc, 0, 55, 0.55, 0.5, 1);
headlight.position.set(0, 1.3, 1.5);
headlight.target.position.set(0, 0, 16);

let baseFov = 26;
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  baseFov = w < h ? 44 : 26;
  camera.fov = baseFov;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
onResize();
function applyQuality(l) {
  qLevel = l; Q = QUALITY[l];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pr));
  sun.castShadow = Q.shadows;
  if (sun.shadow.mapSize.x !== Q.shadowSize) {
    sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  onResize();
  rainGeo.setDrawRange(0, Q.rain * 2);
}

// ============================================================
// 4. TEXTURES (canvas drawn)
// ============================================================
function makeCanvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function roadTexture() {
  const t = makeCanvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#b5604a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .06})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    g.fillStyle = '#f3dcc4'; g.fillRect(0, 0, 22, h); g.fillRect(w - 22, 0, 22, h);
    g.fillStyle = '#d9b9a0'; g.fillRect(22, 0, 4, h); g.fillRect(w - 26, 0, 4, h);
    g.fillStyle = '#fff3e0';
    for (let i = 1; i < LANES; i++) g.fillRect(i * w / LANES - 4, 28, 8, 120);
  });
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, ROAD_LEN / TEX_LEN);
  return t;
}
function checkerTex(nx, ny) {
  const t = makeCanvasTex(128, 128, (g, w) => {
    const s = w / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * s, y * s, s, s); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(nx, ny);
  return t;
}
function stripeTex() {
  return makeCanvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff7a1a';
    for (let x = -h; x < w + h; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); }
  });
}
// Orange nitro label with yellow chevrons (wraps around the tank)
function nitroLabelTexture() {
  return makeCanvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#ff7a1a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d95f00'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
    g.strokeStyle = '#ffd21a'; g.lineWidth = 11; g.lineJoin = 'miter'; g.lineCap = 'butt';
    for (let col = 0; col < 4; col++) {
      const cx = col * w / 4 + w / 8;
      for (let k = 0; k < 3; k++) {
        const y = 28 + k * 30;
        g.beginPath(); g.moveTo(cx - 20, y + 16); g.lineTo(cx, y); g.lineTo(cx + 20, y + 16); g.stroke();
      }
    }
  });
}

// ============================================================
// 5. WORLD: ground, road, finish line
// ============================================================
const groundMat = new THREE.MeshLambertMaterial({ color: lin('#e8924d') });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
scene.add(ground);

const roadMat = new THREE.MeshLambertMaterial({ map: roadTexture() });
const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, ROAD_LEN), roadMat);
road.rotation.x = -Math.PI / 2; road.position.y = 0.03; road.receiveShadow = true;
scene.add(road);

const finishFallback = new THREE.Group(); scene.add(finishFallback);
function buildFinishLine() {
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 3), new THREE.MeshLambertMaterial({ map: checkerTex(8, 1) }));
  strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.06, LEVEL_LENGTH); strip.receiveShadow = true;
  scene.add(strip);
  const postMat = new THREE.MeshLambertMaterial({ color: lin('#f5f5f5') });
  [-1, 1].forEach(s => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.5), postMat);
    p.position.set(s * (ROAD_HALF + 0.4), 3, LEVEL_LENGTH); p.castShadow = true; finishFallback.add(p);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 + 1.3, 1.2, 0.5), new THREE.MeshLambertMaterial({ map: checkerTex(10, 1) }));
  beam.position.set(0, 6, LEVEL_LENGTH); beam.castShadow = true; finishFallback.add(beam);
}
buildFinishLine();

// Sea: the ground is cut away over the sea zone; animated water lies below the bridge deck
const seaClip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), SEA_START), new THREE.Plane(new THREE.Vector3(0, 0, 1), -SEA_END)];
groundMat.clippingPlanes = seaClip; groundMat.clipIntersection = true;

const WATER_W = 520, WATER_L = 520, WSX = 48, WSZ = 64, WCELL = WATER_L / WSZ;
const waterGeo = new THREE.PlaneGeometry(WATER_W, WATER_L, WSX, WSZ);
waterGeo.rotateX(-Math.PI / 2);
const waterMat = new THREE.MeshPhongMaterial({ color: lin('#1b78b0'), flatShading: true, transparent: true, opacity: 0.94, shininess: 40, specular: 0x223a4a });
const water = new THREE.Mesh(waterGeo, waterMat);
water.receiveShadow = true; water.visible = false; water.position.y = WATER_Y;
scene.add(water);
const wPos = waterGeo.attributes.position, wBaseX = new Float32Array(wPos.count), wBaseZ = new Float32Array(wPos.count);
for (let i = 0; i < wPos.count; i++) { wBaseX[i] = wPos.getX(i); wBaseZ[i] = wPos.getZ(i); }
const waveH = (x, z, t) => 0.22 * Math.sin(x * 0.22 + t * 1.3) + 0.18 * Math.sin(z * 0.16 - t * 1.1 + x * 0.05);
function updateWater() {
  water.visible = pz > SEA_START - 280 && pz < SEA_END + 280;
  if (!water.visible) return;
  water.position.z = Math.round(pz / WCELL) * WCELL;        // snapped to the grid so the facets do not shimmer
  const oz = water.position.z;
  for (let i = 0; i < wPos.count; i++) wPos.setY(i, waveH(wBaseX[i], wBaseZ[i] + oz, time));
  wPos.needsUpdate = true;
}
const bankMat = new THREE.MeshLambertMaterial({ color: lin('#a9794c') });
[[SEA_START - 0.5], [SEA_END + 0.5]].forEach(([bz]) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(900, 3.6, 1), bankMat);
  b.position.set(0, -1.85, bz); b.receiveShadow = true; scene.add(b);
});

// ============================================================
// 6. BIOME ZONES + SCENERY (bands ahead, deleted behind)
// ============================================================
const biomeAt = z => BIOME_SEQ[Math.max(0, Math.floor(z / ZONE_LEN)) % BIOME_SEQ.length];

const cylG = new THREE.CylinderGeometry(1, 1, 1, 8);
const mesaG = new THREE.CylinderGeometry(1, 1.15, 1, 8);
const rockG = new THREE.DodecahedronGeometry(1, 0);
const mesaMats = ['#d9803f', '#c96f35', '#e59a57'].map(c => new THREE.MeshLambertMaterial({ color: lin(c) }));
const grassMat = new THREE.MeshLambertMaterial({ color: lin('#7fae4a') });
const cactusMat = new THREE.MeshLambertMaterial({ color: lin('#5c9a3e') });
const rockMats = ['#b8683a', '#a85a30'].map(c => new THREE.MeshLambertMaterial({ color: lin(c) }));

function mesh(geo, mat, x, y, z, sx, sy, sz) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; return m;
}
function makeMesa(x, z) {
  const g = new THREE.Group(), r = rnd(2.5, 5.5), h = rnd(3, 9), mat = pick(mesaMats);
  g.add(mesh(mesaG, mat, x, h / 2, z, r, h, r));
  g.add(mesh(cylG, grassMat, x, h + 0.15, z, r, 0.3, r));
  if (Math.random() < 0.45) {
    const r2 = r * 0.55, h2 = rnd(1.5, 3), ox = x + rnd(-r, r) * 0.2;
    g.add(mesh(mesaG, mat, ox, h + 0.3 + h2 / 2, z, r2, h2, r2));
    g.add(mesh(cylG, grassMat, ox, h + 0.3 + h2 + 0.12, z, r2, 0.25, r2));
  }
  return g;
}
function makeCactus(x, z) {
  const g = new THREE.Group(), h = rnd(2, 4);
  g.add(mesh(cylG, cactusMat, x, h / 2, z, 0.4, h, 0.4));
  [-1, 1].forEach(s => {
    if (Math.random() < 0.6) {
      const y = h * rnd(0.35, 0.65), arm = mesh(cylG, cactusMat, x + s * 0.8, y, z, 0.22, 0.9, 0.22);
      arm.rotation.z = Math.PI / 2; g.add(arm);
      g.add(mesh(cylG, cactusMat, x + s * 1.2, y + 0.5, z, 0.22, 1.0, 0.22));
    }
  });
  return g;
}
function makeRock(x, z) {
  const m = mesh(rockG, pick(rockMats), x, 0.3, z, rnd(0.5, 1.4), rnd(0.4, 0.9), rnd(0.5, 1.4));
  m.rotation.y = Math.random() * 6; return m;
}

// GLB prop helpers
function prop(group, name, x, z, s, ry) {
  const t = templates[name];
  if (!t) return null;
  const o = t.obj.clone();
  o.scale.setScalar(s); o.position.set(x, 0, z);
  o.rotation.y = ry === undefined ? Math.random() * Math.PI * 2 : ry;
  group.add(o);
  return o;
}
// The camera sits on the +X side, so tall things there must stay far enough away
// not to hide the road (view ray height at distance x is about 17*x/16).
function sideProp(group, name, side, z, s, spread) {
  const h = (MODEL_SPECS[name].height || 1.5) * s;
  const minX = side > 0 ? Math.max(9.5, h * 16 / 17 + 1.5) : 9.5;
  return prop(group, name, side * (minX + rnd(0, spread)), z, s);
}

function fillDesert(group, side, z0) {
  const sx = r => side * (9 + r + rnd(0, 32));
  if (Math.random() < 0.6) group.add(makeMesa(side * (9 + 5.5 * 1.2 + rnd(0, 30)), z0 + rnd(0, BAND)));
  for (let k = 0; k < Math.floor(rnd(1, 4)); k++) group.add(makeCactus(sx(1.5), z0 + rnd(0, BAND)));
  for (let k = 0; k < Math.floor(rnd(2, 5)); k++) group.add(makeRock(sx(1.5), z0 + rnd(0, BAND)));
}
function fillGreen(group, side, z0) {
  for (let k = 0, n = Math.floor(rnd(2, 5)); k < n; k++)
    sideProp(group, pick(['sv_tree', 'ft_tree-high-round']), side, z0 + rnd(0, BAND), rnd(0.85, 1.3), 30);
  for (let k = 0, n = Math.floor(rnd(2, 5)); k < n; k++)
    prop(group, 'sv_patch-grass', side * (8.2 + rnd(0, 26)), z0 + rnd(0, BAND), rnd(0.8, 1.4));
  if (Math.random() < 0.5) group.add(makeRock(side * (10 + rnd(0, 25)), z0 + rnd(0, BAND)));
}
function fillJungle(group, side, z0, animals) {
  for (let k = 0, n = Math.floor(rnd(5, 9)); k < n; k++)
    sideProp(group, 'sv_tree-tall', side, z0 + rnd(0, BAND), rnd(0.9, 1.4), 30);
  for (let k = 0, n = Math.floor(rnd(3, 6)); k < n; k++)
    prop(group, 'sv_grass-large', side * (7.9 + rnd(0, 18)), z0 + rnd(0, BAND), rnd(1, 1.6));
  if (Math.random() < 0.45) {
    const name = pick(JUNGLE_ANIMALS), x = side * rnd(9.8, 15);
    const o = prop(group, name, x, z0 + rnd(0, BAND), rnd(0.9, 1.2), (side < 0 ? Math.PI / 2 : -Math.PI / 2) + rnd(-0.4, 0.4));
    if (o) animals.push({ o, ph: Math.random() * 6 });
  }
}

const railMat = new THREE.MeshLambertMaterial({ color: lin('#d9d2c1') });
const deckMat = new THREE.MeshLambertMaterial({ color: lin('#a39d90') });
const railG = new THREE.BoxGeometry(RAIL_THICK, 0.35, BAND), postG = new THREE.BoxGeometry(0.42, 1.05, 0.42);
const slabG = new THREE.BoxGeometry(14.6, 0.9, BAND), pierG = new THREE.CylinderGeometry(0.9, 1.1, 10, 10);
function fillSea(group, z0, bobs) {
  const tile = BAND / 3, tBridge = templates['castle_bridge-straight'], tPier = templates['castle_bridge-straight-pillar'];
  if (!tBridge) {                                              // fallback deck when the model is missing
    const slab = new THREE.Mesh(slabG, deckMat); slab.position.set(0, -0.45, z0 + BAND / 2);
    slab.castShadow = slab.receiveShadow = true; group.add(slab);
  }
  for (let k = 0; k < 3; k++) {
    const t = (k === 1 && tPier) ? tPier : tBridge;
    if (!t) continue;
    const o = t.obj.clone(); o.position.set(0, 0, z0 + tile * (k + 0.5)); group.add(o);
  }
  if (!tPier) [-1, 1].forEach(s => {
    const p = new THREE.Mesh(pierG, deckMat); p.position.set(s * 4.6, -5.05, z0 + BAND / 2);
    p.castShadow = p.receiveShadow = true; group.add(p);
  });
  [-1, 1].forEach(s => {
    const rail = new THREE.Mesh(railG, railMat); rail.position.set(s * RAIL_X, 0.9, z0 + BAND / 2);
    rail.castShadow = true; group.add(rail);
    for (let j = 0; j < 4; j++) {
      const post = new THREE.Mesh(postG, railMat); post.position.set(s * RAIL_X, 0.52, z0 + 3 + j * 6);
      post.castShadow = true; group.add(post);
    }
    for (let k = 0, n = Math.floor(rnd(1, 3.5)); k < n; k++) {
      const name = Math.random() < 0.5 ? 'wc_buoy' : 'wc_buoy-flag';
      const x = s > 0 ? rnd(9, 13) : -rnd(9, 32), z = z0 + rnd(0, BAND);
      const o = prop(group, name, x, z, rnd(0.9, 1.2));
      if (o) bobs.push({ o, ph: Math.random() * 6 });
    }
  });
}

function makeBand(i) {
  const group = new THREE.Group(), z0 = i * BAND, animals = [], bobs = [], biome = biomeAt(z0 + BAND / 2);
  if (biome === 'sea') fillSea(group, z0, bobs);
  else [-1, 1].forEach(side => {
    if (biome === 'green') fillGreen(group, side, z0);
    else if (biome === 'jungle') fillJungle(group, side, z0, animals);
    else fillDesert(group, side, z0);
  });
  scene.add(group);
  return { group, zEnd: z0 + BAND, animals, bobs };
}
let bands = [], nextBand = 0;
function clearScenery() { bands.forEach(b => scene.remove(b.group)); bands = []; nextBand = -Math.ceil(KEEP_BEHIND / BAND) - 1; }
function updateScenery() {
  while (nextBand * BAND < pz + Q.ahead) bands.push(makeBand(nextBand++));
  while (bands.length && bands[0].zEnd < pz - KEEP_BEHIND) scene.remove(bands.shift().group);
  for (const b of bands) {
    for (const a of b.animals) a.o.position.y = Math.abs(Math.sin(time * 3 + a.ph)) * 0.2;
    for (const a of b.bobs) a.o.position.y = WATER_Y + waveH(a.o.position.x, a.o.position.z, time) - 0.05;
  }
}

// ============================================================
// 7. MODELS
// ============================================================
const templates = {};
// Stretch a bridge tile to a fixed footprint (w x l) and hang it under the deck
function prepareFit(model, spec) {
  const f = spec.fit, size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const sx = f.w / size.x, sz = f.l / size.z, sy = Math.min(sx, sz, f.maxH / size.y);
  const outer = new THREE.Group(); outer.add(model); outer.scale.set(sx, sy, sz); outer.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(outer), c = box.getCenter(new THREE.Vector3());
  outer.position.set(-c.x, f.top - box.max.y, -c.z);
  outer.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const holder = new THREE.Group(); holder.add(outer); holder.updateMatrixWorld(true);
  return { obj: holder, hw: f.w / 2, hd: f.l / 2, h: 0 };
}
function prepareModel(model, spec) {
  model.updateMatrixWorld(true);
  const fl = model.getObjectByName('wheel-front-left'), fr = model.getObjectByName('wheel-front-right');
  if (fl && fr) {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    fl.getWorldPosition(a); fr.getWorldPosition(b);
    if ((a.z + b.z) / 2 < 0) model.rotation.y = Math.PI;      // make the car face +Z
  }
  model.updateMatrixWorld(true);
  if (spec.orient || spec.fit || spec.spanX) {                  // long horizontal axis -> Z (or X for the gate)
    const o = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    if (spec.spanX ? o.z > o.x * 1.05 : o.x > o.z * 1.05) model.rotation.y += Math.PI / 2;
    model.updateMatrixWorld(true);
  }
  if (spec.fit) return prepareFit(model, spec);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
  const s = spec.length ? spec.length / size.z : spec.height ? spec.height / size.y : spec.width / size.x;
  model.scale.setScalar(s);
  model.updateMatrixWorld(true);
  box.setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  model.position.x -= c.x; model.position.z -= c.z; model.position.y -= box.min.y;
  model.traverse(o => { if (o.isMesh) { o.castShadow = !spec.noShadow; o.receiveShadow = true; } });
  const holder = new THREE.Group(); holder.add(model); holder.updateMatrixWorld(true);
  const fin = new THREE.Box3().setFromObject(holder).getSize(new THREE.Vector3());
  return { obj: holder, hw: fin.x / 2, hd: fin.z / 2, h: fin.y };
}
function loadModels() {
  const loader = new THREE.GLTFLoader();
  return Promise.all(Object.keys(MODEL_SPECS).map(name => new Promise((res, rej) => {
    const fail = () => OPTIONAL_MODELS.has(name) ? res() : rej(new Error('Could not load models/' + name + '.glb'));
    loader.load('models/' + name + '.glb',
      g => { try { templates[name] = prepareModel(g.scene, MODEL_SPECS[name]); res(); } catch (e) { console.error(name, e); fail(); } },
      undefined,
      fail);
  })));
}

// ============================================================
// 8. AUDIO (Kenney .ogg files, synth beeps only as a fallback)
// ============================================================
const SOUND_FILES = ['hit', 'smash', 'nitro', 'coin', 'power', 'click', 'error', 'weather'];
const sndData = {}, sndBuf = {};
let actx = null;
function decodeOne(n) {
  if (!actx || !sndData[n] || sndBuf[n]) return;
  try { actx.decodeAudioData(sndData[n].slice(0), b => { sndBuf[n] = b; }, () => {}); } catch (e) {}
}
SOUND_FILES.forEach(n => {
  fetch('audio/' + n + '.ogg')
    .then(r => (r.ok ? r.arrayBuffer() : null))
    .then(ab => { if (ab) { sndData[n] = ab; decodeOne(n); } })
    .catch(() => {});
});
function initAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    SOUND_FILES.forEach(decodeOne);
    initAmbient();
  } catch (e) {}
}
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, initAudio, { once: true }));

function play(name, vol = 1, rate = 1, delay = 0) {
  if (muted) return true;
  const b = sndBuf[name];
  if (!actx || !b) return false;
  const s = actx.createBufferSource(), g = actx.createGain();
  s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g); g.connect(actx.destination); s.start(actx.currentTime + delay);
  return true;
}
function beep(f1, f2, dur, type = 'square', vol = 0.1, delay = 0) {
  if (!actx || muted) return;
  const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  coin: () => play('coin', 0.5, 1 + Math.min(combo, 12) * 0.03) || beep(880, 1320, 0.12, 'square', 0.08),
  hit: () => play('hit', 0.9) || beep(220, 60, 0.35, 'sawtooth', 0.15),
  smash: () => play('smash', 0.9) || beep(500, 120, 0.2, 'square', 0.12),
  boost: () => play('nitro', 0.8) || beep(400, 1000, 0.4, 'triangle', 0.15),
  near: () => play('click', 0.9, 1.8) || beep(1000, 1500, 0.1, 'triangle', 0.1),
  power: () => play('power', 0.7) || (beep(600, 900, 0.12, 'triangle', 0.12), beep(900, 1300, 0.15, 'triangle', 0.12, 0.1)),
  click: () => play('click', 0.7) || beep(700, 900, 0.06, 'square', 0.06),
  weather: () => play('weather', 0.6) || beep(500, 350, 0.25, 'sine', 0.1),
  rail: () => play('hit', 0.55, 1.5) || beep(300, 150, 0.15, 'square', 0.1),
  lose: () => play('error', 0.7, 1, 0.25) || beep(300, 120, 0.4, 'sawtooth', 0.1, 0.25),
  win: () => {
    const a = play('power', 0.9), b = play('nitro', 0.6, 1.25, 0.2);
    if (!a && !b) [523, 659, 784, 1047].forEach((f, i) => beep(f, f, 0.2, 'square', 0.1, i * 0.14));
  }
};

// ============================================================
// 8b. AMBIENCE (procedural: wind, rain, surface steps) + MUTE
// ============================================================
let muted = false;
try { muted = localStorage.getItem('desertRacerMute') === '1'; } catch (e) {}
function updateMuteBtn() { $('muteBtn').textContent = muted ? '🔇' : '🔊'; }
function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('desertRacerMute', muted ? '1' : '0'); } catch (e) {}
  updateMuteBtn();
  if (!muted) { initAudio(); sfx.click(); }
}
let amb = null, ambT = 0, stepAcc = 0;
function initAmbient() {
  if (amb || !actx) return;
  const n = actx.sampleRate * 2, buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const mk = (type, freq, q) => {
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = actx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(actx.destination); src.start(0, Math.random() * 1.5);
    return { f, g };
  };
  amb = { buf, wind: mk('bandpass', 500, 0.7), rain: mk('highpass', 1800, 0.5) };
}
function updateAmbient(dt) {
  if (!amb) return;
  ambT -= dt; if (ambT > 0) return;
  ambT = 0.1;
  const t = actx.currentTime, k = muted ? 0 : 1, sp = state === 'play' ? speed / MAX_SPEED : 0;
  const windMul = { desert: 1.0, green: 0.7, jungle: 0.45, sea: 1.35 }[biomeAt(pz)] || 1;
  const wind = (state === 'menu' ? 0.012 : (0.015 + 0.05 * sp) * windMul) * k;
  amb.wind.g.gain.setTargetAtTime(wind, t, 0.3);
  amb.wind.f.frequency.setTargetAtTime(350 + sp * 500 + Math.sin(time * 0.6) * 120, t, 0.2);
  amb.rain.g.gain.setTargetAtTime(0.10 * W.rain * k, t, 0.4);
}
// a short noise burst through a filter (used for steps)
function noiseHit(type, freq, q, dur, vol) {
  if (!amb || muted) return;
  const t = actx.currentTime, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = amb.buf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(actx.destination); src.start(t, Math.random() * 1.5, dur + 0.02);
}
// one "step" every few metres, tone depends on the surface under the car
function updateSteps(dt) {
  const zone = biomeAt(pz), bridge = pz > SEA_START && pz < SEA_END, len = bridge ? 8 : 4.5;
  stepAcc += speed * dt;
  if (stepAcc < len) return;
  stepAcc %= len;
  const wet = 1 + 0.4 * W.rain;
  if (bridge) { beep(95, 50, 0.12, 'sine', 0.08 * wet); noiseHit('lowpass', 300, 0.7, 0.08, 0.06); }   // expansion-joint thunk
  else if (zone === 'desert') noiseHit('bandpass', 2500, 1, 0.07, 0.05 * wet);                            // gritty crunch
  else if (zone === 'green') noiseHit('lowpass', 900, 0.7, 0.09, 0.06 * wet);                              // soft grass
  else {
    noiseHit('lowpass', 600, 0.7, 0.09, 0.06 * wet);                                                       // jungle floor
    if (Math.random() < 0.06) { const f = rnd(2000, 3000); beep(f, f * 1.4, 0.1, 'sine', 0.03); beep(f * 1.1, f * 1.5, 0.1, 'sine', 0.03, 0.13); }   // bird
  }
}

// ============================================================
// 9. GAME STATE
// ============================================================
let state = 'menu', loaded = false;
let px = 0, pz = 0, vx = 0, speed = 0, time = 0;
let hearts = MAX_HEARTS, coins = 0, invuln = 0, boost = 0, magnet = 0, slow = 0, spawnZ = FIRST_OBSTACLE_Z;
let score = 0, combo = 0, comboT = 0, closeCalls = 0, shake = 0;
let best = 0;
try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) {}
const entities = [];
const playerGroup = new THREE.Group();
playerGroup.add(headlight, headlight.target);
scene.add(playerGroup);
let flames = [];
const mult = () => Math.min(5, 1 + Math.floor(combo / 4));

// ============================================================
// 10. BIOMES (Desert / Green Valley / Jungle) x (clear / rain)
// ============================================================
const C = h => new THREE.Color(h);
const BIOMES = {
  desert: {
    label: '🏜️ DESERT', hint: 'Hot and dry!',
    clear: { sky: C('#f2a867'), ground: C('#e8924d'), sunCol: C('#ffffff'), fogNear: 70, fogFar: 150, hemi: 0.65, sun: 0.85, dark: 0 },
    rain:  { sky: C('#b09a8a'), ground: C('#b5784f'), sunCol: C('#cfd8ff'), fogNear: 42, fogFar: 115, hemi: 0.50, sun: 0.35, dark: 0.2 }
  },
  green: {
    label: '🌿 GREEN VALLEY', hint: 'Fresh air!',
    clear: { sky: C('#8fd3f4'), ground: C('#7cc04f'), sunCol: C('#fff6d8'), fogNear: 75, fogFar: 160, hemi: 0.70, sun: 0.90, dark: 0 },
    rain:  { sky: C('#8a9db0'), ground: C('#5f9440'), sunCol: C('#d8e4ff'), fogNear: 42, fogFar: 115, hemi: 0.52, sun: 0.35, dark: 0.2 }
  },
  jungle: {
    label: '🌴 JUNGLE', hint: 'Watch the wildlife!',
    clear: { sky: C('#6fbf9a'), ground: C('#2f7d3a'), sunCol: C('#e8ffcf'), fogNear: 45, fogFar: 120, hemi: 0.55, sun: 0.60, dark: 0.1 },
    rain:  { sky: C('#4f7a6a'), ground: C('#235f2f'), sunCol: C('#bfe0d0'), fogNear: 32, fogFar: 95,  hemi: 0.42, sun: 0.30, dark: 0.35 }
  },
  sea: {
    label: '🌊 SEA BRIDGE', hint: 'Mind the rails!',
    clear: { sky: C('#8fdcff'), ground: C('#e7d6a3'), sunCol: C('#ffffff'), fogNear: 80, fogFar: 170, hemi: 0.72, sun: 0.90, dark: 0, water: C('#1b78b0') },
    rain:  { sky: C('#7b97ab'), ground: C('#b8aa84'), sunCol: C('#d0e0ff'), fogNear: 45, fogFar: 120, hemi: 0.52, sun: 0.35, dark: 0.2, water: C('#2a5878') }
  }
};
const DEF_WATER = C('#1b78b0');
const NUM_KEYS = ['fogNear', 'fogFar', 'hemi', 'sun', 'dark'];
const W = { water: C('#1b78b0'), sky: C('#f2a867'), ground: C('#e8924d'), sunCol: C('#ffffff'), fogNear: 70, fogFar: 150, hemi: 0.65, sun: 0.85, rain: 0, dark: 0 };
let curBiome = 'desert', raining = false, wTimer = 12;

const envTarget = () => BIOMES[curBiome][raining ? 'rain' : 'clear'];
function updateWeatherTag() { $('weatherTag').textContent = BIOMES[curBiome].label + (raining ? '  🌧️ RAIN' : ''); }
function snapWeather() {
  const T = envTarget();
  W.sky.copy(T.sky); W.ground.copy(T.ground); W.sunCol.copy(T.sunCol); W.water.copy(T.water || DEF_WATER);
  NUM_KEYS.forEach(k => { W[k] = T[k]; });
  W.rain = raining ? 1 : 0;
}
function setBiome(name, announce) {
  curBiome = name; updateWeatherTag();
  if (announce) { toast(BIOMES[name].label, 1800); pop(BIOMES[name].hint); sfx.weather(); }
}
function toggleRain() {
  raining = !raining;
  wTimer = raining ? rnd(10, 16) : rnd(14, 22);
  updateWeatherTag();
  toast(raining ? '🌧️ RAIN' : '☀️ CLEAR', 1500);
  pop(raining ? 'Slippery road!' : 'The road is drying up');
  sfx.weather();
}
function updateWeather(dt) {
  if (state === 'play') {
    const ahead = biomeAt(pz + BIOME_LOOKAHEAD);
    if (ahead !== curBiome) setBiome(ahead, true);
    wTimer -= dt; if (wTimer <= 0) toggleRain();
  }
  const T = envTarget(), k = 1 - Math.exp(-1.6 * dt);
  W.sky.lerp(T.sky, k); W.ground.lerp(T.ground, k); W.sunCol.lerp(T.sunCol, k); W.water.lerp(T.water || DEF_WATER, k);
  NUM_KEYS.forEach(p => { W[p] += (T[p] - W[p]) * k; });
  W.rain += ((raining ? 1 : 0) - W.rain) * k;
  renderer.setClearColor(W.sky);
  scene.fog.color.copy(W.sky).convertSRGBToLinear();
  scene.fog.near = W.fogNear * Q.fogMul; scene.fog.far = W.fogFar * Q.fogMul;
  groundMat.color.copy(W.ground).convertSRGBToLinear();
  waterMat.color.copy(W.water).convertSRGBToLinear();
  hemi.intensity = W.hemi; sun.intensity = W.sun; sun.color.copy(W.sunCol);
  roadMat.color.setScalar(1 - 0.22 * W.rain - 0.12 * W.dark);
  headlight.intensity = 2.2 * W.dark;
}

const RAIN_N = 900;
const fx = new THREE.Group(); scene.add(fx);
const rainP = new Float32Array(RAIN_N * 3), rainPos = new Float32Array(RAIN_N * 6);
for (let i = 0; i < RAIN_N; i++) { rainP[i * 3] = rnd(-30, 30); rainP[i * 3 + 1] = rnd(0, 26); rainP[i * 3 + 2] = rnd(-20, 40); }
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.LineBasicMaterial({ color: 0xd6e6ff, transparent: true, opacity: 0, fog: false, depthWrite: false });
const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; fx.add(rain);

function updateFX(dt) {
  fx.position.set(px, 0, pz);
  if (W.rain > 0.02) {
    rain.visible = true; rainMat.opacity = 0.6 * W.rain;
    for (let i = 0; i < Q.rain; i++) {
      let x = rainP[i * 3], y = rainP[i * 3 + 1] - 45 * dt, z = rainP[i * 3 + 2] - speed * dt;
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

// ============================================================
// 11. HUD
// ============================================================
let toastTimer;
function toast(text, ms = 1200) {
  const t = $('toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
function pop(text) {
  const p = $('pop'); p.textContent = text; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go');
}
function flashRed() { const f = $('flash'); f.classList.add('on'); void f.offsetWidth; f.classList.remove('on'); }
function updateHearts() {
  let h = '';
  for (let i = 0; i < MAX_HEARTS; i++) h += `<span class="heart${i < hearts ? '' : ' lost'}">❤️</span>`;
  $('hearts').innerHTML = h;
}
function updateCoins() { $('coinCount').textContent = coins; }
function updateBest() { $('best').textContent = best ? 'Best score: ' + best : ''; }
function updateCombo() {
  const el = $('combo');
  if (combo >= 2) { el.classList.add('show'); $('comboText').textContent = `COMBO ×${mult()}  (${combo})`; }
  else el.classList.remove('show');
}
const BIOME_ICONS = { desert: '🌵', green: '🌳', jungle: '🌴', sea: '🌉' };
function buildRoute() {
  const css = c => c.getStyle(), n = BIOME_SEQ.length, el = $('route');
  el.innerHTML = '';
  BIOME_SEQ.forEach((b, i) => {
    const e = BIOMES[b].clear, d = document.createElement('div');
    d.className = 'stop'; d.style.setProperty('--i', i);
    d.innerHTML = `<div class="pic" style="background:linear-gradient(${css(e.sky)} 0 55%, ${css(e.water || e.ground)} 55% 100%)"><span>${BIOME_ICONS[b]}</span></div><div class="nm">${BIOMES[b].label.replace(/^\S+\s+/, '')}</div>`;
    el.appendChild(d);
    if (i < n - 1) { const a = document.createElement('div'); a.className = 'arrow'; a.textContent = '›'; el.appendChild(a); }
  });
  const stops = BIOME_SEQ.map((b, i) => { const e = BIOMES[b].clear; return `${css(e.water || e.ground)} ${i / n * 100}% ${(i + 1) / n * 100}%`; });
  $('progress').style.background = `linear-gradient(to right, ${stops.join(',')})`;
}
let lastScoreShown = -1, lastPow = '';
function updateHudPerFrame() {
  const s = Math.floor(score);
  if (s !== lastScoreShown) { lastScoreShown = s; $('scoreVal').textContent = s; }
  if (combo >= 2) $('comboFill').style.width = (comboT / COMBO_TIME * 100) + '%';
  const parts = [];
  if (boost > 0) parts.push(`🔥 NITRO ${boost.toFixed(1)}s`);
  if (magnet > 0) parts.push(`🧲 MAGNET ${magnet.toFixed(1)}s`);
  const str = parts.map(p => `<span>${p}</span>`).join('');
  if (str !== lastPow) { lastPow = str; $('powers').innerHTML = str; }
}
function addCombo(n = 1) { combo += n; comboT = COMBO_TIME; updateCombo(); }

// ============================================================
// 12. SPAWNING
// ============================================================
const coinGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.12, 20);
const coinMat = new THREE.MeshLambertMaterial({ color: lin('#ffc61a'), emissive: lin('#6b4a00') });
const barMat = new THREE.MeshLambertMaterial({ map: stripeTex() });
const legMat = new THREE.MeshLambertMaterial({ color: lin('#555555') });
const plankG = new THREE.BoxGeometry(2.9, 0.75, 0.22), legG = new THREE.BoxGeometry(0.2, 0.9, 0.25);

// Nitro pickup parts: two blue tanks, white straps, orange chevron label, blue star valves
const nitroMat = new THREE.MeshLambertMaterial({ color: lin('#1e90ff'), emissive: lin('#0a3a7a') });
const valveMat = new THREE.MeshLambertMaterial({ color: lin('#38a8ff'), emissive: lin('#0b4a90') });
const labelMat = new THREE.MeshLambertMaterial({ map: nitroLabelTexture(), emissive: lin('#4a2000'), side: THREE.DoubleSide });
const whiteMat = new THREE.MeshLambertMaterial({ color: lin('#f5f5f5') });
const glowMat = new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.8, fog: false });
const redMat = new THREE.MeshLambertMaterial({ color: lin('#e53935'), emissive: lin('#5a0e0e') });
const magnetMat = new THREE.MeshLambertMaterial({ color: lin('#d32f2f'), emissive: lin('#4a0b0b') });
const tankG = new THREE.CylinderGeometry(0.34, 0.34, 1.3, 20);
const domeG = new THREE.SphereGeometry(0.34, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const labelG = new THREE.CylinderGeometry(0.348, 0.348, 0.62, 20, 1, true);
const strapG = new THREE.CylinderGeometry(0.356, 0.356, 0.09, 20);
const stemG = new THREE.CylinderGeometry(0.07, 0.09, 0.22, 8);
function starShape(points, outer, inner) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = i * Math.PI / points - Math.PI / 2, r = i % 2 ? inner : outer;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  s.closePath();
  return s;
}
const starG = new THREE.ExtrudeGeometry(starShape(5, 0.25, 0.11), { depth: 0.07, bevelEnabled: false });
starG.translate(0, 0, -0.035);

function addEntity(e) {
  e.minGap = 99; e.mesh.position.x = e.x; e.mesh.position.z = e.z;
  scene.add(e.mesh); entities.push(e); return e;
}
function addCoin(x, z) {
  const g = new THREE.Group(), c = new THREE.Mesh(coinGeo, coinMat);
  c.rotation.x = Math.PI / 2; c.castShadow = true; g.add(c); g.position.y = 0.9;
  addEntity({ type: 'coin', mesh: g, x, z, hw: 0.6, hd: 0.6 });
}
function addBarricade(x, z) {
  const g = new THREE.Group(), plank = new THREE.Mesh(plankG, barMat);
  plank.position.y = 0.95; plank.castShadow = true; g.add(plank);
  [-1.2, 1.2].forEach(lx => { const l = new THREE.Mesh(legG, legMat); l.position.set(lx, 0.45, 0); l.castShadow = true; g.add(l); });
  addEntity({ type: 'obstacle', mesh: g, x, z, hw: 1.45, hd: 0.3 });
}
function addCones(x, z) {
  const g = new THREE.Group();
  [[-0.9, 0], [0, 0.5], [0.9, 0]].forEach(([cx, cz]) => { const c = templates.cone.obj.clone(); c.position.set(cx, 0, cz); g.add(c); });
  addEntity({ type: 'obstacle', mesh: g, x, z, hw: 1.3, hd: 0.8 });
}
function addTraffic(x, z) {
  const name = pick(TRAFFIC_MODELS), t = templates[name];
  const truck = name === 'delivery' || name === 'van';
  addEntity({ type: 'car', mesh: t.obj.clone(), x, z, hw: t.hw * 0.9, hd: t.hd * 0.9, vz: truck ? rnd(6, 9) : rnd(8, 12) });
}
function addNitro(x, z) {
  const g = new THREE.Group();
  [-0.55, 0.55].forEach(tx => {
    const t = new THREE.Group(); t.position.x = tx;
    const body = new THREE.Mesh(tankG, nitroMat); body.position.y = 0.85;
    const dome = new THREE.Mesh(domeG, nitroMat); dome.position.y = 1.5;
    const label = new THREE.Mesh(labelG, labelMat); label.position.y = 0.85;
    const s1 = new THREE.Mesh(strapG, whiteMat); s1.position.y = 0.36;
    const s2 = new THREE.Mesh(strapG, whiteMat); s2.position.y = 1.34;
    const stem = new THREE.Mesh(stemG, whiteMat); stem.position.y = 1.95;
    const star = new THREE.Mesh(starG, valveMat); star.rotation.x = -Math.PI / 2; star.position.y = 2.1;
    [body, dome, s1, s2, star].forEach(m => { m.castShadow = true; });
    t.add(body, dome, label, s1, s2, stem, star);
    g.add(t);
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 28), glowMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; g.add(ring);
  g.scale.setScalar(1.15);
  addEntity({ type: 'nitro', mesh: g, x, z, hw: 1.0, hd: 1.0 });
  for (let i = 1; i <= 4; i++) addCoin(x, z + 1 + i * 2.4);
}
function addMagnet(x, z) {
  const g = new THREE.Group();
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.18, 10, 18, Math.PI), magnetMat); arc.position.y = 1.3;
  [-0.5, 0.5].forEach(sx => { const t = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.36), whiteMat); t.position.set(sx, 1.2, 0); g.add(t); });
  g.add(arc); g.scale.setScalar(1.3);
  addEntity({ type: 'magnet', mesh: g, x, z, hw: 0.9, hd: 0.9 });
}
function addRepair(x, z) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.3), redMat), b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 0.3), redMat);
  a.position.y = b.position.y = 1.2; g.add(a, b); g.scale.setScalar(1.2);
  addEntity({ type: 'repair', mesh: g, x, z, hw: 0.9, hd: 0.9 });
}
function spawnCoinLine(z) {
  const l0 = Math.floor(rnd(0, LANES)), l1 = clamp(l0 + (Math.random() < 0.5 ? -1 : 1), 0, LANES - 1);
  const curve = Math.random() < 0.55, x0 = laneX(l0), x1 = laneX(curve ? l1 : l0);
  for (let i = 0; i < 8; i++) {
    const t = clamp((i - 2) / 4, 0, 1), s = t * t * (3 - 2 * t);
    addCoin(x0 + (x1 - x0) * s, z + i * 2.4);
  }
}
function spawnPattern(z, prog) {
  const bridge = z >= SEA_START && z < SEA_END;                  // bridge: fewer blockers, more coins
  const t1 = bridge ? 0.55 : 0.30, t2 = bridge ? 0.69 : 0.60, t3 = bridge ? 0.80 : 0.84;
  const r = Math.random();
  if (r < t1) { spawnCoinLine(z); if (bridge && Math.random() < 0.35) spawnCoinLine(z + 22); }
  else if (r < t2) {
    const n = !bridge && Math.random() < 0.35 + 0.4 * prog ? 2 : 1;
    shuffle([0, 1, 2, 3]).slice(0, n).forEach(l => (Math.random() < 0.5 ? addBarricade : addCones)(laneX(l), z));
  } else if (r < t3) {
    const n = !bridge && Math.random() < 0.25 + 0.35 * prog ? 2 : 1;
    shuffle([0, 1, 2, 3]).slice(0, n).forEach((l, i) => addTraffic(laneX(l), z + i * 3));
  } else {
    const p = Math.random(), x = laneX(Math.floor(rnd(0, LANES)));
    if (p < 0.55) addNitro(x, z);
    else if (p < 0.8) addMagnet(x, z);
    else if (hearts < MAX_HEARTS) addRepair(x, z);
    else addNitro(x, z);
  }
}
function updateSpawner() {
  const prog = clamp(pz / LEVEL_LENGTH, 0, 1);
  while (spawnZ < pz + SPAWN_AHEAD && spawnZ < LEVEL_LENGTH - 50) { spawnPattern(spawnZ, prog); spawnZ += rnd(11, 17) * (1 - 0.3 * prog) * (spawnZ >= SEA_START && spawnZ < SEA_END ? 0.8 : 1); }
}
function clearEntities() { entities.forEach(e => scene.remove(e.mesh)); entities.length = 0; }

// ============================================================
// 13. COLLISIONS & ENTITY UPDATE
// ============================================================
function overlaps(e) { return Math.abs(px - e.x) < PLAYER_HW + e.hw && Math.abs(pz - e.z) < PLAYER_HD + e.hd; }
function removeEntity(i) { scene.remove(entities[i].mesh); entities.splice(i, 1); }

function knock(e, extraVz) {
  e.hit = true; e.life = 0; e.vx = (e.x >= px ? 1 : -1) * rnd(9, 13); e.vy = rnd(7, 10); e.spin = rnd(-10, 10);
  e.vz = (e.vz || 0) + extraVz;
}
function hurt(e) {
  hearts--; invuln = INVULN_TIME; slow = 0.9; speed *= 0.7;
  combo = 0; updateCombo(); shake = 0.7;
  knock(e, 0);
  flashRed(); sfx.hit(); updateHearts();
  if (hearts <= 0) endGame(false);
}
function smash(e) {
  knock(e, 12); shake = Math.max(shake, 0.35);
  score += 30 * mult(); addCombo(1); sfx.smash(); pop('SMASH! +' + 30 * mult());
}
function nearMiss() {
  closeCalls++; addCombo(1); score += 50 * mult(); sfx.near(); pop('CLOSE CALL! +' + 50 * mult());
}
function updateEntities(dt, playing) {
  for (let i = entities.length - 1; i >= 0; i--) {
    const e = entities[i], m = e.mesh;
    if (e.hit) {
      e.vy -= 25 * dt; e.life += dt;
      m.position.x += e.vx * dt; m.position.y += e.vy * dt; m.position.z += (e.vz || 0) * dt;
      m.rotation.z += e.spin * dt; m.rotation.x += e.spin * 0.5 * dt;
      if (e.life > 1.6) removeEntity(i);
      continue;
    }
    if (e.vz) e.z += e.vz * dt;
    if (e.type === 'coin') {
      m.rotation.y += 5 * dt;
      if (playing && magnet > 0) {
        const dx = px - e.x, dz = pz - e.z, d = Math.hypot(dx, dz);
        if (d < 11 && d > 0.01) { const s = Math.min(d, 32 * dt); e.x += dx / d * s; e.z += dz / d * s; }
      }
    } else if (e.type === 'nitro' || e.type === 'magnet' || e.type === 'repair') {
      m.rotation.y += 2 * dt; m.position.y = Math.sin(time * 4 + e.z) * 0.15;
    }
    m.position.x = e.x; m.position.z = e.z;
    if (e.z < pz - 25) { removeEntity(i); continue; }
    if (!playing) continue;

    if (e.type === 'car' || e.type === 'obstacle') {
      if (Math.abs(pz - e.z) < PLAYER_HD + e.hd + 0.3) {
        const gap = Math.abs(px - e.x) - PLAYER_HW - e.hw;
        if (gap < e.minGap) e.minGap = gap;
      } else if (e.z < pz && !e.scored) {
        e.scored = true;
        if (e.minGap > 0 && e.minGap < NEAR_GAP) nearMiss();
      }
    }

    if (!overlaps(e)) continue;
    if (e.type === 'coin') { coins++; addCombo(1); score += 10 * mult(); updateCoins(); sfx.coin(); removeEntity(i); }
    else if (e.type === 'nitro') { boost = BOOST_TIME; score += 100; toast('NITRO!', 1000); pop('Smash through traffic!'); sfx.boost(); removeEntity(i); }
    else if (e.type === 'magnet') { magnet = MAGNET_TIME; pop('MAGNET! 🧲'); sfx.power(); removeEntity(i); }
    else if (e.type === 'repair') {
      if (hearts < MAX_HEARTS) { hearts++; updateHearts(); pop('+1 HEART ❤️'); } else { score += 50; pop('+50'); }
      sfx.power(); removeEntity(i);
    }
    else if (boost > 0) smash(e);
    else if (invuln <= 0) hurt(e);
  }
}

// ============================================================
// 13b. SEA LIFE: boats, wake foam, rail sparks
// ============================================================
const boats = [];
let boatZ = SEA_START, railCd = 0;

const FOAM_N = 260, foams = [];
const foamGeo = new THREE.CircleGeometry(0.5, 12); foamGeo.rotateX(-Math.PI / 2);
for (let i = 0; i < FOAM_N; i++) {
  const m = new THREE.Mesh(foamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  m.visible = false; m.renderOrder = 2; scene.add(m);
  foams.push({ m, age: 0, life: 1, vx: 0, vz: 0, s: 1 });
}
let foamI = 0;
function emitFoam(x, z, vx, vz, size) {
  const f = foams[foamI]; foamI = (foamI + 1) % FOAM_N;
  f.age = 0; f.life = rnd(1.1, 1.7); f.vx = vx; f.vz = vz; f.s = size;
  f.m.position.set(x, WATER_Y, z); f.m.visible = true;
}
function updateFoam(dt) {
  for (const f of foams) {
    if (!f.m.visible) continue;
    f.age += dt;
    if (f.age >= f.life) { f.m.visible = false; continue; }
    const t = f.age / f.life, p = f.m.position;
    p.x += f.vx * dt; p.z += f.vz * dt; p.y = WATER_Y + waveH(p.x, p.z, time) + 0.07;
    f.m.scale.setScalar(f.s * (0.5 + 1.8 * t));
    f.m.material.opacity = 0.8 * (1 - t);
  }
}

function spawnBoat(z) {
  const side = Math.random() < 0.4 ? 1 : -1;                    // +X side is near the camera: small boats only
  const pool = Object.keys(BOAT_INFO).filter(n => templates[n] && (side < 0 || !BOAT_INFO[n].big));
  if (!pool.length) return;
  const name = pick(pool), info = BOAT_INFO[name], dir = Math.random() < 0.5 ? 1 : -1;
  const x = side > 0 ? rnd(11.5, 14.5) : -(info.big ? rnd(22, 36) : rnd(12, 30));
  const g = new THREE.Group(), inner = templates[name].obj.clone();
  g.add(inner); g.rotation.y = dir * BOAT_BOW > 0 ? 0 : Math.PI;
  g.position.set(x, WATER_Y, z); scene.add(g);
  boats.push({ g, inner, info, vz: dir * rnd(info.v[0], info.v[1]), ph: Math.random() * 6, emit: 0 });
}
function updateBoats(dt) {
  if (pz > SEA_START - 220 && pz < SEA_END) {
    boatZ = Math.max(boatZ, pz - 20);
    while (boatZ < pz + 180) { if (boatZ >= SEA_START && boatZ < SEA_END) spawnBoat(boatZ); boatZ += rnd(14, 26); }
  }
  for (let i = boats.length - 1; i >= 0; i--) {
    const b = boats[i], p = b.g.position;
    p.z += b.vz * dt;
    p.y = WATER_Y + waveH(p.x, p.z, time) * 0.9 - 0.05;
    b.inner.rotation.z = Math.sin(time * 1.4 + b.ph) * 0.05;
    b.inner.rotation.x = Math.sin(time * 1.1 + b.ph) * 0.03;
    b.emit -= dt;
    if (b.emit <= 0) {                                          // V-shaped wake behind the stern
      b.emit = 0.12 / b.info.wake;
      const sz = p.z - Math.sign(b.vz) * b.info.len * 0.45, size = 0.9 * Math.sqrt(b.info.len / 4);
      emitFoam(p.x, sz, 0, 0, size * 0.9);
      emitFoam(p.x - 0.3, sz, -rnd(0.8, 1.6), 0, size);
      emitFoam(p.x + 0.3, sz, rnd(0.8, 1.6), 0, size);
    }
    if (p.z < pz - 50 || p.z > SEA_END + 30 || p.z < SEA_START - 30) { scene.remove(b.g); boats.splice(i, 1); }
  }
}

const SPARK_N = 32, sparks = [];
{
  const gm = new THREE.BoxGeometry(0.14, 0.14, 0.14), mt = new THREE.MeshBasicMaterial({ color: 0xffd060, fog: false });
  for (let i = 0; i < SPARK_N; i++) { const m = new THREE.Mesh(gm, mt); m.visible = false; scene.add(m); sparks.push({ m, vx: 0, vy: 0, vz: 0, life: 0 }); }
}
let sparkI = 0;
function burstSparks(x, z, side) {
  for (let k = 0; k < 10; k++) {
    const s = sparks[sparkI]; sparkI = (sparkI + 1) % SPARK_N;
    s.m.position.set(x, 0.5, z + rnd(-1, 1)); s.m.visible = true;
    s.vx = -side * rnd(1, 4); s.vy = rnd(2, 5); s.vz = rnd(-3, 6); s.life = rnd(0.3, 0.6);
  }
}
function updateSparks(dt) {
  for (const s of sparks) {
    if (!s.m.visible) continue;
    s.life -= dt;
    if (s.life <= 0) { s.m.visible = false; continue; }
    s.vy -= 14 * dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt;
  }
}
function railHit(side) {
  if (railCd > 0) return;
  railCd = 0.35; vx = -side * 6; speed *= 0.88; shake = Math.max(shake, 0.45);
  if (combo > 0) { combo = 0; updateCombo(); }
  burstSparks(side * (RAIL_X - RAIL_THICK / 2), pz, side);
  sfx.rail(); pop('CLANG!');
}
function clearSea() {
  boats.forEach(b => scene.remove(b.g)); boats.length = 0;
  foams.forEach(f => { f.m.visible = false; }); sparks.forEach(s => { s.m.visible = false; });
  boatZ = SEA_START; railCd = 0;
}

// ============================================================
// 13c. WIN: finish gate, confetti
// ============================================================
const CONF_N = 180, conf = [];
{
  const gm = new THREE.PlaneGeometry(0.34, 0.2);
  const cols = [0xff4d4d, 0xffd21a, 0x3fbf4f, 0x35baf6, 0xff7a1a, 0xc86bff, 0xffffff].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false }));
  for (let i = 0; i < CONF_N; i++) {
    const m = new THREE.Mesh(gm, cols[i % cols.length]); m.visible = false; scene.add(m);
    conf.push({ m, vx: 0, vy: 0, vz: 0, sp: 0, life: 0 });
  }
}
let confI = 0, winT = 0, winWave = 0, finishH = 6;
function placeFinishGate() {
  const t = templates['wc_gate-finish'];
  if (!t) return;                                              // keep the plain posts + beam
  scene.remove(finishFallback);
  const o = t.obj.clone(); o.position.set(0, 0, LEVEL_LENGTH); scene.add(o);
  finishH = Math.max(3, t.h);
}
function burstConfetti(n) {
  for (let k = 0; k < n; k++) {
    const c = conf[confI]; confI = (confI + 1) % CONF_N;
    c.m.position.set(rnd(-7, 7), finishH * rnd(0.7, 1.1), LEVEL_LENGTH + rnd(-1, 1));
    c.vx = rnd(-5, 5); c.vy = rnd(7, 15); c.vz = rnd(-4, 8); c.sp = rnd(4, 10); c.life = rnd(2.2, 3.4);
    c.m.rotation.set(rnd(0, 6), rnd(0, 6), 0); c.m.visible = true;
  }
}
function updateConfetti(dt) {
  for (const c of conf) {
    if (!c.m.visible) continue;
    c.life -= dt;
    const p = c.m.position;
    if (c.life <= 0 || p.y < 0.05) { c.m.visible = false; continue; }
    c.vy = Math.max(c.vy - 14 * dt, -4);                        // flutter down slowly
    p.x += c.vx * dt; p.y += c.vy * dt; p.z += c.vz * dt;
    c.m.rotation.x += c.sp * dt; c.m.rotation.z += c.sp * 0.7 * dt;
  }
}
function clearConfetti() { conf.forEach(c => { c.m.visible = false; }); winT = 0; winWave = 0; }

// ============================================================
// 14. INPUT (keyboard + touch / pointer fallback)
// ============================================================
const keys = {};
let touchDir = 0, touchId = null;
const isTouch = 'ontouchstart' in window || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
if (isTouch) $('touch').classList.add('enabled');
const getInput = () => clamp((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touchDir, -1, 1);

window.addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM' && !e.repeat) toggleMute();
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && (state === 'menu' || state === 'over' || state === 'win')) startGame();
});
window.addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});
window.addEventListener('blur', () => { keys.left = keys.right = false; touchDir = 0; touchId = null; });
const setTouch = e => { touchDir = e.clientX < window.innerWidth / 2 ? -1 : 1; };
window.addEventListener('pointerdown', e => { if (state !== 'play' || e.target.closest('button')) return; touchId = e.pointerId; setTouch(e); });
window.addEventListener('pointermove', e => { if (e.pointerId === touchId) setTouch(e); });
const endTouch = e => { if (e.pointerId === touchId) { touchId = null; touchDir = 0; } };
window.addEventListener('pointerup', endTouch);
window.addEventListener('pointercancel', endTouch);

// ============================================================
// 15. GAME FLOW
// ============================================================
function resetGame() {
  clearEntities(); clearScenery(); clearSea(); clearConfetti(); perfWarm = 0; stepAcc = 0;
  px = 0; pz = 0; vx = 0; speed = BASE_SPEED; time = 0;
  hearts = MAX_HEARTS; coins = 0; invuln = 0; boost = 0; magnet = 0; slow = 0; spawnZ = FIRST_OBSTACLE_Z;
  score = 0; combo = 0; comboT = 0; closeCalls = 0; shake = 0; lastScoreShown = -1; lastPow = '';
  touchDir = 0; touchId = null;
  curBiome = 'desert'; raining = false; wTimer = rnd(12, 16); snapWeather();
  updateWeatherTag();
  updateHearts(); updateCoins(); updateCombo();
  $('powers').innerHTML = '';
  $('progressFill').style.width = '0%';
}
function startGame() {
  if (!loaded || state === 'play') return;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  initAudio(); resetGame();
  state = 'play';
  $('menu').classList.add('hidden'); $('end').classList.add('hidden'); $('touch').classList.add('show');
  toast('GO!', 900);
}
function endGame(won) {
  state = won ? 'win' : 'over';
  const finalScore = Math.floor(score);
  const isBest = finalScore > best;
  if (isBest) { best = finalScore; try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {} }
  updateBest();
  if (won) { sfx.win(); winT = 0; winWave = 0; burstConfetti(90); toast('🏁 FINISH!', 2200); } else sfx.lose();
  $('combo').classList.remove('show'); $('powers').innerHTML = '';
  $('endTitle').textContent = won ? 'DELIVERED! 🏁' : 'GAME OVER';
  $('endText').innerHTML = `Score: <b>${finalScore}</b>${isBest ? ' — new best! 🎉' : ''}<br>Coins: ${coins} &nbsp; Close calls: ${closeCalls}<br>Best: ${best}`;
  $('touch').classList.remove('show');
  const expected = won ? 'win' : 'over';
  setTimeout(() => { if (state === expected) $('end').classList.remove('hidden'); }, won ? 2800 : 700);
}
$('playBtn').addEventListener('click', () => { initAudio(); sfx.click(); startGame(); });
$('restartBtn').addEventListener('click', () => { initAudio(); sfx.click(); startGame(); });

// ============================================================
// 16. MAIN UPDATE / LOOP
// ============================================================
const lookPos = new THREE.Vector3(0, 0, 8);
const shakeOff = new THREE.Vector3();
function update(dt) {
  time += dt;
  const playing = state === 'play';
  const dir = playing ? getInput() : 0;
  updateWeather(dt);

  if (playing) {
    invuln = Math.max(0, invuln - dt); boost = Math.max(0, boost - dt); magnet = Math.max(0, magnet - dt); slow = Math.max(0, slow - dt);
    if (combo > 0) { comboT -= dt; if (comboT <= 0) { combo = 0; updateCombo(); } }
    let target = BASE_SPEED + (MAX_SPEED - BASE_SPEED) * clamp(pz / LEVEL_LENGTH, 0, 1);
    if (boost > 0) target += BOOST_ADD;
    if (slow > 0) target *= 0.55;
    speed += (target - speed) * (1 - Math.exp(-4 * dt));
    const steerK = 9 - 6 * W.rain;                                      // rain: slow response + long slide
    vx += (-dir * STEER_SPEED - vx) * (1 - Math.exp(-steerK * dt));     // screen-right = world -X
    score += speed * dt * 0.4 * mult();
  } else if (state === 'menu') { speed = 0; vx = 0; }
  else { speed *= Math.exp(-2.5 * dt); vx *= Math.exp(-6 * dt); }

  railCd = Math.max(0, railCd - dt);
  const onBridge = pz > SEA_START && pz < SEA_END, lim = onBridge ? RAIL_LIMIT : MAX_X;
  px += vx * dt;
  if (Math.abs(px) >= lim) {
    const sd = Math.sign(px); px = sd * lim; vx = 0;
    if (onBridge && playing && Math.abs((-dir * STEER_SPEED)) > 1) railHit(sd);     // leaning into the rail
  }
  pz += speed * dt;

  const win = state === 'win';
  if (win) {
    winT += dt;
    if (winWave < 3 && winT > 0.55 * (winWave + 1)) { winWave++; burstConfetti(50); sfx.power(); }
  }
  const hop = win && winT < 1.5 ? Math.abs(Math.sin(winT * 7)) * 0.5 * (1 - winT / 1.5) : 0;
  const spinT = Math.min(winT / 1.2, 1), spin = win ? (1 - Math.pow(1 - spinT, 3)) * Math.PI * 2 : 0;
  playerGroup.position.set(px, hop, pz);
  playerGroup.rotation.y = win ? spin : clamp(vx / Math.max(speed, 6) * (1.2 + 0.9 * W.rain), -0.55, 0.55);
  playerGroup.visible = invuln <= 0 || Math.floor(time * 14) % 2 === 0;
  flames.forEach(f => { f.visible = boost > 0; f.scale.set(1, 0.8 + Math.random() * 0.7, 1); });

  if (playing) {
    updateSpawner();
    $('progressFill').style.width = clamp(pz / LEVEL_LENGTH * 100, 0, 100) + '%';
  }
  updateEntities(dt, playing);
  if (playing && pz >= LEVEL_LENGTH) { $('progressFill').style.width = '100%'; endGame(true); }
  if (playing) updateHudPerFrame();

  ground.position.z = pz;
  road.position.z = Math.floor(pz / TEX_LEN) * TEX_LEN;
  updateScenery();
  updateFX(dt);
  updateWater(); updateBoats(dt); updateFoam(dt); updateSparks(dt); updateConfetti(dt);
  if (playing) updateSteps(dt);
  updateAmbient(dt);

  sun.position.set(px + 14, 30, pz - 8);
  sun.target.position.set(px, 0, pz + 4);

  camera.position.sub(shakeOff); shakeOff.set(0, 0, 0);
  const k = 1 - Math.exp(-5 * dt);
  camera.position.x += (px + 16 - camera.position.x) * k;
  camera.position.y = 17;
  camera.position.z += (pz - 16 - camera.position.z) * k;
  lookPos.x += (px - lookPos.x) * k; lookPos.z += (pz + 8 - lookPos.z) * k;
  const sh = shake + (boost > 0 ? 0.08 : 0);
  if (sh > 0.01) { shakeOff.set((Math.random() - .5) * sh, (Math.random() - .5) * sh, (Math.random() - .5) * sh); camera.position.add(shakeOff); }
  shake *= Math.exp(-6 * dt);
  camera.lookAt(lookPos);
  const fov = baseFov + (boost > 0 ? 9 : 0) + (state === 'win' ? 5 : 0);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-6 * dt)); camera.updateProjectionMatrix(); }

  $('btnL').classList.toggle('on', dir < 0);
  $('btnR').classList.toggle('on', dir > 0);
}

const clock = new THREE.Clock();
// Auto quality: if the average fps over 2 s drops under 42, step down one level (never back up, to avoid flapping)
let perfT = 0, perfN = 0, perfWarm = 0;
function perfSample(raw) {
  if (state !== 'play' || qParam || raw > 0.5) { perfT = perfN = 0; return; }
  perfWarm += raw;
  if (perfWarm < 3) return;
  perfT += raw; perfN++;
  if (perfT >= 2) {
    const fps = perfN / perfT; perfT = perfN = 0;
    if (fps < 42 && qLevel > 0) { applyQuality(qLevel - 1); perfWarm = 1.5; toast('⚙️ Quality: ' + Q.name, 1000); }
  }
}
function loop() {
  requestAnimationFrame(loop);
  const raw = clock.getDelta();
  perfSample(raw);
  update(Math.min(raw, 0.033));
  renderer.render(scene, camera);
}

// ============================================================
// 17. BOOT
// ============================================================
function buildPlayer() {
  const name = PLAYER_PREFERENCE.find(n => templates[n]);
  const t = templates[name];
  playerGroup.add(t.obj.clone());
  const fm = new THREE.ConeGeometry(0.17, 1.2, 8);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a1a, fog: false });
  flames = [-0.45, 0.45].map(sx => {
    const f = new THREE.Mesh(fm, flameMat);
    f.rotation.x = -Math.PI / 2; f.position.set(sx, 0.5, -t.hd - 0.6); f.visible = false;
    playerGroup.add(f); return f;
  });
}
resetGame(); updateBest();
applyQuality(qLevel); buildRoute(); updateMuteBtn();
$('muteBtn').addEventListener('click', e => { toggleMute(); e.currentTarget.blur(); });
camera.position.set(16, 17, -16);
loop();
loadModels().then(() => {
  buildPlayer();
  placeFinishGate();
  loaded = true;
  $('playBtn').disabled = false; $('playBtn').textContent = 'PLAY';
}).catch(err => {
  console.error(err);
  showFatal(err.message + '. Make sure you run a local server (python -m http.server 8000) and that the models/ folder is intact.');
});
})();