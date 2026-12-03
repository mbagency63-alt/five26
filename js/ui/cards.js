// FIVE26 — collection de cartes et profil joueur.
import { STATS, AWARDS, AWARD_ORDER } from '../config.js';
import { esc, f1, f2, signed, fmtDate, fmtShort } from '../util.js';
import { playerSummary, rankOf } from '../stats.js';
import { ordinal } from '../copy.js';
import { TEAM } from '../config.js';
import { titleRow } from './team.js';
import { icon, card, chartSlot, statBars, shareBtn, scaleColor } from './kit.js';

export function vCards(c) {
  const { D } = c;
  const ps = c.active().slice().sort((a, b) => D.players[b.id].ovr - D.players[a.id].ovr);
  return `<section class="view"><div class="pg-h"><div><p class="eyebrow">${ps.length} cartes</p><h1 class="t1">Le vestiaire</h1></div></div>
  <div class="grid stg">${ps.map((p, i) => `<div style="--i:${Math.min(i, 10)}">${card(p, D.players[p.id], { size: 'md', badges: false, vt: 'pc-' + p.id })}</div>`).join('')}</div></section>`;
}

export function vPlayer(c, pid = c.ui.player, o = {}) {
  const { S, D } = c; const p = c.pl(pid); if (!p) return vCards(c);
  const d = D.players[p.id], s = playerSummary(D, p.id), rk = rankOf(D, S, p.id), can = c.admin || p.id === c.me;
  const aws = AWARD_ORDER.filter(k => s.awc[k]);
  const xs = d.hist.map((e, i) => (i === 0 ? 'Départ' : fmtShort(e.date)));
  const chart = chartSlot('ovr:' + p.id, { type: 'line', label: 'Évolution de la note générale', x: xs, xFull: d.hist.map((e, i) => (i === 0 ? 'Carte de départ' : fmtDate(e.date))), series: [{ name: 'Note', color: 'var(--volt)', y: d.hist.map(e => e.ovr), w: 3, area: true }], tips: d.hist.map(e => (e.note != null ? `Match noté ${f1(e.note)}/10` : '')) }, 180);
  const h2h = Object.entries(d.h2h).filter(([id]) => c.pl(id)).map(([id, x]) => ({ id, ...x, nw: x.with[0] + x.with[1] + x.with[2], nv: x.vs[0] + x.vs[1] + x.vs[2] })).sort((a, b) => b.nw + b.nv - a.nw - a.nv);
  const form = d.form.slice(-5);
  return `<section class="view"><div class="pf">${o.self ? '<p class="eyebrow pf-me">Moi</p>' : `<button class="back" data-act="back">${icon('back')}Team</button>`}<span class="pf-name" aria-hidden="true">${esc(p.name)}</span>
  <div class="pf-main">${card(p, d, { size: 'xl', delta: s.lastDelta, noLink: true, tilt: true, vt: 'pc-' + p.id })}
  <h1>${esc(p.name)}</h1><p class="sub">${p.nick ? `« ${esc(p.nick)} » · ` : ''}${rk ? `${ordinal(rk.rank)} du classement` : ''}${form.length ? ` · ${form.join(' ')}` : ''}</p>${titleRow(c, p.id)}
  <div class="acts center">${shareBtn('card', p.id, p.id === c.me ? 'Partager ma carte' : 'Partager', 'volt')}<button class="btn" data-act="cmp-with" data-id="${esc(p.id)}">Comparer</button>${can ? `<button class="icb" data-act="edit-player" data-id="${esc(p.id)}" aria-label="Modifier le profil">${icon('edit')}</button>` : ''}</div></div></div>
  <div class="k4"><div><b data-count="${s.mp}">${s.mp}</b><small>Matchs</small></div><div><b data-count="${s.winp == null ? 0 : Math.round(s.winp)}" data-suffix="%">${s.winp == null ? '—' : Math.round(s.winp) + '%'}</b><small>Victoires</small></div><div><b data-count="${s.g}">${s.g}</b><small>Buts</small></div><div><b${s.noteAvg == null ? '' : ` data-count="${s.noteAvg.toFixed(1)}" data-dec="1"`}>${s.noteAvg == null ? '—' : f1(s.noteAvg)}</b><small>Note moy.</small></div></div>
  ${aws.length ? `<div class="chips center">${aws.map(k => `<span class="aw aw-${k}"><i>${AWARDS[k].label}</i><span>× ${s.awc[k]}</span></span>`).join('')}</div>` : ''}
  ${p.id === c.me ? revealHistory(c) : ''}
  <div class="panel"><div class="ph"><h3>Trajectoire</h3><span class="mute" style="font-size:13px">${s.mp ? `${signed(s.prog)} depuis le départ` : ''}</span></div>${chart}</div>
  <details class="panel"><summary>Plus de stats</summary>
  <dl class="kv" style="margin-top:8px">${[['Meilleur match', s.best ? `${f1(s.best.note)} · ${fmtShort(s.best.date)}` : '—'], ['Pire match', s.worst ? `${f1(s.worst.note)} · ${fmtShort(s.worst.date)}` : '—'], ['Série en cours', s.cur > 0 ? `${s.cur} V` : s.cur < 0 ? `${-s.cur} D` : '—'], ['Meilleure série', `${s.bestStreak} V`], ['Buts par match', s.gpm == null ? '—' : f2(s.gpm)], ...(c.admin ? [['Fiabilité votant', f2(d.rel)]] : [])].map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  <h3 style="margin:20px 0 4px">Caractéristiques</h3>${statBars(d.st, d.hist[0].st)}
  ${h2h.length ? `<h3 style="margin:20px 0 4px">Avec et contre</h3><div class="scroll"><table class="tbl"><thead><tr><th>Joueur</th><th class="n">Ensemble</th><th class="n">Contre</th></tr></thead><tbody>${h2h.map(x => `<tr><td>${esc(c.name(x.id))}</td><td class="n">${x.nw ? `${x.with[0]}V ${x.with[1]}N ${x.with[2]}D` : '—'}</td><td class="n">${x.nv ? `${x.vs[0]}V ${x.vs[1]}N ${x.vs[2]}D` : '—'}</td></tr>`).join('')}</tbody></table></div>` : ''}
  ${d.aw.length ? `<h3 style="margin:20px 0 8px">Cartes spéciales</h3><div class="rowcards">${d.aw.slice().reverse().map(a => `<div class="cwrap">${card(p, d, { size: 'sm', special: a.k, at: a, noLink: true, badges: false })}<small>${esc(fmtShort(a.date))}</small></div>`).join('')}</div>` : ''}
  </details>${o.tail || ''}</section>`;
}
// MOI : ma carte, mon historique, mes réglages.
export function vMe(c, settings) { return vPlayer(c, c.me, { self: true, tail: settings }); }

// Historique FIVE REVEAL : revoir une ancienne révélation (aucun recalcul).
function revealHistory(c) {
  const { D } = c, mids = D.order.filter(id => D.recs[id].pl[c.me]).reverse().slice(0, 12);
  if (!mids.length) return '';
  const items = mids.map(id => {
    const x = D.recs[id].pl[c.me], fresh = !c.seen.has(id), k = x.note == null ? 6 : Math.max(1, Math.min(10, Math.round(x.note)));
    return `<button class="rvh-i${fresh ? ' fresh' : ''}" data-act="reveal" data-id="${esc(id)}" aria-label="FIVE REVEAL du ${esc(fmtDate(D.recs[id].date))}"><small>${esc(fmtShort(D.recs[id].date))}</small><b style="${fresh ? '' : `color:${scaleColor(k)}`}">${fresh ? '?' : f1(x.note)}</b><em class="rvh-r ${fresh ? "new" : x.won > 0 ? "V" : x.won < 0 ? "D" : "N"}">${fresh ? 'Nouveau' : x.won > 0 ? 'Victoire' : x.won < 0 ? 'Défaite' : 'Nul'}</em></button>`;
  }).join('');
  return `<div class="rvh-w"><div class="ph"><h3>Mes FIVE REVEAL</h3><span class="mute" style="font-size:13px">${mids.length} match${mids.length > 1 ? 's' : ''}</span></div><div class="rvh">${items}</div></div>`;
}

export function sheetPlayer(c, p) {
  const isNew = !p; p = p || { id: '', name: '', nick: '', role: 'joueur', active: true };
  return `<form data-form="player" data-id="${esc(p.id)}"><h2>${isNew ? 'Nouveau joueur' : 'Profil'}</h2>
  <label>Prénom<input name="name" value="${esc(p.name)}" maxlength="20" required></label>
  <label>Surnom <span class="mute">· facultatif</span><input name="nick" value="${esc(p.nick || '')}" maxlength="20"></label>
  ${isNew ? '' : `<label class="btn file">${icon('edit')}Changer la photo<input type="file" accept="image/*" data-act="photo" data-id="${esc(p.id)}" hidden></label>`}
  ${c.admin && !isNew && p.id !== c.me ? `<label class="ovr"><input type="checkbox" name="admin" ${p.role === 'admin' ? 'checked' : ''}> Admin</label><label class="ovr"><input type="checkbox" name="active" ${p.active !== false ? 'checked' : ''}> Actif</label>` : ''}
  <div class="acts"><button class="btn volt wide">${isNew ? 'Ajouter au vestiaire' : 'Enregistrer'}</button></div></form>`;
}
export { STATS };
