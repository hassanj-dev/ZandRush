# Zandrush / Desert Delivery — Phase 0 Audit

**Audit date:** 2026-12-20  
**Audit basis:** the user-supplied text snapshot `Pasted text(1).txt` and master instructions `Pasted text (2)(1).txt`.  
**Scope:** project structure and all 112 extracted text files, including the 99 JavaScript modules under `src/`, HTML/CSS, config, game systems, UI, world systems, package scripts, README, and existing QA notes.

## Important scope limitation

The supplied project is a text snapshot, not the original runnable project directory. GLB/PNG binary contents are represented by `[Binary file content not included]`; the snapshot contains no inspectable model bytes, and it does not include an `assets/` directory with the proposed audio or extracted model files. Therefore this audit could inspect source references and paths, but could not load models, measure GLB sizes or triangle counts, validate textures/orientation, inspect audio metadata, or perform real-browser/WebGL/device checks. No model or audio asset was copied, changed, deleted, or overwritten.

## Architecture observed

- Three.js r128 and GLTFLoader are loaded as global scripts by `index.html`; application code uses native ES modules with no build step.
- `src/main.js` coordinates boot, model loading, system construction, UI creation, and game-loop start.
- `Engine.js` owns the renderer, scene, and camera; `InputManager.js` owns keyboard/touch listeners.
- `GameManager.js`, `GameLoop.js`, `GameState.js`, `VehicleManager.js`, and `VehiclePhysics.js` own the driving lifecycle and vehicle behavior.
- `UIManager.js` and `navigation.js` provide a screen registry and navigation stack. The legacy `#menu` overlay was not registered in that registry in the supplied source.
- Existing garage modules (`GarageScreen.js`, `GaragePreview.js`, `garageLogic.js`) and the persistent `VehicleStore.js` already exist; Phase 1 therefore extends them rather than introducing a second garage.
- Save and preference logic are already separated into `SaveSystem.js`, `SettingsStore.js`, and supporting stores.

## Findings

### Critical / high priority

1. **Main menu was not part of the UI navigation stack.** `main.js` looked up `mainMenu`, `menu`, or `main`, but the supplied startup code did not register `#menu`. The lookup therefore returned no screen, so existing “return to menu” callbacks could not reliably return to the legacy menu.
2. **Garage and Settings had no main-menu entry controls.** The menu included Achievements and Daily Challenges only, despite both garage and settings screens already being created in `main.js`.
3. **Garage selected-vehicle detection did not match the real store API.** `VehicleStore.selected` is a method. The garage data adapter did not call it, so selection could fall back to the first roster entry rather than the equipped vehicle.
4. **Garage acceleration stat read the wrong config property.** The vehicle roster stores `stats.accel`; the garage normalizer only read `stats.acceleration`, making the displayed acceleration stat zero.
5. **Garage did not distinguish locked from purchasable vehicles in its button state.** Vehicle purchase rules already validate unlocks, but the garage view model did not expose the unlock result. This could show a misleading purchase affordance before the store rejected the purchase.
6. **Garage cosmetic selection indicators did not reflect persisted values.** The screen used transient local selection state and did not derive selected styling from the store. The real store returns wheel/trail definitions, so the view model must normalize those to IDs before comparing them with catalogue entries.
7. **The missing-Three.js boot guard could be bypassed.** `hookGLTFLoader(THREE, ...)` ran at module top level before `bootGuard()`; when the CDN/global was unavailable, `THREE` could throw before the intended fatal/loading error UI was reached.

### Medium priority / navigation and input

8. **Escape/back navigation was not wired by InputManager.** The UI manager comments assign keyboard/hardware back handling to InputManager, but no Escape path called the UI stack.
9. **Keyboard Space/Enter handling could suppress native button activation.** The old key handler prevented default for Space and allowed the start shortcut to interact too broadly with active UI. This becomes more important when the main menu is registered as a screen.
10. **Legacy menu visibility and UIManager visibility could conflict.** The HUD's legacy `hideMenu()` added `.hidden` directly; once `#menu` is controlled by UIManager, a stale class can interfere with returning to the menu.
11. **Development-level boot path did not clear the registered menu screen.** It started the selected level directly after model load, unlike the normal launch path.

### Existing risks / follow-up candidates (not changed in Phase 1)

- `pauseBtn` is present in `index.html` and HUD exposes `onPause(fn)`, but the supplied source contains no `onPause(...)` hookup. The button consequently remains hidden in the inspected wiring. Pause behavior should be addressed as a separate scoped fix after verifying the intended game-state semantics.
- Browser autoplay/audio integration and the listed music/SFX files could not be inspected because the supplied snapshot has no audio directory or binary audio files.
- Three.js resource ownership and restart cleanup have unit/code-level coverage in the existing project notes, but real repeated WebGL restart/leak behavior remains a browser test.
- Manual desktop/mobile flows documented in `docs/QA_PHASE13.md` are explicitly marked “Not tested”; they remain unverified by this source-only audit.

## Phase 0 outcome

Phase 0 was read-only. No project source files were modified during the audit itself. The audit identified the main-menu registration and garage integration defects as the Phase 1 priority. The Phase 1 implementation and verification are documented separately in `PHASE1_REPORT.md`.
