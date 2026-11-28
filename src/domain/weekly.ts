import { buildCycles, predict, sortPeriods, type CycleContext } from './cycles';
import { addDays, diffDays, formatDayMonth, range, startOfWeek, weekdayName, type ISODate } from './dates';
import { SYMPTOM_LABELS } from './labels';
import { mean, round1 } from './stats';
import type { DayLog, Profile, SymptomKey } from './types';
import { hasIBD } from './types';

export interface SymptomSummary {
  key: SymptomKey;
  label: string;
  days: number;
  maxIntensity: number;
  meanIntensity: number;
  dates: ISODate[];
  previousDays: number;
}

export interface Metric {
  avg?: number;
  count: number;
  previousAvg?: number;
  previousCount: number;
  /** Only set when both weeks have at least 2 values. */
  delta?: number;
  series: (number | undefined)[];
}

export interface FollowUpQuestion {
  id: string;
  text: string;
  action?: { label: string; to: string };
}

export interface WeeklyReview {
  weekStart: ISODate;
  weekEnd: ISODate;
  complete: boolean;
  daysLogged: number;
  /** 7 for a past week, number of elapsed days for the current week. */
  daysElapsed: number;
  loggedDates: ISODate[];
  missingDates: ISODate[];
  mood: Metric;
  energy: Metric;
  sleep: Metric;
  sleepHours: Metric;
  symptoms: SymptomSummary[];
  recurring: SymptomSummary[];
  newSymptoms: SymptomSummary[];
  goneSymptoms: { key: SymptomKey; label: string; previousDays: number }[];
  fertility: {
    eggwhiteDates: ISODate[];
    fertileMucusDates: ISODate[];
    lhPositiveDates: ISODate[];
    lhTests: number;
    bbtCount: number;
    intercourseDates: ISODate[];
    intercourseInFertileWindow: number;
    ovulationThisWeek?: { date: ISODate; status: string };
  };
  events: string[];
  watch: string[];
  missingInfo: string[];
  followUps: FollowUpQuestion[];
  nextSteps: string[];
  narrative: string[];
}

function metric(curr: DayLog[], prev: DayLog[], days: ISODate[], pick: (l: DayLog) => number | undefined): Metric {
  const c = curr.map(pick).filter((x): x is number => typeof x === 'number');
  const p = prev.map(pick).filter((x): x is number => typeof x === 'number');
  const byDate = new Map(curr.map((l) => [l.date, pick(l)]));
  return {
    avg: c.length ? round1(mean(c)) : undefined,
    count: c.length,
    previousAvg: p.length ? round1(mean(p)) : undefined,
    previousCount: p.length,
    delta: c.length >= 2 && p.length >= 2 ? round1(mean(c) - mean(p)) : undefined,
    series: days.map((d) => byDate.get(d)),
  };
}

/** French decimal notation. */
export function fr(n: number | undefined): string {
  return n === undefined ? '—' : String(n).replace('.', ',');
}

function listDays(dates: ISODate[]): string {
  const names = dates.map((d) => weekdayName(d));
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ' et ' + names[names.length - 1];
}

function times(n: number): string {
  return n === 1 ? 'une fois' : n === 2 ? 'à deux reprises' : `${n} jours`;
}

export function weeklyReview(
  weekStartInput: ISODate,
  allLogs: DayLog[],
  ctx: Omit<CycleContext, 'logs'>,
  profile: Profile | undefined,
  todayDate: ISODate,
): WeeklyReview {
  const weekStart = startOfWeek(weekStartInput);
  const weekEnd = addDays(weekStart, 6);
  const days = range(weekStart, weekEnd);
  const prevStart = addDays(weekStart, -7);
  const historyStart = addDays(weekStart, -35);
  const logs = allLogs.filter((l) => l.date >= weekStart && l.date <= weekEnd).sort((a, b) => (a.date < b.date ? -1 : 1));
  const prevLogs = allLogs.filter((l) => l.date >= prevStart && l.date < weekStart);
  const history = allLogs.filter((l) => l.date >= historyStart && l.date < weekStart);
  const isMeaningful = (l: DayLog) =>
    l.mood !== undefined || l.energy !== undefined || l.sleepQuality !== undefined || l.flow !== undefined || l.mucus !== undefined || l.bbt !== undefined || l.lh !== undefined || l.pregnancyTest !== undefined || l.intercourse !== undefined || (l.symptoms && Object.keys(l.symptoms).length > 0) || !!l.note || l.activity !== undefined || l.digestive !== undefined;
  const loggedDates = logs.filter(isMeaningful).map((l) => l.date);
  const pastDays = days.filter((d) => d <= todayDate);
  const missingDates = pastDays.filter((d) => !loggedDates.includes(d));
  const complete = todayDate >= weekEnd;
  const showSex = profile?.settings.showSexualActivity ?? true;
  const ttc = !profile || profile.mode === 'ttc' || profile.mode === 'preconception';

  // symptoms
  const symptomMap = new Map<SymptomKey, SymptomSummary>();
  for (const l of logs) {
    for (const [k, v] of Object.entries(l.symptoms ?? {}) as [SymptomKey, number][]) {
      if (!v) continue;
      const s = symptomMap.get(k) ?? { key: k, label: SYMPTOM_LABELS[k], days: 0, maxIntensity: 0, meanIntensity: 0, dates: [], previousDays: 0 };
      s.days++;
      s.maxIntensity = Math.max(s.maxIntensity, v);
      s.meanIntensity += v;
      s.dates.push(l.date);
      symptomMap.set(k, s);
    }
  }
  const countIn = (ls: DayLog[], k: SymptomKey) => ls.filter((l) => (l.symptoms?.[k] ?? 0) > 0).length;
  const symptoms = [...symptomMap.values()]
    .map((s) => ({ ...s, meanIntensity: round1(s.meanIntensity / s.days), previousDays: countIn(prevLogs, s.key) }))
    .sort((a, b) => b.days - a.days || b.maxIntensity - a.maxIntensity);
  const recurring = symptoms.filter((s) => s.days >= 3);
  const newSymptoms = symptoms.filter((s) => countIn(history, s.key) === 0 && history.length > 0);
  const prevKeys = new Set(prevLogs.flatMap((l) => Object.entries(l.symptoms ?? {}).filter(([, v]) => v).map(([k]) => k as SymptomKey)));
  const goneSymptoms = [...prevKeys].filter((k) => !symptomMap.has(k)).map((k) => ({ key: k, label: SYMPTOM_LABELS[k], previousDays: countIn(prevLogs, k) }));

  // fertility
  const fullCtx: CycleContext = { ...ctx, logs: allLogs };
  const cycles = buildCycles(fullCtx);
  const eggwhiteDates = logs.filter((l) => l.mucus === 'eggwhite').map((l) => l.date);
  const fertileMucusDates = logs.filter((l) => l.mucus === 'eggwhite' || l.mucus === 'watery').map((l) => l.date);
  const lhPositiveDates = logs.filter((l) => l.lh === 'positive').map((l) => l.date);
  const intercourseDates = logs.filter((l) => l.intercourse).map((l) => l.date);
  const prediction = predict(fullCtx);
  let intercourseInFertileWindow = 0;
  if (prediction) {
    intercourseInFertileWindow = intercourseDates.filter((d) => d >= prediction.fertileStart && d <= prediction.fertileEnd).length;
  }
  const obs = cycles.map((c) => c.observedOvulation).find((o) => o && o.date >= weekStart && o.date <= weekEnd);

  // events
  const events: string[] = [];
  const periods = sortPeriods(ctx.periods);
  for (const p of periods) {
    if (p.start >= weekStart && p.start <= weekEnd) events.push(`Début des règles le ${weekdayName(p.start)} ${formatDayMonth(p.start)}.`);
    if (p.end && p.end >= weekStart && p.end <= weekEnd && p.end !== p.start) events.push(`Fin des règles le ${weekdayName(p.end)} ${formatDayMonth(p.end)}.`);
  }
  for (const l of logs) {
    if (l.pregnancyTest) events.push(`Test de grossesse ${l.pregnancyTest === 'positive' ? 'positif' : l.pregnancyTest === 'faint' ? 'avec une ligne très pâle' : 'négatif'} le ${weekdayName(l.date)}.`);
  }
  if (lhPositiveDates.length) events.push(`Test LH positif ${listDays(lhPositiveDates)}.`);
  if (obs) events.push(obs.status === 'confirmed' ? `Ovulation probable vers le ${formatDayMonth(obs.date)}, appuyée par un décalage de température.` : `Ovulation potentiellement détectée vers le ${formatDayMonth(obs.date)}.`);

  // things to watch (never diagnostic)
  const watch: string[] = [];
  const inPeriod = (d: ISODate) => periods.some((p) => d >= p.start && d <= (p.end ?? addDays(p.start, (prediction?.periodLength ?? 5) - 1)));
  const intermenstrual = logs.filter((l) => l.flow && l.flow !== 'none' && !inPeriod(l.date));
  if (profile?.mode === 'pregnancy' && logs.some((l) => l.flow && l.flow !== 'none')) {
    watch.push('Tu as signalé des saignements : pendant la grossesse, ils doivent être signalés à ta sage-femme ou ton médecin.');
  } else if (intermenstrual.length >= 2) {
    watch.push(`Saignements en dehors des règles ${times(intermenstrual.length)}. S’ils se répètent, parles-en à ton médecin ou ta sage-femme.`);
  }
  const intense = symptoms.filter((s) => s.maxIntensity === 3 && ['abdominal_pain', 'pelvic_pain', 'headache', 'cramps'].includes(s.key));
  for (const s of intense) watch.push(`${s.label} d’intensité forte signalée. Une douleur intense ou inhabituelle justifie un avis médical.`);
  if (profile && hasIBD(profile)) {
    const blood = logs.filter((l) => l.digestive?.blood);
    if (blood.length) watch.push(`Sang dans les selles signalé ${times(blood.length)} : à signaler à ton gastro-entérologue, en particulier dans le cadre de ta RCH.`);
    const stools = logs.map((l) => l.digestive?.stools).filter((x): x is number => typeof x === 'number');
    const prevStools = prevLogs.map((l) => l.digestive?.stools).filter((x): x is number => typeof x === 'number');
    if (stools.length >= 3 && prevStools.length >= 3 && mean(stools) - mean(prevStools) >= 2) {
      watch.push(`Nombre de selles plus élevé que la semaine précédente (${fr(round1(mean(stools)))}/jour contre ${fr(round1(mean(prevStools)))}). Si cela persiste, contacte ton équipe de suivi.`);
    }
  }

  // missing information
  const missingInfo: string[] = [];
  if (missingDates.length) missingInfo.push(`${missingDates.length} jour${missingDates.length > 1 ? 's' : ''} non renseigné${missingDates.length > 1 ? 's' : ''} (${listDays(missingDates)}).`);
  const followUps: FollowUpQuestion[] = [];
  const lastPeriod = periods.at(-1);
  if (prediction && ttc && todayDate > prediction.nextPeriod && lastPeriod && lastPeriod.start < prediction.nextPeriod) {
    missingInfo.push('Les règles attendues ne sont pas encore enregistrées.');
    followUps.push({ id: 'period-started', text: 'Tes règles ont-elles commencé ? Si oui, indique la date pour garder des prévisions justes.', action: { label: 'Enregistrer mes règles', to: '/calendrier?action=period' } });
  }
  if (prediction && ttc) {
    const windowDays = days.filter((d) => d >= prediction.fertileStart && d <= prediction.fertileEnd && d <= todayDate);
    if (windowDays.length >= 2) {
      const mucusLogged = logs.filter((l) => windowDays.includes(l.date) && l.mucus).length;
      if (!mucusLogged) {
        missingInfo.push('Aucune observation de glaire pendant la fenêtre fertile estimée.');
        followUps.push({ id: 'mucus', text: 'As-tu remarqué une glaire plus abondante ou étirable cette semaine ? Tu peux l’ajouter sur les jours concernés.', action: { label: 'Compléter le journal', to: `/suivi/jour/${windowDays[0]}` } });
      }
      if (profile?.settings.trackLH && !logs.some((l) => windowDays.includes(l.date) && l.lh)) {
        followUps.push({ id: 'lh', text: 'As-tu fait des tests d’ovulation pendant ta fenêtre fertile ?', action: { label: 'Ajouter un résultat', to: `/suivi/jour/${windowDays[0]}` } });
      }
    }
  }
  const unloggedRecent = missingDates.slice(-2);
  for (const d of unloggedRecent) {
    followUps.push({ id: 'day-' + d, text: `Comment te sentais-tu ${weekdayName(d)} ? Même une réponse rapide aide à garder un historique fidèle.`, action: { label: `Renseigner ${weekdayName(d)}`, to: `/suivi/jour/${d}` } });
  }
  if (profile?.settings.trackBBT && ttc) {
    const bbtCount = logs.filter((l) => l.bbt).length;
    if (bbtCount > 0 && bbtCount < pastDays.length - 1) missingInfo.push(`Température relevée ${bbtCount} jour${bbtCount > 1 ? 's' : ''} sur ${pastDays.length} : les décalages thermiques sont plus faciles à repérer avec des relevés quotidiens.`);
  }

  // next steps (for the coming days)
  const nextSteps: string[] = [];
  if (prediction && ttc) {
    const nextWeekStart = addDays(weekEnd, 1);
    const nextWeekEnd = addDays(weekEnd, 7);
    if (prediction.fertileEnd >= nextWeekStart && prediction.fertileStart <= nextWeekEnd) {
      nextSteps.push(`Ta fenêtre fertile estimée se situe entre le ${formatDayMonth(prediction.fertileStart)} et le ${formatDayMonth(prediction.fertileEnd)}. Observer la glaire et faire des tests LH peut aider à préciser l’ovulation.`);
    }
    if (prediction.nextPeriod >= nextWeekStart && prediction.nextPeriod <= nextWeekEnd) {
      nextSteps.push(`Tes prochaines règles sont estimées autour du ${formatDayMonth(prediction.nextPeriod)}. En cas de retard, un test de grossesse urinaire est fiable à partir de cette date.`);
    }
  }
  if (profile && hasIBD(profile) && ttc) nextSteps.push('Si ce n’est pas déjà fait, prévois une consultation préconceptionnelle avec ton gastro-entérologue et ton gynécologue ou ta sage-femme.');
  if (!nextSteps.length) nextSteps.push('Continue ton suivi quotidien : chaque jour renseigné affine les estimations.');

  // narrative: only facts that are present in the data
  const mood = metric(logs, prevLogs, days, (l) => l.mood);
  const energy = metric(logs, prevLogs, days, (l) => l.energy);
  const sleep = metric(logs, prevLogs, days, (l) => l.sleepQuality);
  const sleepHours = metric(logs, prevLogs, days, (l) => l.sleepHours);
  const narrative: string[] = [];
  const denom = complete ? 7 : pastDays.length;
  if (!loggedDates.length) {
    narrative.push(complete ? 'Aucune donnée n’a été renseignée cette semaine : il n’y a donc rien à analyser. Ce n’est pas grave, tu peux reprendre quand tu veux.' : 'Rien n’est encore renseigné cette semaine.');
  } else {
    narrative.push(`${complete ? 'Cette semaine' : 'Depuis lundi'}, tu as renseigné ${loggedDates.length} jour${loggedDates.length > 1 ? 's' : ''} sur ${denom}.`);
    if (energy.delta !== undefined && Math.abs(energy.delta) >= 0.5) {
      narrative.push(`Ton énergie moyenne était ${energy.delta < 0 ? 'plus basse' : 'plus haute'} que la semaine précédente (${fr(energy.avg)}/5 contre ${fr(energy.previousAvg)}/5).`);
    } else if (energy.avg !== undefined) {
      narrative.push(`Ton énergie moyenne était de ${fr(energy.avg)}/5${energy.count < 3 ? ` (sur ${energy.count} jour${energy.count > 1 ? 's' : ''} seulement)` : ''}.`);
    }
    if (sleep.avg !== undefined) narrative.push(`Ton sommeil a été noté ${fr(sleep.avg)}/5 en moyenne${sleepHours.avg !== undefined ? `, pour environ ${fr(sleepHours.avg)} h par nuit` : ''}.`);
    if (symptoms.length) {
      const top = symptoms.slice(0, 3).map((s) => `${s.label.toLowerCase()} (${times(s.days)})`);
      narrative.push(`Tu as signalé : ${top.join(', ')}${symptoms.length > 3 ? ` et ${symptoms.length - 3} autre${symptoms.length - 3 > 1 ? 's' : ''} symptôme${symptoms.length - 3 > 1 ? 's' : ''}` : ''}.`);
    } else {
      narrative.push('Aucun symptôme n’a été signalé.');
    }
    if (eggwhiteDates.length) narrative.push(`Tu as observé une glaire de type blanc d’œuf ${listDays(eggwhiteDates)}.`);
    if (lhPositiveDates.length) narrative.push(`Ton test LH était positif ${listDays(lhPositiveDates)}.`);
    if (newSymptoms.length) narrative.push(`Nouveau par rapport aux semaines précédentes : ${newSymptoms.map((s) => s.label.toLowerCase()).join(', ')}.`);
  }

  return {
    weekStart,
    weekEnd,
    complete,
    daysLogged: loggedDates.length,
    daysElapsed: denom,
    loggedDates,
    missingDates,
    mood,
    energy,
    sleep,
    sleepHours,
    symptoms,
    recurring,
    newSymptoms,
    goneSymptoms,
    fertility: {
      eggwhiteDates,
      fertileMucusDates,
      lhPositiveDates,
      lhTests: logs.filter((l) => l.lh).length,
      bbtCount: logs.filter((l) => l.bbt).length,
      intercourseDates: showSex ? intercourseDates : [],
      intercourseInFertileWindow: showSex ? intercourseInFertileWindow : 0,
      ovulationThisWeek: obs ? { date: obs.date, status: obs.status } : undefined,
    },
    events,
    watch,
    missingInfo,
    followUps: followUps.slice(0, 4),
    nextSteps,
    narrative,
  };
}

/** Weeks (Monday starts) from the first log or period until today, newest first. */
export function reviewWeeks(logs: DayLog[], periodsStarts: ISODate[], todayDate: ISODate, firstUse?: ISODate): ISODate[] {
  const dates = [...logs.map((l) => l.date), ...periodsStarts.filter((d) => diffDays(d, todayDate) <= 120)];
  if (firstUse) dates.push(firstUse);
  if (!dates.length) return [startOfWeek(todayDate)];
  const first = startOfWeek(dates.sort()[0]);
  const out: ISODate[] = [];
  for (let w = startOfWeek(todayDate); w >= first; w = addDays(w, -7)) out.push(w);
  return out;
}
