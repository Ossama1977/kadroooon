// NEW ADDITION - لا تمسح القديم
// Persistent Layer & Toggle Flags (Design, Structure, Mobile OTP Login, 30-day Session)

import { AppLayerFlags } from '../types';

export const LAYER_FLAGS_STORAGE_KEY = 'kadroooon_layer_flags_v1';
export const GLOBAL_SESSION_EPOCH_KEY = 'kadroooon_session_epoch_v1';
export const SESSION_30_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export const DEFAULT_APP_LAYER_FLAGS: AppLayerFlags = {
  designMode: 'new',
  structureMode: 'new',
  loginMode: 'internal_auth',
  rememberSession30Days: true,
  sessionExpiresAt: undefined,
  globalSessionEpoch: 1,
};

export function loadLayerFlags(): AppLayerFlags {
  try {
    const raw = localStorage.getItem(LAYER_FLAGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_LAYER_FLAGS };
    const parsed = JSON.parse(raw) as Partial<AppLayerFlags>;
    return {
      ...DEFAULT_APP_LAYER_FLAGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_APP_LAYER_FLAGS };
  }
}

export function saveLayerFlags(flags: AppLayerFlags): void {
  try {
    localStorage.setItem(LAYER_FLAGS_STORAGE_KEY, JSON.stringify(flags));
  } catch {
    // Ignore storage quota issues
  }
}

export function stampSessionExpiry(remember30Days: boolean): number {
  const duration = remember30Days ? SESSION_30_DAYS_MS : 12 * 60 * 60 * 1000;
  const expiresAt = Date.now() + duration;
  const current = loadLayerFlags();
  saveLayerFlags({
    ...current,
    rememberSession30Days: remember30Days,
    sessionExpiresAt: expiresAt,
  });
  return expiresAt;
}

export function isStoredSessionExpired(): boolean {
  const flags = loadLayerFlags();
  if (!flags.sessionExpiresAt) return false;
  return Date.now() > flags.sessionExpiresAt;
}

export function bumpGlobalSessionEpoch(): number {
  const current = loadLayerFlags();
  const nextEpoch = (current.globalSessionEpoch || 1) + 1;
  saveLayerFlags({
    ...current,
    sessionExpiresAt: undefined,
    globalSessionEpoch: nextEpoch,
  });
  try {
    localStorage.setItem(GLOBAL_SESSION_EPOCH_KEY, String(nextEpoch));
  } catch {
    // Ignore storage quota issues
  }
  return nextEpoch;
}
