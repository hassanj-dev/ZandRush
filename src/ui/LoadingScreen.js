// LoadingScreen.js - real model-load progress (Phase 8.5).
export function createLoadTracker({ essential = url => /models\/sedan\.glb/.test(url) } = {}) {
  const items = new Map();
  const subs = [];
  let peak = 0;
  function snapshot() {
    let total = 0, done = 0, failed = 0; const blockers = [], warnings = [];
    for (const [url, s] of items) {
      total++;
      if (s === 'done') done++;
      else if (s === 'failed') { failed++; (essential(url) ? blockers : warnings).push(url); }
    }
    const finished = done + failed;
    peak = Math.max(peak, total ? finished / total : 0);
    return { total, done, failed, finished, pending: total - finished, progress: peak, blockers, warnings, hasEssentialFailure: blockers.length > 0 };
  }
  const set = (url, s) => { items.set(url, s); const snap = snapshot(); subs.forEach(f => f(snap)); };
  return {
    begin: url => set(url, 'pending'),
    done: url => set(url, 'done'),
    fail: url => set(url, 'failed'),
    snapshot,
    subscribe: f => { subs.push(f); }
  };
}

export function hookGLTFLoader(T, tracker) {
  const P = T && T.GLTFLoader && T.GLTFLoader.prototype;
  if (!P || P.__loadHooked) return false;
  const orig = P.load;
  P.load = function (url, onLoad, onProgress, onError) {
    tracker.begin(url);
    return orig.call(this, url,
      m => { tracker.done(url); if (onLoad) onLoad(m); },
      onProgress,
      e => { tracker.fail(url); if (onError) onError(e); });
  };
  P.__loadHooked = true;
  return true;
}

const reduced = () => {
  const a = document.documentElement.getAttribute('data-reduce-motion');
  if (a !== null) return a !== 'false';
  return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
};

export function bindLoadingScreen(tracker, doc = document) {
  const el = id => doc.getElementById(id);
  const root = el('loading'), fill = el('loadFill'), label = el('loadLabel'), pct = el('loadPct'), msg = el('loadMsg'), retry = el('loadRetry'), bar = el('loadBar');
  if (!root) return { finish() {}, fail() {} };
  let finished = false;

  function paint(s) {
    const p = Math.round((finished ? 1 : Math.min(s.progress, 0.99)) * 100);
    fill.style.width = p + '%'; pct.textContent = p + '%';
    if (bar) bar.setAttribute('aria-valuenow', String(p));
    label.textContent = s.total ? `Loading models ${s.finished}/${s.total}` : 'Starting engine...';
    if (s.hasEssentialFailure) showError('A required model failed to load (' + s.blockers.map(u => u.split('/').pop()).join(', ') + ').');
  }
  function showError(text) {
    root.classList.add('error'); msg.textContent = text; msg.hidden = false; retry.hidden = false;
    root.removeAttribute('hidden');
  }
  retry.addEventListener('click', () => location.reload());
  tracker.subscribe(paint);
  paint(tracker.snapshot());

  return {
    finish() {
      const s = tracker.snapshot();
      if (s.hasEssentialFailure) { showError('A required model failed to load.'); return false; }
      finished = true; paint(s);
      if (s.warnings.length) console.warn('[loading] optional models missing:', s.warnings);
      root.classList.add('done');
      let hid = false;
      const hide = () => { if (!hid) { hid = true; root.hidden = true; } };
      if (reduced()) hide(); else { root.addEventListener('transitionend', hide, { once: true }); setTimeout(hide, 600); }
      return true;
    },
    fail(text) { showError(text || 'Loading failed.'); }
  };
}
