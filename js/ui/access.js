// FIVE26 — identité des joueurs : écran d'entrée, réglages perso, accès admin, fenêtres PIN / lien / connexion.
import { esc } from '../util.js';
import { av, icon } from './kit.js';

const secured = c => !!(c.auth && c.auth.secured);
const member = (c, id) => ((c.auth && c.auth.members) || []).find(x => x.player === id);

// Club sécurisé, appareil non identifié : écran d'entrée (aucune donnée modifiable sans identité).
export function vGate(c) {
  const ms = c.active().filter(p => member(c, p.id) && member(c, p.id).pin);
  return `<section class="view gate"><p class="eyebrow">${esc(c.S.club.name)} · club privé</p><h1 class="t1">Qui es-tu&nbsp;?</h1>
  <p class="sub">Ouvre le lien perso que l’admin t’a envoyé sur WhatsApp. Déjà un code PIN&nbsp;? Choisis ton nom.</p>
  ${ms.length ? `<div class="gate-l">${ms.map(p => `<button class="mem lk" data-act="login" data-id="${esc(p.id)}">${av(p, 'sm')}<span>${esc(p.name)}</span>${icon('arrow')}</button>`).join('')}</div>` : '<p class="empty">Personne n’a encore créé de code PIN.</p>'}
  <p class="hint">Pas de lien ni de code&nbsp;? Demande à l’admin du club de t’envoyer ton lien.</p></section>`;
}

// Bloc « mon accès » dans MOI › Réglages.
export function meAccess(c) {
  if (c.backend !== 'supabase') return '';
  if (!secured(c)) return c.admin ? `<div class="panel acc-warn"><h3>Club ouvert</h3><p class="hint">N’importe qui avec l’adresse du site peut voter à la place des autres. Sécurise le club dans l’espace admin.</p><button class="btn volt sm" data-act="open-admin" data-k="acces">${icon('lock')}Sécuriser le club</button></div>` : '';
  const a = c.auth;
  return `<div class="panel"><h3 style="margin-bottom:8px">Mon accès</h3><p class="hint" style="margin-top:0">Connecté sur cet appareil en tant que <b>${esc(c.name(a.player))}</b>${a.role === 'admin' ? ' · admin' : ''}.</p>
  <div class="acts"><button class="btn sm" data-act="pin-open">${icon('lock')}${a.has_pin ? 'Changer mon code PIN' : 'Créer mon code PIN'}</button><button class="btn sm ghost" data-act="logout">Se déconnecter</button></div>
  ${a.has_pin ? '' : '<p class="hint">Sans code PIN, tu ne pourras te reconnecter que grâce à un nouveau lien de l’admin.</p>'}</div>`;
}

// Onglet « Accès » de l'espace admin.
export function aAccess(c) {
  if (c.backend !== 'supabase') return '<p class="hint">L’identification des joueurs fonctionne sur la version en ligne (Supabase).</p>';
  if (!secured(c)) return `<h3>Sécuriser le club</h3><p class="hint">Aujourd’hui, tout le monde peut voter au nom de n’importe qui. Une fois sécurisé : chaque joueur reçoit un lien perso (à usage unique), choisit un code PIN, et ne peut voter que pour lui. Tu deviens admin du club en tant que <b>${esc(c.name(c.me))}</b>.</p>
    <button class="btn volt" data-act="secure-club">${icon('lock')}Sécuriser le club</button>`;
  const ps = c.active().slice().sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const linked = ps.filter(p => member(c, p.id)).length;
  return `${watchBlock(c, ps)}<h3>Accès des joueurs <small class="mute">${linked}/${ps.length} connectés</small></h3>
  <p class="hint">« Lien » crée un lien perso à envoyer sur WhatsApp. Il ne marche qu’une fois et annule le précédent.</p>
  <div class="acc-l">${ps.map(p => { const m = member(c, p.id), me = p.id === c.me; return `<div class="mem">${av(p, 'sm')}<span class="acc-n"><b>${esc(p.name)}${me ? ' <small class="mute">(toi)</small>' : ''}</b><small class="mute">${m ? `${m.role === 'admin' ? 'Admin · ' : ''}${m.pin ? 'code PIN ✓' : 'connecté, sans code'}` : 'pas encore invité'}</small></span>
    ${me ? '' : `<button class="btn sm" data-act="invite" data-id="${esc(p.id)}">${icon('wa')}Lien</button><button class="icb sm${m && m.role === 'admin' ? ' on' : ''}" data-act="toggle-admin" data-id="${esc(p.id)}" aria-label="${m && m.role === 'admin' ? 'Retirer les droits admin' : 'Nommer admin'}" title="Admin">${icon('lock')}</button>`}</div>`; }).join('')}</div>`;
}

export function sheetPin(c) {
  return `<form data-form="pin" class="frm"><h2 class="t2">Ton code PIN</h2><p class="hint">4 chiffres, pour te reconnecter sur un autre téléphone.</p>
  <input name="pin" class="pin-in" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required aria-label="Code PIN à 4 chiffres">
  <button class="btn volt wide">Enregistrer</button>${c.ui.sheet && c.ui.sheet.first ? '<button type="button" class="btn ghost wide" data-act="sheet-close">Plus tard</button>' : ''}</form>`;
}

export function sheetLogin(c, id) {
  const p = c.pl(id);
  return `<form data-form="login" data-id="${esc(id)}" class="frm"><div class="mem big">${av(p, 'lg')}<div><b>${esc(p ? p.name : '')}</b><small class="mute">Entre ton code PIN</small></div></div>
  <input name="pin" class="pin-in" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required aria-label="Code PIN à 4 chiffres">
  <button class="btn volt wide">Entrer dans le vestiaire</button></form>`;
}

export function sheetInvite(c, id, url) {
  const p = c.pl(id), txt = `${p ? p.name : ''}, voici ton accès perso à ${c.S.club.name} sur FIVE26 (ne le transfère pas, il ne marche qu’une fois) : ${url}`;
  return `<div class="frm"><h2 class="t2">Lien de ${esc(p ? p.name : '')}</h2><p class="hint">Usage unique. Le précédent lien de ce joueur ne marche plus.</p>
  <input class="lnk-in" readonly value="${esc(url)}" aria-label="Lien d’invitation">
  <a class="btn volt wide" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">${icon('wa')}Envoyer sur WhatsApp</a>
  <button class="btn ghost wide" data-act="copy-link">Copier le lien</button></div>`;
}

// Apple Watch : clé pour le raccourci « Envoyer le match » + liste des noms à coller dans le raccourci « But ».
function watchBlock(c, ps) {
  const names = ps.map(p => p.name).concat(['? Chasubles', '? T-shirts']).join('\n');
  return `<div class="panel watch-p"><h3>${icon('watch')} Buts à la montre</h3>
  <p class="hint">Pendant le match, la montre note chaque buteur, même sans réseau. Après, le raccourci « Envoyer le match » remplit le score et les buts ici.</p>
  ${c.watchKey ? `<label class="lbl" for="wkey">Clé montre <span class="mute">· à coller dans « Envoyer le match », à ne pas partager</span></label>
  <textarea id="wkey" class="lnk-in" readonly rows="2">${esc(c.watchKey)}</textarea><button class="btn sm" data-act="copy-text" data-k="wkey">Copier la clé</button>`
  : '<button class="btn volt sm" data-act="watch-key">Créer la clé montre</button>'}
  <label class="lbl" for="wnames" style="margin-top:12px">Noms à coller dans le raccourci « But »</label>
  <textarea id="wnames" class="lnk-in" readonly rows="4">${esc(names)}</textarea><button class="btn sm" data-act="copy-text" data-k="wnames">Copier les noms</button></div>`;
}
