// FIVE26 — ton éditorial : messages courts, sportifs, adaptés aux vraies performances.
import { hashStr } from './util.js';

const pick = (seed, list) => list[hashStr(seed) % list.length];

export function verdict(note, seed = '') {
  if (note == null) return 'Pas assez de votes';
  if (note >= 9) return pick(seed + 'v9', ['Masterclass', 'Le terrain t’appartient', 'Hors catégorie']);
  if (note >= 8) return pick(seed + 'v8', ['Grosse perf', 'Patron du five', 'Gros, gros match']);
  if (note >= 7) return pick(seed + 'v7', ['Solide', 'Du très propre', 'Dans le rythme']);
  if (note >= 6) return pick(seed + 'v6', ['Dans le match', 'Le job est fait', 'Honnête']);
  if (note >= 5) return pick(seed + 'v5', ['Soirée compliquée', 'Pas ton mardi', 'Ça arrive aux meilleurs']);
  return pick(seed + 'v4', ['On attend une réaction', 'Le rebond, c’est mardi', 'Soirée à oublier']);
}
// Ambiance de la révélation : couleurs et mouvement suivent la note réelle.
export const mood = note => (note == null ? 'mid' : note >= 8.5 ? 'elite' : note >= 7.5 ? 'hot' : note >= 6.5 ? 'good' : note >= 5 ? 'mid' : 'low');
export function noteDiffLine(diff) {
  if (diff == null) return 'Ton premier match noté';
  if (Math.abs(diff) < 0.05) return 'Pile comme ton dernier match';
  return `${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(1).replace('.', ',')} par rapport à ton dernier match`;
}
export function levelTitle(dlt, t0, t1, labels, seed = '') {
  if (t0 !== t1) return dlt > 0 ? `Passage en ${labels[t1]}` : `Retour en ${labels[t1]}`;
  if (dlt >= 1.5) return pick(seed + 'l4', ['Ça monte fort', 'Level up', 'Grosse poussée']);
  if (dlt >= 0.3) return pick(seed + 'l3', ['Ça progresse', 'Dans le bon sens', 'Petit à petit']);
  if (dlt > -0.3) return pick(seed + 'l2', ['Ta carte tient bon', 'Stable', 'Rien ne bouge']);
  if (dlt > -1.5) return pick(seed + 'l1', ['Petit coup de frein', 'Légère baisse', 'On repart mardi']);
  return pick(seed + 'l0', ['La carte encaisse', 'Il faudra réagir', 'Le rebond arrive']);
}
// Récompenses : sobre pour les distinctions, chambrage léger (jamais humiliant) pour les autres.
export const AWARD_COPY = {
  MVP: ['MVP du soir', ['Meilleure note du match. Le vestiaire s’incline.', 'Personne n’a fait mieux ce soir.', 'La couronne est pour toi.']],
  Sniper: ['Sniper', ['Le gardien en fera des cauchemars.', 'Clinique devant le but.', 'Tout ce qui bouge finit au fond.']],
  Muraille: ['La Muraille', ['Rien n’est passé de ton côté.', 'Fermé à double tour.', 'Les attaquants ont trouvé porte close.']],
  TOTW: ['Équipe type', ['Dans le 5 de la semaine.', 'Parmi les cinq meilleurs de la semaine.']],
  Croqueur: ['Croqueur du soir', ['Le poteau te remercie pour ta fidélité.', 'Les occasions, tu les collectionnes.', 'Le cadre t’a joué un tour. Revanche mardi.']],
  Flop: ['Soirée sans', ['Même les meilleurs en ont. Rebond mardi.', 'On efface tout et on recommence.', 'Le vestiaire t’attend… avec le sourire.']],
};
export const awardLine = (k, seed = '') => pick(seed + k, AWARD_COPY[k][1]);
export const FUN = new Set(['Croqueur', 'Flop']);
export const resultWord = won => (won > 0 ? 'Victoire' : won < 0 ? 'Défaite' : 'Match nul');
export function rankLine(rank, delta) {
  const pos = rank === 1 ? '1ᵉʳ' : `${rank}ᵉ`;
  if (delta == null) return `Tu entres ${pos} au classement`;
  if (delta > 0) return `Tu montes ${pos}, +${delta} place${delta > 1 ? 's' : ''}`;
  if (delta < 0) return `Tu glisses ${pos}, ${delta} place${delta < -1 ? 's' : ''}`;
  return `Tu tiens ta place : ${pos}`;
}
export const ordinal = n => (n === 1 ? '1ᵉʳ' : `${n}ᵉ`);

// Faits marquants personnels d'un match (déjà calculés par le moteur).
export function personalFacts(D, pid, mid) {
  const p = D.players[pid], rec = D.recs[mid]; if (!p || !rec || !rec.pl[pid]) return [];
  const x = rec.pl[pid], out = [];
  const i = p.notes.findIndex(n => n.mid === mid);
  const before = p.notes.slice(0, i).map(n => n.note);
  if (x.note != null && before.length >= 2 && x.note > Math.max(...before)) out.push('Nouveau record personnel');
  const f = p.form, k = p.hist.findIndex(e => e.mid === mid) - 1;
  if (k >= 2 && f[k] === 'V' && f[k - 1] === 'D' && f[k - 2] === 'D') out.push('La remontada commence');
  let streak = 0; for (let j = k; j >= 0 && f[j] === 'V'; j--) streak++;
  if (streak >= 3) out.push(`${streak} victoires de suite`);
  if (x.goals >= 3) out.push(`Triplé : ${x.goals} buts`);
  return out;
}

export const HOME = {
  vote: ['Le vestiaire attend tes notes', 'À toi de jouer', 'Ton vote compte'],
  waiting: ['Tes notes sont parties', 'Bien reçu', 'C’est dans la boîte'],
  reveal: ['Le terrain a parlé', 'Les résultats sont tombés', 'Le vestiaire a rendu son verdict', 'Prêt à découvrir ta perf ?'],
  prematch: ['Tu es dans le 5 ?', 'Mardi, on remet ça', 'Le five t’attend'],
  idle: ['Le classement bouge', 'Prêt pour la suite', 'Le five continue'],
};
export const homeTitle = (kind, seed) => pick(seed + kind, HOME[kind]);
