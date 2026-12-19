// apply8B.mjs - wires the loading screen into src/main.js. Run from the game folder: node tools/apply8B.mjs
import fs from 'fs';
const P = 'src/main.js';
if (!fs.existsSync(P)) { console.log('src/main.js not found - run this from the game folder'); process.exit(1); }
let src = fs.readFileSync(P, 'utf8');
const nl = src.includes('\r\n') ? '\r\n' : '\n';
if (src.includes('LoadingScreen.js')) { console.log('already patched: nothing to do'); process.exit(0); }
const lines = src.split(/\r?\n/);

// 1) import + hook after the last top-level import line
let lastImport = -1;
lines.forEach((l, i) => { if (/^import\s/.test(l)) lastImport = i; });
let didHook = false;
if (lastImport >= 0) {
  lines.splice(lastImport + 1, 0,
    "import { createLoadTracker, hookGLTFLoader, bindLoadingScreen } from './ui/LoadingScreen.js';",
    "const loadTracker = createLoadTracker();",
    "hookGLTFLoader(THREE, loadTracker);          // must run before models start loading",
    "const loading = bindLoadingScreen(loadTracker);");
  didHook = true;
  console.log('patched: import + hook (after line ' + (lastImport + 1) + ')');
} else console.log('NOT patched: no import line found in main.js');

// 2) loading.finish() right after a statement-level onModelsReady call
let didFinish = false;
for (let i = 0; i < lines.length; i++) {
  const m = /^(\s*)(?:\w+\.)*onModelsReady\(\s*\)\s*;\s*$/.exec(lines[i]);
  if (m) { lines.splice(i + 1, 0, m[1] + 'loading.finish();'); didFinish = true; console.log('patched: loading.finish() after line ' + (i + 1)); break; }
}
if (!didFinish) {
  const hit = lines.map((l, i) => [l, i + 1]).filter(([l]) => /onModelsReady/.test(l));
  console.log('NOT patched: loading.finish(). Lines mentioning onModelsReady:');
  hit.forEach(([l, n]) => console.log('  ' + n + ': ' + l.trim()));
  console.log('Send me those lines, or add "loading.finish();" yourself right after the models-ready call.');
}
if (didHook) {
  fs.copyFileSync(P, P + '.bak');
  fs.writeFileSync(P, lines.join(nl));
  console.log('saved src/main.js (backup: src/main.js.bak)');
}
