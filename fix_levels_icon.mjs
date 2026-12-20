// fix_levels_icon.mjs - run from the project root:  node fix_levels_icon.mjs
// Gives the LEVELS menu button a Lucide "flag" icon, same style as GARAGE / SETTINGS / ACHIEVEMENTS / DAILY.
import fs from 'node:fs';
import path from 'node:path';

const FILE = 'zandrush-ui.css';
if (!fs.existsSync(FILE)) { console.error('Run this from the project root (zandrush-ui.css not found).'); process.exit(1); }
let s = fs.readFileSync(FILE, 'utf8');
if (s.includes('#levelsBtn { --zr-ico')) { console.log('Already applied.'); process.exit(0); }

const bdir = 'backups/before-levels-icon-' + new Date().toISOString().replace(/[:.]/g, '-');
fs.mkdirSync(bdir, { recursive: true }); fs.copyFileSync(FILE, path.join(bdir, FILE));

// lucide "flag"
const svg = "%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22black%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z%22/%3E%3Cline x1=%224%22 x2=%224%22 y1=%2222%22 y2=%2215%22/%3E%3C/svg%3E";
const nl = s.includes('\r\n') ? '\r\n' : '\n';
fs.writeFileSync(FILE, s.replace(/\s*$/, nl) + nl + '.menu-overlay #levelsBtn { --zr-ico: url("data:image/svg+xml,' + svg + '"); }' + nl);
console.log('Done. Hard-refresh (Ctrl+F5): LEVELS now has a flag icon.');
