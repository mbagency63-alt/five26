// FIVE26 — composants d'interface (chaînes HTML) et graphiques SVG interactifs.
import { STATS, STAT_LABEL, AWARDS, AWARD_ORDER, SCALE, tierOf, TIER_LABEL } from '../config.js';
import { esc, f1, signed, fmtShort } from '../util.js';

const I = {
  watch: '<rect x="6" y="6" width="12" height="12" rx="3.5"/><path d="M9 6V3h6v3M9 18v3h6v-3M12 10v2.5l1.5 1"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20h-5v-5.5H9V20H4z"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="m12 7.5 3.6 2.6-1.4 4.3H9.8L8.4 10.1z"/>',
  card: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 16h6"/>',
  rank: '<path d="M5 20v-6M12 20V5M19 20v-9"/>',
  club: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><circle cx="17" cy="9.5" r="2.3"/><path d="M16.5 14.2c2.2.1 3.6 1.6 4.1 4.3"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  share: '<path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  warn: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  sync: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2"/><path d="M20 4v5h-5M4 20v-5h5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z"/>',
};
export const icon = (k, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k] || ''}</svg>`;

export const safePhoto = s => (typeof s === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '');
export const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
export function av(p, cls = '') {
  if (!p) return `<span class="av ${cls}"></span>`;
  const ph = safePhoto(p.photo);
  return ph ? `<img class="av ${cls}" src="${ph}" alt="">` : `<span class="av ${cls}">${esc(initials(p.name))}</span>`;
}
export function deltaPill(d, cls = '') {
  if (d == null) return '';
  const r = Math.round(d * 10) / 10;
  if (r === 0) return `<span class="dp eq ${cls}">=</span>`;
  return `<span class="dp ${r > 0 ? 'up' : 'dn'} ${cls}">${r > 0 ? '▲' : '▼'} ${Math.abs(r).toFixed(1).replace('.', ',')}</span>`;
}

// Carte FIVE26 : plaque à pans coupés, photo pleine hauteur, note XXL, matière selon le niveau ou la récompense.
// o : { size: xs|sm|md|lg|xl, special, at: {ovr, st}, delta, label, noLink, tilt, vt, countFrom }
export function card(p, d, o = {}) {
  if (!p || !d) return '';
  const ovr = o.at ? o.at.ovr : d.ovr, st = o.at ? o.at.st : d.st, v = Math.round(ovr);
  const tier = tierOf(ovr), sp = o.special, size = o.size || 'md';
  const label = o.label || (sp ? AWARDS[sp].label : TIER_LABEL[tier]);
  const ph = safePhoto(p.photo);
  const awc = {}; for (const a of d.aw) awc[a.k] = (awc[a.k] || 0) + 1;
  const badges = !sp && o.badges !== false && (size === 'lg' || size === 'xl') ? AWARD_ORDER.filter(k => awc[k] && k !== 'Flop' && k !== 'Croqueur').slice(0, 3).map(k => `<i class="b-${k}">${awc[k]}× ${AWARDS[k].label}</i>`).join('') : '';
  const tag = o.noLink ? 'div' : 'button';
  const dl = o.delta != null && Math.abs(o.delta) >= 0.05 ? `<span class="pc-dl ${o.delta > 0 ? 'up' : 'dn'}">${o.delta > 0 ? '▲' : '▼'}${Math.abs(o.delta).toFixed(1).replace('.', ',')}</span>` : '';
  const style = o.vt ? ` style="view-transition-name:${esc(o.vt)}"` : '';
  return `<${tag} class="pc t-${tier}${sp ? ' sp sp-' + sp : ''} s-${size}"${o.tilt ? ' data-tilt' : ''}${style}${o.noLink ? '' : ` data-act="player" data-id="${esc(p.id)}"`} aria-label="Carte de ${esc(p.name)}, ${v}">
<span class="pc-in"><span class="pc-ph">${ph ? `<img src="${ph}" alt="">` : `<span class="pc-mono">${esc(initials(p.name)[0])}</span>`}</span>
<span class="pc-ovr"><b${o.countFrom != null ? ` data-count="${v}" data-from="${Math.round(o.countFrom)}" data-dur="900"` : ''}>${v}</b><em>${esc(label)}</em>${dl}</span>
<span class="pc-brand">FIVE<i>26</i></span>
<span class="pc-name">${esc(p.name)}</span>
<span class="pc-st">${STATS.map(s => `<span><b>${Math.round(st[s])}</b>${s}</span>`).join('')}</span>
${badges ? `<span class="pc-aw">${badges}</span>` : ''}<span class="pc-sheen"></span></span></${tag}>`;
}

// Dos de carte : objet scellé avant la révélation (ne montre aucune donnée).
export function cardBack(size = 'lg', o = {}) {
  return `<span class="pc pc-back s-${size}"${o.tilt ? ' data-tilt' : ''} aria-hidden="true"><span class="pc-in"><span class="pb-q">?</span><span class="pc-brand">FIVE<i>26</i></span><span class="pb-k">FIVE REVEAL</span><span class="pc-sheen"></span></span></span>`;
}
// Emblèmes des récompenses (viewBox 120) : partagés entre l'écran et les visuels exportés.
export const EMBLEMS = {
  MVP: [['M14 90 L22 36 L44 58 L60 22 L76 58 L98 36 L106 90 Z', 'f'], ['M14 103 H106', 's']],
  Sniper: [['M60 18 a42 42 0 1 0 0.01 0 Z', 's'], ['M60 40 a20 20 0 1 0 0.01 0 Z', 's'], ['M60 4 V28 M60 92 V116 M4 60 H28 M92 60 H116', 's'], ['M60 53 a7 7 0 1 0 0.01 0 Z', 'f']],
  Muraille: [['M12 28 H108 V98 H12 Z M12 51 H108 M12 75 H108 M44 28 V51 M76 28 V51 M28 51 V75 M60 51 V75 M92 51 V75 M44 75 V98 M76 75 V98', 's']],
  TOTW: [['M16 14 H104 V106 H16 Z M16 60 H104', 's'], ['M38 26 a8 8 0 1 0 0.01 0 Z M82 26 a8 8 0 1 0 0.01 0 Z M60 52 a8 8 0 1 0 0.01 0 Z M38 78 a8 8 0 1 0 0.01 0 Z M82 78 a8 8 0 1 0 0.01 0 Z', 'f']],
  Croqueur: [['M12 102 V22 H92 V102', 's'], ['M104 48 a12 12 0 1 0 0.01 0 Z', 'f'], ['M76 42 L84 48 M74 60 H84 M76 78 L84 72', 's']],
  Flop: [['M12 30 L40 58 L60 46 L100 86', 's'], ['M76 88 H102 V62', 's']],
};
export const emblem = (k, cls = '') => `<svg class="emb ${cls}" viewBox="0 0 120 120" aria-hidden="true">${(EMBLEMS[k] || []).map(([d, m]) => `<path d="${d}" ${m === 'f' ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"'}/>`).join('')}</svg>`;
export function awChip(k, label = '') { return `<span class="aw aw-${k}"><i>${AWARDS[k].label}</i>${label ? `<span>${esc(label)}</span>` : ''}</span>`; }
export const scaleColor = n => (SCALE[n] ? SCALE[n].c : 'var(--line)');
export const scaleText = n => (SCALE[n] ? SCALE[n].t : 'var(--ink)');
export const scaleLabel = n => (SCALE[n] ? SCALE[n].l : '');
export function notePill(n, big = false) {
  if (n == null) return `<span class="np none${big ? ' big' : ''}">—</span>`;
  const k = Math.min(10, Math.max(1, Math.round(n)));
  return `<span class="np${big ? ' big' : ''}" style="--c:${scaleColor(k)};--t:${scaleText(k)}">${f1(n)}</span>`;
}
export function waLink(text, label = 'WhatsApp', cls = '') {
  return `<a class="btn wa ${cls}" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${icon('wa')}<span>${esc(label)}</span></a>`;
}
export function shareBtn(kind, id = '', label = 'Partager', cls = '') {
  return `<button class="btn share ${cls}" data-act="share" data-k="${esc(kind)}" data-id="${esc(id)}">${icon('share')}<span>${esc(label)}</span></button>`;
}
export function confirmBtn(ui, key, label, cls = '') {
  return ui.confirm === key
    ? `<button class="btn danger ${cls}" data-act="confirm-do" data-k="${esc(key)}">Confirmer : ${esc(label.toLowerCase())}</button>`
    : `<button class="btn ${cls}" data-act="confirm-ask" data-k="${esc(key)}">${esc(label)}</button>`;
}
export function seg(items, cur, act, cls = '') {
  return `<div class="seg ${cls}" role="tablist">${items.map(([k, l]) => `<button role="tab" aria-selected="${k === cur}" class="${k === cur ? 'on' : ''}" data-act="${act}" data-k="${esc(k)}">${esc(l)}</button>`).join('')}</div>`;
}

/* ---------- Graphiques ---------- */
const charts = new Map(); let obs = [];
export function chartSlot(key, spec, h = 190) { charts.set(key, spec); return `<div class="fig" style="height:${h}px" data-chart="${esc(key)}"><div class="tip" hidden></div></div>`; }
export function resetCharts() { charts.clear(); obs.forEach(o => o.disconnect()); obs = []; }
export function mountCharts(root) {
  root.querySelectorAll('[data-chart]').forEach(el => {
    const spec = charts.get(el.dataset.chart); if (!spec) return;
    const draw = () => drawChart(el, spec);
    draw();
    if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(draw); ro.observe(el); obs.push(ro); }
    const pick = ev => { const r = el.getBoundingClientRect(); showTip(el, spec, (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left); };
    el.addEventListener('pointerdown', pick); el.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'mouse') pick(e); });
    el.addEventListener('pointerleave', () => { const t = el.querySelector('.tip'); if (t) t.hidden = true; el.querySelectorAll('.hl').forEach(n => n.remove()); });
  });
}
function geom(el, spec) {
  const W = el.clientWidth || 300, H = el.clientHeight || 190, L = 30, R = 8, T = 14, B = 24, n = spec.x.length;
  const all = spec.series.flatMap(s => s.y.filter(v => v != null));
  let lo = spec.yMin ?? Math.floor(Math.min(...all) - 2), hi = spec.yMax ?? Math.ceil(Math.max(...all) + 2);
  if (!(hi > lo)) { lo -= 1; hi += 1; }
  const X = i => (n === 1 ? (L + W - R) / 2 : L + i * ((W - L - R) / (n - 1)));
  const Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  return { W, H, L, R, T, B, n, lo, hi, X, Y };
}
function drawChart(el, spec) {
  if (!spec.x.length) { el.innerHTML = '<p class="hint" style="padding:16px">Pas encore de données.</p>'; return; }
  const g = geom(el, spec), { W, H, L, R, B, T, n, lo, hi, X, Y } = g;
  const ticks = [], step = hi - lo > 30 ? 10 : hi - lo > 12 ? 5 : hi - lo > 5 ? 2 : 1;
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(spec.label || 'Graphique')}"><defs><linearGradient id="fa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--volt);stop-opacity:.28"/><stop offset="1" style="stop-color:var(--volt);stop-opacity:0"/></linearGradient></defs>`;
  for (const v of ticks) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" class="gt">${v}</text>`;
  const every = Math.max(1, Math.ceil(n / (W < 420 ? 4 : 8)));
  spec.x.forEach((lab, i) => { if (i % every === 0 || i === n - 1) s += `<text x="${X(i)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" class="gt">${esc(lab)}</text>`; });
  for (const se of spec.series) {
    let d = '', pen = false, first = null, last = null;
    se.y.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`; pen = true; if (first == null) first = i; last = i; });
    if (se.area && first != null) s += `<path d="${d}L${X(last)},${H - B}L${X(first)},${H - B}Z" style="fill:url(#fa)"/>`;
    s += `<path class="ln" d="${d}" fill="none" style="stroke:${se.color}" stroke-width="${se.w || 2.5}" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (last != null) s += `<circle cx="${X(last)}" cy="${Y(se.y[last])}" r="5" style="fill:${se.color};stroke:var(--bg)" stroke-width="3"/>`;
  }
  s += '</svg>';
  const tip = el.querySelector('.tip'); el.innerHTML = s; el.appendChild(tip || Object.assign(document.createElement('div'), { className: 'tip', hidden: true }));
  void T;
}
function showTip(el, spec, x) {
  if (!spec.x.length) return;
  const g = geom(el, spec); let best = 0, bd = Infinity;
  for (let i = 0; i < g.n; i++) { const d = Math.abs(g.X(i) - x); if (d < bd) { bd = d; best = i; } }
  const tip = el.querySelector('.tip'); if (!tip) return;
  const rows = spec.series.filter(se => se.y[best] != null).map(se => `<span><i style="background:${se.color}"></i>${esc(se.name)} <b>${esc(spec.fmt ? spec.fmt(se.y[best]) : f1(se.y[best]))}</b></span>`).join('');
  tip.innerHTML = `<strong>${esc(spec.xFull ? spec.xFull[best] : spec.x[best])}</strong>${rows}${spec.tips && spec.tips[best] ? `<small>${esc(spec.tips[best])}</small>` : ''}`;
  tip.hidden = false; tip.style.left = Math.min(Math.max(g.X(best) - 70, 4), g.W - 150) + 'px';
  el.querySelectorAll('.hl').forEach(nd => nd.remove());
  const svg = el.querySelector('svg');
  if (svg) svg.insertAdjacentHTML('beforeend', `<line class="hl" x1="${g.X(best)}" x2="${g.X(best)}" y1="${g.T}" y2="${g.H - g.B}" style="stroke:var(--mute)" stroke-dasharray="3 4"/>`);
}

export function statBars(st, before) {
  return STATS.map(s => {
    const v = st[s], d = before ? v - before[s] : null;
    return `<div class="sbar"><span>${STAT_LABEL[s]}</span><div><i style="transform:scaleX(${Math.max(0, Math.min(1, v / 99)).toFixed(3)})"></i></div><b>${Math.round(v)}</b>${before ? `<em class="${Math.abs(d) < 0.05 ? 'eq' : d > 0 ? 'up' : 'dn'}">${Math.abs(d) < 0.05 ? '=' : signed(d)}</em>` : ''}</div>`;
  }).join('');
}
export { fmtShort, SCALE, signed };
