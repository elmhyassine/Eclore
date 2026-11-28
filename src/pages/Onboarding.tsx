import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { addDays, formatLong, isValidISO, today, type ISODate } from '../domain/dates';
import type { Mode, PregnancyInfo, Profile } from '../domain/types';
import { useStore } from '../state/context';
import { ChoiceChips, Field, Notice, SettingRow, Switch } from '../ui/components';
import { MedicalEditor, PregnancyDatingEditor } from './editors';

const GOALS: [string, string][] = [
  ['conceive', 'Concevoir un bébé'],
  ['understand', 'Mieux comprendre mon cycle'],
  ['prepare', 'Préparer ma grossesse'],
  ['health', 'Suivre ma santé au quotidien'],
];
const CONTRACEPTIONS = ['Pilule combinée', 'Pilule progestative', 'Stérilet hormonal', 'Stérilet au cuivre', 'Implant', 'Anneau / patch', 'Injection', 'Préservatif / naturelle', 'Aucune'];

export function Onboarding() {
  const store = useStore();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>(() => structuredClone(store.profile));
  const [lmp, setLmp] = useState<ISODate | ''>('');
  const [lmpEnd, setLmpEnd] = useState<ISODate | ''>('');
  const [history, setHistory] = useState<ISODate[]>([]);
  const [newHist, setNewHist] = useState('');
  const [preg, setPreg] = useState<Partial<PregnancyInfo>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pregnant = p.mode === 'pregnancy';
  const steps = ['Bienvenue', 'Toi', 'Contraception', pregnant ? 'Grossesse' : 'Cycles', 'Santé', 'Suivi'];
  const t = today();

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));

  async function finish() {
    setSaving(true);
    setError('');
    try {
      const starts = [...new Set([...(lmp ? [lmp] : []), ...history])].filter((d) => isValidISO(d) && d <= t).sort();
      for (const s of starts) {
        if (store.periods.some((x) => x.start === s)) continue;
        await store.savePeriod({ start: s, end: s === lmp && lmpEnd && lmpEnd >= s ? lmpEnd : undefined });
      }
      const profile: Profile = { ...p, onboardingDone: true };
      if (pregnant) profile.pregnancy = { ...preg, lmp: preg.lmp || lmp || undefined, confirmedAt: new Date().toISOString() };
      await store.saveProfile(profile);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  const next = () => (step < steps.length - 1 ? setStep(step + 1) : finish());

  return (
    <div className="main" style={{ marginLeft: 'auto', paddingBottom: 40 }}>
      <div className="stack-lg rise" key={step}>
        <div className="row-between">
          <button className="icon-btn" onClick={() => setStep(Math.max(0, step - 1))} aria-label="Étape précédente" style={{ visibility: step ? 'visible' : 'hidden' }}>
            <ArrowLeft size={18} />
          </button>
          <div className="step-dots" aria-label={`Étape ${step + 1} sur ${steps.length}`}>
            {steps.map((s, i) => (
              <i key={s} className={i === step ? 'on' : ''} />
            ))}
          </div>
          <button className="btn ghost small" onClick={next}>
            Passer
          </button>
        </div>

        {step === 0 && (
          <div className="stack-lg">
            <div className="stack">
              <div className="logo">
                É<em>clore</em>
              </div>
              <h1>Bienvenue. Faisons connaissance, à ton rythme.</h1>
              <p className="muted">Quelques questions pour personnaliser ton suivi. Tout est facultatif et modifiable plus tard dans ton profil.</p>
            </div>
            <div className="stack">
              <h3>Où en es-tu ?</h3>
              <ChoiceChips<Mode>
                label="Situation"
                value={p.mode}
                onChange={(v) => v && set('mode', v)}
                options={[
                  ['preconception', 'Je prépare une grossesse'],
                  ['ttc', 'Nous essayons de concevoir'],
                  ['pregnancy', 'Je suis enceinte'],
                ]}
              />
            </div>
            <div className="stack">
              <h3>Tes objectifs</h3>
              <div className="chips">
                {GOALS.map(([k, l]) => (
                  <button key={k} className="chip sage" aria-pressed={p.goals.includes(k)} onClick={() => set('goals', p.goals.includes(k) ? p.goals.filter((g) => g !== k) : [...p.goals, k])}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="stack-lg">
            <h1>Quelques informations générales</h1>
            <Field label="Prénom ou surnom">
              <input className="input" value={p.firstName ?? ''} onChange={(e) => set('firstName', e.target.value || undefined)} autoFocus />
            </Field>
            <div className="grid-2">
              <Field label="Année de naissance">
                <input className="input" type="number" inputMode="numeric" min={1950} max={2015} value={p.birthYear ?? ''} onChange={(e) => set('birthYear', e.target.value ? Number(e.target.value) : undefined)} />
              </Field>
              <Field label="Taille (cm)">
                <input className="input" type="number" inputMode="numeric" min={120} max={220} value={p.heightCm ?? ''} onChange={(e) => set('heightCm', e.target.value ? Number(e.target.value) : undefined)} />
              </Field>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="stack-lg">
            <h1>Ta contraception</h1>
            <div className="stack">
              <h3>Type de contraception utilisée précédemment</h3>
              <div className="chips">
                {CONTRACEPTIONS.map((c) => (
                  <button key={c} className="chip" aria-pressed={p.contraceptionType === c} onClick={() => set('contraceptionType', p.contraceptionType === c ? undefined : c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <Field label="Date d’arrêt (approximative si besoin)">
              <input className="input" type="date" max={t} value={p.contraceptionStopDate ?? ''} onChange={(e) => set('contraceptionStopDate', e.target.value || undefined)} />
            </Field>
            <Notice>Après l’arrêt d’une contraception hormonale, les premiers cycles peuvent être plus irréguliers. L’application en tiendra compte dans la lecture de tes prévisions.</Notice>
          </div>
        )}

        {step === 3 && !pregnant && (
          <div className="stack-lg">
            <h1>Tes cycles</h1>
            <div className="grid-2">
              <Field label="Premier jour des dernières règles">
                <input className="input" type="date" max={t} value={lmp} onChange={(e) => setLmp(e.target.value)} />
              </Field>
              <Field label="Dernier jour (si terminé)">
                <input className="input" type="date" min={lmp || undefined} max={t} value={lmpEnd} onChange={(e) => setLmpEnd(e.target.value)} />
              </Field>
            </div>
            <div className="grid-2">
              <Field label="Durée habituelle du cycle" hint="En jours. Laisse vide si tu ne sais pas.">
                <input className="input" type="number" inputMode="numeric" min={18} max={60} value={p.usualCycleLength ?? ''} onChange={(e) => set('usualCycleLength', e.target.value ? Number(e.target.value) : undefined)} />
              </Field>
              <Field label="Durée des règles" hint="En jours.">
                <input className="input" type="number" inputMode="numeric" min={1} max={12} value={p.usualPeriodLength ?? ''} onChange={(e) => set('usualPeriodLength', e.target.value ? Number(e.target.value) : undefined)} />
              </Field>
            </div>
            <div className="stack">
              <h3>Historique (facultatif)</h3>
              <p className="small muted">Ajoute les dates de début de tes règles précédentes si tu les connais : les prévisions seront plus justes dès le départ.</p>
              {history.map((h) => (
                <div key={h} className="row-between card flat" style={{ padding: '10px 14px' }}>
                  <span>{formatLong(h)}</span>
                  <button className="icon-btn" aria-label="Retirer" onClick={() => setHistory(history.filter((x) => x !== h))}>
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <div className="row">
                <input className="input" type="date" max={lmp ? addDays(lmp, -10) : t} value={newHist} onChange={(e) => setNewHist(e.target.value)} aria-label="Date de début de règles précédentes" />
                <button className="btn secondary small" disabled={!newHist} onClick={() => (setHistory([...new Set([...history, newHist])].sort().reverse()), setNewHist(''))}>
                  <Plus size={16} /> Ajouter
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && pregnant && (
          <div className="stack-lg">
            <h1>Ta grossesse</h1>
            <p className="muted">Renseigne ce que tu connais. La date donnée par ton professionnel de santé ou l’échographie de datation est toujours prioritaire.</p>
            <PregnancyDatingEditor value={preg} onChange={setPreg} />
          </div>
        )}

        {step === 4 && (
          <div className="stack-lg">
            <h1>Ta santé</h1>
            <Notice>Ces informations servent à adapter les contenus (par exemple pour une RCH). Elles restent chiffrées sur ton appareil. L’application ne propose jamais de modifier un traitement.</Notice>
            <MedicalEditor value={p.medical} onChange={(m) => set('medical', m)} />
          </div>
        )}

        {step === 5 && (
          <div className="stack-lg">
            <h1>Ce que tu souhaites suivre</h1>
            <div className="card stack-lg">
              <SettingRow title="Température basale" desc="Relevé au réveil, pour repérer le décalage thermique après l’ovulation.">
                <Switch label="Température basale" checked={p.settings.trackBBT} onChange={(v) => set('settings', { ...p.settings, trackBBT: v })} />
              </SettingRow>
              <SettingRow title="Tests d’ovulation (LH)">
                <Switch label="Tests LH" checked={p.settings.trackLH} onChange={(v) => set('settings', { ...p.settings, trackLH: v })} />
              </SettingRow>
              <SettingRow title="Rapports sexuels" desc="Facultatif, jamais partagé.">
                <Switch label="Rapports" checked={p.settings.showSexualActivity} onChange={(v) => set('settings', { ...p.settings, showSexualActivity: v })} />
              </SettingRow>
              <SettingRow title="Rappel du questionnaire quotidien" desc="Affiché dans l’application à l’heure choisie.">
                <Switch label="Rappel quotidien" checked={p.settings.dailyReminder} onChange={(v) => set('settings', { ...p.settings, dailyReminder: v })} />
              </SettingRow>
            </div>
            {error && <Notice tone="alert">{error}</Notice>}
          </div>
        )}

        <button className="btn block" onClick={next} disabled={saving}>
          {step === steps.length - 1 ? (saving ? 'Enregistrement…' : 'Commencer') : 'Continuer'} <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
