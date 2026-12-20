// EntityStore.js - the one list of live road entities (coins, cars, obstacles, pickups).
export function createEntityStore(scene) {
  const entities = [];
  return {
    entities,
    add(e) {
      e.minGap = 99; e.mesh.position.x = e.x; e.mesh.position.z = e.z;
      scene.add(e.mesh); entities.push(e); return e;
    },
    remove(i) { const e = entities[i]; scene.remove(e.mesh); if (typeof e.dispose === 'function') e.dispose(); entities.splice(i, 1); },
    clear() { entities.forEach(e => { scene.remove(e.mesh); if (typeof e.dispose === 'function') e.dispose(); }); entities.length = 0; }
  };
}


