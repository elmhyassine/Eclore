import { ArrowRight, ChevronLeft, ChevronRight, Eye, HelpCircle, ListChecks, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { addDays, formatDayMonth, isValidISO, startOfWeek, weekdayName } from '../domain/dates';
import { fr, weeklyReview, type Metric } from '../domain/weekly';
import { useDerived, useStore } from '../state/context';
import { Bars } from '../ui/charts';
import { Notice } from '../ui/components';

export function WeeklyPage() {
  const { week } = useParams();
  const store = useStore();
  const d = useDerived();
  const navigate = useNavigate();
  const ws = startOfWeek(week && isValidISO(week) ? week : d.today);
  const r = weeklyReview(ws, store.logList, { periods: store.periods, usualCycleLength: d.profile.usualCycleLength, usualPeriodLength: d.profile.usualPeriodLength }, d.profile, d.today);
  const [note, setNote] = useState(store.weekNotes.get(ws)?.note ?? '');
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const short = (x: string) => weekdayName(x).slice(0, 3);

  return (
    <div className="stack-lg" key={ws}>
      <header className="page-head rise">
        <div className="row-between">
          <button className="icon-btn" onClick={() => navigate(`/suivi/bilan/${addDays(ws, -7)}`)} aria-label="Semaine précédente">
            <ChevronLeft size={18} />
          </button>
          <div className="center">
            <div className="eyebrow">{r.complete ? 'Bilan hebdomadaire' : 'Bilan en cours'}</div>
            <h2>
              {formatDayMonth(ws)} – {formatDayMonth(r.weekEnd)}
            </h2>
          </div>
          <button className="icon-btn" disabled={addDays(ws, 7) > d.today} onClick={() => navigate(`/suivi/bilan/${addDays(ws, 7)}`)} aria-label="Semaine suivante">
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      <div className="card tint-rose stack">
        <h3>
          <Sparkles size={18} /> Compte rendu
        </h3>
        {r.narrative.map((s, i) => (
          <p key={i}>{s}</p>
        ))}
        {!r.complete && <p className="tiny muted">Le bilan sera complet {weekdayName(r.weekEnd)} soir. Il est calculé uniquement à partir de ce que tu as renseigné.</p>}
      </div>

      {r.daysLogged > 0 && (
        <>
          <div className="card stack">
            <h3>Récapitulatif</h3>
            <div className="stats">
              <div className="stat"><span className="v">{r.daysLogged}/{r.daysElapsed}</span><span className="l">jours renseignés</span></div>
              <MetricStat label="énergie moyenne" m={r.energy} />
              <MetricStat label="sommeil moyen" m={r.sleep} />
              <MetricStat label="humeur moyenne" m={r.mood} />
            </div>
            <div className="grid-2">
              <div>
                <div className="small muted">Énergie</div>
                <Bars data={days.map((x, i) => ({ label: short(x), value: r.energy.series[i], title: weekdayName(x) }))} max={5} unit="/5" height={80} />
              </div>
              <div>
                <div className="small muted">Sommeil</div>
                <Bars data={days.map((x, i) => ({ label: short(x), value: r.sleep.series[i], title: weekdayName(x) }))} max={5} unit="/5" height={80} color="var(--sage)" />
              </div>
            </div>
          </div>

          <div className="card stack">
            <h3>Analyse</h3>
            {r.symptoms.length ? (
              <ul className="list">
                {r.symptoms.map((s) => (
                  <li key={s.key} className="row-between">
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {s.label} {r.newSymptoms.some((n) => n.key === s.key) && <span className="badge gold">nouveau</span>} {s.days >= 3 && <span className="badge rose">récurrent</span>}
                      </div>
                      <div className="small muted">{s.dates.map((x) => weekdayName(x)).join(', ')} · intensité max {s.maxIntensity}/3</div>
                    </div>
                    <span className="small">
                      {s.days} j <span className="faint">(sem. préc. : {s.previousDays})</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted">Aucun symptôme signalé.</p>
            )}
            {r.goneSymptoms.length > 0 && <p className="small muted">Signalés la semaine précédente mais pas cette semaine : {r.goneSymptoms.map((g) => g.label.toLowerCase()).join(', ')}.</p>}
            {(r.fertility.fertileMucusDates.length > 0 || r.fertility.lhTests > 0 || r.fertility.bbtCount > 0) && (
              <div className="stack" style={{ gap: 4 }}>
                <strong className="small">Observations de fertilité</strong>
                <ul className="bullets small">
                  {r.fertility.fertileMucusDates.length > 0 && <li>Glaire fertile : {r.fertility.fertileMucusDates.map((x) => weekdayName(x)).join(', ')}</li>}
                  {r.fertility.lhTests > 0 && <li>{r.fertility.lhTests} test{r.fertility.lhTests > 1 ? 's' : ''} LH, dont {r.fertility.lhPositiveDates.length} positif{r.fertility.lhPositiveDates.length > 1 ? 's' : ''}</li>}
                  {r.fertility.bbtCount > 0 && <li>{r.fertility.bbtCount} relevé{r.fertility.bbtCount > 1 ? 's' : ''} de température</li>}
                  {d.profile.settings.showSexualActivity && r.fertility.intercourseDates.length > 0 && <li>{r.fertility.intercourseDates.length} rapport{r.fertility.intercourseDates.length > 1 ? 's' : ''} noté{r.fertility.intercourseDates.length > 1 ? 's' : ''}</li>}
                </ul>
              </div>
            )}
          </div>
        </>
      )}

      {r.events.length > 0 && (
        <div className="card stack">
          <h3>Événements</h3>
          <ul className="bullets small">{r.events.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}

      {r.watch.length > 0 && (
        <div className="card tint-gold stack">
          <h3>
            <Eye size={18} /> Points à surveiller
          </h3>
          <ul className="bullets small">{r.watch.map((e) => <li key={e}>{e}</li>)}</ul>
          <p className="tiny muted">Ces remarques décrivent tes saisies, elles ne constituent pas un diagnostic.</p>
        </div>
      )}

      {(r.missingInfo.length > 0 || r.followUps.length > 0) && (
        <div className="card stack">
          <h3>
            <HelpCircle size={18} /> À compléter
          </h3>
          {r.missingInfo.length > 0 && <ul className="bullets small">{r.missingInfo.map((e) => <li key={e}>{e}</li>)}</ul>}
          {r.followUps.map((f) => (
            <div key={f.id} className="notice">
              <div className="stack" style={{ gap: 6 }}>
                <span>{f.text}</span>
                {f.action && (
                  <Link to={f.action.to} className="small">
                    {f.action.label} <ArrowRight size={12} />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card stack">
        <h3>
          <ListChecks size={18} /> Prochaines étapes
        </h3>
        <ul className="bullets small">{r.nextSteps.map((e) => <li key={e}>{e}</li>)}</ul>
      </div>

      <div className="card stack">
        <h3>Ma note de la semaine</h3>
        <textarea className="input" placeholder="Ce que tu retiens de ta semaine, une question à poser…" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (store.weekNotes.get(ws)?.note ?? '') && store.saveWeekNote(ws, note)} />
      </div>
      <Notice>Ce bilan est calculé à partir de tes seules saisies : il ne remplace pas l’avis d’un professionnel de santé.</Notice>
    </div>
  );
}

function MetricStat({ label, m }: { label: string; m: Metric }) {
  return (
    <div className="stat">
      <span className="v">{m.avg !== undefined ? `${fr(m.avg)}/5` : '—'}</span>
      <span className="l">
        {label}
        {m.delta !== undefined && Math.abs(m.delta) >= 0.3 && ` · ${m.delta > 0 ? '↑' : '↓'} ${Math.abs(m.delta)} vs sem. préc.`.replace('.', ',').replace('préc,', 'préc.')}
      </span>
    </div>
  );
}
