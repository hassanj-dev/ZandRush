// add_levels_debug.mjs - run from the project root:  node add_levels_debug.mjs
// Adds two ?debug console commands to src/main.js:
//   __dbg.levels()          table of all 50 campaign levels (+ data problems)
//   __dbg.levels('boss')    filters: 'boss' | 'open' | 'locked' | a level number
//   __dbg.level(12)         jump straight into level 12
import fs from 'node:fs';
import path from 'node:path';

const FILE = 'src/main.js';
if (!fs.existsSync(FILE)) { console.error('Run this from the project root (src/main.js not found).'); process.exit(1); }

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const bdir = 'backups/before-levels-debug-' + stamp;
fs.mkdirSync(path.join(bdir, 'src'), { recursive: true });
fs.copyFileSync(FILE, path.join(bdir, FILE));
console.log('Backup saved in ' + bdir);

const from = "      campaign: () => campaign.open(),\n";
const to = from + `      levels: filter => {   // dev: list campaign levels - levels() | levels('boss') | levels('open') | levels('locked') | levels(12)
        const keep = l => filter === undefined || (filter === 'boss' ? !!l.boss : filter === 'open' ? progress.isUnlocked(l.id) : filter === 'locked' ? !progress.isUnlocked(l.id) : l.id === +filter);
        const rows = LEVELS.filter(keep).map(l => {
          const b = levelManager.get(l.id);
          return { id: l.id, name: l.name, tier: l.difficultyLabel, valid: !!b, length: b ? b.length : 0,
            route: l.segments.map(s => s.biome[0].toUpperCase() + s.length).join(' '),   // D=desert G=green J=jungle S=sea
            weather: l.weather, coins: l.targetCoins, hearts: l.maxHealth, boss: l.boss ? l.boss.name : '',
            unlocked: progress.isUnlocked(l.id), stars: progress.getStars(l.id) };
        });
        console.table(rows);
        if (levelManager.problems.length) console.warn('[levels] problems to fix:\\n' + levelManager.problems.join('\\n'));
        else console.log('[levels] ' + rows.length + ' shown, no data problems');
        return rows;
      },
      level: id => { if (!levelManager.get(+id)) return 'no such level: ' + id; ui.clear(); game.start(+id); return 'started level ' + id; },   // dev: ignores unlocks
`;

let s = fs.readFileSync(FILE, 'utf8');
if (s.includes("      levels: filter =>")) { console.log('Already applied - nothing to do.'); process.exit(0); }
if (s.split(from).length !== 2) { console.error('FAILED: anchor line not found exactly once. Restore from ' + bdir); process.exit(2); }
fs.writeFileSync(FILE, s.replace(from, () => to));
console.log('Done. Open http://localhost:8000/?debug then type __dbg.levels() in the console.');
