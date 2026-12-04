// FIVE26 — contrôleur : état, actions, rendu, navigation.
import { STATS, PRESETS, PARAM_META, DEFAULT_PARAMS } from './config.js';
import { clamp, uid, todayISO, fmtDate, esc } from './util.js';
import { computeAll, sideOf, validNote, validCat } from './engine.js';
import { balanceTeams, randomTeams } from './teams.js';
import { goalsPlan, simulateBallot } from './sim.js';
import { buildDemo } from './seed.js';
import { Store, errText } from './store.js';
import { auth as A } from './supa.js';
import { vGate, sheetPin, sheetLogin, sheetInvite } from './ui/access.js';
import { icon, av, resetCharts, mountCharts, scaleColor, scaleText, scaleLabel } from './ui/kit.js';
import { haptic, runCounters, bindTilt, confetti, transition, reduced } from './ui/motion.js';
import { buildScenes, stageHTML, revealData } from './ui/reveal.js';
import { FUN, verdict } from './copy.js';
import { renderPoster, SHARE_TITLES } from './ui/share.js';
import { cardText, resultText, awardsText, gazetteText, rankText } from './texts.js';
import { vHome } from './ui/home.js';
import { vMatches, vMatch, sheetNewMatch, sheetEditMatch, voteSeg, voteOrder, noteRow, isNoted, detAvg } from './ui/matches.js';
import { vPlayer, vMe, sheetPlayer } from './ui/cards.js';
import { rankState, fmtVal } from './ui/rank.js';
import { vTeam } from './ui/team.js';
import { trophiesText } from './trophies.js';
import { ranking } from './stats.js';
import { vSettings, vAdmin } from './ui/club.js';
import { registerSW, pushState, enablePush, disablePush, testPush } from './push.js';

const VIEWS = ['five', 'moi', 'team'];
// Anciennes adresses (5 onglets) redirigées vers la nouvelle architecture
const LEGACY = { accueil: 'five', matchs: 'five', cartes: 'team', classement: 'team', club: 'moi' };
const viewOf = h => (VIEWS.includes(h) ? h : LEGACY[h] || null);
const PREFS = 'five26.v2.prefs';
const $ = s => document.querySelector(s);

let S = null, D = null, clubs = [], status = { kind: 'init' }, dlCap = null;
// Identité serveur (Supabase) : { secured, player, role, has_pin, members } — null hors Supabase.
let AU = null;
const locked = () => !!(AU && AU.secured && !(AU.player && pl(AU.player)));
const ui = { view: 'five', sub: null, gz: null, match: null, player: null, vote: null, sent: null, reveal: null, fix: null, sheet: null, confirm: null, rankCat: 'ovr', rankFilter: 'all', cardFilter: 'all', adminTab: 'joueurs', cmp: [null, null], series: {}, paramDraft: null };
let prefs = loadPrefs();
const store = new Store(st => { status = st; paintSync(); });

/* ---------- Préférences locales (non critiques) ---------- */
function loadPrefs() { try { return { me: {}, look: 'dark', seen: {}, ...(JSON.parse(localStorage.getItem(PREFS)) || {}) }; } catch { return { me: {}, look: 'dark', seen: {} }; } }
function savePrefs() { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* facultatif */ } }
function applyMode() { document.documentElement.dataset.look = prefs.look || 'dark'; const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = prefs.look === 'light' ? '#F5F5F0' : '#101113'; }
const seenKey = () => S.club.id + ':' + meId();
function seenSet() {
  prefs.seen = prefs.seen || {}; const k = seenKey();
  if (!prefs.seen[k] && D && meId()) {
    // Première ouverture sur cet appareil : l'historique est considéré comme vu, seul le dernier match joué reste à découvrir.
    const mine = D.order.filter(id => D.recs[id].pl[meId()]);
    prefs.seen[k] = mine.slice(0, -1).slice(-40); savePrefs();
  }
  return new Set(prefs.seen[k] || []);
}
function markSeen(mid) { prefs.seen = prefs.seen || {}; const k = seenKey(), a = prefs.seen[k] = prefs.seen[k] || []; if (!a.includes(mid)) { a.push(mid); prefs.seen[k] = a.slice(-40); savePrefs(); } }

/* ---------- Accès ---------- */
const pl = id => S.players.find(p => p.id === id);
const name = id => (pl(id) || {}).name || '—';
const active = () => S.players.filter(p => p.active !== false);
function meId() {
  if (AU && AU.secured) return AU.player && pl(AU.player) ? AU.player : (S.players[0] || {}).id;
  const want = prefs.me && prefs.me[S.club.id];
  if (want && pl(want) && pl(want).active !== false) return want;
  const a = active(); return (a.find(p => p.role === 'admin') || a[0] || S.players[0] || {}).id;
}
const isAdmin = () => (AU && AU.secured ? AU.role === 'admin' && !locked() : (pl(meId()) || {}).role === 'admin');
const ctx = () => ({ S, D, ui, me: meId(), admin: isAdmin(), today: todayISO(), status, mode: store.mode, lastSaved: store.lastSaved, backend: store.backend, auth: AU, watchKey: ui.watchKey, push: ui.push, prefs, clubs, pl, name, active, seen: seenSet() });
const curMatch = () => S.matches.find(m => m.id === ui.match);

function log(msg) { S.log.unshift({ t: Date.now(), who: meId(), msg }); S.log = S.log.slice(0, 300); }
function recompute() { D = computeAll(S); }
function commit(msg, opt = {}) { if (msg) log(msg); recompute(); store.schedule(S); if (!opt.noRender) render(); }
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2800); }
const needAdmin = () => { if (isAdmin()) return true; toast('Réservé aux administrateurs.'); return false; };

/* ---------- Rendu ---------- */
let navAnim = false;
function render(anim = false) {
  if (!S) return;
  resetCharts();
  const c = ctx(); let html;
  if (locked()) html = vGate(c);
  else if (ui.view === 'five') html = ui.match ? vMatch(c) : vHome(c) + vMatches(c, true);
  else if (ui.view === 'moi') html = ui.sub === 'admin' && isAdmin() ? vAdmin(c) : vMe(c, vSettings(c));
  else html = ui.player && ui.player !== meId() && pl(ui.player) ? vPlayer(c) : vTeam(c);
  const main = $('#main');
  main.innerHTML = html;
  mountCharts(main); bindTilt(main);
  if (anim || navAnim) runCounters(main);
  navAnim = false;
  $('#me').innerHTML = av(pl(meId()));
  const m = curMatch();
  const hero = (ui.view === 'five' && !ui.match) || (ui.view === 'moi' && !ui.sub) || (ui.view === 'team' && ui.player) || (ui.view === 'five' && m && m.status !== 'planned' && !ui.vote && !ui.sent && !ui.fix);
  $('#top').classList.toggle('on-hero', !!hero);
  $('#top').hidden = !!(ui.vote || ui.sent);
  $('#tabs').hidden = locked(); $('#me').hidden = locked(); $('#me').hidden = locked();
  document.body.classList.toggle('focus', !!(ui.vote || ui.sent || ui.reveal));
  document.querySelectorAll('.tabs button').forEach(bt => { const on = bt.dataset.v === ui.view; bt.classList.toggle('on', on); if (on) bt.setAttribute('aria-current', 'page'); else bt.removeAttribute('aria-current'); });
  renderSheet(); paintSync();
}
function renderSheet(still = false) {
  const el = $('#sheet'); el.classList.toggle('still', !!still); if (!ui.sheet) { el.innerHTML = ''; el.hidden = true; return; }
  const c = ctx(); let body = '';
  if (ui.sheet.kind === 'new-match') body = sheetNewMatch(c);
  else if (ui.sheet.kind === 'edit-match') { const m = S.matches.find(x => x.id === ui.sheet.id); body = m ? sheetEditMatch(c, m) : ''; }
  else if (ui.sheet.kind === 'player') body = sheetPlayer(c, ui.sheet.id ? pl(ui.sheet.id) : null);
  else if (ui.sheet.kind === 'share') body = shareSheet(c);
  else if (ui.sheet.kind === 'pin') body = sheetPin(c);
  else if (ui.sheet.kind === 'login') body = sheetLogin(c, ui.sheet.id);
  else if (ui.sheet.kind === 'invite') body = sheetInvite(c, ui.sheet.id, ui.sheet.url);
  el.hidden = false;
  el.innerHTML = `<div class="sheet-bg" data-act="sheet-close"></div><div class="sheet" role="dialog" aria-modal="true"><button class="sheet-x" data-act="sheet-close" aria-label="Fermer">${icon('close')}</button>${body}</div>`;
  const f = el.querySelector('input:not([type=hidden]):not([type=file])'); if (f && ui.sheet.kind !== 'player') setTimeout(() => f.focus(), 50);
  if (ui.sheet.kind === 'share') drawShare();
}
function paintSync() {
  const el = $('#sync'); if (!el) return;
  const k = status.kind, local = store.mode !== 'db';
  el.className = 'sync ' + (k === 'error' ? 'err' : k === 'saving' ? 'busy' : local ? 'local' : 'ok');
  el.title = k === 'error' ? status.msg || 'Erreur' : k === 'saving' ? 'Enregistrement…' : local ? 'Stockage local uniquement' : 'Enregistré';
  el.setAttribute('aria-label', el.title);
}
let skipHash = false;
function go(v, dir = 'fwd') {
  transition(() => { ui.view = v; ui.confirm = null; navAnim = true; if (location.hash.slice(1) !== v) { skipHash = true; location.hash = v; } render(); window.scrollTo(0, 0); }, dir);
}
function resetSubs() { ui.sub = null; ui.gz = null; ui.match = null; ui.player = null; ui.vote = null; ui.sent = null; ui.fix = null; ui.sheet = null; ui.confirm = null; }

/* ---------- Actions métier ---------- */
function closeMatch(m, how) {
  m.status = 'closed'; m.closedHow = how; m.closedAt = Date.now();
  const n = Object.keys(S.votes[m.id] || {}).length;
  log(how === 'auto' ? `Notation clôturée automatiquement (${n}/${m.participants.length}) — ${m.date}` : `Notation clôturée manuellement (${n}/${m.participants.length}) — ${m.date}`);
}
function startVote(mid, voter) {
  const m = S.matches.find(x => x.id === mid); if (!m) return;
  if (m.status !== 'voting') return toast('La notation n’est pas ouverte pour ce match.');
  if (!m.participants.includes(voter)) return toast('Seuls les participants votent.');
  if ((S.votes[mid] || {})[voter]) return toast('Vote déjà enregistré pour ce joueur.');
  ui.view = 'five'; ui.match = mid; ui.fix = null;
  ui.vote = { mid, voter, step: 'notes', i: 0, notes: {}, det: {}, src: {}, open: {}, kept: {}, goals: (m.goalsFix && Number.isInteger(m.goalsFix[voter]) ? m.goalsFix[voter] : 0), croqueur: null, comment: '', obs: {}, obsOpen: false };
  go('five');
}
async function submitVote() {
  const v = ui.vote, m = S.matches.find(x => x.id === v.mid); if (!m) return;
  if (!m.participants.every(id => validNote(v.notes[id]))) { v.step = 'notes'; render(); return toast('Il manque des notes.'); }
  if (m.status !== 'voting') { ui.vote = null; render(); return toast('La notation est close.'); }
  if ((S.votes[m.id] || {})[v.voter] || await store.exists(`clubs/${S.club.id}/votes/${m.id}__${v.voter}`)) { ui.vote = null; render(); return toast('Ce joueur a déjà voté : un seul bulletin par match.'); }
  const obs = {}; for (const id in v.obs) { const o = {}; for (const s of STATS) if (v.obs[id][s]) o[s] = v.obs[id][s]; if (Object.keys(o).length) obs[id] = o; }
  // Notes générales (entières ou moyenne à 1 décimale) + catégories détaillées facultatives (entières 1–10)
  const notes = {}; for (const id of m.participants) notes[id] = Math.round(v.notes[id] * 10) / 10;
  const det = {}; for (const id of m.participants) { const d = v.det[id] || {}, o = {}; for (const s of STATS) if (validCat(d[s])) o[s] = d[s]; if (Object.keys(o).length) det[id] = o; }
  (S.votes[m.id] = S.votes[m.id] || {})[v.voter] = { notes, ...(Object.keys(det).length ? { det } : {}), goals: v.goals, croqueur: v.croqueur || null, comment: v.comment.trim().slice(0, 400), obs, at: Date.now() };
  ui.vote = null; ui.sent = { mid: m.id };
  const all = m.participants.every(id => (S.votes[m.id] || {})[id]);
  if (all) closeMatch(m, 'auto');
  haptic('success'); commit(); window.scrollTo(0, 0);
}
function simulateOthers(m) {
  const ballots = S.votes[m.id] = S.votes[m.id] || {};
  const missing = m.participants.filter(id => !ballots[id] && id !== meId());
  if (!missing.length) return toast('Aucun vote à simuler.');
  const plan = goalsPlan(S, D, m, ballots); const now = Date.now();
  missing.forEach((id, i) => { ballots[id] = simulateBallot(S, D, m, id, ballots, plan, now + i); });
  log(`${missing.length} votes simulés (démo) — ${m.date}`);
  const all = m.participants.every(id => ballots[id]);
  if (all) closeMatch(m, 'auto');
  commit();
  if (all && m.participants.includes(meId())) { ui.sent = null; render(); openReveal(m.id); return; }
  toast(all ? 'Le terrain a parlé : résultats calculés.' : `${missing.length} votes simulés. Il manque encore le tien.`);
}

/* ---------- Notation hybride : mises à jour ciblées, sans re-rendu de page ---------- */
// Re-dessine une seule ligne : les notes saisies vivent dans ui.vote, rien n'est perdu à l'ouverture / fermeture.
function swapRow(id, o = {}) {
  const old = document.getElementById('vr-' + id); if (!old || !ui.vote) return null;
  const t = document.createElement('div'); t.innerHTML = noteRow(ctx(), ui.vote, id, o);
  const nu = t.firstElementChild; old.replaceWith(nu); return nu;
}
function voteProgress(m, v) {
  const done = m.participants.filter(x => isNoted(v.notes[x])).length, all = m.participants.length;
  const seg = $('#vseg'); if (seg) seg.innerHTML = voteSeg(m, v);
  const cnt = $('#vcount'); if (cnt) cnt.textContent = `${done}/${all}`;
  const dock = $('#vdock'); if (dock) dock.classList.toggle('show', done === all);
  return { done, all };
}
function toggleDet(id) {
  const v = ui.vote; if (!v) return; const open = !v.open[id];
  v.open[id] = open; haptic('light');
  if (open) {
    const row = swapRow(id, { closed: true }); if (!row) return;
    row.offsetHeight; row.classList.add('open');
    row.querySelector('.vx').setAttribute('aria-expanded', 'true');
    row.querySelectorAll('.dsc button').forEach(b => b.removeAttribute('tabindex'));
  } else {
    const row = document.getElementById('vr-' + id); if (!row) return;
    row.classList.remove('open');
    setTimeout(() => { if (ui.vote && !ui.vote.open[id]) swapRow(id); }, reduced() ? 0 : 240);
  }
}
function patchDet(id, s, n) {
  const v = ui.vote, m = S.matches.find(x => x.id === v.mid); if (!m) return;
  const d = v.det[id] = v.det[id] || {};
  if (d[s] === n) delete d[s]; else d[s] = n;
  const mean = detAvg(d), was = isNoted(v.notes[id]);
  // Moyenne déjà confirmée : elle suit les catégories. Une catégorie retirée la repasse en note manuelle.
  if (v.src[id] === 'avg') { if (mean != null) v.notes[id] = mean; else v.src[id] = 'manual'; }
  swapRow(id); const p = voteProgress(m, v);
  haptic(mean != null && Object.keys(d).length === 5 ? 'success' : 'light');
  if (!was && p.done === p.all) haptic('success');
}
function patchVote(id, n, src = 'manual') {
  const v = ui.vote, m = S.matches.find(x => x.id === v.mid); if (!m) return;
  const was = isNoted(v.notes[id]); v.notes[id] = n; v.src[id] = src; if (src === 'avg') delete v.kept[id];
  swapRow(id);
  const { done, all } = voteProgress(m, v);
  haptic(done === all && !was ? 'success' : 'light');
  // Carte par carte : une note rapide passe au joueur suivant non noté ; le mode détaillé laisse la main.
  if (!was && !v.open[id] && v.step === 'notes') {
    const order = voteOrder(m, v.voter), i = order.indexOf(id);
    const nx = order.slice(i + 1).concat(order.slice(0, i)).findIndex(x => !isNoted(v.notes[x]));
    const target = nx < 0 ? null : (i + 1 + nx) % order.length;
    setTimeout(() => { if (ui.vote !== v || v.i !== i) return; if (target == null) render(); else voteGo(target, 1); }, reduced() ? 0 : 260);
  } else if (done === all && v.step === 'notes') render();
}
function voteGo(n, dir) {
  const v = ui.vote; if (!v) return; const m = S.matches.find(x => x.id === v.mid); if (!m) return;
  const order = voteOrder(m, v.voter); if (n < 0 || n >= order.length || n === v.i) return;
  const d = dir || (n > v.i ? 1 : -1); v.i = n; haptic('light');
  transition(() => { render(); window.scrollTo(0, 0); }, d > 0 ? 'fwd' : 'back');
}

/* ---------- FIVE REVEAL : lecture seule, rien n'est recalculé ---------- */
let rvTimer = 0, rvLeft = 0, rvT0 = 0, rvHold = 0, rvPaused = false, rvSuppress = false;
function openReveal(mid) {
  const scenes = buildScenes(ctx(), mid);
  if (!scenes.length) return toast('Pas encore de résultats pour ce match.');
  markSeen(mid); ui.reveal = { mid, i: 0, dir: 1, scenes };
  document.body.classList.add('focus'); renderStage();
}
function armReveal(ms) { clearTimeout(rvTimer); rvLeft = ms; rvT0 = performance.now(); rvTimer = setTimeout(() => stepReveal(1), ms); }
function renderStage() {
  const st = $('#stage'); clearTimeout(rvTimer); rvPaused = false;
  if (!ui.reveal) { st.hidden = true; st.innerHTML = ''; st.className = ''; document.body.classList.toggle('focus', !!(ui.vote || ui.sent)); return; }
  const rv = ui.reveal, sc = rv.scenes[rv.i];
  st.hidden = false; st.className = `mood-${sc.mood || 'mid'}${rv.dir < 0 ? ' back' : ''}`;
  st.innerHTML = stageHTML(ctx(), rv);
  runCounters(st); bindTilt(st);
  if (sc.confetti) setTimeout(() => { if (ui.reveal && ui.reveal.scenes[ui.reveal.i] === sc) confetti(st, Array.isArray(sc.confetti) ? sc.confetti : undefined); }, 420);
  setTimeout(() => haptic(sc.haptic || 'light'), sc.key === 'verdict' ? 1200 : 300);
  if (sc.dur && !sc.end) armReveal(sc.dur);
}
function stepReveal(d) {
  const rv = ui.reveal; if (!rv) return;
  const i = Math.max(0, Math.min(rv.scenes.length - 1, rv.i + d)); if (i === rv.i && d > 0) return;
  rv.dir = d < 0 ? -1 : 1; rv.i = i; renderStage();
}
function pauseReveal() {
  const rv = ui.reveal; if (!rv || rvPaused || rv.scenes[rv.i].end) return;
  rvPaused = true; clearTimeout(rvTimer); rvLeft = Math.max(200, rvLeft - (performance.now() - rvT0)); $('#stage').classList.add('paused');
}
function resumeReveal() { if (!rvPaused) return; rvPaused = false; $('#stage').classList.remove('paused'); if (ui.reveal) armReveal(rvLeft); }
function closeReveal() { ui.reveal = null; renderStage(); render(); }
{ // Appui long = pause (comme les stories), relâcher = reprise
  const st = document.getElementById('stage');
  st.addEventListener('pointerdown', e => { rvSuppress = false; if (!ui.reveal || !e.target.closest('.rv-tap,.rv-scene')) return; clearTimeout(rvHold); rvHold = setTimeout(() => { pauseReveal(); rvSuppress = true; }, 240); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) st.addEventListener(t, () => { clearTimeout(rvHold); resumeReveal(); });
  st.addEventListener('contextmenu', e => { if (ui.reveal) e.preventDefault(); });
}

/* ---------- Partage en images ---------- */
let shareURL = '', shareBlob = null, shareJob = 0;
const MATCH_KINDS = ['recap', 'progress', 'result', 'mvp', 'fun', 'awards', 'gazette'];
function canShareFiles() {
  try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [new File([new Blob(['x'])], 'x.png', { type: 'image/png' })] })); } catch { return false; }
}
const TEAM_KINDS = ['podium', 'ranking', 'trophees'];
function shareKinds(what, id) {
  if (TEAM_KINDS.includes(what)) return [['podium', 'Podium'], ['ranking', 'Classement'], ['trophees', 'Awards']];
  const rec = D.recs[id]; if (!rec || !MATCH_KINDS.includes(what)) return null;
  const mine = !!rec.pl[meId()], fun = Object.keys(rec.awards).some(k => FUN.has(k) && rec.awards[k].length);
  return [mine && ['recap', 'Ma perf'], mine && ['progress', 'Ma carte'], ['result', 'Résultat'], rec.awards.MVP && ['mvp', 'MVP'], fun && ['fun', 'Chambrage'], ['awards', 'Récompenses'], ['gazette', 'Gazette']].filter(Boolean);
}
function shareText(c, k, id) {
  if (k === 'card') return cardText(S, D, id || meId());
  if (k === 'progress') return cardText(S, D, meId());
  if (k === 'recap') { const R = revealData(c, id); return R ? `FIVE26 · ${R.p.name} : ${String(R.note == null ? '—' : R.note.toFixed(1)).replace('.', ',')}/10, ${verdict(R.note, R.seed)}. Carte ${Math.round(R.x.ovrBefore)} → ${Math.round(R.x.ovrAfter)}.` : resultText(S, D, id); }
  if (k === 'result' || k === 'mvp') return resultText(S, D, id);
  if (k === 'awards' || k === 'fun') return awardsText(S, D, id);
  if (k === 'gazette') return gazetteText(S, D, id);
  if (k === 'trophees') return trophiesText(S, D, todayISO());
  const { cat, per } = rankState(ui); const r = ranking(D, S, cat, per, todayISO());
  return rankText(S, r.def.l, r.rows, v => fmtVal(r.def.fmt, v));
}
function shareSheet(c) {
  const sh = ui.sheet, txt = shareText(c, sh.what, sh.id), kinds = shareKinds(sh.what, sh.id);
  const native = !!dlCap || canShareFiles();
  return `<h2>${esc(SHARE_TITLES[sh.what] || 'Partager')}</h2>
  ${kinds && kinds.length > 1 ? `<div class="shk" role="tablist" aria-label="Composition">${kinds.map(([k, l]) => `<button role="tab" aria-selected="${k === sh.what}" class="${k === sh.what ? 'on' : ''}" data-act="share-kind" data-k="${k}">${l}</button>`).join('')}</div>` : ''}
  <div class="seg thin">${[['story', 'Story 9:16'], ['post', 'Post 4:5']].map(([k, l]) => `<button class="${sh.fmt === k ? 'on' : ''}" data-act="share-fmt" data-k="${k}">${l}</button>`).join('')}</div>
  <button class="shv" id="shv" data-act="share-full" aria-label="Afficher en plein écran"><span class="ph-load"></span></button>
  <button class="btn volt wide" data-act="share-save" id="shsave" disabled>${icon('share')}${native ? 'Partager l’image' : 'Plein écran pour la capture'}</button>
  <p class="hint center">${native ? 'Ouvre le partage de ton iPhone : Instagram, WhatsApp, Photos… Touche l’aperçu pour le plein écran.' : 'Le partage de fichiers n’est pas disponible ici : affiche le visuel en plein écran et fais une capture d’écran.'}</p>
  <a class="btn ghost wide" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">${icon('wa')}Envoyer en texte sur WhatsApp</a>`;
}
async function drawShare() {
  const sh = ui.sheet; if (!sh || sh.kind !== 'share') return;
  const job = ++shareJob;
  try {
    const blob = await renderPoster(sh.what, sh.fmt, ctx(), sh.id);
    if (job !== shareJob || !ui.sheet || ui.sheet.kind !== 'share') return;
    const box = $('#shv'); if (!box) return;
    if (!blob) { box.innerHTML = '<span class="hint">Rien à partager ici pour l’instant.</span>'; return; }
    if (shareURL) URL.revokeObjectURL(shareURL);
    shareBlob = blob; shareURL = URL.createObjectURL(blob);
    box.innerHTML = `<img src="${shareURL}" alt="Visuel FIVE26 à partager">`;
    const b = $('#shsave'); if (b) b.disabled = false;
  } catch (e) { const box = $('#shv'); if (box) box.innerHTML = '<span class="hint">Impossible de générer l’image sur cet appareil.</span>'; }
}
function openShot() {
  if (!shareURL) return;
  let el = document.getElementById('shot');
  if (!el) { el = document.createElement('div'); el.id = 'shot'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Visuel en plein écran'); document.body.appendChild(el); el.addEventListener('click', () => { el.remove(); }); }
  el.innerHTML = `<img src="${shareURL}" alt="Visuel FIVE26"><p>Capture d’écran maintenant · touche pour fermer</p>`;
  setTimeout(() => el.classList.add('clean'), 1800);
}
async function saveShare() {
  if (!shareBlob) return;
  const name = `five26-${ui.sheet ? ui.sheet.what : 'partage'}-${ui.sheet ? ui.sheet.fmt : ''}.png`;
  if (dlCap) {
    try { await dlCap.save({ filename: name, data: shareBlob }); haptic('success'); return; }
    catch (e) { if (e && e.code === 'declined') return; if (e && e.code === 'rate_limited') return toast('Un partage est déjà ouvert.'); }
  }
  if (canShareFiles()) {
    try { await navigator.share({ files: [new File([shareBlob], name, { type: 'image/png' })], title: 'FIVE26' }); haptic('success'); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  openShot();
}
function readPhoto(file, cb) {
  const fr = new FileReader();
  fr.onload = () => { const img = new Image(); img.onload = () => { const cv = document.createElement('canvas'), s = 480; cv.width = cv.height = s; const x = cv.getContext('2d'), q = Math.min(img.width, img.height); x.drawImage(img, (img.width - q) / 2, (img.height - q) / 2, q, q, 0, 0, s, s); cb(cv.toDataURL('image/jpeg', 0.78)); }; img.onerror = () => toast('Image illisible.'); img.src = fr.result; };
  fr.readAsDataURL(file);
}
function validState(s) { return s && s.club && s.club.id && Array.isArray(s.players) && Array.isArray(s.matches) && typeof s.votes === 'object'; }
function importState(s) {
  if (!validState(s)) return toast('Fichier invalide : ce n’est pas un export FIVE26.');
  s.club.id = S.club.id; s.log = Array.isArray(s.log) ? s.log : []; s.club.params = s.club.params || {};
  S = s; commit('Données importées (remplacement complet)'); toast('Import terminé, tout est recalculé.');
}
async function exportJSON(copyOnly) {
  const data = JSON.stringify(S, null, 1), filename = `five26-${S.club.id}-${todayISO()}.json`;
  if (!copyOnly && dlCap) { try { await dlCap.save({ filename, data }); return toast('Export proposé au téléchargement.'); } catch (e) { /* repli sur la copie */ } }
  try { await navigator.clipboard.writeText(data); toast(`Export copié (${Math.round(data.length / 1024)} Ko). Colle-le dans une note ou un fichier.`); } catch { toast('Copie refusée par le navigateur.'); }
}
async function loadClub(cid) {
  const s = await store.load(cid);
  if (!s) return false;
  S = s; prefs.club = cid; savePrefs(); recompute();
  await refreshAuth(); return true;
}
async function refreshAuth() {
  if (store.backend !== 'supabase' || !S) { AU = null; return; }
  try { AU = await A.status(S.club.id); } catch { /* garde l'état précédent */ }
}
const authErr = e => toast((e && e.detail) || errText(e && e.code));

/* ---------- Évènements ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act]');
  if (!t || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || !S) return;
  const a = t.dataset.act, id = t.dataset.id, k = t.dataset.k, m = S ? curMatch() : null;
  switch (a) {
    case 'nav': resetSubs(); go(viewOf(t.dataset.v) || 'five'); break;
    case 'reveal': openReveal(id); break;
    case 'rv-next': if (rvSuppress) { rvSuppress = false; break; } stepReveal(1); break;
    case 'rv-prev': if (rvSuppress) { rvSuppress = false; break; } stepReveal(-1); break;
    case 'rv-skip': if (ui.reveal) { ui.reveal.i = ui.reveal.scenes.length - 1; ui.reveal.dir = 1; renderStage(); } break;
    case 'rv-close': closeReveal(); break;
    case 'rv-replay': if (ui.reveal) { ui.reveal.i = 0; ui.reveal.dir = -1; renderStage(); } break;
    case 'reveal-peek': markSeen(id); haptic('light'); render(); break;
    case 'share-kind': if (ui.sheet && ui.sheet.kind === 'share' && ui.sheet.what !== k) { ui.sheet.what = k; shareBlob = null; renderSheet(true); } break;
    case 'share-full': openShot(); break;
    case 'rv-match': ui.reveal = null; renderStage(); resetSubs(); ui.match = id; go('five'); break;
    case 'share': ui.sheet = { kind: 'share', what: k, id: id || '', fmt: (ui.sheet && ui.sheet.fmt) || 'story' }; shareBlob = null; renderSheet(); break;
    case 'share-fmt': if (ui.sheet && ui.sheet.kind === 'share' && ui.sheet.fmt !== k) { ui.sheet.fmt = k; shareBlob = null; renderSheet(true); } break;
    case 'share-save': await saveShare(); break;
    case 'player': resetSubs(); if (id === meId()) go('moi'); else { ui.player = id; go('team'); } break;
    case 'match': resetSubs(); ui.match = id; go('five'); break;
    case 'gazette': resetSubs(); ui.match = id; go('five'); setTimeout(() => { const g = document.querySelector('.gzc'); if (g) g.scrollIntoView({ block: 'center' }); }, 160); break;
    case 'rail': { const r = $('#trorail'); if (r) r.scrollBy({ left: Number(t.dataset.d) * Math.max(180, r.clientWidth * 0.8), behavior: reduced() ? 'auto' : 'smooth' }); break; }
    case 'open-admin': if (!needAdmin()) return; ui.sub = 'admin'; if (k) ui.adminTab = k; render(); window.scrollTo(0, 0); break;
    case 'login': ui.sheet = { kind: 'login', id }; renderSheet(); break;
    case 'pin-open': ui.sheet = { kind: 'pin' }; renderSheet(); break;
    case 'logout': await A.logout(S.club.id); await refreshAuth(); resetSubs(); render(); toast('Déconnecté de cet appareil.'); break;
    case 'secure-club': { if (!needAdmin()) return; const me = meId(); try { await store.flush(); AU = await A.claim(S.club.id, me); log(`Club sécurisé par ${name(me)}`); commit(); render(); ui.sheet = { kind: 'pin', first: true }; renderSheet(); toast('Club sécurisé. Crée ton code PIN.'); } catch (err) { authErr(err); } break; }
    case 'invite': { if (!needAdmin()) return; try { const link = await A.issue(S.club.id, id); await refreshAuth(); const url = `${location.origin}${location.pathname}#join-${link}`; ui.sheet = { kind: 'invite', id, url }; render(); } catch (err) { authErr(err); } break; }
    case 'watch-key': { if (!needAdmin()) return; try { ui.watchKey = await A.watchKey(S.club.id); render(); toast('Clé montre créée. Copie-la dans le raccourci.'); } catch (err) { authErr(err); } break; }
    case 'push-on': { if (!AU || !AU.player) return toast('Connecte-toi d’abord avec ton lien perso et ton code PIN.');
      t.disabled = true; try { await enablePush(S.club.id); ui.push = 'on'; haptic('success'); toast('Notifications activées. Une notification de test arrive.'); }
      catch (err) { ui.push = await pushState(); toast(err && err.code === 'denied-perm' ? 'Refusé. Réactive-les dans Réglages › Notifications › FIVE26.' : err && err.code === 'dismissed' ? 'Pas activées.' : 'Impossible d’activer pour l’instant. Réessaie.'); }
      render(); break; }
    case 'push-off': try { await disablePush(); } catch { /* rien */ } ui.push = await pushState(); render(); toast('Notifications coupées sur cet appareil.'); break;
    case 'push-test': try { const r = await testPush(S.club.id); toast(r.sent ? 'Notification envoyée.' : 'Aucun appareil abonné. Réactive les notifications.'); } catch { toast('Envoi impossible pour l’instant.'); } break;
    case 'copy-text': { const el = document.getElementById(t.dataset.k); if (!el) return; try { await navigator.clipboard.writeText(el.value || el.textContent); toast('Copié.'); } catch { if (el.select) el.select(); toast('Sélectionne et copie.'); } break; }
    case 'copy-link': { const inp = document.querySelector('.lnk-in'); if (!inp) return; try { await navigator.clipboard.writeText(inp.value); toast('Lien copié.'); } catch { inp.select(); toast('Sélectionne et copie le lien.'); } break; }
    case 'toggle-admin': { if (!needAdmin()) return; const mem = (AU.members || []).find(x => x.player === id), r = mem && mem.role === 'admin' ? 'joueur' : 'admin';
      try { await A.setRole(S.club.id, id, r); await refreshAuth(); const p = pl(id); if (p) { p.role = r; commit(`${p.name} : ${r === 'admin' ? 'nommé admin' : 'n’est plus admin'}`); } render(); toast(r === 'admin' ? `${name(id)} est admin.` : `${name(id)} n’est plus admin.`); } catch (err) { authErr(err); } break; }
    case 'back':
      if (ui.view === 'moi') { ui.sub = null; ui.gz = null; }
      else if (ui.view === 'five') { ui.match = null; ui.fix = null; ui.vote = null; ui.gz = null; }
      else if (ui.view === 'team') ui.player = null;
      ui.confirm = null; transition(() => { navAnim = true; render(); window.scrollTo(0, 0); }, 'back'); break;
    case 'join': { const mm = S.matches.find(x => x.id === id); if (!mm || mm.status !== 'planned') return; const me = meId(), i = mm.participants.indexOf(me);
      if (i >= 0) { mm.participants.splice(i, 1); mm.teams.A = mm.teams.A.filter(x => x !== me); mm.teams.B = mm.teams.B.filter(x => x !== me); commit(`${name(me)} se désinscrit du ${mm.date}`); toast('Désinscrit. On te garde une place la prochaine fois.'); }
      else if (mm.participants.length < 10) { mm.participants.push(me); mm.out = (mm.out || []).filter(x => x !== me); haptic('success'); commit(`${name(me)} s’inscrit au ${mm.date}`); toast(mm.participants.length === 10 ? 'Tu complètes le 5 !' : 'Tu es dans le groupe.'); } break; }
    case 'decline': { const mm = S.matches.find(x => x.id === id); if (!mm || mm.status !== 'planned') return; const me = meId();
      mm.participants = mm.participants.filter(x => x !== me); mm.teams.A = mm.teams.A.filter(x => x !== me); mm.teams.B = mm.teams.B.filter(x => x !== me);
      mm.out = [...new Set([...(mm.out || []), me])]; haptic('light'); commit(`${name(me)} n’est pas dispo le ${mm.date}`); toast('Noté. On te garde pour la prochaine.'); break; }
    case 'pick': { if (!m || m.status !== 'planned') return; if (!isAdmin() && id !== meId()) return toast('Seul un admin peut inscrire les autres joueurs.');
      const i = m.participants.indexOf(id);
      if (i >= 0) { m.participants.splice(i, 1); m.teams.A = m.teams.A.filter(x => x !== id); m.teams.B = m.teams.B.filter(x => x !== id); }
      else if (m.participants.length < 10) m.participants.push(id);
      commit(); break; }
    case 'compose': { if (!m || !needAdmin()) return;
      if (k === 'bal') { const t2 = balanceTeams(m.participants, x => D.players[x].ovr); m.teams = { A: t2.A, B: t2.B }; }
      else if (k === 'rnd') m.teams = randomTeams(m.participants);
      else m.teams = { A: [], B: [] };
      m.compo = k; haptic('light'); commit(k === 'bal' ? `Équipes équilibrées générées — ${m.date}` : k === 'rnd' ? `Équipes tirées au sort — ${m.date}` : ''); break; }
    case 'assign': if (!m || !needAdmin()) return; m.teams[m.teams.A.length <= m.teams.B.length ? 'A' : 'B'].push(id); m.compo = 'clr'; commit(); break;
    case 'swap': { if (!m || !needAdmin()) return; const f = sideOf(m, id); if (!f) return; const o = f === 'A' ? 'B' : 'A'; m.teams[f] = m.teams[f].filter(x => x !== id); m.teams[o].push(id); m.compo = 'clr'; commit(); break; }
    case 'score': if (!m || !needAdmin()) return; m.score[t.dataset.t] = clamp(m.score[t.dataset.t] + Number(t.dataset.d), 0, 40); commit(); break;
    case 'validate-score': if (!m || !needAdmin()) return; if (m.teams.A.length !== 5 || m.teams.B.length !== 5) return toast('Il faut deux équipes de 5.');
      m.status = 'voting'; m.resultAt = Date.now(); haptic('success'); commit(`Score validé ${m.score.A}-${m.score.B} — notation ouverte (${m.date})`); toast('Votes ouverts. Le vestiaire peut noter.'); break;
    case 'vote-start': startVote(id || (m && m.id), meId()); break;
    case 'vote-as': { if (!m || !needAdmin()) return; const v = $('#voteas'); if (v) startVote(m.id, v.value); break; }
    case 'note': if (ui.vote) { delete ui.vote.kept[id]; patchVote(id, Number(t.dataset.n)); } break;
    case 'det': toggleDet(id); break;
    case 'dnote': if (ui.vote) patchDet(id, t.dataset.s, Number(t.dataset.n)); break;
    case 'det-avg': { const v = ui.vote; if (!v) return; const mean = detAvg(v.det[id]); if (mean != null) patchVote(id, mean, 'avg'); break; }
    case 'det-keep': { const v = ui.vote; if (!v) return; v.src[id] = 'manual'; v.kept[id] = detAvg(v.det[id]); haptic('light'); swapRow(id); break; }
    case 'vote-step': { const v = ui.vote; if (!v) return; const mm = S.matches.find(x => x.id === v.mid);
      if (k !== 'notes' && !mm.participants.every(x => isNoted(v.notes[x]))) return toast(`Donne une note générale aux ${mm.participants.length} joueurs pour continuer.`);
      v.step = k; haptic('light'); transition(() => { render(); window.scrollTo(0, 0); }, k === 'notes' ? 'back' : 'fwd'); break; }
    case 'vote-go': voteGo(Number(t.dataset.n)); break;
    case 'vote-goals': if (ui.vote) { ui.vote.goals = clamp(ui.vote.goals + Number(t.dataset.d), 0, 20); haptic('light'); render(); } break;
    case 'croq': if (ui.vote) { ui.vote.croqueur = id || null; haptic('light'); render(); } break;
    case 'obs': { const v = ui.vote; if (!v) return; const s = t.dataset.s, o = v.obs[id] = v.obs[id] || {}; const x = o[s] || 0; const n = x === 0 ? 1 : x === 1 ? -1 : 0; if (n) o[s] = n; else delete o[s]; v.obsOpen = true; render(); break; }
    case 'vote-cancel': ui.vote = null; transition(() => render(), 'back'); break;
    case 'vote-submit': await submitVote(); break;
    case 'sim-votes': if (!m || !needAdmin()) return; simulateOthers(m); break;
    case 'confirm-ask': ui.confirm = k; render(); setTimeout(() => { if (ui.confirm === k) { ui.confirm = null; render(); } }, 6000); break;
    case 'confirm-do': {
      ui.confirm = null; if (!needAdmin()) return;
      const [op, arg] = k.split(':'); const mm = S.matches.find(x => x.id === arg);
      if (op === 'close' && mm) { closeMatch(mm, 'manual'); commit(); toast('Notation clôturée, résultats calculés.'); }
      else if (op === 'reopen' && mm) { mm.status = 'voting'; delete mm.closedAt; commit(`Notation rouverte — ${mm.date}`); }
      else if (op === 'delm' && mm) { S.matches = S.matches.filter(x => x.id !== arg); delete S.votes[arg]; ui.match = null; ui.sheet = null; commit(`Match du ${mm.date} supprimé — stats recalculées`); }
      else if (op === 'reset') { const cid = S.club.id; S = buildDemo(cid); prefs.me[cid] = 'p0'; savePrefs(); resetSubs(); commit(); toast('Démo réinitialisée.'); go('five'); }
      else if (op === 'params-reset') { S.club.params = {}; ui.paramDraft = null; commit('Paramètres de l’algorithme remis par défaut — recalcul complet'); }
      break; }
    case 'fix-open': { if (!needAdmin()) return; const mm = S.matches.find(x => x.id === id); if (!mm) return;
      ui.fix = { mid: mm.id, date: mm.date, time: mm.time, place: mm.place, score: { ...mm.score }, teams: { A: [...mm.teams.A], B: [...mm.teams.B] }, goalsFix: { ...(mm.goalsFix || {}) } }; render(); window.scrollTo(0, 0); break; }
    case 'fix-score': if (ui.fix) { ui.fix.score[t.dataset.t] = clamp(ui.fix.score[t.dataset.t] + Number(t.dataset.d), 0, 40); render(); } break;
    case 'fix-goal': { const f = ui.fix; if (!f) return; const b = (S.votes[f.mid] || {})[id]; const base = Number.isInteger(f.goalsFix[id]) ? f.goalsFix[id] : b && Number.isInteger(b.goals) ? b.goals : 0; f.goalsFix[id] = clamp(base + Number(t.dataset.d), 0, 30); render(); break; }
    case 'fix-swap': { const f = ui.fix; if (!f) return; const s = f.teams.A.includes(id) ? 'A' : 'B', o = s === 'A' ? 'B' : 'A'; f.teams[s] = f.teams[s].filter(x => x !== id); f.teams[o].push(id); render(); break; }
    case 'fix-cancel': ui.fix = null; render(); break;
    case 'fix-save': { const f = ui.fix, mm = S.matches.find(x => x.id === f.mid); if (!mm || !needAdmin()) return;
      const ch = [];
      if (f.score.A !== mm.score.A || f.score.B !== mm.score.B) ch.push(`score ${mm.score.A}-${mm.score.B} → ${f.score.A}-${f.score.B}`);
      if (JSON.stringify(f.teams) !== JSON.stringify(mm.teams)) ch.push('équipes');
      if (JSON.stringify(f.goalsFix) !== JSON.stringify(mm.goalsFix || {})) ch.push('buts ' + Object.entries(f.goalsFix).map(([p, g]) => `${name(p)} ${g}`).join(', '));
      if (f.date !== mm.date || f.time !== mm.time || f.place !== mm.place) ch.push('infos');
      Object.assign(mm, { date: f.date || mm.date, time: f.time, place: f.place || mm.place, score: f.score, teams: f.teams, goalsFix: f.goalsFix });
      ui.fix = null; commit(ch.length ? `Correction du match ${mm.date} : ${ch.join(' ; ')} — recalcul chronologique` : ''); toast(ch.length ? 'Correction enregistrée, tout est recalculé.' : 'Aucun changement.'); break; }
    case 'copy': try { await navigator.clipboard.writeText(t.dataset.txt); toast('Copié !'); } catch { toast('Copie refusée par le navigateur.'); } break;
    case 'rank-cat': if (ui.rankCat === k) break; haptic('light'); transition(() => { ui.rankCat = k; render(); }, 'still'); break;
    case 'rank-filter': if (ui.rankFilter === k) break; haptic('light'); transition(() => { ui.rankFilter = k; render(); }, 'still'); break;
    case 'card-filter': ui.cardFilter = k; render(); break;
    case 'series': { const cur = STATS.filter(s => ui.series[s] !== false); if (cur.length === 1 && cur[0] === k) return; ui.series[k] = ui.series[k] === false; render(); break; }
    case 'cmp-with': { const other = t.dataset.o ? pl(t.dataset.o) : active().filter(p => p.id !== id).sort((a, b) => D.players[b.id].ovr - D.players[a.id].ovr)[0]; ui.cmp = [id, other ? other.id : null]; resetSubs(); go('team'); setTimeout(() => { const el = document.getElementById('cmp'); if (el) el.scrollIntoView({ block: 'start' }); }, 120); break; }
    case 'edit-player': if (!isAdmin() && id !== meId()) return toast('Tu ne peux modifier que ton profil.'); ui.sheet = { kind: 'player', id }; renderSheet(); break;
    case 'add-player': if (!needAdmin()) return; ui.sheet = { kind: 'player', id: '' }; renderSheet(); break;
    case 'photo-del': { const p = pl(id); if (p) { p.photo = ''; commit(`Photo de ${p.name} retirée`); } break; }
    case 'new-match': if (!needAdmin()) return; ui.sheet = { kind: 'new-match' }; renderSheet(); break;
    case 'edit-match-info': if (!needAdmin()) return; ui.sheet = { kind: 'edit-match', id }; renderSheet(); break;
    case 'sheet-close': ui.sheet = null; shareJob++; if (shareURL) { URL.revokeObjectURL(shareURL); shareURL = ''; } renderSheet(); break;
    case 'admin-tab': ui.adminTab = k; ui.paramDraft = null; render(); break;
    case 'param-preset': ui.paramDraft = { ...(ui.paramDraft || {}), ...PRESETS[k].set }; render(); break;
    case 'param-cancel': ui.paramDraft = null; render(); break;
    case 'param-apply': { if (!needAdmin() || !ui.paramDraft) return; const clean = {};
      for (const meta of PARAM_META) if (meta.k in ui.paramDraft) { const v = Number(ui.paramDraft[meta.k]); if (Number.isFinite(v)) clean[meta.k] = clamp(v, meta.min, meta.max); }
      S.club.params = { ...S.club.params, ...clean }; ui.paramDraft = null;
      commit(`Paramètres modifiés (${Object.entries(clean).map(([x, v]) => `${x}=${v}`).join(', ')}) — recalcul complet`); toast('Paramètres appliqués, cartes recalculées.'); break; }
    case 'recompute': { const before = D.integrity.fingerprint; recompute(); render(); toast(`Recalcul terminé · empreinte ${D.integrity.fingerprint}${before === D.integrity.fingerprint ? ' (identique)' : ''}`); break; }
    case 'export': if (!needAdmin()) return; await exportJSON(false); break;
    case 'export-copy': if (!needAdmin()) return; await exportJSON(true); break;
    case 'import-paste': { if (!needAdmin()) return; try { importState(JSON.parse($('#imp').value)); } catch { toast('Texte JSON invalide.'); } break; }
    case 'refresh': if (store.pending) return toast('Sauvegarde en cours, réessaie dans un instant.');
      try { await loadClub(S.club.id); render(); toast('Données actualisées depuis la base.'); } catch (err) { toast(errText(err && err.code)); } break;
    case 'switch-club': try { await store.flush(); if (await loadClub(id)) { resetSubs(); go('five'); toast('Club ouvert.'); } } catch (err) { toast(errText(err && err.code)); } break;
    default: break;
  }
});

document.addEventListener('change', e => {
  const t = e.target, a = t.dataset.act;
  if (t.dataset.param) { ui.paramDraft = { ...(ui.paramDraft || {}), [t.dataset.param]: Number(t.value) }; render(); return; }
  if (t.dataset.fix && ui.fix) { ui.fix[t.dataset.fix] = t.value; return; }
  if (!a) return;
  if (a === 'set-me') { if (AU && AU.secured) return; prefs.me[S.club.id] = t.value; savePrefs(); resetSubs(); ui.view = 'moi'; render(); toast(`Tu es ${name(t.value)} (simulation)`); }
  else if (a === 'set-mode') { /* géré au clic */ }
  else if (a === 'cmp') { ui.cmp[Number(t.dataset.i)] = t.value || null; render(); }
  else if (a === 'photo') { const f = t.files && t.files[0]; if (!f) return; readPhoto(f, url => { const p = pl(t.dataset.id); if (!p) return; p.photo = url; ui.sheet = null; commit(`Photo de ${p.name} mise à jour`); toast('Photo enregistrée.'); }); }
  else if (a === 'import-file') { const f = t.files && t.files[0]; if (!f || !needAdmin()) return; const fr = new FileReader(); fr.onload = () => { try { importState(JSON.parse(fr.result)); } catch { toast('Fichier JSON illisible.'); } }; fr.readAsText(f); }
});
document.addEventListener('click', e => { const t = e.target.closest('[data-act="set-mode"]'); if (!t) return; prefs.look = t.dataset.k; savePrefs(); applyMode(); render(); });
document.addEventListener('input', e => { if (e.target.id === 'vcom' && ui.vote) ui.vote.comment = e.target.value; });
document.addEventListener('toggle', e => { if (e.target.id === 'obsbox' && ui.vote) ui.vote.obsOpen = e.target.open; }, true);
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, fd = new FormData(f), kind = f.dataset.form;
  if (kind === 'pin') { const pin = String(fd.get('pin') || ''); if (!/^\d{4}$/.test(pin)) return toast('4 chiffres.');
    try { await A.setPin(S.club.id, pin); await refreshAuth(); ui.sheet = null; render(); toast('Code PIN enregistré.'); } catch (err) { authErr(err); } return; }
  if (kind === 'login') { const pin = String(fd.get('pin') || ''); if (!/^\d{4}$/.test(pin)) return toast('4 chiffres.');
    try { if (!(await A.login(S.club.id, f.dataset.id, pin))) { f.querySelector('input').value = ''; haptic('error'); return toast('Code incorrect.'); }
      await refreshAuth(); ui.sheet = null; resetSubs(); ui.view = 'five'; render(true); toast(`Salut ${name(AU.player)} !`); } catch (err) { authErr(err); } return; }
  if (kind === 'new-match') { if (!needAdmin()) return; const date = String(fd.get('date') || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return toast('Date invalide.');
    const mm = { id: 'm' + uid(), date, time: String(fd.get('time') || '20:00'), place: String(fd.get('place') || '').trim().slice(0, 60) || 'Five', status: 'planned', participants: [], teams: { A: [], B: [] }, score: { A: 0, B: 0 }, goalsFix: {}, createdAt: Date.now() };
    S.matches.push(mm); ui.sheet = null; resetSubs(); ui.match = mm.id; ui.view = 'five'; commit(`Match planifié le ${date}`); go('five'); toast('Match créé : sélectionne les 10 participants.'); }
  else if (kind === 'edit-match') { if (!needAdmin()) return; const mm = S.matches.find(x => x.id === f.dataset.id); if (!mm) return;
    mm.date = String(fd.get('date') || mm.date); mm.time = String(fd.get('time') || ''); mm.place = String(fd.get('place') || '').trim().slice(0, 60) || mm.place; ui.sheet = null; commit(`Infos du match modifiées (${mm.date})`); }
  else if (kind === 'player') {
    const nm = String(fd.get('name') || '').trim().slice(0, 20), nick = String(fd.get('nick') || '').trim().slice(0, 20); if (!nm) return toast('Le prénom est obligatoire.');
    if (!f.dataset.id) { if (!needAdmin()) return; S.players.push({ id: 'p' + uid(), name: nm, nick, photo: '', role: 'joueur', active: true, createdAt: todayISO() }); ui.sheet = null; commit(`Joueur ajouté : ${nm}`); toast(`${nm} rejoint le club avec une carte à 65.`); return; }
    const p = pl(f.dataset.id); if (!p) return; if (!isAdmin() && p.id !== meId()) return;
    const before = `${p.name}/${p.role}/${p.active !== false}`;
    p.name = nm; p.nick = nick;
    if (isAdmin() && p.id !== meId() && f.querySelector('[name=admin]')) { p.role = fd.get('admin') ? 'admin' : 'joueur'; p.active = !!fd.get('active'); }
    ui.sheet = null; commit(`Profil modifié : ${before} → ${p.name}/${p.role}/${p.active !== false}`); }
  else if (kind === 'new-club') { if (!needAdmin()) return; const nm = String(fd.get('name') || '').trim().slice(0, 40); if (!nm) return;
    const cid = 'c' + uid(), me = pl(meId()), pid = 'p' + uid();
    const st = { club: { id: cid, name: nm, code: 'F26-' + Math.floor(1000 + Math.random() * 9000), createdAt: todayISO(), params: {}, schema: 2 }, players: [{ id: pid, name: me ? me.name : 'Moi', nick: '', photo: me ? me.photo : '', role: 'admin', active: true, createdAt: todayISO() }], matches: [], votes: {}, log: [{ t: Date.now(), who: pid, msg: `Club créé : ${nm}` }] };
    await store.flush(); S = st; prefs.club = cid; prefs.me[cid] = pid; savePrefs(); clubs.push({ id: cid, name: nm }); resetSubs(); AU = null; commit();
    // Version en ligne : le créateur devient admin et le club est sécurisé tout de suite.
    if (store.backend === 'supabase') { try { await store.flush(); AU = await A.claim(cid, pid); } catch (err) { authErr(err); } }
    go('moi'); toast(`Club « ${nm} » créé. Ajoute tes joueurs.`); }
});
addEventListener('hashchange', () => { if (skipHash) { skipHash = false; return; } const v = viewOf(location.hash.slice(1)); if (v && v !== ui.view) { resetSubs(); ui.view = v; } render(true); });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || store.mode !== 'db' || store.pending || !S || ui.vote || ui.fix || ui.sheet) return;
  if (Date.now() - (store.lastSaved || 0) < 60000) return;
  try { if (await loadClub(S.club.id)) render(); } catch { /* garde l'état courant */ }
});

document.addEventListener('keydown', e => {
  if (ui.reveal) { if (e.key === 'ArrowRight') stepReveal(1); else if (e.key === 'ArrowLeft') stepReveal(-1); else if (e.key === 'Escape') closeReveal(); }
  else if (ui.sheet && e.key === 'Escape') { ui.sheet = null; renderSheet(); }
});

/* ---------- Démarrage ---------- */
async function boot() {
  applyMode(); registerSW(); pushState().then(x => { ui.push = x; }).catch(() => {});
  $('#main').innerHTML = `<section class="boot"><div class="spin"></div><p class="mute">Ouverture du vestiaire…</p></section>`;
  if (store.mode === 'init') await store.connect();
  // Lien perso : #join-<jeton> → clé pour cet appareil, puis création du code PIN.
  let joined = null;
  if (store.backend === 'supabase' && location.hash.startsWith('#join-')) {
    const link = location.hash.slice(6); history.replaceState(null, '', location.pathname + location.search);
    try { joined = await A.join(link); prefs.club = joined.club; savePrefs(); } catch (e) { setTimeout(() => toast((e && e.detail) || 'Lien invalide ou déjà utilisé.'), 600); }
  }
  if (typeof window !== 'undefined' && window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(x => { dlCap = x; }).catch(() => {});
  try {
    clubs = await store.listClubs();
    const cid = prefs.club && clubs.find(k => k.id === prefs.club) ? prefs.club : clubs.find(k => k.id === 'demo') ? 'demo' : clubs[0] && clubs[0].id;
    if (cid) await loadClub(cid);
    if (!S && store.mode !== 'db') { S = buildDemo('demo'); clubs = [{ id: 'demo', name: S.club.name }]; prefs.club = 'demo'; savePrefs(); recompute(); store.schedule(S, 0); }
    if (!S) {
      $('#main').innerHTML = `<section class="boot"><h1>Base vide</h1><p class="sub">Aucun club enregistré pour l’instant.</p><button class="btn volt" data-act="boot-demo">Charger le club de démonstration</button></section>`;
      S = null; return;
    }
  } catch (e) {
    $('#main').innerHTML = `<section class="boot"><h1>La base ne répond pas</h1><p class="sub">${esc(errText(e && e.code))}</p><div class="acts"><button class="btn volt" data-act="boot-retry">Réessayer</button><button class="btn" data-act="boot-local">Continuer en local</button></div></section>`;
    return;
  }
  const h = viewOf(location.hash.slice(1)); if (h) { ui.view = h; if (location.hash.slice(1) !== h) { skipHash = true; location.hash = h; } }
  render(true);
  if (joined && AU && AU.player) { toast(`Bienvenue ${name(AU.player)} !`); if (!AU.has_pin) { ui.sheet = { kind: 'pin', first: true }; renderSheet(); } }
}
// Les actions boot-* fonctionnent même sans état chargé.
document.addEventListener('click', e => { const t = e.target.closest('[data-act^="boot"]'); if (!t || S) return; const a = t.dataset.act;
  if (a === 'boot-demo') { S = buildDemo('demo'); prefs.club = 'demo'; savePrefs(); clubs = [{ id: 'demo', name: S.club.name }]; commit(); toast('Démo chargée : enregistrement dans la base en cours.'); }
  else if (a === 'boot-retry') boot(); else if (a === 'boot-local') { store.mode = 'local'; boot(); } });
boot();
window.__five26 = { get S() { return S; }, get D() { return D; }, ui, store, render, openReveal, ctx };
export { fmtDate, icon, DEFAULT_PARAMS };
