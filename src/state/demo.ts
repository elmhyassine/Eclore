import { addDays, diffDays, today, type ISODate } from '../domain/dates';
import type { DayLog, Intensity, Mucus, Period, Profile, SymptomKey } from '../domain/types';
import { newProfile } from '../domain/types';

/** Deterministic pseudo-random generator so the demo looks the same every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/**
 * Entirely fictitious data set, used only in demo mode (separate database,
 * permanent banner). Nothing here describes a real person.
 */
export function buildDemoData(now: ISODate = today()): { id: string }[] {
  const rand = rng(42);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const lengths = [29, 31, 28, 30, 32];
  const currentDay = 11; // the demo opens on day 11 of the current cycle
  const currentStart = addDays(now, -(currentDay - 1));
  const starts: ISODate[] = [currentStart];
  for (let i = lengths.length - 1; i >= 0; i--) starts.unshift(addDays(starts[0], -lengths[i]));

  const profile: Profile = {
    ...newProfile(),
    firstName: 'Camille (démo)',
    birthYear: 1994,
    mode: 'ttc',
    goals: ['conceive', 'understand', 'health'],
    contraceptionStopDate: addDays(starts[0], -20),
    contraceptionType: 'Pilule combinée',
    usualCycleLength: 30,
    usualPeriodLength: 5,
    onboardingDone: true,
    medical: {
      conditions: [{ id: 'cond:demo', name: 'Rectocolite hémorragique (fictif)', status: 'En rémission', code: 'ibd_uc' }],
      treatments: [{ id: 'trt:demo', name: 'Traitement de fond (exemple fictif)', frequency: 'Toutes les 8 semaines' }],
      supplements: [{ id: 'sup:demo', name: 'Acide folique', dosage: '0,4 mg', frequency: 'Quotidien' }],
      allergies: '',
      intolerances: '',
      surgicalHistory: '',
      gynecoHistory: '',
      notes: 'Profil de démonstration : toutes les données sont fictives.',
    },
  };
  profile.settings.dailyReminder = false;

  const periods: Period[] = starts.map((s, i) => ({ id: `period:demo${i}`, start: s, end: i === starts.length - 1 ? addDays(s, 4) : addDays(s, 4 + (i % 2)), intensity: 'medium', pain: (1 + (i % 2)) as Intensity }));

  const logs: DayLog[] = [];
  starts.forEach((start, ci) => {
    const len = ci < lengths.length ? lengths[ci] : 30;
    const ovDay = len - 13; // 1-based day index of ovulation (luteal phase of 14 days)
    for (let d = 1; d <= len; d++) {
      const date = addDays(start, d - 1);
      if (date > now) break;
      if (diffDays(date, now) > 75) continue; // ~2.5 months of daily logs
      if (rand() < 0.15 && date !== now) continue; // some days are not filled, like in real life
      const luteal = d > ovDay;
      const log: DayLog = { id: 'day:' + date, date, updatedAt: new Date().toISOString() };
      log.mood = (luteal && d > len - 4 ? pick([2, 3, 3, 4]) : pick([3, 4, 4, 5])) as DayLog['mood'];
      log.energy = (d <= 3 || (luteal && d > len - 5) ? pick([2, 2, 3]) : pick([3, 4, 4, 5])) as DayLog['energy'];
      log.sleepQuality = pick([3, 3, 4, 4, 5]) as DayLog['sleepQuality'];
      log.sleepHours = Math.round((6.5 + rand() * 1.8) * 2) / 2;
      const base = luteal ? 36.72 : 36.38;
      log.bbt = Math.round((base + (rand() - 0.5) * 0.16) * 100) / 100;
      if (d <= 5) log.flow = d <= 2 ? 'medium' : d === 5 ? 'spotting' : 'light';
      const mucus: Mucus | undefined = d <= 5 ? undefined : d < ovDay - 4 ? 'sticky' : d < ovDay - 1 ? 'creamy' : d <= ovDay ? (d === ovDay - 1 ? 'watery' : 'eggwhite') : d <= ovDay + 2 ? 'sticky' : 'dry';
      if (mucus && rand() < 0.85) log.mucus = mucus;
      if (d >= ovDay - 4 && d <= ovDay + 1) log.lh = d === ovDay - 1 ? 'positive' : d === ovDay - 2 ? 'faint' : 'negative';
      if ([ovDay - 3, ovDay - 1, ovDay + 1].includes(d) || rand() < 0.08) log.intercourse = true;
      const s: Partial<Record<SymptomKey, Intensity>> = {};
      if (d <= 2) s.cramps = pick([1, 2, 2]) as Intensity;
      if (d <= 3 && rand() < 0.5) s.fatigue = 2;
      if (d === ovDay && rand() < 0.6) s.ovulation_pain = 1;
      if (luteal && d > len - 6) {
        if (rand() < 0.7) s.breast_tenderness = pick([1, 2]) as Intensity;
        if (rand() < 0.5) s.bloating = pick([1, 2]) as Intensity;
        if (rand() < 0.4) s.fatigue = 2;
      }
      if (rand() < 0.08) s.headache = 1;
      if (Object.keys(s).length) log.symptoms = s;
      log.digestive = { stools: pick([1, 1, 2, 2, 3]), blood: false };
      if (rand() < 0.5) log.activity = { done: true, minutes: pick([20, 30, 45]), kind: pick(['Marche', 'Yoga', 'Natation']) };
      if (d === ovDay) log.note = 'Note fictive : légère douleur côté droit.';
      logs.push(log);
    }
  });

  return [profile, ...periods, ...logs];
}
