// NEW ADDITION - لا تمسح القديم
// Internal Authentication, Password Hashing (Web Crypto SHA-256), and Scoped Theme Helpers

import { InternalUserRole, Role, Staff, UserAccount } from '../types';

export function normalizeInternalUsername(value: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._\u0600-\u06FF-]/g, '');
}

export function buildDefaultInternalUsername(name: string, phone?: string, staffId?: number): string {
  const cleanPhone = (phone || '').replace(/\D/g, '');
  if (cleanPhone.length >= 6) {
    return cleanPhone;
  }
  const normalizedName = normalizeInternalUsername(name);
  if (normalizedName.length >= 3) {
    return staffId ? `${normalizedName}.${staffId}` : normalizedName;
  }
  return `user_${staffId || Date.now()}`;
}

export function mapStaffHierarchyToInternalRole(
  hierarchy?: string,
  jobTitle?: string,
  appRole?: Role
): InternalUserRole {
  if (appRole === 'admin' || appRole === 'manager') return 'مدير';
  const combined = `${hierarchy || ''} ${jobTitle || ''}`;
  if (
    combined.includes('مدير') ||
    combined.includes('مشرف عام') ||
    combined.includes('المشرف العام')
  ) {
    return 'مدير';
  }
  if (combined.includes('أخصائي') || combined.includes('اخصائي')) {
    return 'أخصائي';
  }
  return 'إداري';
}

export function mapInternalRoleToAppRole(role: InternalUserRole, hierarchy?: string): Role {
  const h = hierarchy || '';
  if (h.includes('مدير عام') || h.includes('مشرف عام') || h.includes('المشرف العام')) {
    return 'admin';
  }
  if (role === 'مدير') return 'manager';
  if (role === 'أخصائي') return 'specialist';
  return 'worker';
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeSha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  // Fallback deterministic digest if Web Crypto subtle is unavailable (e.g. non-HTTPS context)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashInternalPassword(rawPassword: string): Promise<string> {
  const trimmed = (rawPassword || '').trim();
  const saltBytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(saltBytes);
  } else {
    for (let i = 0; i < saltBytes.length; i++) {
      saltBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const salt = bytesToHex(saltBytes);
  const hash = await computeSha256Hex(`${salt}:${trimmed}:kadroooon_internal_v1`);
  return `SHAv1:${salt}:${hash}`;
}

export async function verifyInternalPassword(
  rawPassword: string,
  storedHashOrLegacy?: string
): Promise<boolean> {
  const candidate = (rawPassword || '').trim();
  const stored = (storedHashOrLegacy || '').trim();
  if (!candidate || !stored) return false;

  if (stored.startsWith('SHAv1:')) {
    const parts = stored.split(':');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const computed = await computeSha256Hex(`${salt}:${candidate}:kadroooon_internal_v1`);
    return computed === expectedHex;
  }

  // Legacy plaintext compatibility for pre-existing employee records
  return candidate === stored;
}

export function buildUserScopeKey(user?: Pick<UserAccount, 'staffId' | 'username' | 'phone' | 'name' | 'centerId'> | null): string {
  if (!user) return 'guest';
  if (user.staffId) return `staff_${user.staffId}`;
  const raw = normalizeInternalUsername(user.username || user.phone || user.name || 'user');
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'user';
}

export function getScopedThemeStorageKeys(userScopeKey: string, centerId?: string) {
  const safeUser = (userScopeKey || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const safeCenter = (centerId || 'ALL').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return {
    classicKey: `kadroooon_theme_v5_${safeUser}_${safeCenter}`,
    newDesignKey: `kadroooon_new_design_v1_${safeUser}_${safeCenter}`,
    cloudDocId: `pref_${safeUser}_${safeCenter}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120),
    centerDocId: `center_${safeCenter}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120),
  };
}
