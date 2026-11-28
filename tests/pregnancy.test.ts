import { describe, expect, it } from 'vitest';
import { datePregnancy, gestationalAge } from '../src/domain/pregnancy';

describe('pregnancy dating', () => {
  it('uses LMP + 287 days for the French term and LMP + 280 for 40 SA', () => {
    const d = datePregnancy({ lmp: '2026-01-01' })!;
    expect(d.basis).toBe('lmp');
    expect(d.dueDateFR).toBe('2026-10-15');
    expect(d.dueDateIntl).toBe('2026-10-08');
  });

  it('prefers professional date, then ultrasound, then conception, then LMP', () => {
    const all = { lmp: '2026-01-01', conceptionDate: '2026-01-18', ultrasoundDate: '2026-03-29', ultrasoundGADays: 12 * 7 + 3, dueDateFromProfessional: '2026-10-20' };
    expect(datePregnancy(all)!.basis).toBe('professional');
    expect(datePregnancy({ ...all, dueDateFromProfessional: undefined })!.basis).toBe('ultrasound');
    expect(datePregnancy({ ...all, dueDateFromProfessional: undefined })!.lmp).toBe('2026-01-01');
    expect(datePregnancy({ lmp: '2026-01-01', conceptionDate: '2026-01-18' })!.lmp).toBe('2026-01-04');
  });

  it('adjusts LMP dating for long cycles', () => {
    const d = datePregnancy({ lmp: '2026-01-01' }, 33)!;
    expect(d.lmp).toBe('2026-01-06');
    expect(d.approximate).toBe(true);
  });

  it('returns nothing without any date', () => {
    expect(datePregnancy({})).toBeUndefined();
  });

  it('computes SA, trimester and days to term', () => {
    const d = datePregnancy({ lmp: '2026-01-01' })!;
    const ga = gestationalAge(d, '2026-02-20');
    expect(ga.weeks).toBe(7);
    expect(ga.days).toBe(1);
    expect(ga.currentWeek).toBe(8);
    expect(ga.pregnancyWeeks).toBe(5);
    expect(ga.trimester).toBe(1);
    expect(gestationalAge(d, '2026-04-20').trimester).toBe(2);
    expect(gestationalAge(d, '2026-07-30').trimester).toBe(3);
    expect(gestationalAge(d, '2026-10-15').daysToTerm).toBe(0);
  });
});

import { prenatalSchedule } from '../src/domain/prenatal';
describe('French prenatal schedule', () => {
  it('places the three ultrasounds at the right SA and marks statuses', () => {
    const d = datePregnancy({ lmp: '2026-01-01' })!;
    const s = prenatalSchedule(d, '2026-03-30'); // 12 SA + 4
    const e1 = s.find((e) => e.id === 'e1')!;
    expect(e1.from).toBe('2026-03-19');
    expect(e1.to).toBe('2026-04-08');
    expect(e1.status).toBe('current');
    expect(s.find((e) => e.id === 'e2')!.status).toBe('upcoming');
    expect(s.find((e) => e.id === 'terme')!.from).toBe(d.dueDateFR);
  });
});
