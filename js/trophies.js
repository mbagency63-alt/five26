// FIVE26 — distinctions TEAM du dernier five (dérivées des données existantes, jamais inventées).
// Chaque distinction n'est attribuée que si les données du moteur la justifient ; sinon elle est absente.
import { ranking, rankingAt } from './stats.js';
import { f1, signed, hashStr } from './util.js';

export const TROPHIES = {
  KING: { l: 'The King', d: 'Leader du classement général' },
  MVP: { l: 'MVP', d: 'Meilleure note du dernier five' },
  FIRE: { l: 'On Fire', d: 'Joueur en grande forme' },
  RISING: { l: 'Rising Star', d: 'Plus forte progression de carte au dernier five' },
  SNIPER: { l: 'Sniper', d: 'Meilleur buteur du dernier five' },
  WALL: { l: 'The Wall', d: 'Meilleur défenseur selon les observations' },
  CROQ: { l: 'Le Croqueur', d: 'Désigné par les votes du vestiaire' },
  GHOST: { l: 'Ghost', d: 'Soirée discrète au dernier five' },
};
export const TROPHY_ORDER = ['KING', 'MVP', 'FIRE', 'RISING', 'SNIPER', 'WALL', 'CROQ', 'GHOST'];

const pick = (seed, a) => a[hashStr(seed) % a.length];
const LINES = {
  KING: ['La couronne reste au vestiaire… sur sa tête.', 'Tout le monde court après lui.', 'Le trône est occupé.'],
  MVP: ['Le patron du dernier five.', 'Personne n’a fait mieux.', 'Copie quasi parfaite.'],
  FIRE: ['Impossible à arrêter en ce moment.', 'La forme du moment.', 'Le terrain brûle sous ses pieds.'],
  RISING: ['La carte décolle.', 'Ça monte, et vite.', 'Le mercato n’a rien vu venir.'],
  SNIPER: ['Le gardien en fait encore des cauchemars.', 'Clinique devant le but.', 'Froid comme une panenka.'],
  WALL: ['Rien n’est passé de son côté.', 'Fermé à double tour.', 'Les attaquants ont trouvé porte close.'],
  CROQ: ['Le poteau tient à le remercier.', 'Les occasions, il les collectionne.', 'Vise la lucarne, trouve le parking.'],
  GHOST: ['Soirée discrète. Le rebond, c’est pour le prochain five.', 'Même les meilleurs ont des soirs sans.', 'On efface tout, revanche au prochain match.'],
};

export function lastTrophies(S, D, today) {
  const mid = D.order[D.order.length - 1]; if (!mid) return null;
  const rec = D.recs[mid], live = new Set(S.players.filter(p => p.active !== false).map(p => p.id));
  const ok = ids => (ids || []).filter(id => live.has(id));
  const items = [], add = (k, ids, big, unit, line) => { ids = ok(ids); if (ids.length) items.push({ k, ids, big, unit, line: line || pick(mid + k + ids[0], LINES[k]) }); };

  // THE KING : leader actuel de la note générale (et depuis combien de matchs)
  const r = ranking(D, S, 'ovr', 'all', today);
  if (r.rows.length >= 2) {
    const kings = r.rows.filter(x => x.rank === 1).map(x => x.id); let n = 0;
    for (let k = D.order.length; k > 0 && n < 60; k--) { const rr = rankingAt(D, S, 'ovr', 'all', today, k); if (rr.rows.some(x => x.rank === 1 && kings.includes(x.id))) n++; else break; }
    add('KING', kings, String(Math.round(r.rows[0].val)), 'de note', n > 1 ? `En tête depuis ${n} matchs.` : 'Nouveau leader du classement.');
  }
  const aw = rec.awards || {};
  if (aw.MVP) add('MVP', aw.MVP, f1(rec.pl[aw.MVP[0]].note), '/10');

  // ON FIRE : série de victoires en cours (3+), sinon moyenne des 3 derniers matchs notés ≥ 7
  const recent = new Set(D.order.slice(-3));
  const cand = [...live].filter(id => D.players[id] && D.players[id].hist.some(e => e.mid && recent.has(e.mid)));
  const streak = cand.map(id => ({ id, n: D.players[id].cur })).filter(x => x.n >= 3).sort((a, b) => b.n - a.n || D.players[b.id].ovr - D.players[a.id].ovr);
  if (streak.length) add('FIRE', streak.filter(x => x.n === streak[0].n).map(x => x.id).slice(0, 2), String(streak[0].n), 'victoires de suite');
  else {
    const form = cand.map(id => { const ns = D.players[id].notes.slice(-3); return { id, a: ns.length === 3 ? ns.reduce((s, x) => s + x.note, 0) / 3 : null }; }).filter(x => x.a != null && x.a >= 7).sort((a, b) => b.a - a.a);
    if (form.length) add('FIRE', [form[0].id], f1(form[0].a), 'de moyenne sur 3 matchs');
  }

  // RISING STAR : plus forte hausse de carte au dernier five
  const up = rec.ids.map(j => ({ j, d: rec.pl[j].ovrAfter - rec.pl[j].ovrBefore })).filter(x => x.d >= 0.3).sort((a, b) => b.d - a.d);
  if (up.length) add('RISING', [up[0].j], signed(up[0].d), 'sur sa carte', `Carte ${Math.round(rec.pl[up[0].j].ovrBefore)} → ${Math.round(rec.pl[up[0].j].ovrAfter)}.`);

  if (aw.Sniper) add('SNIPER', aw.Sniper, String(rec.pl[aw.Sniper[0]].goals), 'buts');
  if (aw.Muraille) add('WALL', aw.Muraille, String(Math.round(D.players[aw.Muraille[0]].st.DEF)), 'en défense');
  if (aw.Croqueur) add('CROQ', aw.Croqueur, String(rec.pl[aw.Croqueur[0]].croq), 'votes');
  if (aw.Flop) add('GHOST', aw.Flop, '', '');

  const byId = {}; for (const it of items) for (const id of it.ids) (byId[id] = byId[id] || []).push(it.k);
  return { mid, items, byId };
}

export function trophiesText(S, D, today) {
  const t = lastTrophies(S, D, today); if (!t || !t.items.length) return 'FIVE26 · Pas encore de distinctions.';
  const N = id => (S.players.find(p => p.id === id) || {}).name || '—';
  return `FIVE26 · Les awards du dernier five\n` + t.items.map(it => `${TROPHIES[it.k].l} : ${it.ids.map(N).join(', ')}${it.big ? ` (${it.big}${it.unit ? ' ' + it.unit : ''})` : ''}`).join('\n');
}
