// vehicleManagerTests.js - run with: node src/game/vehicleManagerTests.js
// Tiny fake THREE (scene graph + materials) so the swap rules can be checked without a browser.
class Vec { constructor() { this.x = 0; this.y = 0; this.z = 0; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
class Color { constructor(h = 0xffffff) { this.h = h; } set(h) { this.h = h; return this; } copy(c) { this.h = c.h; return this; } clone() { return new Color(this.h); } convertSRGBToLinear() { return this; } }
class Obj {
  constructor() { this.children = []; this.parent = null; this.name = ''; this.userData = {}; this.position = new Vec(); this.rotation = new Vec(); this.scale = new Vec(); this.visible = true; }
  add(...o) { o.forEach(c => { c.parent = this; this.children.push(c); }); return this; }
  remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } return this; }
  traverse(f) { f(this); this.children.forEach(c => c.traverse(f)); }
  getObjectByName(n) { let r = null; this.traverse(o => { if (!r && o.name === n) r = o; }); return r; }
  clone() { const n = new this.constructor(); n.name = this.name; if (this.material) { n.material = this.material; n.geometry = this.geometry; n.isMesh = true; } this.children.forEach(c => n.add(c.clone())); return n; }
}
class Group extends Obj {}
class Mesh extends Obj { constructor(g, m) { super(); this.isMesh = true; this.geometry = g; this.material = m; } }
let disposed = 0;
class Mat { constructor(h = 0xffffff) { this.color = new Color(h); } clone() { const m = new Mat(this.color.h); m.cloned = true; return m; } dispose() { disposed++; } }
globalThis.THREE = { Group, Mesh, Color, ConeGeometry: class {}, MeshBasicMaterial: Mat, Vector3: Vec };

const { createVehicleManager } = await import('./VehicleManager.js');
const { templates } = await import('../ModelLibrary.js');
const { VEHICLES } = await import('../config/vehicles.js');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };

const bodyMat = {};
VEHICLES.forEach((v, i) => {
  if (v.model === 'race') return;                      // optional model "not installed"
  const holder = new Group(), body = new Group(); body.name = 'body'; const bm = new Mat(0xcccccc); body.add(new Mesh({}, bm));
  const wheel = new Mesh({}, new Mat(0x111111)); wheel.name = 'wheel-front-left'; holder.add(body, wheel);
  bodyMat[v.id] = bm; templates[v.model] = { obj: holder, hw: 0.9 + i * 0.01, hd: 1.6 + i * 0.05, h: 1.4 };
});

let selected = 'sedan', paints = {}, wheelsSel = {}, trails = {};
const notVan = (o, id, v) => { if (id === 'van') return { ok: false, reason: 'Not owned' }; o[id] = v; return { ok: true }; };
const store = { selected: () => selected, paint: id => paints[id] || null, wheels: id => wheelsSel[id] || null, trail: id => trails[id] || null,
  setPaint: (id, v) => notVan(paints, id, v), setWheels: (id, v) => notVan(wheelsSel, id, v), setTrail: (id, v) => notVan(trails, id, v) };
const headlight = { position: new Vec(), target: { position: new Vec() } };
const state = {};
const vm = createVehicleManager({ engine: { headlight }, store, state });
const bodyOf = () => vm.group.children.find(c => c.userData.isVehicle);

ok('before equip: no model, tuning is valid', vm.modelCount() === 0 && vm.tuning.phys.topSpeed === 27);
vm.equip('sedan');
ok('equip adds exactly one vehicle model + 2 flames', vm.modelCount() === 1 && vm.group.children.length === 3);
vm.equip('sedan'); vm.equip('sedan');
ok('re-equipping the same car does not duplicate', vm.modelCount() === 1 && vm.group.children.length === 3);
for (let k = 0; k < 36; k++) vm.equip(['sports', 'van', 'suv', 'taxi', 'future', 'sedan'][k % 6]);   // last = sedan
ok('36 swaps: still exactly one model, 3 children total', vm.modelCount() === 1 && vm.group.children.length === 3);
ok('swap frees the cloned materials of the old car', disposed > 30);
ok('current car/tuning/hitbox follow the swap', vm.current.id === 'sedan' && vm.tuning.phys.topSpeed === 27 && Math.abs(vm.current.hw - templates.sedan.hw * 0.88) < 1e-9);
ok('state.hw/hd are updated for the game', state.hw === vm.current.hw && state.hd === vm.current.hd);
vm.equip('future');
ok('future car has its own tuning', vm.tuning.phys.topSpeed === 39 && vm.current.id === 'future');
ok('headlight is repositioned for the new car', Math.abs(headlight.position.z - templates['race-future'].hd * 0.86) < 1e-9 && headlight.target.position.z === 16);
ok('flames are rebuilt at the new car rear', vm.group.children.filter(c => c.rotation.x !== 0 && c.position.z < -1).length === 2);
ok('flames follow the new car length', vm.group.children.filter(c => c.rotation.x !== 0).every(c => Math.abs(c.position.z + templates['race-future'].hd + 0.6) < 1e-9));
vm.equip('sedan');
ok('swapping back moves headlight + flames again', Math.abs(headlight.position.z - templates.sedan.hd * 0.86) < 1e-9 && vm.group.children.filter(c => c.rotation.x !== 0).every(c => Math.abs(c.position.z + templates.sedan.hd + 0.6) < 1e-9));
vm.equip('future');
vm.equip('race');
ok('missing optional model falls back to the starter', vm.current.id === 'sedan' && vm.modelCount() === 1);
vm.equip('does-not-exist');
ok('unknown id falls back to the starter', vm.current.id === 'sedan' && vm.modelCount() === 1);

const tmplBody = templates.sedan.obj.children[0].children[0].material;
paints.sedan = '#ff873e'; vm.equip('sports'); vm.equip('sedan');
let bodyH, wheelH;
bodyOf().traverse(o => { if (o.isMesh) { if (o.name.startsWith('wheel')) wheelH = o.material.color.h; else bodyH = o.material.color.h; } });
ok('saved paint is applied to the clone body', bodyH !== 0xcccccc);
ok('shared template material is NOT recoloured', tmplBody.color.h === 0xcccccc && bodyMat.sedan.color.h === 0xcccccc);
ok('wheels keep their colour', wheelH === 0x111111);
ok('clones use their own material objects', (() => { let m; bodyOf().traverse(o => { if (o.isMesh && !o.name) m = o.material; }); return m && m !== tmplBody && m.cloned; })());
const r = vm.setPaint(null);
ok('setPaint(null) restores the factory colour', r.ok && (() => { let h; bodyOf().traverse(o => { if (o.isMesh && !o.name.startsWith('wheel')) h = o.material.color.h; }); return h === 0xcccccc; })());
ok('setPaint refused for a car the store rejects', (() => { vm.equip('van'); const x = vm.setPaint('#fff'); return !x.ok && vm.modelCount() === 1; })());
vm.equip('sedan');
ok('flames toggle', (() => { vm.updateFlames(true); const on = vm.group.children.filter(c => c.visible && c.position.z < -1).length === 2; vm.updateFlames(false); return on && vm.group.children.filter(c => c.position.z < -1).every(c => !c.visible); })());
// wheels + trail cosmetics
vm.equip('sedan');
ok('setWheels recolours wheel meshes only, on the clone', (() => { const r = vm.setWheels('gold'); let w, b; bodyOf().traverse(o => { if (o.isMesh) { if (o.name.startsWith('wheel')) w = o.material.color.h; else b = o.material.color.h; } }); return r.ok && w !== 0x111111 && b === 0xcccccc && vm.modelCount() === 1; })());
ok('wheel template material untouched', templates.sedan.obj.children[1].material.color.h === 0x111111);
ok('wheels persist across a swap and back', (() => { vm.equip('taxi'); vm.equip('sedan'); let w; bodyOf().traverse(o => { if (o.isMesh && o.name.startsWith('wheel')) w = o.material.color.h; }); return w !== 0x111111; })());
ok('setWheels(null) restores stock', vm.setWheels(null).ok && (() => { let w; bodyOf().traverse(o => { if (o.isMesh && o.name.startsWith('wheel')) w = o.material.color.h; }); return w === 0x111111; })());
ok('trail colour changes flames without rebuilding the car', (() => { const before = bodyOf(); const r = vm.setTrail('ice'); return r.ok && vm.trailColor() === 0x7fd0ff && bodyOf() === before; })());
ok('trail persists across a swap; default for a car with none', (() => { vm.equip('taxi'); const d = vm.trailColor() === 0xff8a1a; vm.equip('sedan'); return d && vm.trailColor() === 0x7fd0ff; })());
ok('cosmetics refused for a non-owned car', (() => { vm.equip('van'); const r = [vm.setWheels('gold'), vm.setTrail('ice')]; vm.equip('sedan'); return r.every(x => !x.ok); })());
selected = 'taxi'; vm.equipSelected();
ok('equipSelected follows the store', vm.current.id === 'taxi' && vm.modelCount() === 1);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);


