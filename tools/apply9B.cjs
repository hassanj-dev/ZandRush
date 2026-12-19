// tools/apply9B.cjs - wires the Phase 9.4-9.6 screens into main.js + index.html. Idempotent; backups: *.9b.bak
const fs = require('fs');
const fail = m => { console.error('NOT APPLIED: ' + m); process.exit(1); };
let main = fs.readFileSync('src/main.js', 'utf8'), html = fs.readFileSync('index.html', 'utf8');
const nl = main.includes('\r\n') ? '\r\n' : '\n';
const A1 = "import { createLoadTracker, hookGLTFLoader, bindLoadingScreen } from './ui/LoadingScreen.js';";
const A2 = 'const loop = createGameLoop({ engine, game, hud });';
const A3 = 'window.__dbg = {';
const L1 = '<link rel="stylesheet" href="loading.css">';
let doMain = !main.includes('createScreenData'), doHtml = !html.includes('screens.css');
if (doMain && !main.includes(A1)) fail('import anchor not found in src/main.js: ' + A1);
if (doMain && !main.includes(A2)) fail('wiring anchor not found in src/main.js: ' + A2);
if (doHtml && !html.includes(L1)) fail('loading.css <link> not found in index.html');

if (doMain) {
  const imports = [
    "import { createScreenData } from './ui/screenLogic.js';",
    "import { createCampaignScreen } from './ui/CampaignScreen.js';",
    "import { createResultScreens } from './ui/ResultScreens.js';"
  ].join(nl);
  const wiring = [
    '',
    '  // ---- Phase 9.4-9.6: campaign map, Mission Complete, Game Over ----',
    '  const screenData = createScreenData({ levelManager, progress, levels: LEVELS, state: S });',
    "  const menuId = () => ['mainMenu', 'menu', 'main'].find(i => ui.has(i)) || null;      // 9.3 main-menu screen id (looked up lazily)",
    "  const idle = () => { game.resetGame(); S.state = 'menu'; hud.touchShow(false); };    // calm scene before showing menus",
    '  const playLevel = id => { ui.clear(); game.start(id); };',
    '  const campaign = createCampaignScreen({ ui, data: screenData, onPlay: playLevel, onBack: () => { const m = menuId(); if (m) ui.home(m); } });',
    '  const results = createResultScreens({ ui, data: screenData,',
    '    onRetry: () => playLevel(S.levelId), onNext: playLevel,',
    '    onCampaign: () => { idle(); campaign.openHome(); },',
    '    onMenu: () => { idle(); const m = menuId(); if (m) ui.home(m); else campaign.openHome(); } });',
    '  const legacyHideEnd = hud.hideEnd;',
    '  hud.showEnd = () => results.show(game.getResults());                                // GameManager calls hud.showEnd() after a win/loss',
    '  hud.hideEnd = () => { legacyHideEnd(); results.hideAll(); };'
  ].join(nl);
  main = main.replace(A1, A1 + nl + imports).replace(A2, A2 + nl + wiring);
  if (main.includes(A3)) {
    main = main.replace(A3, A3 + nl + [
      '      screens: () => ({ nodes: screenData.nodes(), last: screenData.resultView(game.getResults()) }),',
      '      campaign: () => campaign.open(),',
      '      progress,',
      '      hearts: n => { S.hearts = n; hud.updateHearts(); return S.hearts; },',
      "      preview: (won = true, stars = 3) => results.show({ won, stars, reason: 'destroyed', score: 12345, bestScore: 20000, newBest: won, stats: { closeCalls: 4, coins: 12, time: 83 }, payout: { coins: 150 } }),"
    ].join(nl));
  } else console.warn('note: window.__dbg block not found - debug helpers skipped');
  fs.writeFileSync('src/main.js.9b.bak', fs.readFileSync('src/main.js', 'utf8')); fs.writeFileSync('src/main.js', main);
  console.log('src/main.js wired');
} else console.log('src/main.js already wired - skipped');
if (doHtml) {
  fs.writeFileSync('index.html.9b.bak', html);
  fs.writeFileSync('index.html', html.replace(L1, L1 + nl + '  <link rel="stylesheet" href="screens.css">'));
  console.log('index.html: screens.css linked');
} else console.log('index.html already links screens.css - skipped');