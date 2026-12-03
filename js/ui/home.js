// FIVE26 — accueil contextuel : un élément fort selon le moment, puis un flux éditorial court.
import { TEAM, AWARD_ORDER, AWARDS } from '../config.js';
import { esc, f1, signed, fmtDate, parseD } from '../util.js';
import { rankOf, playerSummary, ranking } from '../stats.js';
import { verdict, homeTitle, ordinal, personalFacts } from '../copy.js';
import { icon, av, card, cardBack, shareBtn } from './kit.js';
import { teamGap } from '../teams.js';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

export function scoreboard(c, m, meta = '') {
  const rec = c.D.recs[m.id], x = rec && rec.pl[c.me];
  const res = x ? (x.won > 0 ? 'Victoire' : x.won < 0 ? 'Défaite' : 'Nul') : '';
  return `<div class="sb"><div class="sb-row"><div class="sb-t a"><i></i><span>${TEAM.A}</span></div><div class="sb-s"><span>${m.score.A}</span><em>–</em><span>${m.score.B}</span></div><div class="sb-t b"><i></i><span>${TEAM.B}</span></div></div>
  <p class="sb-m">${meta || esc(fmtDate(m.date))}${res ? ` · <b>${res}</b>` : ''}</p></div>`;
}
export function awardChips(c, mid) {
  const rec = c.D.recs[mid]; if (!rec) return '';
  const items = AWARD_ORDER.filter(k => k !== 'TOTW' && rec.awards[k]).map(k => `<button class="awb" data-act="player" data-id="${esc(rec.awards[k][0])}"><span class="aw aw-${k}"><i>${AWARDS[k].label}</i><span>${esc(rec.awards[k].map(c.name).join(', '))}</span></span></button>`);
  return items.length ? `<div class="chips">${items.join('')}</div>` : '';
}

export function homeContext(c) {
  const { S, D } = c, me = c.me;
  const ms = S.matches.slice().sort((a, b) => a.date.localeCompare(b.date));
  const voting = ms.filter(m => m.status === 'voting' && m.participants.includes(me));
  const toVote = voting.find(m => !(S.votes[m.id] || {})[me]);
  if (toVote) return { kind: 'vote', m: toVote };
  // Première consultation mise en avant : dernier match joué, pas encore révélé, de moins de 15 jours.
  const myLast = D.order.slice().reverse().find(id => D.recs[id].pl[me]);
  if (myLast && !c.seen.has(myLast) && (Date.parse(c.today) - Date.parse(D.recs[myLast].date)) / 864e5 <= 14) return { kind: 'reveal', m: S.matches.find(x => x.id === myLast) };
  const waiting = voting.find(m => (S.votes[m.id] || {})[me]);
  if (waiting) return { kind: 'waiting', m: waiting };
  const next = ms.find(m => m.status === 'planned' && m.date >= c.today);
  if (next) return { kind: 'prematch', m: next };
  return { kind: 'idle' };
}

const STEPS = ['Dispo', 'Compo', 'Match', 'Notes', 'Verdict'];
export function stageOf(c, ctx) {
  if (ctx.kind === 'vote' || ctx.kind === 'waiting') return 3;
  if (ctx.kind === 'reveal') return 4;
  if (ctx.kind === 'prematch') { const m = ctx.m; return m.teams.A.length === 5 && m.teams.B.length === 5 ? (m.date <= c.today ? 2 : 1) : 0; }
  return -1;
}
function frise(i) {
  if (i < 0) return '';
  return `<ol class="frise" aria-label="Étape ${i + 1} sur 5 : ${STEPS[i]}">${STEPS.map((l, k) => `<li class="${k < i ? 'ok' : k === i ? 'on' : ''}"${k === i ? ' aria-current="step"' : ''}><i></i><span>${l}</span></li>`).join('')}</ol>`;
}

function myAward(c) {
  const lastId = c.D.order[c.D.order.length - 1]; if (!lastId) return null;
  const a = c.D.players[c.me] && c.D.players[c.me].aw.filter(x => x.mid === lastId);
  if (!a || !a.length) return null;
  return a.sort((x, y) => AWARD_ORDER.indexOf(x.k) - AWARD_ORDER.indexOf(y.k))[0];
}

export function vHome(c) {
  const { S, D } = c; const ctx = homeContext(c), meP = c.pl(c.me), md = D.players[c.me];
  const lastId = D.order[D.order.length - 1], last = lastId && S.matches.find(m => m.id === lastId);
  const day = m => `J${D.order.filter(id => D.recs[id].date <= m.date).length + (m.status === 'closed' ? 0 : 1)}`;
  let hero = '';

  if (ctx.kind === 'vote') {
    const m = ctx.m, ballots = S.votes[m.id] || {}, voted = m.participants.filter(id => ballots[id]);
    hero = `<span class="hx-num">${day(m)}</span><p class="eyebrow">Match du ${esc(fmtDate(m.date))}</p>
    <h1 class="mega">${esc(homeTitle('vote', m.id))}</h1>
    <div class="vfs" aria-label="Score final"><span class="vfs-t">${TEAM.A}</span><b class="vfs-n">${m.score.A}</b><i>–</i><b class="vfs-n">${m.score.B}</b><span class="vfs-t">${TEAM.B}</span></div>
    <div class="vprog"><div class="vprog-h"><span>${voted.length ? `<span class="stack">${voted.slice(0, 5).map(id => av(c.pl(id), 'sm')).join('')}</span>` : ''}Votes</span><b>${voted.length}<small>/${m.participants.length}</small></b></div>
    <div class="vprog-b" role="progressbar" aria-valuemin="0" aria-valuemax="${m.participants.length}" aria-valuenow="${voted.length}">${m.participants.map(id => `<i class="${ballots[id] ? 'on' : ''}"></i>`).join('')}</div></div>
    <button class="cta go-vote" data-act="vote-start" data-id="${esc(m.id)}"><span><b>GO. Noter les joueurs</b><small>${m.participants.length} joueurs · rapide ou détaillé</small></span><span class="go">${icon('arrow')}</span></button>`;
  } else if (ctx.kind === 'reveal') {
    const m = ctx.m;
    hero = `<span class="hx-num">${day(m)}</span><p class="eyebrow">FIVE REVEAL · ${esc(fmtDate(m.date))}</p>
    <h1 class="mega">${esc(homeTitle('reveal', m.id + c.me))}</h1>
    <div class="hx-seal"><button class="seal-card" data-act="reveal" data-id="${esc(m.id)}" aria-label="Découvrir mes résultats">${cardBack('lg', { tilt: true })}</button>
    <p class="hx-sub">Ta note, ta carte et tes récompenses t’attendent. Personne ne les a vues avant toi.</p></div>
    <button class="cta" data-act="reveal" data-id="${esc(m.id)}"><span><b>Découvrir mes résultats</b><small>15 secondes · tu peux passer</small></span><span class="go">${icon('arrow')}</span></button>`;
  } else if (ctx.kind === 'waiting') {
    const m = ctx.m, n = m.participants.filter(id => (S.votes[m.id] || {})[id]).length, all = m.participants.length;
    hero = `<span class="hx-num">${day(m)}</span><p class="eyebrow">Match du ${esc(fmtDate(m.date))}</p>
    <h1 class="mega">${esc(homeTitle('waiting', m.id))}</h1>
    <div class="hx-row"><span class="ring" style="--p:${Math.round(n / all * 100)}"><b>${n}/${all}</b></span><span class="mute">Les résultats tombent dès le dernier vote. Relance ceux qui traînent.</span></div>
    <button class="btn chalk wide" data-act="match" data-id="${esc(m.id)}">Voir qui a voté</button>`;
  } else if (ctx.kind === 'prematch') {
    const m = ctx.m, d = parseD(m.date), inn = m.participants.includes(c.me), out = (m.out || []).includes(c.me), n = m.participants.length;
    const side = m.teams.A.includes(c.me) ? 'A' : m.teams.B.includes(c.me) ? 'B' : null, st = stageOf(c, ctx);
    const date = `<div class="hx-date"><span class="big-n">${d.getDate()}</span><div><b>${st === 2 ? 'Ce soir' : DAYS[d.getDay()]}</b><span>${MONTHS[d.getMonth()]} · ${esc(m.time || '')} · ${esc(m.place)}</span></div></div>`;
    if (st === 0) {
      hero = `<p class="eyebrow">Convocation</p>${date}
      <h1 class="mega">${inn ? 'Tu es dans le 5' : out ? 'Pas cette fois' : esc(homeTitle('prematch', m.id))}</h1>
      <div class="hx-row"><span class="stack">${m.participants.slice(0, 7).map(id => av(c.pl(id), 'sm')).join('')}</span><span class="mute"><b class="hx-n">${n}</b>/10 dispo${10 - n > 0 ? ` · il manque ${10 - n}` : ' · complet'}</span></div>
      ${inn ? `<button class="btn ghost wide" data-act="join" data-id="${esc(m.id)}">${icon('check')}J’y suis · me désinscrire</button>`
        : `<div class="hx-duo"><button class="cta" data-act="join" data-id="${esc(m.id)}" ${n >= 10 ? 'disabled' : ''}><span><b>${n >= 10 ? 'Complet' : 'Je viens'}</b><small>${out ? 'Tu peux changer d’avis' : 'Un toucher et c’est noté'}</small></span><span class="go">${icon('check')}</span></button>
        ${out ? '' : `<button class="btn chalk" data-act="decline" data-id="${esc(m.id)}">Pas cette fois</button>`}</div>`}
      ${c.admin && n === 10 ? `<button class="btn volt wide" data-act="match" data-id="${esc(m.id)}">Faire les équipes</button>` : ''}`;
    } else {
      const g = teamGap(m.teams, id => (c.D.players[id] || { ovr: 65 }).ovr), bal = Math.round(Math.min(g.A, g.B) / Math.max(g.A, g.B, 1) * 100);
      const col = t => `<div class="hx-team${side === t ? ' me' : ''}"><span class="eyebrow">${TEAM[t]} · ${Math.round(g[t])}</span><span class="stack">${m.teams[t].map(id => av(c.pl(id), 'sm')).join('')}</span></div>`;
      hero = `<p class="eyebrow">${st === 2 ? 'Jour de match' : 'La compo est tombée'}</p>${date}
      <h1 class="mega">${side ? `Tu joues avec les ${TEAM[side]}` : 'Les équipes sont faites'}</h1>
      <div class="hx-teams">${col('A')}<b class="hx-bal" title="Équilibre des équipes">${bal}%<small>équilibre</small></b>${col('B')}</div>
      ${st === 2 ? `<p class="watch-b">${icon('watch')}<span>Les buts se comptent à la montre. Pas besoin de téléphone sur le terrain.</span></p>` : ''}
      ${c.admin ? `<button class="cta" data-act="match" data-id="${esc(m.id)}"><span><b>${st === 2 ? 'Saisir le score' : 'Ajuster la compo'}</b><small>${st === 2 ? 'Puis la notation s’ouvre pour tous' : 'Équilibrer, relancer, échanger'}</small></span><span class="go">${icon('arrow')}</span></button>`
        : `<button class="btn chalk wide" data-act="match" data-id="${esc(m.id)}">Voir le match</button>`}`;
    }
  }
  if (!hero) {
    const s = playerSummary(D, c.me), rk = rankOf(D, S, c.me), aw = myAward(c);
    const x = last && D.recs[last.id].pl[c.me];
    const title = aw && aw.k === 'MVP' ? 'Patron du five' : aw && aw.k !== 'Flop' && aw.k !== 'Croqueur' ? `${AWARDS[aw.k].label} du soir` : x ? verdict(x.note, last.id + c.me) : homeTitle('idle', c.me);
    hero = `<p class="eyebrow">Salut ${esc(meP ? meP.name : '')}</p><h1 class="mega">${esc(title)}</h1>
    <div class="hx-card">${meP ? card(meP, md, { size: 'lg', tilt: true, vt: 'pc-' + c.me, special: aw ? aw.k : undefined, at: aw || undefined, noLink: false }) : ''}
    <div class="hx-side">${s.mp ? `<div class="big-n" style="color:${s.lastDelta >= 0 ? 'var(--volt)' : 'var(--impact)'}">${signed(s.lastDelta)}<small>au dernier match</small></div>` : ''}${rk ? `<div class="big-n">${ordinal(rk.rank)}<small>sur ${rk.of}</small></div>` : ''}</div></div>
    ${shareBtn('card', c.me, 'Partager ma carte', 'chalk sm')}`;
  }

  // Flux éditorial : 3 lignes au plus, jamais ce que montre déjà le héros
  const rows = [];
  const next = S.matches.filter(m => m.status === 'planned' && m.date >= c.today).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (next && ctx.kind !== 'prematch') rows.push(`<button class="fd" data-act="match" data-id="${esc(next.id)}"><span class="eyebrow">Prochain match</span><b>${esc(fmtDate(next.date))} · ${esc(next.time || '')} · ${next.participants.length}/10${next.participants.includes(c.me) ? ' · tu y es' : ''}</b>${icon('arrow')}</button>`);
  if (last && ctx.kind !== 'reveal') {
    const rec = D.recs[last.id], mvp = rec.awards.MVP ? rec.awards.MVP.map(c.name).join(', ') : null;
    rows.push(`<button class="fd" data-act="match" data-id="${esc(last.id)}"><span class="eyebrow">Dernier match</span><b>${TEAM.A} ${last.score.A}–${last.score.B} ${TEAM.B}${mvp ? ` · MVP ${esc(mvp)}` : ''}</b>${icon('arrow')}</button>`);
  }
  const rk = ranking(D, S, 'ovr', 'all', c.today).rows, i = rk.findIndex(r => r.id === c.me);
  if (i >= 0 && rk.length > 1) {
    const o = rk[i > 0 ? i - 1 : 1], gap = Math.abs(o.val - rk[i].val);
    rows.push(`<button class="fd" data-act="cmp-with" data-id="${esc(c.me)}" data-o="${esc(o.id)}"><span class="eyebrow">Ta place · ${ordinal(i + 1)} sur ${rk.length} · duel</span><b>${i > 0 ? `${esc(c.name(o.id))} est à ${f1(gap)} point${gap >= 2 ? 's' : ''} devant toi` : `Tu as ${f1(gap)} point${gap >= 2 ? 's' : ''} d’avance sur ${esc(c.name(o.id))}`}</b>${icon('arrow')}</button>`);
  }
  if (last && rows.length < 3) {
    const com = Object.values(S.votes[last.id] || {}).map(v => v.comment).filter(Boolean)[0];
    if (com) rows.push(`<button class="fd" data-act="match" data-id="${esc(last.id)}"><span class="eyebrow">Entendu en tribune</span><q>${esc(com)}</q>${icon('arrow')}</button>`);
  }
  if (last && D.recs[last.id].pl[c.me] && ctx.kind !== 'reveal') {
    const facts = personalFacts(D, c.me, last.id);
    if (facts.length && rows.length < 4) rows.splice(1, 0, `<button class="fd" data-act="reveal" data-id="${esc(last.id)}"><span class="eyebrow">Ton dernier match</span><b>${esc(facts[0])}</b>${icon('arrow')}</button>`);
  }
  return `<section class="hx hx-${ctx.kind}">${frise(stageOf(c, ctx))}${hero}</section><section class="feed stg">${rows.slice(0, 3).map((r, k) => r.replace('class="fd"', `class="fd" style="--i:${k}"`)).join('')}</section>`;
}
export { esc };
