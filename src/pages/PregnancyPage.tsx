import { Baby, CalendarClock, Pencil, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { formatDayMonth, formatLong, today } from '../domain/dates';
import { BASIS_LABELS, datePregnancy, formatSA } from '../domain/pregnancy';
import { maternityLeaveStart, prenatalSchedule } from '../domain/prenatal';
import { hasIBD, type PregnancyInfo } from '../domain/types';
import { useDerived, useStore } from '../state/context';
import { Empty, Notice, PageHead, Sheet } from '../ui/components';
import { PregnancyDatingEditor } from './editors';
import { Link } from 'react-router-dom';

export function PregnancyPage() {
  const d = useDerived();
  const store = useStore();
  const [edit, setEdit] = useState(false);
  const [week, setWeek] = useState<number | null>(null);
  if (d.profile.mode === 'postpartum') return <Postpartum />;
  if (d.profile.mode !== 'pregnancy' || !d.dating || !d.ga) {
    return (
      <div className="stack-lg">
        <PageHead title="Grossesse" />
        <Empty icon={<Baby size={32} />} title="Le mode grossesse n’est pas activé">
          Il se propose automatiquement lorsque tu notes un test de grossesse positif dans ton journal.
        </Empty>
      </div>
    );
  }
  const ga = d.ga;
  const dating = d.dating;
  const schedule = prenatalSchedule(dating, d.today);
  const sel = week ?? ga.currentWeek;
  const inWeek = schedule.filter((e) => e.fromSA <= sel - 1 + 0.99 && e.toSA >= sel - 1);
  return (
    <div className="stack-lg">
      <PageHead eyebrow={`Trimestre ${ga.trimester}`} title="Ma grossesse">
        <button className="icon-btn" onClick={() => setEdit(true)} aria-label="Modifier la datation">
          <Pencil size={16} />
        </button>
      </PageHead>
      <div className="card tint-rose stack">
        <div className="serif" style={{ fontSize: '2.2rem' }}>{formatSA(ga)}</div>
        <p className="muted">{ga.pregnancyWeeks} semaines de grossesse · {ga.currentWeek}e SA en cours</p>
        <div className="bar"><i style={{ width: `${ga.progress * 100}%` }} /></div>
        <p className="small">
          Terme estimé : <strong>{formatLong(dating.dueDateFR)}</strong> (41 SA, convention française) · 40 SA : {formatDayMonth(dating.dueDateIntl)}
        </p>
        <p className="tiny muted">Datation : {BASIS_LABELS[dating.basis]}{dating.approximate ? ' — approximative, à confirmer par l’échographie de datation' : ''}</p>
      </div>

      <div className="card stack">
        <h3>Frise des semaines</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(38px, 1fr))', gap: 6 }}>
          {Array.from({ length: 42 }, (_, i) => i + 1).map((w) => (
            <button
              key={w}
              onClick={() => setWeek(w)}
              aria-pressed={sel === w}
              className="chip"
              style={{
                justifyContent: 'center',
                padding: 0,
                minHeight: 38,
                background: w === ga.currentWeek ? 'var(--rose-deep)' : w < ga.currentWeek ? 'var(--rose-soft)' : undefined,
                color: w === ga.currentWeek ? '#fff' : undefined,
                outline: sel === w ? '2px solid var(--ink)' : undefined,
              }}
              aria-label={`Semaine ${w} d’aménorrhée`}
            >
              {w}
            </button>
          ))}
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <strong>{sel}e semaine d’aménorrhée · trimestre {sel <= 15 ? 1 : sel <= 29 ? 2 : 3}</strong>
          {inWeek.length ? (
            <ul className="bullets small">{inWeek.map((e) => <li key={e.id}>{e.title}{e.conditional ? ' (selon ta situation)' : ''}</li>)}</ul>
          ) : (
            <p className="small muted">Pas d’échéance de suivi prévue cette semaine.</p>
          )}
          <p className="tiny faint">Les pages détaillées semaine par semaine (développement du bébé, changements pour toi, conseils) seront ajoutées dans la prochaine version.</p>
        </div>
      </div>

      <div className="card stack">
        <h3>
          <CalendarClock size={18} /> Calendrier du suivi prénatal
        </h3>
        <ul className="list timeline">
          {schedule.map((e) => (
            <li key={e.id} style={{ opacity: e.status === 'done' ? 0.55 : 1 }}>
              <div className="row-between">
                <strong className="small">{e.title}</strong>
                {e.status === 'current' && <span className="badge sage">maintenant</span>}
                {e.status === 'done' && <span className="badge">passé</span>}
              </div>
              <div className="tiny muted">
                {e.fromSA === e.toSA ? `${e.fromSA} SA` : `${e.fromSA}–${e.toSA} SA`} · {formatDayMonth(e.from)}{e.from !== e.to ? ` – ${formatDayMonth(e.to)}` : ''}
                {e.conditional ? ' · selon ta situation' : ''}
              </div>
              {e.detail && <div className="small muted">{e.detail}</div>}
            </li>
          ))}
        </ul>
        <p className="small">Congé maternité prénatal (1er ou 2e enfant) : à partir du {formatLong(maternityLeaveStart(dating))}.</p>
        <p className="tiny faint">Calendrier indicatif d’après les recommandations françaises (HAS, Assurance maladie). Ton professionnel l’adaptera à ta situation.</p>
      </div>

      {hasIBD(d.profile) && (
        <Notice>
          Avec une RCH, un suivi coordonné entre ton gastro-entérologue et l’équipe obstétricale est recommandé pendant toute la grossesse. Ne modifie pas ton traitement sans leur avis. <Link to="/comprendre/rch-et-projet-bebe">En savoir plus</Link>
        </Notice>
      )}

      <div className="card tint-alert stack">
        <h3>
          <TriangleAlert size={18} /> Consulter en urgence (15 ou maternité)
        </h3>
        <ul className="bullets small">
          <li>Saignements abondants, ou perte de liquide</li>
          <li>Douleurs abdominales intenses ou contractions régulières avant terme</li>
          <li>Maux de tête intenses, troubles de la vue, gonflement brutal du visage ou des mains</li>
          <li>Fièvre au-delà de 38 °C</li>
          <li>Diminution nette des mouvements du bébé (au 3e trimestre)</li>
        </ul>
        <p className="tiny">En cas de doute, appelle ta maternité : c’est toujours légitime.</p>
      </div>

      <EndPregnancy />

      <DatingSheet open={edit} onClose={() => setEdit(false)} initial={store.profile.pregnancy!} />
    </div>
  );
}

function DatingSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: PregnancyInfo }) {
  const store = useStore();
  const [v, setV] = useState<Partial<PregnancyInfo>>(initial);
  const ok = !!datePregnancy(v);
  return (
    <Sheet open={open} onClose={onClose} title="Datation de la grossesse">
      <div className="stack">
        <PregnancyDatingEditor value={v} onChange={setV} />
        <button className="btn block" disabled={!ok} onClick={async () => (await store.updateProfile((p) => ({ ...p, pregnancy: { ...initial, ...v } as PregnancyInfo })), onClose())}>
          Enregistrer
        </button>
      </div>
    </Sheet>
  );
}

function EndPregnancy() {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [birth, setBirth] = useState(today());
  async function end(kind: 'birth' | 'stop') {
    await store.updateProfile((p) => {
      const preg = { ...p.pregnancy!, endedAt: kind === 'birth' ? birth : today(), birthDate: kind === 'birth' ? birth : undefined };
      return kind === 'birth' ? { ...p, mode: 'postpartum', pregnancy: preg } : { ...p, mode: 'ttc', pregnancy: undefined, pastPregnancies: [...(p.pastPregnancies ?? []), preg] };
    });
    setOpen(false);
  }
  return (
    <>
      <button className="btn ghost small" style={{ alignSelf: 'center' }} onClick={() => setOpen(true)}>
        Mettre à jour ma situation
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Ma situation">
        <div className="stack-lg">
          <div className="stack">
            <h3>Bébé est né</h3>
            <label className="field">
              <span>Date de naissance</span>
              <input className="input" type="date" max={today()} value={birth} onChange={(e) => setBirth(e.target.value)} />
            </label>
            <button className="btn" onClick={() => end('birth')}>Passer au suivi post-partum</button>
          </div>
          <div className="stack">
            <h3>La grossesse s’est arrêtée</h3>
            <p className="small muted">Nous en sommes désolés. Tu peux revenir au suivi de cycle à ton rythme ; les informations de cette grossesse sont conservées dans ton historique. N’hésite pas à en parler à ta sage-femme ou ton médecin.</p>
            <button className="btn secondary" onClick={() => end('stop')}>Revenir au suivi de cycle</button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

function Postpartum() {
  const store = useStore();
  const d = useDerived();
  const birth = d.profile.pregnancy?.birthDate;
  const days = birth ? Math.max(0, Math.round((Date.parse(d.today) - Date.parse(birth)) / 86400000)) : undefined;
  return (
    <div className="stack-lg">
      <PageHead eyebrow="Post-partum" title="Après la naissance" />
      {days !== undefined && (
        <div className="card tint-sage stack">
          <div className="serif" style={{ fontSize: '2rem' }}>{days < 14 ? `${days} jours` : `${Math.floor(days / 7)} semaines`}</div>
          <p className="muted">depuis la naissance, le {formatLong(birth!)}</p>
        </div>
      )}
      <div className="card stack">
        <h3>Rendez-vous à prévoir</h3>
        <ul className="bullets small">
          <li>Entretien postnatal précoce, entre la 4e et la 8e semaine, avec une sage-femme ou un médecin.</li>
          <li>Consultation postnatale dans les 6 à 8 semaines après l’accouchement.</li>
          <li>Rééducation du périnée si elle t’est prescrite.</li>
          {hasIBD(d.profile) && <li>Point avec ton gastro-entérologue, notamment pour l’allaitement et la vaccination de ton bébé.</li>}
        </ul>
      </div>
      <div className="card tint-alert stack">
        <h3><TriangleAlert size={18} /> Consulter sans attendre</h3>
        <ul className="bullets small">
          <li>Saignements qui augmentent, caillots volumineux, ou besoin de changer de protection toutes les heures</li>
          <li>Fièvre au-delà de 38 °C, douleur ou rougeur d’un sein, d’une cicatrice</li>
          <li>Douleur d’un mollet, essoufflement, douleur dans la poitrine (appelle le 15)</li>
          <li>Tristesse, anxiété ou découragement qui durent plus de deux semaines, ou idées noires : parles-en vite à un professionnel. Le 3114 répond 24 h/24.</li>
        </ul>
      </div>
      <p className="small muted">Le journal quotidien reste disponible pour suivre ta récupération, ton sommeil et ton humeur. Un suivi post-partum plus complet arrivera dans une prochaine version.</p>
      <button className="btn secondary" onClick={() => store.updateProfile((p) => ({ ...p, mode: 'ttc', pastPregnancies: [...(p.pastPregnancies ?? []), p.pregnancy!].filter(Boolean), pregnancy: undefined }))}>
        Revenir au suivi de cycle
      </button>
    </div>
  );
}
