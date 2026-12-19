// SeaSystem.js - animated water, shore banks, boats, wake foam, rail sparks. Sea zones come from the active level.
// Does NOT import EnvironmentManager (Environment imports waveH from here).
import { WATER_Y, BOAT_BOW } from '../config/GameConfig.js';
import { rnd, pick, lin } from '../utils.js';
import { templates, BOAT_INFO } from '../ModelLibrary.js';
import { S } from '../game/GameState.js';

export const SEA_FX_LIMITS = Object.freeze({ wakeFoam: 260, foamOpacitySteps: 12, railSparks: 32 });
export const waveH = (x, z, t) => 0.22 * Math.sin(x * 0.22 + t * 1.3) + 0.18 * Math.sin(z * 0.16 - t * 1.1 + x * 0.05);

export function createSea(engine) {
  const { scene } = engine;
  let zones = [];                                               // [{start,end}] of the active level (0..n)
  const inSea = (z, margin = 0) => zones.some(s => z >= s.start - margin && z < s.end + margin);

  // ---- water ----
  const WATER_W = 520, WATER_L = 520, WSX = 48, WSZ = 64, WCELL = WATER_L / WSZ;
  const waterGeo = new THREE.PlaneGeometry(WATER_W, WATER_L, WSX, WSZ);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhongMaterial({ color: lin('#1b78b0'), flatShading: true, transparent: true, opacity: 0.94, shininess: 40, specular: 0x223a4a });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.receiveShadow = true; water.visible = false; water.position.y = WATER_Y;
  scene.add(water);
  const wPos = waterGeo.attributes.position, wBaseX = new Float32Array(wPos.count), wBaseZ = new Float32Array(wPos.count);
  for (let i = 0; i < wPos.count; i++) { wBaseX[i] = wPos.getX(i); wBaseZ[i] = wPos.getZ(i); }

  function updateWater() {
    water.visible = zones.some(s => S.pz > s.start - 280 && S.pz < s.end + 280);
    if (!water.visible) return;
    water.position.z = Math.round(S.pz / WCELL) * WCELL;       // snapped to the grid so the facets do not shimmer
    const oz = water.position.z;
    for (let i = 0; i < wPos.count; i++) wPos.setY(i, waveH(wBaseX[i], wBaseZ[i] + oz, S.time));
    wPos.needsUpdate = true;
  }

  // ---- shore banks: two per sea zone, rebuilt on every level load ----
  const bankMat = new THREE.MeshLambertMaterial({ color: lin('#a9794c') });
  const bankG = new THREE.BoxGeometry(900, 3.6, 1);
  let banks = [];
  function buildBanks() {
    banks.forEach(b => scene.remove(b)); banks = [];            // geometry + material are shared, so nothing is disposed
    zones.forEach(z => [z.start - 0.5, z.end + 0.5].forEach(bz => {
      const b = new THREE.Mesh(bankG, bankMat);
      b.position.set(0, -1.85, bz); b.receiveShadow = true; scene.add(b); banks.push(b);
    }));
  }

  // ---- wake foam ----
  const FOAM_N = SEA_FX_LIMITS.wakeFoam, FOAM_OPACITY_STEPS = SEA_FX_LIMITS.foamOpacitySteps, foams = [];
  const foamGeo = new THREE.CircleGeometry(0.5, 12); foamGeo.rotateX(-Math.PI / 2);
  const foamMats = Array.from({ length: FOAM_OPACITY_STEPS }, (_, i) => new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: i / (FOAM_OPACITY_STEPS - 1), depthWrite: false
  }));
  for (let i = 0; i < FOAM_N; i++) {
    const m = new THREE.Mesh(foamGeo, foamMats[0]);
    m.visible = false; m.renderOrder = 2; scene.add(m);
    foams.push({ m, age: 0, life: 1, vx: 0, vz: 0, s: 1, opacityIndex: 0 });
  }
  let foamI = 0;
  function emitFoam(x, z, vx, vz, size) {
    const f = foams[foamI]; foamI = (foamI + 1) % FOAM_N;
    f.age = 0; f.life = rnd(1.1, 1.7); f.vx = vx; f.vz = vz; f.s = size; f.opacityIndex = -1;
    f.m.position.set(x, WATER_Y, z); f.m.visible = true;
  }
  function updateFoam(dt) {
    for (const f of foams) {
      if (!f.m.visible) continue;
      f.age += dt;
      if (f.age >= f.life) { f.m.visible = false; continue; }
      const t = f.age / f.life, p = f.m.position;
      p.x += f.vx * dt; p.z += f.vz * dt; p.y = WATER_Y + waveH(p.x, p.z, S.time) + 0.07;
      f.m.scale.setScalar(f.s * (0.5 + 1.8 * t));
      const opacityIndex = Math.max(0, Math.min(FOAM_OPACITY_STEPS - 1, Math.round((1 - t) * (FOAM_OPACITY_STEPS - 1))));
      if (opacityIndex !== f.opacityIndex) { f.m.material = foamMats[opacityIndex]; f.opacityIndex = opacityIndex; }
    }
  }

  // ---- boats (only ever spawned inside a sea zone) ----
  const boats = [];
  let boatZ = 0;

  function spawnBoat(z) {
    const side = Math.random() < 0.4 ? 1 : -1;                  // +X side is near the camera: small boats only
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
    const pz = S.pz, time = S.time;
    if (zones.some(s => pz > s.start - 220 && pz < s.end)) {
      boatZ = Math.max(boatZ, pz - 20);
      while (boatZ < pz + 180) { if (inSea(boatZ)) spawnBoat(boatZ); boatZ += rnd(14, 26); }
    }
    for (let i = boats.length - 1; i >= 0; i--) {
      const b = boats[i], p = b.g.position;
      p.z += b.vz * dt;
      p.y = WATER_Y + waveH(p.x, p.z, time) * 0.9 - 0.05;
      b.inner.rotation.z = Math.sin(time * 1.4 + b.ph) * 0.05;
      b.inner.rotation.x = Math.sin(time * 1.1 + b.ph) * 0.03;
      b.emit -= dt;
      if (b.emit <= 0) {                                        // V-shaped wake behind the stern
        b.emit = 0.12 / b.info.wake;
        const sz = p.z - Math.sign(b.vz) * b.info.len * 0.45, size = 0.9 * Math.sqrt(b.info.len / 4);
        emitFoam(p.x, sz, 0, 0, size * 0.9);
        emitFoam(p.x - 0.3, sz, -rnd(0.8, 1.6), 0, size);
        emitFoam(p.x + 0.3, sz, rnd(0.8, 1.6), 0, size);
      }
      if (p.z < pz - 50 || !inSea(p.z, 30)) { scene.remove(b.g); boats.splice(i, 1); }
    }
  }

  // ---- rail sparks ----
  const SPARK_N = SEA_FX_LIMITS.railSparks, sparks = [];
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

  // railCd (rail hit cooldown) is game logic and is reset by the game layer.
  function clearSea() {
    boats.forEach(b => scene.remove(b.g)); boats.length = 0;
    foams.forEach(f => { f.m.visible = false; }); sparks.forEach(s => { s.m.visible = false; });
    boatZ = 0;
  }

  // Level hooks: set the zones, rebuild banks, drop everything from the previous level.
  function loadLevel(level) {
    zones = level ? level.seaZones.map(z => ({ start: z.start, end: z.end })) : [];
    clearSea(); buildBanks();
    water.visible = false;
  }
  const unloadLevel = () => loadLevel(null);

  return { water, waterMat, updateWater, updateBoats, updateFoam, updateSparks, burstSparks, clearSea, loadLevel, unloadLevel, boatCount: () => boats.length };
}
