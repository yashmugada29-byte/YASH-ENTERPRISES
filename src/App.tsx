/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Storefront } from './components/Storefront';
import { auth, googleProvider } from './lib/firebase';
import { ThemeProvider } from './lib/theme';

type AppView = 'storefront' | 'analytics';

export default function App() {
  const [view, setView] = useState<AppView>('storefront');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const handleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <ThemeProvider>
      <ErrorBoundary>
        {view === 'storefront' ? (
          <Storefront
            user={user}
            onOpenAnalytics={() => {
              setView('analytics');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onSignIn={handleSignIn}
          />
        ) : (
          <AnalyticsDashboard
            user={user}
            authReady={authReady}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onBackToStorefront={() => {
              setView('storefront');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
          />
        )}
      </ErrorBoundary>
    </ThemeProvider>
  );
}
