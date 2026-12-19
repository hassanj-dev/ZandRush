// loadingTests.js - run with: node src/ui/loadingTests.js
import { createLoadTracker, hookGLTFLoader } from './LoadingScreen.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + n); };

{ const t = createLoadTracker();
  ok('empty: 0 progress, nothing failed', t.snapshot().progress === 0 && !t.snapshot().hasEssentialFailure);
  ['a', 'b', 'c', 'd'].forEach(u => t.begin('models/' + u + '.glb'));
  t.done('models/a.glb'); t.done('models/b.glb');
  ok('2 of 4 done = 0.5', t.snapshot().progress === 0.5 && t.snapshot().pending === 2);
  t.begin('models/e.glb');
  ok('discovering more loads never moves the bar back', t.snapshot().progress === 0.5);
  ['c', 'd', 'e'].forEach(u => t.done('models/' + u + '.glb'));
  ok('all done = 1', t.snapshot().progress === 1 && t.snapshot().pending === 0); }
{ const t = createLoadTracker();
  t.begin('models/tree.glb'); t.fail('models/tree.glb');
  ok('optional failure is a warning, not a blocker', !t.snapshot().hasEssentialFailure && t.snapshot().warnings.length === 1);
  t.begin('models/sedan.glb'); t.fail('models/sedan.glb');
  ok('starter car failure blocks Play', t.snapshot().hasEssentialFailure && t.snapshot().blockers[0] === 'models/sedan.glb'); }
{ const t = createLoadTracker({ essential: u => u.includes('box') });
  t.begin('models/box.glb'); t.fail('models/box.glb'); t.begin('models/sedan.glb'); t.fail('models/sedan.glb');
  ok('essential() is configurable', t.snapshot().blockers.length === 1); }
{ const t = createLoadTracker(); let sub = 0; t.subscribe(() => sub++);
  t.begin('x'); t.done('x'); ok('subscribers fire per event', sub === 2); }
{ // fake GLTFLoader
  let calls = 0;
  class G { load(url, ok, prog, err) { calls++; url.includes('bad') ? err(new Error('x')) : ok({ scene: url }); } }
  const T = { GLTFLoader: G }, t = createLoadTracker();
  ok('hook installs once', hookGLTFLoader(T, t) === true && hookGLTFLoader(T, t) === false);
  let got = null, errd = null;
  new G().load('models/good.glb', m => got = m, null, null);
  new G().load('models/bad.glb', null, null, e => errd = e);
  ok('original callbacks still fire', got && got.scene === 'models/good.glb' && errd instanceof Error && calls === 2);
  ok('loads are counted', t.snapshot().total === 2 && t.snapshot().done === 1 && t.snapshot().failed === 1);
  new G().load('models/ok2.glb', m => { ok('counted before caller callback runs', t.snapshot().done === 2); });
  ok('missing GLTFLoader is handled', hookGLTFLoader({}, t) === false); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

