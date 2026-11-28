import type { ISODate } from './dates';

export type Mode = 'preconception' | 'ttc' | 'pregnancy' | 'postpartum';

export type Flow = 'spotting' | 'light' | 'medium' | 'heavy';
export type Mucus = 'dry' | 'sticky' | 'creamy' | 'watery' | 'eggwhite';
export type LHResult = 'negative' | 'faint' | 'positive';
export type PregnancyTestResult = 'negative' | 'faint' | 'positive';
/** 0 = absent, 1 = léger, 2 = modéré, 3 = intense */
export type Intensity = 0 | 1 | 2 | 3;

export const SYMPTOM_KEYS = [
  'fatigue',
  'nausea',
  'vomiting',
  'abdominal_pain',
  'cramps',
  'pelvic_pain',
  'ovulation_pain',
  'bloating',
  'constipation',
  'diarrhea',
  'headache',
  'breast_tenderness',
  'back_pain',
  'acne',
  'cravings',
  'irritability',
  'anxiety',
  'sleep_trouble',
] as const;
export type SymptomKey = (typeof SYMPTOM_KEYS)[number];

export interface DayLog {
  id: string; // = 'day:' + date
  date: ISODate;
  mood?: 1 | 2 | 3 | 4 | 5;
  energy?: 1 | 2 | 3 | 4 | 5;
  sleepQuality?: 1 | 2 | 3 | 4 | 5;
  sleepHours?: number;
  /** Bleeding outside a declared period (or within, for intensity). */
  flow?: Flow | 'none';
  mucus?: Mucus;
  /** Basal body temperature, °C */
  bbt?: number;
  lh?: LHResult;
  pregnancyTest?: PregnancyTestResult;
  intercourse?: boolean;
  libido?: 1 | 2 | 3;
  symptoms?: Partial<Record<SymptomKey, Intensity>>;
  activity?: { done: boolean; minutes?: number; kind?: string };
  /** Digestive follow-up, shown when an IBD is declared in the profile. */
  digestive?: { stools?: number; blood?: boolean; urgency?: boolean };
  note?: string;
  /** Answers to extra questions asked by the weekly review. */
  extra?: Record<string, string>;
  updatedAt: string;
}

export interface Period {
  id: string;
  start: ISODate;
  /** Last day of bleeding, inclusive. Undefined while ongoing. */
  end?: ISODate;
  /** Typical intensity / pain of this period. */
  intensity?: Exclude<Flow, 'spotting'>;
  pain?: Intensity;
  note?: string;
}

export interface Treatment {
  id: string;
  name: string;
  dosage?: string;
  frequency?: string;
  prescriber?: string;
  since?: ISODate;
  note?: string;
}

export interface Condition {
  id: string;
  name: string;
  status?: string;
  /** Known condition codes allow tailored content. */
  code?: 'ibd_uc' | 'ibd_crohn' | 'other';
  note?: string;
}

export interface MedicalProfile {
  conditions: Condition[];
  treatments: Treatment[];
  supplements: Treatment[];
  allergies: string;
  intolerances: string;
  surgicalHistory: string;
  gynecoHistory: string;
  notes: string;
}

export interface PregnancyInfo {
  positiveTestDate?: ISODate;
  lmp?: ISODate;
  conceptionDate?: ISODate;
  ultrasoundDate?: ISODate;
  /** Gestational age measured at the dating ultrasound, in days of amenorrhea. */
  ultrasoundGADays?: number;
  dueDateFromProfessional?: ISODate;
  confirmedAt: string;
  endedAt?: ISODate;
  birthDate?: ISODate;
}

export interface Settings {
  dailyReminder: boolean;
  reminderTime: string; // HH:MM
  weeklyReviewDay: number; // 0 = Sunday
  autoLockMinutes: number;
  showSexualActivity: boolean;
  trackBBT: boolean;
  trackLH: boolean;
}

export interface Profile {
  id: 'profile';
  firstName?: string;
  birthYear?: number;
  heightCm?: number;
  mode: Mode;
  goals: string[];
  contraceptionStopDate?: ISODate;
  contraceptionType?: string;
  usualCycleLength?: number;
  usualPeriodLength?: number;
  medical: MedicalProfile;
  pregnancy?: PregnancyInfo;
  pastPregnancies?: PregnancyInfo[];
  settings: Settings;
  onboardingDone: boolean;
  createdAt: string;
}

export interface WeeklyNote {
  id: string; // 'week:' + weekStart
  weekStart: ISODate;
  note: string;
  updatedAt: string;
}

export const DEFAULT_SETTINGS: Settings = {
  dailyReminder: false,
  reminderTime: '20:30',
  weeklyReviewDay: 0,
  autoLockMinutes: 5,
  showSexualActivity: true,
  trackBBT: true,
  trackLH: true,
};

export function emptyMedical(): MedicalProfile {
  return { conditions: [], treatments: [], supplements: [], allergies: '', intolerances: '', surgicalHistory: '', gynecoHistory: '', notes: '' };
}

export function newProfile(): Profile {
  return {
    id: 'profile',
    mode: 'ttc',
    goals: [],
    medical: emptyMedical(),
    settings: { ...DEFAULT_SETTINGS },
    onboardingDone: false,
    createdAt: new Date().toISOString(),
  };
}

export function hasIBD(p: Profile | undefined): boolean {
  return !!p?.medical.conditions.some((c) => c.code === 'ibd_uc' || c.code === 'ibd_crohn');
}
