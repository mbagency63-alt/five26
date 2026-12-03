// FIVE26 — TEAM : le vestiaire numérique (podium, classements, awards, gazette, cartes, duel).
import { esc, f1 } from '../util.js';
import { ranking } from '../stats.js';
import { buildGazette } from '../texts.js';
import { lastTrophies, TROPHIES } from '../trophies.js';
import { av, card, seg, icon, waLink } from './kit.js';
import { fmtVal, rankState, CATS, PERIODS, cmpPanel } from './rank.js';

// Emblèmes TEAM (viewBox 120) : f = plein, s = trait, e = plein avec découpes
export const TEMB = {
  KING: [['M14 92 L22 38 L44 60 L60 22 L76 60 L98 38 L106 92 Z', 'f'], ['M14 104 H106', 's']],
  MVP: [['M60 10 L73 45 L110 46 L81 69 L91 105 L60 84 L29 105 L39 69 L10 46 L47 45 Z', 'f']],
  FIRE: [['M60 6 C66 30 96 42 96 74 A36 36 0 0 1 24 74 C24 56 36 46 40 30 C48 44 52 48 58 50 C62 34 56 20 60 6 Z M60 112 A18 18 0 0 1 44 86 C48 74 58 72 60 60 C66 72 76 76 76 90 A18 18 0 0 1 60 112 Z', 'e']],
  RISING: [['M60 108 V34', 's'], ['M30 62 L60 30 L90 62', 's'], ['M92 8 L96 20 L108 20 L98 27 L102 39 L92 31 L82 39 L86 27 L76 20 L88 20 Z', 'f']],
  SNIPER: [['M60 18 a42 42 0 1 0 0.01 0 Z', 's'], ['M60 40 a20 20 0 1 0 0.01 0 Z', 's'], ['M60 4 V28 M60 92 V116 M4 60 H28 M92 60 H116', 's'], ['M60 53 a7 7 0 1 0 0.01 0 Z', 'f']],
  WALL: [['M12 28 H108 V98 H12 Z M12 51 H108 M12 75 H108 M44 28 V51 M76 28 V51 M28 51 V75 M60 51 V75 M92 51 V75 M44 75 V98 M76 75 V98', 's']],
  CROQ: [['M12 102 V22 H92 V102', 's'], ['M104 48 a12 12 0 1 0 0.01 0 Z', 'f'], ['M76 42 L84 48 M74 60 H84 M76 78 L84 72', 's']],
  GHOST: [['M24 110 V54 A36 36 0 0 1 96 54 V110 L84 100 L72 110 L60 100 L48 110 L36 100 Z M44 50 a7 9 0 1 0 0.01 0 Z M76 50 a7 9 0 1 0 0.01 0 Z', 'e']],
};
export const temb = (k, cls = '') => `<svg class="temb ${cls}" viewBox="0 0 120 120" aria-hidden="true">${(TEMB[k] || []).map(([d, m]) => (m === 's' ? `<path d="${d}" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="${d}" fill="currentColor"${m === 'e' ? ' fill-rule="evenodd"' : ''}/>`)).join('')}</svg>`;

const vt = id => 'tm-' + String(id).replace(/[^a-zA-Z0-9_-]/g, '');
const UNIT = { ovr: 'de note', goals: 'buts', mvp: 'MVP', prog: 'points', note: '/10', winp: 'victoires', croq: 'titres' };
const mv = d => (d == null || d === 0 ? '' : d > 0 ? `<span class="mv up" aria-label="Gagne ${d} place${d > 1 ? 's' : ''}">▲${d}</span>` : `<span class="mv dn" aria-label="Perd ${-d} place${d < -1 ? 's' : ''}">▼${-d}</span>`);
export const tags = (t, id, max = 3) => ((t && t.byId[id]) || []).slice(0, max).map(k => `<i class="tt tt-${k}" title="${esc(TROPHIES[k].l)}">${temb(k)}</i>`).join('');

export function teamCats(c) {
  const { S, D } = c, { per } = rankState(c.ui);
  return CATS.filter(([k]) => k === 'ovr' || ranking(D, S, k, per, c.today).rows.length);
}

export function vTeam(c) {
  const { S, D, ui } = c, cats = teamCats(c);
  let { cat, per } = rankState(ui); if (!cats.some(x => x[0] === cat)) cat = 'ovr';
  const r = ranking(D, S, cat, per, c.today), t = lastTrophies(S, D, c.today);
  const fmt = v => fmtVal(r.def.fmt, v);
  const top = r.rows.slice(0, 3), rest = r.rows.slice(3);
  const slot = (x, place) => {
    if (!x) return '<span class="pod-x"></span>';
    const p = c.pl(x.id), num = r.def.fmt === 'int' ? ` data-count="${Math.round(x.val)}" data-dur="800"` : '';
    return `<button class="pod-p p${place}${x.id === c.me ? ' me' : ''}" data-act="player" data-id="${esc(x.id)}" style="view-transition-name:${vt(x.id)}" aria-label="${place}ᵉ : ${esc(c.name(x.id))}, ${esc(fmt(x.val))}">
    ${place === 1 ? `<span class="pod-crown">${temb('KING')}</span>` : ''}<span class="pod-ph">${av(p, 'pod-av')}${mv(x.delta)}</span>
    <span class="pod-n">${esc(c.name(x.id))}</span><b class="pod-v"${num}>${esc(fmt(x.val))}</b><span class="pod-st"><i>${x.rank}</i></span></button>`;
  };
  const podium = top.length ? `<div class="pod">${slot(top[1], 2)}${slot(top[0], 1)}${slot(top[2], 3)}</div>
    <p class="pod-cap">${esc(r.def.l)} · ${per === 'all' ? 'saison' : '5 derniers matchs'}${cat === 'ovr' ? '' : ` · en ${esc(UNIT[cat] || '')}`}</p>` : '<p class="empty pod-empty">Personne pour l’instant. Le premier five lancera la course.</p>';
  const rows = rest.map((x, k) => `<button class="rrow${x.id === c.me ? ' me' : ''}" style="--i:${Math.min(k, 12)};view-transition-name:${vt(x.id)}" data-act="player" data-id="${esc(x.id)}"><span class="rk">${x.rank}</span>${av(c.pl(x.id), 'sm')}<span class="rn"><b>${esc(c.name(x.id))}<span class="tts">${tags(t, x.id)}</span></b><small>${esc(x.sub || `${x.w.mp} match${x.w.mp > 1 ? 's' : ''}`)}</small></span>${mv(x.delta)}<span class="rv">${esc(fmt(x.val))}</span></button>`).join('');

  const mi = r.rows.findIndex(x => x.id === c.me), mine = r.rows[mi];
  let place = '';
  if (mine) {
    const up = mi > 0 ? r.rows[mi - 1] : r.rows[1], gap = up ? Math.abs(up.val - mine.val) : 0;
    place = `<div class="myplace"><span class="mp-rk">${mine.rank}<small>/${r.rows.length}</small></span><span class="mp-tx"><span class="eyebrow">Ta place · ${esc(r.def.l)}</span><b>${!up ? 'Seul en course' : mi > 0 ? `À ${esc(fmt(gap))} de ${esc(c.name(up.id))}` : `${esc(fmt(gap))} d’avance sur ${esc(c.name(up.id))}`}</b></span>
    ${up ? `<button class="btn volt sm" data-act="cmp-with" data-id="${esc(c.me)}" data-o="${esc(up.id)}">Duel</button>` : ''}</div>`;
  }
  return `<section class="view team">
  <div class="pg-h"><div><p class="eyebrow">${esc(S.club.name)} · ${D.order.length} five${D.order.length > 1 ? 's' : ''} joués</p><h1 class="t1">Team</h1></div><button class="icb" data-act="share" data-k="podium" data-id="" aria-label="Partager le podium">${icon('share')}</button></div>
  ${seg(cats, cat, 'rank-cat', 'tm-cats')}${seg(PERIODS, per, 'rank-filter', 'thin')}
  <div class="pod-band">${podium}</div>
  ${place}
  ${rows ? `<div class="rkl stg">${rows}</div>` : ''}
  ${trophyRail(c, t)}
  ${gazette(c, t)}
  ${lockerRoom(c, t)}
  ${cmpPanel(c)}</section>`;
}

function trophyRail(c, t) {
  if (!t || !t.items.length) return '';
  const m = c.S.matches.find(x => x.id === t.mid);
  const tiles = t.items.map((it, i) => {
    const p = c.pl(it.ids[0]), more = it.ids.length - 1;
    return `<button class="tro tr-${it.k}" style="--i:${i}" data-act="player" data-id="${esc(it.ids[0])}">
    <span class="tro-emb">${temb(it.k)}</span><span class="tro-k">${esc(TROPHIES[it.k].l)}</span>
    <span class="tro-who">${av(p, 'sm')}<b>${esc(c.name(it.ids[0]))}${more ? ` <small>+${more}</small>` : ''}</b></span>
    ${it.big ? `<span class="tro-big"><b>${esc(it.big)}</b><small>${esc(it.unit)}</small></span>` : ''}
    <span class="tro-l">${esc(it.line)}</span></button>`;
  }).join('');
  return `<div class="sect-h"><div><p class="eyebrow">${m ? esc(`Dernier five · ${new Date(m.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`) : 'Dernier five'}</p><h2 class="t2">Les awards</h2></div>
  <div class="rail-nav"><button class="icb sm" data-act="rail" data-d="-1" aria-label="Précédent">${icon('back')}</button><button class="icb sm" data-act="rail" data-d="1" aria-label="Suivant">${icon('arrow')}</button><button class="icb sm" data-act="share" data-k="trophees" data-id="" aria-label="Partager les awards">${icon('share')}</button></div></div>
  <div class="tro-rail stg" id="trorail" tabindex="0" aria-label="Awards du dernier five">${tiles}</div>`;
}

function gazette(c, t) {
  const mid = t && t.mid; if (!mid) return '';
  const g = buildGazette(c.S, c.D, mid); if (!g) return '';
  const tops = ((g.sections[0] || {}).items || []).slice(0, 2);
  return `<button class="gzt" data-act="gazette" data-id="${esc(mid)}"><span class="gzt-m">La Gazette du Five</span><span class="gzt-k">${esc(g.kicker)}</span>
  <span class="gzt-t">${esc(g.title)}</span><span class="gzt-l">${esc(g.lead.charAt(0).toUpperCase() + g.lead.slice(1))}</span>
  ${tops.length ? `<span class="gzt-i">${tops.map(x => `<span>${esc(x)}</span>`).join('')}</span>` : ''}<span class="gzt-go">Lire l’édition ${icon('arrow')}</span></button>`;
}

function lockerRoom(c, t) {
  const { S, D } = c, ps = c.active().slice().sort((a, b) => D.players[b.id].ovr - D.players[a.id].ovr);
  const invite = `Rejoins « ${S.club.name} » sur FIVE26 : code ${S.club.code}`;
  return `<div class="sect-h"><div><p class="eyebrow">${ps.length} cartes</p><h2 class="t2">Le vestiaire</h2></div>${waLink(invite, 'Inviter', 'sm ghost')}</div>
  <div class="grid stg">${ps.map((p, i) => `<div class="cw" style="--i:${Math.min(i, 10)}">${tags(t, p.id, 2) ? `<span class="cw-t">${(t.byId[p.id] || []).slice(0, 2).map(k => `<i class="tt tt-${k}">${temb(k)}<span>${esc(TROPHIES[k].l)}</span></i>`).join('')}</span>` : ''}${card(p, D.players[p.id], { size: 'md', badges: false, vt: 'pc-' + p.id })}</div>`).join('')}</div>`;
}
export { f1 };

// Distinctions en cours, en pastilles nommées (profil joueur et MOI)
export function titleRow(c, id) {
  const t = lastTrophies(c.S, c.D, c.today), ks = (t && t.byId[id]) || [];
  return ks.length ? `<div class="pf-t">${ks.map(k => `<i class="tt tt-${k}">${temb(k)}<span>${esc(TROPHIES[k].l)}</span></i>`).join('')}</div>` : '';
}
