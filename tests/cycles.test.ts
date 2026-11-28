import { describe, expect, it } from 'vitest';
import { addDays, diffDays } from '../src/domain/dates';
import { buildCycles, classifyDays, computeStats, cycleStatus, detectThermalShift, observeOvulation, predict } from '../src/domain/cycles';
import { log, periodsFromLengths } from './helpers';

describe('dates', () => {
  it('handles DST and month boundaries', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 3)).toBe('2026-10-27');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(diffDays('2025-12-25', '2026-01-08')).toBe(14);
  });
});

describe('cycles and statistics', () => {
  it('computes lengths, mean, variation and regularity', () => {
    const periods = periodsFromLengths('2026-01-01', [28, 30, 27, 29]);
    const cycles = buildCycles({ periods, logs: [] });
    expect(cycles.map((c) => c.length)).toEqual([28, 30, 27, 29, undefined]);
    expect(cycles.at(-1)?.complete).toBe(false);
    const stats = computeStats(cycles);
    expect(stats.count).toBe(4);
    expect(stats.mean).toBe(28.5);
    expect(stats.min).toBe(27);
    expect(stats.max).toBe(30);
    expect(stats.variation).toBe(3);
    expect(stats.regular).toBe(true);
    expect(stats.periodLengthMean).toBe(5);
  });

  it('does not judge regularity with fewer than 3 cycles', () => {
    const stats = computeStats(buildCycles({ periods: periodsFromLengths('2026-01-01', [28, 35]), logs: [] }));
    expect(stats.regular).toBeNull();
  });

  it('flags irregular cycles', () => {
    const stats = computeStats(buildCycles({ periods: periodsFromLengths('2026-01-01', [24, 38, 29, 45]), logs: [] }));
    expect(stats.regular).toBe(false);
    expect(stats.variation).toBe(21);
  });

  it('excludes implausible lengths (forgotten period) from statistics', () => {
    const cycles = buildCycles({ periods: periodsFromLengths('2026-01-01', [28, 120, 28]), logs: [] });
    expect(cycles[1].outlier).toBe(true);
    expect(computeStats(cycles).count).toBe(2);
  });

  it('deduplicates identical starts and sorts unsorted input', () => {
    const p = periodsFromLengths('2026-01-01', [28, 28]);
    const cycles = buildCycles({ periods: [p[2], p[0], { ...p[1], id: 'dup' }, p[1]], logs: [] });
    expect(cycles.map((c) => c.start)).toEqual(['2026-01-01', '2026-01-29', '2026-02-26']);
  });
});

describe('predictions', () => {
  it('returns nothing without any period', () => {
    expect(predict({ periods: [], logs: [] })).toBeUndefined();
    expect(cycleStatus({ periods: [], logs: [] }, '2026-05-01')).toBeUndefined();
  });

  it('uses a default 28-day cycle with low confidence when only the last period is known', () => {
    const p = predict({ periods: [{ id: 'a', start: '2026-03-01' }], logs: [] })!;
    expect(p.basis).toBe('default');
    expect(p.confidence).toBe('low');
    expect(p.nextPeriod).toBe('2026-03-29');
    expect(p.ovulation).toBe('2026-03-15'); // 28 - 14
    expect(p.fertileStart <= '2026-03-10').toBe(true);
    expect(p.fertileEnd >= '2026-03-16').toBe(true);
  });

  it('uses the declared usual length when there is no history', () => {
    const p = predict({ periods: [{ id: 'a', start: '2026-03-01' }], logs: [], usualCycleLength: 32 })!;
    expect(p.basis).toBe('declared');
    expect(p.nextPeriod).toBe('2026-04-02');
    expect(p.ovulation).toBe('2026-03-19');
  });

  it('ignores an absurd declared length', () => {
    const p = predict({ periods: [{ id: 'a', start: '2026-03-01' }], logs: [], usualCycleLength: 5 })!;
    expect(p.basis).toBe('default');
  });

  it('refines with history and raises confidence with regular cycles', () => {
    const periods = periodsFromLengths('2026-01-01', [30, 30, 31, 30, 29, 30]);
    const p = predict({ periods, logs: [] })!;
    expect(p.basis).toBe('history');
    expect(p.cyclesUsed).toBe(6);
    expect(p.cycleLength).toBe(30);
    expect(p.confidence).toBe('high');
    expect(diffDays(p.cycleStart, p.nextPeriod)).toBe(30);
    expect(diffDays(p.cycleStart, p.ovulation)).toBe(16);
  });

  it('widens the fertile window for irregular cycles (shortest − 19 … longest − 13)', () => {
    const periods = periodsFromLengths('2026-01-01', [26, 34, 30]);
    const p = predict({ periods, logs: [] })!;
    expect(p.confidence).toBe('low');
    expect(diffDays(p.cycleStart, p.fertileStart)).toBe(26 - 14 - 5);
    expect(diffDays(p.cycleStart, p.fertileEnd)).toBe(34 - 14 + 1);
    expect(diffDays(p.cycleStart, p.nextPeriodRange[0])).toBe(26);
    expect(diffDays(p.cycleStart, p.nextPeriodRange[1])).toBe(34);
  });

  it('computes the cycle day, phase and lateness', () => {
    const periods = periodsFromLengths('2026-01-01', [28, 28, 28]);
    const start = periods.at(-1)!.start;
    const ctx = { periods, logs: [] };
    expect(cycleStatus(ctx, start)!.phase).toBe('menstruation');
    expect(cycleStatus(ctx, addDays(start, 7))!.phase).toBe('follicular');
    expect(cycleStatus(ctx, addDays(start, 11))!.phase).toBe('fertile');
    expect(cycleStatus(ctx, addDays(start, 14))!.phase).toBe('ovulation');
    expect(cycleStatus(ctx, addDays(start, 20))!.phase).toBe('luteal');
    expect(cycleStatus(ctx, addDays(start, 25))!.phase).toBe('premenstrual');
    const late = cycleStatus(ctx, addDays(start, 31))!;
    expect(late.phase).toBe('late');
    expect(late.daysLate).toBe(3);
    expect(late.cycleDay).toBe(32);
  });
});

describe('ovulation observations', () => {
  const start = '2026-04-01';
  const temps = [36.4, 36.3, 36.4, 36.5, 36.4, 36.3, 36.4, 36.4, 36.3, 36.4, 36.4, 36.3, 36.3, 36.4, 36.8, 36.8, 36.9, 36.9, 36.8];

  it('detects a thermal shift with the 3-over-6 rule', () => {
    const logs = temps.map((t, i) => log(addDays(start, i), { bbt: t }));
    const shift = detectThermalShift(logs)!;
    expect(shift.date).toBe(addDays(start, 14));
    expect(shift.coverline).toBe(36.4);
  });

  it('does not see a shift when the third reading is not 0.2 °C above the coverline and no 4th high follows', () => {
    const flat = [36.4, 36.4, 36.4, 36.4, 36.4, 36.4, 36.5, 36.5, 36.5, 36.4];
    expect(detectThermalShift(flat.map((t, i) => log(addDays(start, i), { bbt: t })))).toBeUndefined();
  });

  it('classifies LH alone as "detected", and LH + temperature as "confirmed"', () => {
    const lhOnly = observeOvulation([log('2026-04-13', { lh: 'negative' }), log('2026-04-14', { lh: 'positive' })])!;
    expect(lhOnly.status).toBe('detected');
    expect(lhOnly.date).toBe('2026-04-15');

    const logs = temps.map((t, i) => log(addDays(start, i), { bbt: t, lh: i === 12 ? 'positive' : undefined }));
    const both = observeOvulation(logs)!;
    expect(both.status).toBe('confirmed');
    expect(both.signals).toEqual(['lh', 'bbt']);
    expect(both.date).toBe(addDays(start, 13));
  });

  it('uses the mucus peak when it is the only sign', () => {
    const o = observeOvulation([log('2026-04-12', { mucus: 'creamy' }), log('2026-04-13', { mucus: 'eggwhite' }), log('2026-04-14', { mucus: 'sticky' })])!;
    expect(o.date).toBe('2026-04-13');
    expect(o.status).toBe('detected');
  });

  it('anchors the current prediction on an observed ovulation and learns the luteal phase', () => {
    const periods = periodsFromLengths('2026-01-01', [28, 28, 28]);
    // observed LH positives in the three complete cycles at day 15 → ovulation day 16 (start + 15) → luteal 13 days
    const logs = [0, 1, 2].map((i) => log(addDays(periods[i].start, 14), { lh: 'positive' }));
    const cycles = buildCycles({ periods, logs });
    expect(cycles[0].lutealLength).toBe(13);
    const p = predict({ periods, logs })!;
    expect(p.lutealPersonalized).toBe(true);
    expect(p.lutealLength).toBe(13);
    expect(diffDays(p.cycleStart, p.ovulation)).toBe(15);

    const current = periods.at(-1)!.start;
    const withObs = predict({ periods, logs: [...logs, log(addDays(current, 17), { lh: 'positive' })] })!;
    expect(withObs.ovulationStatus).toBe('detected');
    expect(withObs.ovulation).toBe(addDays(current, 18));
    expect(withObs.nextPeriod).toBe(addDays(current, 31));
  });
});

describe('calendar classification', () => {
  it('marks real periods, predicted periods, fertile windows and ovulations', () => {
    const periods = periodsFromLengths('2026-01-01', [28, 28, 28]);
    const last = periods.at(-1)!.start; // 2026-03-26
    const days = classifyDays({ periods, logs: [] }, '2026-01-01', '2026-06-30', last);
    expect(days.get('2026-01-03')?.period).toBe(true);
    expect(days.get(addDays(last, 28))?.predictedPeriod).toBe(true);
    expect(days.get(addDays(last, 14))?.ovulation).toBe('estimated');
    expect(days.get(addDays(last, 12))?.fertile).toBe('predicted');
    expect(days.get('2026-01-15')?.ovulation).toBe('past-estimated');
  });

  it('shows the rest of an ongoing period as predicted, not as real', () => {
    const days = classifyDays({ periods: [{ id: 'a', start: '2026-05-01' }], logs: [] }, '2026-05-01', '2026-05-31', '2026-05-02');
    expect(days.get('2026-05-02')?.period).toBe(true);
    expect(days.get('2026-05-03')?.period).toBe(false);
    expect(days.get('2026-05-03')?.predictedPeriod).toBe(true);
  });
});

describe('thermal shift edge cases', () => {
  it('accepts a third reading exactly 0.2 °C above a coverline with two decimals', () => {
    const t = [36.31, 36.45, 36.4, 36.43, 36.39, 36.34, 36.71, 36.69, 36.65];
    const s = detectThermalShift(t.map((x, i) => log(addDays('2026-05-01', i), { bbt: x })));
    expect(s?.date).toBe('2026-05-07');
  });
  it('tolerates a missing day among readings', () => {
    const t = [36.3, 36.4, 36.35, 36.38, 36.32, 36.36, 36.7, 36.75, 36.8];
    const logs = t.map((x, i) => log(addDays('2026-05-01', i < 3 ? i : i + 1), { bbt: x }));
    expect(detectThermalShift(logs)).toBeDefined();
  });
});

it('applies the 4th-reading exception rule', () => {
  const t = [36.3, 36.45, 36.4, 36.43, 36.39, 36.34, 36.77, 36.76, 36.64, 36.69];
  expect(detectThermalShift(t.map((x, i) => log(addDays('2026-05-01', i), { bbt: x })))?.date).toBe('2026-05-07');
  expect(detectThermalShift(t.slice(0, 9).map((x, i) => log(addDays('2026-05-01', i), { bbt: x })))).toBeUndefined();
});
