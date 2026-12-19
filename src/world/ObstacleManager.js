// ObstacleManager.js - barricades and cone groups. `h` = top height (m): a jumping car clears the obstacle when high enough.
import { lin } from '../utils.js';
import { templates } from '../ModelLibrary.js';
import { stripeTex } from '../Textures.js';

export function createObstacles({ store, renderer }) {
  const barMat = new THREE.MeshLambertMaterial({ map: stripeTex(renderer) });
  const legMat = new THREE.MeshLambertMaterial({ color: lin('#555555') });
  const plankG = new THREE.BoxGeometry(2.9, 0.75, 0.22), legG = new THREE.BoxGeometry(0.2, 0.9, 0.25);

  function addBarricade(x, z) {
    const g = new THREE.Group(), plank = new THREE.Mesh(plankG, barMat);
    plank.position.y = 0.95; plank.castShadow = true; g.add(plank);
    [-1.2, 1.2].forEach(lx => { const l = new THREE.Mesh(legG, legMat); l.position.set(lx, 0.45, 0); l.castShadow = true; g.add(l); });
    return store.add({ type: 'obstacle', mesh: g, x, z, hw: 1.45, hd: 0.3, h: 1.35 });
  }

  function addCones(x, z) {
    const g = new THREE.Group();
    [[-0.9, 0], [0, 0.5], [0.9, 0]].forEach(([cx, cz]) => { const c = templates.cone.obj.clone(); c.position.set(cx, 0, cz); g.add(c); });
    return store.add({ type: 'obstacle', mesh: g, x, z, hw: 1.3, hd: 0.8, h: 1.1 });
  }

  return { addBarricade, addCones };
}

