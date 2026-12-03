// FIVE26 — données de démonstration cohérentes (générées par le moteur lui-même).
import { rng, gauss, clamp, shuffle } from './util.js';
import { computeAll } from './engine.js';
import { balanceTeams, randomTeams } from './teams.js';
import { goalsPlan, simulateBallot, strength } from './sim.js';

// [prénom, surnom, profil caché utilisé uniquement par la simulation]
const ROSTER = [
  ['Karim', 'KB9', { skill: 0.4, st: { ATT: 0.6, DEF: -0.3, TEC: 0.4, COL: 0.2, PHY: 0 }, bias: 0.2, selfBias: 0.7, noise: 0.7, observer: 0.70, chatty: 0.3, croq: 0.25, attend: 0.97 }],
  ['Yanis', 'Yaya', { skill: 0.2, st: { ATT: -0.2, DEF: 0.5, TEC: 0, COL: 0.6, PHY: 0.2 }, bias: -0.1, selfBias: 0.4, noise: 0.7, observer: 0.84, chatty: 0.2, croq: 0.2, attend: 0.85 }],
  ['Mehdi', 'Le Prof', { skill: 0.7, st: { ATT: 0.2, DEF: 0, TEC: 0.9, COL: 0.7, PHY: -0.4 }, bias: 0, selfBias: 0.3, noise: 0.6, observer: 0.95, chatty: 0.35, croq: 0.1, attend: 0.8 }],
  ['Lucas', 'Lulu', { skill: 0.9, st: { ATT: 0.9, DEF: -0.4, TEC: 0.3, COL: 0, PHY: 0.6 }, bias: 0.1, selfBias: 0.6, noise: 0.8, observer: 0.42, chatty: 0.2, croq: 0.35, attend: 0.8 }],
  ['Hugo', 'H-Bomb', { skill: -0.1, st: { ATT: 0.5, DEF: -0.5, TEC: -0.2, COL: -0.3, PHY: 0.4 }, bias: 0.3, selfBias: 1.2, noise: 0.9, observer: 0.28, chatty: 0.4, croq: 0.95, attend: 0.85 }],
  ['Sofiane', 'Sof', { skill: 0.5, st: { ATT: 0, DEF: 0.4, TEC: 0.1, COL: 0.2, PHY: 0.8 }, bias: 0, selfBias: 0.5, noise: 0.7, observer: 0.56, chatty: 0.2, croq: 0.2, attend: 0.75 }],
  ['Nico', 'Le Mur', { skill: 0.3, st: { ATT: -0.6, DEF: 1.1, TEC: -0.2, COL: 0.4, PHY: 0.5 }, bias: -0.2, selfBias: 0.2, noise: 0.6, observer: 0.95, chatty: 0.2, croq: 0.1, attend: 0.8 }],
  ['Bilal', 'Bibi', { skill: 1.1, st: { ATT: 0.7, DEF: 0.1, TEC: 0.8, COL: 0.3, PHY: 0.3 }, bias: 0.1, selfBias: 0.5, noise: 0.7, observer: 0.56, chatty: 0.3, croq: 0.2, attend: 0.75 }],
  ['Théo', 'Le Hasard', { skill: -0.3, st: { ATT: 0, DEF: 0, TEC: -0.2, COL: 0, PHY: 0 }, bias: 0, selfBias: 0.5, noise: 3.6, observer: 0.42, chatty: 0.15, croq: 0.4, attend: 0.75 }],
  ['Rayan', 'Ray', { skill: 0, st: { ATT: -0.1, DEF: 0.2, TEC: 0.2, COL: 0.7, PHY: -0.2 }, bias: 0.2, selfBias: 0.4, noise: 0.8, observer: 0.56, chatty: 0.25, croq: 0.3, attend: 0.65 }],
  ['Julien', 'Juju', { skill: -0.6, st: { ATT: -0.2, DEF: 0.2, TEC: -0.6, COL: 0.2, PHY: -0.6 }, bias: -0.2, selfBias: 0.2, noise: 0.7, observer: 0.42, chatty: 0.2, croq: 0.4, attend: 0.6 }],
  ['Adam', 'Big Adam', { skill: 0.6, st: { ATT: 0, DEF: 0.7, TEC: -0.1, COL: 0.2, PHY: 0.9 }, bias: 0, selfBias: 0.4, noise: 0.6, observer: 0.70, chatty: 0.2, croq: 0.2, attend: 0.7 }],
  ['Samir', 'Papa Samir', { skill: -0.2, st: { ATT: -0.2, DEF: 0.3, TEC: 0.1, COL: 0.5, PHY: -0.5 }, bias: 1.8, selfBias: 0.4, noise: 0.6, observer: 0.42, chatty: 0.4, croq: 0.3, attend: 0.7 }],
  ['Maxime', 'Max la Menace', { skill: -0.4, st: { ATT: 0.2, DEF: -0.2, TEC: 0, COL: -0.3, PHY: 0.3 }, bias: -1.6, selfBias: 0.2, noise: 0.6, observer: 0.56, chatty: 0.3, croq: 0.5, attend: 0.65 }],
  ['Ilyes', 'Le Roi', { skill: -0.5, st: { ATT: 0.3, DEF: -0.5, TEC: 0.4, COL: -0.6, PHY: 0 }, bias: 0.1, selfBias: 3.2, noise: 0.8, observer: 0.28, chatty: 0.5, croq: 0.6, attend: 0.65 }],
];
const PLACE = 'UrbanSoccer — terrain 3';
const ts = (d, h = 20) => Date.parse(`${d}T${String(h).padStart(2, '0')}:00:00`);

export function buildDemo(clubId = 'demo') {
  const r = rng(2611);
  const players = ROSTER.map(([name, nick, sim], i) => ({ id: 'p' + i, name, nick, photo: '', role: i < 2 ? 'admin' : 'joueur', active: true, createdAt: '2026-10-01', sim }));
  const state = { club: { id: clubId, name: 'Five du mardi', code: 'F26-4827', createdAt: '2026-10-01', params: {}, schema: 2 }, players, matches: [], votes: {}, log: [] };
  const log = (t, who, msg) => state.log.unshift({ t, who, msg });
  log(ts('2026-10-01', 18), 'p0', 'Club créé : Five du mardi');
  log(ts('2026-10-01', 18), 'p0', 'Yanis devient admin');

  const dates = ['2026-10-06', '2026-10-13', '2026-10-20', '2026-10-27', '2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24'];
  dates.forEach((date, k) => {
    const D = computeAll(state);
    // Participants selon l'assiduité de chacun (Karim manque le 13 octobre)
    const played = id => state.matches.filter(x => x.participants.includes(id)).length;
    const pool = shuffle(players.map(p => p.id), r).map(id => ({ id, w: players.find(p => p.id === id).sim.attend * (0.6 + r() * 0.8) + (k * 0.62 - played(id)) * 0.35 }));
    if (k === 1) pool.find(x => x.id === 'p0').w = -1;
    if (k === 2) pool.find(x => x.id === 'p4').w = 9;
    if (k === 3) pool.find(x => x.id === 'p8').w = 9;
    if (k === 7) pool.find(x => x.id === 'p0').w = 9;
    const ids = pool.sort((a, b) => b.w - a.w).slice(0, 10).map(x => x.id);
    const compo = k === 0 || k === 4 ? 'rnd' : 'bal';
    const teams = compo === 'rnd' ? randomTeams(ids, r) : balanceTeams(ids, id => D.players[id].ovr);
    const m = { id: 'm' + date.replace(/-/g, ''), date, time: '20:00', place: PLACE, status: 'voting', participants: ids, teams: { A: teams.A, B: teams.B }, compo, score: { A: 0, B: 0 }, goalsFix: {}, createdAt: ts(addD(date, -6), 9), resultAt: ts(date, 22) };
    const pow = t => m.teams[t].reduce((a, id) => a + strength(state, D, m.id, id), 0);
    m.score.A = clamp(Math.round(5.5 + (pow('A') - pow('B')) * 0.6 + gauss(r) * 1.3), 0, 13);
    m.score.B = clamp(Math.round(5.5 + (pow('B') - pow('A')) * 0.6 + gauss(r) * 1.3), 0, 13);
    state.matches.push(m);
    log(m.createdAt, 'p0', `Match planifié le ${date}`);
    log(m.createdAt + 3600e3 * 24 * 5, 'p0', compo === 'rnd' ? 'Équipes tirées au sort' : 'Équipes équilibrées générées');
    log(m.resultAt, 'p1', `Score validé ${m.score.A}-${m.score.B} — notation ouverte`);

    const plan = goalsPlan(state, D, m, {});
    let voters = ids.slice();
    if (k === 3) voters = ids.filter(id => id !== 'p8');                       // Théo n'a pas voté : clôture manuelle
    if (k === 7) voters = ids.filter(id => id !== 'p0').slice(0, 7);           // match en cours de notation
    const votes = {};
    voters.forEach((v, i) => { votes[v] = simulateBallot(state, D, m, v, {}, plan, ts(date, 22) + (i + 1) * 4 * 60e3); });
    if (k === 2 && votes.p4) { votes.p4.goals += 1; m.goalsFix = { p4: plan.p4 }; log(ts(addD(date, 1), 12), 'p1', `Buts corrigés : Hugo ${plan.p4} (déclaré ${plan.p4 + 1})`); }
    state.votes[m.id] = votes;
    if (k < 7) {
      m.status = 'closed'; m.closedHow = k === 3 ? 'manual' : 'auto'; m.closedAt = ts(addD(date, 1), 21);
      log(m.closedAt, k === 3 ? 'p0' : 'p0', k === 3 ? 'Notation clôturée manuellement (9/10 votes)' : 'Notation clôturée automatiquement (10/10)');
    }
  });

  // Prochain match : mardi 1er décembre, 8 inscrits
  const D = computeAll(state);
  const next = ['p7', 'p3', 'p2', 'p6', 'p5', 'p11', 'p12', 'p9'];
  state.matches.push({ id: 'm20261201', date: '2026-12-01', time: '20:00', place: PLACE, status: 'planned', participants: next, teams: { A: [], B: [] }, score: { A: 0, B: 0 }, goalsFix: {}, createdAt: ts('2026-11-25', 9) });
  log(ts('2026-11-25', 9), 'p0', 'Match planifié le 2026-12-01');
  state.log.sort((a, b) => b.t - a.t);
  void D;
  return state;
}
function addD(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
