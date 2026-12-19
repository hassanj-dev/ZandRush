// PowerUpManager.js - coin and pickup factories (nitro, magnet, repair).
import { LANES } from '../config/GameConfig.js';
import { rnd, clamp, laneX, lin } from '../utils.js';
import { nitroLabelTexture } from '../Textures.js';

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

export function createPowerUps({ store, renderer }) {
  const coinGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.12, 20);
  const coinMat = new THREE.MeshLambertMaterial({ color: lin('#ffc61a'), emissive: lin('#6b4a00') });

  // Nitro pickup parts: two blue tanks, white straps, orange chevron label, blue star valves
  const nitroMat = new THREE.MeshLambertMaterial({ color: lin('#1e90ff'), emissive: lin('#0a3a7a') });
  const valveMat = new THREE.MeshLambertMaterial({ color: lin('#38a8ff'), emissive: lin('#0b4a90') });
  const labelMat = new THREE.MeshLambertMaterial({ map: nitroLabelTexture(renderer), emissive: lin('#4a2000'), side: THREE.DoubleSide });
  const whiteMat = new THREE.MeshLambertMaterial({ color: lin('#f5f5f5') });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.8, fog: false });
  const redMat = new THREE.MeshLambertMaterial({ color: lin('#e53935'), emissive: lin('#5a0e0e') });
  const magnetMat = new THREE.MeshLambertMaterial({ color: lin('#d32f2f'), emissive: lin('#4a0b0b') });
  const tankG = new THREE.CylinderGeometry(0.34, 0.34, 1.3, 20);
  const domeG = new THREE.SphereGeometry(0.34, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const labelG = new THREE.CylinderGeometry(0.348, 0.348, 0.62, 20, 1, true);
  const strapG = new THREE.CylinderGeometry(0.356, 0.356, 0.09, 20);
  const stemG = new THREE.CylinderGeometry(0.07, 0.09, 0.22, 8);
  const starG = new THREE.ExtrudeGeometry(starShape(5, 0.25, 0.11), { depth: 0.07, bevelEnabled: false });
  starG.translate(0, 0, -0.035);
  // hoisted (the original created these per spawn)
  const ringG = new THREE.TorusGeometry(0.95, 0.07, 8, 28);
  const magArcG = new THREE.TorusGeometry(0.5, 0.18, 10, 18, Math.PI);
  const magTipG = new THREE.BoxGeometry(0.36, 0.3, 0.36);
  const crossH = new THREE.BoxGeometry(1.0, 0.3, 0.3), crossV = new THREE.BoxGeometry(0.3, 1.0, 0.3);

  function addCoin(x, z) {
    const g = new THREE.Group(), c = new THREE.Mesh(coinGeo, coinMat);
    c.rotation.x = Math.PI / 2; c.castShadow = true; g.add(c); g.position.y = 0.9;
    store.add({ type: 'coin', mesh: g, x, z, hw: 0.6, hd: 0.6 });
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
    const ring = new THREE.Mesh(ringG, glowMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; g.add(ring);
    g.scale.setScalar(1.15);
    store.add({ type: 'nitro', mesh: g, x, z, hw: 1.0, hd: 1.0 });
    for (let i = 1; i <= 4; i++) addCoin(x, z + 1 + i * 2.4);
  }

  function addMagnet(x, z) {
    const g = new THREE.Group();
    const arc = new THREE.Mesh(magArcG, magnetMat); arc.position.y = 1.3;
    [-0.5, 0.5].forEach(sx => { const t = new THREE.Mesh(magTipG, whiteMat); t.position.set(sx, 1.2, 0); g.add(t); });
    g.add(arc); g.scale.setScalar(1.3);
    store.add({ type: 'magnet', mesh: g, x, z, hw: 0.9, hd: 0.9 });
  }

  function addRepair(x, z) {
    const g = new THREE.Group();
    const a = new THREE.Mesh(crossH, redMat), b = new THREE.Mesh(crossV, redMat);
    a.position.y = b.position.y = 1.2; g.add(a, b); g.scale.setScalar(1.2);
    store.add({ type: 'repair', mesh: g, x, z, hw: 0.9, hd: 0.9 });
  }

  function spawnCoinLine(z) {
    const l0 = Math.floor(rnd(0, LANES)), l1 = clamp(l0 + (Math.random() < 0.5 ? -1 : 1), 0, LANES - 1);
    const curve = Math.random() < 0.55, x0 = laneX(l0), x1 = laneX(curve ? l1 : l0);
    for (let i = 0; i < 8; i++) {
      const t = clamp((i - 2) / 4, 0, 1), s = t * t * (3 - 2 * t);
      addCoin(x0 + (x1 - x0) * s, z + i * 2.4);
    }
  }

  return { addCoin, addNitro, addMagnet, addRepair, spawnCoinLine };
}
