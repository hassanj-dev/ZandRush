// UIManager.js - screen registry, show/hide transitions and a back-stack (logic in navigation.js).
// Screens are plain elements; the manager adds .screen, toggles [hidden] + .is-open (CSS does the animation), and never
// touches the 3D scene or game state. Nothing runs at import time: call createUIManager() after the DOM exists.
// Esc / hardware-back is NOT handled here: InputManager owns all key listeners and should call ui.back().
import { createNav } from './navigation.js';

export function createUIManager({ doc = document, duration = 220 } = {}) {
  const screens = new Map(), meta = {}, nav = createNav(meta), listeners = [];
  let reduce = null;                                          // null = follow the OS, true/false = user setting
  const prefersReduced = () => { try { const w = doc.defaultView; return !!(w && w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
  const dur = () => (reduce === true || (reduce === null && prefersReduced()) ? 0 : duration);

  function setOpen(s, on) {
    clearTimeout(s.timer);
    if (on) {
      if (s.open) return;
      s.open = true; s.el.hidden = false; s.el.setAttribute('aria-hidden', 'false');
      void s.el.offsetWidth;                                  // reflow so the transition starts from the closed state
      s.el.classList.add('is-open');
      const f = s.el.querySelector('[data-autofocus]') || s.el.querySelector('button:not([disabled])');
      if (f && f.focus) { try { f.focus({ preventScroll: true }); } catch (e) {} }
      if (s.onShow) s.onShow();
    } else {
      if (!s.open) return;
      s.open = false; s.el.classList.remove('is-open'); s.el.setAttribute('aria-hidden', 'true');
      const d = dur();
      if (d > 0) s.timer = setTimeout(() => { if (!s.open) s.el.hidden = true; }, d); else s.el.hidden = true;
      if (s.onHide) s.onHide();
    }
  }
  function run(diff) {
    diff.closed.forEach(id => { const s = screens.get(id); if (s) setOpen(s, false); });
    diff.opened.forEach(id => { const s = screens.get(id); if (s) setOpen(s, true); });
    if (diff.changed) listeners.slice().forEach(fn => fn({ top: nav.top, stack: nav.stack }));
    return diff.changed;
  }
  const known = id => { if (screens.has(id)) return true; console.warn('[ui] unknown screen "' + id + '"'); return false; };

  // def: { id, el (element or element id), modal, onShow, onHide, onBack }. onBack() may return false to refuse going back.
  function register(def) {
    const el = typeof def.el === 'string' ? doc.getElementById(def.el) : def.el;
    if (!el) { console.warn('[ui] screen "' + def.id + '" has no element'); return false; }
    const s = { id: def.id, el, open: false, timer: 0, onShow: def.onShow, onHide: def.onHide, onBack: def.onBack };
    el.classList.add('screen'); if (def.modal) el.classList.add('screen--modal');
    el.hidden = true; el.setAttribute('aria-hidden', 'true');
    el.addEventListener('click', e => {                         // declarative navigation: data-back / data-goto="screenId"
      const b = e.target.closest && e.target.closest('[data-back],[data-goto]');
      if (!b || !el.contains(b)) return;
      if (b.hasAttribute('data-back')) api.back(); else api.show(b.getAttribute('data-goto'));
    });
    screens.set(def.id, s); meta[def.id] = { modal: !!def.modal };
    return true;
  }

  const api = {
    register,
    show: id => known(id) && run(nav.push(id)),
    replace: id => known(id) && run(nav.replace(id)),
    home: id => known(id) && run(nav.home(id)),
    hide: id => run(nav.remove(id)),
    clear: () => run(nav.clear()),
    back() {
      const t = screens.get(nav.top);
      if (t && t.onBack && t.onBack() === false) return false;   // the screen handles "back" itself (e.g. Pause = resume)
      return run(nav.back());
    },
    current: () => nav.top,
    stack: () => nav.stack,
    canBack: () => nav.canBack,
    has: id => screens.has(id),
    isOpen: id => !!(screens.get(id) && screens.get(id).open),
    onChange: fn => { listeners.push(fn); },
    // true / false = user setting (Settings > Reduce motion), null = follow the OS
    setReduceMotion(v) {
      reduce = v === null || v === undefined ? null : !!v;
      const d = doc.documentElement;
      if (reduce === null) delete d.dataset.reduceMotion; else d.dataset.reduceMotion = String(reduce);
    },
    // Settings > UI scale (0.8 .. 1.25): everything sized in rem follows
    setUiScale(v) {
      const k = Math.min(1.25, Math.max(0.8, Number(v) || 1));
      doc.documentElement.style.setProperty('--ui-scale', String(k));
      return k;
    }
  };
  return api;
}

