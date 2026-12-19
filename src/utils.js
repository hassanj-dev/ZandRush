// utils.js - small pure helpers. Imports only config. THREE is a global.
import { LANES, LANE_WIDTH } from './config/GameConfig.js';

export const $ = id => document.getElementById(id);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const shuffle = arr => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
export const laneX = i => (i - (LANES - 1) / 2) * LANE_WIDTH;
export const lin = hex => new THREE.Color(hex).convertSRGBToLinear();

export function showFatal(msg) {
  const d = document.createElement('div');
  d.id = 'fatal';
  d.textContent = msg;
  document.body.appendChild(d);
}

