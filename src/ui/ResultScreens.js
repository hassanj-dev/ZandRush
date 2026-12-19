// ResultScreens.js - Mission Complete (9.5) and Game Over (9.6). DOM only; data from screenLogic.buildResultView.
import { icon } from './icons.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('en-US');
const btn = (act, label, ic, kind, auto) => `<button type="button" class="btn ${kind}" data-act="${act}"${auto ? ' data-autofocus' : ''}>${icon(ic)}<span>${label}</span></button>`;
const rowsHtml = rows => `<ul class="res__rows">${rows.map(r => `<li>${icon(r.icon)}<span class="res__label">${esc(r.label)}</span><b class="res__val">${esc(r.value)}</b></li>`).join('')}</ul>`;
const rewardHtml = rw => {
  if (!rw) return '';
  const coins = rw.coins !== null ? `${icon('coin')}<b>+${fmt(rw.coins)}</b> coins` : '', xp = rw.xp !== null ? `<span class="pill pill--primary">+${fmt(rw.xp)} XP</span>` : '';
  return `<div class="res__reward">${coins}${xp}</div>`;
};

export function createResultScreens({ ui, data, onRetry, onNext, onCampaign, onMenu }) {
  const make = (id, label) => {
    const s = document.createElement('section');
    s.id = id; s.className = 'res-screen'; s.dataset.transition = 'scale';
    s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', label);
    document.body.appendChild(s);
    ui.register({ id, el: s, modal: true, onBack: () => false });        // Esc does not dismiss a result
    return s;
  };
  const win = make('missionComplete', 'Mission complete'), lose = make('gameOver', 'Game over');
  let last = null;

  function winHtml(v) {
    const stars = v.stars.map((on, i) => `<span class="res__star${on ? ' is-on' : ''}" style="--i:${i}">${icon('star')}</span>`).join('');
    const goals = v.starGoals.length ? `<ul class="res__goals">${v.starGoals.map(g => `<li class="${g.on ? 'is-on' : ''}">${icon(g.on ? 'check' : 'x')}<span>${esc(g.label)}</span></li>`).join('')}</ul>` : '';
    const buttons = (v.canNext ? btn('next', 'Next mission', 'arrow-right', '', true) : '') +
      btn('retry', 'Retry', 'retry', 'btn--secondary', false) +
      btn('campaign', v.isLast ? 'Campaign complete' : 'Campaign', 'map', v.canNext ? 'btn--secondary' : '', !v.canNext) +
      (onMenu ? btn('menu', 'Menu', 'home', 'btn--ghost', false) : '');
    return `<div class="card res"><p class="card__meta">${esc(v.level.name)}</p><h2 class="res__title">${esc(v.title)}</h2>` +
      `<div class="res__stars" role="img" aria-label="${v.starCount} of 3 stars">${stars}</div>` +
      `<div class="res__grade g-${esc(v.grade)}" aria-label="Grade ${esc(v.grade)}">${esc(v.grade)}</div>` +
      (v.newBest ? '<span class="pill pill--success">New best score</span>' : '') +
      rowsHtml(v.rows) + rewardHtml(v.reward) + goals +
      (v.isLast ? '<p class="res__note">You finished the whole campaign!</p>' : '') +
      `<div class="res__actions">${buttons}</div></div>`;
  }
  function loseHtml(v) {
    const reach = v.progressPct === null ? '' : `<p class="res__reach">Reached ${v.progressPct}% of the route</p><div class="bar bar--danger" style="--value:${v.progressPct}"><div class="bar__fill"></div></div>`;
    return `<div class="card res res--lose"><p class="card__meta">${esc(v.level.name)}</p><h2 class="res__title">${esc(v.title)}</h2>` +
      `<p class="res__reason">${icon('alert')}<span>${esc(v.reasonText)}</span></p>${reach}` + rowsHtml(v.rows) + rewardHtml(v.reward && v.reward.coins > 0 ? v.reward : null) +
      `<div class="res__actions">${btn('retry', 'Retry', 'retry', '', true)}${btn('campaign', 'Campaign', 'map', 'btn--secondary', false)}${onMenu ? btn('menu', 'Menu', 'home', 'btn--ghost', false) : ''}</div></div>`;
  }

  const handle = e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'retry') onRetry(); else if (a === 'next' && last && last.nextId !== null) onNext(last.nextId);
    else if (a === 'campaign') onCampaign(); else if (a === 'menu' && onMenu) onMenu();
  };
  win.addEventListener('click', handle); lose.addEventListener('click', handle);

  return {
    show(res) {
      const v = last = data.resultView(res);
      if (v.won) { win.innerHTML = winHtml(v); ui.show('missionComplete'); }
      else { lose.innerHTML = loseHtml(v); ui.show('gameOver'); }
      return v;
    },
    hideAll() { ui.hide('missionComplete'); ui.hide('gameOver'); }
  };
}
