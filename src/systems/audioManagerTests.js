// audioManagerTests.js - verify audio gating, scene switching, settings and graceful playback failures.
import assert from 'node:assert/strict';
import { createAudioManager } from './AudioManager.js';

class FakeAudio {
  constructor(src = '') { this.src = src; this.preload = ''; this.loop = false; this.volume = 1; this.playbackRate = 1; this.paused = true; this.ended = false; this.currentTime = 0; this.handlers = {}; this.playCount = 0; }
  addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
  removeEventListener(type, fn) { this.handlers[type] = (this.handlers[type] || []).filter(x => x !== fn); }
  play() { this.paused = false; this.playCount++; return Promise.resolve(); }
  pause() { this.paused = true; }
}
const warnings = [];
const audio = createAudioManager({ AudioCtor: FakeAudio, logger: { warn: message => warnings.push(message) } });
audio.setScene('menu');
assert.equal(audio.isUnlocked(), false, 'audio remains locked until interaction');
assert.equal(audio.play('coin'), false, 'one-shots do not bypass browser gesture rules');
assert.equal(audio.unlock(), true);
assert.equal(audio.unlock(), false, 'unlock is idempotent');
audio.update(0.1);
assert.equal(audio.getScene(), 'menu');
audio.setScene('driving');
for (let i = 0; i < 120; i++) audio.update(1 / 60);
assert.equal(audio.getScene(), 'driving');
assert.equal(audio.play('coin'), true, 'known local SFX can play after unlock');
audio.applySettings({ masterVolume: 0.7, musicVolume: 0.15, sfxVolume: 0.5, musicEnabled: false, sfxEnabled: true, muted: true });
assert.equal(audio.isMuted(), true);
assert.equal(audio.play('coin'), false, 'mute suppresses SFX');
audio.applySettings({ masterVolume: 0.7, musicVolume: 0.15, sfxVolume: 0.5, musicEnabled: true, sfxEnabled: true, muted: false });
audio.setPaused(true);
assert.equal(audio.isPaused(), true);
audio.setPaused(false);
assert.equal(audio.isPaused(), false);
audio.update(1 / 60, { active: true, speed: 30, throttle: true, brake: false, boost: true, drifting: false });
assert.equal((() => { audio.setPaused(true); const r = audio.play('buttonClick', 1, { allowWhilePaused: true }); audio.setPaused(false); return r; })(), true, 'UI clicks still sound on the pause menu');
audio.dispose();
assert.equal(audio.isUnlocked(), true);
assert.equal(warnings.length, 0);
console.log('audioManagerTests: all assertions passed');
