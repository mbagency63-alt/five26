// FIVE26 — statistiques et classements (dérivés de computeAll, purs).
import { STATS } from './config.js';
import { avg, monthKey } from './util.js';

export const FILTERS = [
  { k: 'all', l: 'Depuis le début', min: 3 },
  { k: 'month', l: 'Ce mois-ci', min: 1 },
  { k: 'last5', l: '5 derniers', min: 2 },
  { k: 'last10', l: '10 derniers', min: 3 },
];

// src 'snap' : valeur de la carte à la date du classement ; src 'win' : calculée sur la fenêtre de matchs.
export const RANKINGS = [
  { k: 'ovr', l: 'Note générale', src: 'snap', get: s => s.ovr, fmt: 'int' },
  { k: 'goals', l: 'Buteurs', src: 'win', get: w => w.g, fmt: 'int', sub: w => (w.mp ? (w.g / w.mp).toFixed(2).replace('.', ',') + ' / match' : '') },
  { k: 'DEF', l: 'Défenseurs', src: 'snap', get: s => s.st.DEF, fmt: 'int' },
  { k: 'TEC', l: 'Techniciens', src: 'snap', get: s => s.st.TEC, fmt: 'int' },
  { k: 'COL', l: 'Collectif', src: 'snap', get: s => s.st.COL, fmt: 'int' },
  { k: 'PHY', l: 'Physique', src: 'snap', get: s => s.st.PHY, fmt: 'int' },
  { k: 'winp', l: '% victoires', src: 'win', get: w => (w.w / w.mp) * 100, fmt: 'pct', min: true, sub: w => `${w.w} V · ${w.d} N · ${w.l} D` },
  { k: 'prog', l: 'Progression', src: 'win', get: w => w.prog, fmt: 'signed' },
  { k: 'note', l: 'Note moyenne', src: 'win', get: w => w.noteAvg, fmt: 'dec', min: true },
  { k: 'mvp', l: 'MVP', src: 'win', get: w => w.aw.MVP, fmt: 'int', hideZero: true },
  { k: 'flop', l: 'Flops', src: 'win', get: w => w.aw.Flop, fmt: 'int', hideZero: true },
  { k: 'croq', l: 'Croqueurs', src: 'win', get: w => w.aw.Croqueur, fmt: 'int', hideZero: true },
];

export function windowMids(D, filter, k, today) {
  const pre = D.order.slice(0, k);
  if (filter === 'last5') return pre.slice(-5);
  if (filter === 'last10') return pre.slice(-10);
  if (filter === 'month') { const mk = monthKey(today); return pre.filter(mid => monthKey(D.recs[mid].date) === mk); }
  return pre;
}

export function snapAt(D, id, k) {
  const set = new Set(D.order.slice(0, k)), h = D.players[id].hist;
  let s = h[0]; for (const e of h) if (e.mid && set.has(e.mid)) s = e;
  return s;
}

export function windowStats(D, id, mids) {
  const set = new Set(mids);
  let mp = 0, w = 0, d = 0, l = 0, g = 0, first = null, last = null; const notes = [];
  for (const mid of mids) {
    const x = D.recs[mid].pl[id]; if (!x) continue;
    mp++; if (x.won > 0) w++; else if (x.won < 0) l++; else d++;
    g += x.goals; if (x.note != null) notes.push(x.note);
    if (!first) first = x; last = x;
  }
  const aw = { MVP: 0, Flop: 0, Croqueur: 0, Sniper: 0, Muraille: 0, TOTW: 0 };
  for (const a of D.players[id].aw) if (set.has(a.mid)) aw[a.k]++;
  return { mp, w, d, l, g, noteAvg: avg(notes), prog: first ? last.ovrAfter - first.ovrBefore : 0, aw };
}

function rankOnce(D, players, cat, filter, today, k) {
  const def = RANKINGS.find(r => r.k === cat) || RANKINGS[0];
  const F = FILTERS.find(f => f.k === filter) || FILTERS[0];
  const mids = windowMids(D, filter, k, today);
  const rows = []; let excluded = 0;
  for (const p of players) {
    const w = windowStats(D, p.id, mids);
    const inWindow = filter === 'all' ? true : w.mp > 0;
    if (def.src === 'snap') { if (!inWindow) continue; const s = snapAt(D, p.id, k); rows.push({ id: p.id, val: def.get(s), w, ovr: s.ovr }); continue; }
    if (!w.mp) continue;
    if (def.min && w.mp < F.min) { excluded++; continue; }
    const val = def.get(w); if (val == null || Number.isNaN(val)) continue;
    if (def.hideZero && !val) continue;
    rows.push({ id: p.id, val, w, ovr: snapAt(D, p.id, k).ovr, sub: def.sub ? def.sub(w) : '' });
  }
  rows.sort((a, b) => b.val - a.val || b.ovr - a.ovr || a.id.localeCompare(b.id));
  const key = v => (def.fmt === 'int' ? Math.round(v) : def.fmt === 'pct' ? Math.round(v) : Math.round(v * 10));
  rows.forEach((r, i) => { r.rank = i > 0 && key(rows[i - 1].val) === key(r.val) ? rows[i - 1].rank : i + 1; });
  return { def, rows, excluded, mids, min: F.min };
}

// Classement + variation de position par rapport au classement d'avant le dernier match.
// Classement tel qu'il était après k matchs (lecture seule, sert à revoir une révélation passée).
export function rankingAt(D, state, cat, filter, today, k) {
  const players = state.players.filter(p => p.active !== false);
  const now = rankOnce(D, players, cat, filter, today, k);
  const prev = k > 0 ? rankOnce(D, players, cat, filter, today, k - 1) : null;
  const pr = new Map(prev ? prev.rows.map(r => [r.id, r.rank]) : []);
  for (const r of now.rows) r.delta = pr.has(r.id) ? pr.get(r.id) - r.rank : null;
  return now;
}
export function ranking(D, state, cat, filter, today) {
  const players = state.players.filter(p => p.active !== false);
  const k = D.order.length;
  const now = rankOnce(D, players, cat, filter, today, k);
  const prev = k > 0 ? rankOnce(D, players, cat, filter, today, k - 1) : null;
  const pr = new Map(prev ? prev.rows.map(r => [r.id, r.rank]) : []);
  for (const r of now.rows) r.delta = pr.has(r.id) ? pr.get(r.id) - r.rank : null;
  return now;
}

export function playerSummary(D, id) {
  const p = D.players[id];
  const notes = p.notes.slice();
  const best = notes.length ? notes.reduce((a, b) => (b.note > a.note ? b : a)) : null;
  const worst = notes.length ? notes.reduce((a, b) => (b.note < a.note ? b : a)) : null;
  const awc = {}; for (const a of p.aw) awc[a.k] = (awc[a.k] || 0) + 1;
  return {
    mp: p.mp, w: p.w, d: p.d, l: p.l, winp: p.mp ? (p.w / p.mp) * 100 : null, g: p.g, gpm: p.mp ? p.g / p.mp : null,
    noteAvg: avg(notes.map(n => n.note)), best, worst, cur: p.cur, bestStreak: p.best,
    prog: p.ovr - p.hist[0].ovr, stProg: Object.fromEntries(STATS.map(s => [s, p.st[s] - p.hist[0].st[s]])), awc,
    lastDelta: p.hist.length > 1 ? p.hist[p.hist.length - 1].ovr - p.hist[p.hist.length - 2].ovr : null,
  };
}

export function rankOf(D, state, id) {
  const r = ranking(D, state, 'ovr', 'all', '');
  const row = r.rows.find(x => x.id === id);
  return row ? { rank: row.rank, delta: row.delta, of: r.rows.length } : null;
}
