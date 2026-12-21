import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from './shared/firebase';
import { ErrorBoundary } from './shared/components/ErrorBoundary';
import { VendorApp } from './apps/vendor/VendorApp';
import './index.css';

function StandaloneApp() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  return (
    <ErrorBoundary>
      <VendorApp firebaseUser={firebaseUser} authReady={authReady} />
    </ErrorBoundary>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StandaloneApp />
  </StrictMode>
);
