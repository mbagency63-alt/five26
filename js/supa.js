// FIVE26 — connexion Supabase (PostgREST, sans SDK).
// Lecture : table public.docs (une ligne par document : path, club, parent, body).
// Écriture : uniquement via les fonctions five_put / five_del, qui vérifient la clé du joueur côté serveur
// (voir supabase/identite.sql). La clé publique « publishable » est faite pour le navigateur.
export const SUPABASE_URL = 'https://kddfdchbcmycdtflhxvo.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable__SFUt2S8R5M16rgbB2OU-w_iR8rDTbH'; // clé publique (publishable)

export const supaReady = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);

/* ---------- Clé d'appareil du joueur (une par club, gardée sur ce téléphone) ---------- */
const KK = 'five26.key.';
export const getKey = c => { try { return localStorage.getItem(KK + c) || ''; } catch { return ''; } };
export const setKey = (c, k) => { try { if (k) localStorage.setItem(KK + c, k); else localStorage.removeItem(KK + c); } catch { /* rien */ } };
export const newKey = () => { const b = new Uint8Array(24); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const clubOf = p => p.split('/')[1] || '';

const H = { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
async function call(url, o = {}) {
  let r;
  try { r = await fetch(url, { ...o, headers: { ...H, ...(o.headers || {}) } }); }
  catch (e) { throw Object.assign(new Error('réseau'), { code: 'unavailable' }); }
  if (!r.ok) {
    const txt = await r.text().catch(() => ''); let msg = '';
    try { msg = (JSON.parse(txt).message || '').replace(/^five26:\s*/, ''); } catch { /* texte brut */ }
    const code = r.status === 429 ? 'resource_exhausted' : r.status >= 500 ? 'unavailable' : r.status === 401 || r.status === 403 ? 'denied' : 'invalid_argument';
    throw Object.assign(new Error(msg || txt), { code, detail: msg });
  }
  if (r.status === 204) return null;
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
export const rpc = (fn, args) => call(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args || {}) });

export function supaDB() {
  const enc = encodeURIComponent, base = `${SUPABASE_URL}/rest/v1/docs`;
  const snap = row => ({ id: row ? row.path.split('/').pop() : null, exists: !!row, data: () => (row ? row.body : undefined) });
  const doc = path => ({
    get: async () => snap(((await call(`${base}?path=eq.${enc(path)}&select=path,body`)) || [])[0]),
    set: body => rpc('five_put', { k: getKey(clubOf(path)), p: path, b: body }),
    delete: () => rpc('five_del', { k: getKey(clubOf(path)), p: path }),
  });
  const collection = (path, lim = 1000) => ({
    limit: n => collection(path, n),
    get: async () => ({ docs: ((await call(`${base}?parent=eq.${enc(path)}&select=path,body&order=path&limit=${lim}`)) || []).map(snap) }),
  });
  return { doc, collection, kind: 'supabase' };
}

/* ---------- Identité des joueurs ---------- */
export const auth = {
  status: c => rpc('five_status', { c, k: getKey(c) }),
  // Premier admin : sécurise un club encore ouvert.
  async claim(c, me) { const k = newKey(); const st = await rpc('five_claim', { c, me, k }); setKey(c, k); return st; },
  // Admin : lien personnel à usage unique pour un joueur.
  async issue(c, target) { const link = newKey(); await rpc('five_issue', { k: getKey(c), c, target, link }); return link; },
  // Joueur : ouvre son lien, reçoit une clé pour cet appareil.
  async join(link) { const k = newKey(); const r = await rpc('five_join', { link, k }); setKey(r.club, k); return r; },
  setPin: (c, pin) => rpc('five_set_pin', { k: getKey(c), c, pin }),
  async login(c, target, pin) { const k = newKey(); const r = await rpc('five_login', { c, target, pin, k }); if (r && r.ok) setKey(c, k); return !!(r && r.ok); },
  setRole: (c, target, r) => rpc('five_set_role', { k: getKey(c), c, target, r }),
  watchKey: c => rpc('five_watch_key', { k: getKey(c), c }),
  async logout(c) { const k = getKey(c); setKey(c, ''); if (k) await rpc('five_logout', { k }).catch(() => {}); },
};
