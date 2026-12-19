// InputManager.js - the ONLY owner of keyboard / touch / pointer listeners.
import { $, clamp } from './utils.js';
import { S } from './game/GameState.js';

export function createInput({ onStart }) {
  const keys = {};
  let touchDir = 0, touchId = null;
  const isTouch = 'ontouchstart' in window || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
  if (isTouch) $('touch').classList.add('enabled');

  const getDir = () => clamp((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touchDir, -1, 1);
  const getThrottle = () => !!keys.up;                       // W / ArrowUp (mobile accel button comes in 5C)
  const getBrake = () => !!keys.down;                        // S / ArrowDown

  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };

  window.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = true;
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat &&
        (S.state === 'menu' || S.state === 'over' || S.state === 'win')) onStart();
  });
  window.addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
  window.addEventListener('blur', () => { keys.left = keys.right = keys.up = keys.down = false; touchDir = 0; touchId = null; });

  const setTouch = e => { touchDir = e.clientX < window.innerWidth / 2 ? -1 : 1; };
  window.addEventListener('pointerdown', e => {
    if (S.state !== 'play' || e.target.closest('button')) return;
    touchId = e.pointerId; setTouch(e);
  });
  window.addEventListener('pointermove', e => { if (e.pointerId === touchId) setTouch(e); });
  const endTouch = e => { if (e.pointerId === touchId) { touchId = null; touchDir = 0; } };
  window.addEventListener('pointerup', endTouch);
  window.addEventListener('pointercancel', endTouch);

  function reset() { touchDir = 0; touchId = null; keys.up = keys.down = false; }
  return { getDir, getThrottle, getBrake, reset, isTouch };
}
