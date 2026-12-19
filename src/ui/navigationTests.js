// navigationTests.js - run with: node src/ui/navigationTests.js   (pure back-stack rules)
import { createNav } from './navigation.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };
const meta = { menu: {}, map: {}, garage: {}, hud: {}, pause: { modal: true }, confirm: { modal: true }, settings: {} };
const mk = () => createNav(meta);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

{ const n = mk(), d = n.push('menu');
  ok('first push opens it', eq(d.opened, ['menu']) && eq(d.closed, []) && n.top === 'menu' && d.changed); }
{ const n = mk(); n.push('menu'); const d = n.push('map');
  ok('non-modal push closes the screen below, keeps it on the stack', eq(d.opened, ['map']) && eq(d.closed, ['menu']) && eq(n.stack, ['menu', 'map']));
  const b = n.back();
  ok('back reopens the previous screen', eq(b.opened, ['menu']) && eq(b.closed, ['map']) && n.top === 'menu'); }
{ const n = mk(); n.push('hud'); const d = n.push('pause');
  ok('modal pause keeps the HUD visible', eq(d.opened, ['pause']) && eq(d.closed, []) && eq(n.visible(), ['hud', 'pause']));
  const b = n.back();
  ok('closing pause only closes pause', eq(b.closed, ['pause']) && eq(b.opened, []) && eq(n.visible(), ['hud'])); }
{ const n = mk(); n.push('menu'); n.push('settings'); n.push('confirm');
  ok('modal over a screen: both visible, menu hidden', eq(n.visible(), ['settings', 'confirm'])); }
{ const n = mk(); n.push('menu');
  ok('root never pops', n.back().changed === false && n.top === 'menu' && !n.canBack); }
{ const n = mk(); n.push('menu');
  ok('pushing the same top again is a no-op', n.push('menu').changed === false && eq(n.stack, ['menu'])); }
{ const n = mk(); n.push('menu'); n.push('map'); n.push('garage'); n.push('map');
  ok('revisiting a screen never duplicates it (menu,garage,map)', eq(n.stack, ['menu', 'garage', 'map'])); }
{ const n = mk(); n.push('menu'); n.push('map');
  const d = n.replace('garage');
  ok('replace swaps the top without growing the stack', eq(n.stack, ['menu', 'garage']) && eq(d.closed, ['map']) && eq(d.opened, ['garage'])); }
{ const n = mk(); n.push('menu'); n.push('map'); n.push('garage');
  const d = n.home('menu');
  ok('home clears the stack to one root', eq(n.stack, ['menu']) && eq(d.opened, ['menu']) && eq(d.closed, ['garage'])); }
{ const n = mk(); n.push('hud'); n.push('pause');
  const d = n.remove('pause');
  ok('remove(id) closes a screen from anywhere', eq(n.stack, ['hud']) && eq(d.closed, ['pause'])); }
{ const n = mk(); n.push('hud'); n.push('pause'); const d = n.clear();
  ok('clear closes everything visible', eq(d.closed, ['hud', 'pause']) && n.top === null && eq(n.stack, [])); }
{ const n = mk(); n.push('menu'); n.push('map');
  const s = n.stack; s.push('x');
  ok('stack getter returns a copy', eq(n.stack, ['menu', 'map'])); }
{ const n = mk(); n.push('hud'); n.push('pause'); n.push('confirm'); n.back(); n.back();
  ok('pause -> confirm -> back -> back returns to the bare HUD', eq(n.visible(), ['hud'])); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

