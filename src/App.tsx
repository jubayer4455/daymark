import React, { useEffect, useState } from 'react';
import { DaymarkProvider } from './context/DaymarkContext';
import { isPackagedAppEnvironment } from './lib/config';
import { Landing } from './pages/Landing';
import { Workspace } from './pages/Workspace';

function shouldOpenAppInitially(): boolean {
  if (typeof window === 'undefined') return false;
  if (isPackagedAppEnvironment()) return true;
  const params = new URLSearchParams(window.location.search);
  if (params.get('mode') === 'app') return true;
  return window.location.pathname === '/app' || window.location.pathname.endsWith('/app');
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<'landing' | 'app'>(() =>
    shouldOpenAppInitially() ? 'app' : 'landing'
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(shouldOpenAppInitially() ? 'app' : 'landing');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (next: 'landing' | 'app') => {
    setRoute(next);
    if (window.location.protocol !== 'file:') {
      const targetPath = next === 'app' ? '/app' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
    window.scrollTo(0, 0);
  };

  return (
    <DaymarkProvider>
      {route === 'app' ? (
        <Workspace onOpenLanding={() => navigateTo('landing')} />
      ) : (
        <Landing onLaunchApp={() => navigateTo('app')} />
      )}
    </DaymarkProvider>
  );
};

export default App;
