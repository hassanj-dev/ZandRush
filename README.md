# Zandrush

**Zandrush: Desert Delivery Rush** – race the cargo through desert, jungle and sea.

A browser-based 3D driving game built with Three.js r128 and native JavaScript ES modules. It uses no build step.

## Run locally

From the project root, start the static server:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000> in a modern browser. Do not open `index.html` with `file://`: native ES modules require a local HTTP server. The Three.js and GLTFLoader scripts are loaded from a CDN, so an internet connection is required for those scripts.

## Controls

- **A / D** or **Left / Right:** steer
- **W / Up:** accelerate
- **S / Down:** brake
- **Space:** handbrake drift
- **Shift:** nitro
- **Esc:** pause

Touch controls are available on touch devices and can be enabled or disabled in Settings.

## Implemented features in this source snapshot

- Five campaign missions with data-driven biomes, sea bridges, finish gates, weather rules and star goals.
- Vehicle selection, vehicle tuning, paint/wheel/trail cosmetics, power-ups, drift/near-miss combos and mission results.
- Endless Drive and Time Trial modes, achievements and daily challenges.
- Mission countdown, mission-finish presentation, biome transition banner and floating HUD feedback.
- Optional vibration, disabled by default, with browser-support checks and bounded pulse duration.
- Reduce-motion support for UI animation, camera shake, field-of-view punches and collision flashes.
- Bounded pools for confetti, skid marks, dust, smoke, nitro, wake foam and rail sparks; quality-tiered rain and shadows.
- Saved progression and settings with migration and corrupt-save handling.

These are source-level feature descriptions. See `docs/QA_PHASE13.md` for the exact verification status; a listed feature is not automatically a claim of browser playtesting.

## Automated checks

Run the complete Node test suite with:

```bash
npm test
```

The suite covers save/progression logic, levels, missions, achievements, vehicles, settings, motion preferences, particle budgets, UI logic, world logic and entity-store cleanup.

## Not completed or not verified

- Browser playtesting on the original project, including the first-load/model-load sequence, has not been completed as part of this source-snapshot handoff.
- Portrait and landscape layout, touch interaction, refresh persistence in a real browser, and full game restarts with live WebGL entities still need manual testing.
- All levels and all missing optional GLB combinations need a browser run with the actual `models/` directory.
- The detailed Part 15 QA checklist was not included in the supplied project notes. `docs/QA_PHASE13.md` therefore records the available automated checks and the manual checks inferred from the Phase 13 task list; it is not represented as the missing original Part 15 checklist.
- Model binaries are external project assets and are not included in the text-only source snapshot used to prepare this handoff. Apply the patch to the original repository so its `models/` directory remains intact.
