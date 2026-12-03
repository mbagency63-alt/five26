// FIVE26 — composition des équipes.
import { shuffle } from './util.js';

// Recherche exhaustive (252 combinaisons pour 10 joueurs) de la répartition 5 contre 5 la plus équilibrée.
// Critère 1 : écart de somme des notes générales ; critère 2 : écart entre les meilleurs joueurs de chaque camp.
export function balanceTeams(ids, ovrOf) {
  const n = ids.length, h = Math.floor(n / 2), o = ids.map(ovrOf), tot = o.reduce((a, b) => a + b, 0);
  let best = null, bd = Infinity, bt = Infinity;
  for (let mask = 1; mask < 1 << n; mask += 2) { // le 1er joueur est toujours chez les Chasubles : évite les doublons symétriques
    let c = 0, s = 0, maxA = -1, maxB = -1;
    for (let i = 0; i < n; i++) { if (mask >> i & 1) { c++; s += o[i]; maxA = Math.max(maxA, o[i]); } else maxB = Math.max(maxB, o[i]); }
    if (c !== h) continue;
    const d = Math.abs(2 * s - tot), t = Math.abs(maxA - maxB);
    if (d < bd - 1e-9 || (Math.abs(d - bd) < 1e-9 && t < bt - 1e-9)) { bd = d; bt = t; best = mask; }
  }
  const A = [], B = [];
  ids.forEach((id, i) => ((best >> i) & 1 ? A : B).push(id));
  return { A, B, diff: bd / h };
}

export function randomTeams(ids, r = Math.random) {
  const s = shuffle(ids, r), h = Math.floor(s.length / 2);
  return { A: s.slice(0, h), B: s.slice(h) };
}

export function teamGap(teams, ovrOf) {
  const m = t => teams[t].reduce((a, id) => a + ovrOf(id), 0) / Math.max(1, teams[t].length);
  return { A: m('A'), B: m('B'), gap: Math.abs(m('A') - m('B')) };
}
