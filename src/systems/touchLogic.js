// touchLogic.js - pure input rules for the touch controls (Phase 9.9). No DOM at import time: tested in Node.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// A pointer that starts on any of these is UI, never "steer by touching the screen side".
export const UI_SELECTOR = 'button, a, input, select, textarea, label, .screen, .overlay, #touch, #actions, #pauseBtn, [data-no-steer]';
export const isUiTarget = t => !!(t && typeof t.closest === 'function' && t.closest(UI_SELECTOR));
export const zoneDir = (x, width) => (width > 0 && x < width / 2 ? -1 : 1);
export const axis = ({ keyLeft, keyRight, btnLeft, btnRight, zone }) =>
  clamp((keyRight || btnRight ? 1 : 0) - (keyLeft || btnLeft ? 1 : 0) + (zone || 0), -1, 1);
