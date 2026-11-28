import { describe, expect, it } from 'vitest';
import { buildCycles, computeStats, cycleStatus } from '../src/domain/cycles';
import type { DayLog, Period } from '../src/domain/types';
import { buildDemoData } from '../src/state/demo';

describe('demo data', () => {
  it('is clearly fictitious and yields coherent cycles', () => {
    const recs = buildDemoData('2026-06-15');
    const profile = recs.find((r) => r.id === 'profile') as unknown as { firstName: string };
    expect(profile.firstName).toMatch(/démo/);
    const periods = recs.filter((r) => r.id.startsWith('period:')) as Period[];
    const logs = recs.filter((r) => r.id.startsWith('day:')) as DayLog[];
    const stats = computeStats(buildCycles({ periods, logs }));
    expect(stats.count).toBe(5);
    expect(stats.regular).toBe(true);
    const status = cycleStatus({ periods, logs }, '2026-06-15')!;
    expect(status.cycleDay).toBe(11);
    expect(logs.every((l) => l.date <= '2026-06-15')).toBe(true);
  });
});
