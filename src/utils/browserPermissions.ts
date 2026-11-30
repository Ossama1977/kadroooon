// NEW ADDITION - لا تمسح القديم
// Sequential Browser Permissions Service:
// 1) HTTPS Secure Context Verification
// 2) Step 1: Request Geolocation (GPS) Permission via User Gesture
// 3) Step 2 (ONLY after GPS succeeds): Request Camera Permission via getUserMedia

import { Center } from '../types';
import { calculateDistanceMeters } from './geo';

export type PermissionStepErrorCode =
  | 'INSECURE_CONTEXT'
  | 'GPS_UNSUPPORTED'
  | 'GPS_PERMISSION_DENIED'
  | 'GPS_UNAVAILABLE'
  | 'GPS_TIMEOUT'
  | 'CAMERA_UNSUPPORTED'
  | 'CAMERA_PERMISSION_DENIED'
  | 'CAMERA_NOT_FOUND'
  | 'CAMERA_IN_USE'
  | 'CAMERA_ERROR';

export interface GpsPermissionResult {
  ok: boolean;
  coords?: { lat: number; lng: number };
  distanceMeters?: number;
  errorCode?: PermissionStepErrorCode;
  isDenied?: boolean;
  message?: string;
}

export interface CameraPermissionResult {
  ok: boolean;
  stream?: MediaStream;
  errorCode?: PermissionStepErrorCode;
  isDenied?: boolean;
  message?: string;
}

export interface SequentialPermissionsResult {
  ok: boolean;
  failedStep?: 'https' | 'gps' | 'camera';
  errorCode?: PermissionStepErrorCode;
  message?: string;
  gps?: { lat: number; lng: number; dist: number };
  stream?: MediaStream;
  cameraOk: boolean;
  gpsDenied: boolean;
  cameraDenied: boolean;
}

export const HTTPS_REQUIRED_MESSAGE =
  '⚠️ تحذير أمان: طلب أذونات الموقع (GPS) والكاميرا يتطلب اتصالاً آمناً (HTTPS). يرجى فتح التطبيق عبر رابط HTTPS المعتمد.';

export const GPS_DENIED_MESSAGE =
  '❌ تم رفض إذن الموقع (GPS): يجب السماح بالوصول إلى الموقع الجغرافي لإكمال تسجيل الحضور.';

export const CAMERA_DENIED_MESSAGE =
  '❌ تم رفض إذن الكاميرا: يجب السماح بالوصول إلى الكاميرا لمسح باركود الـ QR.';

export function isHttpsSecureContext(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.isSecureContext) return true;
  const protocol = window.location?.protocol || '';
  const hostname = window.location?.hostname || '';
  return (
    protocol === 'https:' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  );
}

/**
 * Passively checks whether geolocation permission was already granted previously,
 * without triggering an unsolicited browser permission prompt before a user click.
 */
export async function isGpsPermissionAlreadyGranted(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return false;
  }
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
    return status.state === 'granted';
  } catch {
    return false;
  }
}

/**
 * Step 1: Request Location (GPS) Permission via async/await.
 */
export async function requestGpsPermissionSequential(
  targetCenter?: Center | null,
  timeoutMs = 10000
): Promise<GpsPermissionResult> {
  if (!isHttpsSecureContext()) {
    return {
      ok: false,
      errorCode: 'INSECURE_CONTEXT',
      isDenied: false,
      message: HTTPS_REQUIRED_MESSAGE,
    };
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return {
      ok: false,
      errorCode: 'GPS_UNSUPPORTED',
      isDenied: false,
      message: 'المتصفح الحالي لا يدعم خدمة تحديد الموقع الجغرافي (GPS).',
    };
  }

  return new Promise<GpsPermissionResult>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        const dist = targetCenter
          ? calculateDistanceMeters(coords.lat, coords.lng, targetCenter.lat, targetCenter.lng)
          : 0;
        resolve({
          ok: true,
          coords,
          distanceMeters: dist,
        });
      },
      (err) => {
        const errCodeNum = typeof err?.code === 'number' ? err.code : 0;
        const errName = String((err as unknown as { name?: string })?.name || '');
        if (errCodeNum === 1 || errName === 'NotAllowedError') {
          resolve({
            ok: false,
            errorCode: 'GPS_PERMISSION_DENIED',
            isDenied: true,
            message: GPS_DENIED_MESSAGE,
          });
          return;
        }
        if (errCodeNum === 3) {
          resolve({
            ok: false,
            errorCode: 'GPS_TIMEOUT',
            isDenied: false,
            message: '⏱️ انتهت مهلة تحديد الموقع الجغرافي — تأكد من تفعيل GPS في الجهاز وحاول مرة أخرى.',
          });
          return;
        }
        resolve({
          ok: false,
          errorCode: 'GPS_UNAVAILABLE',
          isDenied: false,
          message: '📍 تعذر تحديد الموقع الجغرافي حالياً — تأكد من تفعيل GPS في الجهاز وحاول مرة أخرى.',
        });
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 }
    );
  });
}

/**
 * Step 2: Request Camera Permission via async/await.
 * Called ONLY after Step 1 (GPS) succeeds so two separate browser dialogs appear in order.
 */
export async function requestCameraPermissionSequential(options?: {
  facingMode?: 'environment' | 'user';
  keepStreamOpen?: boolean;
}): Promise<CameraPermissionResult> {
  if (!isHttpsSecureContext()) {
    return {
      ok: false,
      errorCode: 'INSECURE_CONTEXT',
      isDenied: false,
      message: HTTPS_REQUIRED_MESSAGE,
    };
  }

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      errorCode: 'CAMERA_UNSUPPORTED',
      isDenied: false,
      message: 'المتصفح الحالي لا يدعم فتح الكاميرا مباشرة — يمكنك استخدام رفع صورة QR من الاستوديو.',
    };
  }

  const activeFacing = options?.facingMode || 'environment';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: activeFacing === 'environment' ? { ideal: 'environment' } : { ideal: 'user' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });

    if (!options?.keepStreamOpen) {
      stream.getTracks().forEach((track) => track.stop());
      return { ok: true };
    }

    return { ok: true, stream };
  } catch (err) {
    const errName = String((err as { name?: string } | null)?.name || '');
    if (
      errName === 'NotAllowedError' ||
      errName === 'PermissionDeniedError' ||
      errName === 'SecurityError'
    ) {
      return {
        ok: false,
        errorCode: 'CAMERA_PERMISSION_DENIED',
        isDenied: true,
        message: CAMERA_DENIED_MESSAGE,
      };
    }
    if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
      return {
        ok: false,
        errorCode: 'CAMERA_NOT_FOUND',
        isDenied: false,
        message: '📷 لم يتم العثور على كاميرا متصلة بهذا الجهاز.',
      };
    }
    if (errName === 'NotReadableError' || errName === 'TrackStartError') {
      return {
        ok: false,
        errorCode: 'CAMERA_IN_USE',
        isDenied: false,
        message: '📷 الكاميرا قيد الاستخدام في تطبيق آخر — يرجى إغلاقه وإعادة المحاولة.',
      };
    }
    return {
      ok: false,
      errorCode: 'CAMERA_ERROR',
      isDenied: false,
      message: '❌ تعذر فتح الكاميرا — يرجى السماح بإذن الكاميرا من إعدادات المتصفح.',
    };
  }
}

/**
 * Runs the strict sequential permission chain:
 * HTTPS Check -> await GPS -> (only if GPS succeeds) await Camera.
 */
export async function requestSequentialAttendancePermissions(params: {
  targetCenter?: Center | null;
  facingMode?: 'environment' | 'user';
  requestCamera?: boolean;
  keepStreamOpen?: boolean;
}): Promise<SequentialPermissionsResult> {
  if (!isHttpsSecureContext()) {
    return {
      ok: false,
      failedStep: 'https',
      errorCode: 'INSECURE_CONTEXT',
      message: HTTPS_REQUIRED_MESSAGE,
      cameraOk: false,
      gpsDenied: false,
      cameraDenied: false,
    };
  }

  // Step 1: GPS Permission
  const gpsRes = await requestGpsPermissionSequential(params.targetCenter);
  if (!gpsRes.ok || !gpsRes.coords) {
    return {
      ok: false,
      failedStep: 'gps',
      errorCode: gpsRes.errorCode,
      message: gpsRes.message || GPS_DENIED_MESSAGE,
      cameraOk: false,
      gpsDenied: Boolean(gpsRes.isDenied),
      cameraDenied: false,
    };
  }

  const resolvedGps = {
    lat: gpsRes.coords.lat,
    lng: gpsRes.coords.lng,
    dist: gpsRes.distanceMeters ?? 0,
  };

  if (params.requestCamera === false) {
    return {
      ok: true,
      gps: resolvedGps,
      cameraOk: false,
      gpsDenied: false,
      cameraDenied: false,
    };
  }

  // Step 2: Camera Permission (runs ONLY after GPS succeeded)
  const camRes = await requestCameraPermissionSequential({
    facingMode: params.facingMode || 'environment',
    keepStreamOpen: Boolean(params.keepStreamOpen),
  });

  if (!camRes.ok) {
    return {
      ok: false,
      failedStep: 'camera',
      errorCode: camRes.errorCode,
      message: camRes.message || CAMERA_DENIED_MESSAGE,
      gps: resolvedGps,
      cameraOk: false,
      gpsDenied: false,
      cameraDenied: Boolean(camRes.isDenied),
    };
  }

  return {
    ok: true,
    gps: resolvedGps,
    stream: camRes.stream,
    cameraOk: true,
    gpsDenied: false,
    cameraDenied: false,
  };
}
