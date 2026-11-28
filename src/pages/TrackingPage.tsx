import { ArrowRight, CalendarCheck2, NotebookPen } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { addDays, formatDayMonth, formatLong, formatShort, range, startOfWeek, weekdayName } from '../domain/dates';
import { ENERGY_LABELS, MOOD_EMOJI, SYMPTOM_LABELS } from '../domain/labels';
import { SYMPTOM_KEYS, type SymptomKey } from '../domain/types';
import { reviewWeeks, weeklyReview } from '../domain/weekly';
import { useDerived, useStore } from '../state/context';
import { Bars } from '../ui/charts';
import { Empty, PageHead } from '../ui/components';

type Tab = 'journal' | 'bilans' | 'symptomes';

export function TrackingPage() {
  const [tab, setTab] = useState<Tab>('journal');
  return (
    <div className="stack-lg">
      <PageHead eyebrow="Journal et bilans" title="Mon suivi" />
      <div className="segmented" role="tablist">
        {(
          [
            ['journal', 'Journal'],
            ['bilans', 'Bilans'],
            ['symptomes', 'Symptômes'],
          ] as [Tab, string][]
        ).map(([k, l]) => (
          <button key={k} role="tab" aria-pressed={tab === k} aria-selected={tab === k} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'journal' && <Journal />}
      {tab === 'bilans' && <Reviews />}
      {tab === 'symptomes' && <Symptoms />}
    </div>
  );
}

function Journal() {
  const store = useStore();
  const d = useDerived();
  const [limit, setLimit] = useState(14);
  const days = range(addDays(d.today, -(limit - 1)), d.today).reverse();
  return (
    <>
      <Link to={`/suivi/jour/${d.today}`} className="btn block">
        <NotebookPen size={16} /> {store.logs.has(d.today) ? 'Modifier mon journal du jour' : 'Remplir mon journal du jour'}
      </Link>
      <div className="card">
        <ul className="list">
          {days.map((day) => {
            const l = store.logs.get(day);
            const sym = Object.keys(l?.symptoms ?? {}) as SymptomKey[];
            return (
              <li key={day}>
                <Link to={`/suivi/jour/${day}`} className="row-between" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div>
                    <div className="cap" style={{ fontWeight: 600 }}>
                      {weekdayName(day)} {formatDayMonth(day)}
                    </div>
                    <div className="small muted">
                      {l
                        ? [l.mood && MOOD_EMOJI[l.mood - 1], l.energy && `Énergie : ${ENERGY_LABELS[l.energy - 1].toLowerCase()}`, sym.length && sym.slice(0, 3).map((k) => SYMPTOM_LABELS[k].toLowerCase()).join(', ')].filter(Boolean).join(' · ') || 'Renseigné'
                        : 'Non renseigné'}
                    </div>
                  </div>
                  <ArrowRight size={16} className="faint" />
                </Link>
              </li>
            );
          })}
        </ul>
        <button className="btn ghost small" onClick={() => setLimit(limit + 30)}>
          Afficher plus
        </button>
      </div>
    </>
  );
}

function Reviews() {
  const store = useStore();
  const d = useDerived();
  const weeks = reviewWeeks(store.logList, store.periods.map((p) => p.start), d.today, d.profile.createdAt.slice(0, 10));
  return (
    <div className="card">
      <ul className="list">
        {weeks.map((w) => {
          const r = weeklyReview(w, store.logList, { periods: store.periods, usualCycleLength: d.profile.usualCycleLength }, d.profile, d.today);
          return (
            <li key={w}>
              <Link to={`/suivi/bilan/${w}`} className="row-between" style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="row">
                  <CalendarCheck2 size={20} color={r.complete ? 'var(--terra)' : 'var(--ink-3)'} />
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      Semaine du {formatDayMonth(w)} au {formatDayMonth(addDays(w, 6))}
                    </div>
                    <div className="small muted">
                      {r.complete ? '' : 'En cours · '}
                      {r.daysLogged}/7 jours renseignés{r.symptoms.length ? ` · ${r.symptoms.length} symptôme${r.symptoms.length > 1 ? 's' : ''}` : ''}
                    </div>
                  </div>
                </div>
                <ArrowRight size={16} className="faint" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Symptoms() {
  const store = useStore();
  const d = useDerived();
  const [weeks, setWeeks] = useState(8);
  const logs = store.logList;
  const counts = useMemo(() => {
    const from = addDays(d.today, -29);
    const prevFrom = addDays(d.today, -59);
    return SYMPTOM_KEYS.map((k) => ({
      key: k,
      now: logs.filter((l) => l.date >= from && (l.symptoms?.[k] ?? 0) > 0).length,
      before: logs.filter((l) => l.date >= prevFrom && l.date < from && (l.symptoms?.[k] ?? 0) > 0).length,
    }))
      .filter((c) => c.now || c.before)
      .sort((a, b) => b.now - a.now);
  }, [logs, d.today]);
  const [sel, setSel] = useState<SymptomKey | undefined>(counts[0]?.key);
  if (!counts.length) return <Empty title="Aucun symptôme renseigné">Les symptômes notés dans ton journal apparaîtront ici, avec leur fréquence et leur évolution.</Empty>;
  const key = sel ?? counts[0].key;
  const start = startOfWeek(addDays(d.today, -(weeks - 1) * 7));
  const series = Array.from({ length: weeks }, (_, i) => {
    const ws = addDays(start, i * 7);
    const wl = logs.filter((l) => l.date >= ws && l.date <= addDays(ws, 6));
    const days = wl.filter((l) => (l.symptoms?.[key] ?? 0) > 0);
    return { label: formatShort(ws).replace('.', ''), value: days.length, title: `Semaine du ${formatDayMonth(ws)}${days.length ? ` · intensité moy. ${(days.reduce((a, l) => a + (l.symptoms?.[key] ?? 0), 0) / days.length).toFixed(1)}/3` : ''}` };
  });
  return (
    <>
      <div className="card stack">
        <h3>Les 30 derniers jours</h3>
        <p className="small muted">Nombre de jours où chaque symptôme a été signalé, comparé aux 30 jours précédents.</p>
        <ul className="list">
          {counts.map((c) => (
            <li key={c.key}>
              <button className="row-between" style={{ width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }} onClick={() => setSel(c.key)} aria-pressed={key === c.key}>
                <span style={{ fontWeight: key === c.key ? 700 : 500 }}>{SYMPTOM_LABELS[c.key]}</span>
                <span className="small">
                  {c.now} j <span className="faint">(avant : {c.before} j)</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="card stack">
        <div className="row-between">
          <h3>{SYMPTOM_LABELS[key]} par semaine</h3>
          <select className="input" style={{ width: 'auto', minHeight: 36, padding: '4px 10px' }} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} aria-label="Période">
            <option value={8}>8 semaines</option>
            <option value={12}>12 semaines</option>
            <option value={26}>6 mois</option>
          </select>
        </div>
        <Bars data={series} max={7} unit=" j" />
        <p className="tiny faint">Jours signalés par semaine (sur 7). Une semaine sans saisie apparaît à zéro : cela ne veut pas dire que le symptôme était absent.</p>
        <p className="tiny faint">Dernière saisie : {logs.filter((l) => (l.symptoms?.[key] ?? 0) > 0).at(-1) ? formatLong(logs.filter((l) => (l.symptoms?.[key] ?? 0) > 0).at(-1)!.date) : '—'}</p>
      </div>
    </>
  );
}
