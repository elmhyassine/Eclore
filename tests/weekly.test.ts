import { describe, expect, it } from 'vitest';
import { buildQuestionnaire } from '../src/domain/questionnaire';
import { newProfile } from '../src/domain/types';
import { reviewWeeks, weeklyReview } from '../src/domain/weekly';
import { log, periodsFromLengths } from './helpers';

const profile = newProfile();
const WEEK = '2026-04-06'; // Monday
const SUNDAY = '2026-04-12';

describe('weekly review', () => {
  it('handles an empty week without inventing anything', () => {
    const r = weeklyReview(WEEK, [], { periods: [] }, profile, SUNDAY);
    expect(r.daysLogged).toBe(0);
    expect(r.symptoms).toEqual([]);
    expect(r.energy.avg).toBeUndefined();
    expect(r.narrative[0]).toMatch(/Aucune donnée/);
    expect(r.missingDates).toHaveLength(7);
  });

  it('counts logged days, symptoms, recurrence and egg-white mucus with weekday names', () => {
    const logs = [
      log('2026-04-06', { energy: 4, symptoms: { fatigue: 1 } }),
      log('2026-04-07', { energy: 3, mucus: 'eggwhite', symptoms: { fatigue: 2, pelvic_pain: 1 } }),
      log('2026-04-08', { energy: 2, mucus: 'eggwhite', symptoms: { fatigue: 2 } }),
      log('2026-04-09', { energy: 2, symptoms: { pelvic_pain: 2 } }),
      log('2026-04-10', { mood: 4 }),
      log('2026-04-12', { energy: 3 }),
    ];
    const r = weeklyReview(WEEK, logs, { periods: [] }, profile, SUNDAY);
    expect(r.daysLogged).toBe(6);
    expect(r.missingDates).toEqual(['2026-04-11']);
    expect(r.symptoms[0]).toMatchObject({ key: 'fatigue', days: 3, maxIntensity: 2 });
    expect(r.recurring.map((s) => s.key)).toEqual(['fatigue']);
    expect(r.fertility.eggwhiteDates).toEqual(['2026-04-07', '2026-04-08']);
    expect(r.narrative.join(' ')).toContain('6 jours sur 7');
    expect(r.narrative.join(' ')).toContain('mardi et mercredi');
    expect(r.narrative.join(' ')).toContain('douleurs pelviennes (à deux reprises)');
    expect(r.energy.avg).toBe(2.8);
    expect(r.narrative.join(' ')).toContain('2,8/5');
  });

  it('compares with the previous week only when both have enough data', () => {
    const prev = [log('2026-03-30', { energy: 4 }), log('2026-03-31', { energy: 5 })];
    const curr = [log('2026-04-06', { energy: 2 }), log('2026-04-07', { energy: 3 })];
    const r = weeklyReview(WEEK, [...prev, ...curr], { periods: [] }, profile, SUNDAY);
    expect(r.energy.delta).toBe(-2);
    expect(r.narrative.join(' ')).toMatch(/plus basse/);
    const r2 = weeklyReview(WEEK, [prev[0], ...curr], { periods: [] }, profile, SUNDAY);
    expect(r2.energy.delta).toBeUndefined();
  });

  it('detects new symptoms vs. the previous weeks and gone symptoms', () => {
    const logs = [log('2026-03-25', { symptoms: { headache: 1 } }), log('2026-04-01', { symptoms: { headache: 1 } }), log('2026-04-08', { symptoms: { nausea: 1 } })];
    const r = weeklyReview(WEEK, logs, { periods: [] }, profile, SUNDAY);
    expect(r.newSymptoms.map((s) => s.key)).toEqual(['nausea']);
    expect(r.goneSymptoms.map((s) => s.key)).toEqual(['headache']);
  });

  it('asks whether the period started when it is overdue', () => {
    const periods = periodsFromLengths('2026-01-05', [28, 28]); // last start 2026-03-02 → expected 2026-03-30
    const r = weeklyReview(WEEK, [log('2026-04-06', { energy: 3 })], { periods }, profile, SUNDAY);
    expect(r.followUps.some((f) => f.id === 'period-started')).toBe(true);
  });

  it('flags blood in stools for IBD without diagnosing', () => {
    const p = newProfile();
    p.medical.conditions.push({ id: 'c', name: 'RCH', code: 'ibd_uc' });
    const r = weeklyReview(WEEK, [log('2026-04-07', { digestive: { blood: true } })], { periods: [] }, p, SUNDAY);
    expect(r.watch.join(' ')).toMatch(/gastro-entérologue/);
    expect(r.watch.join(' ')).not.toMatch(/poussée|diagnostic/i);
  });

  it('is partial during the current week', () => {
    const r = weeklyReview(WEEK, [log('2026-04-06', { mood: 3 })], { periods: [] }, profile, '2026-04-08');
    expect(r.complete).toBe(false);
    expect(r.missingDates).toEqual(['2026-04-07', '2026-04-08']);
    expect(r.narrative[0]).toContain('1 jour sur 3');
  });

  it('lists weeks from the first data to today', () => {
    expect(reviewWeeks([log('2026-03-25')], [], '2026-04-08')).toEqual(['2026-04-06', '2026-03-30', '2026-03-23']);
  });
});

describe('contextual questionnaire', () => {
  const settings = { trackBBT: true, trackLH: true, showSexualActivity: true };
  const kinds = (ctx: Parameters<typeof buildQuestionnaire>[0]) => buildQuestionnaire(ctx).map((q) => q.kind);

  it('asks about mucus and LH in the fertile window', () => {
    const k = kinds({ mode: 'ttc', phase: 'fertile', ibd: false, settings });
    expect(k).toContain('mucus');
    expect(k).toContain('lh');
    expect(k).not.toContain('pregnancyTest');
  });

  it('suggests premenstrual symptoms and a pregnancy test when late', () => {
    const qs = buildQuestionnaire({ mode: 'ttc', phase: 'late', daysLate: 2, ibd: false, settings });
    expect(qs.map((q) => q.kind)).toContain('pregnancyTest');
    expect(qs.find((q) => q.kind === 'symptoms')!.suggested).toContain('breast_tenderness');
  });

  it('adds digestive follow-up for IBD and respects settings', () => {
    const k = kinds({ mode: 'ttc', phase: 'luteal', ibd: true, settings: { trackBBT: false, trackLH: false, showSexualActivity: false } });
    expect(k).toContain('digestive');
    expect(k).not.toContain('bbt');
    expect(k).not.toContain('intercourse');
  });

  it('switches to pregnancy questions', () => {
    const qs = buildQuestionnaire({ mode: 'pregnancy', pregnancyWeek: 8, ibd: false, settings });
    expect(qs.map((q) => q.kind)).not.toContain('mucus');
    expect(qs.find((q) => q.kind === 'symptoms')!.suggested).toContain('nausea');
  });
});
