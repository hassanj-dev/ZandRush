// AchievementToast.js - small queued banner for unlocks / completed challenges. DOM only; nothing runs at import time.
// show([{ kicker, title, sub, icon }]) - items play one after another. Sits above the result screens (z-index in achievements.css).
import { icon } from './icons.js';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createAchievementToast({ doc = document, duration = 3400, gap = 350 } = {}) {
  const el = doc.createElement('div');
  el.id = 'achToast'; el.className = 'ach-toast'; el.hidden = true;
  el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  doc.body.appendChild(el);
  const queue = []; let busy = false, timer = 0;

  function next() {
    const it = queue.shift();
    if (!it) { busy = false; return; }
    busy = true;
    el.innerHTML = `<span class="ach-toast__ico">${icon(it.icon || 'star')}</span><span class="ach-toast__txt"><span class="ach-toast__kick">${esc(it.kicker || '')}</span><b class="ach-toast__title">${esc(it.title || '')}</b>${it.sub ? `<span class="ach-toast__sub">${esc(it.sub)}</span>` : ''}</span>`;
    el.hidden = false; void el.offsetWidth; el.classList.add('is-on');
    timer = setTimeout(() => { el.classList.remove('is-on'); timer = setTimeout(() => { el.hidden = true; next(); }, gap); }, duration);
  }
  return {
    show(items) { (Array.isArray(items) ? items : [items]).forEach(i => { if (i) queue.push(i); }); if (!busy) next(); },
    clear() { queue.length = 0; clearTimeout(timer); busy = false; el.classList.remove('is-on'); el.hidden = true; }
  };
}

