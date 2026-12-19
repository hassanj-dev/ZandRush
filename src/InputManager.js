// InputManager.js - the ONLY owner of keyboard / touch / pointer listeners.
import { $, clamp } from './utils.js';
import { S } from './game/GameState.js';

export function createInput({ onStart }) {
  const keys = {};
  const held = {};                                           // on-screen action buttons: accel | brake | hand | nitro
  let touchDir = 0, touchId = null;
  const isTouch = 'ontouchstart' in window || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
  if (isTouch) { $('touch').classList.add('enabled'); $('actions').classList.add('enabled'); }

  const getDir = () => clamp((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touchDir, -1, 1);
  const getThrottle = () => !!(keys.up || held.accel);       // W / ArrowUp / GAS button
  const getBrake = () => !!(keys.down || held.brake);        // S / ArrowDown / BRAKE button
  const getHandbrake = () => !!(keys.hand || held.hand);     // Space / DRIFT button
  const getNitro = () => !!(keys.nitro || held.nitro);       // Shift / NITRO button

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'hand', ShiftLeft: 'nitro', ShiftRight: 'nitro'
  };

  window.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    const k = KEYMAP[e.code];
    // handbrake / nitro only count while playing, so the Space that starts a run is not also a drift
    if (k && (k !== 'hand' && k !== 'nitro' || S.state === 'play')) keys[k] = true;
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat &&
        (S.state === 'menu' || S.state === 'over' || S.state === 'win')) onStart();
  });
  window.addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });

  function releaseAll() {
    keys.left = keys.right = keys.up = keys.down = keys.hand = keys.nitro = false;
    touchDir = 0; touchId = null;
    document.querySelectorAll('#actions .act').forEach(b => { held[b.dataset.act] = false; b.classList.remove('on'); });
  }
  window.addEventListener('blur', releaseAll);

  // on-screen buttons are <button>s, so the screen-half steering below ignores their pointers
  document.querySelectorAll('#actions .act').forEach(b => {
    const act = b.dataset.act;
    const on = e => { e.preventDefault(); held[act] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (err) {} };
    const off = () => { held[act] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });

  const setTouch = e => { touchDir = e.clientX < window.innerWidth / 2 ? -1 : 1; };
  window.addEventListener('pointerdown', e => {
    if (S.state !== 'play' || e.target.closest('button')) return;
    touchId = e.pointerId; setTouch(e);
  });
  window.addEventListener('pointermove', e => { if (e.pointerId === touchId) setTouch(e); });
  const endTouch = e => { if (e.pointerId === touchId) { touchId = null; touchDir = 0; } };
  window.addEventListener('pointerup', endTouch);
  window.addEventListener('pointercancel', endTouch);

  return { getDir, getThrottle, getBrake, getHandbrake, getNitro, reset: releaseAll, isTouch };
}
