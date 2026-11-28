import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Condition, MedicalProfile, PregnancyInfo, Treatment } from '../domain/types';
import { uid } from '../state/store';
import { Field } from '../ui/components';

export const CONDITION_PRESETS: { name: string; code: Condition['code'] }[] = [
  { name: 'Rectocolite hémorragique (RCH)', code: 'ibd_uc' },
  { name: 'Maladie de Crohn', code: 'ibd_crohn' },
  { name: 'Endométriose', code: 'other' },
  { name: 'SOPK', code: 'other' },
  { name: 'Hypothyroïdie', code: 'other' },
  { name: 'Diabète', code: 'other' },
  { name: 'Asthme', code: 'other' },
];

function ListEditor({ items, onChange, placeholder, kind }: { items: Treatment[]; onChange: (t: Treatment[]) => void; placeholder: string; kind: 'trt' | 'sup' }) {
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [freq, setFreq] = useState('');
  const add = () => {
    if (!name.trim()) return;
    onChange([...items, { id: uid(kind), name: name.trim(), dosage: dosage.trim() || undefined, frequency: freq.trim() || undefined }]);
    setName('');
    setDosage('');
    setFreq('');
  };
  return (
    <div className="stack">
      {items.length > 0 && (
        <ul className="list">
          {items.map((t) => (
            <li key={t.id} className="row-between">
              <div>
                <div style={{ fontWeight: 600 }}>{t.name}</div>
                <div className="small muted">{[t.dosage, t.frequency].filter(Boolean).join(' · ') || '—'}</div>
              </div>
              <button type="button" className="icon-btn" aria-label={`Retirer ${t.name}`} onClick={() => onChange(items.filter((x) => x.id !== t.id))}>
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="stack" style={{ gap: 8 }}>
        <input className="input" placeholder={placeholder} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <div className="grid-2">
          <input className="input" placeholder="Dosage (facultatif)" value={dosage} onChange={(e) => setDosage(e.target.value)} />
          <input className="input" placeholder="Fréquence (facultatif)" value={freq} onChange={(e) => setFreq(e.target.value)} />
        </div>
        <button type="button" className="btn secondary small" onClick={add} disabled={!name.trim()}>
          <Plus size={16} /> Ajouter
        </button>
      </div>
    </div>
  );
}

export function MedicalEditor({ value, onChange }: { value: MedicalProfile; onChange: (m: MedicalProfile) => void }) {
  const [custom, setCustom] = useState('');
  const has = (name: string) => value.conditions.some((c) => c.name === name);
  const toggle = (name: string, code: Condition['code']) =>
    onChange({ ...value, conditions: has(name) ? value.conditions.filter((c) => c.name !== name) : [...value.conditions, { id: uid('cond'), name, code }] });
  const set = <K extends keyof MedicalProfile>(k: K, v: MedicalProfile[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="stack-lg">
      <div className="stack">
        <h3>Maladies chroniques</h3>
        <div className="chips">
          {CONDITION_PRESETS.map((c) => (
            <button key={c.name} type="button" className="chip" aria-pressed={has(c.name)} onClick={() => toggle(c.name, c.code)}>
              {c.name}
            </button>
          ))}
          {value.conditions
            .filter((c) => !CONDITION_PRESETS.some((p) => p.name === c.name))
            .map((c) => (
              <button key={c.id} type="button" className="chip" aria-pressed onClick={() => toggle(c.name, c.code)}>
                {c.name}
              </button>
            ))}
        </div>
        <div className="row">
          <input className="input" placeholder="Autre maladie" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <button type="button" className="btn secondary small" disabled={!custom.trim()} onClick={() => (toggle(custom.trim(), 'other'), setCustom(''))}>
            Ajouter
          </button>
        </div>
        {value.conditions.map((c) => (
          <Field key={c.id} label={`État actuel — ${c.name}`}>
            <input className="input" placeholder="ex. en rémission depuis 2024" value={c.status ?? ''} onChange={(e) => set('conditions', value.conditions.map((x) => (x.id === c.id ? { ...x, status: e.target.value } : x)))} />
          </Field>
        ))}
      </div>
      <div className="stack">
        <h3>Traitements en cours</h3>
        <p className="small muted">Nom du médicament tel qu’il figure sur l’ordonnance (ex. ustekinumab / Stelara).</p>
        <ListEditor items={value.treatments} onChange={(t) => set('treatments', t)} placeholder="Médicament" kind="trt" />
      </div>
      <div className="stack">
        <h3>Vitamines et compléments</h3>
        <ListEditor items={value.supplements} onChange={(t) => set('supplements', t)} placeholder="ex. Acide folique" kind="sup" />
      </div>
      <Field label="Allergies">
        <input className="input" value={value.allergies} onChange={(e) => set('allergies', e.target.value)} />
      </Field>
      <Field label="Intolérances">
        <input className="input" value={value.intolerances} onChange={(e) => set('intolerances', e.target.value)} />
      </Field>
      <Field label="Antécédents médicaux et chirurgicaux">
        <textarea className="input" value={value.surgicalHistory} onChange={(e) => set('surgicalHistory', e.target.value)} />
      </Field>
      <Field label="Antécédents gynécologiques et obstétricaux">
        <textarea className="input" value={value.gynecoHistory} onChange={(e) => set('gynecoHistory', e.target.value)} />
      </Field>
      <Field label="Autres informations importantes">
        <textarea className="input" value={value.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>
    </div>
  );
}

export function PregnancyDatingEditor({ value, onChange }: { value: Partial<PregnancyInfo>; onChange: (v: Partial<PregnancyInfo>) => void }) {
  const set = <K extends keyof PregnancyInfo>(k: K, v: PregnancyInfo[K] | undefined) => onChange({ ...value, [k]: v || undefined });
  const gaW = value.ultrasoundGADays !== undefined ? Math.floor(value.ultrasoundGADays / 7) : '';
  const gaD = value.ultrasoundGADays !== undefined ? value.ultrasoundGADays % 7 : '';
  const setGA = (w: number | '', d: number | '') => set('ultrasoundGADays', w === '' ? undefined : Number(w) * 7 + Number(d || 0));
  return (
    <div className="stack">
      <Field label="Date du test positif">
        <input className="input" type="date" value={value.positiveTestDate ?? ''} onChange={(e) => set('positiveTestDate', e.target.value)} />
      </Field>
      <Field label="Date des dernières règles">
        <input className="input" type="date" value={value.lmp ?? ''} onChange={(e) => set('lmp', e.target.value)} />
      </Field>
      <Field label="Date de conception, si connue">
        <input className="input" type="date" value={value.conceptionDate ?? ''} onChange={(e) => set('conceptionDate', e.target.value)} />
      </Field>
      <Field label="Échographie de datation : date">
        <input className="input" type="date" value={value.ultrasoundDate ?? ''} onChange={(e) => set('ultrasoundDate', e.target.value)} />
      </Field>
      <div className="grid-2">
        <Field label="Âge mesuré (SA)">
          <input className="input" type="number" min={5} max={20} value={gaW} onChange={(e) => setGA(e.target.value === '' ? '' : Number(e.target.value), gaD)} />
        </Field>
        <Field label="+ jours">
          <input className="input" type="number" min={0} max={6} value={gaD} onChange={(e) => setGA(gaW, e.target.value === '' ? '' : Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Date prévue d’accouchement donnée par ton professionnel" hint="Prioritaire sur tous les calculs lorsqu’elle est renseignée.">
        <input className="input" type="date" value={value.dueDateFromProfessional ?? ''} onChange={(e) => set('dueDateFromProfessional', e.target.value)} />
      </Field>
    </div>
  );
}
