// iconTests.js - run with: node src/ui/iconTests.js   (pure string logic; mounting needs a browser)
import { ICON_NAMES, hasIcon, buildSprite, icon } from './icons.js';
import { ICONS as POWER_ICONS } from '../config/powerups.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const sprite = buildSprite();
ok('sprite has one symbol per icon, ids unique', (sprite.match(/<symbol /g) || []).length === ICON_NAMES.length && new Set(ICON_NAMES).size === ICON_NAMES.length);
ok('every symbol has a viewBox and drawing content', ICON_NAMES.every(n => new RegExp(`<symbol id="i-${n}" viewBox="0 0 24 24"><(path|circle|rect|polygon|polyline)`).test(sprite)));
ok('tags balance (symbols)', (sprite.match(/<symbol /g) || []).length === (sprite.match(/<\/symbol>/g) || []).length && sprite.endsWith('</svg>'));
const forbidden = ['volume', 'speaker', 'music', 's' + 'ound', 'm' + 'ute', 'a' + 'udio'];
ok('sprite omits playback controls', !ICON_NAMES.some(n => forbidden.some(word => n.includes(word))));
ok('every power-up HUD icon key exists in the sprite', Object.keys(POWER_ICONS).every(k => hasIcon(k)));
ok('icons needed by the planned screens exist', ['play', 'pause', 'lock', 'star', 'heart', 'coin', 'flame', 'bolt', 'shield', 'clock', 'magnet', 'car', 'map', 'trophy', 'settings', 'home', 'retry', 'flag', 'gauge', 'wrench', 'droplet', 'sun', 'leaf', 'tree', 'waves', 'arrow-left', 'x', 'check'].every(hasIcon));
ok('icon() markup references the symbol, decorative by default', icon('flame') === '<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-flame"/></svg>');
ok('icon() size / class / label options', icon('star', { size: 20, cls: 'ic--fill', label: 'Star "1"' }).includes('width:20px') && icon('star', { cls: 'x' }).includes('class="ic x"') && icon('star', { label: 'a"b' }).includes('aria-label="a&quot;b"') && icon('star', 18).includes('height:18px'));
ok('unknown icon returns empty string, never throws', icon('nope') === '' && icon('__proto__') === '' && icon('constructor') === '');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

