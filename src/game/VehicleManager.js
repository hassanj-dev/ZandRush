// VehicleManager.js - owns the ONE player car model in the scene. THREE is a global; nothing runs at import time.
// equip(id) removes + disposes the old car's cloned materials, clones the new template (own materials, so cosmetics never
// touch shared templates), rebuilds flames, repositions the headlight and exposes physics tuning + hitbox.
import { STARTER_ID, getVehicle } from '../config/vehicles.js';
import { getWheel, getTrail, DEFAULT_TRAIL } from '../config/cosmetics.js';
import { templates } from '../ModelLibrary.js';
import { tuningFor } from './vehicleTuning.js';
export { tuningFor };

// wheels may be named nodes with unnamed mesh children: look at every ancestor
const inWheel = o => { for (let p = o; p; p = p.parent) if ((p.name || '').startsWith('wheel')) return true; return false; };

export function createVehicleManager({ engine, store, state = {} }) {
  const { headlight } = engine;
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';                   // yaw, then pitch (nose), then roll (lean)
  let model = null, flames = [], current = null;
  const flameGeo = new THREE.ConeGeometry(0.17, 1.2, 8), flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a1a, fog: false });
  const usable = def => !!def && !!templates[def.model];
  const modelCount = () => group.children.filter(c => c.userData && c.userData.isVehicle).length;
  const opt = (fn, id) => (typeof fn === 'function' ? fn(id) : null);

  function removeOld() {
    if (model) {
      group.remove(model);
      model.traverse(o => { if (o.isMesh && o.material && o.material.dispose) o.material.dispose(); });   // clones only; geometry is shared
      model = null;
    }
    flames.forEach(f => group.remove(f)); flames = [];      // flame geometry/material are shared: not disposed
  }
  function applyPaint(root, hex) {
    if (!hex) return;
    const col = new THREE.Color(hex).convertSRGBToLinear(), body = root.getObjectByName('body') || root;
    body.traverse(o => { if (o.isMesh && o.material.color && !inWheel(o)) o.material.color.copy(col); });
  }
  function applyWheels(root, wheelId) {
    const w = getWheel(wheelId); if (!w || !w.color) return;
    const col = new THREE.Color(w.color).convertSRGBToLinear();
    root.traverse(o => { if (o.isMesh && o.material.color && inWheel(o)) o.material.color.copy(col); });
  }
  function applyTrail(trailId) {
    const t = getTrail(trailId) || getTrail(DEFAULT_TRAIL);
    flameMat.color.copy(new THREE.Color(t.color));
  }

  // force = rebuild even when the same car is already equipped (cosmetic changes)
  function equip(id, force = false) {
    let def = getVehicle(id);
    if (!usable(def)) def = getVehicle(STARTER_ID);         // unknown id or missing optional model: never an empty scene
    if (!force && current && current.id === def.id && model) return current;
    removeOld();
    const t = templates[def.model];
    model = t.obj.clone();
    model.userData.isVehicle = true;
    model.traverse(o => { if (o.isMesh && o.material && o.material.clone) o.material = o.material.clone(); });   // own materials
    if (!t.imported) { applyPaint(model, store.paint(def.id)); applyWheels(model, opt(store.wheels, def.id)); }   // textured Sketchfab cars keep their own paint
    group.add(model);
    applyTrail(opt(store.trail, def.id));
    flames = [-0.45, 0.45].map(sx => {
      const f = new THREE.Mesh(flameGeo, flameMat);
      f.rotation.x = -Math.PI / 2; f.position.set(sx, 0.5, -t.hd - 0.6); f.visible = false;
      group.add(f); return f;
    });
    headlight.position.set(0, 1.3, t.hd * 0.86); headlight.target.position.set(0, 0, 16);
    current = { id: def.id, def, hw: t.hw * 0.88, hd: t.hd * 0.95, h: t.h };
    vm.tuning = tuningFor(def); vm.current = current;
    state.hw = current.hw; state.hd = current.hd;
    return current;
  }
  const equipSelected = () => equip(store.selected());

  // cosmetics apply to the CURRENT car; the store decides whether it is allowed (owned) and valid
  function cosmetic(setter, value) {
    if (!current) return { ok: false, reason: 'No car' };
    const r = setter(current.id, value);
    if (r && r.ok) equip(current.id, true);
    return r;
  }
  const setPaint = hex => cosmetic(store.setPaint, hex || null);
  const setWheels = wid => cosmetic(store.setWheels, wid || null);
  function setTrail(tid) {
    if (!current) return { ok: false, reason: 'No car' };
    const r = store.setTrail(current.id, tid || null);
    if (r && r.ok) applyTrail(tid);
    return r;
  }
  const updateFlames = on => flames.forEach(f => { f.visible = !!on; if (on) f.scale.set(1, 0.8 + Math.random() * 0.7, 1); });
  const trailColor = () => flameMat.color.h !== undefined ? flameMat.color.h : flameMat.color.getHex();

  const vm = { group, equip, equipSelected, setPaint, setWheels, setTrail, updateFlames, modelCount, trailColor, tuning: tuningFor(getVehicle(STARTER_ID)), current: null };
  return vm;
}


