// TimeTrialResult.js - standalone Time Trial finish / retry screen.
import { icon } from './icons.js';
import { timeTrialResultView } from './timeTrialResultLogic.js';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createTimeTrialResult({ ui, onRetry, onMenu, id = 'timeTrialResult' }) {
  const el = document.createElement('section');
  el.id = id; el.className = 'res-screen'; el.dataset.transition = 'scale';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Time Trial results');
  document.body.appendChild(el);
  ui.register({ id, el, modal: true, onBack: () => false });

  const html = v =>
    `<div class="card res${v.won ? '' : ' res--lose'}"><p class="card__meta">Time Trial</p><h2 class="res__title">${esc(v.title)}</h2>` +
    `<p class="res__reason">${icon(v.won ? 'flag' : 'alert')}<span>${esc(v.reason)}</span></p>` +
    (v.newBest ? `<div class="cmp__tags"><span class="pill pill--success">${icon('trophy')} New personal best</span></div>` : '') +
    `<ul class="res__rows">${v.rows.map(r => `<li>${icon(r.icon)}<span class="res__label">${esc(r.label)}</span><b class="res__val">${esc(r.value)}</b></li>`).join('')}</ul>` +
    (v.won ? `<div class="res__reward">${icon('coin')}<b>+${v.payout.toLocaleString('en-US')}</b> coins <span class="pill pill--primary">${v.reward} time reward</span></div>` : '') +
    `<div class="res__actions"><button type="button" class="btn" data-act="retry" data-autofocus>${icon('retry')}<span>Race again</span></button>` +
    `<button type="button" class="btn btn--ghost" data-act="menu">${icon('home')}<span>Menu</span></button></div></div>`;

  el.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) return;
    if (b.dataset.act === 'retry') onRetry();
    else if (b.dataset.act === 'menu') onMenu();
  });
  return {
    show(result) { const view = timeTrialResultView(result); el.innerHTML = html(view); ui.show(id); return view; },
    hide() { ui.hide(id); }
  };
}
