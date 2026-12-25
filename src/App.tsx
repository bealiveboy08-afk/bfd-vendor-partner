import { useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from './shared/firebase';
import { ErrorBoundary } from './shared/components/ErrorBoundary';
import { MapsQuotaBanner } from './shared/components/MapsQuotaBanner';
import { OfflineIndicator } from './shared/components/PWAInstallButton';
import { VendorApp } from './apps/vendor/VendorApp';

export default function App() {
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
      <OfflineIndicator />
      <VendorApp firebaseUser={firebaseUser} authReady={authReady} />
    </ErrorBoundary>
  );
}
