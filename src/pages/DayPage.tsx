import { ChevronLeft, ChevronRight, Droplet, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { cycleStatus, PHASE_LABELS } from '../domain/cycles';
import { addDays, diffDays, formatLong, isValidISO, type ISODate } from '../domain/dates';
import { ENERGY_LABELS, FLOW_LABELS, LH_LABELS, LIBIDO_LABELS, MOOD_EMOJI, MOOD_LABELS, MUCUS_LABELS, PREG_TEST_LABELS, SLEEP_LABELS, SYMPTOM_LABELS } from '../domain/labels';
import { gestationalAge, formatSA } from '../domain/pregnancy';
import { buildQuestionnaire, type Question } from '../domain/questionnaire';
import { hasIBD, SYMPTOM_KEYS, type DayLog, type Intensity, type SymptomKey } from '../domain/types';
import { useDerived, useStore } from '../state/context';
import { ChoiceChips, ConfirmButton, IntensityChip, Notice, Scale } from '../ui/components';
import { PregnancySwitchSheet } from './sheets';

export function DayPage() {
  const { date: raw } = useParams();
  const d = useDerived();
  const navigate = useNavigate();
  const date: ISODate = raw && isValidISO(raw) && raw <= d.today ? raw : d.today;
  useEffect(() => {
    if (raw !== date) navigate(`/suivi/jour/${date}`, { replace: true });
  }, [raw, date, navigate]);
  return <DayForm key={date} date={date} />;
}

function DayForm({ date }: { date: ISODate }) {
  const store = useStore();
  const d = useDerived();
  const navigate = useNavigate();
  const log: Partial<DayLog> = store.logs.get(date) ?? {};
  const [saved, setSaved] = useState(false);
  const [pregSheet, setPregSheet] = useState(false);
  const [error, setError] = useState('');
  const p = d.profile;

  const status = useMemo(() => cycleStatus(d.ctx, date), [d.ctx, date]);
  const ga = d.dating ? gestationalAge(d.dating, date) : undefined;
  const questions = useMemo(
    () =>
      buildQuestionnaire({
        mode: p.mode,
        phase: status?.phase,
        dpo: status ? diffDays(status.prediction.ovulation, date) : undefined,
        daysLate: status?.daysLate,
        pregnancyWeek: ga?.currentWeek,
        ibd: hasIBD(p),
        settings: p.settings,
      }),
    [p, status, ga?.currentWeek, date],
  );

  async function save(patch: Partial<DayLog>) {
    setError('');
    try {
      await store.saveLog(date, patch);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1200);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  // Smart prompts about periods
  const periodLen = d.prediction?.periodLength ?? 5;
  const covering = store.periods.find((x) => date >= x.start && date <= (x.end ?? addDays(x.start, Math.max(periodLen, 8) - 1)));
  const realFlow = log.flow && log.flow !== 'none' && log.flow !== 'spotting';
  const askStart = realFlow && !covering && p.mode !== 'pregnancy' && p.mode !== 'postpartum';
  const ongoing = store.periods.at(-1);
  const askEnd = log.flow === 'none' && ongoing && !ongoing.end && date > ongoing.start && diffDays(ongoing.start, date) <= 14;

  const prev = addDays(date, -1);
  const next = addDays(date, 1);
  const context = p.mode === 'pregnancy' && ga ? `${formatSA(ga)}` : status ? `Jour ${status.cycleDay} · ${PHASE_LABELS[status.phase]}` : undefined;

  return (
    <div className="stack-lg">
      <header className="page-head rise">
        <div className="row-between">
          <button className="icon-btn" onClick={() => navigate(`/suivi/jour/${prev}`)} aria-label="Jour précédent">
            <ChevronLeft size={18} />
          </button>
          <div className="center">
            <div className="eyebrow">{date === d.today ? 'Aujourd’hui' : 'Journal'}</div>
            <h2 className="cap">{formatLong(date)}</h2>
            {context && <div className="small muted">{context}</div>}
          </div>
          <button className="icon-btn" onClick={() => navigate(`/suivi/jour/${next}`)} disabled={next > d.today} aria-label="Jour suivant">
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      <p className="small muted center">Réponds seulement à ce que tu veux. Chaque réponse est enregistrée automatiquement. {saved && <strong style={{ color: 'var(--sage-deep)' }}>✓ Enregistré</strong>}</p>
      {error && <Notice tone="alert">{error}</Notice>}

      {questions.map((q) => (
        <QuestionCard key={q.kind} q={q} log={log} save={save} />
      ))}

      {askStart && (
        <div className="card tint-rose stack">
          <strong>Est-ce le début de tes règles ?</strong>
          <p className="small">Les enregistrer permet de recalculer ton cycle et tes prévisions.</p>
          <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => store.savePeriod({ start: date }).catch((e) => setError(e.message))}>
            <Droplet size={14} /> Oui, mes règles ont commencé ce jour
          </button>
        </div>
      )}
      {askEnd && ongoing && (
        <div className="card tint-sage stack">
          <strong>Tes règles sont-elles terminées ?</strong>
          <button className="btn small secondary" style={{ alignSelf: 'flex-start' }} onClick={() => store.savePeriod({ ...ongoing, end: addDays(date, -1) }).catch((e) => setError(e.message))}>
            Oui, dernier jour le {formatLong(addDays(date, -1))}
          </button>
        </div>
      )}
      {log.pregnancyTest === 'positive' && (p.mode === 'ttc' || p.mode === 'preconception') && (
        <div className="card tint-sage stack" id="test">
          <strong>Test positif</strong>
          <p className="small">Souhaites-tu passer en mode grossesse ? Ton historique de cycles est conservé.</p>
          <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => setPregSheet(true)}>
            Passer en mode grossesse
          </button>
        </div>
      )}
      {log.pregnancyTest === 'faint' && <Notice>Une ligne très pâle peut correspondre à un début de grossesse ou à un test fait trop tôt. Refaire un test 48 h plus tard, avec les urines du matin, aide à y voir plus clair.</Notice>}

      <div className="row-between">
        <Link to="/suivi" className="btn secondary">
          Terminer
        </Link>
        {store.logs.has(date) && (
          <ConfirmButton icon={<Trash2 size={16} />} label="Effacer ce jour" confirmLabel="Confirmer l’effacement" onConfirm={() => store.deleteLog(date)} />
        )}
      </div>
      <PregnancySwitchSheet open={pregSheet} onClose={() => setPregSheet(false)} testDate={date} />
    </div>
  );
}

function Q({ title, help, children, id }: { title: string; help?: string; children: ReactNode; id?: string }) {
  return (
    <section className="card stack" id={id} aria-label={title}>
      <h3>{title}</h3>
      {help && <p className="small muted">{help}</p>}
      {children}
    </section>
  );
}

function QuestionCard({ q, log, save }: { q: Question; log: Partial<DayLog>; save: (p: Partial<DayLog>) => Promise<void> }) {
  const [showAll, setShowAll] = useState(false);
  const [note, setNote] = useState(log.note ?? '');
  const [bbt, setBbt] = useState(log.bbt?.toString() ?? '');
  switch (q.kind) {
    case 'mood':
      return (
        <Q title={q.title}>
          <Scale label={q.title} value={log.mood} onChange={(v) => save({ mood: v as DayLog['mood'] })} labels={MOOD_LABELS} emoji={MOOD_EMOJI} />
        </Q>
      );
    case 'energy':
      return (
        <Q title={q.title}>
          <Scale label={q.title} value={log.energy} onChange={(v) => save({ energy: v as DayLog['energy'] })} labels={ENERGY_LABELS} />
        </Q>
      );
    case 'sleep':
      return (
        <Q title={q.title}>
          <Scale label={q.title} value={log.sleepQuality} onChange={(v) => save({ sleepQuality: v as DayLog['sleepQuality'] })} labels={SLEEP_LABELS} />
          <label className="row-between">
            <span className="small">Durée de sommeil : {log.sleepHours ? `${String(log.sleepHours).replace('.', ',')} h` : 'non renseignée'}</span>
            <input type="range" min={3} max={12} step={0.5} value={log.sleepHours ?? 7.5} onChange={(e) => save({ sleepHours: Number(e.target.value) })} aria-label="Durée de sommeil en heures" style={{ accentColor: 'var(--rose-deep)', width: '50%' }} />
          </label>
        </Q>
      );
    case 'flow':
      return (
        <Q title={q.title} help={q.help}>
          <ChoiceChips label={q.title} value={log.flow} onChange={(v) => save({ flow: v })} options={FLOW_LABELS} />
        </Q>
      );
    case 'mucus':
      return (
        <Q title={q.title} help={q.help}>
          <ChoiceChips label={q.title} tone="sage" value={log.mucus} onChange={(v) => save({ mucus: v })} options={MUCUS_LABELS} />
        </Q>
      );
    case 'bbt':
      return (
        <Q title={q.title} help={q.help}>
          <div className="row">
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step={0.01}
              min={35}
              max={38.5}
              placeholder="36,45"
              value={bbt}
              onChange={(e) => setBbt(e.target.value)}
              onBlur={() => {
                const v = Number(bbt.replace(',', '.'));
                if (!bbt) save({ bbt: undefined });
                else if (v >= 35 && v <= 38.5) save({ bbt: Math.round(v * 100) / 100 });
              }}
              aria-label="Température basale en degrés Celsius"
              style={{ maxWidth: 140 }}
            />
            <span>°C</span>
          </div>
          {bbt && (Number(bbt.replace(',', '.')) < 35 || Number(bbt.replace(',', '.')) > 38.5) && <small className="faint">Valeur attendue entre 35 et 38,5 °C.</small>}
          {log.bbt && log.bbt >= 38 && <Notice>Une température de 38 °C ou plus correspond à de la fièvre et fausse la courbe. Si elle persiste, consulte.</Notice>}
        </Q>
      );
    case 'lh':
      return (
        <Q title={q.title}>
          <ChoiceChips label={q.title} value={log.lh} onChange={(v) => save({ lh: v })} options={LH_LABELS} />
        </Q>
      );
    case 'pregnancyTest':
      return (
        <Q title={q.title} help={q.help} id="test">
          <ChoiceChips label={q.title} value={log.pregnancyTest} onChange={(v) => save({ pregnancyTest: v })} options={PREG_TEST_LABELS} />
        </Q>
      );
    case 'intercourse':
      return (
        <Q title={q.title} help={q.help}>
          <ChoiceChips label={q.title} value={log.intercourse === undefined ? undefined : log.intercourse ? 'yes' : 'no'} onChange={(v) => save({ intercourse: v === undefined ? undefined : v === 'yes' })} options={[['yes', 'Oui'], ['no', 'Non']]} />
        </Q>
      );
    case 'libido':
      return (
        <Q title={q.title}>
          <ChoiceChips label={q.title} value={log.libido?.toString()} onChange={(v) => save({ libido: v ? (Number(v) as 1 | 2 | 3) : undefined })} options={LIBIDO_LABELS.map((l, i) => [String(i + 1), l] as [string, string])} />
        </Q>
      );
    case 'symptoms': {
      const current = log.symptoms ?? {};
      const keys: SymptomKey[] = showAll ? [...SYMPTOM_KEYS] : [...new Set([...(q.suggested ?? []), ...(Object.keys(current) as SymptomKey[])])];
      return (
        <Q title={q.title} help="Touche un symptôme pour indiquer son intensité : léger, modéré, intense, puis à nouveau pour l’effacer.">
          <div className="chips">
            {keys.map((k) => (
              <IntensityChip key={k} label={SYMPTOM_LABELS[k]} value={current[k] ?? 0} onChange={(v) => save({ symptoms: { ...current, [k]: v as Intensity } })} />
            ))}
          </div>
          <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Afficher moins' : 'Tous les symptômes'}
          </button>
        </Q>
      );
    }
    case 'digestive': {
      const dg = log.digestive ?? {};
      return (
        <Q title={q.title} help={q.help}>
          <div className="row-between">
            <span>Nombre de selles</span>
            <div className="row">
              <button className="icon-btn" aria-label="Moins" onClick={() => save({ digestive: { ...dg, stools: Math.max(0, (dg.stools ?? 1) - 1) } })}>
                −
              </button>
              <strong style={{ minWidth: 24, textAlign: 'center' }}>{dg.stools ?? '—'}</strong>
              <button className="icon-btn" aria-label="Plus" onClick={() => save({ digestive: { ...dg, stools: (dg.stools ?? 0) + 1 } })}>
                +
              </button>
            </div>
          </div>
          <div className="row-between">
            <span>Sang dans les selles</span>
            <ChoiceChips label="Sang dans les selles" value={dg.blood === undefined ? undefined : dg.blood ? 'y' : 'n'} onChange={(v) => save({ digestive: { ...dg, blood: v === undefined ? undefined : v === 'y' } })} options={[['n', 'Non'], ['y', 'Oui']]} />
          </div>
          <div className="row-between">
            <span>Urgences</span>
            <ChoiceChips label="Urgences" value={dg.urgency === undefined ? undefined : dg.urgency ? 'y' : 'n'} onChange={(v) => save({ digestive: { ...dg, urgency: v === undefined ? undefined : v === 'y' } })} options={[['n', 'Non'], ['y', 'Oui']]} />
          </div>
          {dg.blood && <Notice>Du sang dans les selles est à signaler à ton gastro-entérologue. En cas de saignement abondant, de fièvre ou de douleurs intenses, consulte rapidement.</Notice>}
        </Q>
      );
    }
    case 'activity': {
      const a = log.activity;
      return (
        <Q title={q.title}>
          <ChoiceChips label={q.title} value={a === undefined ? undefined : a.done ? 'y' : 'n'} onChange={(v) => save({ activity: v === undefined ? undefined : { ...a, done: v === 'y' } })} options={[['y', 'Oui'], ['n', 'Non']]} />
          {a?.done && (
            <div className="grid-2">
              <input className="input" placeholder="Type (marche, yoga…)" defaultValue={a.kind ?? ''} onBlur={(e) => save({ activity: { ...a, kind: e.target.value || undefined } })} />
              <input className="input" type="number" inputMode="numeric" placeholder="Minutes" defaultValue={a.minutes ?? ''} onBlur={(e) => save({ activity: { ...a, minutes: e.target.value ? Number(e.target.value) : undefined } })} />
            </div>
          )}
        </Q>
      );
    }
    case 'note':
      return (
        <Q title={q.title}>
          <textarea className="input" value={note} placeholder="Une sensation, un événement, une question pour ton médecin…" onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (log.note ?? '') && save({ note: note || undefined })} />
        </Q>
      );
  }
}
