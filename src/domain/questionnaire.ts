import type { CyclePhase } from './cycles';
import type { Mode, Settings, SymptomKey } from './types';

export type QuestionKind =
  | 'mood'
  | 'energy'
  | 'sleep'
  | 'flow'
  | 'symptoms'
  | 'mucus'
  | 'bbt'
  | 'lh'
  | 'intercourse'
  | 'libido'
  | 'pregnancyTest'
  | 'digestive'
  | 'activity'
  | 'note';

export interface Question {
  kind: QuestionKind;
  title: string;
  help?: string;
  /** Symptoms suggested first for this context. */
  suggested?: SymptomKey[];
}

export interface QuestionContext {
  mode: Mode;
  phase?: CyclePhase;
  /** Days past estimated ovulation, when known. */
  dpo?: number;
  daysLate?: number;
  pregnancyWeek?: number; // weeks of amenorrhea (SA)
  ibd: boolean;
  settings: Pick<Settings, 'trackBBT' | 'trackLH' | 'showSexualActivity'>;
}

const BASE_SYMPTOMS: SymptomKey[] = ['fatigue', 'headache', 'bloating', 'abdominal_pain'];

function suggestedSymptoms(ctx: QuestionContext): SymptomKey[] {
  if (ctx.mode === 'pregnancy') {
    const w = ctx.pregnancyWeek ?? 0;
    if (w < 15) return ['nausea', 'vomiting', 'fatigue', 'breast_tenderness', 'bloating', 'constipation', 'cravings'];
    if (w < 29) return ['back_pain', 'constipation', 'headache', 'fatigue', 'sleep_trouble', 'abdominal_pain'];
    return ['back_pain', 'sleep_trouble', 'fatigue', 'pelvic_pain', 'headache', 'constipation', 'anxiety'];
  }
  if (ctx.mode === 'postpartum') return ['fatigue', 'pelvic_pain', 'breast_tenderness', 'anxiety', 'sleep_trouble', 'constipation'];
  switch (ctx.phase) {
    case 'menstruation':
      return ['cramps', 'fatigue', 'back_pain', 'headache', 'bloating', 'diarrhea'];
    case 'fertile':
    case 'ovulation':
      return ['ovulation_pain', 'pelvic_pain', 'bloating', 'breast_tenderness', 'fatigue'];
    case 'luteal':
      return ['breast_tenderness', 'bloating', 'fatigue', 'acne', 'cravings', 'constipation'];
    case 'premenstrual':
    case 'late':
      return ['breast_tenderness', 'cramps', 'irritability', 'fatigue', 'bloating', 'nausea', 'cravings'];
    default:
      return BASE_SYMPTOMS;
  }
}

/**
 * Builds today's questionnaire: a short core plus questions relevant to the
 * phase. Every question is optional.
 */
export function buildQuestionnaire(ctx: QuestionContext): Question[] {
  const q: Question[] = [];
  const ttc = ctx.mode === 'ttc' || ctx.mode === 'preconception';
  const fertileish = ctx.phase === 'fertile' || ctx.phase === 'ovulation' || (ctx.phase === 'follicular' && ttc);

  q.push({ kind: 'mood', title: 'Comment te sens-tu aujourd’hui ?' });
  q.push({ kind: 'energy', title: 'Quel est ton niveau d’énergie ?' });
  q.push({ kind: 'sleep', title: 'Comment as-tu dormi ?' });

  if (ttc && ctx.settings.trackBBT) {
    q.push({ kind: 'bbt', title: 'Température basale au réveil', help: 'À prendre avant de te lever, à la même heure, avec le même thermomètre.' });
  }

  if (ctx.mode === 'postpartum') {
    q.push({ kind: 'flow', title: 'Saignements (lochies) aujourd’hui ?' });
  } else if (ctx.mode === 'pregnancy') {
    q.push({ kind: 'flow', title: 'As-tu eu des saignements ?', help: 'Tout saignement pendant la grossesse mérite d’être signalé à ta sage-femme ou ton médecin.' });
  } else {
    const title = ctx.phase === 'menstruation' ? 'Comment sont tes saignements aujourd’hui ?' : ctx.phase === 'late' || ctx.phase === 'premenstrual' ? 'Tes règles sont-elles arrivées ?' : 'As-tu eu des saignements ?';
    q.push({ kind: 'flow', title });
  }

  if (ttc && fertileish) {
    q.push({ kind: 'mucus', title: 'As-tu remarqué une modification de tes pertes / glaire cervicale ?', help: 'La glaire « blanc d’œuf », transparente et étirable, accompagne souvent la période la plus fertile.' });
    if (ctx.settings.trackLH) q.push({ kind: 'lh', title: 'As-tu fait un test d’ovulation (LH) ?' });
    q.push({ kind: 'libido', title: 'Ta libido aujourd’hui' });
  } else if (ttc && ctx.phase !== 'menstruation') {
    q.push({ kind: 'mucus', title: 'Aspect de tes pertes vaginales', help: 'Facultatif : utile pour repérer l’évolution au fil du cycle.' });
  }

  if (ttc && ctx.settings.showSexualActivity && ctx.phase !== 'menstruation') {
    q.push({ kind: 'intercourse', title: 'Rapport aujourd’hui ?', help: 'Facultatif et privé : n’indique que ce que tu souhaites.' });
  }

  q.push({ kind: 'symptoms', title: ctx.mode === 'pregnancy' ? 'Symptômes de la semaine en cours' : ctx.phase === 'premenstrual' || ctx.phase === 'late' ? 'Symptômes prémenstruels ?' : ctx.phase === 'luteal' ? 'Symptômes de la seconde partie du cycle' : 'As-tu ressenti des symptômes ?', suggested: suggestedSymptoms(ctx) });

  if (ttc && ((ctx.daysLate ?? 0) >= 1 || (ctx.dpo ?? 0) >= 12)) {
    q.push({ kind: 'pregnancyTest', title: 'As-tu fait un test de grossesse ?', help: 'Un test urinaire est plus fiable à partir du jour des règles attendues.' });
  }

  if (ctx.ibd) {
    q.push({ kind: 'digestive', title: 'Suivi digestif', help: 'Pour suivre ta RCH au quotidien. Ces observations ne remplacent pas l’avis de ton gastro-entérologue.' });
  }

  q.push({ kind: 'activity', title: 'As-tu pratiqué une activité physique ?' });
  q.push({ kind: 'note', title: 'Souhaites-tu ajouter une observation personnelle ?' });
  return q;
}
