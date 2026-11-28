import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { today, type ISODate } from '../domain/dates';
import { datePregnancy, formatSA, gestationalAge, BASIS_LABELS } from '../domain/pregnancy';
import { formatLong } from '../domain/dates';
import type { Intensity, Period, PregnancyInfo } from '../domain/types';
import { useStore } from '../state/context';
import { ChoiceChips, ConfirmButton, Field, Notice, Sheet } from '../ui/components';
import { PregnancyDatingEditor } from './editors';

export function PeriodSheet({ open, onClose, period, defaultStart }: { open: boolean; onClose: () => void; period?: Period; defaultStart?: ISODate }) {
  const store = useStore();
  const [start, setStart] = useState<ISODate>(period?.start ?? defaultStart ?? today());
  const [end, setEnd] = useState<ISODate | ''>(period?.end ?? '');
  const [intensity, setIntensity] = useState(period?.intensity);
  const [pain, setPain] = useState<Intensity | undefined>(period?.pain);
  const [note, setNote] = useState(period?.note ?? '');
  const [error, setError] = useState('');
  const t = today();

  async function save() {
    setError('');
    try {
      await store.savePeriod({ id: period?.id, start, end: end || undefined, intensity, pain, note: note || undefined });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function remove() {
    if (!period) return;
    await store.deletePeriod(period.id);
    onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title={period ? 'Modifier les règles' : 'Enregistrer des règles'}>
      <div className="stack">
        <div className="grid-2">
          <Field label="Premier jour">
            <input className="input" type="date" max={t} value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Dernier jour" hint="Laisse vide si en cours.">
            <input className="input" type="date" min={start} max={t} value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <Field label="Intensité des saignements">
          <ChoiceChips label="Intensité" value={intensity} onChange={setIntensity} options={{ light: 'Légers', medium: 'Moyens', heavy: 'Abondants' }} />
        </Field>
        <Field label="Douleurs menstruelles">
          <ChoiceChips label="Douleurs" value={pain === undefined ? undefined : String(pain)} onChange={(v) => setPain(v === undefined ? undefined : (Number(v) as Intensity))} options={[['0', 'Aucune'], ['1', 'Légères'], ['2', 'Modérées'], ['3', 'Intenses']]} />
        </Field>
        <Field label="Note">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {pain === 3 && <Notice>Des règles très douloureuses qui t’empêchent de mener tes activités méritent d’être évoquées avec ton médecin ou ta sage-femme.</Notice>}
        {error && <Notice tone="alert">{error}</Notice>}
        <button className="btn block" onClick={save}>
          Enregistrer
        </button>
        {period && (
          <ConfirmButton className="btn ghost block" icon={<Trash2 size={16} />} label="Supprimer ces règles" confirmLabel="Confirmer la suppression" onConfirm={remove} />
        )}
      </div>
    </Sheet>
  );
}

export function PregnancySwitchSheet({ open, onClose, testDate }: { open: boolean; onClose: () => void; testDate?: ISODate }) {
  const store = useStore();
  const navigate = useNavigate();
  const last = store.periods.at(-1);
  const [info, setInfo] = useState<Partial<PregnancyInfo>>({ positiveTestDate: testDate, lmp: last?.start });
  const dating = datePregnancy(info, store.profile.usualCycleLength);
  const ga = dating ? gestationalAge(dating, today()) : undefined;
  const plausible = !ga || (ga.totalDays >= 14 && ga.totalDays <= 44 * 7);

  async function confirm() {
    await store.updateProfile((p) => ({ ...p, mode: 'pregnancy', pregnancy: { ...info, confirmedAt: new Date().toISOString() } }));
    onClose();
    navigate('/grossesse');
  }
  return (
    <Sheet open={open} onClose={onClose} title="Passer en mode grossesse">
      <div className="stack">
        <p className="muted">Félicitations pour ce test. Une prise de sang (dosage de bêta-hCG) et une consultation permettront de confirmer la grossesse et sa datation.</p>
        <PregnancyDatingEditor value={info} onChange={setInfo} />
        {dating && ga && (
          <div className="card tint-sage stack" style={{ gap: 4 }}>
            <strong>{formatSA(ga)} aujourd’hui</strong>
            <span className="small">Terme estimé (France, 41 SA) : {formatLong(dating.dueDateFR)}</span>
            <span className="tiny muted">Base : {BASIS_LABELS[dating.basis]}{dating.approximate ? ' · approximatif' : ''}</span>
          </div>
        )}
        {!plausible && <Notice tone="alert">Les dates saisies donnent une durée de grossesse inhabituelle. Vérifie-les.</Notice>}
        <button className="btn block" disabled={!dating || !plausible} onClick={confirm}>
          Confirmer et passer en mode grossesse
        </button>
        <p className="tiny faint center">Tu pourras revenir au suivi de cycle à tout moment depuis ton profil. Ton historique est conservé.</p>
      </div>
    </Sheet>
  );
}
