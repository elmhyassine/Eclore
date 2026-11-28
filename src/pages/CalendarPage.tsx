import { fr } from '../domain/weekly';
import { ChevronLeft, ChevronRight, Droplet, Heart, NotebookPen, Pencil, TestTube2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { classifyDays, CONFIDENCE_LABELS, OVULATION_LABELS, PHASE_LABELS, cycleStatus } from '../domain/cycles';
import { addDays, addMonths, daysInMonth, formatDayMonth, formatLong, formatMonthYear, formatShort, startOfMonth, weekday, type ISODate } from '../domain/dates';
import { FLOW_LABELS, LH_LABELS, MUCUS_LABELS, SYMPTOM_LABELS } from '../domain/labels';
import type { SymptomKey } from '../domain/types';
import { useDerived, useStore } from '../state/context';
import { Bars, FertilityChart } from '../ui/charts';
import { Empty, Notice, PageHead } from '../ui/components';
import { PeriodSheet } from './sheets';

type Tab = 'month' | 'cycles' | 'ovulation';

export function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || 'month');
  const [periodSheet, setPeriodSheet] = useState<{ open: boolean; id?: string; start?: ISODate }>({ open: params.get('action') === 'period' });
  useEffect(() => {
    if (params.get('action')) setParams({}, { replace: true });
  }, [params, setParams]);
  const store = useStore();
  return (
    <div className="stack-lg">
      <PageHead eyebrow="Cycles, règles et fertilité" title="Calendrier">
        <button className="btn small" onClick={() => setPeriodSheet({ open: true })}>
          <Droplet size={14} /> Règles
        </button>
      </PageHead>
      <div className="segmented" role="tablist">
        {(
          [
            ['month', 'Mois'],
            ['cycles', 'Mes cycles'],
            ['ovulation', 'Ovulation'],
          ] as [Tab, string][]
        ).map(([k, l]) => (
          <button key={k} role="tab" aria-pressed={tab === k} aria-selected={tab === k} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'month' && <MonthView onPeriod={(start, id) => setPeriodSheet({ open: true, start, id })} />}
      {tab === 'cycles' && <CyclesView onEdit={(id) => setPeriodSheet({ open: true, id })} />}
      {tab === 'ovulation' && <OvulationView />}
      <PeriodSheet
        key={`${periodSheet.open}-${periodSheet.id}-${periodSheet.start}`}
        open={periodSheet.open}
        period={store.periods.find((p) => p.id === periodSheet.id)}
        defaultStart={periodSheet.start}
        onClose={() => setPeriodSheet({ open: false })}
      />
    </div>
  );
}

function MonthView({ onPeriod }: { onPeriod: (start?: ISODate, id?: string) => void }) {
  const store = useStore();
  const d = useDerived();
  const [month, setMonth] = useState(startOfMonth(d.today));
  const [selected, setSelected] = useState<ISODate>(d.today);
  const first = month;
  const lead = (weekday(first) + 6) % 7;
  const gridStart = addDays(first, -lead);
  const cells = Math.ceil((lead + daysInMonth(first)) / 7) * 7;
  const days = Array.from({ length: cells }, (_, i) => addDays(gridStart, i));
  const kinds = useMemo(() => classifyDays(d.ctx, gridStart, addDays(gridStart, cells - 1), d.today), [d.ctx, gridStart, cells, d.today]);
  const showSex = d.profile.settings.showSexualActivity;

  return (
    <>
      <div className="card">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mois précédent">
            <ChevronLeft size={18} />
          </button>
          <h2 className="cap">{formatMonthYear(month)}</h2>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Mois suivant">
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="cal" role="grid">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => (
            <div key={i} className="dow" aria-hidden>
              {x}
            </div>
          ))}
          {days.map((day) => {
            const k = kinds.get(day);
            const log = store.logs.get(day);
            const cls = ['day'];
            if (day.slice(0, 7) !== month.slice(0, 7)) cls.push('out');
            if (k?.period) cls.push('period');
            else if (k?.predictedPeriod) cls.push('pred-period');
            else if (k?.fertile === 'predicted') cls.push('fertile');
            else if (k?.fertile === 'past') cls.push('fertile-past');
            if (day === d.today) cls.push('today');
            if (day === selected) cls.push('selected');
            const symptomCount = Object.keys(log?.symptoms ?? {}).length;
            const label = [formatLong(day), k?.period && 'règles', k?.predictedPeriod && 'règles prévues', k?.fertile && 'fenêtre fertile estimée', k?.ovulation && 'ovulation', log && 'journal renseigné'].filter(Boolean).join(', ');
            return (
              <button key={day} className={cls.join(' ')} onClick={() => setSelected(day)} aria-label={label} aria-selected={day === selected}>
                {Number(day.slice(8))}
                {k?.ovulation && <span className={`ov ${k.ovulation === 'past-estimated' ? '' : k.ovulation}`} aria-hidden />}
                <span className="marks" aria-hidden>
                  {log?.flow && log.flow !== 'none' && !k?.period && <i style={{ background: 'var(--terra)' }} />}
                  {log?.lh === 'positive' && <i style={{ background: 'var(--gold)' }} />}
                  {showSex && log?.intercourse && <i style={{ background: 'var(--rose-deep)' }} />}
                  {symptomCount > 0 && <i style={{ background: k?.period ? '#fff' : 'var(--ink-3)' }} />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="legend" style={{ marginTop: 14 }}>
          <span><i style={{ background: 'var(--terra)' }} />Règles</span>
          <span><i style={{ boxShadow: 'inset 0 0 0 2px var(--terra)' }} />Règles prévues</span>
          <span><i style={{ background: 'var(--sage-soft)', border: '1px solid var(--sage)' }} />Fertilité estimée</span>
          <span><i style={{ border: '2px solid var(--sage-deep)', background: 'var(--surface)' }} />Ovulation estimée</span>
          <span><i style={{ background: 'var(--sage)', border: '2px solid var(--sage-deep)' }} />détectée</span>
          <span><i style={{ background: 'var(--sage-deep)' }} />confirmée</span>
          <span><i style={{ background: 'var(--gold)', width: 8, height: 8 }} />LH+</span>
          {showSex && <span><i style={{ background: 'var(--rose-deep)', width: 8, height: 8 }} />Rapport</span>}
          <span><i style={{ background: 'var(--ink-3)', width: 8, height: 8 }} />Symptômes</span>
        </div>
      </div>
      <DayDetail date={selected} kind={kinds.get(selected)} onPeriod={onPeriod} />
    </>
  );
}

function DayDetail({ date, kind, onPeriod }: { date: ISODate; kind?: ReturnType<typeof classifyDays> extends Map<string, infer V> ? V : never; onPeriod: (start?: ISODate, id?: string) => void }) {
  const store = useStore();
  const d = useDerived();
  const log = store.logs.get(date);
  const period = store.periods.find((p) => date >= p.start && date <= (p.end ?? addDays(p.start, (d.prediction?.periodLength ?? 5) - 1)));
  const status = cycleStatus(d.ctx, date);
  const future = date > d.today;
  return (
    <div className="card stack rise" key={date}>
      <div className="row-between">
        <h3 className="cap">{formatLong(date)}</h3>
        {status && <span className="badge">J{status.cycleDay}</span>}
      </div>
      <div className="chips">
        {kind?.period && <span className="badge terra">Règles</span>}
        {kind?.predictedPeriod && <span className="badge terra">Règles prévues (estimation)</span>}
        {kind?.fertile && <span className="badge sage">{kind.fertile === 'past' ? 'Fenêtre fertile (estimée a posteriori)' : 'Fenêtre fertile estimée'}</span>}
        {kind?.ovulation && <span className="badge sage">{kind.ovulation === 'past-estimated' ? 'Ovulation estimée a posteriori' : 'Ovulation · ' + OVULATION_LABELS[kind.ovulation].toLowerCase()}</span>}
        {status && !future && date >= (d.prediction?.cycleStart ?? '') && <span className="badge">{PHASE_LABELS[status.phase]}</span>}
      </div>
      {log ? (
        <ul className="bullets small">
          {log.flow && <li>Saignements : {FLOW_LABELS[log.flow].toLowerCase()}</li>}
          {log.mucus && <li>Glaire : {MUCUS_LABELS[log.mucus].toLowerCase()}</li>}
          {log.bbt && <li>Température : {log.bbt.toFixed(2)} °C</li>}
          {log.lh && <li>Test LH : {LH_LABELS[log.lh].toLowerCase()}</li>}
          {log.pregnancyTest && <li>Test de grossesse : {log.pregnancyTest === 'positive' ? 'positif' : log.pregnancyTest === 'faint' ? 'ligne très pâle' : 'négatif'}</li>}
          {d.profile.settings.showSexualActivity && log.intercourse && <li>Rapport</li>}
          {Object.keys(log.symptoms ?? {}).length > 0 && <li>Symptômes : {(Object.keys(log.symptoms ?? {}) as SymptomKey[]).map((k) => SYMPTOM_LABELS[k].toLowerCase()).join(', ')}</li>}
          {log.note && <li>Note : {log.note}</li>}
        </ul>
      ) : (
        !future && <p className="small muted">Rien de renseigné ce jour-là.</p>
      )}
      {!future && (
        <div className="row wrap">
          <Link className="btn small secondary" to={`/suivi/jour/${date}`}>
            <NotebookPen size={14} /> {log ? 'Modifier le journal' : 'Renseigner ce jour'}
          </Link>
          {period ? (
            <button className="btn small secondary" onClick={() => onPeriod(undefined, period.id)}>
              <Pencil size={14} /> Modifier ces règles
            </button>
          ) : (
            <button className="btn small secondary" onClick={() => onPeriod(date)}>
              <Droplet size={14} /> Début des règles ce jour
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function CyclesView({ onEdit }: { onEdit: (id: string) => void }) {
  const d = useDerived();
  const store = useStore();
  const { stats, cycles, prediction } = d;
  if (!cycles.length) return <Empty title="Aucun cycle enregistré">Ajoute tes règles pour voir apparaître tes cycles et leurs statistiques.</Empty>;
  const recent = cycles.slice(-12);
  return (
    <>
      <div className="card stack">
        <h3>Statistiques</h3>
        <div className="stats">
          <div className="stat"><span className="v">{fr(stats.mean)}</span><span className="l">durée moyenne (jours)</span></div>
          <div className="stat"><span className="v">{stats.min !== undefined ? `${stats.min}–${stats.max}` : '—'}</span><span className="l">plus court – plus long</span></div>
          <div className="stat"><span className="v">{stats.variation ?? '—'}</span><span className="l">variation (jours)</span></div>
          <div className="stat"><span className="v">{fr(stats.periodLengthMean)}</span><span className="l">durée des règles</span></div>
          <div className="stat"><span className="v">{fr(stats.lutealMean)}</span><span className="l">phase lutéale observée</span></div>
        </div>
        <p className="small muted">
          {stats.count === 0
            ? 'Aucun cycle complet pour l’instant : un cycle est complet quand les règles suivantes sont enregistrées.'
            : stats.regular === null
              ? `${stats.count} cycle${stats.count > 1 ? 's' : ''} complet${stats.count > 1 ? 's' : ''} : il en faut au moins 3 pour évaluer la régularité.`
              : stats.regular
                ? `Sur ${stats.count} cycles, l’écart entre ton cycle le plus court et le plus long est de ${stats.variation} jours : tes cycles sont plutôt réguliers.`
                : `Sur ${stats.count} cycles, l’écart atteint ${stats.variation} jours : tes cycles sont variables. Les prévisions en tiennent compte en élargissant la fenêtre fertile.`}
        </p>
        {prediction && <span className="badge" style={{ alignSelf: 'flex-start' }}>Fiabilité des prévisions : {CONFIDENCE_LABELS[prediction.confidence]}</span>}
      </div>
      {stats.count > 0 && (
        <div className="card">
          <h3 style={{ marginBottom: 8 }}>Durée des cycles</h3>
          <Bars data={recent.filter((c) => c.complete).map((c) => ({ label: formatShort(c.start).replace('.', ''), value: c.length, title: `Cycle du ${formatDayMonth(c.start)}` }))} unit=" j" refLine={stats.mean} />
          <p className="tiny faint">Ligne pointillée : durée moyenne.</p>
        </div>
      )}
      <div className="card">
        <h3>Historique</h3>
        <ul className="list">
          {[...cycles].reverse().map((c) => {
            const p = store.periods.find((x) => x.start === c.start);
            return (
              <li key={c.start} className="row-between">
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {formatDayMonth(c.start)} {c.start.slice(0, 4)}
                    {!c.complete && <span className="badge rose" style={{ marginLeft: 8 }}>en cours</span>}
                    {c.outlier && <span className="badge gold" style={{ marginLeft: 8 }}>exclu des calculs</span>}
                  </div>
                  <div className="small muted">
                    {c.length ? `${c.length} jours` : 'Cycle actuel'} · règles {c.periodLength ? `${c.periodLength} j` : 'durée non renseignée'}
                    {c.observedOvulation && ` · ovulation ${OVULATION_LABELS[c.observedOvulation.status].toLowerCase()} le ${formatDayMonth(c.observedOvulation.date)}`}
                  </div>
                </div>
                {p && (
                  <button className="icon-btn" onClick={() => onEdit(p.id)} aria-label="Modifier">
                    <Pencil size={16} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {cycles.some((c) => c.outlier) && <Notice>Un cycle très court ou très long (moins de 15 ou plus de 90 jours) correspond souvent à des règles oubliées : il est conservé mais exclu des statistiques.</Notice>}
      </div>
    </>
  );
}

function OvulationView() {
  const d = useDerived();
  const store = useStore();
  const [idx, setIdx] = useState(d.cycles.length - 1);
  const cycle = d.cycles[idx];
  if (!cycle) return <Empty title="Aucun cycle enregistré">Ajoute tes règles pour suivre l’ovulation.</Empty>;
  const isCurrent = !cycle.complete;
  const length = cycle.length ?? Math.max(d.prediction?.cycleLength ?? 28, (d.status?.cycleDay ?? 1) + 2);
  const end = addDays(cycle.start, length - 1);
  const logs = store.logList.filter((l) => l.date >= cycle.start && l.date <= end);
  const obs = cycle.observedOvulation;
  const pred = isCurrent ? d.prediction : undefined;
  const status = obs?.status ?? 'estimated';
  return (
    <>
      <div className="card stack">
        <div className="row-between">
          <button className="icon-btn" disabled={idx <= 0} onClick={() => setIdx(idx - 1)} aria-label="Cycle précédent">
            <ChevronLeft size={18} />
          </button>
          <div className="center">
            <h3>Cycle du {formatDayMonth(cycle.start)}</h3>
            <div className="small muted">{isCurrent ? 'en cours' : `${cycle.length} jours`}</div>
          </div>
          <button className="icon-btn" disabled={idx >= d.cycles.length - 1} onClick={() => setIdx(idx + 1)} aria-label="Cycle suivant">
            <ChevronRight size={18} />
          </button>
        </div>
        <FertilityChart start={cycle.start} length={length} logs={logs} prediction={pred} coverline={obs?.coverline} showIntercourse={d.profile.settings.showSexualActivity} />
        <div className="legend">
          <span><i style={{ background: 'var(--rose-deep)', width: 8, height: 8 }} />Température</span>
          <span><i style={{ background: 'transparent', borderTop: '2px dashed var(--rose-deep)', borderRadius: 0, height: 0 }} />Ligne de base</span>
          <span><i style={{ background: 'var(--sage-deep)', borderRadius: 3 }} />Glaire blanc d’œuf</span>
          <span><i style={{ background: 'var(--gold)' }} />LH positif</span>
          {pred && <span><i style={{ background: 'var(--sage-soft)', borderRadius: 3 }} />Fenêtre estimée</span>}
        </div>
        {logs.filter((l) => l.bbt).length === 0 && <p className="small muted">Aucune température relevée pendant ce cycle.</p>}
      </div>
      <div className={`card stack ${status === 'confirmed' ? 'tint-sage' : ''}`}>
        <h3>
          {status === 'estimated' ? <TestTube2 size={18} /> : <Heart size={18} />} Ovulation : {OVULATION_LABELS[status].toLowerCase()}
        </h3>
        {obs ? (
          <ul className="bullets small">
            <li>Date retenue : {formatLong(obs.date)}</li>
            {obs.lhDate && <li>Premier test LH positif le {formatDayMonth(obs.lhDate)} (l’ovulation suit en général de 24 à 36 h).</li>}
            {obs.thermalShiftDate && <li>Décalage thermique à partir du {formatDayMonth(obs.thermalShiftDate)}, au-dessus d’une ligne de base de {obs.coverline?.toFixed(2)} °C (règle « 3 au-dessus de 6 »).</li>}
            {obs.mucusPeakDate && <li>Jour sommet de la glaire le {formatDayMonth(obs.mucusPeakDate)}.</li>}
            {cycle.lutealLength && <li>Phase lutéale observée : {cycle.lutealLength} jours.</li>}
          </ul>
        ) : pred ? (
          <p className="small">Estimée vers le {formatDayMonth(pred.ovulation)} (entre le {formatDayMonth(pred.ovulationRange[0])} et le {formatDayMonth(pred.ovulationRange[1])}), d’après la durée de tes cycles. Note ta glaire, tes tests LH ou ta température pour la préciser.</p>
        ) : (
          <p className="small">Aucune observation pendant ce cycle : seule une estimation a posteriori est possible.</p>
        )}
        <p className="tiny faint">Ces signes sont des indices. Seuls des examens médicaux permettent de confirmer biologiquement une ovulation.</p>
      </div>
    </>
  );
}
