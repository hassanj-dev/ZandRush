// ModelLibrary.js - model specs, GLB loading and normalisation. THREE is a global.
import { BAND } from './config/GameConfig.js';

// Cars / props: normalised to a length or height (metres) when loaded.
export const MODEL_SPECS = {
  'hatchback-sports': { length: 3.5 }, race: { length: 3.5 }, 'race-future': { length: 3.5 },
  delivery: { length: 4.6 }, van: { length: 3.9 }, sedan: { length: 3.3 }, taxi: { length: 3.3 },
  suv: { length: 3.4 }, cone: { height: 1.1 },
  // Sketchfab cars (files live in models/). length = metres, orient = long axis -> Z, flip = rotate 180 deg if the car drives backwards.
  'sk_stylized':  { length: 3.5, orient: true, imported: true, body: 0x2e86de },
  'sk_sportslite':{ length: 3.6, orient: true, imported: true, body: 0xe67e22 },
  'sk_bolide':    { length: 3.7, orient: true, imported: true, body: 0xc0392b }
};

// Scenery models (all optional: if a file is missing the game still runs).
export const SCENERY_SPECS = {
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

export const BOAT_INFO = {
  'wc_boat-speed-a':       { len: 4.6, v: [10, 15],  wake: 1.0 },
  'wc_boat-speed-b':       { len: 4.4, v: [10, 15],  wake: 1.0 },
  'wc_boat-speed-c':       { len: 4.2, v: [11, 16],  wake: 1.0 },
  'wc_boat-speed-d':       { len: 4.8, v: [9, 14],   wake: 1.0 },
  'wc_boat-sail-a':        { len: 5.2, v: [3, 5.5],  wake: 0.45 },
  'wc_boat-sail-b':        { len: 5.6, v: [3, 5.5],  wake: 0.45 },
  'wc_boat-fishing-small': { len: 5.0, v: [2, 3.5],  wake: 0.4 },
  'wc_boat-row-small':     { len: 3.2, v: [1, 2],    wake: 0.2 },
  'wc_ship-small':         { len: 9.0, v: [3, 5],    wake: 0.8, big: true },
  'wc_ship-cargo-a':       { len: 15,  v: [2.5, 4],  wake: 0.9, big: true }
};
export const BOAT_SPECS = {};
Object.keys(BOAT_INFO).forEach(n => { BOAT_SPECS[n] = { length: BOAT_INFO[n].len, orient: true }; });

export const SEA_SPECS = Object.assign({
  'wc_buoy': { height: 1.4, noShadow: true },
  'wc_buoy-flag': { height: 2.3, noShadow: true },
  'wc_gate-finish': { width: 15.6, spanX: true },
  'wc_ramp': { width: 3.0 },                       // optional: RampManager falls back to a generated wedge
  // bridge tiles are stretched to the deck width / tile length and hung under the road (top at y = -0.05)
  'castle_bridge-straight': { fit: { w: 14.6, l: BAND / 3, maxH: 3.2, top: -0.05 }, orient: true },
  'castle_bridge-straight-pillar': { fit: { w: 14.6, l: BAND / 3, maxH: 10, top: -0.05 }, orient: true }
}, BOAT_SPECS);

Object.assign(MODEL_SPECS, SCENERY_SPECS, SEA_SPECS);

export const OPTIONAL_MODELS = new Set(['race', 'race-future', 'sk_stylized', 'sk_sportslite', 'sk_bolide', ...Object.keys(SCENERY_SPECS), ...Object.keys(SEA_SPECS)]);
export const PLAYER_PREFERENCE = ['race', 'race-future', 'hatchback-sports'];
export const TRAFFIC_MODELS = ['delivery', 'delivery', 'van', 'suv', 'sedan', 'taxi'];
export const JUNGLE_ANIMALS = ['pet_animal-monkey', 'pet_animal-parrot', 'pet_animal-tiger', 'pet_animal-giraffe'];

// Shared registry: filled by loadModels(), never reassigned.
// Each entry: { obj: THREE.Group, hw, hd, h }
export const templates = {};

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

// Sketchfab materials often render black here (no environment map, metal, flipped normals, spec/gloss export...).
// Rebuild every imported material as a plain Lambert one that keeps the texture/colour, is double sided, and never depends on metalness.
// If the biggest part (the body) has no texture and is near-black, give it spec.body so the car is never a black silhouette.
function tameImported(model, spec) {
  let bodyMesh = null, bodyVol = -1;
  const box = new THREE.Box3(), sz = new THREE.Vector3();
  model.updateMatrixWorld(true);
  model.traverse(o => {
    if (!o.isMesh) return;
    box.setFromObject(o); box.getSize(sz);
    const v = sz.x * sz.y * sz.z;
    if (v > bodyVol) { bodyVol = v; bodyMesh = o; }
  });
  const lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  model.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const conv = m => {
      const opts = { side: THREE.DoubleSide, vertexColors: !!m.vertexColors };
      if (m.map) opts.map = m.map;
      if (m.emissiveMap) { opts.emissiveMap = m.emissiveMap; opts.emissive = new THREE.Color(0xffffff); }
      else if (m.emissive && lum(m.emissive) > 0.05) opts.emissive = m.emissive.clone();
      if (m.transparent || m.alphaTest > 0) { opts.transparent = !!m.transparent; opts.opacity = m.opacity; opts.alphaTest = m.alphaTest || 0; }
      const out = new THREE.MeshLambertMaterial(opts);
      out.name = m.name;
      if (m.color) out.color.copy(m.color);
      if (!m.map && !m.vertexColors && lum(out.color) < 0.06 && o === bodyMesh && spec.body !== undefined) out.color.setHex(spec.body);
      if (!m.map && lum(out.color) < 0.02 && out.opacity > 0.9) out.color.setHex(0x1b1b1f);   // glass / tyres: very dark grey, not pure black
      if (out.emissive) out.emissive.multiplyScalar(0.8);
      return out;
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
}

export function prepareModel(model, spec) {
  if (spec.imported) tameImported(model, spec);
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
  if (spec.flip) { model.rotation.y += Math.PI; model.updateMatrixWorld(true); }   // imported cars: nose must point +Z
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
  return { obj: holder, hw: fin.x / 2, hd: fin.z / 2, h: fin.y, imported: !!spec.imported };
}

// Loads every model in MODEL_SPECS. Optional models never reject.
// onProgress(done, total) is optional (used by the loading screen later).
export const loadReport = {};   // name -> 'ok' | error text. Inspect in the console: __modelReport
if (typeof window !== 'undefined') window.__modelReport = loadReport;

export function loadModels(onProgress) {
  const loader = new THREE.GLTFLoader();
  try {
    if (THREE.DRACOLoader) { const d = new THREE.DRACOLoader(); d.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/gltf/'); loader.setDRACOLoader(d); }
    if (typeof MeshoptDecoder !== 'undefined' && loader.setMeshoptDecoder) loader.setMeshoptDecoder(MeshoptDecoder);
  } catch (e) { console.warn('[models] compressed-GLB decoders unavailable', e); }
  const names = Object.keys(MODEL_SPECS), total = names.length;
  let done = 0;
  const tick = () => { done++; if (onProgress) onProgress(done, total); };
  return Promise.all(names.map(name => new Promise((res, rej) => {
    const fail = err => {
      loadReport[name] = String((err && (err.message || (err.target && err.target.src) || err.type)) || 'load failed');
      if (/^sk_/.test(name)) console.warn('[models] ' + name + ' failed to load:', err);
      tick();
      if (OPTIONAL_MODELS.has(name)) res();
      else rej(new Error('Could not load models/' + name + '.glb'));
    };
    loader.load('models/' + name + '.glb',
      g => {
        try { templates[name] = prepareModel(g.scene, MODEL_SPECS[name]); loadReport[name] = 'ok'; tick(); res(); }
        catch (e) { console.error(name, e); fail(e); }
      },
      undefined,
      fail);
  })));
}


