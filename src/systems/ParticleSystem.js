// ParticleSystem.js - bounded pools for confetti, skids, dust, smoke and nitro trails.
// Geometry/materials are shared per pool; emitters recycle existing meshes instead of allocating during play.
import { rnd } from '../utils.js';

export const PARTICLE_LIMITS = Object.freeze({ confetti: 180, skids: 160, dust: 56, smoke: 40, nitro: 64 });
export const PARTICLE_TOTAL_CAP = Object.values(PARTICLE_LIMITS).reduce((sum, n) => sum + n, 0);

export function createParticles(engine) {
  const { scene } = engine;
  const CONF_N = PARTICLE_LIMITS.confetti, conf = [];
  const gm = new THREE.PlaneGeometry(0.34, 0.2);
  const cols = [0xff4d4d, 0xffd21a, 0x3fbf4f, 0x35baf6, 0xff7a1a, 0xc86bff, 0xffffff]
    .map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false }));
  for (let i = 0; i < CONF_N; i++) {
    const m = new THREE.Mesh(gm, cols[i % cols.length]); m.visible = false; scene.add(m);
    conf.push({ m, vx: 0, vy: 0, vz: 0, sp: 0, life: 0 });
  }
  let confI = 0;

  function burstConfetti(n, finishH, finishZ) {
    for (let k = 0; k < n; k++) {
      const c = conf[confI]; confI = (confI + 1) % CONF_N;
      c.m.position.set(rnd(-7, 7), finishH * rnd(0.7, 1.1), finishZ + rnd(-1, 1));
      c.vx = rnd(-5, 5); c.vy = rnd(7, 15); c.vz = rnd(-4, 8); c.sp = rnd(4, 10); c.life = rnd(2.2, 3.4);
      c.m.rotation.set(rnd(0, 6), rnd(0, 6), 0); c.m.visible = true;
    }
  }
  function updateConfetti(dt) {
    for (const c of conf) {
      if (!c.m.visible) continue;
      c.life -= dt;
      const p = c.m.position;
      if (c.life <= 0 || p.y < 0.05) { c.m.visible = false; continue; }
      c.vy = Math.max(c.vy - 14 * dt, -4);
      p.x += c.vx * dt; p.y += c.vy * dt; p.z += c.vz * dt;
      c.m.rotation.x += c.sp * dt; c.m.rotation.z += c.sp * 0.7 * dt;
    }
  }
  function clearConfetti() { conf.forEach(c => { c.m.visible = false; }); }

  // Skids use a fixed ring buffer. The oldest streak is reused when the pool is full.
  const SKID_N = PARTICLE_LIMITS.skids, SKID_LIFE = 7, skids = [];
  const skidG = new THREE.PlaneGeometry(0.28, 0.9); skidG.rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({ color: 0x15110e, transparent: true, opacity: 0.5, depthWrite: false });
  for (let i = 0; i < SKID_N; i++) {
    const m = new THREE.Mesh(skidG, skidMat);
    m.visible = false; m.renderOrder = 1; scene.add(m); skids.push({ m, age: 0 });
  }
  let skidI = 0;
  function emitSkid(x, z, yaw) {
    const s = skids[skidI]; skidI = (skidI + 1) % SKID_N;
    s.age = 0; s.m.position.set(x, 0.065, z); s.m.rotation.y = yaw; s.m.scale.set(1, 1, 1); s.m.visible = true;
  }
  function updateSkids(dt) {
    for (const s of skids) {
      if (!s.m.visible) continue;
      s.age += dt;
      if (s.age >= SKID_LIFE) { s.m.visible = false; continue; }
      // All skid meshes share a material, so fade them by flattening/slightly shrinking instead of changing opacity per mesh.
      const fade = 1 - s.age / SKID_LIFE;
      s.m.scale.set(0.35 + fade * 0.65, 1, 0.35 + fade * 0.65);
    }
  }
  function clearSkids() { skids.forEach(s => { s.m.visible = false; }); }

  // Small pooled meshes: visual fade is approximated with size and upward drift so every particle can share a material.
  const effectGeometry = new THREE.SphereGeometry(0.16, 6, 5);
  const effectDefs = {
    dust:  { count: PARTICLE_LIMITS.dust, color: 0xd9b58c, opacity: 0.34, life: [0.28, 0.6], scale: [0.5, 1.2], gravity: 0.9 },
    smoke: { count: PARTICLE_LIMITS.smoke, color: 0x4d5662, opacity: 0.32, life: [0.35, 0.8], scale: [0.65, 1.55], gravity: -0.35 },
    nitro: { count: PARTICLE_LIMITS.nitro, color: 0x38d6b3, opacity: 0.82, life: [0.16, 0.34], scale: [0.32, 0.8], gravity: 0.15 }
  };
  const effects = {}, effectNext = { dust: 0, smoke: 0, nitro: 0 };
  for (const [kind, def] of Object.entries(effectDefs)) {
    const material = new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: def.opacity, depthWrite: false, fog: false });
    const pool = [];
    for (let i = 0; i < def.count; i++) {
      const mesh = new THREE.Mesh(effectGeometry, material);
      mesh.visible = false; mesh.renderOrder = 2; scene.add(mesh);
      pool.push({ mesh, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, baseScale: 1, gravity: def.gravity });
    }
    effects[kind] = pool;
  }
  function emitEffect(kind, x, y, z, intensity = 1) {
    const pool = effects[kind], def = effectDefs[kind];
    if (!pool) return;
    const p = pool[effectNext[kind]]; effectNext[kind] = (effectNext[kind] + 1) % pool.length;
    const i = Math.max(0.25, Math.min(2.5, Number(intensity) || 1));
    p.life = p.maxLife = rnd(def.life[0], def.life[1]); p.gravity = def.gravity;
    p.baseScale = rnd(def.scale[0], def.scale[1]) * i;
    p.mesh.scale.setScalar(p.baseScale); p.mesh.position.set(x, Math.max(0.03, y), z); p.mesh.visible = true;
    if (kind === 'nitro') { p.vx = rnd(-1.4, 1.4) * i; p.vy = rnd(-0.3, 1.2); p.vz = rnd(-9, -4) * i; }
    else if (kind === 'smoke') { p.vx = rnd(-2.5, 2.5); p.vy = rnd(0.8, 3.2); p.vz = rnd(-2.3, 0.6); }
    else { p.vx = rnd(-2.8, 2.8) * i; p.vy = rnd(0.2, 1.8); p.vz = rnd(-2.2, 0.8); }
  }
  const emitDust = (x, y, z, intensity = 1) => emitEffect('dust', x, y, z, intensity);
  const emitSmoke = (x, y, z, intensity = 1) => emitEffect('smoke', x, y, z, intensity);
  const emitNitro = (x, y, z, intensity = 1) => emitEffect('nitro', x, y, z, intensity);
  function updateEffects(dt) {
    for (const pool of Object.values(effects)) for (const p of pool) {
      if (!p.mesh.visible) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vy -= p.gravity * dt;
      const pos = p.mesh.position;
      pos.x += p.vx * dt; pos.y = Math.max(0.025, pos.y + p.vy * dt); pos.z += p.vz * dt;
      const f = Math.max(0.04, p.life / p.maxLife);
      p.mesh.scale.setScalar(p.baseScale * f);
    }
  }
  function clearEffects() { for (const pool of Object.values(effects)) for (const p of pool) p.mesh.visible = false; }

  return {
    burstConfetti, updateConfetti, clearConfetti,
    emitSkid, updateSkids, clearSkids,
    emitDust, emitSmoke, emitNitro, updateEffects, clearEffects
  };
}
