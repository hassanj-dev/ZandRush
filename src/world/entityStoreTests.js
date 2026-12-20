// entityStoreTests.js - run with: node src/world/entityStoreTests.js
import assert from 'node:assert/strict';
import { createEntityStore } from './EntityStore.js';

const attached = new Set();
const scene = { add(mesh) { attached.add(mesh); }, remove(mesh) { attached.delete(mesh); } };
const store = createEntityStore(scene);
const made = () => {
  let disposed = 0;
  const mesh = { position: { x: 0, z: 0 } };
  const resource = { dispose() { disposed++; } };
  return { entity: { x: 2, z: 12, mesh, geometry: resource, material: resource }, mesh, get disposed() { return disposed; } };
};

{ let freed = 0; const s2 = createEntityStore({ add() {}, remove() {} });
  s2.add({ x: 0, z: 0, mesh: { position: { x: 0, z: 0 } }, dispose() { freed++; } }); s2.add({ x: 0, z: 0, mesh: { position: { x: 0, z: 0 } }, dispose() { freed++; } });
  s2.remove(0); assert.equal(freed, 1, 'remove() runs the entity dispose hook'); s2.clear(); assert.equal(freed, 2, 'clear() runs it too'); }
const a = made(), b = made();
store.add(a.entity); store.add(b.entity);
assert.equal(store.entities.length, 2);
assert.equal(attached.size, 2);
assert.equal(a.mesh.position.x, 2);
store.remove(0);
assert.equal(store.entities.length, 1);
assert.equal(attached.has(a.mesh), false);
assert.equal(attached.has(b.mesh), true);
assert.equal(a.disposed, 0, 'shared geometry/materials must not be disposed by entity removal');

for (let i = 0; i < 100; i++) store.add(made().entity);
store.clear();
assert.equal(store.entities.length, 0, 'clear empties the entity registry');
assert.equal(attached.size, 0, 'clear detaches every live mesh');
assert.equal(b.disposed, 0, 'entity cleanup leaves shared resources to their owner');
console.log('entityStoreTests: 10 assertions passed');

