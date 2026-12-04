// FIVE26 — club, profil, données et espace administrateur.
import { DEFAULT_PARAMS, PARAM_META, PRESETS } from '../config.js';
import { esc, f1, f2, fmtDate } from '../util.js';
import { evolutionFactor } from '../engine.js';
import { TIE_RULES } from '../awards.js';
import { icon, av, seg, confirmBtn, waLink } from './kit.js';
import { aAccess, meAccess } from './access.js';

export function vClub(c) { return vSettings(c); }
// Réglages affichés en bas de MOI (le vestiaire complet vit dans TEAM).
export function vSettings(c) {
  const { S } = c; const meP = c.pl(c.me), db = c.mode === 'db';
  return `<div class="set"><div class="sect-h"><div><p class="eyebrow">${esc(S.club.name)} · club privé</p><h2 class="t2">Réglages</h2></div></div>
  <div class="panel"><div class="mem big">${av(meP, 'lg')}<div><b>${esc(meP ? meP.name : '')}</b><small class="mute">${meP && meP.nick ? `« ${esc(meP.nick)} » · ` : ''}${c.admin ? 'Admin' : 'Joueur'}</small></div><button class="icb" data-act="edit-player" data-id="${esc(c.me)}" aria-label="Modifier mon profil">${icon('edit')}</button></div>
  ${c.auth && c.auth.secured ? '' : `<label class="sim">Je suis <select data-act="set-me">${c.active().map(p => `<option value="${esc(p.id)}" ${p.id === c.me ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`}</div>${meAccess(c)}
  ${c.backend === 'supabase' ? pushPanel(c) : ''}
  <div class="panel"><h3 style="margin-bottom:12px">Apparence</h3>${seg([['dark', 'Carbone'], ['light', 'Clair'], ['auto', 'Auto']], c.prefs.look || 'dark', 'set-mode')}
  <p class="hint" style="margin-bottom:0">${db ? 'Tout est enregistré en ligne et partagé avec le groupe.' : 'Base en ligne indisponible : données gardées sur cet appareil.'}${c.backend === 'supabase' ? '' : ' Connexion et invitations simulées dans ce prototype.'}</p></div>
  ${c.admin ? `<button class="btn ghost wide" data-act="open-admin">${icon('lock')}Espace admin</button>` : ''}</div>`;
}

export function vAdmin(c) {
  return `<section class="view"><button class="back" data-act="back">${icon('back')}Moi</button><div class="pg-h"><h1 class="t1">Admin</h1></div>${adminPanel(c)}
  <details class="panel"><summary>Règles de calcul</summary><ul class="algo">
  <li>Note du match = 50 % coéquipiers + 40 % adversaires + 10 % auto-évaluation, chaque vote pondéré par la fiabilité du votant dans son groupe. Groupe absent : poids redistribué.</li>
  <li>Carte : cible = note × ${f1(c.D.P.targetMult)}${c.D.P.targetOffset ? ` + ${c.D.P.targetOffset}` : ''}, facteur ${f2(c.D.P.kMin)} + ${f2(c.D.P.kAmp)} × exp(−(matchs − 1) / ${f1(c.D.P.kTau)}).</li>
  <li>ATT, DEF, TEC, COL, PHY : seulement observations, buts, votes Croqueur et tendances sur 5 matchs.</li>
  <li>Fiabilité : 1 au départ (0,6 à 1,2), ajustée après ${c.D.P.relObs} votes, selon la façon de voter uniquement.</li>
  ${Object.entries(TIE_RULES).map(([k, v]) => `<li><b>${k} :</b> ${esc(v)}</li>`).join('')}</ul></details></section>`;
}

function memberRow(c, p) {
  return `<div class="mem"><button class="lk" data-act="player" data-id="${esc(p.id)}">${av(p, 'sm')}<span>${esc(p.name)}${p.nick ? ` <small class="mute">${esc(p.nick)}</small>` : ''}</span></button>${p.role === 'admin' ? '<span class="badge admin">Admin</span>' : ''}${c.admin ? `<button class="icb" data-act="edit-player" data-id="${esc(p.id)}" aria-label="Modifier ${esc(p.name)}">${icon('edit')}</button>` : ''}</div>`;
}

function adminPanel(c) {
  const tab = c.ui.adminTab || 'joueurs';
  const tabs = [...(c.backend === 'supabase' ? [['acces', 'Accès']] : []), ['joueurs', 'Joueurs'], ['fiabilite', 'Fiabilité'], ['algo', 'Réglages'], ['controle', 'Contrôle'], ['journal', 'Journal'], ['donnees', 'Données']];
  const body = { acces: aAccess, joueurs: aPlayers, fiabilite: aRel, algo: aAlgo, controle: aCheck, journal: aLog, donnees: aData }[tab] || aPlayers;
  return `${seg(tabs, tab, 'admin-tab')}<div class="panel adm" id="admin">${body(c)}</div>`;
}

function aPlayers(c) {
  return `<p class="hint">Ajouter, modifier, désactiver un joueur (son historique est conservé), gérer les photos et les rôles.</p>
  <div class="acts"><button class="btn volt" data-act="add-player">${icon('plus')}Ajouter un joueur</button><button class="btn" data-act="new-match">${icon('plus')}Planifier un match</button></div>
  ${c.S.players.map(p => `<div class="mem"><button class="lk" data-act="player" data-id="${esc(p.id)}">${av(p, 'sm')}<span>${esc(p.name)}</span></button><span class="badge ${p.active === false ? 'warn' : p.role}">${p.active === false ? 'Inactif' : p.role === 'admin' ? 'Admin' : 'Joueur'}</span><button class="icb" data-act="edit-player" data-id="${esc(p.id)}" aria-label="Modifier">${icon('edit')}</button></div>`).join('')}`;
}

function aRel(c) {
  const { D, S } = c, P = D.P;
  const rows = S.players.map(p => ({ p, d: D.players[p.id] })).sort((a, b) => a.d.rel - b.d.rel);
  return `<p class="hint">Coefficient appliqué à l’intérieur de chaque groupe de votants. Observation pendant ${P.relObs} votes, puis ajustement progressif. Biais = écart moyen au consensus des autres ; incohérence = dispersion autour de ce biais ; auto = écart de l’auto-évaluation.</p>
  <div class="scroll"><table class="tbl"><thead><tr><th>Votant</th><th class="n">Votes</th><th class="n">Coef.</th><th class="n">Biais</th><th class="n">Incoh.</th><th class="n">Auto</th></tr></thead><tbody>
  ${rows.map(({ p, d }) => { const a = d.relAcc; const B = a.n ? a.bias / a.n : null, N = a.n ? a.noise / a.n : null, Sf = a.selfN ? a.self / a.selfN : null;
    const flag = (v, tol) => (v != null && Math.abs(v) > tol ? ' class="n warnc"' : ' class="n"');
    return `<tr><td>${esc(p.name)}${d.relState === 'observation' ? ' <span class="mini">obs.</span>' : ''}</td><td class="n">${a.n}</td><td class="n"><b>${f2(d.rel)}</b></td><td${flag(B, P.relBiasTol)}>${B == null ? '—' : f2(B)}</td><td${flag(N, P.relNoiseTol)}>${N == null ? '—' : f2(N)}</td><td${flag(Sf, P.relSelfTol)}>${Sf == null ? '—' : f2(Sf)}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}

function aAlgo(c) {
  const P = { ...DEFAULT_PARAMS, ...c.D.P, ...(c.ui.paramDraft || {}) };
  const groups = [...new Set(PARAM_META.map(m => m.g))];
  const ex = n => f1(n * P.targetMult + P.targetOffset);
  return `<p class="hint">Pondération imposée : coéquipiers 50 %, adversaires 40 %, auto-évaluation 10 % (verrouillée). Les autres réglages sont provisoires et ajustables.</p>
  <div class="presets">${Object.entries(PRESETS).map(([k, p]) => `<button class="btn sm" data-act="param-preset" data-k="${k}">${esc(p.label)}<small>${esc(p.desc)}</small></button>`).join('')}</div>
  <p class="calc">Aperçu : note 5 → cible ${ex(5)} · note 6 → ${ex(6)} · note 7 → ${ex(7)} · note 8 → ${ex(8)}<br>Facteur : match 1 ${f2(evolutionFactor(1, P))} · match 5 ${f2(evolutionFactor(5, P))} · match 10 ${f2(evolutionFactor(10, P))} · match 30 ${f2(evolutionFactor(30, P))}</p>
  ${P.targetOffset === 0 && P.targetMult === 9.9 ? '<p class="warnline">Avec la formule du cahier des charges, une note « correcte » de 6/10 vise 59,4 : une carte moyenne descend sous 65. Le préréglage « Centré sur 6/10 » corrige cet effet.</p>' : ''}
  ${groups.map(g => `<h4>${esc(g)}</h4>${PARAM_META.filter(m => m.g === g).map(m => `<label class="prm"><span>${esc(m.l)}</span><input type="number" inputmode="decimal" data-param="${m.k}" value="${P[m.k]}" step="${m.step}" min="${m.min}" max="${m.max}"></label>`).join('')}`).join('')}
  <div class="acts"><button class="btn volt" data-act="param-apply" ${c.ui.paramDraft ? '' : 'disabled'}>Appliquer et tout recalculer</button><button class="btn" data-act="param-cancel" ${c.ui.paramDraft ? '' : 'disabled'}>Annuler</button>${confirmBtn(c.ui, 'params-reset', 'Valeurs par défaut')}</div>`;
}

function aCheck(c) {
  const I = c.D.integrity, ms = id => c.S.matches.find(m => m.id === id);
  const line = (ok, t) => `<li class="${ok ? 'ok' : 'ko'}">${icon(ok ? 'check' : 'warn')}${t}</li>`;
  return `<ul class="checks">
  ${line(!I.dupIds.length, `${I.matches} matchs comptabilisés une seule fois${I.dupIds.length ? ` (${I.dupIds.length} doublon ignoré)` : ''}`)}
  ${line(!I.ignored.length, `${I.votes} bulletins pris en compte${I.ignored.length ? `, ${I.ignored.length} ignoré(s) (votant absent du match)` : ''}`)}
  ${line(!I.incoherent.length, I.incoherent.length ? `Buts incohérents : ${I.incoherent.map(id => esc(ms(id) ? ms(id).date : id)).join(', ')}` : 'Buts déclarés cohérents avec les scores')}
  ${line(true, I.incomplete.length ? `Participation incomplète (poids redistribués) : ${I.incomplete.map(id => esc(ms(id) ? ms(id).date : id)).join(', ')}` : 'Toutes les notations sont complètes')}
  </ul><p class="calc">Empreinte du calcul : <b>${I.fingerprint}</b><br><small>Identique à chaque recalcul tant que les données ne changent pas.</small></p>
  <div class="acts"><button class="btn volt" data-act="recompute">${icon('sync')}Recalculer cartes et statistiques</button></div>`;
}

function aLog(c) {
  return `<ul class="log">${c.S.log.slice(0, 80).map(l => `<li><span class="mute">${esc(new Date(l.t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</span> · ${esc(c.name(l.who))} — ${esc(l.msg)}</li>`).join('') || '<li>Journal vide.</li>'}</ul>`;
}

function aData(c) {
  return `<p class="hint">Export complet (joueurs, matchs, votes, réglages, journal) au format JSON. L’import remplace les données du club courant.</p>
  <div class="acts"><button class="btn" data-act="export">Télécharger le JSON</button><button class="btn" data-act="export-copy">Copier le JSON</button></div>
  <label class="btn file">Importer un fichier JSON<input type="file" accept="application/json,.json" data-act="import-file" hidden></label>
  <textarea id="imp" rows="3" placeholder="…ou colle ici un export JSON"></textarea><div class="acts"><button class="btn" data-act="import-paste">Importer le texte collé</button></div>
  <h4>Clubs</h4><p class="hint">Chaque club a ses propres données, séparées.</p>
  ${(c.clubs || []).map(k => `<div class="mem"><span>${esc(k.name)}</span>${k.id === c.S.club.id ? '<span class="badge ok">Actuel</span>' : `<button class="btn sm" data-act="switch-club" data-id="${esc(k.id)}">Ouvrir</button>`}</div>`).join('')}
  <form class="addp" data-form="new-club"><input name="name" placeholder="Nom d’un nouveau club" maxlength="40" required aria-label="Nom du nouveau club"><button class="btn">Créer</button></form>
  <h4>Démonstration</h4><div class="acts">${confirmBtn(c.ui, 'reset', 'Réinitialiser la démo')}</div><p class="hint">Remplace toutes les données du club courant par le jeu de démonstration (15 joueurs, 8 matchs).</p>`;
}

function pushPanel(c) {
  const st = c.push, me = c.auth && c.auth.player;
  const body = st === 'install' ? `<p class="hint">Installe d’abord l’app : dans Safari, touche <b>Partager</b> puis <b>Sur l’écran d’accueil</b>. Ouvre ensuite FIVE26 depuis son icône et reviens ici.</p>`
    : st === 'unsupported' ? '<p class="hint">Ce navigateur ne gère pas les notifications. Sur iPhone : ajoute l’app à l’écran d’accueil depuis Safari.</p>'
    : st === 'denied' ? '<p class="hint">Notifications bloquées sur ce téléphone. Réactive-les dans <b>Réglages › Notifications › FIVE26</b>.</p>'
    : !me ? '<p class="hint">Connecte-toi d’abord avec ton lien perso et ton code PIN pour recevoir tes notifications.</p>'
    : st === 'on' ? `<p class="hint">${icon('check')} Activées : convocations, ouverture des votes, résultats.</p><div class="acts row"><button class="btn sm" data-act="push-test">Envoyer un test</button><button class="btn ghost sm" data-act="push-off">Couper</button></div>`
    : `<p class="hint">Sois prévenu quand un five est lancé, quand les votes s’ouvrent et quand les cartes bougent.</p><button class="btn volt wide" data-act="push-on">Activer les notifications</button>`;
  return `<div class="panel"><h3 style="margin-bottom:6px">Notifications</h3>${body}</div>`;
}
