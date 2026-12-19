// DailyScreen.js - today's 3 daily challenges, with a reset countdown (Phase 10.5). DOM only; data from ChallengeSystem.today().
// Rewards are paid automatically when a finished run meets the goal (ChallengeSystem.recordRun), once per challenge per day.
import { icon } from './icons.js';
import { dailySummary, msUntilNextDay, countdownText, dayLabel, fmtNum } from './achievementScreenLogic.js';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createDailyScreen({ ui, challenges, onBack, now = () => Date.now(), id = 'daily' }) {
  const el = document.createElement('section');
  el.id = id; el.className = 'ach-screen'; el.dataset.transition = 'slide-left'; el.setAttribute('aria-label', 'Daily challenges');
  el.innerHTML = '<header class="ach__head"><button type="button" class="btn btn--ghost btn--icon" data-act="back" aria-label="Back">' + icon('arrow-left') + '</button>' +
    '<h2 class="screen__title">Daily Challenges</h2><span class="pill pill--lg daily__reset"></span></header>' +
    '<div class="ach__body"><section class="card ach__summary" aria-live="polite"></section><ul class="ach__list daily__list"></ul>' +
    '<p class="card__meta daily__note">Finish a mission that meets a goal and the reward is paid straight away, once per challenge per day. New challenges arrive at your local midnight.</p></div>';
  document.body.appendChild(el);
  const reset = el.querySelector('.daily__reset'), summary = el.querySelector('.ach__summary'), listEl = el.querySelector('.daily__list');
  let timer = 0;

  function render() {
    const t = challenges.today(), s = dailySummary(t), label = dayLabel(t.day);
    reset.innerHTML = icon('clock') + ' ' + esc(countdownText(msUntilNextDay(now())));
    const pct = s.total ? Math.round(s.done / s.total * 100) : 0;
    summary.innerHTML = (label ? `<h3 class="card__title">${esc(label)}</h3>` : '') +
      `<div class="bar bar--lg bar--success" style="--value:${pct}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Challenges completed today"><div class="bar__fill"></div></div>` +
      `<p class="card__meta">${s.allDone ? 'All done for today. Come back tomorrow!' : `${s.done} of ${s.total} complete, ${fmtNum(s.coinsLeft)} coins left to earn`}</p>`;
    listEl.innerHTML = t.items.map(i =>
      `<li class="card ach-card${i.claimed ? ' is-done' : ''}"><span class="ach-card__ico">${icon(i.claimed ? 'check' : 'star')}</span>` +
      `<div class="ach-card__txt"><h3>${esc(i.title)}</h3><p class="card__meta">${esc(i.desc)}</p></div>` +
      (i.claimed ? `<span class="pill pill--success">${icon('check')} Claimed</span>` : `<span class="pill pill--warning">${icon('coin')} +${fmtNum(i.reward)}</span>`) + '</li>').join('');
  }

  el.addEventListener('click', e => {
    if (e.target && e.target.closest && e.target.closest('[data-act="back"]')) { if (ui.canBack()) ui.back(); else if (onBack) onBack(); }
  });
  ui.register({ id, el,
    onShow: () => { render(); clearInterval(timer); timer = setInterval(render, 30000); },   // keeps the countdown honest and rolls over at midnight
    onHide: () => { clearInterval(timer); timer = 0; },
    onBack: () => { if (ui.canBack()) return; if (onBack) onBack(); return false; } });
  return { el, refresh: render, open() { render(); ui.show(id); } };
}

