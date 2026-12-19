// Adds the optional wc_ramp model to src/ModelLibrary.js. Safe to run twice. Run from the game folder: node tools/apply5C.mjs
import fs from 'node:fs';
const f = process.argv[2] || 'src/ModelLibrary.js';
let s = fs.readFileSync(f, 'utf8');
if (s.includes("'wc_ramp'")) { console.log('already patched'); process.exit(0); }
const a = "'wc_gate-finish': { width: 15.6, spanX: true },";
if (!s.includes(a)) { console.error('anchor line not found in ' + f + ' - add  \'wc_ramp\': { width: 3.0 },  to SEA_SPECS by hand'); process.exit(1); }
s = s.replace(a, a + "\n  'wc_ramp': { width: 3.0 },                       // optional: RampManager falls back to a generated wedge");
fs.writeFileSync(f, s);
console.log('patched ' + f);
