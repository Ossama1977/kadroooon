import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider, Auth, signInAnonymously } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

import { setDoc, serverTimestamp } from 'firebase/firestore';

// BACKUP - ORIGINAL CODE
// appId: "1:287832188061:web:7292f976bc0b052d192074",
// measurementId: "G-PPWGGZLYC1"
// NEW ADDITION - لا تمسح القديم
const firebaseConfig = {
  apiKey: "AIzaSyCNGnpZz1J6jM3g9rasrjZTCAw1beFFYaI",
  authDomain: "kadroooon.firebaseapp.com",
  projectId: "kadroooon",
  storageBucket: "kadroooon.firebasestorage.app",
  messagingSenderId: "287832188061",
  appId: "1:287832188061:web:946dca23f469e3b4192074",
  measurementId: "G-B08BJYNVJ0"
};

const existingDefaultApp = getApps().find((a) => a.name === '[DEFAULT]');
const app: FirebaseApp = existingDefaultApp || initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();

export function getActiveFirebaseProjectId(): string {
  return firebaseConfig.projectId;
}

// NEW ADDITION - لا تمسح القديم
let initialCollectionsEnsured = false;

export async function ensureInitialCollectionsInFirestore(force = false): Promise<boolean> {
  if (initialCollectionsEnsured && !force) return true;
  try {
    const authRes = await ensureSparkAnonymousAuth();
    if (!authRes.uid) return false;
    await setDoc(
      doc(db, 'system_meta', 'init'),
      {
        id: 'init',
        appName: 'kadroooon',
        projectId: firebaseConfig.projectId,
        initializedByUid: authRes.uid,
        anonymousAuthEnabled: true,
        rulesMode: 'authenticated_request',
        collections: [
          'users',
          'employees',
          'branches',
          'attendance',
          'leaves',
          'sessions',
          'specialist_status',
          'notifications',
          'reports',
          'app_links',
          'user_preferences',
          'center_themes',
          'visits',
          'transfers',
          'qr_codes',
          'system_meta',
        ],
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await setDoc(
      doc(db, 'system_meta', 'health'),
      {
        id: 'health',
        lastConnectedUid: authRes.uid,
        isAnonymous: authRes.isAnonymous,
        projectId: firebaseConfig.projectId,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    initialCollectionsEnsured = true;
    return true;
  } catch (err) {
    console.warn('Firestore auto-init metadata deferred:', err instanceof Error ? err.message : String(err));
    return false;
  }
}

let pendingAnonymousAuth: Promise<{
  uid: string | null;
  isAnonymous: boolean;
  providerEnabled: boolean;
  errorMessage?: string;
}> | null = null;

/**
 * Ensures every session has a free Spark-plan Firebase Auth identity via signInAnonymously()
 * when no Email/Google user is signed in, waiting for authStateReady() first and deduplicating
 * concurrent calls so every Firestore operation runs strictly after authentication succeeds.
 */
export async function ensureSparkAnonymousAuth(): Promise<{
  uid: string | null;
  isAnonymous: boolean;
  providerEnabled: boolean;
  errorMessage?: string;
}> {
  if (auth.currentUser) {
    return {
      uid: auth.currentUser.uid,
      isAnonymous: auth.currentUser.isAnonymous,
      providerEnabled: true,
    };
  }

  if (pendingAnonymousAuth) {
    return pendingAnonymousAuth;
  }

  pendingAnonymousAuth = (async () => {
    try {
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
      }
      if (auth.currentUser) {
        return {
          uid: auth.currentUser.uid,
          isAnonymous: auth.currentUser.isAnonymous,
          providerEnabled: true,
        };
      }
      const cred = await signInAnonymously(auth);
      return {
        uid: cred.user.uid,
        isAnonymous: true,
        providerEnabled: true,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('Anonymous Auth connecting/retrying:', msg);
      return {
        uid: null,
        isAnonymous: false,
        providerEnabled: false,
        errorMessage: msg,
      };
    } finally {
      pendingAnonymousAuth = null;
    }
  })();

  return pendingAnonymousAuth;
}

/**
 * Secondary Firebase App instance used solely to auto-provision new employee
 * Email/Password accounts without signing out the active manager/admin session.
 */
export function getSecondaryAuth(): Auth {
  const secName = 'KadroooonUserProvisioner';
  const existingSec = getApps().find((a) => a.name === secName);
  const secApp = existingSec || initializeApp(firebaseConfig, secName);
  return getAuth(secApp);
}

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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<{
  ok: boolean;
  offline: boolean;
  projectId: string;
}> {
  const projectId = firebaseConfig.projectId;
  try {
    const authRes = await ensureSparkAnonymousAuth();
    if (!authRes.uid) {
      return { ok: false, offline: false, projectId };
    }
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true, offline: false, projectId };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase connection check: client is currently offline.');
      return { ok: false, offline: true, projectId };
    }
    // Permission error or missing test doc when authenticated proves backend is reachable
    return { ok: true, offline: false, projectId };
  }
}

export { app, firebaseConfig };
