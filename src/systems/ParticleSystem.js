// ParticleSystem.js - pooled confetti. (Foam and rail sparks live in SeaSystem.)
// Phase 12 adds dust, smoke and nitro trails here.
import { rnd } from '../utils.js';

export function createParticles(engine) {
  const { scene } = engine;
  const CONF_N = 180, conf = [];
  const gm = new THREE.PlaneGeometry(0.34, 0.2);
  const cols = [0xff4d4d, 0xffd21a, 0x3fbf4f, 0x35baf6, 0xff7a1a, 0xc86bff, 0xffffff]
    .map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false }));
  for (let i = 0; i < CONF_N; i++) {
    const m = new THREE.Mesh(gm, cols[i % cols.length]); m.visible = false; scene.add(m);
    conf.push({ m, vx: 0, vy: 0, vz: 0, sp: 0, life: 0 });
  }
  let confI = 0;

  // finishZ = z of the active level's finish line (metres along the route)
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
      c.vy = Math.max(c.vy - 14 * dt, -4);                      // flutter down slowly
      p.x += c.vx * dt; p.y += c.vy * dt; p.z += c.vz * dt;
      c.m.rotation.x += c.sp * dt; c.m.rotation.z += c.sp * 0.7 * dt;
    }
  }
  function clearConfetti() { conf.forEach(c => { c.m.visible = false; }); }

  return { burstConfetti, updateConfetti, clearConfetti };
}
