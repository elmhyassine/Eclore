import type { Flow, LHResult, Mucus, PregnancyTestResult, SymptomKey } from './types';

export const SYMPTOM_LABELS: Record<SymptomKey, string> = {
  fatigue: 'Fatigue',
  nausea: 'Nausées',
  vomiting: 'Vomissements',
  abdominal_pain: 'Douleurs abdominales',
  cramps: 'Crampes / douleurs de règles',
  pelvic_pain: 'Douleurs pelviennes',
  ovulation_pain: 'Douleur d’ovulation',
  bloating: 'Ballonnements',
  constipation: 'Constipation',
  diarrhea: 'Diarrhée',
  headache: 'Maux de tête',
  breast_tenderness: 'Seins sensibles',
  back_pain: 'Mal de dos',
  acne: 'Peau / acné',
  cravings: 'Envies alimentaires',
  irritability: 'Irritabilité',
  anxiety: 'Anxiété',
  sleep_trouble: 'Troubles du sommeil',
};

export const FLOW_LABELS: Record<Flow | 'none', string> = {
  none: 'Aucun',
  spotting: 'Spotting (quelques traces)',
  light: 'Léger',
  medium: 'Moyen',
  heavy: 'Abondant',
};

export const MUCUS_LABELS: Record<Mucus, string> = {
  dry: 'Sèche / rien',
  sticky: 'Collante, épaisse',
  creamy: 'Crémeuse, laiteuse',
  watery: 'Aqueuse, humide',
  eggwhite: 'Blanc d’œuf, étirable',
};

export const LH_LABELS: Record<LHResult, string> = {
  negative: 'Négatif',
  faint: 'Ligne pâle (non concluant)',
  positive: 'Positif (pic de LH)',
};

export const PREG_TEST_LABELS: Record<PregnancyTestResult, string> = {
  negative: 'Négatif',
  faint: 'Ligne très pâle',
  positive: 'Positif',
};

export const INTENSITY_LABELS = ['Absent', 'Léger', 'Modéré', 'Intense'] as const;
export const MOOD_EMOJI = ['😣', '😕', '😐', '🙂', '😊'] as const;
export const MOOD_LABELS = ['Difficile', 'Morose', 'Neutre', 'Bien', 'Très bien'] as const;
export const ENERGY_LABELS = ['Épuisée', 'Fatiguée', 'Moyenne', 'En forme', 'Pleine d’énergie'] as const;
export const SLEEP_LABELS = ['Très mauvais', 'Mauvais', 'Moyen', 'Bon', 'Excellent'] as const;
export const LIBIDO_LABELS = ['Faible', 'Normale', 'Élevée'] as const;
