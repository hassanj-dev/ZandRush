// AchievementsScreen.js - list of all achievements with progress (Phase 10.5). DOM only; data from AchievementSystem.list().
import { icon } from './icons.js';
import { progressText, progressPct, summarize, fmtNum } from './achievementScreenLogic.js';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createAchievementsScreen({ ui, achievements, onBack, id = 'achievements' }) {
  const el = document.createElement('section');
  el.id = id; el.className = 'ach-screen'; el.dataset.transition = 'slide-left'; el.setAttribute('aria-label', 'Achievements');
  el.innerHTML = '<header class="ach__head"><button type="button" class="btn btn--ghost btn--icon" data-act="back" aria-label="Back">' + icon('arrow-left') + '</button>' +
    '<h2 class="screen__title">Achievements</h2><span class="pill pill--warning pill--lg ach__count"></span></header>' +
    '<div class="ach__body"><section class="card ach__summary" aria-live="polite"></section><ul class="ach__list"></ul></div>';
  document.body.appendChild(el);
  const count = el.querySelector('.ach__count'), summary = el.querySelector('.ach__summary'), listEl = el.querySelector('.ach__list');

  function render() {
    const list = achievements.list(), s = summarize(list);
    count.innerHTML = icon('trophy') + ' ' + s.unlocked + ' / ' + s.total;
    summary.innerHTML = `<div class="bar bar--lg bar--warning" style="--value:${s.pct}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.pct}" aria-label="Achievements unlocked"><div class="bar__fill"></div></div>` +
      `<p class="card__meta">${s.unlocked === s.total && s.total > 0 ? 'Everything unlocked. Nice driving!' : `${fmtNum(s.coinsLeft)} coins still to earn`}</p>`;
    listEl.innerHTML = list.map(v => {
      const pct = progressPct(v);
      return `<li class="card ach-card${v.unlocked ? ' is-done' : ''}">` +
        `<span class="ach-card__ico">${icon(v.icon || 'star')}</span>` +
        `<div class="ach-card__txt"><h3>${esc(v.name)}</h3><p class="card__meta">${esc(v.desc)}</p>` +
        `<div class="bar bar--sm${v.unlocked ? ' bar--success' : ''}" style="--value:${pct}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(v.name)} progress"><div class="bar__fill"></div></div>` +
        `<span class="ach-card__prog">${esc(progressText(v))}</span></div>` +
        (v.unlocked ? `<span class="pill pill--success">${icon('check')} Done</span>` : `<span class="pill pill--warning">${icon('coin')} +${fmtNum(v.reward)}</span>`) + '</li>';
    }).join('');
  }

  el.addEventListener('click', e => {
    if (e.target && e.target.closest && e.target.closest('[data-act="back"]')) { if (ui.canBack()) ui.back(); else if (onBack) onBack(); }
  });
  ui.register({ id, el, onShow: render, onBack: () => { if (ui.canBack()) return; if (onBack) onBack(); return false; } });
  return { el, refresh: render, open() { render(); ui.show(id); } };
}

