// FIVE26 — utilitaires purs (aucune dépendance au DOM).

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const sum = a => a.reduce((x, y) => x + y, 0);
export const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

// Nombres au format français
export const f1 = x => (x == null || Number.isNaN(x) ? '—' : (Math.round(x * 10) / 10).toFixed(1).replace('.', ','));
export const f2 = x => (x == null || Number.isNaN(x) ? '—' : (Math.round(x * 100) / 100).toFixed(2).replace('.', ','));
export const signed = (x, d = 1) => {
  if (x == null) return '—';
  const r = Math.round(x * 10 ** d) / 10 ** d;
  if (r === 0) return '=';
  return (r > 0 ? '+' : '−') + Math.abs(r).toFixed(d).replace('.', ',');
};

// Générateur pseudo-aléatoire déterministe (mulberry32)
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function shuffle(a, r = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
export function uid(prefix = '') {
  let s = '';
  try { const b = new Uint8Array(6); crypto.getRandomValues(b); s = Array.from(b, x => x.toString(36).padStart(2, '0')).join('').slice(0, 9); }
  catch { s = Math.random().toString(36).slice(2, 11); }
  return prefix + s;
}

// Dates (chaînes AAAA-MM-JJ, interprétées à midi pour éviter les décalages horaires)
const pad = n => String(n).padStart(2, '0');
export const isoD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseD = s => new Date(String(s).slice(0, 10) + 'T12:00:00');
export const todayISO = () => isoD(new Date());
export const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return isoD(d); };
export const monthKey = s => String(s).slice(0, 7);
export function fmtDate(s, long = false) {
  const d = parseD(s);
  if (Number.isNaN(d.getTime())) return String(s);
  return d.toLocaleDateString('fr-FR', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
}
export function fmtShort(s) { const d = parseD(s); return Number.isNaN(d.getTime()) ? String(s) : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); }
// Semaine ISO : AAAA-Www
export function isoWeek(s) {
  const d = parseD(s); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((t - y0) / 864e5 + 1) / 7);
  return `${t.getUTCFullYear()}-W${pad(w)}`;
}
export function nextWeekday(fromISO, weekday) { // 0 = dimanche … 2 = mardi
  const d = parseD(fromISO); const add = ((weekday - d.getDay()) + 7) % 7 || 7; d.setDate(d.getDate() + add); return isoD(d);
}

// JSON stable (clés triées) pour comparer des documents
export function stable(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(x => (x === undefined ? 'null' : stable(x))).join(',') + ']';
  return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
}
export const clone = v => JSON.parse(JSON.stringify(v));
