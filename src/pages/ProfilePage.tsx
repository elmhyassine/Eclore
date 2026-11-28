import { Download, KeyRound, Lock, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { today } from '../domain/dates';
import type { Mode, Profile } from '../domain/types';
import { passwordIssues } from '../storage/crypto';
import { WrongPasswordError, type BackupFile } from '../storage/vault';
import { useSession, useStore } from '../state/context';
import { ChoiceChips, download, Field, Notice, PageHead, SettingRow, Switch } from '../ui/components';
import { MedicalEditor } from './editors';
import { PregnancySwitchSheet } from './sheets';

export function ProfilePage() {
  const store = useStore();
  const { lock } = useSession();
  const [draft, setDraft] = useState<Profile>(() => structuredClone(store.profile));
  const [savedMsg, setSavedMsg] = useState('');
  const [preg, setPreg] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(store.profile);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setDraft((x) => ({ ...x, [k]: v }));
  const setS = <K extends keyof Profile['settings']>(k: K, v: Profile['settings'][K]) => setDraft((x) => ({ ...x, settings: { ...x.settings, [k]: v } }));
  async function save() {
    await store.saveProfile({ ...store.profile, ...draft, mode: store.profile.mode, pregnancy: store.profile.pregnancy });
    setSavedMsg('Profil enregistré.');
    setTimeout(() => setSavedMsg(''), 2000);
  }

  return (
    <div className="stack-lg">
      <PageHead eyebrow="Informations et paramètres" title="Mon profil">
        <button className="btn secondary small" onClick={lock}>
          <Lock size={14} /> Verrouiller
        </button>
      </PageHead>

      <section className="card stack">
        <h2>Informations générales</h2>
        <Field label="Prénom">
          <input className="input" value={draft.firstName ?? ''} onChange={(e) => set('firstName', e.target.value || undefined)} />
        </Field>
        <div className="grid-2">
          <Field label="Année de naissance">
            <input className="input" type="number" value={draft.birthYear ?? ''} onChange={(e) => set('birthYear', e.target.value ? Number(e.target.value) : undefined)} />
          </Field>
          <Field label="Taille (cm)">
            <input className="input" type="number" value={draft.heightCm ?? ''} onChange={(e) => set('heightCm', e.target.value ? Number(e.target.value) : undefined)} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Contraception précédente">
            <input className="input" value={draft.contraceptionType ?? ''} onChange={(e) => set('contraceptionType', e.target.value || undefined)} />
          </Field>
          <Field label="Date d’arrêt">
            <input className="input" type="date" max={today()} value={draft.contraceptionStopDate ?? ''} onChange={(e) => set('contraceptionStopDate', e.target.value || undefined)} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Durée habituelle du cycle (j)">
            <input className="input" type="number" min={18} max={60} value={draft.usualCycleLength ?? ''} onChange={(e) => set('usualCycleLength', e.target.value ? Number(e.target.value) : undefined)} />
          </Field>
          <Field label="Durée des règles (j)">
            <input className="input" type="number" min={1} max={12} value={draft.usualPeriodLength ?? ''} onChange={(e) => set('usualPeriodLength', e.target.value ? Number(e.target.value) : undefined)} />
          </Field>
        </div>
        <p className="tiny faint">Les durées déclarées servent seulement tant que l’historique est insuffisant.</p>
      </section>

      <section className="card stack">
        <h2>Profil médical</h2>
        <Notice icon={<ShieldCheck size={16} />}>Chiffré sur ton appareil. Jamais partagé ni utilisé à des fins publicitaires.</Notice>
        <MedicalEditor value={draft.medical} onChange={(m) => set('medical', m)} />
      </section>

      <section className="card stack-lg">
        <h2>Suivi et rappels</h2>
        <SettingRow title="Température basale"><Switch label="Température basale" checked={draft.settings.trackBBT} onChange={(v) => setS('trackBBT', v)} /></SettingRow>
        <SettingRow title="Tests d’ovulation (LH)"><Switch label="Tests LH" checked={draft.settings.trackLH} onChange={(v) => setS('trackLH', v)} /></SettingRow>
        <SettingRow title="Rapports sexuels" desc="Masque aussi ces informations du calendrier et des bilans."><Switch label="Rapports" checked={draft.settings.showSexualActivity} onChange={(v) => setS('showSexualActivity', v)} /></SettingRow>
        <SettingRow title="Rappel quotidien" desc="Mis en avant sur l’accueil à partir de l’heure choisie.">
          <Switch label="Rappel quotidien" checked={draft.settings.dailyReminder} onChange={(v) => setS('dailyReminder', v)} />
        </SettingRow>
        {draft.settings.dailyReminder && (
          <Field label="Heure du rappel">
            <input className="input" type="time" value={draft.settings.reminderTime} onChange={(e) => setS('reminderTime', e.target.value)} />
          </Field>
        )}
        <Notice>Les notifications sur le téléphone lorsque l’application est fermée nécessitent un serveur d’envoi (notifications push) : elles ne sont pas disponibles dans cette version 100 % locale. Le rappel s’affiche dans l’application.</Notice>
      </section>

      {dirty && (
        <div style={{ position: 'sticky', bottom: 90, zIndex: 10 }}>
          <button className="btn block" onClick={save} style={{ boxShadow: 'var(--shadow)' }}>
            Enregistrer les modifications
          </button>
        </div>
      )}
      {savedMsg && <Notice tone="sage">{savedMsg}</Notice>}

      <ModeSection onPregnancy={() => setPreg(true)} />
      <SecuritySection />
      <DataSection />
      <PrivacySection />
      <PregnancySwitchSheet open={preg} onClose={() => setPreg(false)} />
    </div>
  );
}

function ModeSection({ onPregnancy }: { onPregnancy: () => void }) {
  const store = useStore();
  const mode = store.profile.mode;
  return (
    <section className="card stack">
      <h2>Ma situation</h2>
      {mode === 'pregnancy' || mode === 'postpartum' ? (
        <p className="small muted">Tu es en mode {mode === 'pregnancy' ? 'grossesse' : 'post-partum'}. Tu peux mettre à jour ta situation depuis l’onglet dédié.</p>
      ) : (
        <>
          <ChoiceChips<Mode>
            label="Situation"
            value={mode}
            onChange={(v) => v && store.updateProfile((p) => ({ ...p, mode: v }))}
            options={[
              ['preconception', 'Je prépare une grossesse'],
              ['ttc', 'Nous essayons de concevoir'],
            ]}
          />
          <button className="btn secondary small" style={{ alignSelf: 'flex-start' }} onClick={onPregnancy}>
            Je suis enceinte
          </button>
        </>
      )}
    </section>
  );
}

function SecuritySection() {
  const store = useStore();
  const [cur, setCur] = useState('');
  const [nw, setNw] = useState('');
  const [msg, setMsg] = useState<{ tone: 'sage' | 'alert'; text: string } | null>(null);
  const issues = passwordIssues(nw);
  if (store.isDemo) return null;
  return (
    <section className="card stack">
      <h2>Sécurité</h2>
      <SettingRow title="Verrouillage automatique" desc="Après une période d’inactivité.">
        <select className="input" style={{ width: 'auto' }} value={store.profile.settings.autoLockMinutes} onChange={(e) => store.updateProfile((p) => ({ ...p, settings: { ...p.settings, autoLockMinutes: Number(e.target.value) } }))} aria-label="Délai de verrouillage">
          {[1, 5, 15, 30].map((m) => (
            <option key={m} value={m}>
              {m} min
            </option>
          ))}
        </select>
      </SettingRow>
      <h3>
        <KeyRound size={16} /> Changer de mot de passe
      </h3>
      <input className="input" type="password" placeholder="Mot de passe actuel" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
      <input className="input" type="password" placeholder="Nouveau mot de passe" autoComplete="new-password" value={nw} onChange={(e) => setNw(e.target.value)} />
      {nw && issues.length > 0 && <small className="faint">Il faut {issues.join(', ')}.</small>}
      <button
        className="btn secondary small"
        style={{ alignSelf: 'flex-start' }}
        disabled={!cur || issues.length > 0}
        onClick={async () => {
          try {
            await store.vault.changePassword(cur, nw);
            setMsg({ tone: 'sage', text: 'Mot de passe changé. Toutes tes données ont été chiffrées à nouveau. Pense à refaire une sauvegarde.' });
            setCur('');
            setNw('');
          } catch (e) {
            setMsg({ tone: 'alert', text: e instanceof WrongPasswordError ? 'Mot de passe actuel incorrect.' : (e as Error).message });
          }
        }}
      >
        Changer
      </button>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </section>
  );
}

function DataSection() {
  const store = useStore();
  const { lock } = useSession();
  const fileRef = useRef<HTMLInputElement>(null);
  const [restore, setRestore] = useState<BackupFile | null>(null);
  const [rpw, setRpw] = useState('');
  const [msg, setMsg] = useState<{ tone: 'sage' | 'alert'; text: string } | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const stamp = today();
  return (
    <section className="card stack">
      <h2>Mes données</h2>
      <p className="small muted">
        {store.periods.length} règles · {store.logs.size} jours de journal · stockées uniquement sur cet appareil, dans ce navigateur.
      </p>
      <h3>Sauvegarde</h3>
      <p className="small">La sauvegarde est chiffrée : elle ne peut être relue qu’avec ton mot de passe actuel. Conserve-la en lieu sûr (cloud personnel, clé USB). Elle permet aussi de transférer tes données vers un autre appareil.</p>
      <div className="row wrap">
        <button className="btn small" onClick={async () => { try { await download(`eclore-sauvegarde-${stamp}.json`, JSON.stringify(await store.vault.exportBackup())); } catch { setMsg({ tone: 'alert', text: 'Le fichier n’a pas été enregistré.' }); } }}>
          <Download size={14} /> Télécharger une sauvegarde
        </button>
        <button className="btn secondary small" onClick={() => fileRef.current?.click()}>
          <Upload size={14} /> Restaurer
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              setRestore(JSON.parse(await f.text()));
            } catch {
              setMsg({ tone: 'alert', text: 'Fichier illisible.' });
            }
          }}
        />
      </div>
      {restore && (
        <div className="card flat stack" style={{ background: 'var(--surface-2)' }}>
          <strong>Restaurer la sauvegarde du {restore.exportedAt?.slice(0, 10)}</strong>
          <p className="small">Les données actuelles seront remplacées. Indique le mot de passe utilisé au moment de la sauvegarde.</p>
          <input className="input" type="password" value={rpw} onChange={(e) => setRpw(e.target.value)} placeholder="Mot de passe de la sauvegarde" />
          <div className="row">
            <button
              className="btn small"
              onClick={async () => {
                try {
                  const n = await store.vault.restoreBackup(restore, rpw);
                  await store.load();
                  setMsg({ tone: 'sage', text: `${n} éléments restaurés.` });
                  setRestore(null);
                  setRpw('');
                } catch (e) {
                  setMsg({ tone: 'alert', text: e instanceof WrongPasswordError ? 'Mot de passe de la sauvegarde incorrect.' : (e as Error).message });
                }
              }}
            >
              Restaurer
            </button>
            <button className="btn ghost small" onClick={() => setRestore(null)}>
              Annuler
            </button>
          </div>
        </div>
      )}
      <h3>Export lisible</h3>
      <p className="small">Un fichier non chiffré (JSON) contenant toutes tes données, pour exercer ton droit à la portabilité. Attention : il est lisible par quiconque y a accès.</p>
      <button className="btn secondary small" style={{ alignSelf: 'flex-start' }} onClick={() => download(`eclore-export-${stamp}.json`, JSON.stringify(store.plainExport(), null, 2)).catch(() => setMsg({ tone: 'alert', text: 'Le fichier n’a pas été enregistré.' }))}>
        <Download size={14} /> Exporter en clair
      </button>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <h3 style={{ color: 'var(--alert)' }}>Supprimer toutes mes données</h3>
      <p className="small">Supprime définitivement ton espace de cet appareil : profil, cycles, journal, bilans. Cette action est irréversible. Tape SUPPRIMER pour confirmer.</p>
      <div className="row">
        <input className="input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="SUPPRIMER" aria-label="Confirmation de suppression" />
        <button
          className="btn danger small"
          disabled={confirmText !== 'SUPPRIMER'}
          onClick={async () => {
            await store.vault.destroy();
            lock();
          }}
        >
          <Trash2 size={14} /> Supprimer
        </button>
      </div>
    </section>
  );
}

function PrivacySection() {
  return (
    <section className="card stack small">
      <h2>Confidentialité</h2>
      <ul className="bullets">
        <li>Tes données sont stockées uniquement sur cet appareil, chiffrées (AES-256-GCM) avec une clé dérivée de ton mot de passe (PBKDF2, 600 000 itérations). Le mot de passe n’est jamais enregistré.</li>
        <li>Aucune donnée n’est envoyée sur internet : pas de compte en ligne, pas de statistiques d’usage, pas de publicité, pas de service d’intelligence artificielle externe.</li>
        <li>Les polices et toutes les ressources sont intégrées à l’application, sans appel à des services tiers.</li>
        <li>Tu peux exporter tes données ou tout supprimer à tout moment depuis cette page.</li>
        <li>Si une synchronisation en ligne est ajoutée un jour, elle reposera sur un hébergeur certifié HDS et ne sera activée qu’avec ton consentement explicite.</li>
      </ul>
      <p className="tiny faint">Limite à connaître : les données vivent dans ce navigateur. Effacer les données du site ou désinstaller le navigateur les supprime : d’où l’importance des sauvegardes.</p>
    </section>
  );
}
