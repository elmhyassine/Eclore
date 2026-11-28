import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import { buildCycles, computeStats, cycleStatus, predict, type CycleContext } from '../domain/cycles';
import { today } from '../domain/dates';
import { datePregnancy, gestationalAge } from '../domain/pregnancy';
import type { AppStore } from './store';

export interface Session {
  store: AppStore;
  lock: () => void;
  exitDemo: () => void;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('No session');
  return s;
}

/** Subscribes the component to store changes. */
export function useStore(): AppStore {
  const { store } = useSession();
  useSyncExternalStore(store.subscribe, store.getVersion);
  return store;
}

/** All derived, data-driven values for the current day. */
export function useDerived() {
  const store = useStore();
  const v = store.version;
  return useMemo(() => {
    const t = today();
    const p = store.profile;
    const ctx: CycleContext = { periods: store.periods, logs: store.logList, usualCycleLength: p.usualCycleLength, usualPeriodLength: p.usualPeriodLength };
    const cycles = buildCycles(ctx);
    const stats = computeStats(cycles);
    const prediction = predict(ctx);
    const status = cycleStatus(ctx, t);
    const dating = p.pregnancy ? datePregnancy(p.pregnancy, p.usualCycleLength) : undefined;
    const ga = dating ? gestationalAge(dating, t) : undefined;
    return { today: t, ctx, cycles, stats, prediction, status, dating, ga, profile: p };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
}
