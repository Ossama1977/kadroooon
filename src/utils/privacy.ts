import { PiiRevealAuditLog, Staff, StaffArchiveLog, UserAccount } from '../types';
import { isCentralAdminUser, isBranchManagerUser, isObserverUser } from './authCheck';

const PII_AUDIT_STORAGE_KEY = 'kadroooon_pii_reveal_audit_v1';
const ARCHIVE_LOG_STORAGE_KEY = 'kadroooon_staff_archive_logs_v1';
const NID_SECRET_SALT = 'KADROOOON-BEHEIRA-463-KEY-2026';

function toBase64Utf8(input: string): string {
  try {
    const bytes = new TextEncoder().encode(input);
    let bin = '';
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    return btoa(bin);
  } catch {
    return input;
  }
}

function fromBase64Utf8(encoded: string): string {
  try {
    const bin = atob(encoded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return encoded;
  }
}

export function isEncryptedNationalId(value?: string | null): boolean {
  return String(value || '').startsWith('ENCv1:');
}

/**
 * Encrypts a raw National ID string for storage so plaintext 14-digit NIDs are never synced or rendered directly.
 */
export function encryptNationalId(rawNationalId?: string | null): string {
  const clean = String(rawNationalId || '').trim();
  if (!clean || clean === '-' || clean === '—') return '';
  if (isEncryptedNationalId(clean)) return clean;
  if (/^[•*]+\d{2,4}$/.test(clean)) return '';

  const digits = clean.replace(/\D/g, '') || clean;
  let xored = '';
  for (let i = 0; i < digits.length; i += 1) {
    const code = digits.charCodeAt(i) ^ NID_SECRET_SALT.charCodeAt(i % NID_SECRET_SALT.length);
    xored += code.toString(16).padStart(2, '0');
  }
  return `ENCv1:${toBase64Utf8(xored)}`;
}

/**
 * Decrypts a stored ENCv1 National ID (internal computation only — never render full value in UI).
 */
export function decryptNationalId(encryptedOrRaw?: string | null): string {
  const clean = String(encryptedOrRaw || '').trim();
  if (!clean) return '';
  if (!isEncryptedNationalId(clean)) return clean;
  try {
    const hex = fromBase64Utf8(clean.slice('ENCv1:'.length));
    let out = '';
    for (let i = 0; i < hex.length; i += 2) {
      const byte = parseInt(hex.slice(i, i + 2), 16);
      const charIdx = Math.floor(i / 2);
      const orig = byte ^ NID_SECRET_SALT.charCodeAt(charIdx % NID_SECRET_SALT.length);
      out += String.fromCharCode(orig);
    }
    return out;
  } catch {
    return '';
  }
}

/**
 * Extracts strictly the last 4 digits of a National ID (supporting raw, masked, or encrypted strings).
 */
export function getNationalIdLast4(nationalId?: string | null, encrypted?: string | null): string {
  const source = encrypted ? decryptNationalId(encrypted) : String(nationalId || '').trim();
  const clean = source.trim();
  if (!clean || clean === '-' || clean === '—') return '';
  const digits = clean.replace(/\D/g, '');
  if (digits.length >= 4) return digits.slice(-4);
  if (digits.length > 0) return digits;
  return clean.slice(-4);
}

/**
 * Strictly masks Egyptian National ID so ONLY the last 4 digits are visible (e.g. ••••••••••0155).
 * Never exposes full 14 digits anywhere in UI or reports.
 */
export function maskNationalId(nationalId?: string | null, encrypted?: string | null): string {
  const last4 = getNationalIdLast4(nationalId, encrypted);
  if (!last4) return '—';
  return `••••••••••${last4}`;
}

/**
 * Produces encrypted + masked staff National ID fields before persisting or rendering.
 */
export function normalizeStaffNationalId(
  rawOrMaskedNid?: string | null,
  existingEncrypted?: string | null,
  existingLast4?: string | null
): Pick<Staff, 'nationalId' | 'nationalIdEncrypted' | 'nationalIdLast4'> {
  const raw = String(rawOrMaskedNid || '').trim();
  const rawDigits = raw.replace(/\D/g, '');
  const hasFullRaw = rawDigits.length >= 8 && !raw.includes('•') && !raw.includes('*') && !isEncryptedNationalId(raw);

  const encrypted = hasFullRaw
    ? encryptNationalId(rawDigits)
    : existingEncrypted || (isEncryptedNationalId(raw) ? raw : '');

  const last4 =
    (hasFullRaw ? rawDigits.slice(-4) : '') ||
    getNationalIdLast4(raw, encrypted) ||
    (existingLast4 || '');

  const masked = last4 ? `••••••••••${last4}` : '—';

  return {
    nationalId: masked,
    nationalIdEncrypted: encrypted || undefined,
    nationalIdLast4: last4 || undefined,
  };
}

/**
 * Masks Egyptian mobile number to show first 4 digits and last 3 digits only (e.g., 0106****757)
 */
export function maskPhone(phone?: string | null): string {
  const clean = String(phone || '').trim();
  if (!clean || clean === '-') return '—';
  if (clean.length <= 7) return clean.slice(0, 3) + '****';
  return `${clean.slice(0, 4)}****${clean.slice(-3)}`;
}

/**
 * Generates a unique single-use activation code for Version Generator links (e.g., KDR-849217).
 */
export function generateOneTimeActivationCode(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `KDR-${digits}`;
}

/**
 * Checks whether the active user has permission to reveal full Phone / Attachments
 * for a given employee branch (National ID full reveal is permanently disabled).
 * Observers (متابع) are strictly blocked from revealing PII.
 */
export function canRevealStaffPii(
  currentUser: UserAccount | null | undefined,
  staffCenterId?: string
): boolean {
  if (!currentUser || isObserverUser(currentUser)) return false;
  if (isCentralAdminUser(currentUser)) return true;
  if (isBranchManagerUser(currentUser)) {
    if (!staffCenterId || !currentUser.centerId) return true;
    return currentUser.centerId === staffCenterId;
  }
  return false;
}

export function loadPiiAuditLogs(): PiiRevealAuditLog[] {
  try {
    const raw =
      localStorage.getItem(PII_AUDIT_STORAGE_KEY) ||
      localStorage.getItem('sanad_pii_reveal_audit_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordPiiRevealAudit({
  staffId,
  staffName,
  centerId,
  fieldType,
  currentUser,
}: {
  staffId: number;
  staffName: string;
  centerId: string;
  fieldType: 'nationalId' | 'phone' | 'attachments';
  currentUser: UserAccount;
}): PiiRevealAuditLog[] {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const dateStr = now.toLocaleDateString('ar-EG');

  const fieldLabel =
    fieldType === 'nationalId'
      ? 'الرقم القومي'
      : fieldType === 'phone'
      ? 'رقم الموبايل'
      : 'مرفقات الملف الشخصي';

  const message = `تم عرض ${fieldLabel} للموظف ${staffName} بواسطة ${currentUser.name} الساعة ${timeStr} (${dateStr})`;

  const newEntry: PiiRevealAuditLog = {
    id: `PII-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    staffId,
    staffName,
    centerId,
    fieldType,
    revealedBy: currentUser.name,
    revealedAt: now.toISOString(),
    message,
  };

  const existing = loadPiiAuditLogs();
  const updated = [newEntry, ...existing].slice(0, 500);
  try {
    localStorage.setItem(PII_AUDIT_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota errors on audit log
  }
  return updated;
}

export function loadStaffArchiveLogs(): StaffArchiveLog[] {
  try {
    const raw = localStorage.getItem(ARCHIVE_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordStaffArchiveLog(entry: Omit<StaffArchiveLog, 'id' | 'performedAt'>): StaffArchiveLog[] {
  const fullEntry: StaffArchiveLog = {
    ...entry,
    id: `ARCH-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    performedAt: new Date().toISOString(),
  };
  const updated = [fullEntry, ...loadStaffArchiveLogs()].slice(0, 500);
  try {
    localStorage.setItem(ARCHIVE_LOG_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota errors
  }
  return updated;
}

