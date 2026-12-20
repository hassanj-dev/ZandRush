// screenLogic.js - pure view-models for the Campaign map, Mission Complete and Game Over screens (Phase 9.4-9.6).
// No DOM, no THREE: tested in Node (src/ui/screenTests.js).
// Everything that GUESSES the shape of another module's data (progress API names, results fields, star-rule format)
// lives in the ADAPTERS section, so a mismatch is a one-line fix.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const get = (o, p) => p.split('.').reduce((a, k) => (a === null || a === undefined ? undefined : a[k]), o);
const firstNum = (o, paths) => { for (const p of paths) { const v = get(o, p); if (typeof v === 'number' && Number.isFinite(v)) return v; } return null; };
const firstFn = (o, names) => { for (const n of names) if (o && typeof o[n] === 'function') return o[n].bind(o); return null; };
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const num = n => Math.round(n).toLocaleString('en-US');

export const DIFFICULTY = ['Easy', 'Normal', 'Hard', 'Expert', 'Insane'];
export const BIOME_NAMES = { desert: 'Desert', green: 'Green Valley', jungle: 'Jungle', sea: 'Sea Bridge' };
export const WEATHER_NAMES = { clear: 'Clear', random: 'Changing', rain: 'Rain' };
const REASONS = { destroyed: 'Your vehicle was wrecked before it reached the delivery point.', time: 'You ran out of time.' };
export const reasonText = r => REASONS[r] || 'The delivery failed.';

export function fmtTime(sec) {
  if (typeof sec !== 'number' || !Number.isFinite(sec)) return '';
  const s = Math.max(0, Math.floor(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// ---------- stars ----------
const isOn = x => x === true || !!(x && typeof x === 'object' && (x.earned || x.done || x.achieved || x.ok));
export function starCount(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? clamp(Math.floor(v), 0, 3) : 0;
  if (Array.isArray(v)) return clamp(v.filter(isOn).length, 0, 3);
  if (v && typeof v === 'object') return starCount(v.count !== undefined ? v.count : v.earned !== undefined ? v.earned : v.stars);
  return 0;
}
export function starFlags(v, n = 3) {
  if (Array.isArray(v)) return Array.from({ length: n }, (_, i) => isOn(v[i]));
  const c = starCount(v);
  return Array.from({ length: n }, (_, i) => i < c);
}

export const nodeState = (unlocked, completed) => (!unlocked ? 'locked' : completed ? 'complete' : 'available');

export function difficultyOf(level, index, count) {
  const rank = count > 1 ? Math.round(1 + (4 * index) / (count - 1)) : 1;
  const own = level && (typeof level.difficultyLabel === 'string' ? level.difficultyLabel : typeof level.difficulty === 'string' ? cap(level.difficulty) : '');
  return { rank, label: own || DIFFICULTY[rank - 1] };
}

export function gradeFor(won, count, cargoPct) {
  if (!won) return 'F';
  if (count >= 3 && cargoPct === 100) return 'S';
  return ['D', 'C', 'B', 'A'][clamp(count, 0, 3)];
}

export function nextLevelId(levels, id) {
  const i = (levels || []).findIndex(l => l.id === id);
  return i >= 0 && i < levels.length - 1 ? levels[i + 1].id : null;
}

// ---------- ADAPTERS (guesses about other modules; check with the probe commands) ----------
const labelOf = r => {
  if (typeof r === 'string') return r;
  if (r && typeof r === 'object') {
    const t = r.label || r.text || r.desc || r.description || r.title;
    if (t) return String(t);
    const k = r.type || r.id || r.rule || r.kind;
    if (k) return r.value !== undefined && r.value !== null ? k + ': ' + r.value : String(k);
  }
  return '';
};
// Star-rule texts from levels.js. Returns [] when the level has no readable rules (the UI then hides that block).
export function starLabels(level) {
  const src = level && (level.starRules || level.stars || level.starGoals || level.starRule);
  const list = Array.isArray(src) ? src : src && typeof src === 'object' ? Object.values(src) : [];
  return list.map(labelOf).filter(Boolean).slice(0, 3);
}
export function readStars(progress, id) {
  const fn = firstFn(progress, ['getStars', 'starsFor', 'stars', 'bestStars', 'getLevelStars', 'starsOf']);
  if (fn) return starCount(fn(id));
  const g = firstFn(progress, ['getLevel', 'levelData', 'get']);
  if (g) { const r = g(id); return starCount(r && typeof r === 'object' && r.stars !== undefined ? r.stars : r); }
  return 0;
}
function readCompleted(progress, id, stars) {
  const fn = firstFn(progress, ['isCompleted', 'completed', 'isComplete', 'isDone']);
  if (fn) { const r = fn(id); if (typeof r === 'boolean') return r; }
  return stars >= 1;
}
function readUnlocked(progress, id, index, completed) {
  const fn = firstFn(progress, ['isUnlocked', 'unlocked', 'isLevelUnlocked', 'canPlay']);
  if (fn) { const r = fn(id); if (typeof r === 'boolean') return r; }
  return index === 0 || !!completed[index - 1];
}
function readBest(progress, id) {
  const fn = firstFn(progress, ['getBestScore', 'bestScore', 'bestFor', 'getBest']);
  const v = fn ? fn(id) : null;
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

// ---------- campaign map ----------
export function buildNodes(levels, progress, built) {
  const lv = Array.isArray(levels) ? levels : [];
  const stars = lv.map(l => readStars(progress, l.id));
  const completed = lv.map((l, i) => readCompleted(progress, l.id, stars[i]));
  const unlocked = lv.map((l, i) => readUnlocked(progress, l.id, i, completed));
  const nodes = lv.map((raw, i) => {
    const b = (built && built(raw.id)) || {}, l = { ...raw, ...b };
    const segs = raw.segments || b.bounds || [];
    const length = typeof l.length === 'number' ? l.length : segs.reduce((a, s) => a + ((s && s.length) || 0), 0);
    const biomes = []; segs.forEach(s => { if (s && s.biome && !biomes.some(x => x.id === s.biome)) biomes.push({ id: s.biome, name: BIOME_NAMES[s.biome] || cap(s.biome) }); });
    const labels = starLabels(raw), flags = starFlags(stars[i]);
    return {
      id: raw.id, index: i, number: i + 1, name: l.name || l.title || 'Mission ' + (i + 1),
      state: nodeState(unlocked[i], completed[i]), stars: stars[i], flags, current: false,
      difficulty: difficultyOf(raw, i, lv.length), reward: l.rewardCoins || 0, length,
      boss: !!raw.boss, bossName: raw.boss && raw.boss.name ? raw.boss.name : '',
      weather: WEATHER_NAMES[l.weather] || cap(l.weather || ''), maxHealth: l.maxHealth, targetCoins: l.targetCoins || 0, biomes,
      goals: ['Deliver the cargo (' + length + ' m)'].concat(l.targetCoins > 0 ? ['Collect ' + l.targetCoins + ' coins'] : []),
      starGoals: labels.map((label, k) => ({ label, on: !!flags[k] })),
      bestScore: readBest(progress, raw.id),
      unlockHint: i > 0 ? 'Complete mission ' + i + ' to unlock' : ''
    };
  });
  const cur = nodes.find(n => n.state === 'available'); if (cur) cur.current = true;
  return nodes;
}

// ---------- Mission Complete / Game Over ----------
export function buildResultView(res, ctx) {
  const r = res || {}, c = ctx || {}, level = c.level || {}, levels = c.levels || [];
  const won = typeof r.won === 'boolean' ? r.won : !!c.won;
  const flags = starFlags(r.stars, 3), count = flags.filter(Boolean).length;
  const cargoPct = c.maxHearts > 0 && typeof c.hearts === 'number' ? clamp(Math.round((100 * c.hearts) / c.maxHearts), 0, 100) : null;
  const grade = typeof r.grade === 'string' && r.grade ? r.grade : gradeFor(won, count, cargoPct);
  const rows = [];
  const add = (icon, label, value) => { if (value !== null && value !== undefined && value !== '') rows.push({ icon, label, value: String(value) }); };
  const score = firstNum(r, ['score', 'finalScore', 'stats.score']);
  const closeCalls = firstNum(r, ['stats.closeCalls', 'closeCalls']);
  const coins = firstNum(r, ['stats.coins', 'coins']);
  const time = firstNum(r, ['stats.time', 'stats.seconds', 'time', 'seconds']);
  const best = firstNum(r, ['bestScore']);
  add('trophy', 'Score', score === null ? null : num(score));
  if (won) add('shield', 'Cargo condition', cargoPct === null ? null : cargoPct + '%');
  add('bolt', 'Close calls', closeCalls);
  add('coin', 'Coins collected', coins === null ? null : coins + (level.targetCoins > 0 ? ' / ' + level.targetCoins : ''));
  add('clock', 'Time', time === null ? '' : fmtTime(time));
  add('star', r.newBest ? 'New best score' : 'Best score', best === null ? null : num(best));
  const pc = firstNum(r, ['payout.coins', 'payout.total', 'payout.earned', 'payout.coinsEarned', 'payout.amount', 'payout.coinsAwarded']);
  const px = firstNum(r, ['payout.xp', 'payout.xpEarned', 'payout.xpAwarded']);
  const nextId = won ? nextLevelId(levels, level.id) : null;
  const labels = starLabels(level);
  return {
    won, title: won ? 'Mission Complete' : 'Game Over', level: { id: level.id, name: level.name || level.title || (level.id !== undefined ? 'Mission ' + level.id : '') },
    stars: flags, starCount: count, grade, cargoPct, rows, newBest: !!r.newBest,
    starGoals: labels.map((label, i) => ({ label, on: !!flags[i] })),
    reward: pc !== null || px !== null ? { coins: pc, xp: px } : null,
    nextId, canNext: nextId !== null && (typeof c.isUnlocked === 'function' ? !!c.isUnlocked(nextId) : true), isLast: won && nextId === null,
    reason: r.reason || '', reasonText: reasonText(r.reason),
    progressPct: typeof c.progressPct === 'number' ? Math.round(clamp(c.progressPct, 0, 100)) : null
  };
}

// Glue used by main.js: reads live state each call, so campaign and results always show fresh data.
export function createScreenData({ levelManager, progress, levels, state }) {
  const built = id => (levelManager && typeof levelManager.get === 'function' ? levelManager.get(id) : null);
  const nodes = () => buildNodes(levels, progress, built);
  function resultView(res) {
    const raw = levels.find(l => l.id === state.levelId) || levels[0] || {}, level = { ...raw, ...(built(raw.id) || {}) };
    const len = typeof level.length === 'number' ? level.length : 0, ns = nodes();
    return buildResultView(res, {
      level, levels, won: state.state === 'win', hearts: state.hearts, maxHearts: state.maxHearts,
      progressPct: len > 0 ? clamp((state.pz / len) * 100, 0, 100) : null,
      isUnlocked: id => { const n = ns.find(x => x.id === id); return !!n && n.state !== 'locked'; }
    });
  }
  return { nodes, resultView };
}

