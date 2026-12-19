// EnvironmentManager.js - ground, road, finish line/gate, biome scenery bands. Driven by the active level.
import { ROAD_HALF, ROAD_LEN, TEX_LEN, BAND, KEEP_BEHIND, WATER_Y, RAIL_X, RAIL_THICK } from '../config/GameConfig.js';
import { rnd, pick, lin } from '../utils.js';
import { templates, MODEL_SPECS, JUNGLE_ANIMALS } from '../ModelLibrary.js';
import { roadTexture, checkerTex } from '../Textures.js';
import { waveH } from './SeaSystem.js';
import { landSpans } from './worldMath.js';
import { S } from '../game/GameState.js';

export function createEnvironment(engine, levelManager) {
  const { scene, renderer } = engine;
  const env = { finishH: 6 };

  // ---- ground: one mesh per land span (shared geometry), each clipped to its span, so any number of sea zones works ----
  const groundGeo = new THREE.PlaneGeometry(900, 900);
  const groundCol = lin('#e8924d');                            // current ground colour (linear); weather updates it
  let groundMeshes = [];
  function buildGround(zones) {
    groundMeshes.forEach(m => { scene.remove(m); m.material.dispose(); });   // geometry is shared: not disposed
    groundMeshes = landSpans(zones).map(([a, b]) => {
      const mat = new THREE.MeshLambertMaterial({ color: groundCol.clone() }), planes = [];
      if (isFinite(a)) planes.push(new THREE.Plane(new THREE.Vector3(0, 0, 1), -a));   // keep z > a
      if (isFinite(b)) planes.push(new THREE.Plane(new THREE.Vector3(0, 0, -1), b));  // keep z < b
      mat.clippingPlanes = planes.length ? planes : null;
      const m = new THREE.Mesh(groundGeo, mat);
      m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m);
      return m;
    });
  }
  function setGroundColor(c) { groundCol.copy(c); groundMeshes.forEach(m => m.material.color.copy(c)); }

  const roadMat = new THREE.MeshLambertMaterial({ map: roadTexture(renderer) });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, ROAD_LEN), roadMat);
  road.rotation.x = -Math.PI / 2; road.position.y = 0.03; road.receiveShadow = true;
  scene.add(road);

  // ---- finish line: everything lives in finishRoot, which is moved to level.length on load ----
  const finishRoot = new THREE.Group(); scene.add(finishRoot);
  const finishFallback = new THREE.Group(); finishRoot.add(finishFallback);
  {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 3), new THREE.MeshLambertMaterial({ map: checkerTex(renderer, 8, 1) }));
    strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.06, 0); strip.receiveShadow = true;
    finishRoot.add(strip);
    const postMat = new THREE.MeshLambertMaterial({ color: lin('#f5f5f5') });
    [-1, 1].forEach(s => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.5), postMat);
      p.position.set(s * (ROAD_HALF + 0.4), 3, 0); p.castShadow = true; finishFallback.add(p);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 + 1.3, 1.2, 0.5), new THREE.MeshLambertMaterial({ map: checkerTex(renderer, 10, 1) }));
    beam.position.set(0, 6, 0); beam.castShadow = true; finishFallback.add(beam);
  }
  let gatePlaced = false;
  function placeFinishGate() {
    const t = templates['wc_gate-finish'];
    if (!t || gatePlaced) return;                              // keep the plain posts + beam when the model is missing
    gatePlaced = true;
    finishRoot.remove(finishFallback);
    finishRoot.add(t.obj.clone());
    env.finishH = Math.max(3, t.h);
  }

  // ---- shared scenery geometry / materials ----
  const cylG = new THREE.CylinderGeometry(1, 1, 1, 8);
  const mesaG = new THREE.CylinderGeometry(1, 1.15, 1, 8);
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  const mesaMats = ['#d9803f', '#c96f35', '#e59a57'].map(c => new THREE.MeshLambertMaterial({ color: lin(c) }));
  const grassMat = new THREE.MeshLambertMaterial({ color: lin('#7fae4a') });
  const cactusMat = new THREE.MeshLambertMaterial({ color: lin('#5c9a3e') });
  const rockMats = ['#b8683a', '#a85a30'].map(c => new THREE.MeshLambertMaterial({ color: lin(c) }));
  const railMat = new THREE.MeshLambertMaterial({ color: lin('#d9d2c1') });
  const deckMat = new THREE.MeshLambertMaterial({ color: lin('#a39d90') });
  const railG = new THREE.BoxGeometry(RAIL_THICK, 0.35, BAND), postG = new THREE.BoxGeometry(0.42, 1.05, 0.42);
  const slabG = new THREE.BoxGeometry(14.6, 0.9, BAND), pierG = new THREE.CylinderGeometry(0.9, 1.1, 10, 10);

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
  function fillSea(group, z0, bobs) {
    const tile = BAND / 3, tBridge = templates['castle_bridge-straight'], tPier = templates['castle_bridge-straight-pillar'];
    if (!tBridge) {                                            // fallback deck when the model is missing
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

  // ---- bands: created ahead of the player, deleted behind. Biome comes from the active level. ----
  function makeBand(i) {
    const group = new THREE.Group(), z0 = i * BAND, animals = [], bobs = [], biome = levelManager.biomeAt(z0 + BAND / 2);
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
    if (!levelManager.active) return;
    while (nextBand * BAND < S.pz + engine.Q.ahead) bands.push(makeBand(nextBand++));
    while (bands.length && bands[0].zEnd < S.pz - KEEP_BEHIND) scene.remove(bands.shift().group);
    for (const b of bands) {
      for (const a of b.animals) a.o.position.y = Math.abs(Math.sin(S.time * 3 + a.ph)) * 0.2;
      for (const a of b.bobs) a.o.position.y = WATER_Y + waveH(a.o.position.x, a.o.position.z, S.time) - 0.05;
    }
  }
  function updateGround() {
    groundMeshes.forEach(m => { m.position.z = S.pz; });
    road.position.z = Math.floor(S.pz / TEX_LEN) * TEX_LEN;    // snaps to the texture length so it never visibly slides
  }

  // Called whenever a level becomes active (and with null on unload): rebuilds everything level-specific.
  function loadLevel(level) {
    clearScenery();
    buildGround(level ? level.seaZones : []);
    finishRoot.visible = !!level;
    finishRoot.position.z = level ? level.length : 0;
  }
  const unloadLevel = () => loadLevel(null);

  function warpScenery(z) { clearScenery(); nextBand = Math.floor((z - KEEP_BEHIND) / BAND); }

  buildGround([]);
  Object.assign(env, { warpScenery, road, roadMat, setGroundColor, finishRoot, finishFallback, placeFinishGate,
    loadLevel, unloadLevel, clearScenery, updateScenery, updateGround });
  return env;
}

