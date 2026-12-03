// FIVE26 — attribution des récompenses (déterministe).
// Règle d'égalité commune : on compare des critères successifs ; si tous sont identiques, la récompense est partagée.
// Une récompense n'est jamais attribuée quand les données sont insuffisantes (raison renvoyée dans `why`).
import { avg } from './util.js';

const r2 = x => Math.round((x ?? 0) * 100) / 100;

function pick(cands, keys) {
  if (!cands.length) return [];
  const s = cands.slice().sort((a, b) => { for (const k of keys) { const d = k(b) - k(a); if (Math.abs(d) > 1e-9) return d; } return a.localeCompare(b); });
  const top = s[0];
  return s.filter(x => keys.every(k => Math.abs(k(x) - k(top)) < 1e-9));
}

export const TIE_RULES = {
  MVP: 'Note du match (2 décimales), puis moyenne des coéquipiers, puis buts, puis victoire. Égalité parfaite : MVP partagé.',
  Flop: 'Note la plus basse, puis moyenne des coéquipiers la plus basse, puis moins de buts, puis défaite. Jamais le MVP.',
  Sniper: 'Le plus de buts (minimum réglable, 2 par défaut), puis meilleure note. Égalité parfaite : partagé.',
  Muraille: 'Solde d’observations DEF positives (au moins 2 votants), puis moins de buts encaissés, puis meilleure note.',
  Croqueur: 'Le plus de votes Croqueur (2 minimum), puis votes pondérés par la fiabilité, puis moins de buts, puis note la plus basse.',
  TOTW: 'Les 5 meilleures moyennes de la semaine (au moins 5 joueurs notés). Égalité : meilleure note isolée, puis note générale.',
};

export function matchAwards(m, rec, P) {
  const ids = rec.ids, pl = rec.pl, win = {}, why = {};
  const rated = ids.filter(j => pl[j].note != null && (pl[j].tmN + pl[j].opN) >= P.awardMinVoters);
  if (rated.length >= 2) {
    win.MVP = pick(rated, [j => r2(pl[j].note), j => r2(pl[j].tm), j => pl[j].goals, j => pl[j].won]);
    const fl = rated.filter(j => !win.MVP.includes(j));
    if (fl.length) win.Flop = pick(fl, [j => -r2(pl[j].note), j => -r2(pl[j].tm ?? 10), j => -pl[j].goals, j => -pl[j].won]);
  } else { why.MVP = why.Flop = `moins de ${P.awardMinVoters} votants par joueur`; }

  const sn = ids.filter(j => pl[j].goals >= P.sniperMin);
  if (sn.length) win.Sniper = pick(sn, [j => pl[j].goals, j => r2(pl[j].note)]);
  else why.Sniper = `personne n’a marqué ${P.sniperMin} buts`;

  const conceded = j => (pl[j].side === 'A' ? m.score.B : m.score.A);
  const mu = ids.filter(j => pl[j].obs.DEF.n >= P.murailleMin && pl[j].obs.DEF.pos > pl[j].obs.DEF.neg);
  if (mu.length) win.Muraille = pick(mu, [j => r2(pl[j].obs.DEF.pos - pl[j].obs.DEF.neg), j => -conceded(j), j => r2(pl[j].note)]);
  else why.Muraille = 'pas assez d’observations défensives';

  const cr = ids.filter(j => pl[j].croq >= P.croqMin);
  if (cr.length) win.Croqueur = pick(cr, [j => pl[j].croq, j => r2(pl[j].croqW), j => -pl[j].goals, j => -r2(pl[j].note ?? 10)]);
  else why.Croqueur = `moins de ${P.croqMin} votes pour un même joueur`;

  return { win, why };
}

export function weekTotw(recs, ovrAt, P) {
  const acc = {};
  for (const rec of recs) for (const j of rec.ids) { const n = rec.pl[j].note; if (n != null) (acc[j] = acc[j] || []).push(n); }
  const list = Object.entries(acc).map(([id, a]) => ({ id, avg: avg(a), max: Math.max(...a) }));
  if (list.length < P.totwSize) return null;
  list.sort((a, b) => b.avg - a.avg || b.max - a.max || ovrAt(b.id) - ovrAt(a.id) || a.id.localeCompare(b.id));
  return list.slice(0, P.totwSize);
}
