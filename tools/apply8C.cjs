const fs = require('fs');
let h = fs.readFileSync('index.html', 'utf8');
if (h.includes('id="loading"')) console.log('index.html: already patched');
else {
  const a1 = '<link rel="stylesheet" href="style.css">';
  const a2 = '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script>';
  const box = '<div id="loading" role="status" aria-live="polite"><div class="ld-box"><h2 class="ld-title">Desert Delivery</h2>' +
    '<div id="loadBar" class="ld-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div id="loadFill" class="ld-fill"></div></div>' +
    '<div class="ld-row"><span id="loadLabel">Starting engine...</span><span id="loadPct">0%</span></div>' +
    '<p id="loadMsg" class="ld-msg" hidden></p><button id="loadRetry" class="btn" type="button" hidden>Reload</button></div></div>\n\n  ';
  if (h.includes(a1) && h.includes(a2)) {
    h = h.replace(a1, a1 + '\n  <link rel="stylesheet" href="loading.css">').replace(a2, box + a2);
    fs.writeFileSync('index.html', h); console.log('index.html: patched');
  } else console.log('index.html: NOT patched (anchor missing)');
}
let m = fs.readFileSync('src/main.js', 'utf8');
if (m.includes('loading.finish()')) console.log('main.js: finish already there');
else if (!m.includes('game.onModelsReady();')) console.log('main.js: NOT patched (anchor missing)');
else { fs.writeFileSync('src/main.js', m.replace('game.onModelsReady();', 'game.onModelsReady(); loading.finish();')); console.log('main.js: patched'); }