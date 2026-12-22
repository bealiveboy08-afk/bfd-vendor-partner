import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Secondary Firebase app instance used by Admin when provisioning staff Email/Password credentials
// without signing out the active Admin session.
const provisionerAppName = 'bfd-staff-provisioner';
const provisionerApp =
  getApps().find((a) => a.name === provisionerAppName) ??
  initializeApp(firebaseConfig, provisionerAppName);
export const provisionerAuth = getAuth(provisionerApp);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function vendorSyntheticEmail(username: string): string {
  return `${username.trim().toLowerCase()}@vendor.bfd.app`;
}

export function riderSyntheticEmail(username: string): string {
  return `${username.trim().toLowerCase()}@rider.bfd.app`;
}

export function customerSyntheticEmail(phone: string): string {
  const digits = phone.replace(/\D/g, '').slice(-10);
  return `${digits}@customer.bfd.app`;
}

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInOrCreateCustomerAuth(phone10: string, serverAuthSecret: string) {
  const clean = phone10.replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(clean)) {
    throw new Error('Invalid Indian mobile number.');
  }
  const secret = (serverAuthSecret || '').trim();
  if (secret.length < 24) {
    throw new Error('OTP verification required before signing in.');
  }
  const email = customerSyntheticEmail(clean);
  if (auth.currentUser && auth.currentUser.email === email) {
    return auth.currentUser;
  }
  try {
    const res = await signInWithEmailAndPassword(auth, email, secret);
    return res.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/user-not-found') {
      const created = await createUserWithEmailAndPassword(auth, email, secret);
      return created.user;
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      try {
        const created = await createUserWithEmailAndPassword(auth, email, secret);
        return created.user;
      } catch (createErr: unknown) {
        const createCode = (createErr as { code?: string })?.code ?? '';
        if (createCode === 'auth/email-already-in-use') {
          throw new Error(
            'Account login secret mismatch. Kripya OTP_SECRET environment variable set rakhein ya naya number try karein.'
          );
        }
        throw createErr;
      }
    }
    throw err;
  }
}

export async function tryProvisionStaffAuth(
  email: string,
  password: string
): Promise<{ uid: string | null; providerDisabled: boolean; errorMessage?: string }> {
  try {
    const cred = await createUserWithEmailAndPassword(provisionerAuth, email, password);
    const uid = cred.user.uid;
    await signOut(provisionerAuth);
    return { uid, providerDisabled: false };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/email-already-in-use') {
      try {
        const signed = await signInWithEmailAndPassword(provisionerAuth, email, password);
        const uid = signed.user.uid;
        await signOut(provisionerAuth);
        return { uid, providerDisabled: false };
      } catch {
        return { uid: null, providerDisabled: false, errorMessage: 'Username already exists in Auth.' };
      }
    }
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      return { uid: null, providerDisabled: true };
    }
    return {
      uid: null,
      providerDisabled: false,
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || `bfd_${Date.now()}`;
}

export function sortByCreatedDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  const getMs = (ts: unknown): number => {
    if (!ts) return 0;
    if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
      return (ts as { toMillis: () => number }).toMillis();
    }
    if (typeof ts === 'string' || typeof ts === 'number') {
      const parsed = new Date(ts).getTime();
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  };
  return [...items].sort((a, b) => getMs(b.createdAt) - getMs(a.createdAt));
}

export function formatDateTime(ts: unknown): string {
  if (!ts) return '—';
  let d: Date | null = null;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate?: unknown }).toDate === 'function') {
    d = (ts as { toDate: () => Date }).toDate();
  } else if (typeof ts === 'number' || typeof ts === 'string') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) d = parsed;
  }
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatRelativeTime(ts?: number): string {
  if (!ts || typeof ts !== 'number' || ts <= 0) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min ago`;
  return formatDateTime(ts);
}
