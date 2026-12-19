// GameManager.js - rules of the game: player, collisions, run flow, per-frame update, camera.
// No DOM access: everything visual goes through the injected `hud`. Level data comes from the injected levelManager.
import {
  BASE_SPEED, MAX_SPEED, STEER_SPEED, BOOST_ADD, MAGNET_TIME, INVULN_TIME,
  COMBO_TIME, NEAR_GAP, FIRST_OBSTACLE_Z, BEST_KEY,
  RAIL_X, RAIL_THICK, MAX_X
} from '../config/GameConfig.js';
import { rnd, clamp } from '../utils.js';
import { templates, PLAYER_PREFERENCE } from '../ModelLibrary.js';
import { S, mult } from './GameState.js';
import {
  targetSpeed, stepSpeed, stepSteer, driftDrag, addNitro, stepNitro, DRIFT, NITRO,
  stepSpring, hitKnock, railLimit, rampHeight, clearsObstacle, stepVertical
} from './VehiclePhysics.js';
import { applyDamage, hitSpeedMul, hitKnockMul } from './vehicleTuning.js';
import { POWERUPS } from '../config/powerups.js'; /*7*/
import { applyPickup, tickPowers, absorbHit, boostAdd, trafficVz } from '../world/powerLogic.js';
import { createTracker } from '../campaign/MissionTracker.js'; /*7B*/
import { buildResults, claimInput, summaryLines } from '../campaign/MissionResults.js';
import { COIN_STREAK, onCoin, driftComboGain } from './comboLogic.js'; /*6C*/
import { endlessCruise, endlessRamp, endlessBonus } from '../world/endlessLogic.js'; /*11*/
import { timeTrialReward } from '../world/timeTrialLogic.js'; /*11.4*/

export function createGame({ engine, env, sea, weather, store, spawner, particles, input, hud, levelManager, vehicles, rewards, achievements, challenges, endlessStore, timeTrialStore }) {
  const { scene, camera, sun, headlight } = engine;
  const W = weather.W;

  let best = 0;
  try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) {}
  let railCd = 0, winT = 0, winWave = 0, flames = [], skidAcc = 0, effectAcc = 0, lastBiome = null;

  const playerGroup = vehicles.group;                         // the vehicle manager owns the car model, flames and group
  playerGroup.add(headlight, headlight.target);
  scene.add(playerGroup);
  // shield bubble: one shared sphere, scaled to the car's hitbox each frame
  const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x38d6b3, transparent: true, opacity: 0.28, depthWrite: false, fog: false }));
  shieldMesh.visible = false; shieldMesh.position.y = 0.8; playerGroup.add(shieldMesh);

  const lookPos = new THREE.Vector3(0, 0, 8);
  const shakeOff = new THREE.Vector3();

  const levelLength = () => (levelManager.active ? levelManager.active.length : 0);
  const isEndless = () => !!(levelManager.active && levelManager.active.endless);   // Phase 11: no finish line, difficulty from distance
  const isTimeTrial = () => !!(levelManager.active && levelManager.active.timeTrial); // Phase 11.4: timed route with a saved personal best
  const tracker = createTracker();                            // per-run mission counters (7.6)
  let runToken = 0, lastResults = null;                       // RewardManager claim token + last results object (7.8)

  function addCombo(n = 1) { S.combo += n; S.comboT = COMBO_TIME; tracker.combo(S.combo); hud.updateCombo(); }
  function cameraImpulse(amount) {
    const reduced = !!(S.prefs && S.prefs.reduceMotion);
    S.shake = Math.max(S.shake, amount * (reduced ? 0.22 : 1));
  }

  // ---------- level loading ----------
  function loadActive(id) {
    const level = levelManager.load(id) || levelManager.load(1);
    S.levelId = level.id;
    env.loadLevel(level);
    sea.loadLevel(level);
    hud.buildRoute(weather.BIOMES, level);
    return level;
  }

  // ---------- drift ----------
  // Ends the current handbrake slide. Long enough slides pay score and extend the combo.
  function endDrift() {
    if (S.driftRun >= DRIFT.minRun) {
      const pts = Math.round(S.driftRun * DRIFT.scorePerMetre * mult());
      S.score += pts; addCombo(driftComboGain(S.driftRun)); hud.pop('DRIFT +' + pts);
    }
    S.driftTotal += S.driftRun; tracker.drift(S.driftRun);
    S.driftRun = 0; S.drifting = false;
  }

  // ---------- collisions ----------
  const overlaps = e => Math.abs(S.px - e.x) < S.hw + e.hw && Math.abs(S.pz - e.z) < S.hd + e.hd;

  function knock(e, extraVz) {
    e.hit = true; e.life = 0; e.vx = (e.x >= S.px ? 1 : -1) * rnd(9, 13); e.vy = rnd(7, 10); e.spin = rnd(-10, 10);
    e.vz = (e.vz || 0) + extraVz;
  }
  function hurt(e) {
    if (absorbHit(S)) { tracker.shield(); knock(e, 0); S.invuln = 1; cameraImpulse(0.3); particles.emitSmoke(S.px, S.py + 0.45, S.pz, 0.8); hud.pop('SHIELD BLOCKED!'); hud.floatPopup('SHIELD', 'pickup', S.px); return; }   // shield: absorbs one hit, then pops
    if (S.drifting) endDrift();
    const dm = applyDamage(S.dmg || 0, vehicles.tuning.durability); S.dmg = dm.acc; S.hearts = Math.max(0, S.hearts - dm.lost); tracker.hit(dm.lost); S.coinStreak = 0;   // durability scales damage
    S.invuln = INVULN_TIME; S.hitSlow = 0.9; S.speed *= hitSpeedMul(vehicles.tuning.durability);
    S.vx = hitKnock(S.px, e.x, S.speed) * hitKnockMul(vehicles.tuning.durability);                      // shove sideways, away from what we hit
    S.combo = 0; hud.updateCombo(); cameraImpulse(0.7);
    knock(e, 0);
    particles.emitSmoke(S.px, S.py + 0.55, S.pz, 1.8);
    hud.flashRed(); hud.updateHearts(); hud.floatPopup('HIT', 'danger', S.px); // Phase 12: silent collision feedback
    if (S.hearts <= 0) endGame(false);
  }
  function smash(e) {
    knock(e, 12); cameraImpulse(0.35); particles.emitDust(e.x, 0.35, e.z, 1.2);
    S.score += 30 * mult(); addCombo(1); hud.pop('SMASH! +' + 30 * mult()); hud.floatPopup('+' + (30 * mult()), 'score', e.x);
  }
  function nearMiss() {
    S.closeCalls++; tracker.closeCall(); addCombo(1); S.score += 50 * mult(); hud.pop('CLOSE CALL! +' + 50 * mult()); hud.floatPopup('+' + (50 * mult()), 'score', S.px);
    S.nitro = addNitro(S.nitro, NITRO.closeCallFill);
  }
  function railHit(side) {
    if (railCd > 0) return;
    railCd = 0.35; S.vx = -side * 6; S.speed *= 0.88; cameraImpulse(0.45); particles.emitSmoke(S.px, S.py + 0.25, S.pz, 1.2);
    if (S.combo > 0) { S.combo = 0; hud.updateCombo(); }
    if (S.drifting) endDrift();
    sea.burstSparks(side * (RAIL_X - RAIL_THICK / 2), S.pz, side);
    hud.pop('CLANG!'); hud.floatPopup('RAIL HIT', 'danger', S.px);
  }

  // ---------- power-ups (table: config/powerups.js, rules: world/powerLogic.js) ----------
  function collectPower(e) {
    const def = POWERUPS[e.type];
    if (!def) return;
    const r = applyPickup(S, e.type, { baseMax: levelManager.active ? levelManager.active.maxHealth : S.maxHearts });
    S.score += r.score;
    if (def.meter) S.nitro = addNitro(S.nitro, def.meter);
    if (r.hearts) hud.updateHearts();
    if (def.toast) hud.toast(def.toast, 1000);
    hud.pop(r.note);
    if (r.score) hud.floatPopup('+' + r.score, 'score', S.px);
    hud.floatPopup(def.name || r.note || 'PICKUP', 'pickup', S.px);
  }

  function collectCoin() {
    S.coins++; tracker.coin(); addCombo(1); S.score += 10 * mult(); hud.updateCoins();
    hud.floatPopup('+1 COIN', 'coin', S.px); hud.floatPopup('+' + Math.round(10 * mult()), 'score', S.px);
    const c = onCoin(S.coinStreak); S.coinStreak = c.streak; S.coinStreakT = COIN_STREAK.window;
    if (c.bonus) { S.score += c.bonus; hud.pop('COIN STREAK x' + c.streak + ' +' + c.bonus); }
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
      if (e.vz) e.z += (e.type === 'car' ? trafficVz(e.vz, S.speed, S.slowK) : e.vz) * dt;   // slow-mo only changes moving traffic
      if (e.type === 'coin') {
        m.rotation.y += 5 * dt;
        if (playing && S.magnet > 0) {
          const dx = S.px - e.x, dz = S.pz - e.z, d = Math.hypot(dx, dz);
          if (d < 11 && d > 0.01) { const s = Math.min(d, 32 * dt); e.x += dx / d * s; e.z += dz / d * s; }
        }
      } else if (POWERUPS[e.type]) {
        m.rotation.y += 2 * dt; m.position.y = Math.sin(time * 4 + e.z) * 0.15;
      }
      m.position.x = e.x; m.position.z = e.z;
      if (e.z < S.pz - 25) { store.remove(i); continue; }
      if (!playing) continue;

      if (e.type === 'car' || e.type === 'obstacle') {
        if (Math.abs(S.pz - e.z) < S.hd + e.hd + 0.3) {
          if (e.type === 'obstacle' && clearsObstacle(S.py, e.h)) e.scored = true;   // jumped over: not a close call
          else { const gap = Math.abs(S.px - e.x) - S.hw - e.hw; if (gap < e.minGap) e.minGap = gap; }
        } else if (e.z < S.pz && !e.scored) {
          e.scored = true;
          if (e.minGap > 0 && e.minGap < NEAR_GAP) nearMiss();
        }
      }

      if (e.type === 'ramp' || !overlaps(e)) continue;
      if (e.type === 'obstacle' && clearsObstacle(S.py, e.h)) {                   // airborne and high enough
        if (!e.jumped) { e.jumped = true; S.score += 25 * mult(); hud.pop('JUMPED! +' + 25 * mult()); }
        continue;
      }
      if (e.type === 'coin') { collectCoin(); store.remove(i); }
      else if (POWERUPS[e.type]) { collectPower(e); store.remove(i); }
      else if (S.boost > 0) smash(e);
      else if (S.invuln <= 0) hurt(e);
    }
  }

  // ---------- run flow ----------
  function resetGame() {
    const level = levelManager.active;
    store.clear(); env.clearScenery(); sea.clearSea(); particles.clearConfetti(); particles.clearSkids(); particles.clearEffects(); hud.clearFloaters(); tracker.start();
    skidAcc = 0; effectAcc = 0; winT = 0; winWave = 0; railCd = 0; S.perfWarm = 0; S.dmg = 0;
    Object.assign(S, {
      px: 0, pz: 0, vx: 0, steerIn: 0, speed: BASE_SPEED, time: 0,
      maxHearts: level.maxHealth, hearts: level.maxHealth,
      coins: 0, invuln: 0, boost: 0, nitro: NITRO.start, magnet: 0, hitSlow: 0, mega: 0, shield: 0, slowmo: 0, slowK: 0, spawnZ: FIRST_OBSTACLE_Z,
      py: 0, vy: 0, grounded: true, slope: 0, airT: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, susp: 0, suspV: 0,
      drifting: false, driftRun: 0, driftTotal: 0,
      score: 0, combo: 0, comboT: 0, closeCalls: 0, shake: 0, coinStreak: 0, coinStreakT: 0
    });
    shakeOff.set(0, 0, 0); camera.position.set(16, 17, -16); lookPos.set(0, 0, 8);
    input.reset(); hud.cancelSequence();
    weather.reset(); lastBiome = weather.wx.curBiome;
    hud.reset(); hud.setMode(isTimeTrial() ? 'timeTrial' : isEndless() ? 'endless' : 'campaign'); hud.updateTimeTrialTime(0);
  }

  function start(id) {
    if (!S.loaded || S.state === 'play' || S.state === 'ready') return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    loadActive(Number.isInteger(id) ? id : S.levelId);
    resetGame();
    S.state = 'ready'; lastResults = null; runToken = rewards && !isTimeTrial() ? rewards.startRun(S.levelId) : 0; // time trial uses its own finish payout
    hud.setMode(isTimeTrial() ? 'timeTrial' : isEndless() ? 'endless' : 'campaign');
    hud.hideMenu(); hud.hideEnd(); hud.touchShow(false);
    hud.startSequence(isTimeTrial() ? 'TIME TRIAL' : isEndless() ? 'ENDLESS DRIVE' : 'DELIVERY', () => {
      if (S.state !== 'ready') return;
      S.state = 'play'; hud.touchShow(true);
    });
  }

  function endGame(won) {
    if (S.state !== 'play') return;                            // a hit and the finish in the same frame must not end the run twice
    if (S.drifting) endDrift();
    tracker.stop();
    S.state = won ? 'win' : 'over';
    const timeTrial = isTimeTrial();
    const finalScore = Math.floor(S.score), isBest = !isEndless() && !timeTrial && finalScore > best; // each specialist mode has its own record
    if (isBest) { best = finalScore; try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {} }
    hud.updateBest(best);
    const res = buildResults({ level: levelManager.active, won, stats: tracker.snapshot(), score: finalScore, reason: won ? 'finished' : 'destroyed' });
    res.bestScore = best; res.newBest = isBest;
    if (timeTrial) {
      const elapsed = res.time;
      if (won) {
        const roadCoins = Math.max(0, Math.floor(res.coins));   // fix12: 1:1 like the campaign
        if (false) rewards.earn(0);   // fix12: paid below, after the record is known
        const record = timeTrialStore ? timeTrialStore.record(elapsed) : { newBestTime: false, bestTime: 0 };
        const reward = record.newBestTime ? timeTrialReward(elapsed) : Math.min(25, timeTrialReward(elapsed));   // fix12: full tier only for a new personal best (no farming)
        if (rewards) rewards.earn(roadCoins + reward);
        hud.updateTimeTrialBest(record.bestTime);
        res.payout = { coins: roadCoins + reward, xp: 0, parts: [{ label: 'Coins collected', coins: roadCoins }, { label: 'Time reward', coins: reward }] };
        res.timeTrial = { time: elapsed, bestTime: record.bestTime, newBestTime: record.newBestTime, reward };
      } else {
        res.payout = null;
        res.timeTrial = { time: elapsed, bestTime: timeTrialStore ? timeTrialStore.getBest() : 0, newBestTime: false, reward: 0 };
      }
      runToken = 0;
    } else {
      res.payout = rewards && runToken ? rewards.claim(runToken, claimInput(res)) : null; // pays exactly once per token
      runToken = 0;
    }
    lastResults = res;
    if (isEndless()) {                                         // Phase 11: distance bonus + own bests
      const dist = Math.floor(S.pz), bonus = endlessBonus(dist);
      if (bonus > 0 && rewards) { rewards.earn(bonus); if (res.payout) { res.payout.coins += bonus; res.payout.parts.push({ label: 'Distance bonus', coins: bonus }); } }
      res.endless = { distance: dist, bonus, records: endlessStore ? endlessStore.record({ score: finalScore, distance: dist }) : null };   // record() also saves
    }
    if (achievements || challenges) {                          // Phase 10: after rewards.claim(), so progress already knows the mission is done
      const lv = levelManager.active, snap = tracker.snapshot();
      const run = { ...res, boostTime: snap.boostTime, hearts: S.hearts, maxHearts: S.maxHearts, length: lv.length, levelId: lv.id, biomes: lv.segments.map(s => s.biome) };
      const a = achievements && !timeTrial ? achievements.recordRun(run) : { unlocked: [] }, c = challenges ? challenges.recordRun(run) : { completed: [] };
      res.unlocked = a.unlocked; res.challengesDone = c.completed;   // available to the result screen
    }
    if (won) { winT = 0; winWave = 0; particles.burstConfetti(90, env.finishH, levelLength()); hud.toast(timeTrial ? 'TIME TRIAL COMPLETE!' : 'FINISH!', 2200); }
    hud.hideCombo(); hud.clearPowers();
    hud.setEnd(won ? 'DELIVERED! \u{1F3C1}' : 'GAME OVER', summaryLines(res).join('<br>') + (isBest ? '<br>New best score!' : ''));
    hud.touchShow(false);
    const expected = won ? 'win' : 'over';
    setTimeout(() => { if (S.state === expected) hud.showEnd(); }, won ? 2800 : 700);
  }

  // ---------- player model ----------
  function buildPlayer() {
    vehicles.equipSelected();                                  // model, hitbox (S.hw/S.hd), flames, headlight, tuning
  }

  function onModelsReady() {
    buildPlayer();
    env.placeFinishGate();
    if (timeTrialStore) hud.updateTimeTrialBest(timeTrialStore.getBest());
    S.loaded = true;
    hud.setReady();
  }

  function init() {
    loadActive(S.levelId);
    resetGame(); hud.updateBest(best); camera.position.set(16, 17, -16);
  }

  // ---------- vertical axis ----------
  // Highest ramp surface under the car (null-safe: no ramp = flat ground).
  function groundAt() {
    let gy = 0, slope = 0;
    for (const e of store.entities) {
      if (e.type !== 'ramp') continue;
      const h = rampHeight(e.x, e.z, e.hw, e.hd, e.h, S.px, S.pz);
      if (h !== null && h > gy) { gy = h; slope = e.h / (2 * e.hd); }
    }
    return { gy, slope };
  }
  function onLand(impact) {
    const t = S.airT, hard = Math.min(impact, 14);
    S.airT = 0; S.suspV = -hard * 0.12; S.pitchV += hard * 0.05;       // suspension compresses, nose dips
    cameraImpulse(Math.min(0.5, impact * 0.03));
    particles.emitDust(S.px, 0.18, S.pz - S.hd * 0.5, Math.min(1.8, impact / 7));
    if (S.state === 'play' && t >= 0.45) {
      const pts = Math.round(t * 100 * mult());
      S.score += pts; addCombo(1); S.nitro = addNitro(S.nitro, 10); hud.pop('AIR ' + t.toFixed(1) + 's +' + pts);
    }
  }

  // ---------- per-frame update ----------
  function update(dt) {
    S.time += dt;
    const playing = S.state === 'play', L = levelLength();
    const dir = playing ? input.getDir() : 0;
    let throttle = false, brake = false;
    weather.update(dt);
    if (playing) {
      const biomeNow = weather.wx.curBiome;
      if (lastBiome && biomeNow && biomeNow !== lastBiome && weather.BIOMES[biomeNow]) { /* fix12 banner */ }   // WeatherSystem already announces the biome
      lastBiome = biomeNow || lastBiome;
    }

    if (playing) {
      S.invuln = Math.max(0, S.invuln - dt);
      tickPowers(S, dt); S.slowK += ((S.slowmo > 0 ? 1 : 0) - S.slowK) * (1 - Math.exp(-4 * dt));
      S.magnet = Math.max(0, S.magnet - dt); S.hitSlow = Math.max(0, S.hitSlow - dt);
      if (S.combo > 0) { S.comboT -= dt; if (S.comboT <= 0) { S.combo = 0; hud.updateCombo(); } }
      S.coinStreakT = Math.max(0, S.coinStreakT - dt); if (S.coinStreakT === 0) S.coinStreak = 0;
      tracker.tick(dt);                                       // only advances during live play, so the Time Trial clock freezes on pause
      if (isTimeTrial()) hud.updateTimeTrialTime(tracker.snapshot().time);

      // nitro: Shift / NITRO button burns the meter; S.boost is the boost timer (also set by pickups)
      const nt = stepNitro(S.nitro, S.boost, input.getNitro(), dt);
      S.nitro = nt.meter; S.boost = nt.boost;
      if (S.boost > 0) tracker.boost(dt);

      // handbrake: grip loss only on the ground above DRIFT.minSpeed; it is a scoring "slide" once the car moves sideways
      const air = !S.grounded;
      const slide = !air && input.getHandbrake() && S.speed >= DRIFT.minSpeed;
      const sliding = slide && Math.abs(S.vx) >= DRIFT.minLateral;

      throttle = input.getThrottle(); brake = input.getBrake();
      if (air) {
        // airborne: no traction, speed is kept
      } else if (sliding) {
        S.speed = driftDrag(S.speed, dt);                      // sliding scrubs speed instead of re-accelerating
      } else {
        const cruise = isEndless() ? endlessCruise(S.pz) : BASE_SPEED + (MAX_SPEED - BASE_SPEED) * clamp(S.pz / L, 0, 1);
        const tgt = targetSpeed({ cruise, throttle, brake, boost: boostAdd(S), slowMul: S.hitSlow > 0 ? 0.55 : 1 }, vehicles.tuning.phys);
        S.speed = stepSpeed(S.speed, tgt, dt, { throttle, brake, forced: S.hitSlow > 0 }, vehicles.tuning.phys);
      }
      const st = stepSteer(S.steerIn, S.vx, dir, S.speed, dt, { steerSpeed: vehicles.tuning.steerSpeed * ((S.prefs && S.prefs.steer) || 1), rain: W.rain, drift: slide, sens: air ? 0.3 : 1 });   // screen-right = world -X
      S.steerIn = st.input; S.vx = st.vx;

      if (sliding) {
        S.drifting = true; S.driftRun += S.speed * dt;
        S.nitro = addNitro(S.nitro, DRIFT.nitroPerSec * dt);
      } else if (S.drifting) endDrift();

      // skid marks from the rear wheels while sliding or braking hard on the ground
      if (!air && (sliding || (brake && S.speed > 16))) {
        skidAcc += S.speed * dt;
        const yaw = playerGroup.rotation.y, c = Math.cos(yaw), sn = Math.sin(yaw), oz = -S.hd * 0.6;
        while (skidAcc >= 0.7) {
          skidAcc -= 0.7;
          [-0.7, 0.7].forEach(ox => particles.emitSkid(S.px + ox * c + oz * sn, S.pz - ox * sn + oz * c, yaw));
        }
      } else skidAcc = 0;

      // Phase 12: emit bounded, recycled trail particles at a low fixed cadence.
      if (!air && (S.drifting || S.boost > 0 || (brake && S.speed > 16))) {
        effectAcc += dt;
        while (effectAcc >= 0.055) {
          effectAcc -= 0.055;
          const rearZ = S.pz - S.hd * 0.72;
          if (S.drifting) {
            particles.emitDust(S.px - S.hw * 0.55, 0.12, rearZ, 1.1);
            particles.emitDust(S.px + S.hw * 0.55, 0.12, rearZ, 1.1);
          }
          if (brake && S.speed > 16) particles.emitSmoke(S.px, 0.22, rearZ, 0.7);
          if (S.boost > 0) {
            particles.emitNitro(S.px - S.hw * 0.35, 0.22 + S.py, rearZ, 1.0);
            particles.emitNitro(S.px + S.hw * 0.35, 0.22 + S.py, rearZ, 1.0);
          }
        }
      } else effectAcc = 0;

      S.score += S.speed * dt * 0.4 * mult();
    } else if (S.state === 'menu' || S.state === 'ready') { S.speed = 0; S.vx = 0; S.steerIn = 0; }
    else { S.speed *= Math.exp(-2.5 * dt); S.vx *= Math.exp(-6 * dt); S.steerIn *= Math.exp(-6 * dt); }

    railCd = Math.max(0, railCd - dt);
    const onBridge = levelManager.onBridge(S.pz), lim = onBridge ? railLimit(S.hw, RAIL_X, RAIL_THICK) : MAX_X;
    S.px += S.vx * dt;
    if (Math.abs(S.px) >= lim) {
      const sd = Math.sign(S.px); S.px = sd * lim; S.vx = 0;
      if (onBridge && playing && Math.abs(-dir * STEER_SPEED) > 1) railHit(sd);   // leaning into the rail
    }
    S.pz += S.speed * dt;

    // vertical: follow ramps, launch off the top, land
    const g = groundAt();
    if (g.gy > 0) S.slope = g.slope; else if (S.grounded && S.py < 0.1) S.slope = 0;
    const wasGrounded = S.grounded, v = stepVertical(S.py, S.vy, S.grounded, g.gy, S.slope, S.speed, dt);
    S.py = v.py; S.vy = v.vy; S.grounded = v.grounded;
    if (wasGrounded && !v.grounded) S.airT = 0;
    if (!v.grounded) S.airT += dt;
    if (v.landed) onLand(v.impact);

    // visual suspension: pitch (nose), roll (lean), bounce - springs chase targets from the car's state
    const air2 = !S.grounded;
    let pitchT;
    if (air2) pitchT = -Math.atan2(S.vy, Math.max(S.speed, 6));                    // nose follows the flight path
    else if (S.slope > 0 && S.py > 0.05) pitchT = -Math.atan(S.slope);            // climbing a ramp
    else pitchT = (brake ? 0.06 : 0) - (throttle ? 0.04 : 0) - (S.boost > 0 ? 0.03 : 0);
    const rollT = clamp(S.vx * 0.014, -0.16, 0.16) * (S.drifting ? 1.6 : 1) * (air2 ? 0.5 : 1);
    const sp = stepSpring(S.pitch, S.pitchV, clamp(pitchT, -0.6, 0.6), dt); S.pitch = clamp(sp.pos, -0.7, 0.7); S.pitchV = sp.vel;
    const sr = stepSpring(S.roll, S.rollV, rollT, dt); S.roll = clamp(sr.pos, -0.5, 0.5); S.rollV = sr.vel;
    const ss = stepSpring(S.susp, S.suspV, 0, dt); S.susp = ss.pos; S.suspV = ss.vel;

    const win = S.state === 'win';
    if (win) {
      winT += dt;
      if (winWave < 3 && winT > 0.55 * (winWave + 1)) { winWave++; particles.burstConfetti(50, env.finishH, L); }
    }
    const hop = win && winT < 1.5 ? Math.abs(Math.sin(winT * 7)) * 0.5 * (1 - winT / 1.5) : 0;
    const spinT = Math.min(winT / 1.2, 1), spin = win ? (1 - Math.pow(1 - spinT, 3)) * Math.PI * 2 : 0;
    // while sliding the body yaws further into the slide so the drift is readable
    const yawK = (1.2 + 0.9 * W.rain) * (S.drifting ? 1.8 : 1);
    playerGroup.position.set(S.px, hop + S.py + clamp(S.susp, -0.3, 0.15), S.pz);
    playerGroup.rotation.set(S.pitch, win ? spin : clamp(S.vx / Math.max(S.speed, 6) * yawK, -0.8, 0.8), S.roll);
    playerGroup.visible = S.invuln <= 0 || Math.floor(S.time * 14) % 2 === 0;
    vehicles.updateFlames(S.boost > 0);
    shieldMesh.visible = S.shield > 0 && (S.shield > 2 || Math.floor(S.time * 8) % 2 === 0);   // blinks in the last 2 s
    if (shieldMesh.visible) shieldMesh.scale.set(S.hw * 1.7, 1.0, S.hd * 1.45);

    if (playing) {
      spawner.update();
      hud.setProgress(isEndless() ? endlessRamp(S.pz) * 100 : clamp(S.pz / L * 100, 0, 100));
    }
    updateEntities(dt, playing);
    if (playing && !isEndless() && S.pz >= L) { hud.setProgress(100); endGame(true); }
    if (playing) { hud.setWet(W.rain > 0.4); hud.perFrame(); }

    env.updateGround();
    env.updateScenery();
    weather.updateFX(dt);
    sea.updateWater(); sea.updateBoats(dt); sea.updateFoam(dt); sea.updateSparks(dt);
    particles.updateConfetti(dt); particles.updateSkids(dt); particles.updateEffects(dt);

    sun.position.set(S.px + 14, 30, S.pz - 8);
    sun.target.position.set(S.px, 0, S.pz + 4);

    // camera: follows the car, rises a little with jumps, widens with speed
    camera.position.sub(shakeOff); shakeOff.set(0, 0, 0);
    const k = 1 - Math.exp(-5 * ((S.prefs && S.prefs.cam) || 1) * dt);
    camera.position.x += (S.px + 16 - camera.position.x) * k;
    camera.position.y += (17 + S.py * 0.5 - camera.position.y) * k;
    camera.position.z += (S.pz - 16 - camera.position.z) * k;
    lookPos.x += (S.px - lookPos.x) * k; lookPos.z += (S.pz + 8 - lookPos.z) * k;
    lookPos.y += (S.py * 0.6 - lookPos.y) * k;
    const sh = S.shake + (S.boost > 0 && !(S.prefs && S.prefs.reduceMotion) ? 0.08 : 0);
    if (sh > 0.01) { shakeOff.set((Math.random() - .5) * sh, (Math.random() - .5) * sh, (Math.random() - .5) * sh); camera.position.add(shakeOff); }
    S.shake *= Math.exp(-6 * dt);
    camera.lookAt(lookPos);
    const fov = engine.baseFov + (S.boost > 0 ? 9 : 0) + (win ? 5 : 0) + clamp((S.speed - BASE_SPEED) * 0.2, 0, 3);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-6 * dt)); camera.updateProjectionMatrix(); }

    hud.setDirButtons(dir);
  }

  return { init, start, update, onModelsReady, resetGame, loadActive, getBest: () => best, getResults: () => lastResults,
    givePower: id => { if (!POWERUPS[id]) return null; collectPower({ type: id }); return { boost: +S.boost.toFixed(1), mega: +S.mega.toFixed(1), shield: +S.shield.toFixed(1), slowmo: +S.slowmo.toFixed(1), magnet: +S.magnet.toFixed(1), hearts: S.hearts, maxHearts: S.maxHearts }; } };
}

