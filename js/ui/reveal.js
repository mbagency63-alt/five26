// FIVE26 — FIVE REVEAL : la révélation personnelle après chaque match.
// Lecture seule : tout vient des données déjà calculées par le moteur, rien n'est recalculé ni inventé.
import { TEAM, AWARDS, AWARD_ORDER, tierOf, TIER_LABEL, STATS, STAT_LABEL } from '../config.js';
import { esc, f1, signed, fmtDate, fmtShort } from '../util.js';
import { rankingAt } from '../stats.js';
import { verdict, resultWord, ordinal, mood, noteDiffLine, levelTitle, AWARD_COPY, awardLine, FUN } from '../copy.js';
import { icon, card, cardBack, emblem, scaleColor, safePhoto, initials } from './kit.js';

const MILESTONES = new Set([5, 10, 15, 20, 25, 30, 40, 50, 75, 100]);
const ordF = n => (n === 1 ? '1ʳᵉ' : `${n}ᵉ`);
const noteK = n => (n == null ? 6 : Math.max(1, Math.min(10, Math.round(n))));

/* ---------- Données de la révélation ---------- */
export function revealData(c, mid, pid = c.me) {
  const { S, D } = c; const m = S.matches.find(z => z.id === mid), rec = D.recs[mid];
  if (!m || !rec || !rec.pl[pid]) return null;
  const x = rec.pl[pid], p = c.pl(pid), d = D.players[pid];
  if (!p || !d) return null;
  const hi = d.hist.findIndex(e => e.mid === mid); // 0 = carte de départ
  const prev = d.hist.slice(1, hi), prevNotes = prev.map(e => e.note).filter(n => n != null);
  const lastNote = prevNotes.length ? prevNotes[prevNotes.length - 1] : null;
  const diff = x.note != null && lastNote != null ? x.note - lastNote : null;
  const dlt = x.ovrAfter - x.ovrBefore, t0 = tierOf(x.ovrBefore), t1 = tierOf(x.ovrAfter);
  const recOvr = hi >= 3 && x.ovrAfter > Math.max(...d.hist.slice(0, hi).map(e => e.ovr)) + 0.05;
  const recNote = x.note != null && prevNotes.length >= 2 && x.note > Math.max(...prevNotes);
  const prevGoals = prev.map(e => (D.recs[e.mid] && D.recs[e.mid].pl[pid] ? D.recs[e.mid].pl[pid].goals : 0));
  const recGoals = x.goals >= 2 && prev.length >= 2 && x.goals > Math.max(...prevGoals);
  let streak = 0; for (let j = hi - 1; j >= 0 && d.form[j] === 'V'; j--) streak++;
  const notes = rec.ids.map(j => rec.pl[j].note).filter(n => n != null);
  const pos = x.note == null ? null : 1 + notes.filter(n => n > x.note + 1e-9).length;
  const mates = rec.ids.filter(j => rec.pl[j].side === x.side && rec.pl[j].note != null);
  const teamBest = x.note != null && mates.length > 1 && mates.every(j => j === pid || rec.pl[j].note < x.note);
  const rk = rankingAt(D, S, 'ovr', 'all', c.today, rec.idx + 1).rows.find(z => z.id === pid) || null;
  const aw = d.aw.filter(a => a.mid === mid).sort((a, b) => AWARD_ORDER.indexOf(a.k) - AWARD_ORDER.indexOf(b.k));
  const my = x.side === 'A' ? m.score.A : m.score.B, their = x.side === 'A' ? m.score.B : m.score.A;

  // Faits marquants : seulement ce qui est réellement remarquable, classés par force.
  const F = [];
  if (x.goals >= 1) F.push({ id: 'goals', s: (x.goals >= 3 ? 95 : x.goals === 2 ? 80 : 50) + (recGoals ? 8 : 0), big: String(x.goals), label: x.goals >= 3 ? 'buts · triplé' : x.goals === 2 ? `buts · doublé${recGoals ? ' record' : ''}` : 'but', short: x.goals > 1 ? 'buts' : 'but' });
  if (recNote) F.push({ id: 'recnote', s: 92, big: 'N°1', label: 'ta meilleure note de la saison', short: 'record perso' });
  if (pos === 1) F.push({ id: 'pos', s: aw.some(a => a.k === 'MVP') ? 66 : 90, big: '1ʳᵉ', label: `note du match sur ${notes.length}`, short: 'note du match' });
  else if (pos && pos <= 3) F.push({ id: 'pos', s: 70, big: ordF(pos), label: `note du match sur ${notes.length}`, short: 'note du match' });
  else if (pos && pos <= Math.ceil(notes.length / 2)) F.push({ id: 'pos', s: 40, big: ordF(pos), label: `note du match sur ${notes.length}`, short: 'note du match' });
  if (streak >= 2) F.push({ id: 'streak', s: streak >= 3 ? 85 : 55, big: `×${streak}`, label: 'victoires de suite', short: 'victoires' });
  if (rk && rk.delta > 0) F.push(rk.rank === 1 ? { id: 'rank', s: 88, big: '1ᵉʳ', label: 'tu prends la tête du classement', short: 'au classement' }
    : { id: 'rank', s: rk.delta >= 2 ? 72 : 52, big: `+${rk.delta}`, label: `place${rk.delta > 1 ? 's' : ''} · ${ordinal(rk.rank)} au classement`, short: rk.delta > 1 ? 'places' : 'place' });
  else if (rk && rk.rank === 1 && rk.delta === 0) F.push({ id: 'rank', s: 58, big: '1ᵉʳ', label: 'toujours en tête du classement', short: 'au classement' });
  if (teamBest && pos !== 1) F.push({ id: 'team', s: 48, big: 'Top', label: `note des ${TEAM[x.side]}`, short: `des ${TEAM[x.side]}` });
  F.sort((a, b) => b.s - a.s);
  let facts = F.slice(0, 4);
  if (!facts.length) facts = [{ id: 'mp', s: 1, big: String(hi), label: hi > 1 ? 'matchs FIVE26 au compteur' : 'premier match FIVE26', short: 'matchs' }];

  // Fait marquant de remplacement quand aucune récompense n'est tombée
  let highlight = null;
  if (!aw.length) {
    const rest = F.slice(4)[0];
    if (MILESTONES.has(hi)) highlight = { big: String(hi), title: 'Cap franchi', sub: `${hi}ᵉ match FIVE26. Le compteur tourne.` };
    else if (recOvr) highlight = { big: String(Math.round(x.ovrAfter)), title: 'Record de carte', sub: 'Ta carte n’a jamais été aussi haute.' };
    else if (rest) highlight = { big: rest.big, title: 'Et aussi', sub: rest.label.charAt(0).toUpperCase() + rest.label.slice(1) + '.' };
    else if (rec.awards.MVP && !rec.awards.MVP.includes(pid)) highlight = { mvp: rec.awards.MVP[0] };
  }
  return {
    m, rec, x, p, d, pid, hi, note: x.note, diff, dlt, t0, t1, recOvr, recNote, streak, pos, rk, aw, facts, highlight,
    my, their, won: x.won, mood: mood(x.note), seed: mid + pid,
  };
}

/* ---------- Séquences ---------- */
export function buildScenes(c, mid) {
  const R = revealData(c, mid); if (!R) return [];
  const { x, p, d, m } = R, k = noteK(R.note), col = scaleColor(k);
  const sc = [];

  // 01 · THE VERDICT
  const gauge = Array.from({ length: 10 }, (_, j) => `<i class="${R.note != null && j < k ? 'on' : ''}" style="--j:${j};--c:${scaleColor(j + 1)}"></i>`).join('');
  sc.push({ key: 'verdict', dur: 3200, mood: R.mood, haptic: R.mood === 'elite' || R.mood === 'hot' ? 'success' : 'light', confetti: R.note != null && R.note >= 9,
    html: `<p class="rv-k" style="--i:0">01 · The verdict</p><p class="rv-date" style="--i:0">${esc(fmtDate(m.date))}</p>
    <div class="rv-n rv-slam" style="--i:1;color:${col}"${R.note != null ? ` data-count="${R.note.toFixed(1)}" data-dec="1" data-dur="1000" data-delay="280"` : ''}>${R.note != null ? '0,0' : '—'}</div>
    <div class="rv-gauge" aria-hidden="true">${gauge}</div>
    <h1 class="rv-h" style="--i:3">${esc(verdict(R.note, R.seed))}</h1>
    <p class="rv-diff ${R.diff > 0.04 ? 'up' : R.diff < -0.04 ? 'dn' : ''}" style="--i:4">${esc(noteDiffLine(R.diff))}</p>` });

  // 02 · LEVEL UP
  const dir = R.dlt > 0.04 ? 'up' : R.dlt < -0.04 ? 'dn' : 'eq';
  const stCh = STATS.filter(s => Math.abs(x.dSt[s]) >= 0.05).sort((a, b) => Math.abs(x.dSt[b]) - Math.abs(x.dSt[a])).slice(0, 3);
  const tierUp = R.t1 !== R.t0 && R.dlt > 0;
  sc.push({ key: 'level', dur: 3600, mood: dir === 'up' ? 'hot' : dir === 'dn' ? 'low' : 'mid', haptic: tierUp ? 'success' : 'light',
    confetti: tierUp && (R.t1 === 'gold' || R.t1 === 'elite') ? ['#E8C15A', '#F6DE8D', '#F5F5F0'] : R.recOvr ? true : false,
    html: `<p class="rv-k" style="--i:0">02 · Level up</p>
    <div class="flip3d lv-${dir}" style="--i:1"><div class="f3-in"><div class="f3-face f3-back">${cardBack('xl')}</div><div class="f3-face f3-front">${card(p, d, { size: 'xl', noLink: true, at: { ovr: x.ovrAfter, st: x.stAfter }, countFrom: x.ovrBefore, delta: R.dlt, badges: false })}</div></div></div>
    <h1 class="rv-h" style="--i:3">${esc(levelTitle(R.dlt, R.t0, R.t1, TIER_LABEL, R.seed))}</h1>
    <p class="rv-diff ${dir}" style="--i:4">${Math.round(x.ovrBefore)} → ${Math.round(x.ovrAfter)} · ${signed(R.dlt)} sur ta note générale</p>
    ${R.recOvr || stCh.length ? `<div class="rv-facts" style="--i:5">${R.recOvr ? '<span class="gold">Record perso de carte</span>' : ''}${stCh.map(s => `<span class="${x.dSt[s] > 0 ? 'up' : 'dn'}">${STAT_LABEL[s] || s} ${signed(x.dSt[s])}</span>`).join('')}</div>` : ''}` });

  // 03 · MATCH IMPACT
  const res = R.won > 0 ? 'V' : R.won < 0 ? 'D' : 'N';
  sc.push({ key: 'impact', dur: 3800, mood: R.mood,
    html: `<p class="rv-k" style="--i:0">03 · Match impact</p>
    <h1 class="rv-h rv-res-${res}" style="--i:1">${resultWord(R.won)} ${R.my}–${R.their}</h1>
    <p class="rv-date" style="--i:1">avec les ${esc(TEAM[x.side])}</p>
    <ol class="rv-impact">${R.facts.map((f, i) => `<li style="--i:${i + 2}"><b>${esc(f.big)}</b><span>${esc(f.label)}</span></li>`).join('')}</ol>` });

  // 04 · THE AWARDS (ou le fait marquant, ou rien)
  if (R.aw.length) {
    const main = R.aw[0], more = R.aw.slice(1), fun = FUN.has(main.k);
    sc.push({ key: 'awards', dur: 3400, mood: 'aw-' + main.k, haptic: fun ? 'light' : 'success',
      confetti: main.k === 'MVP' ? ['#E8C15A', '#F6DE8D', '#FBE9A8', '#F5F5F0'] : main.k === 'TOTW' ? ['#8C7CFF', '#C6FF35', '#F5F5F0'] : false,
      html: `<p class="rv-k" style="--i:0">04 · The awards</p>
      <div class="rv-emb aw-${main.k}${fun ? ' fun' : ''}" style="--i:1">${emblem(main.k)}</div>
      <p class="rv-awk aw-${main.k}" style="--i:2">${esc(AWARDS[main.k].label)}${main.shared ? ' · ex æquo' : ''}</p>
      <h1 class="rv-h" style="--i:3">${esc(AWARD_COPY[main.k][0])}</h1>
      <p class="rv-p" style="--i:4">${esc(awardLine(main.k, R.seed))}</p>
      ${more.length ? `<div class="rv-facts" style="--i:5">${more.map(a => `<span class="aw-${a.k}">+ ${esc(AWARD_COPY[a.k][0])}</span>`).join('')}</div>` : ''}` });
  } else if (R.highlight && R.highlight.mvp) {
    const id = R.highlight.mvp, a = c.D.players[id].aw.find(z => z.mid === mid && z.k === 'MVP');
    sc.push({ key: 'awards', dur: 3000, mood: 'mid',
      html: `<p class="rv-k" style="--i:0">04 · Le MVP du soir</p><div class="rv-flip" style="--i:1">${card(c.pl(id), c.D.players[id], { size: 'lg', noLink: true, special: 'MVP', at: a, badges: false })}</div>
      <h1 class="rv-h" style="--i:2;margin-top:18px">${esc(c.name(id))}</h1><p class="rv-p" style="--i:3">${f1(R.rec.pl[id].note)}/10. Rendez-vous mardi pour lui reprendre la couronne.</p>` });
  } else if (R.highlight) {
    sc.push({ key: 'awards', dur: 3000, mood: R.mood,
      html: `<p class="rv-k" style="--i:0">04 · Le fait marquant</p><div class="rv-n rv-mid" style="--i:1">${esc(R.highlight.big)}</div>
      <h1 class="rv-h" style="--i:2">${esc(R.highlight.title)}</h1><p class="rv-p" style="--i:3">${esc(R.highlight.sub)}</p>` });
  }

  // 05 · THE FINAL WORD
  sc.push({ key: 'final', dur: 0, end: true, mood: R.mood, haptic: 'light',
    html: `<p class="rv-k" style="--i:0">${sc.length + 1 < 10 ? '0' : ''}${sc.length + 1} · The final word</p><div style="--i:1">${recapHTML(c, R)}</div>` });
  return sc;
}

/* ---------- Récap final : pensé comme un post ---------- */
export function recapHTML(c, R) {
  const { x, p, m } = R, k = noteK(R.note), ph = safePhoto(p.photo);
  const day = c.D.order.indexOf(m.id) + 1, dir = R.dlt > 0.04 ? 'up' : R.dlt < -0.04 ? 'dn' : '';
  const aw = R.aw.map(a => `<i class="b-${a.k}">${esc(AWARDS[a.k].label)}</i>`).join('');
  return `<div class="rcp mood-${R.mood}${ph ? ' has-ph' : ''}">
  <div class="rcp-bg">${ph ? `<img src="${ph}" alt="">` : `<span class="rcp-mono">${esc(initials(p.name)[0])}</span>`}</div>
  <div class="rcp-top"><span class="rcp-wm">FIVE<i>26</i></span><span>J${day} · ${esc(fmtShort(m.date))}</span></div>
  <div class="rcp-body">
    <p class="rcp-k rv-res-${R.won > 0 ? 'V' : R.won < 0 ? 'D' : 'N'}">${resultWord(R.won)} ${R.my}–${R.their}</p>
    <h2 class="rcp-name">${esc(p.name)}</h2>
    <div class="rcp-row">
      <div class="rcp-note"><b style="color:${scaleColor(k)}">${f1(R.note)}</b><span>${esc(verdict(R.note, R.seed))}</span></div>
      <div class="rcp-ovr"><span><s>${Math.round(x.ovrBefore)}</s>${icon('arrow')}<b>${Math.round(x.ovrAfter)}</b></span><em class="${dir}">${signed(R.dlt)}</em><small>${esc(TIER_LABEL[R.t1])}</small></div>
    </div>
    <div class="rcp-facts">${R.facts.slice(0, 3).map(f => `<span><b>${esc(f.big)}</b>${esc(f.short)}</span>`).join('')}</div>
    ${aw ? `<div class="rcp-aw">${aw}</div>` : ''}
  </div>
  <div class="rcp-foot"><span>${esc(c.S.club.name)}</span><span>FIVE REVEAL</span></div></div>`;
}

/* ---------- Scène ---------- */
export function stageHTML(c, rv) {
  const s = rv.scenes[rv.i];
  return `<div class="rv-top"><div class="rv-prog">${rv.scenes.map((z, j) => `<i class="${j < rv.i || (j === rv.i && z.end) ? 'done' : j === rv.i ? 'now' : ''}" style="--dur:${z.dur || 1}ms"></i>`).join('')}</div>
  ${s.end ? `<button class="rv-skip" data-act="rv-close" aria-label="Fermer">${icon('close')}</button>` : `<button class="rv-skip" data-act="rv-skip">Passer</button>`}</div>
  <div class="rv-scene sc-${esc(s.key)}">${s.html}</div>
  ${s.end ? `<div class="rv-end"><button class="btn volt wide" data-act="share" data-k="recap" data-id="${esc(rv.mid)}">${icon('share')}Partager ma perf</button>
  <div class="rv-end2"><button class="btn wide" data-act="rv-replay">Revoir</button><button class="btn wide" data-act="rv-match" data-id="${esc(rv.mid)}">Voir le match</button></div></div>`
    : `<button class="rv-tap l" data-act="rv-prev" aria-label="Séquence précédente"></button><button class="rv-tap r" data-act="rv-next" aria-label="Séquence suivante"></button>`}`;
}
