// GameLoop.js - requestAnimationFrame loop + auto quality step-down.
import { S } from './GameState.js';

export function createGameLoop({ engine, game, hud }) {
  const clock = new THREE.Clock();
  let perfT = 0, perfN = 0;

  // If the average fps over 2 s drops under 42, step quality down one level (never back up).
  function perfSample(raw) {
    if (S.state !== 'play' || engine.qLocked || raw > 0.5) { perfT = perfN = 0; return; }
    S.perfWarm += raw;
    if (S.perfWarm < 3) return;
    perfT += raw; perfN++;
    if (perfT >= 2) {
      const fps = perfN / perfT; perfT = perfN = 0;
      if (fps < 42 && engine.qLevel > 0) {
        engine.applyQuality(engine.qLevel - 1);
        S.perfWarm = 1.5;
        hud.toast('\u2699\uFE0F Quality: ' + engine.Q.name, 1000);
      }
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    const raw = clock.getDelta();
    perfSample(raw);
    game.update(Math.min(raw, 0.033));
    engine.renderer.render(engine.scene, engine.camera);
  }

  return { start: frame };
}

