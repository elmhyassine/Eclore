import { addDays, type ISODate } from '../src/domain/dates';
import type { DayLog, Period } from '../src/domain/types';

export function periodsFromLengths(first: ISODate, lengths: number[], periodLen = 5): Period[] {
  const out: Period[] = [];
  let s = first;
  out.push({ id: 'p0', start: s, end: addDays(s, periodLen - 1) });
  lengths.forEach((l, i) => {
    s = addDays(s, l);
    out.push({ id: 'p' + (i + 1), start: s, end: addDays(s, periodLen - 1) });
  });
  return out;
}

export function log(date: ISODate, extra: Partial<DayLog> = {}): DayLog {
  return { id: 'day:' + date, date, updatedAt: '2026-01-01T00:00:00Z', ...extra };
}
