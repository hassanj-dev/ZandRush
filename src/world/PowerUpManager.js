// PowerUpManager.js - coin and pickup factories. Pickups are built from primitives; the rules live in config/powerups.js + powerLogic.js.
// Every pickup entity has type === its table id (nitro, mega, magnet, shield, slowmo, repair, life).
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
function shieldShape() {                                         // heater shield outline, ~1.2 wide x 1.55 tall
  const s = new THREE.Shape();
  s.moveTo(-0.6, 0.7); s.lineTo(0.6, 0.7); s.lineTo(0.6, 0.1);
  s.quadraticCurveTo(0.6, -0.5, 0, -0.85); s.quadraticCurveTo(-0.6, -0.5, -0.6, 0.1); s.closePath();
  return s;
}
function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(0.25, 0.25); s.bezierCurveTo(0.25, 0.25, 0.2, 0, 0, 0); s.bezierCurveTo(-0.3, 0, -0.3, 0.35, -0.3, 0.35);
  s.bezierCurveTo(-0.3, 0.55, -0.1, 0.77, 0.25, 0.95); s.bezierCurveTo(0.6, 0.77, 0.8, 0.55, 0.8, 0.35);
  s.bezierCurveTo(0.8, 0.35, 0.8, 0, 0.5, 0); s.bezierCurveTo(0.35, 0, 0.25, 0.25, 0.25, 0.25);
  return s;
}
function boltShape() {
  const s = new THREE.Shape();
  s.moveTo(0.2, 0.95); s.lineTo(-0.4, 0.05); s.lineTo(-0.05, 0.05); s.lineTo(-0.2, -0.95);
  s.lineTo(0.42, 0.1); s.lineTo(0.07, 0.1); s.closePath();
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
  const ringG = new THREE.TorusGeometry(0.95, 0.07, 8, 28);
  const magArcG = new THREE.TorusGeometry(0.5, 0.18, 10, 18, Math.PI);
  const magTipG = new THREE.BoxGeometry(0.36, 0.3, 0.36);
  const crossH = new THREE.BoxGeometry(1.0, 0.3, 0.3), crossV = new THREE.BoxGeometry(0.3, 1.0, 0.3);

  // ---- new pickups (Phase 7): shared geometry + materials, built once ----
  const tealMat = new THREE.MeshLambertMaterial({ color: lin('#38d6b3'), emissive: lin('#0d5a48') });
  const tealLightMat = new THREE.MeshLambertMaterial({ color: lin('#b9f5e6'), emissive: lin('#1d6a58') });
  const tealGlowMat = new THREE.MeshBasicMaterial({ color: 0x38d6b3, transparent: true, opacity: 0.7, fog: false });
  const shieldG = new THREE.ExtrudeGeometry(shieldShape(), { depth: 0.22, bevelEnabled: false }); shieldG.translate(0, 0, -0.11);
  const shieldInG = new THREE.ExtrudeGeometry(shieldShape(), { depth: 0.1, bevelEnabled: false }); shieldInG.translate(0, 0, -0.05);

  const clockMat = new THREE.MeshLambertMaterial({ color: lin('#7fd0ff'), emissive: lin('#1d5a8a') });
  const clockFaceMat = new THREE.MeshLambertMaterial({ color: lin('#f4f7fc'), emissive: lin('#3a4656') });
  const handMat = new THREE.MeshLambertMaterial({ color: lin('#17263a') });
  const clockG = new THREE.CylinderGeometry(0.8, 0.8, 0.22, 24); clockG.rotateX(Math.PI / 2);
  const faceG = new THREE.CylinderGeometry(0.62, 0.62, 0.26, 24); faceG.rotateX(Math.PI / 2);
  const rimG = new THREE.TorusGeometry(0.82, 0.07, 8, 24);
  const handLongG = new THREE.BoxGeometry(0.09, 0.5, 0.06), handShortG = new THREE.BoxGeometry(0.09, 0.32, 0.06);
  const tickG = new THREE.BoxGeometry(0.06, 0.12, 0.05);

  const goldMat = new THREE.MeshLambertMaterial({ color: lin('#ffc857'), emissive: lin('#7a4a00') });
  const goldDarkMat = new THREE.MeshLambertMaterial({ color: lin('#e0892a'), emissive: lin('#5a2c00') });
  const goldGlowMat = new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.75, fog: false });
  const boltG = new THREE.ExtrudeGeometry(boltShape(), { depth: 0.16, bevelEnabled: false }); boltG.translate(0, 0, -0.08);
  const bigRingG = new THREE.TorusGeometry(1.15, 0.08, 8, 32);

  const heartMat = new THREE.MeshLambertMaterial({ color: lin('#f0506e'), emissive: lin('#6a1228') });
  const heartG = new THREE.ExtrudeGeometry(heartShape(), { depth: 0.28, bevelEnabled: false }); heartG.translate(-0.25, -0.475, -0.14);
  const heartGlowMat = new THREE.MeshBasicMaterial({ color: 0xff8aa0, transparent: true, opacity: 0.7, fog: false });

  const castAll = (g) => { g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; };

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

  // Mega Nitro: three gold tanks (the middle one taller) with a lightning bolt on the front and a big glow ring
  function addMegaNitro(x, z) {
    const g = new THREE.Group();
    [[-0.78, 0.85], [0, 1.15], [0.78, 0.85]].forEach(([tx, sy]) => {
      const t = new THREE.Group(); t.position.x = tx; t.scale.set(1, sy, 1);
      const body = new THREE.Mesh(tankG, goldMat); body.position.y = 0.85;
      const dome = new THREE.Mesh(domeG, goldMat); dome.position.y = 1.5;
      const s1 = new THREE.Mesh(strapG, goldDarkMat); s1.position.y = 0.36;
      const s2 = new THREE.Mesh(strapG, goldDarkMat); s2.position.y = 1.34;
      t.add(body, dome, s1, s2); g.add(t);
    });
    const bolt = new THREE.Mesh(boltG, redMat); bolt.position.set(0, 1.0, 0.42); bolt.scale.setScalar(0.9);
    const bolt2 = bolt.clone(); bolt2.position.z = -0.42;
    const ring = new THREE.Mesh(bigRingG, goldGlowMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2;
    g.add(bolt, bolt2, ring); g.scale.setScalar(1.15);
    store.add({ type: 'mega', mesh: castAll(g), x, z, hw: 1.2, hd: 1.0 });
    for (let i = 1; i <= 3; i++) addCoin(x, z + 1 + i * 2.4);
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

  // Shield: a teal heater shield with a lighter inner plate and a glow ring
  function addShield(x, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(shieldG, tealMat); body.position.y = 1.3;
    const plate = new THREE.Mesh(shieldInG, tealLightMat); plate.position.set(0, 1.3, 0.12); plate.scale.set(0.66, 0.66, 1);
    const ring = new THREE.Mesh(ringG, tealGlowMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2;
    g.add(body, plate, ring); g.scale.setScalar(1.2);
    store.add({ type: 'shield', mesh: castAll(g), x, z, hw: 0.95, hd: 0.9 });
  }

  // Slow-Mo: a blue stopwatch (rim, white face, twelve-o'clock ticks, two hands)
  function addSlowMo(x, z) {
    const g = new THREE.Group(), c = new THREE.Group(); c.position.y = 1.35; g.add(c);
    c.add(new THREE.Mesh(clockG, clockMat), new THREE.Mesh(faceG, clockFaceMat), new THREE.Mesh(rimG, clockMat));
    for (let i = 0; i < 12; i++) {
      const t = new THREE.Mesh(tickG, handMat), a = i * Math.PI / 6;
      t.position.set(Math.sin(a) * 0.52, Math.cos(a) * 0.52, 0.14); t.rotation.z = -a; c.add(t);
    }
    const hl = new THREE.Mesh(handLongG, handMat); hl.position.set(0, 0.22, 0.15);
    const hs = new THREE.Mesh(handShortG, handMat); hs.position.set(0.14, 0.0, 0.15); hs.rotation.z = -Math.PI / 2;
    const knob = new THREE.Mesh(magTipG, clockMat); knob.position.set(0, 0.95, 0); knob.scale.set(0.8, 0.6, 0.8);
    c.add(hl, hs, knob);
    const ring = new THREE.Mesh(ringG, glowMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; g.add(ring);
    g.scale.setScalar(1.2);
    store.add({ type: 'slowmo', mesh: castAll(g), x, z, hw: 0.95, hd: 0.9 });
  }

  // Extra Life: a pink extruded heart with a pulsing ring
  function addExtraLife(x, z) {
    const g = new THREE.Group();
    const h = new THREE.Mesh(heartG, heartMat); h.position.y = 1.35; h.scale.setScalar(1.5);
    const ring = new THREE.Mesh(ringG, heartGlowMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2;
    g.add(h, ring); g.scale.setScalar(1.1);
    store.add({ type: 'life', mesh: castAll(g), x, z, hw: 0.95, hd: 0.9 });
  }

  const FACTORY = { nitro: addNitro, mega: addMegaNitro, magnet: addMagnet, repair: addRepair, shield: addShield, slowmo: addSlowMo, life: addExtraLife };
  function spawn(id, x, z) { (FACTORY[id] || addNitro)(x, z); }

  function spawnCoinLine(z) {
    const l0 = Math.floor(rnd(0, LANES)), l1 = clamp(l0 + (Math.random() < 0.5 ? -1 : 1), 0, LANES - 1);
    const curve = Math.random() < 0.55, x0 = laneX(l0), x1 = laneX(curve ? l1 : l0);
    for (let i = 0; i < 8; i++) {
      const t = clamp((i - 2) / 4, 0, 1), s = t * t * (3 - 2 * t);
      addCoin(x0 + (x1 - x0) * s, z + i * 2.4);
    }
  }

  return { addCoin, addNitro, addMegaNitro, addMagnet, addRepair, addShield, addSlowMo, addExtraLife, spawn, spawnCoinLine };
}

