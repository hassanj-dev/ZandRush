// AudioManager.js - one owner for music, effects, engine loops and browser audio unlocking.
import { AUDIO_MANIFEST } from './audioManifest.js';

const clamp01 = value => Math.min(1, Math.max(0, Number(value) || 0));
const MUSIC_XFADE = 2.5;   // seconds of overlap at the loop point
const MUSIC_TRIM = 2;   // ambient tracks are mastered quietly; 70% master x 15% music alone is ~10% element volume
const UNLOCK_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'];   // touch pointerdown does not count as audio user-activation
const release = el => { try { if (typeof el.removeAttribute === 'function') { el.removeAttribute('src'); if (typeof el.load === 'function') el.load(); } else el.src = ''; } catch (e) {} };
const safeVolume = (audio, value) => { try { audio.volume = clamp01(value); } catch (e) {} };

export function createAudioManager({ AudioCtor = (typeof Audio !== 'undefined' ? Audio : null), logger = console } = {}) {
  const settings = { masterVolume: 0.7, musicVolume: 0.15, sfxVolume: 0.5, musicEnabled: true, sfxEnabled: true, muted: false };
  const music = new Map();
  const voices = new Map();
  const warned = new Set();
  let unlocked = false;
  let paused = false;
  let context = 'menu';
  let targetTrack = 'ambient';
  let engineLoop = null;
  let driftLoop = null;
  let previous = { throttle: false, brake: false, boost: false };
  let buttonListener = null;
  let unlockListeners = null;
  let attachedDocument = null;

  const effective = () => settings.muted ? 0 : settings.masterVolume;
  const warn = (key, message) => {
    if (warned.has(key)) return;
    warned.add(key);
    if (logger && typeof logger.warn === 'function') logger.warn('[audio] ' + message);
  };
  const assetUrl = name => AUDIO_MANIFEST.sfx[name] || null;

  function createElement(src, loop = false) {
    if (!AudioCtor) { warn('no-audio', 'HTMLAudioElement is unavailable; audio is disabled.'); return null; }
    try {
      const element = new AudioCtor(src);
      element.preload = 'auto';
      element.loop = !!loop;
      element.volume = 0;
      if (typeof element.addEventListener === 'function') {
        element.addEventListener('error', () => warn('asset:' + src, 'Unable to load local audio asset: ' + src));
      }
      return element;
    } catch (error) {
      warn('create:' + src, 'Could not create audio element for ' + src + '.');
      return null;
    }
  }

  function safePlay(element, key, force = false) {
    if (!element || !unlocked || (paused && !force)) return false;
    try {
      const result = element.play();
      if (result && typeof result.catch === 'function') result.catch(() => warn('play:' + key, 'Playback was blocked or unavailable for ' + key + '.'));
      return true;
    } catch (error) {
      warn('play:' + key, 'Playback failed for ' + key + '.');
      return false;
    }
  }

  function ensureMusic(trackId) {
    if (music.has(trackId)) return music.get(trackId);
    const src = AUDIO_MANIFEST.music[trackId];
    if (!src) return null;
    const element = createElement(src, false);
    if (!element) return null;
    const entry = { id: trackId, src, element, twin: null, outEl: null, outMix: 0, inMix: 1, level: 0 };
    music.set(trackId, entry);
    return entry;
  }

  function setScene(next) {
    context = ['garage', 'menu', 'driving'].includes(next) ? next : 'menu';
    targetTrack = context === 'driving' ? 'driving' : 'ambient';
    if (unlocked && !paused && settings.musicEnabled && effective() > 0) {
      const target = ensureMusic(targetTrack);
      if (target && target.element.paused) safePlay(target.element, 'background music');
    }
    return context;
  }

  function applySettings(next = {}) {
    settings.masterVolume = clamp01(next.masterVolume === undefined ? settings.masterVolume : next.masterVolume);
    settings.musicVolume = clamp01(next.musicVolume === undefined ? settings.musicVolume : next.musicVolume);
    settings.sfxVolume = clamp01(next.sfxVolume === undefined ? settings.sfxVolume : next.sfxVolume);
    settings.musicEnabled = next.musicEnabled === undefined ? settings.musicEnabled : next.musicEnabled === true;
    settings.sfxEnabled = next.sfxEnabled === undefined ? settings.sfxEnabled : next.sfxEnabled === true;
    settings.muted = next.muted === undefined ? settings.muted : next.muted === true;
    if (unlocked && !paused && settings.musicEnabled && effective() > 0) {
      const track = ensureMusic(targetTrack);
      if (track && track.element.paused) safePlay(track.element, 'background music');
    }
    return { ...settings };
  }

  function play(name, volumeScale = 1, { allowWhilePaused = false } = {}) {
    const src = assetUrl(name);
    if (!src) { warn('missing:' + name, 'No local asset is configured for effect "' + name + '".'); return false; }
    if (!unlocked || (paused && !allowWhilePaused) || !settings.sfxEnabled || effective() <= 0 || !AudioCtor) return false;
    let pool = voices.get(name);
    if (!pool) { pool = []; voices.set(name, pool); }
    let voice = pool.find(item => item.paused || item.ended);
    if (!voice && pool.length < 3) {
      voice = createElement(src, false);
      if (voice) pool.push(voice);
    }
    if (!voice) voice = pool[0] || null;
    if (!voice) return false;
    try { voice.currentTime = 0; } catch (e) {}
    safeVolume(voice, effective() * settings.sfxVolume * clamp01(volumeScale));
    return safePlay(voice, name, allowWhilePaused);
  }

  function ensureLoop(current, name) {
    if (current) return current;
    const src = assetUrl(name);
    if (!src) return null;
    const element = createElement(src, true);
    if (element) { element.preservesPitch = false; element.mozPreservesPitch = false; element.webkitPreservesPitch = false; }
    return element ? { element, level: 0 } : null;
  }

  function updateLoop(loop, desired, dt, key) {
    if (!loop) return;
    const alpha = 1 - Math.exp(-5 * Math.max(0, dt));
    loop.level += (desired - loop.level) * alpha;
    safeVolume(loop.element, loop.level);
    if (desired > 0.002 && loop.element.paused) safePlay(loop.element, key);
    else if (loop.level < 0.003 && !loop.element.paused) loop.element.pause();
  }

  function unlock() {
    if (unlocked) return false;
    unlocked = true;
    if (!paused && settings.musicEnabled && effective() > 0) {
      const track = ensureMusic(targetTrack);
      if (track && track.element.paused) safePlay(track.element, 'background music');
    }
    return true;
  }

  function onButtonClick(event) {
    const target = event && event.target;
    const button = target && target.closest ? target.closest('button') : null;
    if (!button || button.disabled || button.matches('#btnL, #btnR, .act')) return;
    if (button.id === 'muteBtn' || button.id === 'menuMuteBtn') return;
    play('buttonClick', 0.32, { allowWhilePaused: true });
  }

  function attach(doc = document) {
    if (!doc || attachedDocument === doc) return () => {};
    detach();
    attachedDocument = doc;
    unlockListeners = () => {
      unlock();
      if (attachedDocument && unlockListeners) UNLOCK_EVENTS.forEach(t => attachedDocument.removeEventListener(t, unlockListeners, true));
      unlockListeners = null;
    };
    buttonListener = onButtonClick;
    UNLOCK_EVENTS.forEach(t => doc.addEventListener(t, unlockListeners, true));
    doc.addEventListener('click', buttonListener, true);
    return detach;
  }

  function detach() {
    if (attachedDocument) {
      if (unlockListeners) UNLOCK_EVENTS.forEach(t => attachedDocument.removeEventListener(t, unlockListeners, true));
      if (buttonListener) attachedDocument.removeEventListener('click', buttonListener, true);
    }
    attachedDocument = null;
    unlockListeners = null;
    buttonListener = null;
  }

  function setPaused(value) {
    paused = !!value;
    if (paused) {
      music.forEach(entry => { entry.element.pause(); if (entry.outEl) entry.outEl.pause(); });
      if (engineLoop) engineLoop.element.pause();
      if (driftLoop) driftLoop.element.pause();
      voices.forEach(pool => pool.forEach(voice => voice.pause()));
    } else if (unlocked && settings.musicEnabled && effective() > 0) {
      const track = ensureMusic(targetTrack);
      if (track && track.element.paused) safePlay(track.element, 'background music');
    }
    return paused;
  }

  function update(dt, telemetry = {}) {
    const delta = Math.min(0.1, Math.max(0, Number(dt) || 0));
    if (!unlocked || paused) return;

    const musicEnabled = settings.musicEnabled && effective() > 0;
    music.forEach(entry => {
      const target = musicEnabled && entry.id === targetTrack ? Math.min(1, effective() * settings.musicVolume * MUSIC_TRIM) : 0;
      const alpha = 1 - Math.exp(-3.2 * delta);
      entry.level += (target - entry.level) * alpha;
      entry.inMix = Math.min(1, entry.inMix + delta / MUSIC_XFADE);
      safeVolume(entry.element, entry.level * entry.inMix);
      if (entry.outEl) {                                          // the tail of the previous pass fades out while the new pass fades in
        entry.outMix -= delta / MUSIC_XFADE;
        if (entry.outMix <= 0) { entry.outEl.pause(); entry.outEl = null; } else safeVolume(entry.outEl, entry.level * entry.outMix);
      }
      if (target > 0.001 && entry.element.paused) safePlay(entry.element, 'background music');
      else if (entry.level < 0.003 && !entry.element.paused) { entry.element.pause(); if (entry.outEl) { entry.outEl.pause(); entry.outEl = null; } }
      if (!entry.element.paused) {
        const d = entry.element.duration, t = entry.element.currentTime;
        if (!entry.outEl && Number.isFinite(d) && d > MUSIC_XFADE * 3 && d - t <= MUSIC_XFADE) {
          if (!entry.twin) entry.twin = createElement(entry.src, false);
          if (entry.twin) {                                       // start the next pass early and overlap: seamless loop
            entry.outEl = entry.element; entry.outMix = entry.inMix;
            entry.element = entry.twin; entry.twin = entry.outEl;
            try { entry.element.currentTime = 0; } catch (e) {}
            entry.inMix = 0; safeVolume(entry.element, 0); safePlay(entry.element, 'background music');
          }
        } else if (entry.element.ended) { try { entry.element.currentTime = 0; } catch (e) {} safePlay(entry.element, 'background music'); }
      }
    });

    const driving = telemetry.active === true && telemetry.paused !== true && settings.sfxEnabled && effective() > 0;
    if (driving) {
      engineLoop = ensureLoop(engineLoop, 'engine');
      driftLoop = ensureLoop(driftLoop, 'drift');
      const speed = Math.max(0, Math.min(1, (Number(telemetry.speed) || 0) / 55));
      const throttle = telemetry.throttle === true;
      const drifting = telemetry.drifting === true;
      const engineLevel = effective() * settings.sfxVolume * (0.12 + speed * 0.18 + (throttle ? 0.035 : 0));
      updateLoop(engineLoop, engineLevel, delta, 'engine');
      if (engineLoop && Number.isFinite(engineLoop.element.playbackRate)) engineLoop.element.playbackRate = Math.min(1.45, Math.max(0.82, 0.84 + speed * 0.48 + (throttle ? 0.08 : 0)));
      updateLoop(driftLoop, drifting ? effective() * settings.sfxVolume * 0.32 : 0, delta, 'drifting');
      if (telemetry.brake === true && !previous.brake) play('brake', 0.48);
      if (telemetry.boost === true && !previous.boost) play('nitro', 0.68);
      previous = { throttle, brake: telemetry.brake === true, boost: telemetry.boost === true };
    } else {
      updateLoop(engineLoop, 0, delta, 'engine');
      updateLoop(driftLoop, 0, delta, 'drifting');
      previous = { throttle: false, brake: false, boost: false };
    }
  }

  function dispose() {
    detach();
    music.forEach(entry => { [entry.element, entry.twin, entry.outEl].forEach(el => { if (el) { el.pause(); release(el); } }); });
    voices.forEach(pool => pool.forEach(voice => { voice.pause(); release(voice); }));
    if (engineLoop) { engineLoop.element.pause(); release(engineLoop.element); }
    if (driftLoop) { driftLoop.element.pause(); release(driftLoop.element); }
    music.clear(); voices.clear(); engineLoop = driftLoop = null;
  }

  return {
    attach, detach, unlock, play, update, setScene, applySettings, setPaused, dispose,
    debug: () => ({ unlocked, paused, scene: context, targetTrack, settings: { ...settings }, music: [...music.values()].map(e => ({ id: e.id, src: e.element.src, paused: e.element.paused, volume: e.element.volume, level: +e.level.toFixed(3), readyState: e.element.readyState, errorCode: e.element.error ? e.element.error.code : null })) }),
    isUnlocked: () => unlocked,
    isPaused: () => paused,
    getScene: () => context,
    getSettings: () => ({ ...settings }),
    isMuted: () => settings.muted
  };
}
