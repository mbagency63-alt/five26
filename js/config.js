// FIVE26 — constantes et paramètres par défaut du moteur.
// Ce fichier est le seul endroit où vivent les réglages ; l'espace admin les surcharge par club.

export const STATS = ['ATT', 'DEF', 'TEC', 'COL', 'PHY'];
export const STAT_LABEL = { ATT: 'Attaque', DEF: 'Défense', TEC: 'Technique', COL: 'Collectif', PHY: 'Physique' };
export const TEAM = { A: 'Chasubles', B: 'T-shirts' };

export const AWARDS = {
  MVP: { label: 'MVP', desc: 'Meilleure note du match' },
  Sniper: { label: 'Sniper', desc: 'Meilleur buteur du match (2 buts minimum)' },
  Muraille: { label: 'Muraille', desc: 'Meilleur défenseur selon les observations (2 votants minimum)' },
  TOTW: { label: 'TOTW', desc: 'Équipe type de la semaine (5 meilleures notes)' },
  Croqueur: { label: 'Croqueur', desc: 'Le plus d’occasions gâchées selon les votes (2 votes minimum)' },
  Flop: { label: 'Flop', desc: 'Moins bonne note du match' },
};
export const AWARD_ORDER = ['MVP', 'Sniper', 'Muraille', 'TOTW', 'Croqueur', 'Flop'];

// Échelle de notation 1 → 10 : couleur + libellé.
export const SCALE = [null,
  { c: '#FF4F4F', t: '#fff', l: 'Très mauvaise' }, { c: '#FF5A52', t: '#fff', l: 'Très mauvaise' }, { c: '#FF6257', t: '#fff', l: 'Très mauvaise' },
  { c: '#FF9447', t: '#101113', l: 'Insuffisante' }, { c: '#FFB347', t: '#101113', l: 'Insuffisante' },
  { c: '#D9DAD3', t: '#101113', l: 'Correcte' }, { c: '#A6E35A', t: '#101113', l: 'Bonne' }, { c: '#C6FF35', t: '#101113', l: 'Très bonne' },
  { c: '#8C7CFF', t: '#fff', l: 'Excellente' }, { c: '#E8C15A', t: '#101113', l: 'Exceptionnelle' }];

export const DEFAULT_PARAMS = {
  // Pondération imposée (non modifiable dans l'interface)
  wTeam: 0.5, wOpp: 0.4, wSelf: 0.1,
  // Note générale
  ovrInit: 65, statInit: 65,
  targetMult: 9.9, targetOffset: 0,
  kMin: 0.12, kAmp: 0.28, kTau: 5,
  // Fiabilité des évaluateurs
  relObs: 3, relMin: 0.6, relMax: 1.2, relBase: 1.05, relRate: 0.3,
  relBiasTol: 0.75, relBiasW: 0.3, relNoiseTol: 1.6, relNoiseW: 0.25, relSelfTol: 1.5, relSelfW: 0.15,
  // Caractéristiques
  obsMin: 2, obsFull: 3, obsStep: 8, detFull: 3, goalStep: 1.2, croqMin: 2, croqStep: 3, trendMin: 5, trendStep: 2,
  // Récompenses
  awardMinVoters: 5, sniperMin: 2, murailleMin: 2, totwSize: 5,
};

// Préréglages proposés dans l'admin.
export const PRESETS = {
  cdc: { label: 'Cahier des charges', desc: 'Cible = note × 9,9', set: { targetMult: 9.9, targetOffset: 0 } },
  centre: { label: 'Centré sur 6/10', desc: 'Cible = 65 + (note − 6) × 8', set: { targetMult: 8, targetOffset: 17 } },
};

// Paramètres modifiables depuis l'admin.
export const PARAM_META = [
  { g: 'Note générale', k: 'targetMult', l: 'Multiplicateur de la note du match', step: 0.1, min: 1, max: 15 },
  { g: 'Note générale', k: 'targetOffset', l: 'Décalage ajouté à la cible', step: 1, min: -50, max: 50 },
  { g: 'Note générale', k: 'kMin', l: 'Facteur d’évolution minimal', step: 0.01, min: 0.01, max: 1 },
  { g: 'Note générale', k: 'kAmp', l: 'Bonus d’évolution des premiers matchs', step: 0.01, min: 0, max: 1 },
  { g: 'Note générale', k: 'kTau', l: 'Vitesse de stabilisation (matchs)', step: 0.5, min: 0.5, max: 30 },
  { g: 'Fiabilité', k: 'relObs', l: 'Période d’observation (votes)', step: 1, min: 0, max: 20 },
  { g: 'Fiabilité', k: 'relMin', l: 'Coefficient minimal', step: 0.05, min: 0.1, max: 1 },
  { g: 'Fiabilité', k: 'relMax', l: 'Coefficient maximal', step: 0.05, min: 1, max: 2 },
  { g: 'Fiabilité', k: 'relRate', l: 'Vitesse d’ajustement', step: 0.05, min: 0.05, max: 1 },
  { g: 'Fiabilité', k: 'relBiasTol', l: 'Tolérance de biais systématique (points)', step: 0.05, min: 0, max: 5 },
  { g: 'Fiabilité', k: 'relNoiseTol', l: 'Tolérance d’incohérence (points)', step: 0.1, min: 0, max: 5 },
  { g: 'Fiabilité', k: 'relSelfTol', l: 'Tolérance d’auto-surnotation (points)', step: 0.1, min: 0, max: 5 },
  { g: 'Caractéristiques', k: 'obsMin', l: 'Votants minimum pour bouger une caractéristique', step: 1, min: 1, max: 9 },
  { g: 'Caractéristiques', k: 'obsStep', l: 'Amplitude des observations', step: 0.5, min: 0, max: 30 },
  { g: 'Caractéristiques', k: 'goalStep', l: 'Points d’ATT par but', step: 0.1, min: 0, max: 10 },
  { g: 'Caractéristiques', k: 'croqStep', l: 'Malus ATT Croqueur', step: 0.5, min: 0, max: 20 },
  { g: 'Caractéristiques', k: 'trendStep', l: 'Amplitude des tendances (COL, DEF)', step: 0.5, min: 0, max: 10 },
  { g: 'Récompenses', k: 'awardMinVoters', l: 'Votants minimum pour MVP / Flop', step: 1, min: 1, max: 10 },
  { g: 'Récompenses', k: 'sniperMin', l: 'Buts minimum pour Sniper', step: 1, min: 1, max: 10 },
  { g: 'Récompenses', k: 'murailleMin', l: 'Observations DEF minimum pour Muraille', step: 1, min: 1, max: 9 },
];

export function tierOf(ovr) {
  const v = Math.round(ovr);
  return v >= 85 ? 'elite' : v >= 75 ? 'gold' : v >= 65 ? 'silver' : 'bronze';
}
export const TIER_LABEL = { bronze: 'Bronze', silver: 'Argent', gold: 'Or', elite: 'Or rare' };
