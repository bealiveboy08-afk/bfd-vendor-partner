import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth } from './shared/firebase';
import { ErrorBoundary } from './shared/components/ErrorBoundary';
import { MapsQuotaBanner } from './shared/components/MapsQuotaBanner';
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
      <MapsQuotaBanner />
      <VendorApp firebaseUser={firebaseUser} authReady={authReady} />
    </ErrorBoundary>
  );
}

createRoot(document.getElementById('root')!).render(<StandaloneApp />);
