// FIVE26 — matchs : liste, avant-match, notation express, après-match, corrections.
import { TEAM, STATS, STAT_LABEL } from '../config.js';
import { esc, f1, f2, fmtDate, nextWeekday, parseD } from '../util.js';
import { sideOf, goalCheck, closedMatches } from '../engine.js';
import { teamGap } from '../teams.js';
import { compoText, buildGazette } from '../texts.js';
import { verdict } from '../copy.js';
import { icon, av, notePill, scaleColor, scaleText, scaleLabel, waLink, confirmBtn, deltaPill, shareBtn, cardBack } from './kit.js';
import { scoreboard, awardChips } from './home.js';

const MON = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];

export function vMatches(c, embedded = false) {
  const { S, D } = c;
  const up = S.matches.filter(m => m.status !== 'closed').sort((a, b) => a.date.localeCompare(b.date));
  const done = closedMatches(S).reverse();
  const row = (m, k) => {
    const d = parseD(m.date), rec = D.recs[m.id], x = rec && rec.pl[c.me];
    const right = m.status === 'closed'
      ? `<span class="mi-s"><b>${m.score.A}–${m.score.B}</b>${x ? `<em class="res ${x.won > 0 ? 'V' : x.won < 0 ? 'D' : 'N'}">${x.won > 0 ? 'V' : x.won < 0 ? 'D' : 'N'}</em>` : ''}</span>`
      : `<span class="badge ${m.status}">${m.status === 'voting' ? 'Notation' : `${m.participants.length}/10`}</span>`;
    const sub = m.status === 'closed' ? (rec && rec.awards.MVP ? `MVP ${rec.awards.MVP.map(c.name).join(', ')}` : '') : m.status === 'voting' ? `${Object.keys(S.votes[m.id] || {}).length}/${m.participants.length} votes` : esc(m.place);
    const fresh = m.status === 'closed' && x && !c.seen.has(m.id);
    return `<button class="mi${m.status !== 'closed' ? ' up' : ''}${fresh ? ' fresh' : ''}" style="--i:${k}" data-act="match" data-id="${esc(m.id)}"><span class="mi-d"><b>${d.getDate()}</b><i>${MON[d.getMonth()]}</i>${fresh ? '<em class="nd" aria-label="Résultats à découvrir"></em>' : ''}</span><span class="mi-m"><b>${m.status === 'closed' ? `${TEAM.A} – ${TEAM.B}` : `${esc(fmtDate(m.date))} · ${esc(m.time || '')}`}</b><small>${esc(sub)}</small></span>${right}</button>`;
  };
  return `<section class="view${embedded ? ' cal' : ''}"><div class="pg-h">${embedded ? '<div><p class="eyebrow">Calendrier</p><h2 class="t2">Les fives</h2></div>' : '<h1 class="t1">Matchs</h1>'}${c.admin ? `<button class="btn volt sm" data-act="new-match">${icon('plus')}Nouveau</button>` : ''}</div>
  ${up.length ? `<div class="ml stg">${up.map(row).join('')}</div>` : ''}
  ${done.length ? `<h3 class="sect">Joués · ${done.length}</h3><div class="ml stg">${done.map((m, k) => row(m, k + up.length)).join('')}</div>` : ''}${!up.length && !done.length ? '<p class="empty">Pas encore de match. Le premier coup d’envoi, c’est toi.</p>' : ''}</section>`;
}

export function sheetNewMatch(c) {
  return `<form data-form="new-match"><h2>Nouveau match</h2>
  <div class="row2"><label>Date<input type="date" name="date" required value="${nextWeekday(c.today, 2)}"></label><label>Heure<input type="time" name="time" value="20:00"></label></div>
  <label>Lieu<input name="place" value="UrbanSoccer — terrain 3" maxlength="60"></label>
  <div class="acts"><button class="btn volt wide">Créer le match</button></div></form>`;
}
export function sheetEditMatch(c, m) {
  return `<form data-form="edit-match" data-id="${esc(m.id)}"><h2>Modifier</h2>
  <div class="row2"><label>Date<input type="date" name="date" required value="${esc(m.date)}"></label><label>Heure<input type="time" name="time" value="${esc(m.time || '')}"></label></div>
  <label>Lieu<input name="place" value="${esc(m.place)}" maxlength="60"></label>
  <div class="acts"><button class="btn volt wide">Enregistrer</button></div>
  <div class="dz">${confirmBtn(c.ui, 'delm:' + m.id, 'Supprimer le match')}</div></form>`;
}

export function vMatch(c) {
  const { S, ui } = c; const m = S.matches.find(x => x.id === ui.match);
  if (!m) return vMatches(c);
  if (ui.sent && ui.sent.mid === m.id) return sentScreen(c, m);
  if (ui.vote && ui.vote.mid === m.id) return voteFlow(c, m);
  const head = `<button class="back" data-act="back">${icon('back')}FIVE</button>`;
  if (ui.fix && ui.fix.mid === m.id) return `<section class="view">${head}${fixPanel(c, m)}</section>`;
  if (m.status === 'planned') return `<section class="view">${head}<div class="pg-h"><div><p class="eyebrow">${esc(m.time || '')} · ${esc(m.place)}</p><h1 class="t1">${esc(fmtDate(m.date, true))}</h1></div>${c.admin ? `<button class="icb" data-act="edit-match-info" data-id="${esc(m.id)}" aria-label="Modifier le match">${icon('edit')}</button>` : ''}</div>${planned(c, m)}</section>`;
  return `<section class="view">${head}${m.status === 'voting' ? voting(c, m) : closed(c, m)}</section>`;
}

/* ---------- Avant le match ---------- */
function planned(c, m) {
  const n = m.participants.length, ovr = id => c.D.players[id].ovr, inn = m.participants.includes(c.me);
  let h = '';
  if (!inn && n < 10) h += `<button class="cta mb" data-act="join" data-id="${esc(m.id)}"><span><b>Je suis dispo</b><small>${10 - n} place${10 - n > 1 ? 's' : ''} restante${10 - n > 1 ? 's' : ''}</small></span><span class="go">${icon('check')}</span></button>`;
  h += `<div class="panel"><div class="ph"><h3>Le groupe</h3><span class="count${n === 10 ? ' ok' : ''}">${n}/10</span></div>
  <div class="pick">${c.active().filter(p => c.admin || m.participants.includes(p.id) || p.id === c.me).map(p => { const on = m.participants.includes(p.id); return `<button class="pchip${on ? ' on' : ''}" data-act="pick" data-id="${esc(p.id)}" ${!on && n >= 10 ? 'disabled' : ''}>${av(p, 'sm')}<span>${esc(p.name)}</span></button>`; }).join('')}</div></div>`;
  if (n < 10) return h;
  const full = m.teams.A.length === 5 && m.teams.B.length === 5, un = m.participants.filter(id => !m.teams.A.includes(id) && !m.teams.B.includes(id));
  const gap = teamGap(m.teams, ovr);
  const col = t => `<div class="tcol ${t.toLowerCase()}"><div class="th"><span>${TEAM[t]}</span>${m.teams[t].length ? `<span>${f1(gap[t])}</span>` : ''}</div>${m.teams[t].map(id => `<button class="tp" data-act="swap" data-id="${esc(id)}">${av(c.pl(id), 'sm')}<span>${esc(c.name(id))}</span></button>`).join('')}</div>`;
  h += `<div class="panel"><div class="ph"><h3>Les équipes</h3>${c.admin ? `<div class="mini-acts"><button class="btn sm volt" data-act="compose" data-k="bal">Équilibrer</button><button class="btn sm" data-act="compose" data-k="rnd">Mélanger</button></div>` : ''}</div>
  ${un.length ? `<div class="pick mb">${un.map(id => `<button class="pchip" data-act="assign" data-id="${esc(id)}">${av(c.pl(id), 'sm')}<span>${esc(c.name(id))}</span></button>`).join('')}</div>` : ''}
  ${m.teams.A.length + m.teams.B.length ? `<div class="teams">${col('A')}${col('B')}</div>` : `<p class="hint">${c.admin ? '« Équilibrer » cherche la répartition la plus juste parmi les 252 possibles.' : 'Les équipes arrivent bientôt.'}</p>`}
  ${full ? `<div class="acts">${waLink(compoText(c.S, m, c.D), 'Envoyer les compos', 'ghost sm')}</div>` : ''}</div>`;
  if (full && c.admin) {
    const sc = t => `<div class="sc ${t.toLowerCase()}"><span>${TEAM[t]}</span><div class="step big"><button data-act="score" data-t="${t}" data-d="-1" aria-label="Un but de moins">−</button><b>${m.score[t]}</b><button data-act="score" data-t="${t}" data-d="1" aria-label="Un but de plus">+</button></div></div>`;
    const wt = m.watch ? `<p class="watch-b">${icon('watch')}<span>Score et buteurs reçus de la montre · ${m.watch.goals} buts${m.watch.unknown ? ` · ${m.watch.unknown} nom(s) non reconnu(s)` : ''}</span></p>` : '';
    h += `<div class="panel"><h3>Score final</h3>${wt}<div class="score" style="margin-top:12px">${sc('A')}${sc('B')}</div><div class="acts"><button class="btn volt wide" data-act="validate-score">Valider · ouvrir les votes</button></div></div>`;
  }
  return h;
}

/* ---------- Votes en cours ---------- */
function voting(c, m) {
  const ballots = c.S.votes[m.id] || {}, voted = m.participants.filter(id => ballots[id]).length, all = m.participants.length;
  const mine = m.participants.includes(c.me), meVoted = !!ballots[c.me];
  const gc = goalCheck(m, ballots), gcBad = !gc.ok && !gc.A.waiting && !gc.B.waiting;
  let h = scoreboard(c, m, `Votes en cours · ${esc(fmtDate(m.date))}`);
  if (mine && !meVoted) h += `<button class="cta mb" data-act="vote-start" data-id="${esc(m.id)}"><span><b>GO. Noter les joueurs</b><small>${m.participants.length} joueurs · rapide ou détaillé</small></span><span class="go">${icon('arrow')}</span></button>`;
  h += `<div class="panel"><div class="ph"><h3>${mine && meVoted ? 'Tes notes sont parties' : 'Le vestiaire vote'}</h3><span class="count${voted === all ? ' ok' : ''}">${voted}/${all}</span></div>
  <div class="bar"><i style="transform:scaleX(${voted / all})"></i></div>
  <div class="who">${m.participants.map(id => `<span class="tag${ballots[id] ? ' on' : ''}">${esc(c.name(id))}</span>`).join('')}</div>
  ${gcBad ? `<p class="warnline">${icon('warn')}Les buts déclarés ne collent pas au score.</p>` : ''}</div>`;
  if (c.admin) {
    const others = m.participants.filter(id => !ballots[id] && id !== c.me);
    h += `<details class="panel adm"><summary>${icon('lock')} Admin</summary><div class="acts">
    ${others.length ? `<button class="btn" data-act="sim-votes">Simuler les ${others.length} autres votes · démo</button>` : ''}
    ${confirmBtn(c.ui, 'close:' + m.id, voted < all ? `Clôturer à ${voted}/${all}` : 'Clôturer')}
    <button class="btn" data-act="fix-open" data-id="${esc(m.id)}">Corriger</button></div></details>`;
  }
  return h;
}

/* ---------- Notation hybride : rapide (1 toucher) ou détaillée (5 catégories) ---------- */
const r10 = n => Math.min(10, Math.max(1, Math.round(n)));
const fN = n => (Number.isInteger(n) ? String(n) : f1(n));
export const isNoted = n => typeof n === 'number' && n >= 1 && n <= 10;
export const detAvg = d => { const xs = STATS.map(s => d && d[s]).filter(Number.isInteger); return xs.length === STATS.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 10) / 10 : null; };
export function noteRow(c, v, id, o = {}) {
  const n = v.notes[id], d = (v.det && v.det[id]) || {}, open = !!(v.open && v.open[id]) && !o.closed;
  const nd = STATS.filter(s => Number.isInteger(d[s])).length, mean = detAvg(d), src = v.src && v.src[id];
  const lab = isNoted(n) ? `${src === 'avg' ? `${fN(n)} · ` : ''}${scaleLabel(r10(n))}` : 'À noter';
  let sug = '';
  if (mean != null) {
    sug = src === 'avg' && n === mean
      ? `<div class="dsum ok">${icon('check')}<span>Note générale = moyenne des catégories : <b>${f1(mean)}</b></span></div>`
      : src === 'manual' && isNoted(n) && v.kept && v.kept[id] === mean
      ? `<div class="dsum ok">${icon('check')}<span>Tu gardes <b>${fN(n)}</b> en note générale (moyenne ${f1(mean)}).</span><button class="lnk" data-act="det-avg" data-id="${esc(id)}">Prendre ${f1(mean)}</button></div>`
      : `<div class="dsum"><span>Moyenne des 5 catégories</span><b class="dmean" style="--c:${scaleColor(r10(mean))};--t:${scaleText(r10(mean))}">${f1(mean)}</b>
        <div class="dacts"><button class="btn volt sm" data-act="det-avg" data-id="${esc(id)}">Prendre ${f1(mean)}</button>${isNoted(n) ? `<button class="btn sm" data-act="det-keep" data-id="${esc(id)}">Garder ${fN(n)}</button>` : ''}</div></div>`;
  } else if (nd) sug = `<p class="dhint">${nd}/5 catégories · la moyenne sera proposée à 5/5.</p>`;
  return `<div class="vrow${isNoted(n) ? ' done' : ''}${open ? ' open' : ''}" id="vr-${esc(id)}"${isNoted(n) ? ` style="--c:${scaleColor(r10(n))}"` : ''}>
  <div class="vw">${av(c.pl(id))}<b>${esc(c.name(id))}</b><em class="vn">${esc(lab)}</em>
  <button class="vx${nd ? ' has' : ''}" data-act="det" data-id="${esc(id)}" aria-expanded="${open}" aria-controls="dt-${esc(id)}" aria-label="${open ? 'Replier' : 'Noter en détail'} ${esc(c.name(id))}">${nd && !open ? `<small>${nd}/5</small>` : ''}<i></i></button></div>
  <div class="scale" role="radiogroup" aria-label="Note générale de ${esc(c.name(id))}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => { const on = n === k, near = isNoted(n) && !Number.isInteger(n) && r10(n) === k; return `<button role="radio" aria-checked="${on}" class="${on ? 'on' : near ? 'near' : ''}" style="--c:${scaleColor(k)};--t:${scaleText(k)}" data-act="note" data-id="${esc(id)}" data-n="${k}">${k}</button>`; }).join('')}</div>
  <div class="det" id="dt-${esc(id)}"><div class="det-in">${STATS.map(s => `<div class="drow"><span>${esc(STAT_LABEL[s])}</span><div class="dsc" role="radiogroup" aria-label="${esc(STAT_LABEL[s])} de ${esc(c.name(id))}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => `<button role="radio" aria-checked="${d[s] === k}" class="${d[s] === k ? 'on' : ''}" style="--c:${scaleColor(k)};--t:${scaleText(k)}" data-act="dnote" data-id="${esc(id)}" data-s="${s}" data-n="${k}"${open ? '' : ' tabindex="-1"'}>${k}</button>`).join('')}</div></div>`).join('')}${sug}</div></div></div>`;
}
export const voteSeg = (m, v) => m.participants.map(id => `<i class="${isNoted(v.notes[id]) ? 'on' : ''}"></i>`).join('');
function voteFlow(c, m) {
  const v = c.ui.vote, side = sideOf(m, v.voter), other = side === 'A' ? 'B' : 'A';
  const mates = m.teams[side].filter(id => id !== v.voter), opp = m.teams[other];
  const done = m.participants.filter(id => isNoted(v.notes[id])).length, all = m.participants.length;
  const bar = back => `<div class="vbar"><button class="icb" data-act="${back ? 'vote-step' : 'vote-cancel'}" data-k="notes" aria-label="${back ? 'Revenir aux notes' : 'Fermer'}">${icon(back ? 'back' : 'close')}</button><div class="vseg" id="vseg">${voteSeg(m, v)}</div><span class="vcount" id="vcount">${done}/${all}</span></div>`;
  if (v.step === 'notes') {
    return `<section class="vote">${bar(false)}${v.voter !== c.me ? `<p class="eyebrow">Bulletin de ${esc(c.name(v.voter))} · démo admin</p>` : ''}<h1 class="t1">Note le match</h1><p class="sub">Un toucher par joueur, de 1 à 10. Envie d’être précis ? Touche <b class="plus">+</b> pour noter attaque, défense, technique, collectif et physique.</p>
    <h2 class="vg">Tes coéquipiers · ${TEAM[side]}</h2>${mates.map(id => noteRow(c, v, id)).join('')}
    <h2 class="vg">Tes adversaires · ${TEAM[other]}</h2>${opp.map(id => noteRow(c, v, id)).join('')}
    <h2 class="vg">Toi</h2>${noteRow(c, v, v.voter)}</section>
    <div class="vdock${done === all ? ' show' : ''}" id="vdock"><button class="btn volt" data-act="vote-step" data-k="extra">C’est noté · continuer</button></div>`;
  }
  const others = m.participants.filter(id => id !== v.voter);
  const nObs = Object.values(v.obs).reduce((s, o) => s + Object.keys(o).length, 0);
  return `<section class="vote">${bar(true)}<h1 class="t1">Dernière touche</h1>
  <button class="recap" data-act="vote-step" data-k="notes"><span>Tes 10 notes</span><span class="rcn">${m.participants.map(id => `<i class="${Number.isInteger(v.notes[id]) ? '' : 'dec'}" style="background:${scaleColor(r10(v.notes[id]))};color:${scaleText(r10(v.notes[id]))}">${fN(v.notes[id])}${v.det && v.det[id] && Object.keys(v.det[id]).length ? '<b></b>' : ''}</i>`).join('')}</span><small>Modifier</small></button>
  ${m.watch && m.goalsFix && Number.isInteger(m.goalsFix[v.voter])
    ? `<div class="panel"><div class="ph" style="margin:0"><h3>Mes buts</h3><b class="watch-n">${m.goalsFix[v.voter]}</b></div><p class="watch-b" style="margin:6px 0 0">${icon('watch')}<span>Comptés par la montre pendant le match.</span></p></div>`
    : `<div class="panel"><div class="ph" style="margin:0"><h3>Mes buts</h3><div class="step"><button data-act="vote-goals" data-d="-1" aria-label="Un but de moins">−</button><b>${v.goals}</b><button data-act="vote-goals" data-d="1" aria-label="Un but de plus">+</button></div></div></div>`}
  <div class="panel"><h3>Le Croqueur du soir <span class="mute" style="font-weight:500">· facultatif</span></h3><p class="hint">Celui qui a vendangé le plus d’occasions.</p>
  <div class="pick">${others.map(id => `<button class="pchip${v.croqueur === id ? ' on' : ''}" data-act="croq" data-id="${esc(v.croqueur === id ? '' : id)}">${av(c.pl(id), 'sm')}<span>${esc(c.name(id))}</span></button>`).join('')}</div></div>
  <details class="panel" id="obsbox"${v.obsOpen ? ' open' : ''}><summary>Un mot, des observations <span class="mute" style="font-weight:500">${nObs ? `· ${nObs}` : '· facultatif'}</span></summary>
  <textarea id="vcom" rows="2" maxlength="400" placeholder="Le tournant du match, une vanne… (anonyme)">${esc(v.comment)}</textarea>
  <p class="hint">Points forts (+) ou faibles (−) : ils font bouger ATT, DEF, TEC, COL et PHY. Une catégorie déjà notée en détail ignore son observation.</p>
  ${m.participants.map(id => `<div class="orow"><span>${esc(c.name(id))}</span><div>${STATS.map(s => { const x = (v.obs[id] || {})[s] || 0; return `<button class="oc${x > 0 ? ' pos' : x < 0 ? ' neg' : ''}" data-act="obs" data-id="${esc(id)}" data-s="${s}" aria-label="${STAT_LABEL[s]} de ${esc(c.name(id))}">${x > 0 ? '+' : x < 0 ? '−' : ''}${s}</button>`; }).join('')}</div></div>`).join('')}</details></section>
  <div class="vdock show"><button class="btn volt" data-act="vote-submit">Envoyer mes notes</button></div>`;
}
function sentScreen(c, m) {
  const ballots = c.S.votes[m.id] || {}, n = m.participants.filter(id => ballots[id]).length, all = m.participants.length;
  const closedNow = m.status === 'closed', mine = m.participants.includes(c.me);
  const others = m.participants.filter(id => !ballots[id] && id !== c.me).length;
  return `<section class="sent"><div class="tick">${icon('check')}</div><p class="eyebrow">${closedNow ? 'Dernier vote reçu' : 'C’est envoyé'}</p>
  <h1 class="mega">${closedNow ? 'Le terrain a parlé' : 'Notes envoyées'}</h1>
  <p class="sub">${closedNow ? 'Tout le monde a voté. Les cartes viennent de bouger.' : `${n}/${all} ont voté. Résultats dès le dernier bulletin.`}</p>
  <div class="acts">${closedNow && mine ? `<button class="cta" data-act="reveal" data-id="${esc(m.id)}"><span><b>Découvrir mes résultats</b><small>Note, carte, récompenses</small></span><span class="go">${icon('arrow')}</span></button>` : ''}
  ${!closedNow && c.admin && others ? `<button class="btn ghost wide" data-act="sim-votes">Simuler les ${others} autres votes · démo</button>` : ''}
  <button class="btn chalk wide" data-act="nav" data-v="five">Retour au FIVE</button></div></section>`;
}

/* ---------- Après le match ---------- */
function closed(c, m) {
  const { S, D } = c; const rec = D.recs[m.id]; if (!rec) return scoreboard(c, m);
  const x = rec.pl[c.me], g = buildGazette(S, D, m.id), mvp = rec.awards.MVP;
  let h = scoreboard(c, m, `${rec.complete ? 'Terminé' : `Terminé · ${rec.voters.length}/${rec.ids.length} votes`} · ${esc(fmtDate(m.date))}`);
  // Résultats scellés tant que le joueur n'a pas vécu sa révélation : rien n'est dévoilé avant.
  if (x && !c.seen.has(m.id)) {
    return h + `<div class="seal"><button class="seal-card" data-act="reveal" data-id="${esc(m.id)}" aria-label="Découvrir mes résultats">${cardBack('md', { tilt: true })}</button>
    <p class="eyebrow">FIVE REVEAL</p><h2 class="t1">Tes résultats sont prêts</h2><p class="sub">Ta note, ta carte, tes récompenses. Le reste du match se dévoile après.</p>
    <button class="cta" data-act="reveal" data-id="${esc(m.id)}"><span><b>Découvrir mes résultats</b><small>15 secondes · tu peux passer</small></span><span class="go">${icon('arrow')}</span></button>
    <button class="link" data-act="reveal-peek" data-id="${esc(m.id)}">Voir le détail du match sans la révélation</button></div>`;
  }
  h += awardChips(c, m.id);
  if (x) {
    const k = x.note == null ? 6 : Math.max(1, Math.min(10, Math.round(x.note)));
    const wt = q => Math.round(x.weights[q] * 100);
    h += `<div class="panel mynote"><div class="big-n" style="color:${scaleColor(k)}">${f1(x.note)}<small>ma note</small></div>
    <div><p class="eyebrow">${esc(verdict(x.note, m.id + c.me))}</p><p style="margin:6px 0 10px;font-weight:600">Carte ${Math.round(x.ovrBefore)} → ${Math.round(x.ovrAfter)} ${deltaPill(x.ovrAfter - x.ovrBefore)}</p>
    <button class="btn sm volt" data-act="reveal" data-id="${esc(m.id)}">${icon('spark')}Revoir mon FIVE REVEAL</button></div>
    <details><summary class="mute" style="font-weight:600;font-size:13.5px">Comment elle est calculée</summary><p class="calc">Coéquipiers <b>${f2(x.tm)}</b> (${wt('tm')} %) · Adversaires <b>${f2(x.op)}</b> (${wt('op')} %) · Toi <b>${x.sf == null ? '—' : f1(x.sf)}</b> (${wt('sf')} %)</p></details></div>`;
  }
  const rows = t => rec.ids.filter(j => rec.pl[j].side === t).sort((a, b) => (rec.pl[b].note ?? 0) - (rec.pl[a].note ?? 0)).map(j => `<button class="nrow${j === c.me ? ' me' : ''}" data-act="player" data-id="${esc(j)}"><span>${esc(c.name(j))}${rec.pl[j].goals ? ` <small class="mute">· ${rec.pl[j].goals}</small>` : ''}</span>${notePill(rec.pl[j].note)}</button>`).join('');
  h += `<div class="panel"><h3>Les notes</h3><div class="teams notes2" style="margin-top:12px"><div class="tcol a"><div class="th"><span>${TEAM.A}</span></div>${rows('A')}</div><div class="tcol b"><div class="th"><span>${TEAM.B}</span></div>${rows('B')}</div></div></div>`;
  h += `<div class="gzc"><p class="eyebrow">La Gazette du Five</p><h3>${esc(g.title)}</h3>${g.sections.slice(0, 1).flatMap(s => s.items.slice(0, 3)).map(t => `<p>${esc(t)}</p>`).join('')}</div>`;
  h += `<div class="acts mb">${shareBtn(x ? 'recap' : 'result', m.id, 'Partager le match', 'chalk wide')}</div>`;
  if (c.admin) {
    h += `<details class="panel adm"><summary>${icon('lock')} Admin</summary>
    <div class="acts"><button class="btn" data-act="fix-open" data-id="${esc(m.id)}">Corriger</button>${confirmBtn(c.ui, 'reopen:' + m.id, 'Rouvrir les votes')}</div>
    <h3 style="margin-top:18px">Votes individuels</h3>${Object.entries(S.votes[m.id] || {}).map(([vid, vv]) => `<div class="vd"><b>${esc(c.name(vid))}</b> <span class="mute">· fiabilité ${f2(D.players[vid] ? D.players[vid].rel : 1)}</span><div class="rv2">${m.participants.map(id => `<span class="rvi"><span>${esc(c.name(id))}</span>${notePill(vv.notes ? vv.notes[id] : null)}</span>`).join('')}</div>${vv.comment ? `<p class="mute">« ${esc(vv.comment)} »</p>` : ''}</div>`).join('')}</details>`;
  }
  return h;
}

/* ---------- Correction admin ---------- */
function fixPanel(c, m) {
  const f = c.ui.fix, ballots = c.S.votes[m.id] || {};
  const gc = goalCheck({ ...m, teams: f.teams, score: f.score, goalsFix: f.goalsFix }, ballots);
  const row = id => { const decl = ballots[id] && Number.isInteger(ballots[id].goals) ? ballots[id].goals : null; const val = Number.isInteger(f.goalsFix[id]) ? f.goalsFix[id] : decl ?? 0;
    return `<div class="grow"><span>${esc(c.name(id))}</span><div class="step"><button data-act="fix-goal" data-id="${esc(id)}" data-d="-1">−</button><b>${val}</b><button data-act="fix-goal" data-id="${esc(id)}" data-d="1">+</button></div></div>`; };
  const sc = t => `<div class="sc ${t.toLowerCase()}"><span>${TEAM[t]}</span><div class="step big"><button data-act="fix-score" data-t="${t}" data-d="-1">−</button><b>${f.score[t]}</b><button data-act="fix-score" data-t="${t}" data-d="1">+</button></div></div>`;
  return `<h1 class="t1" style="margin:8px 0 16px">Corriger</h1><div class="panel"><div class="score">${sc('A')}${sc('B')}</div></div>
  <div class="panel"><h3>Buts</h3><div class="teams" style="margin-top:10px">${['A', 'B'].map(t => `<div class="tcol ${t.toLowerCase()}">${f.teams[t].map(row).join('')}<p class="chk ${gc[t].ok ? 'ok' : 'ko'}">${gc[t].decl} / ${f.score[t]}</p></div>`).join('')}</div></div>
  <div class="panel"><h3>Équipes <span class="mute" style="font-weight:500">· touche pour changer de camp</span></h3><div class="teams" style="margin-top:10px">${['A', 'B'].map(t => `<div class="tcol ${t.toLowerCase()}">${f.teams[t].map(id => `<button class="tp" data-act="fix-swap" data-id="${esc(id)}"><span>${esc(c.name(id))}</span></button>`).join('')}</div>`).join('')}</div></div>
  <div class="acts"><button class="btn" data-act="fix-cancel">Annuler</button><button class="btn volt" style="flex:1" data-act="fix-save">Enregistrer et recalculer</button></div>`;
}
