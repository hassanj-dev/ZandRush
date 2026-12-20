// add_levels_button.mjs - run from the project root:  node add_levels_button.mjs
// Adds a LEVELS button to the main menu footer (next to GARAGE) that opens the level-select screen.
import fs from 'node:fs';
import path from 'node:path';

for (const f of ['index.html', 'src/main.js']) if (!fs.existsSync(f)) { console.error('Run this from the project root (' + f + ' not found).'); process.exit(1); }

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const bdir = 'backups/before-levels-button-' + stamp;
for (const f of ['index.html', 'src/main.js']) { fs.mkdirSync(path.dirname(path.join(bdir, f)), { recursive: true }); fs.copyFileSync(f, path.join(bdir, f)); }
console.log('Backup saved in ' + bdir);

let failed = 0;
function edit(file, from, to, label) {
  let s = fs.readFileSync(file, 'utf8');
  const crlf = s.includes('\r\n');
  if (crlf) { from = from.replace(/\n/g, '\r\n'); to = to.replace(/\n/g, '\r\n'); }
  if (s.includes(to)) { console.log('  skip (already applied): ' + label); return; }
  if (s.split(from).length !== 2) { console.error('  FAILED (text not found exactly once): ' + label); failed++; return; }
  fs.writeFileSync(file, s.replace(from, () => to)); console.log('  ok: ' + label);
}

edit('index.html',
  '          <button id="garageBtn" class="btn btn--secondary btn--sm" type="button">GARAGE</button>\n',
  '          <button id="levelsBtn" class="btn btn--secondary btn--sm" type="button">LEVELS</button>\n' +
  '          <button id="garageBtn" class="btn btn--secondary btn--sm" type="button">GARAGE</button>\n',
  'LEVELS button in main menu');

edit('src/main.js',
  "  if (garageBtn) garageBtn.addEventListener('click', () => { garageBtn.blur(); garage.open(); });\n",
  "  const levelsBtn = $('levelsBtn');\n" +
  "  if (levelsBtn) levelsBtn.addEventListener('click', () => { levelsBtn.blur(); campaign.open(); });   // level-select map\n" +
  "  if (garageBtn) garageBtn.addEventListener('click', () => { garageBtn.blur(); garage.open(); });\n",
  'LEVELS button opens the level-select screen');

if (failed) { console.error('\n' + failed + ' edit(s) failed. Restore from ' + bdir + ' and send me the error.'); process.exit(2); }
console.log('\nDone. Hard-refresh the page (Ctrl+F5): the LEVELS button is in the bottom bar of the main menu.');
