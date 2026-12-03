// FIVE26 — catégories de classement, formats et comparateur (affichés dans TEAM).
import { STATS, STAT_LABEL, AWARDS, AWARD_ORDER } from '../config.js';
import { esc, f1, f2, signed } from '../util.js';
import { ranking, playerSummary } from '../stats.js';
import { ordinal } from '../copy.js';
import { av, card, seg, icon } from './kit.js';

export const CATS = [['ovr', 'Général'], ['goals', 'Buteurs'], ['mvp', 'MVP'], ['prog', 'Progression'], ['note', 'Note moy.'], ['winp', '% victoires'], ['croq', 'Croqueurs']];
export const PERIODS = [['all', 'Saison'], ['last5', '5 derniers matchs']];
export const fmtVal = (fmt, v) => (fmt === 'int' ? String(Math.round(v)) : fmt === 'pct' ? Math.round(v) + ' %' : fmt === 'dec' ? f2(v) : fmt === 'signed' ? signed(v) : f1(v));
export const rankState = ui => ({ cat: CATS.some(x => x[0] === ui.rankCat) ? ui.rankCat : 'ovr', per: PERIODS.some(x => x[0] === ui.rankFilter) ? ui.rankFilter : 'all' });

export function vRank(c) {
  const { S, D, ui } = c, { cat, per } = rankState(ui);
  const r = ranking(D, S, cat, per, c.today), lead = r.rows[0];
  const rows = r.rows.slice(1).map((x, k) => {
    const mv = x.delta == null || x.delta === 0 ? '<span class="mv"></span>' : x.delta > 0 ? `<span class="mv up">▲${x.delta}</span>` : `<span class="mv dn">▼${-x.delta}</span>`;
    return `<button class="rrow${x.id === c.me ? ' me' : ''}" style="--i:${Math.min(k, 12)}" data-act="player" data-id="${esc(x.id)}"><span class="rk">${x.rank}</span>${av(c.pl(x.id), 'sm')}<span class="rn"><b>${esc(c.name(x.id))}</b><small>${x.w.mp} match${x.w.mp > 1 ? 's' : ''}</small></span>${mv}<span class="rv">${esc(fmtVal(r.def.fmt, x.val))}</span></button>`;
  }).join('');
  const unit = cat === 'ovr' ? 'de note' : cat === 'goals' ? `but${lead && lead.val > 1 ? 's' : ''}` : `MVP`;
  return `<section class="view"><div class="pg-h"><h1 class="t1">Classement</h1><button class="icb" data-act="share" data-k="ranking" data-id="" aria-label="Partager le classement">${icon('share')}</button></div>
  ${seg(CATS, cat, 'rank-cat')}${seg(PERIODS, per, 'rank-filter', 'thin')}
  ${lead ? `<div class="lead stg" style="margin-top:8px"><div style="--i:0">${card(c.pl(lead.id), D.players[lead.id], { size: 'sm', badges: false })}</div><div style="--i:1"><div class="lead-n">${esc(fmtVal(r.def.fmt, lead.val))}<small>${unit} · ${esc(c.name(lead.id))} est ${ordinal(1)}</small></div></div></div>` : '<p class="empty">Personne pour l’instant.</p>'}
  <div class="rkl stg">${rows}</div>
  ${cmpPanel(c)}</section>`;
}

export function cmpPanel(c) {
  const { D, ui } = c; const [a, b] = (ui.cmp || [null, null]).map(id => (id && c.pl(id) ? id : null));
  const sel = (i, v) => `<select data-act="cmp" data-i="${i}" aria-label="Joueur ${i + 1}"><option value="">Choisir…</option>${c.active().map(p => `<option value="${esc(p.id)}" ${p.id === v ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`;
  let body = '';
  if (a && b && a !== b) {
    const A = D.players[a], B = D.players[b], sa = playerSummary(D, a), sb = playerSummary(D, b), h = A.h2h[b] || { with: [0, 0, 0], vs: [0, 0, 0] };
    const pct = (v, max, min) => Math.max(0, Math.min(1, (v - min) / (max - min))).toFixed(3);
    const bar = (l, x, y, fmt = v => String(Math.round(v)), max = 99, min = 40) => `<div class="crow"><b class="${x >= y ? 'w' : ''}">${fmt(x)}</b><div class="cb l"><i style="width:${pct(x, max, min) * 100}%"></i></div><span>${l}</span><div class="cb r"><i style="width:${pct(y, max, min) * 100}%"></i></div><b class="${y >= x ? 'w' : ''}">${fmt(y)}</b></div>`;
    body = `<div class="duo">${card(c.pl(a), A, { size: 'sm', badges: false })}<span class="vs">VS</span>${card(c.pl(b), B, { size: 'sm', badges: false })}</div>
    <div class="cmp">${bar('Note', A.ovr, B.ovr)}${STATS.map(s => bar(STAT_LABEL[s], A.st[s], B.st[s])).join('')}
    ${bar('% victoires', sa.winp || 0, sb.winp || 0, v => Math.round(v) + '%', 100, 0)}${bar('Buts', sa.g, sb.g, v => String(v), Math.max(1, sa.g, sb.g), 0)}
    ${AWARD_ORDER.filter(k => (sa.awc[k] || 0) + (sb.awc[k] || 0)).map(k => bar(AWARDS[k].label, sa.awc[k] || 0, sb.awc[k] || 0, v => String(v), Math.max(1, sa.awc[k] || 0, sb.awc[k] || 0), 0)).join('')}</div>
    <p class="sub center">Ensemble ${h.with[0]}V ${h.with[1]}N ${h.with[2]}D · Face à face ${h.vs[0]}V ${h.vs[1]}N ${h.vs[2]}D</p>`;
  }
  return `<details class="panel" id="cmp" style="margin-top:20px"${a || b ? ' open' : ''}><summary>Duel : comparer deux joueurs</summary><div class="row2" style="margin-top:10px">${sel(0, a)}${sel(1, b)}</div>${body}</details>`;
}
