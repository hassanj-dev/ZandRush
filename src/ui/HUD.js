// HUD.js - DOM view for the current (old-style) HUD. Reads S, imports no game logic.
// Phase 9 replaces this file; GameManager only calls the methods returned below.
import { $ } from '../utils.js';
import { COMBO_TIME } from '../config/GameConfig.js';
import { S, mult } from '../game/GameState.js';
import { activeChips } from '../world/powerLogic.js'; /*7*/
import { ICONS } from '../config/powerups.js';

const BIOME_ICONS = { desert: '\u{1F335}', green: '\u{1F333}', jungle: '\u{1F334}', sea: '\u{1F309}' };

export function createHUD() {
  let toastTimer, lastScoreShown = -1, lastPow = '', lastNitro = -1, lastDrift = null, lastWet = null;

  function toast(text, ms = 1200) {
    const t = $('toast'); t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }
  function pop(text) {
    const p = $('pop'); p.textContent = text; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go');
  }
  function flashRed() { const f = $('flash'); f.classList.add('on'); void f.offsetWidth; f.classList.remove('on'); }

  function updateHearts() {
    let h = '';
    for (let i = 0; i < S.maxHearts; i++) h += `<span class="heart${i < S.hearts ? '' : ' lost'}">\u2764\uFE0F</span>`;
    $('hearts').innerHTML = h;
  }
  function updateCoins() { $('coinCount').textContent = S.coins; }
  function updateBest(best) { $('best').textContent = best ? 'Best score: ' + best : ''; }
  function updateCombo() {
    const el = $('combo');
    if (S.combo >= 2) { el.classList.add('show'); $('comboText').textContent = `COMBO \u00D7${mult()}  (${S.combo})`; }
    else el.classList.remove('show');
  }
  function hideCombo() { $('combo').classList.remove('show'); }
  function clearPowers() { $('powers').innerHTML = ''; lastPow = ''; }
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

  function perFrame() {
    const s = Math.floor(S.score);
    if (s !== lastScoreShown) { lastScoreShown = s; $('scoreVal').textContent = s; }
    if (S.combo >= 2) $('comboFill').style.width = (S.comboT / COMBO_TIME * 100) + '%';
    setNitro(S.nitro); setDrift(S.drifting);
    const str = activeChips(S).map(c => `<span style="border-color:${c.color}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="${c.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px"><path d="${ICONS[c.icon]}"/></svg>${c.name} ${c.left.toFixed(1)}s</span>`).join('');
    if (str !== lastPow) { lastPow = str; $('powers').innerHTML = str; }
  }

  // One tile per level segment; the progress bar gradient is proportional to segment length.
  function buildRoute(BIOMES, level) {
    const el = $('route'), css = c => c.getStyle();
    el.innerHTML = '';
    if (!level) return;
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
    lastScoreShown = -1; lastPow = ''; lastNitro = -1; lastDrift = null; lastWet = null;
    updateHearts(); updateCoins(); updateCombo();
    $('powers').innerHTML = ''; setProgress(0);
    setNitro(S.nitro); setDrift(false); setWet(false);
  }

  // overlays / buttons
  const hideMenu = () => $('menu').classList.add('hidden');
  const hideEnd = () => $('end').classList.add('hidden');
  const showEnd = () => $('end').classList.remove('hidden');
  const setEnd = (title, html) => { $('endTitle').textContent = title; $('endText').innerHTML = html; };
  const touchShow = on => { $('touch').classList.toggle('show', on); $('actions').classList.toggle('show', on); };
  const setReady = () => { $('playBtn').disabled = false; $('playBtn').textContent = 'PLAY'; };
  const setDirButtons = dir => { $('btnL').classList.toggle('on', dir < 0); $('btnR').classList.toggle('on', dir > 0); };

  return {
    toast, pop, flashRed, updateHearts, updateCoins, updateBest, updateCombo, hideCombo, clearPowers,
    setWeatherTag, setProgress, perFrame, buildRoute, reset, setWet, setDrift, setNitro,
    hideMenu, hideEnd, showEnd, setEnd, touchShow, setReady, setDirButtons
  };
}
