import { Baby, BookOpen, CalendarDays, Home, NotebookPen, UserRound } from 'lucide-react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useSession, useStore } from '../state/context';
import { CalendarPage } from './CalendarPage';
import { DayPage } from './DayPage';
import { HomePage } from './HomePage';
import { LibraryPage, ArticlePage } from './LibraryPage';
import { Onboarding } from './Onboarding';
import { PregnancyPage } from './PregnancyPage';
import { ProfilePage } from './ProfilePage';
import { TrackingPage } from './TrackingPage';
import { WeeklyPage } from './WeeklyPage';

export function Shell() {
  const store = useStore();
  const { exitDemo } = useSession();
  const p = store.profile;
  if (!p.onboardingDone) {
    return (
      <>
        {store.isDemo && <DemoBanner onExit={exitDemo} />}
        <Onboarding />
      </>
    );
  }
  const pregnant = p.mode === 'pregnancy' || p.mode === 'postpartum';
  const items = [
    { to: '/', label: 'Accueil', icon: Home, end: true },
    { to: '/calendrier', label: 'Calendrier', icon: CalendarDays },
    { to: '/suivi', label: 'Mon suivi', icon: NotebookPen },
    { to: '/comprendre', label: 'Comprendre', icon: BookOpen },
    ...(pregnant ? [{ to: '/grossesse', label: p.mode === 'postpartum' ? 'Post-partum' : 'Grossesse', icon: Baby }] : []),
    { to: '/profil', label: 'Profil', icon: UserRound },
  ];
  return (
    <div className="app">
      {store.isDemo && <DemoBanner onExit={exitDemo} />}
      <nav className="nav" aria-label="Navigation principale">
        <div className="brand">Éclore</div>
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon size={22} strokeWidth={1.7} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <main className="main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/calendrier" element={<CalendarPage />} />
          <Route path="/suivi" element={<TrackingPage />} />
          <Route path="/suivi/jour/:date" element={<DayPage />} />
          <Route path="/suivi/bilan/:week" element={<WeeklyPage />} />
          <Route path="/comprendre" element={<LibraryPage />} />
          <Route path="/comprendre/:slug" element={<ArticlePage />} />
          <Route path="/grossesse" element={<PregnancyPage />} />
          <Route path="/profil/*" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function DemoBanner({ onExit }: { onExit: () => void }) {
  return (
    <div className="demo-banner" role="status">
      MODE DÉMONSTRATION · toutes les données affichées sont fictives
      <button onClick={onExit}>Quitter</button>
    </div>
  );
}
