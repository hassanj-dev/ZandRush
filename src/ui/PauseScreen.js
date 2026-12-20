// PauseScreen.js - accessible pause overlay backed by UIManager.
import { icon } from './icons.js';

export function createPauseScreen({ ui, onResume, onRestart, onMenu, id = 'pause' }) {
  const el = document.createElement('section');
  el.id = id;
  el.className = 'res-screen pause-screen';
  el.dataset.transition = 'scale';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Game paused');
  el.innerHTML = `<div class="card res pause-card"><p class="card__meta">TAKE A BREATHER</p><h2 class="res__title">PAUSED</h2><p class="pause-copy">Your delivery is waiting right here.</p><div class="res__actions"><button type="button" class="btn" data-act="resume" data-autofocus>${icon('play')}<span>Resume</span></button><button type="button" class="btn btn--secondary" data-act="restart">${icon('retry')}<span>Restart drive</span></button><button type="button" class="btn btn--ghost" data-act="menu">${icon('home')}<span>Main menu</span></button></div></div>`;
  document.body.appendChild(el);

  function closeAndResume() {
    if (typeof onResume === 'function') onResume();
    ui.hide(id);
  }

  el.addEventListener('click', event => {
    const button = event.target && event.target.closest ? event.target.closest('[data-act]') : null;
    if (!button) return;
    if (button.dataset.act === 'resume') closeAndResume();
    else if (button.dataset.act === 'restart' && typeof onRestart === 'function') { ui.hide(id); onRestart(); }
    else if (button.dataset.act === 'menu' && typeof onMenu === 'function') { ui.hide(id); onMenu(); }
  });

  ui.register({
    id,
    el,
    modal: true,
    onBack: () => { closeAndResume(); return false; }
  });

  return { el, open() { ui.show(id); }, close: () => ui.hide(id) };
}
