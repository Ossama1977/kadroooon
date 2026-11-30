import { QrShiftType } from '../types';

/**
 * Calculates geographical distance in meters between two coordinates using Haversine formula
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const φ1 = rad(lat1);
  const φ2 = rad(lat2);
  const Δφ = rad(lat2 - lat1);
  const Δλ = rad(lon2 - lon1);

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Returns or generates a persistent unique device identifier for this browser
 */
export function getDeviceId(): string {
  let id = localStorage.getItem('alshamel_device_uuid');
  if (!id) {
    id = 'DEV-' + Math.random().toString(36).substring(2, 9).toUpperCase() + '-' + Date.now().toString(36).toUpperCase();
    localStorage.setItem('alshamel_device_uuid', id);
  }
  return id;
}

/**
 * Clears current device binding
 */
export function resetLocalDevice(): void {
  localStorage.removeItem('alshamel_device_uuid');
}

/**
 * Detects device type & OS label for attendance audit logging
 */
export function getDeviceTypeLabel(): string {
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet/i.test(ua)) return 'تابلت (Tablet)';
  if (/iPhone|iPod/i.test(ua)) return 'موبايل آيفون (iOS)';
  if (/Android/i.test(ua)) return 'موبايل أندرويد (Android)';
  if (/Windows/i.test(ua)) return 'كمبيوتر ويندوز (Desktop)';
  if (/Macintosh/i.test(ua)) return 'كمبيوتر ماك (Mac)';
  return 'متصفح ويب';
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.ceil((base64.length * 3) / 4);
}

/**
 * Compresses an image Data URL to WebP (< 200KB, max 500x500) to minimize Firebase Spark Storage usage.
 * Falls back to JPEG only if WebP encoding is unsupported in the current browser canvas.
 */
export async function compressImageToWebPUnder200KB(
  dataUrl: string,
  maxDimension = 500,
  maxBytes = 200 * 1024
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let currentMax = Math.min(500, maxDimension);
      let resultUrl = dataUrl;

      for (let scaleAttempt = 0; scaleAttempt < 3; scaleAttempt++) {
        const ratio = Math.min(
          1,
          currentMax / (img.width || currentMax),
          currentMax / (img.height || currentMax)
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const qualities = [0.82, 0.7, 0.58, 0.45, 0.35];
        for (const q of qualities) {
          const webp = canvas.toDataURL('image/webp', q);
          const candidate = webp.startsWith('data:image/webp')
            ? webp
            : canvas.toDataURL('image/jpeg', q);
          resultUrl = candidate;
          if (estimateDataUrlBytes(candidate) <= maxBytes) {
            resolve(candidate);
            return;
          }
        }
        currentMax = Math.max(180, Math.round(currentMax * 0.72));
      }
      resolve(resultUrl);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Compresses a captured canvas or image dataUrl to lightweight WebP under 200KB (max 500x500)
 */
export async function compressDataUrlImage(
  dataUrl: string,
  maxWidth = 500,
  _quality = 0.72
): Promise<string> {
  return compressImageToWebPUnder200KB(dataUrl, Math.min(500, maxWidth), 200 * 1024);
}

const USED_QR_TOKENS_KEY = 'sanad_used_qr_tokens_v1';

/**
 * Generates dynamic 30-second QR payload with shift & expiration window
 * Format: SANAD:<centerId>:<shiftType>:<slot30>:<expiryUnix>:<signature>
 */
export function generateDynamicQrPayload(
  centerId: string,
  shiftType: QrShiftType = 'morning',
  windowMinutes = 180
): { payload: string; slot30: number; expiresAt: number } {
  const nowSec = Math.floor(Date.now() / 1000);
  const slot30 = Math.floor(nowSec / 30);
  const expiresAt = nowSec + windowMinutes * 60;
  const sig = btoa(`${centerId}|${shiftType}|${slot30}`).replace(/=/g, '').slice(-8);
  const payload = `SANAD:${centerId}:${shiftType}:${slot30}:${expiresAt}:${sig}`;
  return { payload, slot30, expiresAt };
}

/**
 * Validates dynamic QR payload to block old (> 45s) or screenshot/replayed tokens
 */
export function validateDynamicQrPayload(
  rawData: string,
  validCenterIds: string[]
): {
  valid: boolean;
  centerId?: string;
  shiftType?: QrShiftType;
  reason?: string;
} {
  const trimmed = (rawData || '').trim();
  if (!trimmed) return { valid: false, reason: 'رمز الباركود فارغ أو غير مقروء.' };

  // Check if replay/screenshot used previously
  let usedTokens: Record<string, number> = {};
  try {
    usedTokens = JSON.parse(localStorage.getItem(USED_QR_TOKENS_KEY) || '{}');
  } catch {
    usedTokens = {};
  }

  // Prune old tokens > 5 min
  const nowSec = Math.floor(Date.now() / 1000);
  Object.keys(usedTokens).forEach((k) => {
    if (nowSec - usedTokens[k] > 300) delete usedTokens[k];
  });

  if (usedTokens[trimmed]) {
    return {
      valid: false,
      reason: 'تم رفض الباركود: هذا الرمز مكرر أو مصور (سكرين شوت سابق). يرجى مسح الرمز المباشر من شاشة المركز.',
    };
  }

  if (trimmed.startsWith('SANAD:')) {
    const parts = trimmed.split(':');
    const centerId = parts[1];
    if (!centerId || !validCenterIds.includes(centerId)) {
      return { valid: false, reason: 'الباركود لا ينتمي لأي فرع معتمد.' };
    }

    // Legacy 3-part format SANAD:<centerId>:<unixSec>
    if (parts.length === 3) {
      const ts = Number(parts[2]);
      if (isNaN(ts) || Math.abs(nowSec - ts) > 45) {
        return {
          valid: false,
          reason: 'انتهت صلاحية الباركود (أقدم من 30 ثانية) أو لقطة شاشة قديمة! امسح الكود المتجدد من شاشة المركز.',
        };
      }
      usedTokens[trimmed] = nowSec;
      localStorage.setItem(USED_QR_TOKENS_KEY, JSON.stringify(usedTokens));
      return { valid: true, centerId, shiftType: 'morning' };
    }

    // Enhanced 6-part format SANAD:<centerId>:<shiftType>:<slot30>:<expiryUnix>:<sig>
    if (parts.length >= 5) {
      const shiftType = (parts[2] as QrShiftType) || 'morning';
      const slot30 = Number(parts[3]);
      const expiryUnix = Number(parts[4]);
      const currentSlot30 = Math.floor(nowSec / 30);

      if (isNaN(slot30) || Math.abs(currentSlot30 - slot30) > 1) {
        return {
          valid: false,
          reason: 'الباركود منتهي الصلاحية (تجاوز 30 ثانية) — لا يقبل QR قديم أو مصور أو سكرين شوت.',
        };
      }
      if (!isNaN(expiryUnix) && nowSec > expiryUnix) {
        return {
          valid: false,
          reason: 'انتهى وقت الشيفت المحدد لهذا الباركود.',
        };
      }

      usedTokens[trimmed] = nowSec;
      localStorage.setItem(USED_QR_TOKENS_KEY, JSON.stringify(usedTokens));
      return { valid: true, centerId, shiftType };
    }
  }

  return {
    valid: false,
    reason: 'صيغة الباركود غير صالحة أو قديمة — يرجى المسح من شاشة المركز المباشرة.',
  };
}
