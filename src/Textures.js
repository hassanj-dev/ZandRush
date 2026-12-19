// Textures.js - canvas-drawn textures. THREE is a global; renderer is passed in (anisotropy).
import { LANES, ROAD_LEN, TEX_LEN } from './config/GameConfig.js';

function makeCanvasTex(renderer, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

export function roadTexture(renderer) {
  const t = makeCanvasTex(renderer, 512, 256, (g, w, h) => {
    g.fillStyle = '#b5604a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .06})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    g.fillStyle = '#f3dcc4'; g.fillRect(0, 0, 22, h); g.fillRect(w - 22, 0, 22, h);
    g.fillStyle = '#d9b9a0'; g.fillRect(22, 0, 4, h); g.fillRect(w - 26, 0, 4, h);
    g.fillStyle = '#fff3e0';
    for (let i = 1; i < LANES; i++) g.fillRect(i * w / LANES - 4, 28, 8, 120);
  });
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, ROAD_LEN / TEX_LEN);
  return t;
}

export function checkerTex(renderer, nx, ny) {
  const t = makeCanvasTex(renderer, 128, 128, (g, w) => {
    const s = w / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * s, y * s, s, s); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(nx, ny);
  return t;
}

export function stripeTex(renderer) {
  return makeCanvasTex(renderer, 128, 64, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff7a1a';
    for (let x = -h; x < w + h; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); }
  });
}

// Orange nitro label with yellow chevrons (wraps around the tank)
export function nitroLabelTexture(renderer) {
  return makeCanvasTex(renderer, 256, 128, (g, w, h) => {
    g.fillStyle = '#ff7a1a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d95f00'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
    g.strokeStyle = '#ffd21a'; g.lineWidth = 11; g.lineJoin = 'miter'; g.lineCap = 'butt';
    for (let col = 0; col < 4; col++) {
      const cx = col * w / 4 + w / 8;
      for (let k = 0; k < 3; k++) {
        const y = 28 + k * 30;
        g.beginPath(); g.moveTo(cx - 20, y + 16); g.lineTo(cx, y); g.lineTo(cx + 20, y + 16); g.stroke();
      }
    }
  });
}

