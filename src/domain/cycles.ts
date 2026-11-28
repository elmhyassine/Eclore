import { addDays, diffDays, type ISODate } from './dates';
import { clamp, mean, median, round1, sd } from './stats';
import type { DayLog, Period } from './types';

/** Lengths outside this range are kept in history but excluded from statistics. */
export const PLAUSIBLE_CYCLE = { min: 15, max: 90 } as const;
export const DEFAULT_CYCLE_LENGTH = 28;
export const DEFAULT_LUTEAL_LENGTH = 14;
export const DEFAULT_PERIOD_LENGTH = 5;
/** Days of fertility before ovulation (sperm survival) and after (oocyte). */
export const FERTILE_BEFORE = 5;
export const FERTILE_AFTER = 1;

export type OvulationStatus = 'estimated' | 'detected' | 'confirmed';
export type OvulationSignal = 'lh' | 'bbt' | 'mucus';

export interface OvulationObservation {
  date: ISODate;
  status: Exclude<OvulationStatus, 'estimated'>;
  signals: OvulationSignal[];
  lhDate?: ISODate;
  thermalShiftDate?: ISODate;
  coverline?: number;
  mucusPeakDate?: ISODate;
}

export interface Cycle {
  index: number;
  start: ISODate;
  /** Day before the next period; undefined for the current cycle. */
  end?: ISODate;
  length?: number;
  periodLength?: number;
  complete: boolean;
  /** Excluded from statistics because implausibly short or long. */
  outlier: boolean;
  observedOvulation?: OvulationObservation;
  lutealLength?: number;
}

export interface CycleStats {
  count: number;
  mean?: number;
  median?: number;
  sd?: number;
  min?: number;
  max?: number;
  variation?: number;
  /** null when fewer than 3 cycles: regularity cannot be judged. */
  regular: boolean | null;
  periodLengthMean?: number;
  lutealMean?: number;
  lutealCount: number;
}

export type Confidence = 'low' | 'medium' | 'high';
export type PredictionBasis = 'history' | 'declared' | 'default';

export interface Prediction {
  cycleStart: ISODate;
  basis: PredictionBasis;
  cyclesUsed: number;
  confidence: Confidence;
  cycleLength: number;
  lutealLength: number;
  lutealPersonalized: boolean;
  nextPeriod: ISODate;
  nextPeriodRange: [ISODate, ISODate];
  ovulation: ISODate;
  ovulationRange: [ISODate, ISODate];
  ovulationStatus: OvulationStatus;
  fertileStart: ISODate;
  fertileEnd: ISODate;
  /** Set when the current cycle already has an observed ovulation. */
  observed?: OvulationObservation;
  periodLength: number;
}

export interface CycleContext {
  periods: Period[];
  logs: DayLog[];
  usualCycleLength?: number;
  usualPeriodLength?: number;
}

export function sortPeriods(periods: Period[]): Period[] {
  const seen = new Set<string>();
  return [...periods]
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
    .filter((p) => (seen.has(p.start) ? false : (seen.add(p.start), true)));
}

function logsBetween(logs: DayLog[], start: ISODate, end?: ISODate): DayLog[] {
  return logs
    .filter((l) => l.date >= start && (end === undefined || l.date <= end))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

/**
 * Thermal shift ("3 over 6" rule): three consecutive readings above the
 * highest of the six previous readings, the third at least 0.2 °C above it
 * (or, failing that, a fourth reading above the coverline).
 * Returns the date of the first high reading.
 */
export function detectThermalShift(logs: DayLog[]): { date: ISODate; coverline: number } | undefined {
  const temps = logs.filter((l) => typeof l.bbt === 'number' && l.bbt > 34 && l.bbt < 39).map((l) => ({ date: l.date, t: l.bbt as number }));
  for (let i = 6; i + 2 < temps.length; i++) {
    const coverline = Math.max(...temps.slice(i - 6, i).map((x) => x.t));
    const [a, b, c] = [temps[i], temps[i + 1], temps[i + 2]];
    // readings must be reasonably consecutive (a few missing days are tolerated)
    if (diffDays(temps[i - 6].date, a.date) > 12 || diffDays(a.date, c.date) > 4) continue;
    if (a.t > coverline && b.t > coverline && c.t > coverline) {
      if (c.t >= coverline + 0.2 - 1e-6) return { date: a.date, coverline };
      // Exception rule of the symptothermal method: if the 3rd reading is not
      // 0.2 °C higher, a 4th reading above the coverline is required.
      const d = temps[i + 3];
      if (d && d.t > coverline && diffDays(c.date, d.date) <= 2) return { date: a.date, coverline };
    }
  }
  return undefined;
}

/** First positive LH test of the period considered. */
export function firstPositiveLH(logs: DayLog[]): ISODate | undefined {
  return logs.find((l) => l.lh === 'positive')?.date;
}

/** Last day of fertile-quality mucus (watery / egg white) followed by a drier day or the end of data. */
export function mucusPeak(logs: DayLog[]): ISODate | undefined {
  const withMucus = logs.filter((l) => l.mucus);
  let peak: ISODate | undefined;
  for (let i = 0; i < withMucus.length; i++) {
    const fertile = withMucus[i].mucus === 'eggwhite' || withMucus[i].mucus === 'watery';
    const next = withMucus[i + 1];
    if (fertile && next && next.mucus !== 'eggwhite' && next.mucus !== 'watery' && diffDays(withMucus[i].date, next.date) <= 3) {
      peak = withMucus[i].date;
      break;
    }
  }
  return peak;
}

/** Combine observations of one cycle into a single, explicitly qualified ovulation estimate. */
export function observeOvulation(cycleLogs: DayLog[]): OvulationObservation | undefined {
  const lhDate = firstPositiveLH(cycleLogs);
  const shift = detectThermalShift(cycleLogs);
  const peak = mucusPeak(cycleLogs);
  const signals: OvulationSignal[] = [];
  if (lhDate) signals.push('lh');
  if (shift) signals.push('bbt');
  if (peak) signals.push('mucus');
  if (!signals.length) return undefined;

  let date: ISODate;
  if (shift) {
    // Ovulation usually happens the day before the first high temperature.
    const fromShift = addDays(shift.date, -1);
    date = lhDate && diffDays(lhDate, shift.date) >= 0 && diffDays(lhDate, shift.date) <= 4 ? addDays(lhDate, 1) : fromShift;
  } else if (lhDate) {
    // Ovulation typically occurs 24 to 36 h after the LH surge is detected.
    date = addDays(lhDate, 1);
  } else {
    date = peak as ISODate;
  }
  return {
    date,
    status: shift ? 'confirmed' : 'detected',
    signals,
    lhDate,
    thermalShiftDate: shift?.date,
    coverline: shift?.coverline,
    mucusPeakDate: peak,
  };
}

export function buildCycles(ctx: Pick<CycleContext, 'periods' | 'logs'>): Cycle[] {
  const periods = sortPeriods(ctx.periods);
  return periods.map((p, i) => {
    const next = periods[i + 1];
    const end = next ? addDays(next.start, -1) : undefined;
    const length = next ? diffDays(p.start, next.start) : undefined;
    const periodLength = p.end ? diffDays(p.start, p.end) + 1 : undefined;
    const observedOvulation = observeOvulation(logsBetween(ctx.logs, p.start, end));
    let lutealLength: number | undefined;
    if (next && observedOvulation) {
      const l = diffDays(observedOvulation.date, next.start);
      if (l >= 8 && l <= 18) lutealLength = l;
    }
    return {
      index: i,
      start: p.start,
      end,
      length,
      periodLength,
      complete: !!next,
      outlier: length !== undefined && (length < PLAUSIBLE_CYCLE.min || length > PLAUSIBLE_CYCLE.max),
      observedOvulation,
      lutealLength,
    };
  });
}

export function computeStats(cycles: Cycle[], maxCycles = 12): CycleStats {
  const valid = cycles.filter((c) => c.complete && !c.outlier).slice(-maxCycles);
  const lengths = valid.map((c) => c.length as number);
  const periodLengths = cycles.map((c) => c.periodLength).filter((x): x is number => !!x && x <= 15);
  const luteals = cycles.map((c) => c.lutealLength).filter((x): x is number => x !== undefined);
  const base: CycleStats = {
    count: lengths.length,
    regular: null,
    periodLengthMean: periodLengths.length ? round1(mean(periodLengths)) : undefined,
    lutealMean: luteals.length ? round1(mean(luteals)) : undefined,
    lutealCount: luteals.length,
  };
  if (!lengths.length) return base;
  const min = Math.min(...lengths);
  const max = Math.max(...lengths);
  return {
    ...base,
    mean: round1(mean(lengths)),
    median: median(lengths),
    sd: lengths.length >= 2 ? round1(sd(lengths)) : undefined,
    min,
    max,
    variation: max - min,
    // Variation of up to 7 days between shortest and longest cycle is commonly considered regular.
    regular: lengths.length >= 3 ? max - min <= 7 : null,
  };
}

/**
 * Prediction for the current (last started) cycle. Returns undefined when no
 * period start is known: nothing can be estimated honestly.
 */
export function predict(ctx: CycleContext): Prediction | undefined {
  const cycles = buildCycles(ctx);
  const current = cycles[cycles.length - 1];
  if (!current) return undefined;
  const recent = cycles.filter((c) => c.complete && !c.outlier).slice(-6);
  const lengths = recent.map((c) => c.length as number);
  const stats = computeStats(cycles);

  let basis: PredictionBasis;
  let cycleLength: number;
  let margin: number;
  let confidence: Confidence = 'low';
  const declared = ctx.usualCycleLength && ctx.usualCycleLength >= 18 && ctx.usualCycleLength <= 60 ? ctx.usualCycleLength : undefined;

  if (lengths.length >= 3) {
    basis = 'history';
    cycleLength = Math.round(median(lengths));
    const s = sd(lengths);
    margin = clamp(Math.round(s), 1, 7);
    if (lengths.length >= 6 && s <= 2) confidence = 'high';
    else if (s <= 3 || (lengths.length >= 6 && s <= 4)) confidence = 'medium';
  } else if (lengths.length > 0) {
    basis = 'history';
    const pool = declared ? [...lengths, declared] : lengths;
    cycleLength = Math.round(mean(pool));
    margin = 3;
  } else if (declared) {
    basis = 'declared';
    cycleLength = declared;
    margin = 3;
  } else {
    basis = 'default';
    cycleLength = DEFAULT_CYCLE_LENGTH;
    margin = 5;
  }

  const lutealPersonalized = stats.lutealCount >= 2 && stats.lutealMean !== undefined;
  const lutealLength = lutealPersonalized ? clamp(Math.round(stats.lutealMean as number), 10, 16) : DEFAULT_LUTEAL_LENGTH;
  const periodLength = stats.periodLengthMean ? Math.round(stats.periodLengthMean) : ctx.usualPeriodLength ?? DEFAULT_PERIOD_LENGTH;

  const start = current.start;
  const minLen = lengths.length >= 3 ? Math.min(...lengths) : cycleLength - margin;
  const maxLen = lengths.length >= 3 ? Math.max(...lengths) : cycleLength + margin;

  let ovulation = addDays(start, cycleLength - lutealLength);
  let ovulationRange: [ISODate, ISODate] = [addDays(start, Math.max(minLen - lutealLength, 6)), addDays(start, maxLen - lutealLength)];
  let fertileStart = addDays(start, Math.max(minLen - lutealLength - FERTILE_BEFORE, 0));
  let fertileEnd = addDays(start, maxLen - lutealLength + FERTILE_AFTER);
  let nextPeriod = addDays(start, cycleLength);
  let nextPeriodRange: [ISODate, ISODate] = [addDays(start, minLen), addDays(start, maxLen)];
  let ovulationStatus: OvulationStatus = 'estimated';

  const observed = current.observedOvulation;
  if (observed) {
    // The luteal phase is the most stable part of the cycle: anchor on the observation.
    ovulation = observed.date;
    ovulationStatus = observed.status;
    ovulationRange = [addDays(observed.date, -1), addDays(observed.date, 1)];
    fertileStart = addDays(observed.date, -FERTILE_BEFORE);
    fertileEnd = addDays(observed.date, FERTILE_AFTER);
    nextPeriod = addDays(observed.date, lutealLength);
    nextPeriodRange = [addDays(observed.date, lutealLength - 2), addDays(observed.date, lutealLength + 2)];
  }
  if (fertileStart < start) fertileStart = start;

  return {
    cycleStart: start,
    basis,
    cyclesUsed: lengths.length,
    confidence,
    cycleLength,
    lutealLength,
    lutealPersonalized,
    nextPeriod,
    nextPeriodRange,
    ovulation,
    ovulationRange,
    ovulationStatus,
    fertileStart,
    fertileEnd,
    observed,
    periodLength,
  };
}

export type CyclePhase = 'menstruation' | 'follicular' | 'fertile' | 'ovulation' | 'luteal' | 'premenstrual' | 'late';

export interface CycleStatus {
  cycleDay: number;
  phase: CyclePhase;
  daysUntilNextPeriod: number;
  daysLate: number;
  prediction: Prediction;
}

export function cycleStatus(ctx: CycleContext, date: ISODate): CycleStatus | undefined {
  const prediction = predict(ctx);
  if (!prediction || date < prediction.cycleStart) return undefined;
  const sorted = sortPeriods(ctx.periods);
  const currentPeriod = sorted[sorted.length - 1];
  const cycleDay = diffDays(prediction.cycleStart, date) + 1;
  const daysUntilNextPeriod = diffDays(date, prediction.nextPeriod);
  const periodEnd = currentPeriod.end ?? addDays(currentPeriod.start, prediction.periodLength - 1);
  let phase: CyclePhase;
  if (date <= periodEnd) phase = 'menstruation';
  else if (daysUntilNextPeriod <= 0) phase = 'late';
  else if (date === prediction.ovulation) phase = 'ovulation';
  else if (date >= prediction.fertileStart && date <= prediction.fertileEnd) phase = 'fertile';
  else if (date < prediction.fertileStart) phase = 'follicular';
  else if (daysUntilNextPeriod <= 5) phase = 'premenstrual';
  else phase = 'luteal';
  return { cycleDay, phase, daysUntilNextPeriod, daysLate: Math.max(0, -daysUntilNextPeriod), prediction };
}

export const PHASE_LABELS: Record<CyclePhase, string> = {
  menstruation: 'Règles',
  follicular: 'Phase folliculaire',
  fertile: 'Fenêtre fertile estimée',
  ovulation: 'Ovulation estimée',
  luteal: 'Phase lutéale',
  premenstrual: 'Phase prémenstruelle',
  late: 'Règles attendues',
};

export const OVULATION_LABELS: Record<OvulationStatus, string> = {
  estimated: 'Estimée par calcul',
  detected: 'Potentiellement détectée',
  confirmed: 'Confirmée par vos observations',
};

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  low: 'Approximative',
  medium: 'Modérée',
  high: 'Bonne',
};

export type DayKind = {
  period: boolean;
  predictedPeriod: boolean;
  fertile: false | 'past' | 'predicted';
  ovulation?: OvulationStatus | 'past-estimated';
};

/**
 * Classify each day of a date range for the calendar. Past cycles use actual
 * periods and a retrospective estimate (next start − luteal length); the
 * current cycle uses the prediction; two further cycles are projected.
 */
export function classifyDays(ctx: CycleContext, from: ISODate, to: ISODate, todayDate?: ISODate): Map<ISODate, DayKind> {
  const out = new Map<ISODate, DayKind>();
  const get = (d: ISODate): DayKind => {
    let k = out.get(d);
    if (!k) {
      k = { period: false, predictedPeriod: false, fertile: false };
      out.set(d, k);
    }
    return k;
  };
  const inRange = (d: ISODate) => d >= from && d <= to;
  const mark = (a: ISODate, b: ISODate, fn: (k: DayKind) => void) => {
    const s = a < from ? from : a;
    const e = b > to ? to : b;
    for (let d = s; d <= e; d = addDays(d, 1)) fn(get(d));
  };

  const cycles = buildCycles(ctx);
  const prediction = predict(ctx);
  const luteal = prediction?.lutealLength ?? DEFAULT_LUTEAL_LENGTH;
  const periodLength = prediction?.periodLength ?? DEFAULT_PERIOD_LENGTH;

  const sorted = sortPeriods(ctx.periods);
  sorted.forEach((p, i) => {
    // An ongoing period without an end date is drawn up to the typical length (but not beyond the next start).
    let end = p.end ?? addDays(p.start, periodLength - 1);
    const next = sorted[i + 1];
    if (next && end >= next.start) end = addDays(next.start, -1);
    if (!p.end && todayDate && end > todayDate) {
      mark(p.start, todayDate, (k) => (k.period = true));
      mark(addDays(todayDate, 1), end, (k) => (k.predictedPeriod = true));
    } else {
      mark(p.start, end, (k) => (k.period = true));
    }
  });

  for (const c of cycles) {
    if (!c.complete || c.outlier) continue;
    const nextStart = addDays(c.end as ISODate, 1);
    const ov = c.observedOvulation?.date ?? addDays(nextStart, -luteal);
    mark(addDays(ov, -FERTILE_BEFORE), addDays(ov, FERTILE_AFTER), (k) => {
      if (!k.period) k.fertile = 'past';
    });
    if (inRange(ov)) get(ov).ovulation = c.observedOvulation?.status ?? 'past-estimated';
  }

  if (prediction) {
    mark(prediction.fertileStart, prediction.fertileEnd, (k) => {
      if (!k.period) k.fertile = 'predicted';
    });
    if (inRange(prediction.ovulation)) get(prediction.ovulation).ovulation = prediction.ovulationStatus;
    // projections: next period and two further cycles
    const len = prediction.cycleLength;
    let s = prediction.nextPeriod;
    for (let i = 0; i < 3; i++) {
      mark(s, addDays(s, periodLength - 1), (k) => {
        if (!k.period) k.predictedPeriod = true;
      });
      if (i < 2) {
        const ovNext = addDays(s, len - luteal);
        mark(addDays(ovNext, -FERTILE_BEFORE), addDays(ovNext, FERTILE_AFTER), (k) => {
          if (!k.period && !k.fertile) k.fertile = 'predicted';
        });
        if (inRange(ovNext) && !get(ovNext).ovulation) get(ovNext).ovulation = 'estimated';
      }
      s = addDays(s, len);
    }
  }
  return out;
}
