import { addDays, diffDays, type ISODate } from './dates';
import type { PregnancyInfo } from './types';

/**
 * France: the expected term is set at 41 weeks of amenorrhea (SA), i.e. the
 * start of pregnancy (LMP + 14 days) + 9 months, roughly LMP + 287 days.
 * Internationally, 40 SA (LMP + 280 days) is used.
 */
export const TERM_DAYS_FR = 287;
export const TERM_DAYS_INTL = 280;

export type DatingBasis = 'professional' | 'ultrasound' | 'conception' | 'lmp' | 'positiveTest';

export interface PregnancyDating {
  basis: DatingBasis;
  /** Effective date of last menstrual period used for counting SA. */
  lmp: ISODate;
  dueDateFR: ISODate;
  dueDateIntl: ISODate;
  approximate: boolean;
}

export interface GestationalAge {
  totalDays: number;
  /** Completed weeks of amenorrhea (SA). */
  weeks: number;
  days: number;
  /** Current week number in progress ("en cours"), 1-based. */
  currentWeek: number;
  /** Weeks of pregnancy (SG) = SA − 2. */
  pregnancyWeeks: number;
  trimester: 1 | 2 | 3;
  daysToTerm: number;
  progress: number;
}

export const BASIS_LABELS: Record<DatingBasis, string> = {
  professional: 'Date fournie par ton professionnel de santé',
  ultrasound: 'Échographie de datation',
  conception: 'Date de conception',
  lmp: 'Date des dernières règles',
  positiveTest: 'Date du test positif (très approximatif)',
};

/**
 * Priority follows medical practice: a date given by the professional, then the
 * dating ultrasound (11–14 SA in France), then conception date, then LMP.
 */
export function datePregnancy(info: Partial<PregnancyInfo>, usualCycleLength?: number): PregnancyDating | undefined {
  let lmp: ISODate | undefined;
  let basis: DatingBasis | undefined;
  let approximate = false;
  if (info.dueDateFromProfessional) {
    lmp = addDays(info.dueDateFromProfessional, -TERM_DAYS_FR);
    basis = 'professional';
  } else if (info.ultrasoundDate && info.ultrasoundGADays) {
    lmp = addDays(info.ultrasoundDate, -info.ultrasoundGADays);
    basis = 'ultrasound';
  } else if (info.conceptionDate) {
    lmp = addDays(info.conceptionDate, -14);
    basis = 'conception';
  } else if (info.lmp) {
    // Adjust for long or short cycles (ovulation later or earlier than day 14).
    const adj = usualCycleLength && Math.abs(usualCycleLength - 28) >= 3 && usualCycleLength <= 45 ? usualCycleLength - 28 : 0;
    lmp = addDays(info.lmp, adj);
    basis = 'lmp';
    approximate = adj !== 0;
  } else if (info.positiveTestDate) {
    // A positive urine test is typically obtained around 4 to 5 SA.
    lmp = addDays(info.positiveTestDate, -30);
    basis = 'positiveTest';
    approximate = true;
  }
  if (!lmp || !basis) return undefined;
  return { basis, lmp, dueDateFR: addDays(lmp, TERM_DAYS_FR), dueDateIntl: addDays(lmp, TERM_DAYS_INTL), approximate };
}

export function gestationalAge(dating: PregnancyDating, date: ISODate): GestationalAge {
  const totalDays = diffDays(dating.lmp, date);
  const weeks = Math.floor(totalDays / 7);
  const days = totalDays - weeks * 7;
  const trimester: 1 | 2 | 3 = weeks < 15 ? 1 : weeks < 29 ? 2 : 3;
  return {
    totalDays,
    weeks,
    days,
    currentWeek: weeks + 1,
    pregnancyWeeks: Math.max(0, weeks - 2),
    trimester,
    daysToTerm: diffDays(date, dating.dueDateFR),
    progress: Math.max(0, Math.min(1, totalDays / TERM_DAYS_FR)),
  };
}

export function formatSA(ga: Pick<GestationalAge, 'weeks' | 'days'>): string {
  return `${ga.weeks} SA${ga.days ? ` + ${ga.days} j` : ''}`;
}
