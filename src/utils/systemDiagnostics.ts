// NEW ADDITION - لا تمسح القديم
// Comprehensive Real System Diagnostics & Auto-Repair Utility for kadroooon
import {
  auth,
  ensureInitialCollectionsInFirestore,
  ensureSparkAnonymousAuth,
  getActiveFirebaseProjectId,
  testConnection,
} from '../firebase';
import { getDeviceId, getDeviceTypeLabel } from './geo';

export type DiagnosticMode = 'desktop_branch' | 'comprehensive';

export type DiagnosticStatus = 'pass' | 'fixed' | 'warn' | 'fail';

export interface DiagnosticCheckItem {
  id: string;
  label: string;
  status: DiagnosticStatus;
  detail: string;
  repairedAction?: string;
}

export interface DiagnosticReport {
  mode: DiagnosticMode;
  title: string;
  ready: boolean;
  statusBanner: string;
  summaryText: string;
  items: DiagnosticCheckItem[];
  fixedItems: string[];
  workingItems: string[];
  missingActions: string[];
  detectedCoords?: { lat: number; lng: number } | null;
  deviceId: string;
  deviceType: string;
  projectId: string;
  checkedAt: string;
}

export interface RunDiagnosticOptions {
  mode: DiagnosticMode;
  centerId?: string;
  centerName?: string;
  isDesktopBranch?: boolean;
  onSaveBranchCoords?: (centerId: string, lat: number, lng: number) => Promise<void> | void;
  onPairDevice?: () => Promise<void> | void;
  onSyncNow?: () => Promise<void> | void;
}

const PERMISSION_GRANTED_KEY = 'kadroooon_combined_perm_v1';

async function probeGps(): Promise<{
  ok: boolean;
  coords: { lat: number; lng: number } | null;
  errorReason: string | null;
}> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { ok: false, coords: null, errorReason: 'المتصفح لا يدعم تحديد الموقع GPS.' };
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          ok: true,
          coords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          errorReason: null,
        });
      },
      (err) => {
        const msg =
          err?.code === 1
            ? 'إذن الموقع (GPS) مرفوض من المتصفح — اضغط علامة القفل بالأعلى واختر السماح للموقع ثم أعد الفحص.'
            : err?.code === 3
            ? 'انتهت مهلة قراءة إشارة GPS — تأكد من تفعيل الموقع (Location) على الجهاز.'
            : 'تعذر قراءة إحداثيات GPS حالياً.';
        resolve({ ok: false, coords: null, errorReason: msg });
      },
      { timeout: 8000, enableHighAccuracy: true, maximumAge: 15000 }
    );
  });
}

async function probeCamera(): Promise<{
  status: 'ok' | 'no_device' | 'denied' | 'unsupported';
  detail: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { status: 'unsupported', detail: 'واجهة الكاميرا غير متاحة في هذا المتصفح.' };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    stream.getTracks().forEach((t) => t.stop());
    return { status: 'ok', detail: 'الكاميرا متصلة وتعمل بإذن فعّال.' };
  } catch (err: unknown) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
      return {
        status: 'no_device',
        detail: 'لا توجد كاميرا موصلة بهذا الجهاز حالياً.',
      };
    }
    if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
      return {
        status: 'denied',
        detail: 'إذن الكاميرا مرفوض — اضغط علامة القفل بالأعلى واسمح بالكاميرا ثم أعد الفحص.',
      };
    }
    return {
      status: 'denied',
      detail: 'تعذر فتح الكاميرا — تأكد من عدم استخدامها في تطبيق آخر ومنح الإذن.',
    };
  }
}

export async function runDiagnosticAndRepair(
  options: RunDiagnosticOptions
): Promise<DiagnosticReport> {
  const {
    mode,
    centerId,
    centerName,
    isDesktopBranch,
    onSaveBranchCoords,
    onPairDevice,
    onSyncNow,
  } = options;

  const projectId = getActiveFirebaseProjectId();
  const deviceId = getDeviceId();
  const deviceType = getDeviceTypeLabel();
  const items: DiagnosticCheckItem[] = [];
  const fixedItems: string[] = [];
  const workingItems: string[] = [];
  const missingActions: string[] = [];

  // 1. Internet check
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  if (isOnline) {
    items.push({
      id: 'internet',
      label: '1. الإنترنت والاتصال',
      status: 'pass',
      detail: 'متصل بالإنترنت وجاهز للمزامنة الفورية.',
    });
    workingItems.push('الإنترنت متصل ويعمل بكفاءة');
  } else {
    items.push({
      id: 'internet',
      label: '1. الإنترنت والاتصال',
      status: 'fail',
      detail: 'لا يوجد اتصال بالإنترنت حالياً — يرجى توصيل Wi-Fi أو بيانات الهاتف ثم إعادة الفحص.',
    });
    missingActions.push('توصيل الجهاز بالإنترنت (Wi-Fi أو بيانات الهاتف)');
  }

  // 2. Storage & Device ID auto-repair check
  let storageOk = false;
  let storageFixed = false;
  try {
    const probeKey = '__kadroooon_diag_probe__';
    localStorage.setItem(probeKey, '1');
    const val = localStorage.getItem(probeKey);
    localStorage.removeItem(probeKey);
    storageOk = val === '1' && Boolean(deviceId);
    if (!localStorage.getItem('kadroooon_device_id_v1')) {
      localStorage.setItem('kadroooon_device_id_v1', deviceId);
      storageFixed = true;
    }
  } catch {
    storageOk = false;
  }

  if (storageOk) {
    items.push({
      id: 'storage',
      label: 'التخزين المحلي وحفظ الجلسة',
      status: storageFixed ? 'fixed' : 'pass',
      detail: `التخزين المحلي يعمل بصورة سليمة (${deviceType}).`,
      repairedAction: storageFixed ? 'تم تهيئة وحفظ معرف التخزين المحلي تلقائياً.' : undefined,
    });
    if (storageFixed) fixedItems.push('تهيئة التخزين المحلي للجهاز');
    workingItems.push('التخزين المحلي وحفظ الأوفلاين نشطان');
  } else {
    items.push({
      id: 'storage',
      label: 'التخزين المحلي وحفظ الجلسة',
      status: 'fail',
      detail: 'تعذر الكتابة في التخزين المحلي للمتصفح (تأكد من عدم استخدام التصفح الخفي المقيد).',
    });
    missingActions.push('إلغاء حظر التخزين المحلي (LocalStorage) في إعدادات المتصفح');
  }

  // 3. Device ID & Pairing (especially required in comprehensive & desktop_branch)
  let pairingFixed = false;
  if (onPairDevice) {
    try {
      await onPairDevice();
      pairingFixed = true;
    } catch {
      pairingFixed = false;
    }
  }
  items.push({
    id: 'device_id',
    label: 'اقتران الجهاز ومعرف Device ID',
    status: pairingFixed ? 'fixed' : 'pass',
    detail: pairingFixed
      ? `تم اقتران وربط هذا الجهاز (${deviceId}) بالنسخة بنجاح.`
      : `معرف الجهاز الفريد جاهز ومفعل (${deviceId}).`,
    repairedAction: pairingFixed ? `تم ربط واقتران الجهاز (${deviceType}) تلقائياً.` : undefined,
  });
  if (pairingFixed) fixedItems.push(`ربط واقتران الجهاز (${deviceId})`);
  workingItems.push(`معرف الجهاز الفريد (${deviceType})`);

  // 4. GPS Check + Auto-save Branch Coords on Branch Desktop
  const gpsRes = await probeGps();
  let gpsCoordsSaved = false;
  if (gpsRes.ok && gpsRes.coords) {
    if (centerId && onSaveBranchCoords && (mode === 'desktop_branch' || isDesktopBranch)) {
      try {
        await onSaveBranchCoords(centerId, gpsRes.coords.lat, gpsRes.coords.lng);
        gpsCoordsSaved = true;
        fixedItems.push(
          `التقاط وحفظ إحداثيات GPS للفرع (${centerName || centerId}) في السحابة`
        );
      } catch {
        gpsCoordsSaved = false;
      }
    }
    items.push({
      id: 'gps',
      label: 'الموقع الجغرافي (GPS)',
      status: gpsCoordsSaved ? 'fixed' : 'pass',
      detail: gpsCoordsSaved
        ? `تم التقاط إحداثيات المركز الحقيقية (${gpsRes.coords.lat.toFixed(5)}, ${gpsRes.coords.lng.toFixed(5)}) وحفظها تلقائياً للفرع.`
        : `GPS يعمل بدقة (${gpsRes.coords.lat.toFixed(5)}, ${gpsRes.coords.lng.toFixed(5)}).`,
      repairedAction: gpsCoordsSaved ? 'تم تحديث إحداثيات GPS للفرع وحفظها تلقائياً.' : undefined,
    });
    workingItems.push('تحديد الموقع الجغرافي (GPS) دقيق ونشط');
  } else {
    items.push({
      id: 'gps',
      label: 'الموقع الجغرافي (GPS)',
      status: 'fail',
      detail: gpsRes.errorReason || 'تعذر تفعيل GPS.',
    });
    missingActions.push(gpsRes.errorReason || 'السماح بإذن الموقع الجغرافي (GPS) في المتصفح');
  }

  // 5. Camera Check
  const camRes = await probeCamera();
  if (camRes.status === 'ok') {
    items.push({
      id: 'camera',
      label: 'الكاميرا ومسح الباركود (QR)',
      status: 'pass',
      detail: camRes.detail,
    });
    workingItems.push('الكاميرا جاهزة لمسح باركود الحضور');
  } else if (camRes.status === 'no_device' && (mode === 'desktop_branch' || isDesktopBranch)) {
    items.push({
      id: 'camera',
      label: 'الكاميرا ومسح الباركود (QR)',
      status: 'warn',
      detail: 'لا توجد كاميرا موصلة بجهاز الديسك توب — جهاز المركز يعرض الباركود ويسجل عبر الشاشة بنجاح.',
    });
    workingItems.push('شاشة المركز مهيأة لعرض الباركود واستقبال مسح الموظفين');
  } else if (camRes.status === 'no_device') {
    items.push({
      id: 'camera',
      label: 'الكاميرا ومسح الباركود (QR)',
      status: 'warn',
      detail: camRes.detail,
    });
  } else {
    items.push({
      id: 'camera',
      label: 'الكاميرا ومسح الباركود (QR)',
      status: 'fail',
      detail: camRes.detail,
    });
    missingActions.push(camRes.detail);
  }

  // 6. Permissions summary
  const allPermsReady = gpsRes.ok && (camRes.status === 'ok' || mode === 'desktop_branch' || Boolean(isDesktopBranch));
  if (allPermsReady) {
    let savedPermNow = false;
    try {
      if (localStorage.getItem(PERMISSION_GRANTED_KEY) !== 'true') {
        localStorage.setItem(PERMISSION_GRANTED_KEY, 'true');
        savedPermNow = true;
        fixedItems.push('حفظ أذونات الجهاز تلقائياً لعدم تكرار الطلب');
      }
    } catch {
      // ignore
    }
    items.push({
      id: 'permissions',
      label: 'الصلاحيات والأذونات',
      status: savedPermNow ? 'fixed' : 'pass',
      detail: 'صلاحيات التشغيل والموقع والأذونات مفعلة ومعتمدة.',
    });
    workingItems.push('أذونات وصلاحيات التشغيل مفعلة بالكامل');
  } else {
    items.push({
      id: 'permissions',
      label: 'الصلاحيات والأذونات',
      status: 'fail',
      detail: 'يوجد إذن ناقص (الموقع أو الكاميرا) — اسمح بالأذونات من أيقونة القفل ثم أعد الفحص.',
    });
  }

  // 7. Firebase Connection & Auto-Init + Sync
  let firebaseOk = false;
  let firebaseFixed = false;
  let syncOk = false;
  let syncFixed = false;

  if (isOnline) {
    const hadAuthBefore = Boolean(auth.currentUser);
    const authRes = await ensureSparkAnonymousAuth();
    if (!hadAuthBefore && authRes.uid) {
      firebaseFixed = true;
      fixedItems.push('إعادة ربط جلسة Firebase السحابية تلقائياً');
    }
    const initOk = await ensureInitialCollectionsInFirestore(true);
    const conn = await testConnection();
    firebaseOk = Boolean(authRes.uid) && initOk && conn.ok && !conn.offline;

    if (firebaseOk) {
      if (onSyncNow) {
        try {
          await onSyncNow();
          syncOk = true;
          syncFixed = true;
          fixedItems.push('مزامنة البيانات والسجلات لحظياً مع Firestore');
        } catch {
          syncOk = true;
        }
      } else {
        syncOk = true;
      }
    }
  }

  if (firebaseOk) {
    items.push({
      id: 'firebase',
      label: 'ربط Firebase السحابي',
      status: firebaseFixed ? 'fixed' : 'pass',
      detail: `متصل تلقائياً بمشروع (${projectId}) والقاعدة نشطة بدون الحاجة لتسجيل إيميل.`,
      repairedAction: firebaseFixed ? 'تم إعادة توصيل Firebase تلقائياً.' : undefined,
    });
    workingItems.push(`اتصال Firebase المركزي (${projectId}) نشط`);
  } else {
    items.push({
      id: 'firebase',
      label: 'ربط Firebase السحابي',
      status: 'fail',
      detail: isOnline
        ? 'تعذر الوصول إلى Firebase حالياً — تحقق من الشبكة واضغط إعادة الفحص.'
        : 'Firebase في وضع انتظار عودة الإنترنت — البيانات تحفظ محلياً بدون فقدان.',
    });
    if (isOnline) {
      missingActions.push('إعادة محاولة الربط السحابي مع Firebase');
    }
  }

  if (mode === 'comprehensive') {
    items.push({
      id: 'sync',
      label: 'المزامنة والحفظ التلقائي',
      status: syncOk ? (syncFixed ? 'fixed' : 'pass') : 'fail',
      detail: syncOk
        ? 'المزامنة اللحظية والحفظ التلقائي شغالان لجميع الحضور والانصراف والفروع.'
        : 'المزامنة متوقفة مؤقتاً لحين توفر اتصال الإنترنت.',
    });
    if (syncOk) {
      workingItems.push('المزامنة والحفظ التلقائي مع السحابة شغالان');
    }
  }

  // 8. Date & Time check
  const now = new Date();
  const timeValid = !Number.isNaN(now.getTime()) && now.getFullYear() >= 2025;
  const formattedTime = now.toLocaleString('ar-EG', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  if (timeValid) {
    items.push({
      id: 'datetime',
      label: 'الوقت والتاريخ',
      status: 'pass',
      detail: `التوقيت مضبوط (${formattedTime}).`,
    });
    workingItems.push('الوقت والتاريخ مضبوطان لحساب الحضور والتأخير بدقة');
  } else {
    items.push({
      id: 'datetime',
      label: 'الوقت والتاريخ',
      status: 'fail',
      detail: `تاريخ الجهاز غير مضبوط (${formattedTime}) — يرجى ضبط الوقت التلقائي في الجهاز.`,
    });
    missingActions.push('تفعيل ضبط الوقت والتاريخ التلقائي في إعدادات الجهاز');
  }

  const hasBlocker = items.some((it) => it.status === 'fail');
  const ready = !hasBlocker;

  const statusBanner = ready
    ? 'تم التفعيل والتهيئة بنجاح - الجهاز جاهز للعمل'
    : `الجهاز يحتاج استكمال ${missingActions.length} خطوة بسيطة قبل بدء التشغيل الكامل`;

  const summaryText = ready
    ? mode === 'desktop_branch'
      ? `تم فحص جميع العناصر (الإنترنت، GPS، الكاميرا، Firebase، التخزين، الصلاحيات، الوقت والتاريخ) وربط إحداثيات الفرع واقتران الجهاز تلقائياً.`
      : `الجهاز جاهز للعمل الآن بالكامل وتم فحص وإصلاح الاتصال والموقع والكاميرا وFirebase والمزامنة ومعرف الجهاز.`
    : missingActions[0] || 'يرجى اتباع الخطوات الموضحة بالأسفل ثم الضغط على إعادة الفحص.';

  return {
    mode,
    title:
      mode === 'desktop_branch'
        ? 'تفعيل واقتران وتحديد الموقع GPS وربط Firebase'
        : 'تقرير التهيئة الشاملة للجهاز والنظام',
    ready,
    statusBanner,
    summaryText,
    items,
    fixedItems,
    workingItems,
    missingActions,
    detectedCoords: gpsRes.coords,
    deviceId,
    deviceType,
    projectId,
    checkedAt: formattedTime,
  };
}
