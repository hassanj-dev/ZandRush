# Phase 0 notes

## 0.3 HTML ID checklist (every ID game.js reads via $())

| ID | Element | Used for | Phase |
|---|---|---|---|
| game | div | mounts WebGL canvas | 1, 8 |
| flash | div | red hit flash (.on) | 8, 12 |
| coinCount | span | coin count | 9.1 |
| scoreVal | span | score | 9.1 |
| progress | div | biome gradient background | 4, 9.1 |
| progressFill | div | width % | 4, 9.1 |
| hearts | div | innerHTML | 9.1 |
| combo | div | .show toggle | 9.1, 12 |
| comboText | span | combo text | 9.1, 12 |
| comboFill | div | width % | 9.1 |
| weatherTag | div | biome/rain label | 8, 9.1 |
| powers | div | power-up chips | 7, 9.1 |
| toast | div | big centre text | 8, 12 |
| pop | div | small popup text | 8, 12 |
| muteBtn | button | REMOVE in Phase 2 (with updateMuteBtn + listener) | 2 |
| touch | div | .enabled / .show | 9.9 |
| btnL, btnR | div | .on each frame | 9.9 |
| menu | div.overlay | .hidden | 9.3 |
| route | div | buildRoute() tiles | 9.3, 9.4 |
| playBtn | button | disabled/text while loading, click starts | 8.5, 9.3 |
| best | p | best score text | 9.3 |
| end | div.overlay | .hidden | 9.5, 9.6 |
| endTitle | h1 | title | 9.5, 9.6 |
| endText | p | innerHTML stats | 9.5, 9.6 |
| restartBtn | button | click starts new run | 9.5, 9.6 |

Created by JS at runtime: fatal (error banner, keep).
HTML/CSS only, not read by JS: hud, left, coins, score, comboBar.
Classes toggled by JS: hidden, show, enabled, on, go, lost, heart, stop, pic, nm, arrow.

Phase 2 trap: removing muteBtn from HTML without removing updateMuteBtn() and
$('muteBtn').addEventListener(...) throws a null error at boot.

## 0.4 Module approach

- Native ES modules, no build tool, no npm.
- Keep the three.js r128 + GLTFLoader CDN script tags (globals THREE, THREE.GLTFLoader).
- index.html adds: <script type="module" src="src/main.js"></script> after the CDN tags.
- Rules:
  1. THREE is a global, never imported.
  2. No top-level return in modules: file:// and missing-THREE guards become bootGuard() in main.js.
  3. Shared mutable state lives in objects (state.px, state.pz...), not exported let.
  4. Imports flow one way: config/utils <- engine/models/textures <- world/systems <- game <- ui <- main.
  5. Lower layers get upper-layer data via arguments/callbacks, never imports.
  6. One owner per resource: Engine.js = renderer/scene/camera; InputManager.js = input listeners.
  7. Asset paths (models/...) stay relative to index.html.
  8. Dev: hard reload (Ctrl+Shift+R) after edits; python server caches modules.
