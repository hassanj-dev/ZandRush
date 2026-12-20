// CampaignScreen.js - campaign map (Phase 9.4). DOM only; all data comes from screenLogic view models.
import { icon } from './icons.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const starsHtml = (flags, cls) => {
  const n = flags.filter(Boolean).length;
  return `<span class="stars${cls ? ' ' + cls : ''}" role="img" aria-label="${n} of ${flags.length} stars">${flags.map(on => `<span class="star${on ? ' is-on' : ''}">${icon('star')}</span>`).join('')}</span>`;
};
const STATE_TEXT = { locked: 'Locked', available: 'Available', complete: 'Completed' };

export function createCampaignScreen({ ui, data, onPlay, onBack, id = 'campaign' }) {
  const el = document.createElement('section');
  el.id = id; el.className = 'cmp'; el.dataset.transition = 'slide-left'; el.setAttribute('aria-label', 'Campaign');
  el.innerHTML =
    '<header class="cmp__head"><button type="button" class="btn btn--ghost btn--icon" data-act="back" aria-label="Back">' + icon('arrow-left') + '</button>' +
    '<h2 class="screen__title">Campaign</h2><span class="pill pill--warning pill--lg cmp__total"></span></header>' +
    '<div class="cmp__body"><ol class="cmp__path"></ol><aside class="card cmp__detail" aria-live="polite"></aside></div>';
  document.body.appendChild(el);
  const path = el.querySelector('.cmp__path'), detail = el.querySelector('.cmp__detail'), total = el.querySelector('.cmp__total');
  let sel = null, nodes = [];

  const nodeHtml = n => {
    const face = n.state === 'locked' ? icon('lock') : n.state === 'complete' ? icon('check') : n.boss ? 'B' : String(n.number);
    return `<li class="cmp__node is-${n.state}${n.boss ? ' is-boss' : ''}${n.current ? ' is-current' : ''}${String(n.id) === sel ? ' is-selected' : ''}">` +
      `<button type="button" class="cmp__dot" data-node="${esc(n.id)}"${n.current ? ' data-autofocus' : ''} aria-current="${String(n.id) === sel}" aria-label="${n.boss ? 'Boss level' : 'Mission'} ${n.number}, ${esc(n.name)}, ${STATE_TEXT[n.state]}, ${n.stars} of 3 stars">${face}</button>` +
      `<span class="cmp__name">${esc(n.name)}</span>${starsHtml(n.flags, 'stars--sm')}</li>`;
  };

  function detailHtml(n) {
    const locked = n.state === 'locked';
    const statePill = locked ? `<span class="pill">${icon('lock')} Locked</span>`
      : n.state === 'complete' ? `<span class="pill pill--success">${icon('check')} Completed</span>` : `<span class="pill pill--primary">Available</span>`;
    const facts = [['Distance', n.length + ' m'], ['Weather', n.weather], ['Hearts', n.maxHealth]].filter(f => f[1] !== '' && f[1] !== undefined && f[1] !== null);
    return `<p class="card__meta">Mission ${n.number}</p><h3 class="card__title">${esc(n.name)}</h3>` +
      `<div class="cmp__tags">${statePill}<span class="pill pill--warning">${icon('flame')} ${esc(n.difficulty.label)}</span>${n.boss ? `<span class="pill pill--danger">BOSS: ${esc(n.bossName)}</span>` : ''}</div>` +
      `<div class="cmp__stars">${starsHtml(n.flags)}</div>` +
      `<dl class="cmp__facts">${facts.map(f => `<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>` +
      (n.reward > 0 ? `<div class="cmp__reward">${icon('coin')}<b>${n.reward}</b> coins reward</div>` : '') +
      (n.biomes.length ? `<ul class="cmp__biomes">${n.biomes.map(b => `<li class="pill">${esc(b.name)}</li>`).join('')}</ul>` : '') +
      `<h4 class="cmp__h">Objectives</h4><ul class="cmp__goals">${n.goals.map(g => `<li>${icon('flag')}<span>${esc(g)}</span></li>`).join('')}</ul>` +
      (n.starGoals.length ? `<h4 class="cmp__h">Star goals</h4><ul class="cmp__goals">${n.starGoals.map(g => `<li class="${g.on ? 'is-on' : ''}">${icon('star')}<span>${esc(g.label)}</span></li>`).join('')}</ul>` : '') +
      (n.bestScore ? `<p class="card__meta">Best score: ${Math.round(n.bestScore).toLocaleString('en-US')}</p>` : '') +
      `<button type="button" class="btn btn--lg btn--block" data-play${locked ? ' disabled' : ''}>${icon('play')}<span>${n.state === 'complete' ? 'Replay' : 'Play'}</span></button>` +
      (locked && n.unlockHint ? `<p class="card__meta cmp__hint">${esc(n.unlockHint)}</p>` : '');
  }

  function render() {
    nodes = data.nodes();
    if (!nodes.some(n => String(n.id) === sel)) { const c = nodes.find(n => n.current) || nodes[nodes.length - 1]; sel = c ? String(c.id) : null; }
    total.innerHTML = icon('star') + ' ' + nodes.reduce((a, n) => a + n.stars, 0) + ' / ' + nodes.length * 3;
    path.innerHTML = nodes.map(nodeHtml).join('');
    const n = nodes.find(x => String(x.id) === sel);
    detail.innerHTML = n ? detailHtml(n) : '';
  }

  el.addEventListener('click', e => {
    const t = e.target;
    if (!t || !t.closest) return;
    const dot = t.closest('[data-node]');
    if (dot) { sel = dot.dataset.node; render(); const b = path.querySelector('[data-node="' + sel + '"]'); if (b) b.focus({ preventScroll: true }); return; }
    if (t.closest('[data-act="back"]')) { if (ui.canBack()) ui.back(); else if (onBack) onBack(); return; }
    if (t.closest('[data-play]')) { const n = nodes.find(x => String(x.id) === sel); if (n && n.state !== 'locked') onPlay(n.id); }
  });

  ui.register({ id, el, onBack: () => { if (ui.canBack()) return; if (onBack) onBack(); return false; } });
  return {
    el, refresh: render,
    open() { render(); ui.show(id); },
    openHome() { render(); ui.home(id); },
    select(levelId) { sel = String(levelId); render(); }
  };
}

