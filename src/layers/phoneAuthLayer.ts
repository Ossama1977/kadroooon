// NEW ADDITION - لا تمسح القديم
// Egyptian Mobile + Firebase Phone Auth OTP Login & 30-Day Persistent Session Layer

import {
  ConfirmationResult,
  RecaptchaVerifier,
  browserLocalPersistence,
  setPersistence,
  signInWithPhoneNumber,
  signOut,
} from 'firebase/auth';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { auth, db, ensureSparkAnonymousAuth } from '../firebase';
import { Role, Staff, UserAccount } from '../types';
import { bumpGlobalSessionEpoch, loadLayerFlags, stampSessionExpiry } from './featureFlags';
import { mapEmployeeDoc } from '../utils/firebaseService';

const OTP_LOCK_KEY = 'kadroooon_otp_lockout_v1';

export interface OtpLockState {
  attempts: number;
  lockedUntil?: number;
}

export function normalizeEgyptianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith('0020') && digits.length === 14) return `0${digits.slice(4)}`;
  return digits;
}

export function validateEgyptianMobile(raw: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizeEgyptianMobile(raw.trim());
  if (!/^01[0125]\d{8}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'رقم الموبايل غير صحيح، اكتب 11 رقم يبدأ بـ 01',
    };
  }
  return { valid: true, normalized };
}

export function formatEgyptE164(local11: string): string {
  return `+2${local11}`;
}

export function getOtpLockState(): OtpLockState {
  try {
    const raw = localStorage.getItem(OTP_LOCK_KEY);
    if (!raw) return { attempts: 0 };
    return JSON.parse(raw) as OtpLockState;
  } catch {
    return { attempts: 0 };
  }
}

export function registerFailedOtpAttempt(): { locked: boolean; remainingSeconds: number; attempts: number } {
  const cur = getOtpLockState();
  const nextAttempts = (cur.attempts || 0) + 1;
  if (nextAttempts >= 3) {
    const lockedUntil = Date.now() + 5 * 60 * 1000;
    try {
      localStorage.setItem(OTP_LOCK_KEY, JSON.stringify({ attempts: nextAttempts, lockedUntil }));
    } catch {
      // Ignore
    }
    return { locked: true, remainingSeconds: 300, attempts: nextAttempts };
  }
  try {
    localStorage.setItem(OTP_LOCK_KEY, JSON.stringify({ attempts: nextAttempts }));
  } catch {
    // Ignore
  }
  return { locked: false, remainingSeconds: 0, attempts: nextAttempts };
}

export function clearOtpLockState(): void {
  try {
    localStorage.removeItem(OTP_LOCK_KEY);
  } catch {
    // Ignore
  }
}

export function getOtpLockRemainingSeconds(): number {
  const cur = getOtpLockState();
  if (!cur.lockedUntil) return 0;
  const diff = Math.ceil((cur.lockedUntil - Date.now()) / 1000);
  if (diff <= 0) {
    clearOtpLockState();
    return 0;
  }
  return diff;
}

/**
 * Checks real Firestore `employees` collection + local staff list for matching mobile.
 * Never creates dummy employees if missing.
 */
export async function findRegisteredEmployeeByPhone(
  normalizedPhone11: string,
  localStaff: Staff[]
): Promise<Staff | null> {
  const matchLocal = localStaff.find((s) => {
    const sp = normalizeEgyptianMobile(s.phone || '');
    const sw = normalizeEgyptianMobile(s.whatsapp || '');
    return (sp && sp === normalizedPhone11) || (sw && sw === normalizedPhone11);
  });
  if (matchLocal) return matchLocal;

  try {
    await ensureSparkAnonymousAuth();
    const q1 = query(
      collection(db, 'employees'),
      where('phone', '==', normalizedPhone11),
      limit(1)
    );
    const snap = await getDocs(q1);
    if (!snap.empty) {
      return mapEmployeeDoc(snap.docs[0].data() as Record<string, unknown>);
    }
  } catch {
    // Fallback gracefully to null if offline or not found
  }
  return null;
}

let activeRecaptchaVerifier: RecaptchaVerifier | null = null;

export function clearRecaptchaVerifier(): void {
  try {
    activeRecaptchaVerifier?.clear();
  } catch {
    // Ignore
  }
  activeRecaptchaVerifier = null;
}

export async function requestFirebasePhoneOtp(
  normalizedPhone11: string,
  containerId: string
): Promise<ConfirmationResult> {
  clearRecaptchaVerifier();
  await setPersistence(auth, browserLocalPersistence);
  const verifier = new RecaptchaVerifier(auth, containerId, {
    size: 'invisible',
  });
  activeRecaptchaVerifier = verifier;
  const e164 = formatEgyptE164(normalizedPhone11);
  return signInWithPhoneNumber(auth, e164, verifier);
}

export function mapStaffToUserAccount(
  matchedStaff: Staff,
  remember30Days: boolean,
  authUid?: string
): UserAccount {
  const roleStr = `${matchedStaff.hierarchy || ''} ${matchedStaff.jobTitle || ''}`;
  const cleanName = (matchedStaff.name || '').trim();
  const isCentral =
    matchedStaff.centerId === 'CENTRAL-ADMIN' ||
    roleStr.includes('مدير عام') ||
    roleStr.includes('مشرف عام') ||
    roleStr.includes('المشرف العام') ||
    cleanName.includes('محمد صلاح متولي') ||
    cleanName.includes('محمد صلاح منولي') ||
    cleanName.includes('نسرين محمد رياض');

  const isDirector =
    !isCentral &&
    (roleStr.includes('مدير فني') ||
      roleStr.includes('مدير المركز') ||
      roleStr.includes('مدير فرع'));
  const isWorker =
    !isCentral &&
    !isDirector &&
    (roleStr.includes('عامل') || roleStr.includes('خدمات معاونة'));
  const isObserver = matchedStaff.hierarchy === 'متابع';

  let role: Role = 'specialist';
  if (isCentral) role = 'admin';
  else if (isObserver) role = 'observer';
  else if (isDirector) role = 'manager';
  else if (isWorker) role = 'worker';

  stampSessionExpiry(remember30Days);

  const flags = loadLayerFlags();
  return {
    staffId: matchedStaff.id,
    name: matchedStaff.name,
    phone: matchedStaff.phone,
    whatsapp: matchedStaff.whatsapp || matchedStaff.phone,
    email: matchedStaff.email,
    authUid: authUid || matchedStaff.authUid,
    role,
    centerId: isCentral || isObserver ? undefined : matchedStaff.centerId,
    hierarchy: isCentral ? 'مدير عام' : matchedStaff.hierarchy,
    boundDeviceId: matchedStaff.boundDeviceId,
    photoUrl: matchedStaff.photoUrl,
    isDeveloperAdmin: isCentral || matchedStaff.name.includes('اسامه حسن'),
    isGeneralManager: isCentral,
    isObserver,
    isBranchAccount: isDirector,
    rememberToken: flags.globalSessionEpoch ? `ep_${flags.globalSessionEpoch}` : undefined,
  };
}

export async function signOutFromAllDevicesLayer(): Promise<void> {
  bumpGlobalSessionEpoch();
  clearOtpLockState();
  clearRecaptchaVerifier();
  try {
    await signOut(auth);
  } catch {
    // Ignore signout error
  }
}
