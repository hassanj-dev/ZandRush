// hudSequenceTests.js - DOM test for the mission start/finish sequence and biome banner.
// Needs jsdom (devDependency):  npm install  then  npm run test:dom.  Skips with a message if jsdom is missing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

let JSDOM;
try { ({ JSDOM } = await import('jsdom')); } catch (e) { console.log('hudSequenceTests: SKIPPED (jsdom not installed; run npm install)'); process.exit(0); }
const root = fileURLToPath(new URL('../../', import.meta.url));
const html = fs.readFileSync(root + 'index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { pretendToBeVisual: true, url: 'http://localhost:8000/' });
globalThis.window = dom.window; globalThis.document = dom.window.document; globalThis.localStorage = dom.window.localStorage;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
const { createHUD } = await import('./HUD.js');
const hud = createHUD(), sleep = ms => new Promise(r => setTimeout(r, ms));
const seq = document.querySelector('.mission-sequence'), banner = document.querySelector('.biome-banner');
const val = () => seq.querySelector('.mission-sequence__value'), kick = () => seq.querySelector('.mission-sequence__kicker').textContent;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

let started = 0; hud.startSequence('DELIVERY', () => started++);
ok(!seq.hidden && val().textContent === '3' && started === 0, 'countdown starts at 3, run not started yet');
await sleep(1750); ok(started === 1, 'start callback fires once at GO');
await sleep(500); ok(seq.hidden, 'overlay hides after GO');

let a = 0, b = 0; hud.startSequence('A', () => a++); await sleep(300); hud.startSequence('B', () => b++); await sleep(2300);
ok(a === 0 && b === 1, 'restarting mid-countdown cancels the old sequence');

let done = 0; hud.finishSequence('DELIVERY COMPLETE', () => done++, 400, true);
ok(kick() === 'MISSION FINISHED' && !seq.classList.contains('is-fail') && val().querySelector('svg'), 'win: finished kicker + SVG check, no fail style');
await sleep(800); ok(done === 1 && seq.hidden, 'finish callback fires once, overlay hides');

hud.finishSequence('DELIVERY FAILED', () => done++, 400, false);
ok(kick() === 'MISSION FAILED' && seq.classList.contains('is-fail') && val().querySelector('svg'), 'loss: FAILED kicker + fail style + SVG icon (no success wording)');
ok(!/\u2713/.test(val().textContent), 'no text check glyph');
await sleep(800);

hud.finishSequence('X', () => done++, 1500); hud.reset(); await sleep(1700);
ok(done === 2, 'hud.reset() cancels a pending finish callback');

hud.transitionBanner('\u{1F33F} GREEN VALLEY', 'Fresh air!');
ok(!banner.hidden && banner.textContent.includes('GREEN VALLEY') && !banner.textContent.includes('\u{1F33F}'), 'biome banner shows name without emoji');
hud.reset(); ok(banner.hidden, 'reset clears the banner');

document.documentElement.dataset.reduceMotion = 'true';
const flash = document.getElementById('flash'); flash.className = ''; hud.flashRed();
ok(flash.className === '', 'reduce-motion: no red flash');
console.log(`hudSequenceTests: ${n} assertions passed`); process.exit(0);
