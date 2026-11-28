import { nextSteps } from '../content/advice';
import type { useDerived } from '../state/context';
import type { AppStore } from '../state/store';

export function advice(store: AppStore, d: ReturnType<typeof useDerived>) {
  if (d.profile.mode === 'pregnancy' || d.profile.mode === 'postpartum') return [];
  return nextSteps(d.profile, d.status, d.today, store.periods.length);
}
