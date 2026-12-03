// FIVE26 — visuels de partage (canvas) : story 9:16 (1080×1920) et post 4:5 (1080×1350).
import { TEAM, STATS, AWARDS, AWARD_ORDER, tierOf, TIER_LABEL, SCALE } from '../config.js';
import { f1, signed, fmtDate } from '../util.js';
import { ranking, playerSummary } from '../stats.js';
import { buildGazette } from '../texts.js';
import { verdict, ordinal, levelTitle, resultWord, AWARD_COPY, awardLine, FUN } from '../copy.js';
import { safePhoto, initials, EMBLEMS } from './kit.js';
import { revealData } from './reveal.js';
import { rankState, fmtVal } from './rank.js';
import { TEMB } from './team.js';
import { lastTrophies, TROPHIES } from '../trophies.js';

const C = { carbon: '#101113', chalk: '#F5F5F0', volt: '#C6FF35', pulse: '#8C7CFF', impact: '#FF6257', gold: '#E8C15A' };
const STRETCH = { 62: 'extra-condensed', 75: 'condensed', 100: 'normal', 112: 'semi-expanded', 125: 'expanded' };
const MAT = {
  base: { s: ['#2b2d32', '#17181b', '#0d0e10'], ink: C.chalk, sub: 'rgba(245,245,240,.58)', acc: C.volt },
  bronze: { s: ['#6a412b', '#2a1a11', '#120b07'], ink: C.chalk, sub: 'rgba(245,245,240,.58)', acc: '#F0A574' },
  silver: { s: ['#565b64', '#24262b', '#121315'], ink: C.chalk, sub: 'rgba(245,245,240,.58)', acc: '#E4EAF0' },
  gold: { s: ['#4b4024', '#1d1a12', '#0f0e0a'], ink: C.chalk, sub: 'rgba(245,245,240,.58)', acc: C.gold },
  elite: { s: ['#7a5a14', '#2b220c', '#0f0c05'], ink: C.chalk, sub: 'rgba(245,245,240,.58)', acc: '#F6DE8D' },
  MVP: { s: ['#FBE9A8', '#E8C15A', '#A27A22', '#5d4512'], ink: '#171106', sub: 'rgba(23,17,6,.62)', acc: '#171106' },
  TOTW: { s: ['#9b8dff', '#4a3bc4', '#1a1546'], ink: C.chalk, sub: 'rgba(245,245,240,.62)', acc: C.volt },
  Sniper: { s: ['#ff7b70', '#b3291f', '#3d0d09'], ink: C.chalk, sub: 'rgba(245,245,240,.62)', acc: C.chalk },
  Muraille: { s: ['#FAFAF6', '#cfd1ca', '#9a9d95'], ink: C.carbon, sub: 'rgba(16,17,19,.6)', acc: C.carbon },
  Croqueur: { s: ['#FF6257', '#e8544a', '#c9443b'], ink: C.chalk, sub: 'rgba(245,245,240,.7)', acc: C.chalk },
  Flop: { s: ['#77797c', '#404144', '#242527'], ink: C.chalk, sub: 'rgba(245,245,240,.6)', acc: '#D9DAD3' },
};

const font = (x, w, size, { it = false, st = 100 } = {}) => {
  x.font = `${it ? 'italic ' : ''}${w} ${STRETCH[st] || 'normal'} ${size}px Archivo, system-ui, sans-serif`;
  if ('fontStretch' in x) try { x.fontStretch = STRETCH[st] || 'normal'; } catch { /* ancien moteur */ }
};
async function ready() {
  if (!document.fonts || !document.fonts.load) return;
  try { await Promise.all(['italic 900 50px Archivo', '900 50px Archivo', '700 50px Archivo', '500 50px Archivo'].map(f => document.fonts.load(f))); } catch { /* polices système */ }
}
const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

function bg(x, W, H, glow = C.volt) {
  x.fillStyle = C.carbon; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(W * 0.95, 0, 0, W * 0.95, 0, W * 1.1); g.addColorStop(0, hexA(glow, 0.22)); g.addColorStop(1, hexA(glow, 0));
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.strokeStyle = 'rgba(255,255,255,.028)'; x.lineWidth = 3;
  for (let i = -H; i < W; i += 26) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + H * 0.53, 0); x.stroke(); }
  x.restore();
}
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
function wordmark(x, X, Y, size, ink = C.chalk) {
  font(x, 900, size, { it: true, st: 125 }); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  x.fillStyle = ink; x.fillText('FIVE', X, Y); const w = x.measureText('FIVE').width;
  x.fillStyle = C.volt; x.fillText('26', X + w, Y);
}
function footer(x, W, H, club, ink = C.chalk) {
  wordmark(x, 72, H - 72, 44, ink);
  font(x, 600, 28); x.fillStyle = ink === C.chalk ? 'rgba(245,245,240,.55)' : 'rgba(16,17,19,.55)'; x.textAlign = 'right'; x.fillText(club, W - 72, H - 78); x.textAlign = 'left';
}
function eyebrow(x, txt, X, Y, col = C.volt) { let sz = 30; const t = txt.toUpperCase(); x.letterSpacing = '3px'; font(x, 800, sz, { st: 112 }); while (sz > 20 && x.measureText(t).width > 1080 - 2 * X) font(x, 800, --sz, { st: 112 }); x.fillStyle = col; x.fillText(t, X, Y); x.letterSpacing = '0px'; }
function mega(x, txt, X, Y, maxW, size, col = C.chalk, align = 'left') {
  font(x, 900, size, { it: true, st: 75 }); x.fillStyle = col; x.textAlign = align;
  const lines = wrap(x, txt.toUpperCase(), maxW); lines.forEach((l, i) => x.fillText(l, X, Y + i * size * 0.92)); x.textAlign = 'left';
  return Y + (lines.length - 1) * size * 0.92;
}
function wrap(x, txt, maxW) {
  const words = String(txt).split(/\s+/), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function chamfer(x, X, Y, w, h) {
  const a = w * 0.035, b = w * 0.24, cy = h * 0.155;
  x.beginPath(); x.moveTo(X, Y + h * 0.035); x.lineTo(X + a, Y); x.lineTo(X + w * 0.76, Y); x.lineTo(X + w, Y + cy); x.lineTo(X + w, Y + h * 0.965); x.lineTo(X + w - a, Y + h); x.lineTo(X + a, Y + h); x.lineTo(X, Y + h * 0.965); x.closePath(); void b;
}

// Carte FIVE26 dessinée (même grammaire que la version HTML)
export async function drawCard(x, X, Y, w, p, d, o = {}) {
  const h = w * 1.4, ovr = o.at ? o.at.ovr : d.ovr, st = o.at ? o.at.st : d.st, tier = tierOf(ovr), M = MAT[o.special] || MAT[tier] || MAT.base;
  x.save();
  x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = w * 0.08; x.shadowOffsetY = w * 0.04;
  chamfer(x, X, Y, w, h);
  const g = x.createLinearGradient(X, Y, X + w * 0.6, Y + h); M.s.forEach((c, i) => g.addColorStop(i / (M.s.length - 1), c));
  x.fillStyle = g; x.fill(); x.shadowColor = 'transparent';
  x.clip();
  if (o.special === 'Croqueur') { x.fillStyle = 'rgba(255,255,255,.08)'; for (let i = -h; i < w; i += w * 0.1) { x.beginPath(); x.moveTo(X + i, Y + h); x.lineTo(X + i + h, Y); x.lineTo(X + i + h + w * 0.05, Y); x.lineTo(X + i + w * 0.05, Y + h); x.fill(); } }
  x.strokeStyle = 'rgba(255,255,255,.035)'; x.lineWidth = 2; for (let i = -h; i < w; i += w * 0.06) { x.beginPath(); x.moveTo(X + i, Y + h); x.lineTo(X + i + h * 0.53, Y); x.stroke(); }
  const img = await loadImg(safePhoto(p.photo));
  if (img) {
    const ph = h * 0.7, off = document.createElement('canvas'); off.width = Math.round(w); off.height = Math.round(ph);
    const ox = off.getContext('2d'), s = Math.max(w / img.width, ph / img.height);
    ox.drawImage(img, (w - img.width * s) / 2, (ph - img.height * s) / 2, img.width * s, img.height * s);
    if (o.special === 'Flop') { ox.globalCompositeOperation = 'saturation'; ox.fillStyle = '#888'; ox.fillRect(0, 0, w, ph); }
    ox.globalCompositeOperation = 'destination-in'; const mg = ox.createLinearGradient(0, 0, 0, ph); mg.addColorStop(0.55, '#000'); mg.addColorStop(1, 'rgba(0,0,0,0)'); ox.fillStyle = mg; ox.fillRect(0, 0, w, ph);
    x.drawImage(off, X, Y);
    const sh = x.createLinearGradient(X, Y, X + w * 0.5, Y + h * 0.35); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = sh; x.fillRect(X, Y, w, h * 0.5);
  } else {
    font(x, 900, w * 0.5, { st: 62 }); x.strokeStyle = M.acc; x.globalAlpha = 0.42; x.lineWidth = Math.max(2, w * 0.006); x.textAlign = 'right'; x.textBaseline = 'top';
    x.strokeText(initials(p.name)[0], X + w * 0.87, Y + h * 0.33); x.globalAlpha = 1; x.textAlign = 'left';
  }
  x.fillStyle = M.acc; x.fillRect(X, Y + h * 0.13, w * 0.016, h * 0.3);
  x.textBaseline = 'top'; x.fillStyle = M.ink; font(x, 900, w * 0.36, { st: 62 }); x.fillText(String(Math.round(ovr)), X + w * 0.09, Y + h * 0.05);
  font(x, 800, w * 0.062, { st: 125 }); x.fillStyle = M.acc; x.fillText((o.special ? AWARDS[o.special].label : TIER_LABEL[tier]).toUpperCase(), X + w * 0.09, Y + h * 0.05 + w * 0.33);
  if (o.delta != null && Math.abs(o.delta) >= 0.05) { font(x, 900, w * 0.07, { st: 75 }); x.fillStyle = o.delta > 0 ? C.volt : '#FF8A80'; x.fillText(`${o.delta > 0 ? '▲' : '▼'}${Math.abs(o.delta).toFixed(1).replace('.', ',')}`, X + w * 0.09, Y + h * 0.05 + w * 0.42); }
  x.save(); x.translate(X + w * 0.95, Y + h * 0.23); x.rotate(Math.PI / 2); font(x, 900, w * 0.056, { it: true, st: 125 }); x.fillStyle = M.sub; x.fillText('FIVE', 0, 0); x.fillStyle = M.acc; x.fillText('26', x.measureText('FIVE').width, 0); x.restore();
  font(x, 900, w * 0.135, { it: true, st: 112 }); x.fillStyle = M.ink; let nm = p.name.toUpperCase();
  while (x.measureText(nm).width > w * 0.83 && nm.length > 3) nm = nm.slice(0, -2) + '…';
  x.fillText(nm, X + w * 0.09, Y + h * 0.65);
  const cw = (w * 0.855) / 5;
  STATS.forEach((s, i) => { const sx = X + w * 0.085 + i * cw; font(x, 900, w * 0.1, { st: 75 }); x.fillStyle = M.ink; x.fillText(String(Math.round(st[s])), sx, Y + h * 0.785); font(x, 800, w * 0.046, { st: 112 }); x.fillStyle = M.sub; x.fillText(s, sx, Y + h * 0.785 + w * 0.105); });
  x.restore();
  return h;
}

async function avatar(x, p, X, Y, r) {
  const img = await loadImg(safePhoto(p && p.photo));
  x.save(); x.beginPath(); x.arc(X + r, Y + r, r, 0, Math.PI * 2); x.closePath(); x.fillStyle = '#25272c'; x.fill(); x.clip();
  if (img) { const s = Math.max((r * 2) / img.width, (r * 2) / img.height); x.drawImage(img, X + r - (img.width * s) / 2, Y + r - (img.height * s) / 2, img.width * s, img.height * s); }
  else { font(x, 800, r * 0.8, { st: 100 }); x.fillStyle = C.chalk; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(initials(p ? p.name : ''), X + r, Y + r + 2); x.textAlign = 'left'; }
  x.restore(); x.textBaseline = 'alphabetic';
}

export const SHARE_TITLES = { recap: 'Ma perf', card: 'Ma carte', result: 'Le résultat', mvp: 'Le MVP', fun: 'Chambrage', progress: 'Ma progression', ranking: 'Le classement', podium: 'Le podium', trophees: 'Les awards', awards: 'Les récompenses', gazette: 'La gazette' };
const MOOD = { elite: C.gold, hot: C.volt, good: C.volt, mid: C.chalk, low: C.impact };
const AWC = { MVP: [C.gold, C.carbon], TOTW: [C.pulse, C.chalk], Sniper: [C.impact, C.chalk], Muraille: [C.chalk, C.carbon], Croqueur: [C.impact, C.chalk], Flop: ['#8d8f92', C.chalk] };
function drawEmblem(x, k, X, Y, size, col) {
  const sc = size / 120; x.save(); x.translate(X, Y); x.scale(sc, sc);
  x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = col; x.fillStyle = col;
  for (const [d, m] of EMBLEMS[k] || []) { const p = new Path2D(d); if (m === 'f') x.fill(p); else x.stroke(p); }
  x.restore();
}
function drawTemb(x, k, X, Y, size, col) {
  const sc = size / 120; x.save(); x.translate(X, Y); x.scale(sc, sc);
  x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = col; x.fillStyle = col;
  for (const [d, m] of TEMB[k] || []) { const p = new Path2D(d); if (m === 's') x.stroke(p); else x.fill(p, m === 'e' ? 'evenodd' : 'nonzero'); }
  x.restore();
}
const TCOL = { KING: '#E8C15A', MVP: '#C6FF35', FIRE: '#FF8A3D', RISING: '#8C7CFF', SNIPER: '#FF6257', WALL: '#F5F5F0', CROQ: '#FF6257', GHOST: '#9A9C98' };
function fit(x, txt, maxW) { let t = txt; while (t.length > 2 && x.measureText(t).width > maxW) t = t.slice(0, -2) + '…'; return t; }
async function posterPodium(x, W, H, story, c, P) {
  const { S, D } = c, { cat, per } = rankState(c.ui), r = ranking(D, S, cat, per, c.today), top = r.rows.slice(0, 3);
  if (!top.length) return false;
  eyebrow(x, `${r.def.l} · ${per === 'all' ? 'saison' : '5 derniers matchs'}`, P, story ? 220 : 130);
  mega(x, 'Le podium', P, story ? 360 : 240, W - 2 * P, story ? 150 : 116);
  const base = story ? 1440 : 1150, colW = (W - 2 * P) / 3;
  const H1 = story ? [300, 430, 210] : [190, 280, 130], R1 = story ? [100, 130, 90] : [74, 96, 66];
  const mat = [['#E4EAF0', '#8E959E'], ['#F6DE8D', '#B8892A'], ['#F0A574', '#8A4E2C']];
  const slots = [top[1], top[0], top[2]];
  for (let i = 0; i < 3; i++) {
    const row = slots[i]; if (!row) continue;
    const cx = P + colW * i + colW / 2, h = H1[i], rr = R1[i], st = base - h;
    const g = x.createLinearGradient(0, st, 0, base); g.addColorStop(0, mat[i][0]); g.addColorStop(1, mat[i][1]);
    x.fillStyle = g; x.beginPath(); x.moveTo(cx - colW / 2 + 8, st + 18); x.lineTo(cx - colW / 2 + 26, st); x.lineTo(cx + colW / 2 - 8, st); x.lineTo(cx + colW / 2 - 8, base); x.lineTo(cx - colW / 2 + 8, base); x.closePath(); x.fill();
    font(x, 900, h * 0.62, { st: 62 }); x.fillStyle = 'rgba(16,17,19,.82)'; x.textAlign = 'center'; x.fillText(String(row.rank), cx, st + h * 0.68);
    const vs = story ? (i === 1 ? 120 : 96) : (i === 1 ? 92 : 74), vy = st - 26;
    font(x, 900, vs, { st: 62 }); x.fillStyle = i === 1 ? C.gold : C.chalk; x.fillText(fmtVal(r.def.fmt, row.val), cx, vy);
    const ns = story ? 44 : 34, ny = vy - vs - 14;
    font(x, 800, ns, { it: true, st: 90 }); x.fillStyle = C.chalk; x.fillText(fit(x, c.name(row.id).toUpperCase(), colW - 16), cx, ny);
    x.textAlign = 'left';
    const ay = ny - ns - 22 - 2 * rr;
    if (i === 1) { x.save(); x.beginPath(); x.arc(cx, ay + rr, rr + 12, 0, Math.PI * 2); x.fillStyle = C.gold; x.fill(); x.restore(); drawTemb(x, 'KING', cx - rr * 0.75, ay - rr * 1.25, rr * 1.5, C.gold); }
    await avatar(x, c.pl(row.id), cx - rr, ay, rr);
    if (row.delta) { font(x, 800, story ? 32 : 26, { st: 100 }); x.fillStyle = row.delta > 0 ? C.volt : C.impact; x.textAlign = 'center'; x.fillText(`${row.delta > 0 ? '▲' : '▼'}${Math.abs(row.delta)}`, cx + rr * 0.9, ay + 2 * rr); x.textAlign = 'left'; }
  }
  if (story) {
    let y = base + 110;
    for (const row of r.rows.slice(3, 6)) {
      const me = row.id === c.me; font(x, 900, 56, { st: 62 }); x.fillStyle = me ? C.volt : 'rgba(245,245,240,.5)'; x.fillText(String(row.rank), P, y);
      font(x, 800, 42, { it: true, st: 100 }); x.fillStyle = me ? C.volt : C.chalk; x.fillText(c.name(row.id).toUpperCase(), P + 100, y - 4);
      font(x, 900, 56, { st: 62 }); x.textAlign = 'right'; x.fillText(fmtVal(r.def.fmt, row.val), W - P, y); x.textAlign = 'left'; y += 86;
    }
  }
  return true;
}
function posterTrophies(x, W, H, story, c, P) {
  const t = lastTrophies(c.S, c.D, c.today); if (!t || !t.items.length) return false;
  const m = c.S.matches.find(z => z.id === t.mid);
  eyebrow(x, m ? `Dernier five · ${fmtDate(m.date)}` : 'Dernier five', P, story ? 220 : 130);
  mega(x, 'Les awards', P, story ? 360 : 240, W - 2 * P, story ? 140 : 110);
  const step = story ? 158 : 126, max = story ? 8 : 6; let y = story ? 560 : 380;
  for (const it of t.items.slice(0, max)) {
    const col = TCOL[it.k], es = story ? 96 : 78;
    drawTemb(x, it.k, P, y - es * 0.78, es, col);
    font(x, 800, story ? 28 : 24, { st: 112 }); x.fillStyle = col; x.letterSpacing = '3px'; x.fillText(TROPHIES[it.k].l.toUpperCase(), P + es + 34, y - (story ? 40 : 32)); x.letterSpacing = '0px';
    font(x, 900, story ? 62 : 50, { it: true, st: 90 }); x.fillStyle = C.chalk; x.fillText(fit(x, it.ids.map(c.name).join(', ').toUpperCase(), W - 2 * P - es - 34 - 230), P + es + 34, y + (story ? 22 : 16));
    if (it.big) { font(x, 900, story ? 84 : 66, { st: 62 }); x.fillStyle = col; x.textAlign = 'right'; x.fillText(it.big, W - P, y + (story ? 10 : 8)); font(x, 700, story ? 24 : 20); x.fillStyle = 'rgba(245,245,240,.6)'; x.fillText(it.unit, W - P, y + (story ? 44 : 36)); x.textAlign = 'left'; }
    y += step;
  }
  return true;
}
function pill(x, txt, X, Y, h, bgc, ink) {
  font(x, 800, h * 0.42, { st: 112 }); const w = x.measureText(txt).width + h * 0.9;
  x.fillStyle = bgc; x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, h / 2); else x.rect(X, Y, w, h); x.fill();
  x.fillStyle = ink; x.fillText(txt, X + h * 0.45, Y + h * 0.66); return w;
}

// Performance individuelle : la même composition que le récap final de FIVE REVEAL.
async function posterRecap(x, W, H, story, c, mid) {
  const R = revealData(c, mid); if (!R) return false;
  const { p } = R, P = 72, acc = MOOD[R.mood] || C.volt, k = Math.max(1, Math.min(10, Math.round(R.note == null ? 6 : R.note)));
  bg(x, W, H, acc);
  const phH = story ? 1040 : 600, img = await loadImg(safePhoto(p.photo));
  if (img) {
    const off = document.createElement('canvas'); off.width = W; off.height = phH; const ox = off.getContext('2d'), sc = Math.max(W / img.width, phH / img.height);
    ox.drawImage(img, (W - img.width * sc) / 2, (phH - img.height * sc) / 2, img.width * sc, img.height * sc);
    ox.globalCompositeOperation = 'destination-in'; const mg = ox.createLinearGradient(0, 0, 0, phH); mg.addColorStop(0.45, '#000'); mg.addColorStop(1, 'rgba(0,0,0,0)'); ox.fillStyle = mg; ox.fillRect(0, 0, W, phH);
    x.drawImage(off, 0, 0);
    const sh = x.createLinearGradient(0, 0, 0, 300); sh.addColorStop(0, 'rgba(16,17,19,.7)'); sh.addColorStop(1, 'rgba(16,17,19,0)'); x.fillStyle = sh; x.fillRect(0, 0, W, 300);
  } else {
    font(x, 900, story ? 860 : 560, { st: 62 }); x.strokeStyle = hexA(acc === C.chalk ? C.volt : acc, 0.3); x.lineWidth = 5; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    x.strokeText(initials(p.name)[0], W - 50, story ? 840 : 520); x.textAlign = 'left';
  }
  wordmark(x, P, story ? 150 : 120, 52);
  font(x, 800, 30, { st: 112 }); x.fillStyle = 'rgba(245,245,240,.75)'; x.textAlign = 'right'; x.letterSpacing = '3px';
  x.fillText(`J${c.D.order.indexOf(mid) + 1} · ${fmtDate(R.m.date).toUpperCase()}`, W - P, story ? 146 : 116); x.letterSpacing = '0px'; x.textAlign = 'left';
  const Y = story ? { k: 900, name: 1030, nm: 150, note: 1340, ns: 300, vd: 1438, ovr: 1250, f: 1590, fl: 1636, aw: 1712 } : { k: 470, name: 590, nm: 118, note: 850, ns: 240, vd: 934, ovr: 780, f: 1062, fl: 1104, aw: 1160 };
  const resCol = R.won > 0 ? C.volt : R.won < 0 ? C.impact : C.chalk;
  font(x, 800, 34, { st: 112 }); x.fillStyle = resCol; x.letterSpacing = '3px'; x.fillText(`${resultWord(R.won)} ${R.my}–${R.their} · ${TEAM[R.x.side]}`.toUpperCase(), P, Y.k); x.letterSpacing = '0px';
  font(x, 900, Y.nm, { it: true, st: 75 }); let nm = p.name.toUpperCase(); while (x.measureText(nm).width > W - 2 * P && nm.length > 3) nm = nm.slice(0, -2) + '…';
  x.fillStyle = C.chalk; x.fillText(nm, P, Y.name);
  font(x, 900, Y.ns, { st: 62 }); x.fillStyle = SCALE[k].c; x.fillText(f1(R.note), P - 6, Y.note);
  font(x, 900, story ? 50 : 42, { it: true, st: 90 }); x.fillStyle = C.chalk; x.fillText(verdict(R.note, R.seed).toUpperCase(), P, Y.vd);
  x.textAlign = 'right';
  font(x, 900, story ? 120 : 96, { st: 62 }); x.fillStyle = C.chalk; const after = String(Math.round(R.x.ovrAfter)); x.fillText(after, W - P, Y.ovr);
  const wa = x.measureText(after).width; font(x, 900, story ? 64 : 52, { st: 100 }); x.fillStyle = acc === C.chalk ? C.volt : acc; x.fillText('→', W - P - wa - 18, Y.ovr - (story ? 34 : 28));
  const wr = x.measureText('→').width; font(x, 900, story ? 120 : 96, { st: 62 }); x.fillStyle = 'rgba(245,245,240,.38)'; x.fillText(String(Math.round(R.x.ovrBefore)), W - P - wa - wr - 36, Y.ovr);
  font(x, 900, story ? 46 : 38, { st: 75 }); x.fillStyle = R.dlt > 0.04 ? C.volt : R.dlt < -0.04 ? C.impact : C.chalk; x.fillText(`${signed(R.dlt)} SUR MA CARTE`, W - P, Y.ovr + (story ? 64 : 54));
  font(x, 800, 28, { st: 112 }); x.fillStyle = 'rgba(245,245,240,.6)'; x.fillText(TIER_LABEL[R.t1].toUpperCase(), W - P, Y.ovr + (story ? 110 : 94)); x.textAlign = 'left';
  const fs = R.facts.slice(0, 3), cw = (W - 2 * P) / 3;
  x.fillStyle = 'rgba(245,245,240,.14)'; x.fillRect(P, Y.f - (story ? 112 : 92), W - 2 * P, 3);
  fs.forEach((f, i) => { const fx = P + i * cw; font(x, 900, story ? 110 : 92, { st: 62 }); x.fillStyle = C.chalk; x.fillText(f.big, fx, Y.f); font(x, 800, 28, { st: 112 }); x.fillStyle = 'rgba(245,245,240,.62)'; x.fillText(f.short.toUpperCase(), fx, Y.fl); });
  let ax = P; for (const a of R.aw) { const [b, ink] = AWC[a.k]; ax += pill(x, AWARDS[a.k].label.toUpperCase(), ax, Y.aw, story ? 62 : 54, b, ink) + 14; if (ax > W - 300) break; }
  return true;
}
// Récompense humoristique : chambrage léger, jamais humiliant.
async function posterFun(x, W, H, story, c, mid) {
  const rec = c.D.recs[mid]; if (!rec) return false;
  const mine = c.D.players[c.me] && c.D.players[c.me].aw.find(a => a.mid === mid && FUN.has(a.k));
  const k = mine ? mine.k : ['Croqueur', 'Flop'].find(z => rec.awards[z] && rec.awards[z].length); if (!k) return false;
  const pid = mine ? c.me : rec.awards[k][0], P = 72, col = k === 'Flop' ? '#B9BBB4' : C.impact;
  bg(x, W, H, col);
  const m = c.S.matches.find(z => z.id === mid);
  eyebrow(x, `${fmtDate(m.date)} · ${AWARDS[k].label}`, P, story ? 220 : 130, col);
  mega(x, AWARD_COPY[k][0], P, story ? 350 : 236, W - 2 * P, story ? 130 : 104);
  const es = story ? 520 : 340; drawEmblem(x, k, (W - es) / 2, story ? 560 : 360, es, col);
  x.textAlign = 'center';
  font(x, 900, story ? 150 : 116, { it: true, st: 75 }); x.fillStyle = C.chalk; x.fillText(c.name(pid).toUpperCase(), W / 2, story ? 1300 : 860);
  font(x, 600, story ? 46 : 38); x.fillStyle = 'rgba(245,245,240,.78)'; wrap(x, awardLine(k, mid + pid), W - 4 * P).slice(0, 2).forEach((l, i) => x.fillText(l, W / 2, (story ? 1420 : 960) + i * (story ? 62 : 52)));
  font(x, 800, 30, { st: 112 }); x.fillStyle = col; x.fillText('REVANCHE MARDI PROCHAIN', W / 2, story ? 1640 : 1130); x.textAlign = 'left';
  return true;
}

export async function renderPoster(kind, fmt, c, id) {
  await ready();
  const W = 1080, H = fmt === 'post' ? 1350 : 1920, story = fmt !== 'post';
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const { S, D } = c, club = S.club.name, P = 72;
  const m = S.matches.find(z => z.id === id), rec = D.recs[id];
  x.textBaseline = 'alphabetic';

  if (kind === 'gazette' && rec) {
    x.fillStyle = C.chalk; x.fillRect(0, 0, W, H);
    const g = buildGazette(S, D, id);
    let y = story ? 200 : 140;
    font(x, 900, 46, { it: true, st: 125 }); x.fillStyle = C.carbon; x.fillText('LA GAZETTE DU FIVE', P, y);
    x.fillRect(P, y + 26, W - 2 * P, 6); x.fillRect(P, y + 40, W - 2 * P, 2);
    font(x, 700, 28); x.fillStyle = 'rgba(16,17,19,.6)'; x.fillText(g.kicker, P, y + 92);
    y = mega(x, g.title, P, y + (story ? 220 : 180), W - 2 * P, story ? 104 : 88, C.carbon) + 70;
    font(x, 500, 36); x.fillStyle = C.carbon; const lead = wrap(x, g.lead, W - 2 * P); lead.slice(0, story ? 5 : 3).forEach((l, i) => x.fillText(l, P, y + i * 50)); y += Math.min(lead.length, story ? 5 : 3) * 50 + 40;
    const items = g.sections.flatMap(s => s.items).slice(0, story ? 5 : 3);
    font(x, 600, 34);
    for (const it of items) { const ls = wrap(x, it, W - 2 * P - 40); x.fillStyle = C.volt; x.fillRect(P, y - 26, 16, 16); x.fillStyle = C.carbon; ls.slice(0, 2).forEach((l, i) => x.fillText(l, P + 40, y + i * 46)); y += Math.min(ls.length, 2) * 46 + 26; if (y > H - 220) break; }
    footer(x, W, H, club, C.carbon);
    return toBlob(cv);
  }

  if (kind === 'recap' || kind === 'fun') {
    const ok = kind === 'recap' ? await posterRecap(x, W, H, story, c, id) : await posterFun(x, W, H, story, c, id);
    if (!ok) return null; footer(x, W, H, club); return toBlob(cv);
  }
  bg(x, W, H, kind === 'mvp' || kind === 'podium' ? C.gold : kind === 'ranking' ? C.pulse : C.volt);
  if (kind === 'podium' || kind === 'trophees') {
    const ok = kind === 'podium' ? await posterPodium(x, W, H, story, c, P) : posterTrophies(x, W, H, story, c, P);
    if (!ok) return null; footer(x, W, H, club); return toBlob(cv);
  }
  if (kind === 'card' || kind === 'progress') {
    const pid = kind === 'card' ? id : c.me, p = c.pl(pid), d = D.players[pid]; if (!p || !d) return null;
    const s = playerSummary(D, pid);
    if (kind === 'card') {
      eyebrow(x, 'Ma carte FIVE26', P, story ? 220 : 130);
      font(x, 900, story ? 110 : 90, { it: true, st: 75 }); x.fillStyle = C.chalk; x.fillText(p.name.toUpperCase(), P, story ? 330 : 225);
      const cw = story ? 700 : 560, ch = cw * 1.4, cy = story ? 430 : 270;
      await drawCard(x, (W - cw) / 2, cy, cw, p, d, { delta: s.lastDelta });
      const by = cy + ch + (story ? 110 : 70);
      font(x, 800, 38, { st: 112 }); x.fillStyle = C.chalk; x.textAlign = 'center';
      const rk = ranking(D, S, 'ovr', 'all', c.today).rows.find(r => r.id === pid);
      x.fillText(`${s.mp} matchs · ${s.g} buts${rk ? ` · ${ordinal(rk.rank).replace('ᵉʳ', 'er').replace('ᵉ', 'e')} du classement` : ''}`, W / 2, by); x.textAlign = 'left';
    } else {
      const rc = rec && rec.pl[pid]; const before = rc ? rc.ovrBefore : d.hist[d.hist.length - 2] ? d.hist[d.hist.length - 2].ovr : d.ovr, after = rc ? rc.ovrAfter : d.ovr;
      eyebrow(x, m ? `Ma carte · ${fmtDate(m.date)}` : 'Ma progression', P, story ? 220 : 130);
      mega(x, levelTitle(after - before, tierOf(before), tierOf(after), TIER_LABEL, id + pid), P, story ? 340 : 230, W - 2 * P, story ? 120 : 96);
      const y0 = story ? 700 : 460;
      font(x, 900, story ? 300 : 230, { st: 62 }); x.fillStyle = 'rgba(245,245,240,.35)'; x.fillText(String(Math.round(before)), P, y0);
      const wb = x.measureText(String(Math.round(before))).width;
      font(x, 900, story ? 120 : 90, { st: 100 }); x.fillStyle = C.volt; x.fillText('→', P + wb + 30, y0 - (story ? 90 : 70));
      font(x, 900, story ? 300 : 230, { st: 62 }); x.fillStyle = C.chalk; x.fillText(String(Math.round(after)), P + wb + (story ? 190 : 150), y0);
      font(x, 800, 42, { st: 90 }); x.fillStyle = after >= before ? C.volt : C.impact; x.fillText(`${signed(after - before)} sur ma note générale`, P, y0 + 80);
      if (rc) { font(x, 700, 36); x.fillStyle = 'rgba(245,245,240,.7)'; x.fillText(`Note du match ${f1(rc.note)}/10${rc.goals ? ` · ${rc.goals} but${rc.goals > 1 ? 's' : ''}` : ''}`, P, y0 + 140); }
      const hs = d.hist.map(e => e.ovr), gx = P, gy = y0 + (story ? 260 : 190), gw = W - 2 * P, gh = story ? 320 : 300;
      const lo = Math.min(...hs) - 2, hi = Math.max(...hs) + 2, X = i => gx + (hs.length === 1 ? gw / 2 : (i * gw) / (hs.length - 1)), Y = v => gy + gh - ((v - lo) / (hi - lo)) * gh;
      const ag = x.createLinearGradient(0, gy, 0, gy + gh); ag.addColorStop(0, 'rgba(198,255,53,.3)'); ag.addColorStop(1, 'rgba(198,255,53,0)');
      x.beginPath(); hs.forEach((v, i) => (i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v)))); x.lineTo(X(hs.length - 1), gy + gh); x.lineTo(X(0), gy + gh); x.closePath(); x.fillStyle = ag; x.fill();
      x.beginPath(); hs.forEach((v, i) => (i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v)))); x.strokeStyle = C.volt; x.lineWidth = 8; x.lineJoin = 'round'; x.stroke();
      x.beginPath(); x.arc(X(hs.length - 1), Y(hs[hs.length - 1]), 16, 0, Math.PI * 2); x.fillStyle = C.volt; x.fill();
      font(x, 700, 30); x.fillStyle = 'rgba(245,245,240,.55)'; x.fillText(`${s.mp} matchs · ${s.g} buts · ${s.winp == null ? 0 : Math.round(s.winp)} % de victoires`, P, gy + gh + 70);
      if (story) await drawCard(x, W - P - 270, gy + gh + 60, 270, p, d, { delta: after - before });
    }
  } else if ((kind === 'result' || kind === 'awards' || kind === 'mvp') && m && rec) {
    eyebrow(x, `${fmtDate(m.date)} · ${m.place}`.slice(0, 44), P, story ? 220 : 130);
    if (kind === 'result') {
      mega(x, 'Le terrain a parlé', P, story ? 360 : 240, W - 2 * P, story ? 120 : 96);
      const y0 = story ? 820 : 600;
      font(x, 900, story ? 380 : 290, { st: 62 }); x.textAlign = 'center';
      x.fillStyle = m.score.A >= m.score.B ? C.chalk : 'rgba(245,245,240,.4)'; x.fillText(String(m.score.A), W * 0.27, y0);
      x.fillStyle = 'rgba(245,245,240,.3)'; font(x, 900, story ? 180 : 140, { st: 62 }); x.fillText('–', W / 2, y0 - (story ? 90 : 70));
      font(x, 900, story ? 380 : 290, { st: 62 }); x.fillStyle = m.score.B >= m.score.A ? C.chalk : 'rgba(245,245,240,.4)'; x.fillText(String(m.score.B), W * 0.73, y0);
      font(x, 800, 34, { st: 112 }); x.fillStyle = C.impact; x.fillText(TEAM.A.toUpperCase(), W * 0.27, y0 + 70); x.fillStyle = C.pulse; x.fillText(TEAM.B.toUpperCase(), W * 0.73, y0 + 70); x.textAlign = 'left';
      let y = y0 + (story ? 220 : 160);
      const mvp = rec.awards.MVP && rec.awards.MVP[0];
      if (mvp) { await avatar(x, c.pl(mvp), P, y - 64, 52); font(x, 800, 30, { st: 112 }); x.fillStyle = C.gold; x.fillText('MVP', P + 130, y - 30); font(x, 900, 54, { it: true, st: 100 }); x.fillStyle = C.chalk; x.fillText(`${c.name(mvp).toUpperCase()} · ${f1(rec.pl[mvp].note)}`, P + 130, y + 26); y += 150; }
      const me = rec.pl[c.me];
      if (me && y < H - 260) { font(x, 800, 30, { st: 112 }); x.fillStyle = C.volt; x.fillText('MA NOTE', P, y); font(x, 900, 110, { st: 62 }); const k = Math.max(1, Math.min(10, Math.round(me.note || 6))); x.fillStyle = SCALE[k].c; x.fillText(f1(me.note), P, y + 110); const nw = x.measureText(f1(me.note)).width; font(x, 900, 48, { it: true, st: 100 }); x.fillStyle = C.chalk; x.fillText(verdict(me.note, id + c.me).toUpperCase(), P + nw + 30, y + 96); }
    } else if (kind === 'mvp') {
      const mvp = rec.awards.MVP && rec.awards.MVP[0]; if (!mvp) return null;
      const p = c.pl(mvp), d = D.players[mvp], a = d.aw.find(z => z.mid === id && z.k === 'MVP');
      mega(x, 'Patron du five', P, story ? 360 : 240, W - 2 * P, story ? 120 : 96, C.gold);
      const cw = story ? 680 : 520; await drawCard(x, (W - cw) / 2, story ? 520 : 330, cw, p, d, { special: 'MVP', at: a });
      font(x, 900, story ? 64 : 54, { it: true, st: 100 }); x.fillStyle = C.chalk; x.textAlign = 'center'; x.fillText(`${p.name.toUpperCase()} · ${f1(rec.pl[mvp].note)}/10`, W / 2, (story ? 520 : 330) + cw * 1.4 + (story ? 120 : 80)); x.textAlign = 'left';
    } else {
      mega(x, 'Les récompenses', P, story ? 360 : 240, W - 2 * P, story ? 120 : 96);
      let y = story ? 560 : 380;
      const tw = D.totw.find(t => t.mids[t.mids.length - 1] === id);
      const items = AWARD_ORDER.filter(k => k !== 'TOTW' && rec.awards[k]).map(k => [k, rec.awards[k].map(c.name).join(', ')]);
      if (tw && tw.ids.length) items.push(['TOTW', tw.ids.map(c.name).join(', ')]);
      const col = { MVP: C.gold, Sniper: C.impact, Muraille: C.chalk, TOTW: C.pulse, Croqueur: C.impact, Flop: '#8d8f92' };
      for (const [k, who] of items) {
        x.fillStyle = col[k]; x.fillRect(P, y - 50, 12, 64);
        font(x, 800, 30, { st: 112 }); x.fillStyle = col[k]; x.fillText(AWARDS[k].label.toUpperCase(), P + 40, y - 18);
        font(x, 900, k === 'TOTW' ? 40 : 66, { it: true, st: 90 }); x.fillStyle = C.chalk; wrap(x, who.toUpperCase(), W - 2 * P - 40).slice(0, 2).forEach((l, i) => x.fillText(l, P + 40, y + 50 + i * 48));
        y += story ? 190 : 150; if (y > H - 200) break;
      }
    }
  } else if (kind === 'ranking') {
    const { cat, per } = rankState(c.ui); const r = ranking(D, S, cat, per, c.today);
    eyebrow(x, `Classement · ${r.def.l} · ${per === 'all' ? 'saison' : '5 derniers matchs'}`, P, story ? 220 : 130);
    const yEnd = mega(x, 'Le classement bouge', P, story ? 360 : 240, W - 2 * P, story ? 120 : 96);
    const rowH = story ? 120 : 82; let y = yEnd + (story ? 190 : 130);
    for (const row of r.rows.slice(0, story ? 8 : 6)) {
      const me = row.id === c.me;
      if (me) { x.fillStyle = C.volt; x.fillRect(P - 20, y - rowH * 0.62, W - 2 * P + 40, rowH * 0.9); }
      const ink = me ? C.carbon : C.chalk;
      font(x, 900, rowH * 0.62, { st: 62 }); x.fillStyle = row.rank === 1 && !me ? C.gold : ink; x.fillText(String(row.rank), P, y);
      font(x, 800, rowH * 0.36, { it: true, st: 100 }); x.fillStyle = ink; x.fillText(c.name(row.id).toUpperCase(), P + 120, y - rowH * 0.08);
      font(x, 900, rowH * 0.6, { st: 62 }); x.textAlign = 'right'; x.fillText(fmtVal(r.def.fmt, row.val), W - P, y); x.textAlign = 'left';
      y += rowH;
    }
  } else return null;
  footer(x, W, H, club);
  return toBlob(cv);
}
const toBlob = cv => new Promise(res => cv.toBlob(b => res(b), 'image/png'));
