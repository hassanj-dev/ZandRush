// GameManager.js - rules of the game: player, collisions, run flow, per-frame update, camera.
// No DOM access: everything visual goes through the injected `hud`. Level data comes from the injected levelManager.
import {
  BASE_SPEED, MAX_SPEED, STEER_SPEED, BOOST_ADD, BOOST_TIME, MAGNET_TIME, INVULN_TIME,
  COMBO_TIME, NEAR_GAP, FIRST_OBSTACLE_Z, PLAYER_HW, PLAYER_HD, BEST_KEY,
  RAIL_X, RAIL_THICK, RAIL_LIMIT, MAX_X
} from '../config/GameConfig.js';
import { rnd, clamp } from '../utils.js';
import { templates, PLAYER_PREFERENCE } from '../ModelLibrary.js';
import { S, mult } from './GameState.js';
import { targetSpeed, stepSpeed, stepSteer } from './VehiclePhysics.js';

export function createGame({ engine, env, sea, weather, store, spawner, particles, input, hud, levelManager }) {
  const { scene, camera, sun, headlight } = engine;
  const W = weather.W;

  let best = 0;
  try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) {}
  let railCd = 0, winT = 0, winWave = 0, flames = [];

  const playerGroup = new THREE.Group();
  playerGroup.add(headlight, headlight.target);
  scene.add(playerGroup);

  const lookPos = new THREE.Vector3(0, 0, 8);
  const shakeOff = new THREE.Vector3();

  const levelLength = () => (levelManager.active ? levelManager.active.length : 0);

  function addCombo(n = 1) { S.combo += n; S.comboT = COMBO_TIME; hud.updateCombo(); }

  // ---------- level loading ----------
  // Makes `id` the active level (falls back to level 1) and rebuilds every level-specific system.
  function loadActive(id) {
    const level = levelManager.load(id) || levelManager.load(1);
    S.levelId = level.id;
    env.loadLevel(level);
    sea.loadLevel(level);
    hud.buildRoute(weather.BIOMES, level);
    return level;
  }

  // ---------- collisions ----------
  const overlaps = e => Math.abs(S.px - e.x) < PLAYER_HW + e.hw && Math.abs(S.pz - e.z) < PLAYER_HD + e.hd;

  function knock(e, extraVz) {
    e.hit = true; e.life = 0; e.vx = (e.x >= S.px ? 1 : -1) * rnd(9, 13); e.vy = rnd(7, 10); e.spin = rnd(-10, 10);
    e.vz = (e.vz || 0) + extraVz;
  }
  function hurt(e) {
    S.hearts--; S.invuln = INVULN_TIME; S.slow = 0.9; S.speed *= 0.7;
    S.combo = 0; hud.updateCombo(); S.shake = 0.7;
    knock(e, 0);
    hud.flashRed(); hud.updateHearts();                       // TODO visual: hit feedback (Phase 12)
    if (S.hearts <= 0) endGame(false);
  }
  function smash(e) {
    knock(e, 12); S.shake = Math.max(S.shake, 0.35);
    S.score += 30 * mult(); addCombo(1); hud.pop('SMASH! +' + 30 * mult());
  }
  function nearMiss() {
    S.closeCalls++; addCombo(1); S.score += 50 * mult(); hud.pop('CLOSE CALL! +' + 50 * mult());
  }
  function railHit(side) {
    if (railCd > 0) return;
    railCd = 0.35; S.vx = -side * 6; S.speed *= 0.88; S.shake = Math.max(S.shake, 0.45);
    if (S.combo > 0) { S.combo = 0; hud.updateCombo(); }
    sea.burstSparks(side * (RAIL_X - RAIL_THICK / 2), S.pz, side);
    hud.pop('CLANG!');
  }

  function updateEntities(dt, playing) {
    const entities = store.entities, time = S.time;
    for (let i = entities.length - 1; i >= 0; i--) {
      const e = entities[i], m = e.mesh;
      if (e.hit) {
        e.vy -= 25 * dt; e.life += dt;
        m.position.x += e.vx * dt; m.position.y += e.vy * dt; m.position.z += (e.vz || 0) * dt;
        m.rotation.z += e.spin * dt; m.rotation.x += e.spin * 0.5 * dt;
        if (e.life > 1.6) store.remove(i);
        continue;
      }
      if (e.vz) e.z += e.vz * dt;
      if (e.type === 'coin') {
        m.rotation.y += 5 * dt;
        if (playing && S.magnet > 0) {
          const dx = S.px - e.x, dz = S.pz - e.z, d = Math.hypot(dx, dz);
          if (d < 11 && d > 0.01) { const s = Math.min(d, 32 * dt); e.x += dx / d * s; e.z += dz / d * s; }
        }
      } else if (e.type === 'nitro' || e.type === 'magnet' || e.type === 'repair') {
        m.rotation.y += 2 * dt; m.position.y = Math.sin(time * 4 + e.z) * 0.15;
      }
      m.position.x = e.x; m.position.z = e.z;
      if (e.z < S.pz - 25) { store.remove(i); continue; }
      if (!playing) continue;

      if (e.type === 'car' || e.type === 'obstacle') {
        if (Math.abs(S.pz - e.z) < PLAYER_HD + e.hd + 0.3) {
          const gap = Math.abs(S.px - e.x) - PLAYER_HW - e.hw;
          if (gap < e.minGap) e.minGap = gap;
        } else if (e.z < S.pz && !e.scored) {
          e.scored = true;
          if (e.minGap > 0 && e.minGap < NEAR_GAP) nearMiss();
        }
      }

      if (!overlaps(e)) continue;
      if (e.type === 'coin') { S.coins++; addCombo(1); S.score += 10 * mult(); hud.updateCoins(); store.remove(i); }
      else if (e.type === 'nitro') { S.boost = BOOST_TIME; S.score += 100; hud.toast('NITRO!', 1000); hud.pop('Smash through traffic!'); store.remove(i); }
      else if (e.type === 'magnet') { S.magnet = MAGNET_TIME; hud.pop('MAGNET! \u{1F9F2}'); store.remove(i); }
      else if (e.type === 'repair') {
        if (S.hearts < S.maxHearts) { S.hearts++; hud.updateHearts(); hud.pop('+1 HEART \u2764\uFE0F'); }
        else { S.score += 50; hud.pop('+50'); }
        store.remove(i);
      }
      else if (S.boost > 0) smash(e);
      else if (S.invuln <= 0) hurt(e);
    }
  }

  // ---------- run flow ----------
  // Clears every run-scoped thing for the ACTIVE level (entities, scenery, boats, foam, sparks, confetti, weather, timers).
  function resetGame() {
    const level = levelManager.active;
    store.clear(); env.clearScenery(); sea.clearSea(); particles.clearConfetti();
    winT = 0; winWave = 0; railCd = 0; S.perfWarm = 0;
    Object.assign(S, {
      px: 0, pz: 0, vx: 0, steerIn: 0, speed: BASE_SPEED, time: 0,
      maxHearts: level.maxHealth, hearts: level.maxHealth,
      coins: 0, invuln: 0, boost: 0, magnet: 0, slow: 0, spawnZ: FIRST_OBSTACLE_Z,
      score: 0, combo: 0, comboT: 0, closeCalls: 0, shake: 0
    });
    shakeOff.set(0, 0, 0); camera.position.set(16, 17, -16); lookPos.set(0, 0, 8);   // no fly-back from the previous run
    input.reset();
    weather.reset();
    hud.reset();
  }

  // start() replays the current level; start(id) switches to level `id` first.
  function start(id) {
    if (!S.loaded || S.state === 'play') return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    loadActive(Number.isInteger(id) ? id : S.levelId);
    resetGame();
    S.state = 'play';
    hud.hideMenu(); hud.hideEnd(); hud.touchShow(true);
    hud.toast('GO!', 900);
  }

  function endGame(won) {
    S.state = won ? 'win' : 'over';
    const finalScore = Math.floor(S.score), isBest = finalScore > best;
    if (isBest) { best = finalScore; try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {} }
    hud.updateBest(best);
    if (won) { winT = 0; winWave = 0; particles.burstConfetti(90, env.finishH, levelLength()); hud.toast('\u{1F3C1} FINISH!', 2200); }
    hud.hideCombo(); hud.clearPowers();
    hud.setEnd(won ? 'DELIVERED! \u{1F3C1}' : 'GAME OVER',
      `Score: <b>${finalScore}</b>${isBest ? ' \u2014 new best! \u{1F389}' : ''}<br>Coins: ${S.coins} &nbsp; Close calls: ${S.closeCalls}<br>Best: ${best}`);
    hud.touchShow(false);
    const expected = won ? 'win' : 'over';
    setTimeout(() => { if (S.state === expected) hud.showEnd(); }, won ? 2800 : 700);
  }

  // ---------- player model ----------
  function buildPlayer() {
    const name = PLAYER_PREFERENCE.find(n => templates[n]);
    const t = templates[name];
    playerGroup.add(t.obj.clone());
    const fm = new THREE.ConeGeometry(0.17, 1.2, 8);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a1a, fog: false });
    flames = [-0.45, 0.45].map(sx => {
      const f = new THREE.Mesh(fm, flameMat);
      f.rotation.x = -Math.PI / 2; f.position.set(sx, 0.5, -t.hd - 0.6); f.visible = false;
      playerGroup.add(f); return f;
    });
  }

  function onModelsReady() {
    buildPlayer();
    env.placeFinishGate();
    S.loaded = true;
    hud.setReady();
  }

  function init() {
    loadActive(S.levelId);
    resetGame(); hud.updateBest(best); camera.position.set(16, 17, -16);
  }

  // ---------- per-frame update ----------
  function update(dt) {
    S.time += dt;
    const playing = S.state === 'play', L = levelLength();
    const dir = playing ? input.getDir() : 0;
    weather.update(dt);

    if (playing) {
      S.invuln = Math.max(0, S.invuln - dt); S.boost = Math.max(0, S.boost - dt);
      S.magnet = Math.max(0, S.magnet - dt); S.slow = Math.max(0, S.slow - dt);
      if (S.combo > 0) { S.comboT -= dt; if (S.comboT <= 0) { S.combo = 0; hud.updateCombo(); } }
      // auto-cruise follows the level ramp; W/Up = throttle, S/Down = brake (VehiclePhysics.js)
      const throttle = input.getThrottle(), brake = input.getBrake();
      const cruise = BASE_SPEED + (MAX_SPEED - BASE_SPEED) * clamp(S.pz / L, 0, 1);
      const tgt = targetSpeed({ cruise, throttle, brake, boost: S.boost > 0 ? BOOST_ADD : 0, slowMul: S.slow > 0 ? 0.55 : 1 });
      S.speed = stepSpeed(S.speed, tgt, dt, { throttle, brake, forced: S.slow > 0 });
      const st = stepSteer(S.steerIn, S.vx, dir, S.speed, dt, { steerSpeed: STEER_SPEED, rain: W.rain });   // screen-right = world -X
      S.steerIn = st.input; S.vx = st.vx;
      S.score += S.speed * dt * 0.4 * mult();
    } else if (S.state === 'menu') { S.speed = 0; S.vx = 0; S.steerIn = 0; }
    else { S.speed *= Math.exp(-2.5 * dt); S.vx *= Math.exp(-6 * dt); S.steerIn *= Math.exp(-6 * dt); }

    railCd = Math.max(0, railCd - dt);
    const onBridge = levelManager.onBridge(S.pz), lim = onBridge ? RAIL_LIMIT : MAX_X;
    S.px += S.vx * dt;
    if (Math.abs(S.px) >= lim) {
      const sd = Math.sign(S.px); S.px = sd * lim; S.vx = 0;
      if (onBridge && playing && Math.abs(-dir * STEER_SPEED) > 1) railHit(sd);   // leaning into the rail
    }
    S.pz += S.speed * dt;

    const win = S.state === 'win';
    if (win) {
      winT += dt;
      if (winWave < 3 && winT > 0.55 * (winWave + 1)) { winWave++; particles.burstConfetti(50, env.finishH, L); }
    }
    const hop = win && winT < 1.5 ? Math.abs(Math.sin(winT * 7)) * 0.5 * (1 - winT / 1.5) : 0;
    const spinT = Math.min(winT / 1.2, 1), spin = win ? (1 - Math.pow(1 - spinT, 3)) * Math.PI * 2 : 0;
    playerGroup.position.set(S.px, hop, S.pz);
    playerGroup.rotation.y = win ? spin : clamp(S.vx / Math.max(S.speed, 6) * (1.2 + 0.9 * W.rain), -0.55, 0.55);
    playerGroup.visible = S.invuln <= 0 || Math.floor(S.time * 14) % 2 === 0;
    flames.forEach(f => { f.visible = S.boost > 0; f.scale.set(1, 0.8 + Math.random() * 0.7, 1); });

    if (playing) {
      spawner.update();
      hud.setProgress(clamp(S.pz / L * 100, 0, 100));
    }
    updateEntities(dt, playing);
    if (playing && S.pz >= L) { hud.setProgress(100); endGame(true); }
    if (playing) hud.perFrame();

    env.updateGround();
    env.updateScenery();
    weather.updateFX(dt);
    sea.updateWater(); sea.updateBoats(dt); sea.updateFoam(dt); sea.updateSparks(dt);
    particles.updateConfetti(dt);

    sun.position.set(S.px + 14, 30, S.pz - 8);
    sun.target.position.set(S.px, 0, S.pz + 4);

    camera.position.sub(shakeOff); shakeOff.set(0, 0, 0);
    const k = 1 - Math.exp(-5 * dt);
    camera.position.x += (S.px + 16 - camera.position.x) * k;
    camera.position.y = 17;
    camera.position.z += (S.pz - 16 - camera.position.z) * k;
    lookPos.x += (S.px - lookPos.x) * k; lookPos.z += (S.pz + 8 - lookPos.z) * k;
    const sh = S.shake + (S.boost > 0 ? 0.08 : 0);
    if (sh > 0.01) { shakeOff.set((Math.random() - .5) * sh, (Math.random() - .5) * sh, (Math.random() - .5) * sh); camera.position.add(shakeOff); }
    S.shake *= Math.exp(-6 * dt);
    camera.lookAt(lookPos);
    const fov = engine.baseFov + (S.boost > 0 ? 9 : 0) + (win ? 5 : 0);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-6 * dt)); camera.updateProjectionMatrix(); }

    hud.setDirButtons(dir);
  }

  return { init, start, update, onModelsReady, resetGame, loadActive, getBest: () => best };
}
