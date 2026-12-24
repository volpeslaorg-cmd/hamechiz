import { useEffect, useState } from 'react';
import { AppProvider } from './state';
import Nav, { type Tab } from './components/Nav';
import Home from './pages/Home';
import RecordPage from './pages/Record';
import Areas from './pages/Areas';
import History from './pages/History';
import Analysis from './pages/Analysis';

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [focusArea, setFocusArea] = useState<string | null>(null);

  const navigate = (next: Tab, areaId?: string) => {
    setFocusArea(areaId ?? null);
    setTab(next);
  };

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  return (
    <AppProvider>
      <div className="app-shell">
        <header className="app-header">
          <div className="brand">
            <div className="brand-orb" aria-hidden="true" />
            <div>
              <h1>همه‌چیز</h1>
              <p>پیشرفت روزانه‌ات، یکجا</p>
            </div>
          </div>
        </header>

        <Nav tab={tab} onChange={(t) => navigate(t)} />

        <main className="app-main">
          {tab === 'home' && <Home onNavigate={navigate} />}
          {tab === 'record' && <RecordPage onNavigate={navigate} />}
          {tab === 'areas' && <Areas />}
          {tab === 'history' && <History focusAreaId={focusArea} />}
          {tab === 'analysis' && <Analysis onNavigate={navigate} />}
        </main>
      </div>
    </AppProvider>
  );
}
