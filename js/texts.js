// FIVE26 — gazette et textes de partage (générés à partir des données ; aucune identité de votant n'est jamais révélée).
import { STATS, STAT_LABEL, TEAM, AWARDS, AWARD_ORDER } from './config.js';
import { f1, signed, fmtDate, hashStr, rng, shuffle } from './util.js';

const nameOf = (state, id) => (state.players.find(p => p.id === id) || {}).name || '—';
const pickWith = seed => { const r = rng(hashStr(seed)); return a => a[Math.floor(r() * a.length)]; };
const list = a => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1]);

export function buildGazette(state, D, mid) {
  const rec = D.recs[mid]; const m = state.matches.find(x => x.id === mid);
  if (!rec || !m) return null;
  const N = id => nameOf(state, id), pick = pickWith(mid + ':gz'), A = m.score.A, B = m.score.B;
  const aw = rec.awards || {}, one = k => (aw[k] && aw[k].length ? aw[k] : null);
  const notes = rec.ids.filter(j => rec.pl[j].note != null).sort((a, b) => rec.pl[b].note - rec.pl[a].note);
  const W = rec.res === 'D' ? null : rec.res, L = W ? (W === 'A' ? 'B' : 'A') : null;
  const hi = Math.max(A, B), lo = Math.min(A, B), diff = hi - lo;
  const mvp = one('MVP'), croq = one('Croqueur'), flop = one('Flop'), sniper = one('Sniper'), mur = one('Muraille');
  const journee = rec.idx + 1;

  let title;
  if (croq && rec.pl[croq[0]].croq >= 4) title = pick([`${N(croq[0])} et la malédiction du cadre`, `${N(croq[0])}, le gardien adverse dit merci`]);
  else if (!W) title = pick([`${A}-${B} : pacte de non-agression au five`, `Match nul, ego intacts (${A}-${B})`, `${A}-${B}, personne ne paie sa tournée`]);
  else if (diff >= 4) title = pick([`Rouleau compresseur : les ${TEAM[W]} écrasent les ${TEAM[L]} ${hi}-${lo}`, `Les ${TEAM[W]} en mode Galactiques (${hi}-${lo})`]);
  else if (diff === 1) title = pick([`Thriller indoor : les ${TEAM[W]} arrachent la victoire ${hi}-${lo}`, `Au bout du suspense, ${TEAM[W]} ${hi}, ${TEAM[L]} ${lo}`]);
  else title = pick([`Les ${TEAM[W]} maîtrisent les ${TEAM[L]} ${hi}-${lo}`, `Victoire nette des ${TEAM[W]} (${hi}-${lo})`]);
  if (mvp && rec.pl[mvp[0]].note >= 8.5 && !(croq && rec.pl[croq[0]].croq >= 4)) title += pick([` : ${N(mvp[0])} intouchable`, `, ${N(mvp[0])} en état de grâce`, ` : récital de ${N(mvp[0])}`]);

  const lead = `${fmtDate(m.date, true)}, ${m.place}. ` + (W ? `Les ${TEAM[W]} s’imposent ${hi}-${lo} face aux ${TEAM[L]}` : `Les deux équipes se quittent sur un ${A}-${B}`) +
    (mvp ? `, porté${mvp.length > 1 ? 's' : ''} par ${list(mvp.map(N))} (${f1(rec.pl[mvp[0]].note)}/10).` : '.') +
    (!rec.complete ? ' Participation incomplète au vote : les notes de certains joueurs reposent sur moins de bulletins.' : '');

  const sections = [];
  const topLines = notes.slice(0, 3).map((j, i) => `${N(j)} — ${f1(rec.pl[j].note)}/10 : ` + (rec.pl[j].goals >= 3 ? pick(['un récital devant le but', 'il a fait trembler les filets à la chaîne']) : rec.pl[j].goals >= 1 ? pick(['décisif et partout à la fois', 'efficace, sans fioritures']) : pick(['patron du jeu sans marquer', 'l’homme de l’ombre, celui que les coéquipiers adorent', 'tiki-taka à lui tout seul'])) + (i === 0 ? '.' : '.'));
  if (topLines.length) sections.push({ h: 'Les tops', items: topLines });
  const flops = notes.slice(-2).reverse().filter(j => !notes.slice(0, 3).includes(j));
  if (flops.length) sections.push({ h: 'Les déceptions', items: flops.map(j => `${N(j)} — ${f1(rec.pl[j].note)}/10 : ` + pick(['soirée sans, on accuse le mercato estival.', 'a passé plus de temps contre le mur que dans le jeu.', 'la VAR étudie encore son match.', 'jambes lourdes, excuses prêtes.'])) });

  const trophies = [];
  if (mvp) trophies.push(`MVP : ${list(mvp.map(N))}. ` + pick(['Le vestiaire réclame déjà une statue.', 'On parle de Ballon d’Or du mardi soir.', 'Copie quasi parfaite.']));
  if (sniper) trophies.push(`Sniper : ${list(sniper.map(N))} avec ${rec.pl[sniper[0]].goals} buts. ` + pick(['Le gardien en fera des cauchemars.', 'Froid comme une panenka.']));
  if (mur) trophies.push(`Muraille : ${list(mur.map(N))}. ` + pick(['Catenaccio à l’ancienne.', 'Même le mur du terrain était jaloux.']));
  if (croq) trophies.push(`Croqueur : ${list(croq.map(N))} (${rec.pl[croq[0]].croq} votes). ` + pick(['A vu le gardien grandir de 30 centimètres.', 'Le poteau tient à le remercier personnellement.', 'Vise la lucarne, trouve le parking.']));
  if (flop) trophies.push(`Flop : ${list(flop.map(N))} (${f1(rec.pl[flop[0]].note)}/10). ` + pick(['Rédemption attendue mardi prochain.', 'Même les meilleurs ont des soirs sans.']));
  if (trophies.length) sections.push({ h: 'Le palmarès de la soirée', items: trophies });

  const deltas = rec.ids.map(j => ({ j, d: rec.pl[j].ovrAfter - rec.pl[j].ovrBefore })).sort((a, b) => b.d - a.d);
  const up = deltas.filter(x => x.d > 0.05).slice(0, 2), down = deltas.filter(x => x.d < -0.05).slice(-2).reverse();
  const mv = [...up.map(x => `En hausse : ${N(x.j)} ${signed(x.d)} (${Math.round(rec.pl[x.j].ovrAfter)})`), ...down.map(x => `En baisse : ${N(x.j)} ${signed(x.d)} (${Math.round(rec.pl[x.j].ovrAfter)})`)];
  if (mv.length) sections.push({ h: 'Ça monte, ça descend', items: mv });

  const facts = [];
  for (const j of rec.ids) if (rec.pl[j].goals >= 3) facts.push(`Triplé${rec.pl[j].goals > 3 ? ' (et plus)' : ''} pour ${N(j)} : ${rec.pl[j].goals} buts.`);
  if (W && lo <= 1) facts.push(`Les ${TEAM[W]} n’ont encaissé que ${lo} but${lo > 1 ? 's' : ''}. Coffre-fort fermé.`);
  const before = s => rec.ids.filter(j => rec.pl[j].side === s).reduce((t, j) => t + rec.pl[j].ovrBefore, 0);
  if (W && before(W) < before(L) - 5) facts.push(`Surprise : sur le papier, les ${TEAM[L]} étaient favoris.`);
  for (const j of rec.ids) { const h = D.players[j].hist; const i = h.findIndex(e => e.mid === mid); if (i === 1) facts.push(`Premier match comptabilisé pour ${N(j)}.`); if (i === 10) facts.push(`${N(j)} fête son 10ᵉ match.`); }
  const streaks = rec.ids.map(j => { const f = D.players[j].form; const i = D.players[j].hist.findIndex(e => e.mid === mid); const s = f.slice(0, i); let n = 0; for (let k = s.length - 1; k >= 0 && s[k] === 'V'; k--) n++; return { j, n }; }).filter(x => x.n >= 3);
  for (const x of streaks.slice(0, 2)) facts.push(`${N(x.j)} enchaîne ${x.n} victoires de suite.`);
  if (m.goalsFix && Object.keys(m.goalsFix).length) facts.push('Les buts déclarés ont été corrigés par un administrateur.');
  facts.push(`${A + B} buts au total ce soir.`);
  sections.push({ h: 'Faits marquants', items: facts.slice(0, 5) });

  const coms = shuffle(Object.values((state.votes || {})[mid] || {}).map(v => v.comment).filter(Boolean), rng(hashStr(mid))).slice(0, 2);
  if (coms.length) sections.push({ h: 'Entendu en tribune', items: coms.map(c => `« ${c} »`), quote: true });

  return { kicker: `Journée ${journee} · ${fmtDate(m.date)}`, title, lead, sections };
}

export function gazetteText(state, D, mid) {
  const g = buildGazette(state, D, mid); if (!g) return '';
  return `LA GAZETTE DU FIVE — ${g.kicker}\n\n${g.title}\n\n${g.lead}\n\n` + g.sections.map(s => `${s.h.toUpperCase()}\n` + s.items.map(i => `• ${i}`).join('\n')).join('\n\n');
}
export function resultText(state, D, mid) {
  const m = state.matches.find(x => x.id === mid), rec = D.recs[mid]; if (!m) return '';
  const N = id => nameOf(state, id);
  let t = `FIVE26 · ${state.club.name}\n${fmtDate(m.date)} — ${TEAM.A} ${m.score.A} - ${m.score.B} ${TEAM.B}`;
  if (rec) t += '\n\nButeurs : ' + (rec.ids.filter(j => rec.pl[j].goals > 0).sort((a, b) => rec.pl[b].goals - rec.pl[a].goals).map(j => `${N(j)} ${rec.pl[j].goals}`).join(', ') || 'aucun');
  if (rec) t += '\n' + awardsLines(state, rec).join('\n');
  return t;
}
function awardsLines(state, rec) {
  return AWARD_ORDER.filter(k => rec.awards && rec.awards[k]).map(k => `${AWARDS[k].label} : ${rec.awards[k].map(id => nameOf(state, id)).join(', ')}`);
}
export function awardsText(state, D, mid) {
  const rec = D.recs[mid], m = state.matches.find(x => x.id === mid); if (!rec || !m) return '';
  const w = D.totw.find(t => t.mids.includes(mid));
  return `FIVE26 · Récompenses du ${fmtDate(m.date)}\n` + awardsLines(state, rec).join('\n') + (w && w.ids.length ? `\nTOTW : ${w.ids.map(id => nameOf(state, id)).join(', ')}` : '');
}
export function compoText(state, m, D) {
  const line = t => m.teams[t].map(id => `${nameOf(state, id)} (${Math.round(D.players[id] ? D.players[id].ovr : 65)})`).join(', ');
  return `FIVE26 · Compos du ${fmtDate(m.date)} ${m.time || ''}\n${m.place}\n\n${TEAM.A} : ${line('A')}\n${TEAM.B} : ${line('B')}`;
}
export function cardText(state, D, id) {
  const p = state.players.find(x => x.id === id), d = D.players[id]; if (!p || !d) return '';
  const last = d.hist.length > 1 ? d.ovr - d.hist[d.hist.length - 2].ovr : 0;
  const awc = {}; for (const a of d.aw) awc[a.k] = (awc[a.k] || 0) + 1;
  return `FIVE26 · Carte de ${p.name}${p.nick ? ` « ${p.nick} »` : ''}\nNote générale ${Math.round(d.ovr)} (${signed(last)} au dernier match)\n${STATS.map(s => `${s} ${Math.round(d.st[s])}`).join(' · ')}\n${d.mp} matchs · ${d.g} buts · ${d.mp ? Math.round(d.w / d.mp * 100) : 0} % de victoires` + (Object.keys(awc).length ? `\nPalmarès : ${AWARD_ORDER.filter(k => awc[k]).map(k => `${awc[k]}× ${AWARDS[k].label}`).join(', ')}` : '');
}
export function rankText(state, title, rows, fmt) {
  return `FIVE26 · ${state.club.name}\nClassement — ${title}\n` + rows.slice(0, 10).map(r => `${r.rank}. ${nameOf(state, r.id)} — ${fmt(r.val)}`).join('\n');
}
export { STAT_LABEL };
