// audioManifest.js - local asset paths used by AudioManager.
// The supplied source snapshot lists these files but omits their bytes and source/license records.
export const AUDIO_MANIFEST = Object.freeze({
  music: Object.freeze({
    ambient: 'assets/audio/music/morgan-ambient-calm-ambient-dreamscape-529861.mp3',
    driving: 'assets/audio/music/the_mountain-desert-146132.mp3'
  }),
  sfx: Object.freeze({
    engine: 'assets/audio/sfx/engine-loop.wav',          // generated: seamless loop (tools/make_sounds.py)
    nitro: 'assets/audio/sfx/dragon-studio-whoosh-cinematic-sound-effect-376889.mp3',
    drift: 'assets/audio/sfx/drift-loop.wav',            // generated: seamless loop
    brake: 'assets/audio/sfx/universfield-car-braking-153305.mp3',
    collision: 'assets/audio/sfx/dragon-studio-car-crash-sound-effect-376874.mp3',
    coin: 'assets/audio/sfx/lesiakower-coin-collect-retro-8-bit-sound-effect-145251.mp3',
    powerup: 'assets/audio/sfx/vadim_makes_sound-retro-arcade-power-up-622944.mp3',
    vehicleSelect: 'assets/audio/sfx/universfield-soft-interface-click-126517.mp3',
    purchase: 'assets/audio/sfx/universfield-level-complete-143022.mp3',
    buttonClick: 'assets/audio/sfx/universfield-soft-interface-click-126517.mp3',
    missionComplete: 'assets/audio/sfx/universfield-level-complete-143022.mp3',
    failure: 'assets/audio/sfx/failure.wav'
  }),
  licenseStatus: 'UNVERIFIED: asset source/license metadata is not present in the supplied text snapshot.'
});
