// EndlessResult.js - results screen for Endless Drive (Phase 11.3). DOM only; data from endlessResultLogic.
import { icon } from './icons.js';
import { endlessResultView } from './endlessResultLogic.js';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createEndlessResult({ ui, onRetry, onMenu, id = 'endlessOver' }) {
  const el = document.createElement('section');
  el.id = id; el.className = 'res-screen'; el.dataset.transition = 'scale';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Endless Drive results');
  document.body.appendChild(el);
  ui.register({ id, el, modal: true, onBack: () => false });          // Esc does not dismiss a result

  const html = v =>
    `<div class="card res res--lose"><p class="card__meta">Endless Drive</p><h2 class="res__title">${esc(v.distanceText)}</h2>` +
    `<p class="res__reason">${icon('alert')}<span>${esc(v.reasonText)}</span></p>` +
    (v.records.length ? `<div class="cmp__tags">${v.records.map(r => `<span class="pill pill--success">${icon('trophy')} ${esc(r)}</span>`).join('')}</div>` : '') +
    `<ul class="res__rows">${v.rows.map(r => `<li>${icon(r.icon)}<span class="res__label">${esc(r.label)}</span><b class="res__val">${esc(r.value)}</b></li>`).join('')}</ul>` +
    (v.reward ? `<div class="res__reward">${icon('coin')}<b>+${v.reward.coins.toLocaleString('en-US')}</b> coins${v.reward.bonus > 0 ? ` <span class="pill pill--primary">incl. ${v.reward.bonus} distance bonus</span>` : ''}</div>` : '') +
    `<div class="res__actions"><button type="button" class="btn" data-act="retry" data-autofocus>${icon('retry')}<span>Drive again</span></button>` +
    `<button type="button" class="btn btn--ghost" data-act="menu">${icon('home')}<span>Menu</span></button></div></div>`;

  el.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) return;
    if (b.dataset.act === 'retry') onRetry(); else if (b.dataset.act === 'menu') onMenu();
  });
  return {
    show(res) { const v = endlessResultView(res); el.innerHTML = html(v); ui.show(id); return v; },
    hide() { ui.hide(id); }
  };
}

