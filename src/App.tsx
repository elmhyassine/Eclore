import { useCallback, useEffect, useRef, useState } from 'react';
import { HashRouter } from 'react-router-dom';
import { LockScreen } from './pages/LockScreen';
import { Shell } from './pages/Shell';
import { SessionContext, type Session } from './state/context';
import { buildDemoData } from './state/demo';
import { AppStore, DEMO_DB, DEMO_PASSWORD, MAIN_DB } from './state/store';
import { Vault } from './storage/vault';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const storeRef = useRef<AppStore | null>(null);

  const lock = useCallback(() => {
    storeRef.current?.vault.lock();
    storeRef.current = null;
    setSession(null);
    location.hash = '#/';
  }, []);

  const start = useCallback(
    async (vault: Vault, isDemo: boolean) => {
      const store = new AppStore(vault, isDemo);
      await store.load();
      storeRef.current = store;
      setSession({ store, lock, exitDemo: lock });
    },
    [lock],
  );

  const startDemo = useCallback(async () => {
    // The demo is rebuilt each time from fictitious data, in its own database.
    const old = await Vault.open(DEMO_DB, 10_000);
    await old.destroy();
    const vault = await Vault.open(DEMO_DB, 10_000);
    await vault.create(DEMO_PASSWORD);
    await vault.putMany(buildDemoData());
    await start(vault, true);
  }, [start]);

  // Auto-lock after inactivity
  useEffect(() => {
    if (!session) return;
    const minutes = session.store.profile.settings.autoLockMinutes;
    if (!minutes || session.store.isDemo) return;
    let timer = window.setTimeout(lock, minutes * 60_000);
    const reset = () => {
      clearTimeout(timer);
      timer = window.setTimeout(lock, minutes * 60_000);
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [session, lock]);

  if (!session) return <LockScreen dbName={MAIN_DB} onUnlocked={(v) => start(v, false)} onDemo={startDemo} />;
  return (
    <SessionContext.Provider value={session}>
      <HashRouter>
        <Shell />
      </HashRouter>
    </SessionContext.Provider>
  );
}
