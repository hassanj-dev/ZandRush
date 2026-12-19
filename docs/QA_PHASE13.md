# Phase 13 QA record

This record distinguishes checks actually run against the supplied text snapshot from checks that still require the original browser project and its model assets.

## Automated checks

| Check | Status | Evidence / notes |
|---|---|---|
| Full Node test suite | **Tested — PASS** | `npm test` exited 0; 25 test groups reported zero failures, including motion, particle-budget and entity-store tests. |
| JavaScript module syntax | **Tested — PASS** | `node --check` passed for every `.js`, `.mjs` and `.cjs` file under `src/` and `tools/`. |
| Silent-game source scan | **Tested — PASS** | The only match was the permitted one-time `localStorage.removeItem('desertRacerMute')` cleanup in `src/main.js`. |
| Particle budgets | **Constants checked only** | The tests confirm the declared caps; they do not prove runtime behaviour. 500 bounded particles in `ParticleSystem` (180 confetti, 160 skids, 56 dust, 40 smoke, 64 nitro); 260 wake-foam meshes, 32 rail sparks, and up to 900 rain segments with quality-tier draw limits. |
| Entity registry cleanup | **Unit-tested with fake meshes** | `EntityStore.clear()` and `remove()` are checked to detach all meshes and leave shared geometry/material ownership untouched. |
| Restart cleanup path | **Code reviewed; browser unverified** | `GameManager.resetGame()` clears entities, scenery, sea boats/foam/sparks, confetti, skids, pooled effects, floating popups and mission sequence timers. Repeated in-browser WebGL restarts still need testing. |
| Shared resource ownership | **Code reviewed; WebGL unverified** | Pooled systems reuse geometries/materials; wake foam now shares 12 opacity-step materials rather than creating one material per foam mesh. Vehicle swaps dispose cloned vehicle materials only. |
| Quality-gated shadows | **Implemented; WebGL unverified** | Renderer shadow-map pass and sun shadow casting both follow the active quality tier. |

| Mission sequence / biome banner (DOM) | **Tested — PASS** (`npm run test:dom`, needs jsdom) | Countdown, restart-cancel, win vs fail overlay, banner, reduce-motion flash. Not a real-browser visual check. |

## Manual browser/device checks

| Check | Status | Required action |
|---|---|---|
| Start game from menu; no red console errors | Not tested | Run the server from the original project and check DevTools. |
| Play and finish each of the five campaign levels | Not tested | Confirm biomes, transition banner, bridges, finish sequence and result screen. |
| Endless Drive and Time Trial | Not tested | Confirm each mode starts, updates and exits correctly. |
| Portrait layout | Not tested | Test on a narrow portrait viewport and a real phone. |
| Landscape layout | Not tested | Test on desktop and landscape mobile. |
| Touch steering and action buttons | Not tested | Confirm action-pad taps do not also steer the vehicle. |
| Refresh persistence | Not tested in a browser | Verify settings, coins, unlocks and best records survive reload using real localStorage. Automated storage tests use an injected test store. |
| Missing optional models | Only the vehicle fallback has an automated test; scenery/boat/bridge/ramp fallbacks are code-only and browser not tested | Temporarily remove optional scenery/boat/bridge/ramp GLBs in a copy and confirm the fallback scene remains playable. Keep required car/cone models present. |
| Repeated restart leak check | Not tested in a browser | Repeat mission start/finish/retry cycles and inspect scene/entity counts and memory trends. |
| Reduce-motion behavior | Automated logic + live System-preference change test passed; visual test not done | Test System / On / Off; confirm no shake, FOV punch, or red collision flash when enabled. |
| Vibration | Automated logic covered; device test not done | Confirm default is Off; enable it on a supported phone and confirm it remains silent while disabled. |

## Missing source material

The uploaded notes reference a separate "Part 15" QA checklist, but that checklist was not present in the supplied files. The table above is a local Phase 13 checklist built only from the supplied Phase 13 requirements and the available code snapshot. Final validation for this handoff: 515 individual `PASS` assertion lines were emitted by the full Node test run; no suite reported a failing assertion. Replace or extend it when the original Part 15 checklist is available.

The test run intentionally logs a duplicate-level validation warning and simulated achievement/challenge callback failures from negative-path tests. These are expected test fixtures; all 25 test scripts exit successfully. They are not evidence of a failing assertion.
