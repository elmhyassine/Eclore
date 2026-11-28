import { today, type ISODate } from '../domain/dates';
import type { DayLog, Period, Profile, WeeklyNote } from '../domain/types';
import { newProfile } from '../domain/types';
import { Vault } from '../storage/vault';

export const MAIN_DB = 'eclore';
export const DEMO_DB = 'eclore-demo';
export const DEMO_PASSWORD = 'demo-donnees-fictives';

type AnyRecord = { id: string };

export function uid(prefix: string): string {
  const r = crypto.getRandomValues(new Uint32Array(2));
  return `${prefix}:${Date.now().toString(36)}${r[0].toString(36)}${r[1].toString(36)}`;
}

/** In-memory, decrypted view of the vault. Every write is persisted encrypted. */
export class AppStore {
  profile: Profile = newProfile();
  logs = new Map<ISODate, DayLog>();
  periods: Period[] = [];
  weekNotes = new Map<ISODate, WeeklyNote>();
  version = 0;
  private listeners = new Set<() => void>();

  constructor(
    readonly vault: Vault,
    readonly isDemo: boolean,
  ) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  private emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  async load(): Promise<void> {
    const all = await this.vault.loadAll<AnyRecord>();
    this.logs.clear();
    this.weekNotes.clear();
    this.periods = [];
    this.profile = newProfile();
    for (const r of all) {
      if (r.id === 'profile') this.profile = { ...newProfile(), ...(r as Profile) };
      else if (r.id.startsWith('day:')) this.logs.set((r as DayLog).date, r as DayLog);
      else if (r.id.startsWith('period:')) this.periods.push(r as Period);
      else if (r.id.startsWith('week:')) this.weekNotes.set((r as WeeklyNote).weekStart, r as WeeklyNote);
    }
    this.periods.sort((a, b) => (a.start < b.start ? -1 : 1));
    this.emit();
  }

  get logList(): DayLog[] {
    return [...this.logs.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  async saveProfile(p: Profile): Promise<void> {
    await this.vault.put(p);
    this.profile = p;
    this.emit();
  }

  async updateProfile(fn: (p: Profile) => Profile): Promise<void> {
    await this.saveProfile(fn(structuredClone(this.profile)));
  }

  /** Merge fields into the log of a day. `undefined` values remove a field. */
  async saveLog(date: ISODate, patch: Partial<DayLog>): Promise<DayLog> {
    const prev = this.logs.get(date);
    const next: DayLog = { ...(prev ?? { id: 'day:' + date, date }), ...patch, id: 'day:' + date, date, updatedAt: new Date().toISOString() } as DayLog;
    for (const k of Object.keys(next) as (keyof DayLog)[]) if (next[k] === undefined) delete next[k];
    if (next.symptoms) {
      for (const [k, v] of Object.entries(next.symptoms)) if (!v) delete next.symptoms[k as keyof typeof next.symptoms];
    }
    await this.vault.put(next);
    this.logs.set(date, next);
    this.emit();
    return next;
  }

  async deleteLog(date: ISODate): Promise<void> {
    await this.vault.delete('day:' + date);
    this.logs.delete(date);
    this.emit();
  }

  async savePeriod(p: Omit<Period, 'id'> & { id?: string }): Promise<Period> {
    if (p.end && p.end < p.start) throw new Error('La fin des règles ne peut pas précéder le début.');
    if (p.start > today()) throw new Error('La date de début ne peut pas être dans le futur.');
    const clash = this.periods.find((x) => x.id !== p.id && x.start === p.start);
    if (clash) throw new Error('Des règles commencent déjà à cette date.');
    const period: Period = { ...p, id: p.id ?? uid('period') };
    await this.vault.put(period);
    this.periods = [...this.periods.filter((x) => x.id !== period.id), period].sort((a, b) => (a.start < b.start ? -1 : 1));
    this.emit();
    return period;
  }

  async deletePeriod(id: string): Promise<void> {
    await this.vault.delete(id);
    this.periods = this.periods.filter((p) => p.id !== id);
    this.emit();
  }

  async saveWeekNote(weekStart: ISODate, note: string): Promise<void> {
    const n: WeeklyNote = { id: 'week:' + weekStart, weekStart, note, updatedAt: new Date().toISOString() };
    await this.vault.put(n);
    this.weekNotes.set(weekStart, n);
    this.emit();
  }

  /** Readable export (GDPR portability). */
  plainExport() {
    return {
      format: 'eclore-export-lisible',
      exportedAt: new Date().toISOString(),
      demo: this.isDemo,
      profile: this.profile,
      periods: this.periods,
      dailyLogs: this.logList,
      weeklyNotes: [...this.weekNotes.values()],
    };
  }

  async replaceAll(records: AnyRecord[]): Promise<void> {
    await this.vault.wipeRecords();
    await this.vault.putMany(records);
    await this.load();
  }
}
