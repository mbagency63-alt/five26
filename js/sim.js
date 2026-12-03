// FIVE26 — simulation de votes (démonstration uniquement).
// Chaque joueur a une « vraie » performance par match (déterministe), que les votants perçoivent avec leur propre biais.
import { STATS } from './config.js';
import { rng, hashStr, gauss, clamp } from './util.js';
import { sideOf, resultOf } from './engine.js';

const DEFAULT_PROFILE = { bias: 0, selfBias: 0.6, noise: 0.9, observer: 0.4, chatty: 0.25, croqVote: 0.7, croq: 0.3 };
const prof = (state, id) => ({ ...DEFAULT_PROFILE, ...((state.players.find(p => p.id === id) || {}).sim || {}) });

function skill(state, D, id) {
  const p = state.players.find(x => x.id === id);
  if (p && p.sim && p.sim.skill != null) return p.sim.skill;
  const d = D && D.players[id]; return d ? (d.ovr - 63) / 6 : 0;
}
function statBias(state, D, id, s) {
  const p = state.players.find(x => x.id === id);
  if (p && p.sim && p.sim.st) return p.sim.st[s] || 0;
  const d = D && D.players[id]; return d ? (d.st[s] - d.ovr) / 6 : 0;
}
export const form = (mid, id) => gauss(rng(hashStr(mid + ':form:' + id))) * 0.8;
export const strength = (state, D, mid, id) => skill(state, D, id) + form(mid, id);

// Répartition des buts compatible avec le score pour les joueurs qui n'ont pas encore déclaré.
export function goalsPlan(state, D, m, ballots = {}) {
  const plan = {}, r = rng(hashStr(m.id + ':goals'));
  for (const t of ['A', 'B']) {
    const declared = m.teams[t].reduce((s, j) => s + (ballots[j] && Number.isInteger(ballots[j].goals) ? ballots[j].goals : 0), 0);
    let left = Math.max(0, m.score[t] - declared);
    const open = m.teams[t].filter(j => !ballots[j]); open.forEach(j => { plan[j] = 0; });
    if (!open.length) continue;
    const ws = open.map(j => Math.exp(statBias(state, D, j, 'ATT') * 1.1 + skill(state, D, j) * 0.3 + form(m.id, j) * 0.2));
    while (left-- > 0) { let x = r() * ws.reduce((a, b) => a + b, 0), i = 0; while (i < open.length - 1 && x > ws[i]) { x -= ws[i]; i++; } plan[open[i]]++; }
  }
  return plan;
}

const COMMENTS = [
  '{best} a joué comme s’il avait un contrat à la clé.',
  'Le mur a fait plus de passes décisives que {weak}.',
  '{croq} a encore trouvé le moyen de rater la cage vide. Chapeau.',
  'Gros pressing des {winner}, ambiance soirée de Ligue des champions.',
  'Arbitrage maison, comme d’habitude. On réclame la VAR.',
  'Trop de dribbles, pas assez de passes. On en reparle mardi.',
  'Les rebonds sur le mur, c’est {best} qui les maîtrise le mieux.',
  'Match fermé, catenaccio des deux côtés pendant vingt minutes.',
  'La panenka de {best}, je la raconterai à mes petits-enfants.',
  '{weak} a eu un petit mercato raté ce soir.',
  'Remontada en fin de match, personne n’y croyait.',
  '{croq} vise la lune, et la lune a eu peur.',
];

export function simulateBallot(state, D, m, voter, ballots, plan, at = Date.now()) {
  const r = rng(hashStr(m.id + ':ballot:' + voter));
  const pv = prof(state, voter), res = resultOf(m);
  const goalsOf = j => (j in plan ? plan[j] : ballots[j] && Number.isInteger(ballots[j].goals) ? ballots[j].goals : 0);
  const perf = j => { const s = sideOf(m, j), won = res === 'D' ? 0 : res === s ? 1 : -1; return strength(state, D, m.id, j) + goalsOf(j) * 0.25 + won * 0.3; };
  const notes = {}, obs = {};
  for (const j of m.participants) {
    const same = sideOf(m, j) === sideOf(m, voter);
    const n = 6.1 + 1.15 * perf(j) + pv.bias + gauss(r) * pv.noise + (j === voter ? pv.selfBias : same ? 0.25 : 0);
    notes[j] = clamp(Math.round(n), 1, 10);
  }
  let croqueur = null;
  if (r() < pv.croqVote) {
    const c = m.participants.filter(j => j !== voter);
    const w = c.map(j => (0.2 + prof(state, j).croq * 2) * (goalsOf(j) === 0 ? 1.6 : goalsOf(j) === 1 ? 1 : 0.5) * Math.exp(statBias(state, D, j, 'ATT') * 0.4));
    let x = r() * w.reduce((a, b) => a + b, 0), i = 0; while (i < c.length - 1 && x > w[i]) { x -= w[i]; i++; }
    croqueur = c[i];
  }
  if (r() < pv.observer) {
    const cands = [];
    for (const j of m.participants) for (const s of STATS) { const v = perf(j) * 0.4 + statBias(state, D, j, s) * 1.2 + gauss(r) * 0.6; if (Math.abs(v) > 0.9) cands.push({ j, s, v }); }
    cands.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    for (const c of cands.slice(0, 2 + Math.floor(r() * 5))) { (obs[c.j] = obs[c.j] || {})[c.s] = c.v > 0 ? 1 : -1; }
  }
  let comment = '';
  if (r() < pv.chatty) {
    const ranked = m.participants.slice().sort((a, b) => perf(b) - perf(a));
    const name = id => (state.players.find(p => p.id === id) || {}).name || '';
    const t = COMMENTS[Math.floor(r() * COMMENTS.length)];
    comment = t.replace('{best}', name(ranked[0])).replace('{weak}', name(ranked[ranked.length - 1])).replace('{croq}', name(croqueur || ranked[ranked.length - 2]))
      .replace('{winner}', res === 'A' ? 'Chasubles' : res === 'B' ? 'T-shirts' : 'deux équipes');
  }
  return { notes, goals: goalsOf(voter), croqueur, obs, comment, at, sim: true };
}
