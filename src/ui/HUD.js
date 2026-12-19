// HUD.js - DOM view of the in-run HUD (Phase 9.1). Reads S, imports no game logic beyond power-up chips.
// GameManager keeps calling the same methods; new: onPause(fn). All legacy element IDs are unchanged.
import { $ } from '../utils.js';
import { COMBO_TIME } from '../config/GameConfig.js';
import { S, mult } from '../game/GameState.js';
import { activeChips } from '../world/powerLogic.js';
import { ICONS } from '../config/powerups.js';
import { icon } from './icons.js';
import { kmh, objectiveInfo, coinTargetText, coinsDone, heartStates, lowHealth } from './hudLogic.js';

const BIOME_ICONS = { desert: '\u{1F335}', green: '\u{1F333}', jungle: '\u{1F334}', sea: '\u{1F309}' };   // menu route tiles (replaced in 9.3)

// first icon name that exists in the sprite, else the fallback markup (icon() returns '' for unknown names)
const firstIcon = (names, cls = '') => { for (const n of names) { const m = icon(n, { cls }); if (m) return m; } return ''; };

export function createHUD() {
  let toastTimer, curLevel = null, pauseHandler = null;
  let lastScore = -1, lastNitro = -1, lastDrift = null, lastWet = null, lastKmh = -1, lastObj = '', lastBoost = null;
  const chips = new Map();                                   // power-up name -> { el, t, last }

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
  function flashRed() { const f = $('flash'); f.classList.add('on'); void f.offsetWidth; f.classList.remove('on'); }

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
  function updateBest(best) { $('best').textContent = best ? 'Best score: ' + best : ''; }
  function updateCombo() {
    const el = $('combo');
    if (S.combo >= 2) { el.classList.add('show'); $('comboText').textContent = `COMBO \u00D7${mult()}  (${S.combo})`; }
    else el.classList.remove('show');
  }
  function hideCombo() { $('combo').classList.remove('show'); }
  function setWeatherTag(text) { $('weatherTag').textContent = text; }
  function setProgress(pct) { $('progressFill').style.width = pct + '%'; }

  // status tags: only touch the DOM when the value changes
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
    lastScore = -1; lastNitro = -1; lastDrift = null; lastWet = null; lastKmh = -1; lastObj = ''; lastBoost = null;
    updateHearts(); updateCoins(); updateCombo(); clearPowers(); setProgress(0);
    setNitro(S.nitro); setDrift(false); setWet(false); updateSpeedo(); updateObjective();
  }

  // overlays / buttons
  const hideMenu = () => $('menu').classList.add('hidden');
  const hideEnd = () => $('end').classList.add('hidden');
  const showEnd = () => $('end').classList.remove('hidden');
  const setEnd = (title, html) => { $('endTitle').textContent = title; $('endText').innerHTML = html; };
  // "run is live" toggle: touch controls, plus the in-run extras (pause button, speedometer, objective)
  const touchShow = on => {
    $('touch').classList.toggle('show', on); $('actions').classList.toggle('show', on);
    ['pauseBtn', 'speedo', 'objective'].forEach(id => { const e = $(id); if (e) e.classList.toggle('show', on); });
  };
  const setReady = () => { $('playBtn').disabled = false; $('playBtn').textContent = 'PLAY'; };
  const setDirButtons = dir => { $('btnL').classList.toggle('on', dir < 0); $('btnR').classList.toggle('on', dir > 0); };
  // the pause button stays hidden until something handles it (Phase 9.2)
  const onPause = fn => { pauseHandler = fn; if (pauseBtn) pauseBtn.hidden = !fn; };

  return {
    toast, pop, flashRed, updateHearts, updateCoins, updateBest, updateCombo, hideCombo, clearPowers,
    setWeatherTag, setProgress, perFrame, buildRoute, reset, setWet, setDrift, setNitro,
    hideMenu, hideEnd, showEnd, setEnd, touchShow, setReady, setDirButtons, onPause
  };
}
