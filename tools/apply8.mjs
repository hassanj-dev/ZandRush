// Phase 8 wiring: index.html (fonts, title, favicon, theme colour) + main.js (icon sprite + UIManager). All-or-nothing, safe to run twice.
// Run from the game folder: node tools/apply8.mjs
import fs from 'node:fs';
const F = { html: 'index.html', mn: 'src/main.js' };
const rep = (a, b) => s => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`anchor found ${n}x (need exactly 1): ${a.slice(0, 90)}`);
  return s.replace(a, () => b);
};
const FAV = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23FF873E'/%3E%3Cpath d='M9 24V8l14 5-14 5' fill='%230B1423'/%3E%3C/svg%3E";
const HTML = [
  rep('<title>Desert Racer</title>', '<title>Desert Delivery</title>\n  <meta name="theme-color" content="#0B1423">\n  <link rel="icon" href="' + FAV + '">\n  <link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Outfit:wght@500;600;700&display=swap">'),
  rep('<h1>Desert Racer</h1>', '<h1>Desert Delivery</h1>')
];
const MN = [
  rep("import { createHUD } from './ui/HUD.js';", "import { createHUD } from './ui/HUD.js';\nimport { mountIcons } from './ui/icons.js'; /*8*/\nimport { createUIManager } from './ui/UIManager.js';"),
  rep('const hud = createHUD();', 'mountIcons();                                               // SVG sprite for icon()\n  const ui = createUIManager();                               // screen registry + back-stack (screens are registered in Phase 9)\n  const hud = createHUD();'),
  rep('window.__dbg = {', 'window.__dbg = {\n      ui,')
];
function run(file, steps, mark) {
  const s0 = fs.readFileSync(file, 'utf8');
  if (s0.includes(mark)) { console.log(file + ': already patched'); return null; }
  return steps.reduce((s, f) => f(s), s0);
}
const out = [];
try { out.push([F.html, run(F.html, HTML, '<title>Desert Delivery</title>')]); out.push([F.mn, run(F.mn, MN, '/*8*/')]); }
catch (e) { console.error('NOT patched (nothing written): ' + e.message); process.exit(1); }
for (const [f, s] of out) if (s !== null) { fs.writeFileSync(f, s); console.log('patched ' + f); }
