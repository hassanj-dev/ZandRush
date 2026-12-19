// RampManager.js - drivable jump ramps. Uses models/wc_ramp.glb when present, else a generated wedge.
// A ramp is an entity of type 'ramp': it never hurts the player, GameManager reads its surface height.
import { lin } from '../utils.js';
import { templates } from '../ModelLibrary.js';
import { stripeTex } from '../Textures.js';
import { RAMP } from './rampLogic.js';

// The model's orientation is unknown, so measure it: is the higher half on the +Z side (the driving direction)?
function highSideIsPlusZ(obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), cz = (box.min.z + box.max.z) / 2, v = new THREE.Vector3();
  let sf = 0, nf = 0, sb = 0, nb = 0;
  obj.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (v.z > cz) { sf += v.y; nf++; } else { sb += v.y; nb++; }
    }
  });
  return !nf || !nb || sf / nf >= sb / nb;
}

export function createRamps({ store, renderer }) {
  // fallback wedge: triangle profile (z, y) extruded across x; rises toward +Z
  const { hw, hd, h } = RAMP;
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(0, 0); wedgeShape.lineTo(2 * hd, 0); wedgeShape.lineTo(2 * hd, h); wedgeShape.closePath();
  const wedgeG = new THREE.ExtrudeGeometry(wedgeShape, { depth: 2 * hw, bevelEnabled: false });
  wedgeG.rotateY(-Math.PI / 2); wedgeG.translate(hw, 0, -hd);
  const wedgeMat = new THREE.MeshLambertMaterial({ map: stripeTex(renderer), color: lin('#ffd9a8') });

  let model = null;                                  // resolved lazily (templates load after createRamps)
  function resolveModel() {
    if (model !== null) return model;
    const t = templates['wc_ramp'];
    model = (t && t.hd >= 1 && t.h >= 0.4 && t.hw >= 1) ? { t, flip: !highSideIsPlusZ(t.obj) } : false;
    return model;
  }

  function addRamp(x, z) {
    const m = resolveModel(), g = new THREE.Group();
    let ehw = hw, ehd = hd, eh = h;
    if (m) {
      const o = m.t.obj.clone();
      if (m.flip) { const w = new THREE.Group(); w.rotation.y = Math.PI; w.add(o); g.add(w); } else g.add(o);
      ehw = m.t.hw; ehd = m.t.hd; eh = m.t.h;
    } else {
      const mesh = new THREE.Mesh(wedgeG, wedgeMat); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
    }
    return store.add({ type: 'ramp', mesh: g, x, z, hw: ehw, hd: ehd, h: eh });
  }
  return { addRamp };
}

