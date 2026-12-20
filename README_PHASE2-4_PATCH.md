# Applying the DESERT DELIVERY Phase 2–4 patch

This archive contains source changes only. It is **not** a standalone runnable copy of the game.

1. Make a complete backup of your existing Desert Delivery project folder.
2. Extract this archive into the **root** of the existing project, preserving all relative paths and allowing the listed source files to be updated.
3. Keep your original `models/`, `assets/audio/music/`, and `assets/audio/sfx/` files. The archive includes an audio manifest, not the MP3 media bytes.
4. From the project root, run `npm test`.
5. Run `npm ci`, then `npm run test:dom` to install and execute the DOM test dependency.
6. Start the project over HTTP, for example with `python -m http.server 8000`, and open `http://localhost:8000`.
7. Manually verify each camera on each vehicle and test all audio scenes and effects. See `docs/PHASE2-4_REPORT.md` for the implementation notes and verification limits.

The patch preserves existing LocalStorage keys and existing HTML IDs. It adds the `preferredCamera` and audio preference fields to the existing `desertDeliverySettings` record; the existing camera responsiveness preference remains unchanged.

**Important:** The supplied text snapshot did not include the GLB or MP3 binary data. Do not treat asset playback, exact camera placement, or browser/device QA as verified until tested in your original complete project. Audio source/license metadata also remains unverified.
