import { Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Notice } from '../ui/components';
import { passwordIssues } from '../storage/crypto';
import { Vault, WrongPasswordError } from '../storage/vault';

export function LockScreen({ dbName, onUnlocked, onDemo }: { dbName: string; onUnlocked: (v: Vault) => Promise<void>; onDemo: () => Promise<void> }) {
  const [vault, setVault] = useState<Vault | null>(null);
  const [initialized, setInitialized] = useState<boolean | null>(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Vault.open(dbName)
      .then(async (v) => {
        setVault(v);
        setInitialized(await v.isInitialized());
      })
      .catch(() => setError('Le stockage local est indisponible (navigation privée ?). L’application a besoin d’IndexedDB pour conserver tes données.'));
  }, [dbName]);

  const issues = passwordIssues(pw);
  const canCreate = issues.length === 0 && pw === pw2 && ack;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!vault) return;
    setBusy(true);
    setError('');
    try {
      if (initialized) await vault.unlock(pw);
      else await vault.create(pw);
      await onUnlocked(vault);
    } catch (err) {
      setError(err instanceof WrongPasswordError ? 'Mot de passe incorrect.' : (err as Error).message);
      setBusy(false);
    }
  }

  async function demo() {
    setBusy(true);
    try {
      await onDemo();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="lock">
      <div className="card stack-lg rise">
        <div className="center stack" style={{ gap: 6 }}>
          <div className="logo">
            É<em>clore</em>
          </div>
          <p className="muted">Ton carnet de fertilité et de grossesse, privé et chiffré.</p>
        </div>

        {initialized === null && !error && <p className="center muted">Chargement…</p>}

        {initialized !== null && (
          <form className="stack" onSubmit={submit}>
            <h2>{initialized ? 'Bon retour' : 'Créer ton espace'}</h2>
            {!initialized && (
              <p className="small muted">
                Tes données restent sur cet appareil, chiffrées avec une clé tirée de ton mot de passe. Personne d’autre, nous compris, ne peut les lire.
              </p>
            )}
            <label className="field">
              <span>{initialized ? 'Mot de passe' : 'Choisis un mot de passe (une phrase est idéale)'}</span>
              <input className="input" type="password" autoComplete={initialized ? 'current-password' : 'new-password'} value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
            </label>
            {!initialized && (
              <>
                {pw && issues.length > 0 && <small className="faint">Il faut {issues.join(', ')}.</small>}
                <label className="field">
                  <span>Confirme le mot de passe</span>
                  <input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
                </label>
                {pw2 && pw !== pw2 && <small className="faint">Les deux mots de passe ne correspondent pas.</small>}
                <label className="check small">
                  <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                  <span>J’ai compris qu’en cas d’oubli du mot de passe, mes données ne pourront pas être récupérées. Je ferai des sauvegardes régulières.</span>
                </label>
              </>
            )}
            {error && <Notice tone="alert">{error}</Notice>}
            <button className="btn block" disabled={busy || (initialized ? !pw : !canCreate)}>
              <Lock size={16} /> {busy ? 'Un instant…' : initialized ? 'Déverrouiller' : 'Créer mon espace sécurisé'}
            </button>
          </form>
        )}

        <div className="stack" style={{ gap: 8 }}>
          <button className="btn secondary block" onClick={demo} disabled={busy}>
            <Sparkles size={16} /> Découvrir avec des données fictives
          </button>
          <p className="tiny faint center">
            <ShieldCheck size={12} style={{ verticalAlign: '-2px' }} /> Aucune donnée de santé n’est envoyée sur internet. Aucune publicité.
          </p>
        </div>
      </div>
    </div>
  );
}
