// HUD.js - DOM view of the in-run HUD (Phase 9.1). Reads S, imports no game logic beyond power-up chips.
// GameManager keeps calling the same methods; new: onPause(fn). All legacy element IDs are unchanged.
import { $ } from '../utils.js';
import { COMBO_TIME } from '../config/GameConfig.js';
import { S, mult } from '../game/GameState.js';
import { activeChips } from '../world/powerLogic.js';
import { ICONS } from '../config/powerups.js';
import { icon } from './icons.js';
import { kmh, objectiveInfo, coinTargetText, coinsDone, heartStates, lowHealth } from './hudLogic.js';
import { formatTimeTrialTime } from '../world/timeTrialLogic.js';

const BIOME_ICONS = { desert: '\u{1F335}', green: '\u{1F333}', jungle: '\u{1F334}', sea: '\u{1F309}' };   // menu route tiles (replaced in 9.3)

// first icon name that exists in the sprite, else the fallback markup (icon() returns '' for unknown names)
const firstIcon = (names, cls = '') => { for (const n of names) { const m = icon(n, { cls }); if (m) return m; } return ''; };

export function createHUD() {
  let toastTimer, curLevel = null, pauseHandler = null;
  let sequenceId = 0;
  const sequenceTimers = [], floaters = new Map();
  let biomeTimer = 0;
  let lastScore = -1, lastNitro = -1, lastDrift = null, lastWet = null, lastKmh = -1, lastObj = '', lastBoost = null;
  let bestScoreValue = 0, bestTimeTrialValue = 0;
  const chips = new Map();                                   // power-up name -> { el, t, last }

  // HUD owns its announcement layers so every screen can use the same accessible, cancellable presentation.
  const sequenceEl = document.createElement('div');
  sequenceEl.className = 'mission-sequence'; sequenceEl.hidden = true;
  sequenceEl.setAttribute('role', 'status'); sequenceEl.setAttribute('aria-live', 'assertive');
  const sequenceCard = document.createElement('div'); sequenceCard.className = 'mission-sequence__card';
  const sequenceKicker = document.createElement('span'); sequenceKicker.className = 'mission-sequence__kicker';
  const sequenceTitle = document.createElement('strong'); sequenceTitle.className = 'mission-sequence__title';
  const sequenceValue = document.createElement('span'); sequenceValue.className = 'mission-sequence__value';
  sequenceCard.append(sequenceKicker, sequenceTitle, sequenceValue); sequenceEl.appendChild(sequenceCard);
  document.body.appendChild(sequenceEl);

  const biomeEl = document.createElement('div');
  biomeEl.className = 'biome-banner'; biomeEl.hidden = true;
  biomeEl.setAttribute('role', 'status'); biomeEl.setAttribute('aria-live', 'polite');
  const biomeKicker = document.createElement('span'); biomeKicker.className = 'biome-banner__kicker'; biomeKicker.textContent = 'NEW BIOME';
  const biomeTitle = document.createElement('strong'); biomeTitle.className = 'biome-banner__title';
  const biomeHint = document.createElement('span'); biomeHint.className = 'biome-banner__hint';
  biomeEl.append(biomeKicker, biomeTitle, biomeHint); document.body.appendChild(biomeEl);

  // swap the emoji in the static HTML for sprite icons (the emoji stay if an icon name is missing)
  function mountStaticIcons() {
    const swap = (sel, names) => { const el = document.querySelector(sel); const m = el && firstIcon(names, ''); if (m) el.innerHTML = m; };
    swap('#coins .ico', ['coins', 'coin', 'circle-dollar-sign']);
    swap('#score .ico', ['star', 'trophy']);
    swap('#progress .flag', ['flag', 'flag-triangle-right']);
    const pb = $('pauseBtn'), pm = pb && firstIcon(['pause'], '');
    if (pm) pb.innerHTML = pm;
  }
  mountStaticIcons();
  const pauseBtn = $('pauseBtn');
  if (pauseBtn) pauseBtn.addEventListener('click', () => { pauseBtn.blur(); if (pauseHandler) pauseHandler(); });

  function toast(text, ms = 1200) {
    const t = $('toast'); t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }
  function pop(text) {
    const p = $('pop'); p.textContent = text; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go');
  }
  function reduceMotion() {
    const attr = document.documentElement && document.documentElement.dataset.reduceMotion;
    if (attr === 'true') return true;
    if (attr === 'false') return false;
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function showSequence(kicker, title, value) {
    sequenceKicker.textContent = String(kicker || 'MISSION');
    sequenceTitle.textContent = String(title || '');
    sequenceValue.textContent = String(value || '');
    sequenceEl.hidden = false;
    sequenceEl.classList.remove('is-on', 'is-fail');
    if (!reduceMotion()) void sequenceEl.offsetWidth;
    sequenceEl.classList.add('is-on');
  }
  function scheduleSequence(id, fn, delay) {
    const timer = setTimeout(() => {
      const at = sequenceTimers.indexOf(timer);
      if (at >= 0) sequenceTimers.splice(at, 1);
      if (id === sequenceId) fn();
    }, delay);
    sequenceTimers.push(timer);
  }
  function cancelSequence() {
    sequenceId++;
    while (sequenceTimers.length) clearTimeout(sequenceTimers.pop());
    sequenceEl.classList.remove('is-on'); sequenceEl.hidden = true;
  }
  function startSequence(label, onStart) {
    cancelSequence();
    const id = sequenceId, begin = typeof onStart === 'function' ? onStart : () => {};
    if (reduceMotion()) {
      showSequence('MISSION START', label, 'GO');
      begin();
      scheduleSequence(id, () => { sequenceEl.classList.remove('is-on'); sequenceEl.hidden = true; }, 650);
      return;
    }
    showSequence('MISSION START', label, '3');
    ['2', '1', 'GO!'].forEach((word, i) => scheduleSequence(id, () => {
      sequenceValue.textContent = word;
      if (word === 'GO!') {
        begin();
        scheduleSequence(id, () => { sequenceEl.classList.remove('is-on'); sequenceEl.hidden = true; }, 420);
      }
    }, 540 * (i + 1)));
  }
  function finishSequence(label, onFinish, duration = 1500, ok = true) {
    cancelSequence();
    const id = sequenceId, done = typeof onFinish === 'function' ? onFinish : () => {};
    showSequence(ok ? 'MISSION FINISHED' : 'MISSION FAILED', label || (ok ? 'DELIVERY COMPLETE' : 'DELIVERY FAILED'), '');
    sequenceValue.innerHTML = firstIcon([ok ? 'check' : 'x'], '');   // SVG icon, not a text glyph
    sequenceEl.classList.toggle('is-fail', !ok);
    const hold = reduceMotion() ? Math.min(700, Math.max(350, Number(duration) || 700)) : Math.max(650, Number(duration) || 1500);
    scheduleSequence(id, () => {
      sequenceEl.classList.remove('is-on'); sequenceEl.hidden = true;
      done();
    }, hold);
  }
  function flashRed() {
    if (reduceMotion()) return;
    const f = $('flash');
    if (!f) return;
    f.classList.add('on'); void f.offsetWidth; f.classList.remove('on');
  }
  function floatPopup(text, kind = 'score', lateral = 0) {
    const layer = $('floatingLayer');
    if (!layer || !text) return;
    const el = document.createElement('div');
    el.className = `float-popup float-popup--${kind}`;
    el.textContent = String(text);
    el.style.left = `${Math.max(10, Math.min(90, 50 - (Number(lateral) || 0) * 2.8))}%`;
    el.style.top = kind === 'danger' ? '53%' : '61%';
    if (reduceMotion()) el.classList.add('reduce-motion');
    layer.appendChild(el);
    while (floaters.size >= 6) { const [old, t] = floaters.entries().next().value; clearTimeout(t); old.remove(); floaters.delete(old); }   // fix12: cap DOM popups
    const timer = setTimeout(() => { el.remove(); floaters.delete(el); }, reduceMotion() ? 520 : 1050);
    floaters.set(el, timer);
  }
  function clearFloaters() {
    for (const [el, timer] of floaters) { clearTimeout(timer); el.remove(); }
    floaters.clear();
  }
  function setMode(mode) {
    const el = $('timeTrialTimer');
    if (el) el.classList.toggle('show', mode === 'timeTrial');
    if (document.documentElement) document.documentElement.dataset.driveMode = mode || 'campaign';
  }
  function updateTimeTrialTime(seconds) {
    const el = $('timeTrialTime');
    if (!el) return;
    const text = formatTimeTrialTime(seconds);
    if (el.textContent !== text) el.textContent = text;
  }
  function transitionBanner(label, hint = '') {
    const name = String(label || 'NEW BIOME').replace(/^\S+\s+/, '').toUpperCase();
    clearTimeout(biomeTimer);
    biomeTitle.textContent = name;
    biomeHint.textContent = String(hint || '');
    biomeEl.hidden = false;
    biomeEl.classList.remove('is-on');
    if (!reduceMotion()) void biomeEl.offsetWidth;
    biomeEl.classList.add('is-on');
    biomeTimer = setTimeout(() => {
      biomeEl.classList.remove('is-on'); biomeEl.hidden = true;
    }, reduceMotion() ? 1100 : 1750);
  }
  function clearBiomeBanner() {
    clearTimeout(biomeTimer); biomeTimer = 0;
    biomeEl.classList.remove('is-on'); biomeEl.hidden = true;
  }

  function updateHearts() {
    const heart = firstIcon(['heart'], 'ic--fill') || '\u2764\uFE0F', el = $('hearts');
    el.innerHTML = heartStates(S.hearts, S.maxHearts).map(on => `<span class="heart${on ? '' : ' lost'}">${heart}</span>`).join('');
    el.classList.toggle('low', lowHealth(S.hearts, S.maxHearts));
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${S.hearts} of ${S.maxHearts} hearts`);
  }
  function updateCoins() {
    $('coinCount').textContent = S.coins;
    $('coins').classList.toggle('done', coinsDone(S.coins, curLevel));
  }
  function renderBests() {
    const lines = [];
    if (bestScoreValue > 0) lines.push('Best score: ' + bestScoreValue);
    if (bestTimeTrialValue > 0) lines.push('Time Trial PB: ' + formatTimeTrialTime(bestTimeTrialValue));
    $('best').textContent = lines.join('  ·  ');
  }
  function updateBest(best) { bestScoreValue = Math.max(0, Math.floor(Number(best) || 0)); renderBests(); }
  function updateTimeTrialBest(seconds) { bestTimeTrialValue = Math.max(0, Number(seconds) || 0); renderBests(); }
  function updateCombo() {
    const el = $('combo');
    if (S.combo >= 2) {
      el.classList.add('show'); $('comboText').textContent = `COMBO \u00D7${mult()}  (${S.combo})`;
      el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
    } else el.classList.remove('show', 'pulse');
  }
  function hideCombo() { $('combo').classList.remove('show'); }
  function setWeatherTag(text) { $('weatherTag').textContent = text; }
  function setProgress(pct) { $('progressFill').style.width = pct + '%'; }

  // status tags: only touch the DOM when the value changes
  function updateBoss(value, name = '', visible = true, defeated = false) {
    const root = $('bossHud'); if (!root) return;
    root.hidden = !visible; document.body.classList.toggle('boss-active', !!visible);
    const title = $('bossName'), status = $('bossStatus'), fill = $('bossFill');
    if (title && name) title.textContent = String(name).toUpperCase();
    if (status) status.textContent = defeated ? 'DEFEATED' : 'OVERTAKE';
    if (fill) fill.style.width = Math.max(0, Math.min(100, Number(value) || 0)) + '%';
    root.classList.toggle('is-defeated', !!defeated);
  }
  function setWet(on) { if (on !== lastWet) { lastWet = on; $('wetTag').classList.toggle('show', on); } }
  function setDrift(on) { if (on !== lastDrift) { lastDrift = on; $('driftTag').classList.toggle('show', on); } }
  function setNitro(v) {
    const pct = Math.round(v);
    if (pct === lastNitro) return;
    lastNitro = pct; $('nitroFill').style.width = pct + '%';
    $('nitroBar').classList.toggle('low', pct < 15);
  }

  // power-up chips: one persistent element per active power-up, only its countdown text changes
  function makeChip(c) {
    const el = document.createElement('div');
    el.className = 'chip'; el.style.setProperty('--c', c.color);
    const ico = firstIcon([c.icon], '') || `<svg class="ic" viewBox="0 0 24 24"><path d="${ICONS[c.icon] || ''}"/></svg>`;
    el.innerHTML = `${ico}<b class="n"></b><b class="t"></b>`;
    el.querySelector('.n').textContent = c.name;
    $('powers').appendChild(el);
    return { el, t: el.querySelector('.t'), last: '' };
  }
  function updateChips() {
    const list = activeChips(S), seen = new Set();
    for (const c of list) {
      seen.add(c.name);
      let r = chips.get(c.name);
      if (!r) { r = makeChip(c); chips.set(c.name, r); }
      const txt = c.left.toFixed(1) + 's';
      if (txt !== r.last) { r.last = txt; r.t.textContent = txt; }
    }
    for (const [name, r] of chips) if (!seen.has(name)) { r.el.remove(); chips.delete(name); }
  }
  function clearPowers() { chips.forEach(r => r.el.remove()); chips.clear(); }

  function updateSpeedo() {
    const k = kmh(S.speed);
    if (k !== lastKmh) { lastKmh = k; $('speedVal').textContent = k; }
    const b = S.boost > 0; if (b !== lastBoost) { lastBoost = b; $('speedo').classList.toggle('boost', b); }
  }
  function updateObjective() {
    const o = objectiveInfo(curLevel, S), key = o.label + '|' + o.value;
    if (key === lastObj) return;
    lastObj = key; $('objLabel').textContent = o.label; $('objValue').textContent = o.value;
    $('objective').classList.toggle('done', o.coinsDone);
  }

  function perFrame() {
    const s = Math.floor(S.score);
    if (s !== lastScore) { lastScore = s; $('scoreVal').textContent = s; }
    if (S.combo >= 2) $('comboFill').style.width = (S.comboT / COMBO_TIME * 100) + '%';
    setNitro(S.nitro); setDrift(S.drifting);
    updateSpeedo(); updateObjective(); updateChips();
  }

  // One tile per level segment; the progress bar gradient is proportional to segment length.
  function buildRoute(BIOMES, level) {
    curLevel = level || null;
    $('coinTarget').textContent = coinTargetText(curLevel);
    const el = $('route'), css = c => c.getStyle();
    el.innerHTML = '';
    if (!level) return;
    if (level.endless) { $('progress').style.background = ''; return; }   // endless: no route tiles, the bar shows the difficulty ramp
    const segs = level.bounds, n = segs.length, total = level.length;
    segs.forEach((seg, i) => {
      const e = BIOMES[seg.biome].clear, d = document.createElement('div');
      d.className = 'stop'; d.style.setProperty('--i', i);
      d.innerHTML = `<div class="pic" style="background:linear-gradient(${css(e.sky)} 0 55%, ${css(e.water || e.ground)} 55% 100%)"><span>${BIOME_ICONS[seg.biome]}</span></div><div class="nm">${BIOMES[seg.biome].label.replace(/^\S+\s+/, '')}</div>`;
      el.appendChild(d);
      if (i < n - 1) { const a = document.createElement('div'); a.className = 'arrow'; a.textContent = '\u203A'; el.appendChild(a); }
    });
    const stops = segs.map(seg => { const e = BIOMES[seg.biome].clear; return `${css(e.water || e.ground)} ${seg.start / total * 100}% ${seg.end / total * 100}%`; });
    $('progress').style.background = `linear-gradient(to right, ${stops.join(',')})`;
  }

  // run reset: counters, powers, progress
  function reset() {
    clearTimeout(toastTimer); toastTimer = 0;
    cancelSequence(); clearBiomeBanner();
    $('toast').classList.remove('show'); $('toast').textContent = '';
    lastScore = -1; lastNitro = -1; lastDrift = null; lastWet = null; lastKmh = -1; lastObj = ''; lastBoost = null;
    updateHearts(); updateCoins(); updateCombo(); clearPowers(); setProgress(0);
    updateBoss(0, '', false, false);
    setNitro(S.nitro); setDrift(false); setWet(false); updateSpeedo(); updateObjective();
  }

  // overlays / buttons
  const hideMenu = () => {
    const menu = $('menu');
    // A registered menu is hidden by UIManager; do not leave a stale .hidden class on it.
    if (menu && !menu.classList.contains('screen')) menu.classList.add('hidden');
  };
  const hideEnd = () => $('end').classList.add('hidden');
  const showEnd = () => $('end').classList.remove('hidden');
  const setEnd = (title, html) => { $('endTitle').textContent = title; $('endText').innerHTML = html; };
  // "run is live" toggle: touch controls, plus the in-run extras (pause button, speedometer, objective)
  const touchShow = on => {
    $('touch').classList.toggle('show', on); $('actions').classList.toggle('show', on);
    ['pauseBtn', 'cameraBtn', 'speedo', 'objective'].forEach(id => { const e = $(id); if (e) e.classList.toggle('show', on); });
  };
  const setReady = () => { $('playBtn').disabled = false; $('playBtn').textContent = 'PLAY'; };
  const setDirButtons = dir => { $('btnL').classList.toggle('on', dir < 0); $('btnR').classList.toggle('on', dir > 0); };
  // the pause button stays hidden until something handles it (Phase 9.2)
  const onPause = fn => { pauseHandler = fn; if (pauseBtn) pauseBtn.hidden = !fn; };

  return {
    toast, pop, flashRed, floatPopup, clearFloaters, startSequence, finishSequence, cancelSequence, transitionBanner, setMode, updateTimeTrialTime,
    updateHearts, updateCoins, updateBest, updateTimeTrialBest, updateCombo, hideCombo, clearPowers,
    setWeatherTag, setProgress, perFrame, buildRoute, reset, setWet, setDrift, setNitro, updateBoss,
    hideMenu, hideEnd, showEnd, setEnd, touchShow, setReady, setDirButtons, onPause
  };
}



