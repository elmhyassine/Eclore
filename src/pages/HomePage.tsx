import { ArrowRight, CalendarHeart, CheckCircle2, ClipboardList, Droplet, Lightbulb, Sparkles, TestTube2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { advice } from './homeHelpers';
import { CONFIDENCE_LABELS, OVULATION_LABELS, PHASE_LABELS } from '../domain/cycles';
import { addDays, diffDays, formatDayMonth, formatLong, startOfWeek } from '../domain/dates';
import { SYMPTOM_LABELS } from '../domain/labels';
import { formatSA, BASIS_LABELS } from '../domain/pregnancy';
import type { SymptomKey } from '../domain/types';
import { useDerived, useStore } from '../state/context';
import { DID_YOU_KNOW } from '../content/articles';
import { CycleRing } from '../ui/charts';
import { Notice } from '../ui/components';
import { PeriodSheet } from './sheets';
import { prenatalSchedule } from '../domain/prenatal';

export function HomePage() {
  const store = useStore();
  const d = useDerived();
  const [periodOpen, setPeriodOpen] = useState(false);
  const p = d.profile;
  const name = p.firstName ? `, ${p.firstName}` : '';
  const hour = new Date().getHours();
  const hello = hour < 5 || hour >= 18 ? 'Bonsoir' : 'Bonjour';
  const todayLog = store.logs.get(d.today);
  const dyk = DID_YOU_KNOW[Math.abs(diffDays('2026-01-01', d.today)) % DID_YOU_KNOW.length];

  const recent = store.logList.filter((l) => l.date <= d.today && diffDays(l.date, d.today) <= 3 && l.symptoms && Object.keys(l.symptoms).length).slice(-3).reverse();
  const reminderDue = p.settings.dailyReminder && !todayLog && new Date().toTimeString().slice(0, 5) >= p.settings.reminderTime;

  return (
    <div className="stack-lg">
      <header className="page-head rise">
        <div className="eyebrow">{formatLong(d.today)}</div>
        <h1>
          {hello}
          {name}
        </h1>
      </header>

      {(p.mode === 'pregnancy' || p.mode === 'postpartum') && d.dating && d.ga ? <PregnancyHome /> : <CycleHome onPeriod={() => setPeriodOpen(true)} />}

      <Link to={`/suivi/jour/${d.today}`} className="card card-link rise" style={{ background: todayLog ? 'var(--sage-soft)' : reminderDue ? 'var(--gold-soft)' : undefined }}>
        <div className="row-between">
          <div className="row">
            {todayLog ? <CheckCircle2 size={22} color="var(--sage-deep)" /> : <ClipboardList size={22} color="var(--rose-deep)" />}
            <div>
              <h3>{todayLog ? 'Journal du jour complété' : 'Ton questionnaire du jour'}</h3>
              <p className="small muted">{todayLog ? 'Tu peux encore le modifier.' : '2 à 3 minutes, toutes les questions sont facultatives.'}</p>
            </div>
          </div>
          <ArrowRight size={18} />
        </div>
      </Link>

      {recent.length > 0 && (
        <div className="card">
          <div className="card-title">
            <h3>Derniers symptômes</h3>
            <Link to="/suivi" className="small">
              Historique
            </Link>
          </div>
          <div className="chips">
            {recent.flatMap((l) =>
              (Object.entries(l.symptoms ?? {}) as [SymptomKey, number][]).map(([k, v]) => (
                <span key={l.date + k} className="badge rose">
                  {SYMPTOM_LABELS[k]} · {'●'.repeat(v)} · {formatDayMonth(l.date)}
                </span>
              )),
            )}
          </div>
        </div>
      )}

      {advice(store, d).length > 0 && (
        <div className="card">
          <div className="card-title">
            <h3>
              <Lightbulb size={18} color="var(--gold)" /> Prochaines étapes
            </h3>
          </div>
          <ul className="list">
            {advice(store, d).map((t) => (
              <li key={t.id} className="stack" style={{ gap: 4 }}>
                <span>{t.text}</span>
                {t.link && (
                  <Link to={t.link.to} className="small">
                    {t.link.label} →
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link to={`/suivi/bilan/${startOfWeek(d.today)}`} className="card card-link">
        <div className="row-between">
          <div className="row">
            <CalendarHeart size={22} color="var(--terra)" />
            <div>
              <h3>Bilan de la semaine</h3>
              <p className="small muted">
                {new Date().getDay() === p.settings.weeklyReviewDay ? 'Disponible aujourd’hui' : `Prochain bilan complet ${formatDayMonth(addDays(startOfWeek(d.today), 6))}`} · aperçu en cours de semaine
              </p>
            </div>
          </div>
          <ArrowRight size={18} />
        </div>
      </Link>

      <div className="card tint-gold">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <Sparkles size={18} style={{ flexShrink: 0, marginTop: 3 }} />
          <div className="stack" style={{ gap: 4 }}>
            <strong>Le savais-tu ?</strong>
            <p className="small">{dyk.text}</p>
            <a className="tiny" href={dyk.source.url} target="_blank" rel="noreferrer">
              Source : {dyk.source.label}
            </a>
          </div>
        </div>
      </div>

      <PeriodSheet key={periodOpen ? 'o' : 'c'} open={periodOpen} onClose={() => setPeriodOpen(false)} />
    </div>
  );
}

function CycleHome({ onPeriod }: { onPeriod: () => void }) {
  const d = useDerived();
  const store = useStore();
  if (!d.status) {
    return (
      <div className="card tint-rose stack rise">
        <h2>Commençons par tes règles</h2>
        <p className="muted">Indique le premier jour de tes dernières règles : l’application pourra estimer ton cycle, ta fenêtre fertile et tes prochaines règles. Sans cette date, aucune prévision n’est affichée.</p>
        <button className="btn" onClick={onPeriod}>
          <Droplet size={16} /> Ajouter mes dernières règles
        </button>
      </div>
    );
  }
  const s = d.status;
  const pr = s.prediction;
  const last = store.periods.at(-1);
  const periodEnd = last?.end;
  const lowConf = pr.confidence === 'low';
  return (
    <>
      <div className="card rise stack">
        <CycleRing
          prediction={pr}
          cycleDay={s.cycleDay}
          periodEnd={periodEnd}
          label={
            <>
              <span className="tiny faint" style={{ textTransform: 'uppercase', letterSpacing: '.1em' }}>
                Jour
              </span>
              <span className="serif" style={{ fontSize: '3rem', lineHeight: 1 }}>
                {s.cycleDay}
              </span>
            </>
          }
          sub={<span className="small muted">{PHASE_LABELS[s.phase]}</span>}
        />
        <div className="legend" style={{ justifyContent: 'center' }}>
          <span>
            <i style={{ background: 'var(--terra)' }} /> Règles
          </span>
          <span>
            <i style={{ background: 'var(--sage)' }} /> Fenêtre fertile estimée
          </span>
          <span>
            <i style={{ border: '2px solid var(--sage-deep)' }} /> Ovulation
          </span>
        </div>
        <div className="stats" style={{ marginTop: 8 }}>
          <div className="stat">
            <span className="v">{s.daysLate > 0 ? `+${s.daysLate} j` : `${s.daysUntilNextPeriod} j`}</span>
            <span className="l">{s.daysLate > 0 ? 'depuis les règles attendues' : `avant les règles · ${formatDayMonth(pr.nextPeriod)}`}</span>
          </div>
          <div className="stat">
            <span className="v" style={{ fontSize: '1.15rem' }}>
              {formatDayMonth(pr.fertileStart)} – {formatDayMonth(pr.fertileEnd)}
            </span>
            <span className="l">fenêtre fertile estimée</span>
          </div>
          <div className="stat">
            <span className="v" style={{ fontSize: '1.15rem' }}>
              {formatDayMonth(pr.ovulation)}
            </span>
            <span className="l">ovulation · {OVULATION_LABELS[pr.ovulationStatus].toLowerCase()}</span>
          </div>
        </div>
        <div className="row wrap">
          <span className={`badge ${lowConf ? 'gold' : 'sage'}`}>Fiabilité : {CONFIDENCE_LABELS[pr.confidence]}</span>
          <span className="badge">{pr.basis === 'history' ? `Basé sur ${pr.cyclesUsed} cycle${pr.cyclesUsed > 1 ? 's' : ''}` : pr.basis === 'declared' ? 'Basé sur ta durée habituelle' : 'Cycle type de 28 jours'}</span>
        </div>
        {lowConf && (
          <Notice tone="gold">
            {pr.basis === 'history' && pr.cyclesUsed >= 3
              ? 'Tes cycles varient : la fenêtre fertile est élargie pour en tenir compte. Les observations (glaire, tests LH) aident à la préciser.'
              : 'Estimation approximative : il faut au moins 3 cycles enregistrés pour des prévisions plus fines.'}
          </Notice>
        )}
      </div>
      {s.daysLate > 0 && (
        <div className="card tint-rose stack">
          <h3>Tes règles sont attendues depuis {s.daysLate} jour{s.daysLate > 1 ? 's' : ''}</h3>
          <p className="small">Un léger décalage est fréquent. Si tu le souhaites, un test urinaire est fiable dès maintenant.</p>
          <div className="row wrap">
            <button className="btn small" onClick={onPeriod}>
              <Droplet size={14} /> Mes règles ont commencé
            </button>
            <Link className="btn secondary small" to={`/suivi/jour/${d.today}#test`}>
              <TestTube2 size={14} /> Noter un test
            </Link>
          </div>
        </div>
      )}
      {s.phase !== 'late' && s.phase !== 'menstruation' && (
        <button className="btn secondary" onClick={onPeriod}>
          <Droplet size={16} /> Mes règles ont commencé
        </button>
      )}
    </>
  );
}

function PregnancyHome() {
  const d = useDerived();
  const ga = d.ga!;
  const dating = d.dating!;
  const upcoming = prenatalSchedule(dating, d.today).filter((e) => e.status === 'current' || e.status === 'upcoming').slice(0, 3);
  return (
    <>
      <div className="card tint-rose rise stack">
        <div className="eyebrow tiny faint" style={{ textTransform: 'uppercase', letterSpacing: '.1em' }}>
          Trimestre {ga.trimester}
        </div>
        <div className="serif" style={{ fontSize: '2.4rem', lineHeight: 1.1 }}>
          {formatSA(ga)}
        </div>
        <p className="muted">
          {ga.currentWeek}e semaine d’aménorrhée en cours · {ga.pregnancyWeeks} semaines de grossesse
        </p>
        <div className="bar" aria-label="Avancement de la grossesse">
          <i style={{ width: `${ga.progress * 100}%` }} />
        </div>
        <div className="row-between small">
          <span>Terme estimé : {formatLong(dating.dueDateFR)}</span>
          <span className="muted">J−{Math.max(0, ga.daysToTerm)}</span>
        </div>
        <span className="tiny muted">
          Datation : {BASIS_LABELS[dating.basis]}
          {dating.approximate ? ' (approximative)' : ''}
        </span>
        <Link to="/grossesse" className="btn small" style={{ alignSelf: 'flex-start' }}>
          Ma semaine en détail <ArrowRight size={14} />
        </Link>
      </div>
      {upcoming.length > 0 && (
        <div className="card">
          <div className="card-title">
            <h3>Prochaines échéances</h3>
          </div>
          <ul className="list">
            {upcoming.map((e) => (
              <li key={e.id}>
                <div style={{ fontWeight: 600 }}>{e.title}</div>
                <div className="small muted">
                  {formatDayMonth(e.from)} – {formatDayMonth(e.to)} {e.status === 'current' && <span className="badge sage">maintenant</span>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
