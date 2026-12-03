// FIVE26 — persistance.
// Mode « db » : base persistante de l'artefact Claude (documents JSON, partagés entre appareils du propriétaire).
// Mode « local » : secours dans le navigateur (non garanti), signalé comme tel dans l'interface.
// Mode « db » Supabase : même schéma, une ligne par document dans public.docs (voir supa.js).
// Schéma :
//   clubs/{club}                       réglages du club + paramètres de l'algorithme
//   clubs/{club}/players/{joueur}      profils
//   clubs/{club}/matches/{match}       matchs (équipes, score, corrections)
//   clubs/{club}/votes/{match}__{votant}  un bulletin par votant et par match (unicité structurelle)
//   clubs/{club}/meta/log              journal des actions (300 dernières)
import { stable, clone } from './util.js';
import { supaReady, supaDB } from './supa.js';

const LS = 'five26.v2.local.';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const withTimeout = (p, ms = 10000) => Promise.race([p, sleep(ms).then(() => { throw { code: 'timeout', message: 'délai dépassé' }; })]);
const ERR = {
  quota_exceeded: 'La base est pleine. Exportez puis supprimez d’anciennes données.',
  resource_exhausted: 'Trop d’écritures d’un coup, nouvel essai en cours.',
  revoked: 'Accès à la base retiré pour cette session.',
  invalid_argument: 'Écriture refusée (droits insuffisants ou donnée invalide).',
  timeout: 'La base ne répond pas.',
  denied: 'Action refusée : identifie-toi avec ton lien perso ou ton code PIN.',
};
export const errText = c => ERR[c] || 'Base momentanément indisponible.';

export function toDocs(state) {
  const base = `clubs/${state.club.id}`, docs = new Map();
  docs.set(base, clone(state.club));
  for (const p of state.players) docs.set(`${base}/players/${p.id}`, clone(p));
  for (const m of state.matches) docs.set(`${base}/matches/${m.id}`, clone(m));
  for (const mid in state.votes) for (const voter in state.votes[mid]) docs.set(`${base}/votes/${mid}__${voter}`, clone({ ...state.votes[mid][voter], mid, voter }));
  docs.set(`${base}/meta/log`, { entries: clone(state.log.slice(0, 300)) });
  return docs;
}

export function assemble(club, players, matches, votes, log) {
  const state = { club: clone(club), players: [], matches: [], votes: {}, log: [] };
  state.players = players.map(clone).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || a.id.localeCompare(b.id, 'fr', { numeric: true }));
  state.matches = matches.map(clone).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  for (const v of votes) { const { mid, voter, ...rest } = clone(v); if (!mid || !voter) continue; (state.votes[mid] = state.votes[mid] || {})[voter] = rest; }
  state.log = (log && Array.isArray(log.entries) ? clone(log.entries) : []);
  if (!state.club.params) state.club.params = {};
  return state;
}

export class Store {
  constructor(onStatus) { this.mode = 'init'; this.db = null; this.saved = new Map(); this.onStatus = onStatus || (() => {}); this.busy = false; this.again = false; this.state = null; this.timer = null; this.lastSaved = null; }

  async connect() {
    // 1. Supabase si configuré (version hébergée hors claude.ai, partagée avec tout le groupe)
    if (supaReady()) {
      try { const db = supaDB(); await withTimeout(db.collection('clubs').limit(1).get(), 8000); this.db = db; this.mode = 'db'; this.backend = 'supabase'; return this.mode; }
      catch (e) { /* base injoignable : on tente la base Claude puis le local */ }
    }
    // 2. Base de l'artefact Claude
    try {
      // Le runtime Claude peut s'injecter juste après le chargement du module : on lui laisse 3 s.
      for (let i = 0; i < 30 && typeof window !== 'undefined' && !(window.claude && typeof window.claude.use === 'function'); i++) await sleep(100);
      if (typeof window !== 'undefined' && window.claude && typeof window.claude.use === 'function') {
        const db = await Promise.race([window.claude.use('db'), sleep(10000).then(() => null)]);
        if (db) { this.db = db; this.mode = 'db'; this.backend = 'claude'; return this.mode; }
      }
    } catch (e) { /* passe en local */ }
    this.mode = 'local'; return this.mode;
  }

  async listClubs() {
    if (this.mode === 'db') {
      const q = await withTimeout(this.db.collection('clubs').get());
      return q.docs.filter(d => d.exists).map(d => ({ id: d.id, name: (d.data() || {}).name || d.id }));
    }
    const out = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(LS)) { const s = JSON.parse(localStorage.getItem(k)); out.push({ id: s.club.id, name: s.club.name }); } } } catch { /* rien */ }
    return out;
  }

  async load(cid) {
    if (this.mode !== 'db') {
      try { const raw = localStorage.getItem(LS + cid); return raw ? JSON.parse(raw) : null; } catch { return null; }
    }
    const base = `clubs/${cid}`;
    const club = await withTimeout(this.db.doc(base).get());
    if (!club.exists) return null;
    const [pl, ma, vo, lg] = await withTimeout(Promise.all([
      this.db.collection(`${base}/players`).limit(1000).get(),
      this.db.collection(`${base}/matches`).limit(1000).get(),
      this.db.collection(`${base}/votes`).limit(1000).get(),
      this.db.doc(`${base}/meta/log`).get(),
    ]), 15000);
    const rows = q => q.docs.filter(d => d.exists).map(d => d.data());
    const state = assemble(club.data(), rows(pl), rows(ma), rows(vo), lg.exists ? lg.data() : null);
    // Mémorise l'état connu de la base pour n'écrire ensuite que les documents modifiés.
    for (const k of [...this.saved.keys()]) if (k === base || k.startsWith(base + '/')) this.saved.delete(k);
    for (const [path, body] of toDocs(state)) this.saved.set(path, stable(body));
    if (!lg.exists) this.saved.delete(`${base}/meta/log`);
    this.lastSaved = Date.now();
    return state;
  }

  async exists(path) { if (this.mode !== 'db') return false; try { return (await withTimeout(this.db.doc(path).get(), 6000)).exists; } catch { return false; } }

  schedule(state, delay = 250) { this.state = state; clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), delay); }
  get pending() { return this.busy || !!this.timer; }

  async flush() {
    clearTimeout(this.timer); this.timer = null;
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    try { do { this.again = false; await this.flushOnce(); } while (this.again); }
    catch (e) { this.onStatus({ kind: 'error', code: e && e.code, msg: errText(e && e.code) }); }
    finally { this.busy = false; }
  }

  async flushOnce() {
    const st = this.state; if (!st) return;
    if (this.mode !== 'db') {
      try { localStorage.setItem(LS + st.club.id, JSON.stringify(st)); this.lastSaved = Date.now(); this.onStatus({ kind: 'local' }); }
      catch { this.onStatus({ kind: 'error', msg: 'Stockage local indisponible : exportez vos données.' }); }
      return;
    }
    const docs = toDocs(st), ops = [], base = `clubs/${st.club.id}`;
    for (const [path, body] of docs) { const s = stable(body); if (this.saved.get(path) !== s) ops.push({ path, body, s }); }
    for (const path of this.saved.keys()) if ((path === base || path.startsWith(base + '/')) && !docs.has(path)) ops.push({ path, del: true });
    if (!ops.length) { this.onStatus({ kind: 'saved' }); return; }
    // Le document du club d'abord (création), les suppressions en dernier.
    ops.sort((a, b) => (a.path === base ? -1 : b.path === base ? 1 : 0) || (a.del ? 1 : 0) - (b.del ? 1 : 0));
    let left = ops.length; this.onStatus({ kind: 'saving', n: left });
    for (const op of ops) { await this.write(op); left--; if (ops.length > 6) this.onStatus({ kind: 'saving', n: left }); }
    this.lastSaved = Date.now();
    this.onStatus({ kind: 'saved' });
  }

  async write(op) {
    const ref = this.db.doc(op.path);
    for (let attempt = 0; ; attempt++) {
      try {
        if (op.del) { await ref.delete(); this.saved.delete(op.path); }
        else { await ref.set(op.body); this.saved.set(op.path, op.s); }
        return;
      } catch (e) {
        const c = e && e.code;
        if ((c === 'unavailable' || c === 'timeout') && attempt < 2) { await sleep(400 + Math.random() * 600); continue; }
        if (c === 'resource_exhausted' && attempt < 4) { this.onStatus({ kind: 'saving', n: 0, slow: true }); await sleep(1500 * (attempt + 1)); continue; }
        throw e;
      }
    }
  }
}
