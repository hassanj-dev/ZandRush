# Zandrush / Desert Delivery — Phase 1 Report

**Date:** 2026-12-20  
**Scope:** bug fixes, garage access, menu/screen navigation, and targeted garage correctness. Existing gameplay systems and vehicle physics were not rewritten.

## Implemented changes

1. **Registered the legacy main menu with UIManager** as the root `menu` screen and made it the initial navigation screen. Existing `menuId()` lookups now resolve to a real registered screen.
2. **Added Garage and Settings controls** to the existing main menu and connected them to the existing `garage.open()` and `settingsScreen.open()` methods. No second garage system was created.
3. **Connected Escape to the existing navigation stack** from non-menu screens, so the existing UI back behavior can be used from keyboard.
4. **Preserved native keyboard activation** for focused buttons, links, inputs, and other interactive controls while retaining Space/Enter start shortcuts when focus is not on an interactive element.
5. **Aligned legacy menu visibility with UIManager.** `HUD.hideMenu()` no longer adds a stale `.hidden` class to a menu managed as a `.screen`.
6. **Made the missing-Three.js guard reachable.** GLTFLoader hook-up is only attempted when the global and loader exist, allowing the existing boot guard/error UI to handle a failed CDN/global load.
7. **Cleared the menu before the development-level launch path** starts gameplay.
8. **Fixed garage stats and selected vehicle lookup.** `stats.accel` is mapped into the garage's acceleration display, and the store's `selected()` getter is read correctly.
9. **Exposed vehicle unlock state through VehicleStore** and used it in garage purchase-state rendering. Locked vehicles now display a disabled Locked state rather than a purchasable button.
10. **Restored saved cosmetic selection indicators.** Paint/wheel/trail choices are read from persistent store data. Wheel/trail definitions are normalized to their IDs for comparison with the garage catalogue. The garage now reports a failed cosmetic setter result rather than silently treating it as success.
11. **Added regression assertions** for the affected garage/store behavior, including the real wheel/trail object return shape.

## Files changed

- `index.html`
- `src/main.js`
- `src/InputManager.js`
- `src/ui/HUD.js`
- `src/ui/garageLogic.js`
- `src/ui/GarageScreen.js`
- `src/systems/VehicleStore.js`
- `src/ui/phase97Tests.js`
- `src/systems/vehicleStoreTests.js`

Before editing, copies of all nine files were saved under `backups/phase1-before/` in the handoff package.

## Verification actually run

| Check | Result | Notes |
|---|---|---|
| `npm test` | **PASS** | Exit code 0; 521 lines beginning `PASS`; 0 lines beginning `FAIL`. The package script executes 25 Node test files. |
| `node --check` on every `.js`, `.mjs`, and `.cjs` file under `src/` | **PASS** | All source syntax checks exited 0. |
| `node src/ui/phase97Tests.js` | **PASS** | 46 passed, 0 failed. |
| `node src/systems/vehicleStoreTests.js` | **PASS** | Included in full suite; vehicle-store tests passed. |
| `npm run test:dom` | **SKIPPED** | `hudSequenceTests.js` reported `SKIPPED (jsdom not installed; run npm install)`. The incomplete install in this environment did not provide jsdom. |
| Browser/WebGL/manual device checks | **NOT RUN** | Not possible against the supplied text-only snapshot: binary models and a complete runnable project folder were not supplied. |

The full Node suite emitted no failing assertion lines. Do not confuse negative-path test fixture logging (for simulated failing achievement/challenge callbacks) with a test failure; their tests pass.

## Not changed / not claimed

- Vehicle physics, gameplay tuning, progression rules, save keys, model files, and audio assets were not changed.
- No GLB files were copied, optimized, renamed, or deleted. No asset was loaded or tested.
- No browser or mobile manual test is claimed as passed.
- Pause-button integration, noted during the audit, remains a separate follow-up item.

## Applying the patch

Copy the contents of the `changes/` directory over the matching paths in the **original complete project**. Keep the original `models/`, `assets/`, and all other files in place. The handoff is a source patch, not a replacement runnable game folder; the uploaded snapshot did not contain binary assets.
