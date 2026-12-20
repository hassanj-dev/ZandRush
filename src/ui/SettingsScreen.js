// SettingsScreen.js - Settings (Phase 9.8) + a small confirm dialog. DOM only; values live in SettingsStore.
import { icon } from './icons.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GROUPS = [
  { title: 'Graphics', rows: [{ t: 'seg', k: 'quality', label: 'Quality', opts: [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']] }] },
  { title: 'Driving', rows: [
    { t: 'seg', k: 'preferredCamera', label: 'Starting camera', opts: [['firstPerson', 'First person'], ['hood', 'Hood'], ['thirdPerson', 'Chase'], ['classic', 'Classic']] },
    { t: 'range', k: 'steer', label: 'Steering sensitivity', min: 0.6, max: 1.4, step: 0.05 },
    { t: 'range', k: 'camera', label: 'Camera responsiveness', min: 0.5, max: 1.5, step: 0.05 }] },
  { title: 'Audio', rows: [
    { t: 'range', k: 'masterVolume', label: 'Master volume', min: 0, max: 1, step: 0.05 },
    { t: 'range', k: 'musicVolume', label: 'Music volume', min: 0, max: 1, step: 0.05 },
    { t: 'range', k: 'sfxVolume', label: 'Sound effects volume', min: 0, max: 1, step: 0.05 },
    { t: 'toggle', k: 'musicEnabled', label: 'Background music' },
    { t: 'toggle', k: 'sfxEnabled', label: 'Sound effects' },
    { t: 'toggle', k: 'muted', label: 'Mute all audio' }] },
  { title: 'Controls', rows: [
    { t: 'toggle', k: 'touchButtons', label: 'On-screen buttons', hint: 'Steer, gas, brake, drift and nitro buttons on touch screens' },
    { t: 'toggle', k: 'zones', label: 'Steer by touching screen sides', hint: 'Hold the left or right half of the screen to steer' },
    { t: 'toggle', k: 'vibration', label: 'Vibration', hint: 'Off by default. Not every device supports it' }] },
  { title: 'Display', rows: [
    { t: 'range', k: 'uiScale', label: 'UI scale', min: 0.8, max: 1.25, step: 0.05 },
    { t: 'seg', k: 'reduceMotion', label: 'Reduce motion', opts: [['system', 'System'], ['on', 'On'], ['off', 'Off']] }] }
];
const KEYS = [['A / D, arrows', 'Steer'], ['W / Up', 'Gas'], ['S / Down', 'Brake'], ['Space', 'Handbrake drift'], ['Shift', 'Nitro'], ['C', 'Change camera'], ['Esc', 'Pause']];

const rowHtml = r => {
  const head = `<div class="set__text"><span class="set__label">${r.label}</span>${r.hint ? `<span class="set__hint">${r.hint}</span>` : ''}</div>`;
  if (r.t === 'seg') return `<div class="set__row">${head}<div class="seg" role="radiogroup" aria-label="${r.label}">${r.opts.map(o => `<button type="button" class="seg__b" role="radio" data-k="${r.k}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div></div>`;
  if (r.t === 'range') return `<div class="set__row">${head}<div class="set__range"><input type="range" data-k="${r.k}" min="${r.min}" max="${r.max}" step="${r.step}" aria-label="${r.label}"><span class="set__val" data-val="${r.k}"></span></div></div>`;
  return `<div class="set__row">${head}<button type="button" class="sw" role="switch" data-k="${r.k}" aria-label="${r.label}"></button></div>`;
};

export function createConfirm({ ui, id = 'confirm' }) {
  const el = document.createElement('section');
  el.id = id; el.className = 'res-screen'; el.dataset.transition = 'scale';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el);
  let done = null;
  ui.register({ id, el, modal: true, onHide: () => { const f = done; done = null; if (f) f(false); } });
  el.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) return;
    const f = done; done = null; ui.hide(id); if (f) f(b.dataset.act === 'ok');
  });
  return {
    ask({ title, text, okLabel = 'Confirm', danger = false }) {
      return new Promise(res => {
        done = res;
        el.innerHTML = `<div class="card res"><h2 class="res__title">${esc(title)}</h2><p>${esc(text)}</p><div class="res__actions">` +
          `<button type="button" class="btn btn--secondary" data-act="cancel" data-autofocus>Cancel</button>` +
          `<button type="button" class="btn ${danger ? 'btn--danger' : ''}" data-act="ok">${esc(okLabel)}</button></div></div>`;
        ui.show(id);
      });
    }
  };
}

export function createSettingsScreen({ ui, settings, confirm, onBack, onResetProgress, id = 'settings' }) {
  const el = document.createElement('section');
  el.id = id; el.className = 'set'; el.dataset.transition = 'slide-left'; el.setAttribute('aria-label', 'Settings');
  el.innerHTML = '<header class="set__head"><button type="button" class="btn btn--ghost btn--icon" data-act="back" aria-label="Back">' + icon('arrow-left') + '</button><h2 class="screen__title">Settings</h2></header><div class="set__body">' +
    GROUPS.map(g => `<section class="card set__group"><h3 class="set__h">${g.title}</h3>${g.rows.map(rowHtml).join('')}</section>`).join('') +
    `<section class="card set__group"><h3 class="set__h">Keyboard</h3><dl class="set__keys">${KEYS.map(k => `<div><dt>${k[0]}</dt><dd>${k[1]}</dd></div>`).join('')}</dl></section>` +
    '<section class="card set__group"><h3 class="set__h">Reset</h3><div class="res__actions">' +
    '<button type="button" class="btn btn--secondary" data-act="reset-settings">Reset settings</button>' +
    '<button type="button" class="btn btn--danger" data-act="reset-progress">Reset progress</button></div></section></div>';
  document.body.appendChild(el);

  function refresh() {
    const p = settings.get();
    el.querySelectorAll('[data-k]').forEach(c => {
      const k = c.dataset.k;
      if (c.classList.contains('seg__b')) { const on = String(p[k]) === c.dataset.v; c.classList.toggle('is-on', on); c.setAttribute('aria-checked', String(on)); }
      else if (c.type === 'range') { if (document.activeElement !== c || Number(c.value) !== p[k]) c.value = p[k]; const v = el.querySelector('[data-val="' + k + '"]'); if (v) v.textContent = Math.round(p[k] * 100) + '%'; }
      else if (c.classList.contains('sw')) c.setAttribute('aria-checked', String(!!p[k]));
    });
  }
  el.addEventListener('input', e => { const c = e.target; if (c && c.type === 'range') settings.set({ [c.dataset.k]: Number(c.value) }); });
  el.addEventListener('click', async e => {
    const t = e.target; if (!t || !t.closest) return;
    const seg = t.closest('.seg__b'), sw = t.closest('.sw'), a = t.closest('[data-act]');
    if (seg) { settings.set({ [seg.dataset.k]: seg.dataset.v }); return; }
    if (sw) { const k = sw.dataset.k, on = !settings.get()[k]; settings.set({ [k]: on }); if (k === 'vibration' && on) settings.vibrate(40); return; }
    if (!a) return;
    if (a.dataset.act === 'back') { if (ui.canBack()) ui.back(); else if (onBack) onBack(); }
    else if (a.dataset.act === 'reset-settings') { if (await confirm.ask({ title: 'Reset settings?', text: 'Graphics, camera, controls, display and audio options return to their defaults. Your progress is kept.', okLabel: 'Reset settings' })) settings.reset(); }
    else if (a.dataset.act === 'reset-progress') { if (await confirm.ask({ title: 'Reset all progress?', text: 'This permanently deletes your coins, stars, vehicles and best scores. It cannot be undone.', okLabel: 'Delete progress', danger: true }) && onResetProgress) onResetProgress(); }
  });
  settings.onChange(refresh);
  ui.register({ id, el, onBack: () => { if (ui.canBack()) return; if (onBack) onBack(); return false; } });
  refresh();
  return { el, refresh, open() { refresh(); ui.show(id); }, openHome() { refresh(); ui.home(id); } };
}

