DESERT DELIVERY - PHASE 5/6 FIXED PATCH (replaces GPT's patch)
1. Back up your project folder.
2. Extract this zip into the ROOT of your project, overwrite when asked. Files are listed in CHANGED_FILES.txt.
   Do NOT apply GPT's zip as well: this one already contains all of its changes plus the fixes.
3. npm test   and   npm run test:dom
4. Read AUDIT_REPORT.md.
Tuning knobs: car speeds/prices = src/config/vehicles.js, nitro = src/game/VehiclePhysics.js + src/config/powerups.js,
road density = src/world/worldMath.js, levels/bosses = src/config/levels.js.
