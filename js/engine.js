// FIVE26 — moteur de notation.
// Fonction pure : computeAll(state) rejoue chronologiquement tous les matchs clôturés et renvoie l'état dérivé.
// Aucune donnée dérivée n'est stockée : un recalcul donne toujours le même résultat et un match ne peut pas compter deux fois.
import { STATS, DEFAULT_PARAMS } from './config.js';
import { clamp, avg, isoWeek, hashStr, stable } from './util.js';
import { matchAwards, weekTotw } from './awards.js';

export const sideOf = (m, id) => (m.teams.A.includes(id) ? 'A' : m.teams.B.includes(id) ? 'B' : null);
export const resultOf = m => (m.score.A > m.score.B ? 'A' : m.score.A < m.score.B ? 'B' : 'D');
// Note générale : de 1 à 10, entière (mode rapide) ou décimale (moyenne du mode détaillé, 1 décimale).
export const validNote = n => typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= 10;
// Note de catégorie (mode détaillé) : entière, de 1 à 10.
export const validCat = n => Number.isInteger(n) && n >= 1 && n <= 10;
export const detOf = (b, j, s) => { const x = b && b.det && b.det[j] && b.det[j][s]; return validCat(x) ? x : null; };
export const cmpMatch = (a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '') || (a.createdAt || 0) - (b.createdAt || 0) || a.id.localeCompare(b.id);

export function params(state) {
  // La pondération 50/40/10 est imposée : elle n'est jamais lue depuis les réglages du club.
  return { ...DEFAULT_PARAMS, ...((state.club && state.club.params) || {}), wTeam: 0.5, wOpp: 0.4, wSelf: 0.1 };
}
export const evolutionFactor = (n, P) => P.kMin + P.kAmp * Math.exp(-(n - 1) / P.kTau);
export const closedMatches = state => state.matches.filter(m => m.status === 'closed').sort(cmpMatch);

// Buts retenus : correction admin > déclaration du joueur > 0
export function goalsOf(m, ballots, j) {
  if (m.goalsFix && Number.isInteger(m.goalsFix[j])) return m.goalsFix[j];
  const b = ballots[j];
  return b && Number.isInteger(b.goals) ? b.goals : 0;
}
export function goalCheck(m, ballots) {
  const r = { ok: true };
  for (const t of ['A', 'B']) {
    const decl = m.teams[t].reduce((s, j) => s + goalsOf(m, ballots, j), 0);
    const waiting = m.teams[t].filter(j => !(m.goalsFix && Number.isInteger(m.goalsFix[j])) && !ballots[j]).length;
    r[t] = { decl, score: m.score[t], ok: decl === m.score[t], waiting };
    if (!r[t].ok) r.ok = false;
  }
  return r;
}

// Note du match d'un joueur : moyenne pondérée par la fiabilité À L'INTÉRIEUR de chaque groupe,
// puis 50 % coéquipiers + 40 % adversaires + 10 % auto-évaluation.
// Groupe absent : son poids est redistribué proportionnellement entre les groupes présents.
export function matchNote(m, ballots, j, rel, P) {
  const sj = sideOf(m, j);
  const g = { tm: { s: 0, w: 0, n: 0 }, op: { s: 0, w: 0, n: 0 }, sf: { s: 0, w: 0, n: 0 } };
  for (const i in ballots) {
    const n = ballots[i].notes && ballots[i].notes[j];
    if (!validNote(n)) continue;
    const si = sideOf(m, i); if (!si) continue;
    const k = i === j ? 'sf' : si === sj ? 'tm' : 'op';
    const r = k === 'sf' ? 1 : (rel[i] ?? 1);
    g[k].s += n * r; g[k].w += r; g[k].n++;
  }
  const W = { tm: P.wTeam, op: P.wOpp, sf: P.wSelf };
  const out = {}; let tot = 0, wsum = 0;
  for (const k of ['tm', 'op', 'sf']) {
    out[k] = g[k].w ? g[k].s / g[k].w : null; out[k + 'N'] = g[k].n;
    if (g[k].w) { tot += W[k] * out[k]; wsum += W[k]; }
  }
  out.note = wsum ? tot / wsum : null;
  out.weights = { tm: g.tm.w ? W.tm / wsum : 0, op: g.op.w ? W.op / wsum : 0, sf: g.sf.w ? W.sf / wsum : 0 };
  out.redistributed = wsum > 0 && Math.abs(wsum - 1) > 1e-9;
  out.complete = g.tm.n === m.teams[sj].length - 1 && g.op.n === m.teams[sj === 'A' ? 'B' : 'A'].length && g.sf.n === 1;
  return out;
}

// Notes détaillées d'une catégorie : même pondération 50/40/10 et même fiabilité que la note générale.
// Elles n'alimentent QUE la caractéristique correspondante (jamais la note générale : pas de double comptage).
export function detNote(m, ballots, j, s, rel, P) {
  const sj = sideOf(m, j), g = { tm: [0, 0, 0], op: [0, 0, 0], sf: [0, 0, 0] };
  for (const i in ballots) {
    const n = detOf(ballots[i], j, s); if (n == null) continue;
    const si = sideOf(m, i); if (!si) continue;
    const k = i === j ? 'sf' : si === sj ? 'tm' : 'op', r = k === 'sf' ? 1 : (rel[i] ?? 1);
    g[k][0] += n * r; g[k][1] += r; g[k][2]++;
  }
  const W = { tm: P.wTeam, op: P.wOpp, sf: P.wSelf }; let tot = 0, ws = 0, n = 0;
  for (const k in g) if (g[k][1]) { tot += W[k] * g[k][0] / g[k][1]; ws += W[k]; n += g[k][2]; }
  return ws ? { note: tot / ws, n } : null;
}

function initPlayer(p, P) {
  const st = Object.fromEntries(STATS.map(s => [s, P.statInit]));
  return {
    id: p.id, ovr: P.ovrInit, st, mp: 0, w: 0, d: 0, l: 0, g: 0, notes: [], hist: [{ mid: null, date: p.createdAt || '', ovr: P.ovrInit, st: { ...st }, note: null }],
    cur: 0, best: 0, aw: [], rel: 1, relAcc: { n: 0, bias: 0, noise: 0, self: 0, selfN: 0 }, relState: 'observation', relLast: null, relHist: [],
    h2h: {}, form: [], recent: [],
  };
}

// Fiabilité : comparée au consensus des AUTRES votants (le votant est exclu), cumulée sur plusieurs matchs.
// Un écart isolé (opinion minoritaire) se dilue ; seuls un biais systématique, une incohérence forte ou une auto-surnotation répétée pénalisent.
// La fiabilité ne dépend que de la façon de voter, jamais des notes reçues (pas de prime à la popularité).
function reliabilityStep(p, i, ballots, ids, P, mid) {
  const b = ballots[i]; const devs = []; let selfD = null;
  for (const j of ids) {
    const n = b.notes && b.notes[j]; if (!validNote(n)) continue;
    const others = [];
    for (const v in ballots) { if (v === i || v === j) continue; const x = ballots[v].notes && ballots[v].notes[j]; if (validNote(x)) others.push(x); }
    if (others.length < 2) continue;
    const c = avg(others);
    if (j === i) selfD = n - c; else devs.push(n - c);
  }
  if (devs.length < 3) return;
  const bias = avg(devs), noise = avg(devs.map(d => Math.abs(d - bias)));
  const a = p.relAcc; a.n++; a.bias += bias; a.noise += noise; if (selfD != null) { a.self += selfD; a.selfN++; }
  p.relLast = { bias, noise, selfD };
  if (a.n <= P.relObs) { p.relState = 'observation'; p.relHist.push({ mid, rel: p.rel }); return; }
  const B = Math.abs(a.bias / a.n), N = a.noise / a.n, S = a.selfN ? a.self / a.selfN : 0;
  const raw = clamp(P.relBase - P.relBiasW * Math.max(0, B - P.relBiasTol) - P.relNoiseW * Math.max(0, N - P.relNoiseTol) - P.relSelfW * Math.max(0, S - P.relSelfTol), P.relMin, P.relMax);
  p.rel = clamp(p.rel + P.relRate * (raw - p.rel), P.relMin, P.relMax);
  p.relState = 'actif';
  p.relHist.push({ mid, rel: p.rel });
}

export function computeAll(state) {
  const P = params(state);
  const players = {};
  for (const p of state.players) players[p.id] = initPlayer(p, P);
  const ms = closedMatches(state);
  const recs = {}, order = [];
  const integrity = { matches: 0, votes: 0, dupIds: [], ignored: [], incoherent: [], incomplete: [] };
  const seen = new Set();
  let clubConceded = 0, clubTeamGames = 0;

  for (const m of ms) {
    if (seen.has(m.id)) { integrity.dupIds.push(m.id); continue; }
    seen.add(m.id); integrity.matches++;
    const ids = m.participants.filter(id => players[id] && sideOf(m, id));
    const raw = (state.votes && state.votes[m.id]) || {};
    const ballots = {};
    for (const v in raw) {
      if (!ids.includes(v)) { integrity.ignored.push({ mid: m.id, voter: v, why: 'votant absent du match' }); continue; }
      ballots[v] = raw[v]; integrity.votes++;
    }
    const relNow = {}; for (const id of ids) relNow[id] = players[id].rel;
    const res = resultOf(m), gc = goalCheck(m, ballots);
    if (!gc.ok) integrity.incoherent.push(m.id);
    const rec = { id: m.id, date: m.date, idx: order.length, res, ids, voters: Object.keys(ballots), gc, pl: {}, complete: true, closedHow: m.closedHow || 'auto' };

    for (const j of ids) {
      const x = { ...matchNote(m, ballots, j, relNow, P), side: sideOf(m, j), goals: goalsOf(m, ballots, j), croq: 0, croqW: 0, obs: {} };
      for (const s of STATS) x.obs[s] = { pos: 0, neg: 0, n: 0 };
      if (!x.complete) rec.complete = false;
      rec.pl[j] = x;
    }
    if (rec.voters.length < ids.length) rec.complete = false;
    if (!rec.complete) integrity.incomplete.push(m.id);

    for (const i in ballots) {
      const b = ballots[i], r = relNow[i];
      if (b.croqueur && rec.pl[b.croqueur] && b.croqueur !== i) { rec.pl[b.croqueur].croq++; rec.pl[b.croqueur].croqW += r; }
      if (b.obs) for (const j in b.obs) {
        if (!rec.pl[j] || !b.obs[j]) continue;
        // Une catégorie notée en détail par ce votant remplace son observation +/− : jamais deux fois.
        for (const s of STATS) { if (detOf(b, j, s) != null) continue; const v = b.obs[j][s]; if (v === 1) { rec.pl[j].obs[s].pos += r; rec.pl[j].obs[s].n++; } else if (v === -1) { rec.pl[j].obs[s].neg += r; rec.pl[j].obs[s].n++; } }
      }
    }

    const clubAvg = clubTeamGames ? clubConceded / clubTeamGames : null;
    for (const j of ids) {
      const p = players[j], x = rec.pl[j];
      const n = p.mp + 1, k = evolutionFactor(n, P);
      x.k = k; x.n = n; x.ovrBefore = p.ovr; x.stBefore = { ...p.st };
      if (x.note != null) { x.target = x.note * P.targetMult + P.targetOffset; p.ovr = clamp(p.ovr + (x.target - p.ovr) * k, 1, 99); }
      x.ovrAfter = p.ovr;
      const won = rec.res === 'D' ? 0 : rec.res === x.side ? 1 : -1; x.won = won;
      p.mp++; p.g += x.goals;
      if (won > 0) { p.w++; p.cur = p.cur > 0 ? p.cur + 1 : 1; } else if (won < 0) { p.l++; p.cur = p.cur < 0 ? p.cur - 1 : -1; } else { p.d++; p.cur = 0; }
      p.best = Math.max(p.best, p.cur);
      p.recent.push({ won, conceded: x.side === 'A' ? m.score.B : m.score.A }); if (p.recent.length > 5) p.recent.shift();

      // Caractéristiques : uniquement à partir d'informations pertinentes ; sinon inchangées.
      const d = Object.fromEntries(STATS.map(s => [s, 0])), why = {};
      const add = (s, v, txt) => { d[s] += v; (why[s] = why[s] || []).push(txt); };
      for (const s of STATS) {
        const o = x.obs[s];
        if (o.n >= P.obsMin && o.pos + o.neg > 0) add(s, P.obsStep * k * ((o.pos - o.neg) / (o.pos + o.neg)) * Math.min(1, o.n / P.obsFull), `${o.n} observations`);
      }
      // Notes détaillées : rapprochent la caractéristique de la note reçue, au rythme de l'évolution,
      // modulé par le nombre de votants (plein effet à partir de P.detFull notes).
      x.det = {};
      for (const s of STATS) {
        const dn = detNote(m, ballots, j, s, relNow, P); if (!dn) continue;
        x.det[s] = dn;
        add(s, (dn.note * P.targetMult + P.targetOffset - p.st[s]) * k * Math.min(1, dn.n / P.detFull), `${dn.n} note${dn.n > 1 ? 's' : ''} détaillée${dn.n > 1 ? 's' : ''}`);
      }
      if (x.goals > 0) add('ATT', P.goalStep * k * Math.min(x.goals, 4), `${x.goals} but${x.goals > 1 ? 's' : ''}`);
      if (x.croq >= P.croqMin) add('ATT', -P.croqStep * k * Math.min(1, x.croq / 4), `${x.croq} votes Croqueur`);
      if (p.mp >= P.trendMin) {
        const wr = p.recent.filter(r => r.won > 0).length / p.recent.length, lr = p.recent.filter(r => r.won < 0).length / p.recent.length;
        if (Math.abs(wr - lr) >= 0.4) add('COL', P.trendStep * k * (wr - lr), 'tendance des résultats sur 5 matchs');
        if (clubAvg) {
          const defSig = clamp((clubAvg - avg(p.recent.map(r => r.conceded))) / clubAvg, -1, 1);
          if (Math.abs(defSig) >= 0.2) add('DEF', P.trendStep * k * defSig, 'tendance des buts encaissés sur 5 matchs');
        }
      }
      for (const s of STATS) p.st[s] = clamp(p.st[s] + d[s], 1, 99);
      x.dSt = d; x.why = why; x.stAfter = { ...p.st };
      if (x.note != null) p.notes.push({ mid: m.id, date: m.date, note: x.note });
      p.form.push(won > 0 ? 'V' : won < 0 ? 'D' : 'N');
      p.hist.push({ mid: m.id, date: m.date, ovr: p.ovr, st: { ...p.st }, note: x.note });
      for (const o of ids) if (o !== j) {
        const h = p.h2h[o] || (p.h2h[o] = { with: [0, 0, 0], vs: [0, 0, 0] });
        (sideOf(m, o) === x.side ? h.with : h.vs)[won > 0 ? 0 : won < 0 ? 2 : 1]++;
      }
    }
    clubConceded += m.score.A + m.score.B; clubTeamGames += 2;

    const aw = matchAwards(m, rec, P);
    rec.awards = aw.win; rec.awardWhy = aw.why;
    for (const key in aw.win) for (const id of aw.win[key]) players[id].aw.push({ k: key, mid: m.id, date: m.date, ovr: players[id].ovr, st: { ...players[id].st }, shared: aw.win[key].length > 1 });

    for (const i in ballots) reliabilityStep(players[i], i, ballots, ids, P, m.id);
    recs[m.id] = rec; order.push(m.id);
  }

  // Équipe type de la semaine (semaine ISO)
  const byWeek = {};
  for (const mid of order) { const w = isoWeek(recs[mid].date); (byWeek[w] = byWeek[w] || []).push(recs[mid]); }
  const totw = [];
  for (const w of Object.keys(byWeek).sort()) {
    const last = byWeek[w][byWeek[w].length - 1];
    const snapAt = id => players[id].hist.filter(e => e.date <= last.date).pop() || players[id].hist[0];
    const list = weekTotw(byWeek[w], id => snapAt(id).ovr, P);
    if (!list) { totw.push({ week: w, ids: [], list: [], mids: byWeek[w].map(r => r.id), date: last.date, why: `moins de ${P.totwSize} joueurs notés` }); continue; }
    totw.push({ week: w, ids: list.map(x => x.id), list, mids: byWeek[w].map(r => r.id), date: last.date });
    for (const x of list) { const h = snapAt(x.id); players[x.id].aw.push({ k: 'TOTW', mid: last.id, week: w, date: last.date, ovr: h.ovr, st: { ...h.st }, score: x.avg }); }
  }
  for (const id in players) players[id].aw.sort((a, b) => a.date.localeCompare(b.date));

  const fp = hashStr(stable(order.map(mid => [mid, Object.entries(recs[mid].pl).map(([j, x]) => [j, Math.round((x.note ?? 0) * 1000), Math.round(x.ovrAfter * 1000), x.goals, Math.round(Object.values(x.stAfter).reduce((a, b) => a + b, 0) * 100)])])));
  integrity.fingerprint = fp.toString(16).toUpperCase().padStart(8, '0');
  return { P, players, recs, order, totw, integrity };
}
