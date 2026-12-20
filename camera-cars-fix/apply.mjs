// apply.mjs - camera fix v2 (4 cameras) + Sketchfab cars (no Porsche, black-car fix).
// Run from the game folder (where index.html is):   node camera-cars-fix/apply.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.cwd();
if (!fs.existsSync(path.join(root, 'index.html')) || !fs.existsSync(path.join(root, 'src'))) {
  console.error('ERROR: run this from the game folder (the one containing index.html and src/).'); process.exit(1);
}
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = path.join(root, 'backups', 'before-camera-cars-v2-' + stamp);
const backup = rel => { const f = path.join(root, rel); if (fs.existsSync(f)) { const b = path.join(backupDir, rel); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(f, b); } };

// 1) whole-file replacements
const changesDir = path.join(here, 'changes');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const file of walk(changesDir)) {
  const rel = path.relative(changesDir, file), dest = path.join(root, rel);
  backup(rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(file, dest);
  console.log('updated  ', rel);
}

// 2) small in-place edits (exact text; skipped with a warning if the text is not found / already applied)
const edit = (rel, from, to, marker) => {
  const f = path.join(root, rel);
  if (!fs.existsSync(f)) return console.log('WARNING  ', rel, 'not found');
  let s = fs.readFileSync(f, 'utf8');
  if (s.includes(marker)) return console.log('already  ', rel);
  if (!s.includes(from)) return console.log('WARNING  ', rel, '- expected text not found, edit skipped');
  backup(rel); fs.writeFileSync(f, s.replace(from, to)); console.log('edited   ', rel);
};
edit('src/systems/SettingsStore.js', "['firstPerson', 'hood', 'thirdPerson'].includes(r.preferredCamera)", "['firstPerson', 'hood', 'thirdPerson', 'classic'].includes(r.preferredCamera)", "'classic'].includes");
edit('src/ui/SettingsScreen.js', "['thirdPerson', 'Chase']]", "['thirdPerson', 'Chase'], ['classic', 'Classic']]", "['classic', 'Classic']");
const gl = '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js"></script>';
edit('index.html', gl, gl + '\n  <script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/DRACOLoader.js"></script>\n  <script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/meshopt_decoder.js"></script>', 'DRACOLoader.js');

// 3) models: copy Sketchfab cars into models/ (Porsche removed)
const MAP = {
  'stylized_car.glb': 'sk_stylized.glb',
  'sports_lite.glb': 'sk_sportslite.glb',
  'bugatti_bolide_free_3d___low_poly_-_low_details.glb': 'sk_bolide.glb'
};
fs.mkdirSync(path.join(root, 'models'), { recursive: true });
for (const [from, to] of Object.entries(MAP)) {
  const src = path.join(root, 'assets', 'models-incoming', from);
  if (!fs.existsSync(src)) { console.log('MISSING  ', 'assets/models-incoming/' + from, '<- this car will NOT appear; check the file name'); continue; }
  fs.copyFileSync(src, path.join(root, 'models', to));
  console.log('model    ', to, (fs.statSync(src).size / 1048576).toFixed(1) + ' MB');
}
const por = path.join(root, 'models', 'sk_porsche.glb'); if (fs.existsSync(por)) { fs.unlinkSync(por); console.log('removed   models/sk_porsche.glb'); }

// 4) tests
let failed = false;
for (const t of ['cameraLogicTests', 'cameraControllerTests', 'vehicleTests', 'vehicleManagerTests']) {
  const p = path.join(root, 'src', 'game', t + '.js');
  if (!fs.existsSync(p)) continue;
  const r = spawnSync(process.execPath, [p], { encoding: 'utf8' });
  console.log(r.status === 0 ? 'PASS     ' : 'FAIL     ', t); if (r.status !== 0) { failed = true; console.log(r.stdout + r.stderr); }
}
console.log(failed ? '\nSome tests failed - originals are in ' + backupDir : '\nDone. Backup: ' + path.relative(root, backupDir) + '\nRestart the server, then Ctrl+F5 in the browser.');
