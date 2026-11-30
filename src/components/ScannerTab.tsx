import React, { useState, useRef, useEffect, useCallback } from 'react';
import jsQR from 'jsqr';
import { Staff, Center, UserAccount, WorkRules, AttendanceRecord } from '../types';
import {
  Camera,
  CheckCircle2,
  Sparkles,
  SwitchCamera,
  ShieldAlert,
  MapPin,
  Smartphone,
  Compass,
  Clock,
  ScanFace,
  WifiOff,
  Send,
  ShieldCheck,
  Monitor,
  QrCode,
  RefreshCw,
  ImagePlus,
  X,
  ClipboardCheck,
  Loader2,
} from 'lucide-react';
import { playSuccessChime } from '../utils/audio';
import { computeSessionsSummary } from '../utils/sessionsHelper';
import {
  calculateDistanceMeters,
  getDeviceId,
  getDeviceTypeLabel,
  compressDataUrlImage,
  validateDynamicQrPayload,
} from '../utils/geo';
import {
  HTTPS_REQUIRED_MESSAGE,
  GPS_DENIED_MESSAGE,
  CAMERA_DENIED_MESSAGE,
  isHttpsSecureContext,
  isGpsPermissionAlreadyGranted,
  requestGpsPermissionSequential,
  requestCameraPermissionSequential,
} from '../utils/browserPermissions';
import {
  isCentralAdminUser,
  isHiddenOnlineDeveloperStaff,
} from '../utils/authCheck';
import {
  canUseOnlineAttendance,
  canViewOnlineAttendanceMeta,
  isOnlineOrExceptionAttendance,
  isSanitizedNormalAttendanceDisplay,
  RegisterOnlineAttendanceMeta,
  sanitizeAttendanceList,
} from '../utils/onlineAttendanceService';

const SCANNER_PAGE_SIZE = 20;
const PERMISSION_GRANTED_KEY = 'kadroooon_combined_perm_v1';

interface ScannerTabProps {
  staff: Staff[];
  centers: Center[];
  currentUser: UserAccount;
  workRules: WorkRules;
  attendance: AttendanceRecord[];
  mediaBlocked?: boolean;
  compressPhotos?: boolean;
  initialSubTab?: 'punch' | 'today' | 'late' | 'absent' | 'checkout';
  isDesktopMode?: boolean;
  onOpenQrScreen?: () => void;
  onManualSync?: () => void;
  // NEW ADDITION - لا تمسح القديم
  onActivateDesktopBranch?: (centerId: string) => Promise<void> | void;
  onRecordAttendance: (record: Omit<AttendanceRecord, 'id'>) => void;
  onRecordOnlineAttendance?: (meta: RegisterOnlineAttendanceMeta) => Promise<void> | void;
  onUnlinkDevice: (staffId: number) => void;
  onRequestOutOfRangeApproval?: (record: Omit<AttendanceRecord, 'id'>) => void;
  onOpenAttendanceDetail?: (rec: AttendanceRecord) => void;
  onOpenStaffProfile?: (staffId: number) => void;
}

export const ScannerTab: React.FC<ScannerTabProps> = ({
  staff,
  centers,
  currentUser,
  workRules,
  attendance,
  mediaBlocked = false,
  compressPhotos = true,
  initialSubTab = 'punch',
  isDesktopMode,
  onOpenQrScreen,
  onManualSync,
  onActivateDesktopBranch,
  onRecordAttendance,
  onRecordOnlineAttendance,
  onUnlinkDevice,
  onRequestOutOfRangeApproval,
  onOpenAttendanceDetail,
  onOpenStaffProfile,
}) => {
  const [selectedStaffId, setSelectedStaffId] = useState<number>(() => {
    const match = staff.find(
      (s) => s.name === currentUser.name || s.phone === currentUser.phone
    );
    return match ? match.id : staff[0]?.id || 1;
  });

  const [selectedCenterId, setSelectedCenterId] = useState<string>(
    currentUser.centerId || centers[0]?.id || 'ABADEYA-005'
  );

  const [scannerSubTab, setScannerSubTab] = useState<'punch' | 'today' | 'late' | 'absent' | 'checkout'>(
    initialSubTab
  );
  const [listPage, setListPage] = useState<number>(1);
  useEffect(() => {
    setScannerSubTab(initialSubTab);
    setListPage(1);
  }, [initialSubTab]);

  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [lastScannedResult, setLastScannedResult] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Enhanced GPS + QR & Optional Face Verification states
  const [permissionsSaved, setPermissionsSaved] = useState<boolean>(() => {
    return (
      localStorage.getItem(PERMISSION_GRANTED_KEY) === 'true' ||
      localStorage.getItem('sanad_hw_permissions_saved_v1') === 'true'
    );
  });
  const [gpsPermissionDenied, setGpsPermissionDenied] = useState<boolean>(false);
  const [isPreparingHardware, setIsPreparingHardware] = useState<boolean>(false);
  const [permissionStepStatus, setPermissionStepStatus] = useState<'idle' | 'gps' | 'camera'>('idle');
  const [isHttpsSecure] = useState<boolean>(() => isHttpsSecureContext());
  const [showAdvancedScannerTools, setShowAdvancedScannerTools] = useState<boolean>(false);
  const [enableFaceCheck, setEnableFaceCheck] = useState<boolean>(true);
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  const [outOfRangeBlockedInfo, setOutOfRangeBlockedInfo] = useState<{
    distance: number;
    centerId: string;
    qrToken?: string;
    lat?: number;
    lng?: number;
  } | null>(null);

  // GPS state — NEVER fake distance when GPS is missing or denied
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsDistance, setGpsDistance] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(() =>
    isHttpsSecureContext() ? null : HTTPS_REQUIRED_MESSAGE
  );
  const [isCheckingGps, setIsCheckingGps] = useState<boolean>(false);

  // NEW ADDITION - لا تمسح القديم: Daily Sessions Count (mandatory on Checkout انصراف) & Studio QR fallback
  const [punchDirectionMode, setPunchDirectionMode] = useState<'auto' | 'حضور' | 'انصراف'>('auto');
  const punchDirectionRef = useRef<'auto' | 'حضور' | 'انصراف'>('auto');
  const setPunchDirectionSynced = useCallback((mode: 'auto' | 'حضور' | 'انصراف') => {
    punchDirectionRef.current = mode;
    setPunchDirectionMode(mode);
  }, []);
  const [sessionsTodayInput, setSessionsTodayInput] = useState<string>('');
  const [pendingCheckoutModal, setPendingCheckoutModal] = useState<{
    method: 'qr' | 'online' | 'gps' | 'gps_qr';
    centerToRecordId: string;
    options?: {
      photoDataUrl?: string;
      qrToken?: string;
      overrideDistance?: number;
      overrideCoords?: { lat: number; lng: number };
      managerApprovalStatus?: 'pending' | 'approved' | 'rejected';
      overridePunchType?: 'حضور' | 'انصراف';
    };
  } | null>(null);
  const [checkoutModalSessions, setCheckoutModalSessions] = useState<string>('');
  const [checkoutModalError, setCheckoutModalError] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameId = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const studioFileInputRef = useRef<HTMLInputElement | null>(null);
  const permissionLockRef = useRef<boolean>(false);

  const activeStaff = staff.find((s) => s.id === selectedStaffId) || staff[0];
  const targetCenter = centers.find((c) => c.id === selectedCenterId) || centers[0];
  const currentDeviceId = getDeviceId();
  const deviceType = getDeviceTypeLabel();

  const DENIED_LOCK_GUIDANCE =
    'الإذن مرفوض من المتصفح. دوس على علامة القفل فوق جنب الرابط - اختار السماح للموقع والكاميرا - ثم دوس هنا: إعادة الفحص';

  // Check real GPS coordinates without ever faking inside-radius distance
  const checkCurrentLocation = useCallback(async (): Promise<{ lat: number; lng: number; dist: number } | null> => {
    if (!isHttpsSecureContext()) {
      setGpsDistance(null);
      setUserLocation(null);
      setGpsPermissionDenied(false);
      setGpsError(HTTPS_REQUIRED_MESSAGE);
      return null;
    }

    setIsCheckingGps(true);
    setGpsError(null);
    try {
      const gpsRes = await requestGpsPermissionSequential(targetCenter);
      if (!gpsRes.ok || !gpsRes.coords) {
        setUserLocation(null);
        setGpsDistance(null);
        setGpsPermissionDenied(Boolean(gpsRes.isDenied));
        setGpsError(gpsRes.message || GPS_DENIED_MESSAGE);
        return null;
      }

      const dist = gpsRes.distanceMeters ?? 0;
      setUserLocation(gpsRes.coords);
      setGpsDistance(dist);
      setGpsPermissionDenied(false);
      setGpsError(null);
      return { ...gpsRes.coords, dist };
    } finally {
      setIsCheckingGps(false);
    }
  }, [targetCenter]);

  useEffect(() => {
    let active = true;
    // Passively update GPS on mount ONLY if permission was already granted previously,
    // preserving User Gesture requirements for fresh browser permission prompts.
    void (async () => {
      if (!isHttpsSecureContext()) {
        if (active) setGpsError(HTTPS_REQUIRED_MESSAGE);
        return;
      }
      const alreadyGranted = await isGpsPermissionAlreadyGranted();
      if (active && alreadyGranted) {
        await checkCurrentLocation();
      }
    })();
    return () => {
      active = false;
    };
  }, [checkCurrentLocation]);

  // Combined sequential Location -> Camera permission requester (strictly awaits Step 1 GPS before Step 2 Camera)
  const ensureAutoLocationAndCamera = useCallback(
    async (opts?: {
      requestCamera?: boolean;
      openCameraAfter?: boolean;
      silentSuccess?: boolean;
    }): Promise<{ gpsRes: { lat: number; lng: number; dist: number } | null; cameraOk: boolean }> => {
      if (permissionLockRef.current) {
        return { gpsRes: null, cameraOk: false };
      }

      if (!isHttpsSecureContext()) {
        setGpsError(HTTPS_REQUIRED_MESSAGE);
        setCameraError(HTTPS_REQUIRED_MESSAGE);
        return { gpsRes: null, cameraOk: false };
      }

      const requestCamera = opts?.requestCamera ?? true;
      permissionLockRef.current = true;
      setIsPreparingHardware(true);
      setPermissionStepStatus('gps');
      setCameraError(null);
      setGpsError(null);

      try {
        // Step 1: Request GPS Permission FIRST (await completion before touching camera)
        const gpsResult = await checkCurrentLocation();
        if (!gpsResult) {
          // Do NOT proceed to camera permission when location fails or is denied
          return { gpsRes: null, cameraOk: false };
        }

        const detectedDesktop =
          typeof isDesktopMode === 'boolean'
            ? isDesktopMode
            : typeof window !== 'undefined' &&
              !/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);

        if (!requestCamera) {
          if (detectedDesktop) {
            localStorage.setItem(PERMISSION_GRANTED_KEY, 'true');
            setPermissionsSaved(true);
            if (!opts?.silentSuccess) {
              setLastScannedResult(
                `✅ تم تحديد الموقع GPS بنجاح لفرع (${targetCenter?.name}) — المسافة الحالية: ${gpsResult.dist} متر.`
              );
            }
          }
          return { gpsRes: gpsResult, cameraOk: false };
        }

        // Step 2: Request Camera Permission ONLY AFTER GPS succeeded (shows 2nd separate browser prompt)
        setPermissionStepStatus('camera');
        const camResult = await requestCameraPermissionSequential({
          facingMode,
          keepStreamOpen: false,
        });

        if (camResult.ok) {
          localStorage.setItem(PERMISSION_GRANTED_KEY, 'true');
          setPermissionsSaved(true);
          setGpsPermissionDenied(false);
          setGpsError(null);
          setCameraError(null);
          if (!opts?.silentSuccess) {
            setLastScannedResult(
              `✅ تم أخذ إذن تحديد الموقع وفتح الكاميرا بنجاح لفرع (${targetCenter?.name}) — المسافة الحالية: ${gpsResult.dist} متر.`
            );
          }
          return { gpsRes: gpsResult, cameraOk: true };
        }

        if (detectedDesktop && camResult.errorCode === 'CAMERA_NOT_FOUND') {
          localStorage.setItem(PERMISSION_GRANTED_KEY, 'true');
          setPermissionsSaved(true);
          if (!opts?.silentSuccess) {
            setLastScannedResult(
              `✅ تم تحديد الموقع GPS بنجاح لفرع (${targetCenter?.name}) — المسافة الحالية: ${gpsResult.dist} متر.`
            );
          }
        } else {
          setCameraError(camResult.message || CAMERA_DENIED_MESSAGE);
        }

        return { gpsRes: gpsResult, cameraOk: false };
      } finally {
        permissionLockRef.current = false;
        setIsPreparingHardware(false);
        setPermissionStepStatus('idle');
      }
    },
    [checkCurrentLocation, facingMode, isDesktopMode, targetCenter]
  );

  // One-time hardware permission setup ([⚙️ تجهيز الإحداثيات للجهاز])
  const handlePrepareHardwarePermissions = async () => {
    await ensureAutoLocationAndCamera({ requestCamera: true });
  };

  // Anytime Supervisor / Staff direct GPS + Camera permission refresh
  const handleSupervisorLocationRefresh = async () => {
    await ensureAutoLocationAndCamera({ requestCamera: true });
  };

  const stopScanner = useCallback(() => {
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsScanning(false);
  }, []);

  const captureCameraFrameSnapshot = useCallback(async (): Promise<string | undefined> => {
    if (mediaBlocked) return undefined;
    if (!videoRef.current || videoRef.current.readyState < 2) return undefined;
    try {
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = 320;
      snapCanvas.height = 240;
      const ctx = snapCanvas.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(videoRef.current, 0, 0, snapCanvas.width, snapCanvas.height);
      const rawUrl = snapCanvas.toDataURL('image/jpeg', 0.6);
      const finalUrl = compressPhotos ? await compressDataUrlImage(rawUrl, 240, 0.5) : rawUrl;
      setCapturedPhotoUrl(finalUrl);
      return finalUrl;
    } catch {
      return undefined;
    }
  }, [mediaBlocked, compressPhotos]);

  const processAttendancePunch = useCallback(
    async (
      method: 'qr' | 'online' | 'gps' | 'gps_qr',
      centerToRecordId: string,
      options?: {
        photoDataUrl?: string;
        qrToken?: string;
        overrideDistance?: number;
        overrideCoords?: { lat: number; lng: number };
        managerApprovalStatus?: 'pending' | 'approved' | 'rejected';
        explicitSessionsToday?: number;
        overridePunchType?: 'حضور' | 'انصراف';
      }
    ) => {
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      const staffName = activeStaff?.name || currentUser.name;
      const allowOnlineForCurrentUser = canUseOnlineAttendance(currentUser);

      // Security Guard: block forged online method from unauthorized callers
      if (method === 'online' && !allowOnlineForCurrentUser) {
        setCameraError('غير مصرح بتسجيل الحضور أون لاين لهذا الحساب.');
        return;
      }

      // Suspended branch guard
      const targetBranch = centers.find((c) => c.id === centerToRecordId);
      if (targetBranch?.isSuspended) {
        setCameraError(`تم إيقاف الفرع (${targetBranch.name}) مؤقتاً من قبل الإدارة العامة.`);
        return;
      }

      // Device lock check (Branch Desktop / Managers / Central Admins can record for branch staff on the center kiosk)
      const isBranchDesktopOrManager =
        currentUser.role === 'manager' ||
        Boolean(currentUser.isBranchAccount) ||
        isCentralAdminUser(currentUser);
      if (
        !isBranchDesktopOrManager &&
        activeStaff?.boundDeviceId &&
        activeStaff.boundDeviceId !== currentDeviceId
      ) {
        setCameraError(
          `هذا الحساب مقيد بجهاز آخر (${activeStaff.boundDeviceId}). يرجى فك ربط الجهاز أولاً.`
        );
        return;
      }

      // Re-fetch live GPS if missing
      let resolvedCoords = options?.overrideCoords || userLocation;
      let resolvedDist = options?.overrideDistance ?? gpsDistance;
      if (resolvedDist === null || !resolvedCoords) {
        const fresh = await checkCurrentLocation();
        if (fresh) {
          resolvedCoords = { lat: fresh.lat, lng: fresh.lng };
          resolvedDist = targetBranch
            ? calculateDistanceMeters(fresh.lat, fresh.lng, targetBranch.lat, targetBranch.lng)
            : fresh.dist;
        }
      }

      const allowedBranchRadius = targetBranch?.radiusMeters || workRules.gpsRadiusMeters || 100;
      const isExplicitOnlineMode = method === 'online' && allowOnlineForCurrentUser;

      // Normal GPS/QR attendance MUST pass normal GPS verification for ALL users (including Osama when using "تسجيل حضور" طبيعي)
      if (!isExplicitOnlineMode) {
        if (resolvedDist === null || !resolvedCoords) {
          setCameraError(
            gpsPermissionDenied
              ? DENIED_LOCK_GUIDANCE
              : '❌ الموقع الجغرافي GPS غير محدد حالياً — اضغط [تحديد موقعي الآن] أو [السماح للكاميرا والموقع GPS] أولاً.'
          );
          return;
        }
        if (
          resolvedDist > allowedBranchRadius &&
          options?.managerApprovalStatus !== 'pending' &&
          options?.managerApprovalStatus !== 'approved'
        ) {
          setOutOfRangeBlockedInfo({
            distance: resolvedDist,
            centerId: centerToRecordId,
            qrToken: options?.qrToken,
            lat: resolvedCoords.lat,
            lng: resolvedCoords.lng,
          });
          setCameraError(
            `❌ أنت خارج المركز - المسافة: ${resolvedDist} متر (الحد المسموح ${allowedBranchRadius} متر). لا يسمح بالتسجيل إلا بموافقة مدير الفرع.`
          );
          return;
        }
      }

      const distValue = resolvedDist ?? 0;
      const isWithin100Real = resolvedDist !== null && resolvedDist <= allowedBranchRadius;
      const exceptionUsed = isExplicitOnlineMode;

      // Check today's existing official records
      const userTodayRecords = attendance.filter(
        (a) => a.name === staffName && a.date === todayStr && !a.isFirstTimeTest
      );
      const autoType: 'حضور' | 'انصراف' = userTodayRecords.length % 2 === 0 ? 'حضور' : 'انصراف';
      const activeMode = punchDirectionRef.current;
      const type: 'حضور' | 'انصراف' =
        options?.overridePunchType || (activeMode === 'auto' ? autoType : activeMode);

      // Mandatory `عدد الجلسات اليومى` check on Checkout (`انصراف`)
      let parsedSessionsToday: number | undefined;
      if (type === 'انصراف') {
        if (typeof options?.explicitSessionsToday === 'number' && options.explicitSessionsToday >= 0) {
          parsedSessionsToday = Math.floor(options.explicitSessionsToday);
        } else if (sessionsTodayInput.trim() !== '' && !Number.isNaN(Number(sessionsTodayInput)) && Number(sessionsTodayInput) >= 0) {
          parsedSessionsToday = Math.floor(Number(sessionsTodayInput));
        } else {
          // Do NOT save Checkout without mandatory `عدد الجلسات اليومى`! Open prompt immediately
          setCheckoutModalSessions('');
          setCheckoutModalError('يرجى إدخال عدد الجلسات اليومى قبل تسجيل الانصراف (حقل إجباري).');
          setPendingCheckoutModal({
            method,
            centerToRecordId,
            options: {
              ...options,
              overrideDistance: resolvedDist ?? options?.overrideDistance,
              overrideCoords: resolvedCoords ?? options?.overrideCoords,
            },
          });
          setCameraError('❌ لا يتم حفظ الانصراف إلا بعد إدخال عدد الجلسات اليومى.');
          return;
        }
      }

      let delayMinutes = 0;
      if (type === 'حضور') {
        const currentHours = now.getHours();
        const currentMins = now.getMinutes();
        const totalCurrentMins = currentHours * 60 + currentMins;
        const shiftStartMins = workRules.shiftStartHour * 60 + (workRules.shiftStartMinute || 0);
        const graceLimit = shiftStartMins + (workRules.graceMinutes || 15);

        if (totalCurrentMins > graceLimit) {
          delayMinutes = totalCurrentMins - shiftStartMins;
        }
      }

      const timeStr = now.toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      const timeWithSeconds = now.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });

      const existingCheckInRec = userTodayRecords.find((a) => a.type === 'حضور');
      const approvalStatus = options?.managerApprovalStatus || 'approved';

      if (isExplicitOnlineMode && onRecordOnlineAttendance) {
        await onRecordOnlineAttendance({
          punchType: type,
          centerId: centerToRecordId,
          staffId: activeStaff?.id || currentUser.staffId,
          lat: resolvedCoords?.lat,
          lng: resolvedCoords?.lng,
          distanceMeters: resolvedDist ?? undefined,
          deviceId: currentDeviceId,
          deviceType,
          sessionsToday: type === 'انصراف' ? parsedSessionsToday : undefined,
          delay: delayMinutes,
          now,
        });
        playSuccessChime();
        setSessionsTodayInput('');
        setCameraError(null);
        setLastScannedResult(
          `✅ تم تسجيل (${type}) أون لاين بنجاح الساعة ${timeWithSeconds}${
            resolvedDist !== null ? ` (GPS: ${distValue}م)` : ''
          }`
        );
        setOutOfRangeBlockedInfo(null);
        return;
      }

      const payload: Omit<AttendanceRecord, 'id'> = {
        name: staffName,
        staffId: activeStaff?.id,
        employeeId: activeStaff?.id,
        centerId: centerToRecordId,
        branchId: centerToRecordId,
        type,
        time: timeStr,
        timeWithSeconds,
        checkIn: type === 'حضور' ? timeWithSeconds : existingCheckInRec?.timeWithSeconds || existingCheckInRec?.time,
        checkOut: type === 'انصراف' ? timeWithSeconds : undefined,
        sessionsToday: type === 'انصراف' ? parsedSessionsToday : undefined,
        date: todayStr,
        delay: delayMinutes,
        method: isExplicitOnlineMode ? 'online' : method,
        ...(isExplicitOnlineMode
          ? {
              isOnline: true,
              attendanceType: 'online' as const,
              exceptionFlag: true,
              isApprovedException: true,
              exceptionLabel: 'حضور أون لاين',
              source: 'online_exception_portal',
            }
          : {}),
        distanceMeters: distValue,
        isWithinGps: isWithin100Real,
        locationVerified: isExplicitOnlineMode ? true : isWithin100Real,
        lat: resolvedCoords?.lat,
        lng: resolvedCoords?.lng,
        deviceId: currentDeviceId,
        deviceType,
        photoDataUrl: !mediaBlocked ? options?.photoDataUrl : undefined,
        faceVerified: Boolean(enableFaceCheck && options?.photoDataUrl),
        managerApprovalStatus: approvalStatus,
        qrToken: options?.qrToken,
        idempotencyKey: `${staffName}_${type}_${todayStr}_${timeWithSeconds.slice(0, 5)}`,
        syncedToCloud: navigator.onLine,
        notes:
          approvalStatus === 'pending'
            ? `طلب تسجيل خارج نطاق 100م (${distValue}م) بانتظار موافقة مدير الفرع`
            : isExplicitOnlineMode
            ? 'حضور أون لاين'
            : `نطاق GPS الحقيقي: ${distValue}م | التحقق من الموقع: ${isWithin100Real ? 'نعم' : 'لا'}${
                type === 'انصراف' && parsedSessionsToday !== undefined
                  ? ` | عدد الجلسات اليومي: ${parsedSessionsToday}`
                  : delayMinutes > 0
                  ? ` | تأخير ${delayMinutes} دقيقة`
                  : ' | منضبط'
              }`,
      };

      if (approvalStatus === 'pending' && onRequestOutOfRangeApproval) {
        onRequestOutOfRangeApproval(payload);
        setLastScannedResult(
          `⏳ تم إرسال طلب موافقة لمدير الفرع لتوثيق (${type}) من خارج النطاق (المسافة: ${distValue} متر).`
        );
      } else {
        onRecordAttendance(payload);
        playSuccessChime();
        setSessionsTodayInput('');
        setCameraError(null);
        setLastScannedResult(
          exceptionUsed
            ? `✅ تم تسجيل (${type}) أون لاين الساعة ${timeWithSeconds}${
                resolvedDist !== null ? ` (GPS: ${distValue}م)` : ''
              }`
            : `✅ أنت داخل المركز - تم التحقق! تم تسجيل (${type}) للموظف: ${staffName} الساعة ${timeWithSeconds} (${distValue}م)${
                type === 'انصراف' && parsedSessionsToday !== undefined
                  ? ` — عدد الجلسات اليومي: ${parsedSessionsToday}`
                  : ''
              }${!navigator.onLine ? ' — محفوظ أوفلاين وسيتم المزامنة تلقائياً' : ''}`
        );
      }
      setOutOfRangeBlockedInfo(null);
    },
    [
      activeStaff,
      currentUser,
      centers,
      attendance,
      workRules,
      gpsDistance,
      gpsPermissionDenied,
      userLocation,
      currentDeviceId,
      deviceType,
      mediaBlocked,
      enableFaceCheck,
      sessionsTodayInput,
      checkCurrentLocation,
      onRecordAttendance,
      onRecordOnlineAttendance,
      onRequestOutOfRangeApproval,
    ]
  );

  const startScanner = async (
    isGpsQrCombined = false,
    overrideFacingMode?: 'environment' | 'user',
    precheckedGps?: { lat: number; lng: number; dist: number } | null
  ) => {
    if (permissionLockRef.current) return;

    if (!isHttpsSecureContext()) {
      setGpsError(HTTPS_REQUIRED_MESSAGE);
      setCameraError(HTTPS_REQUIRED_MESSAGE);
      return;
    }

    permissionLockRef.current = true;
    setIsPreparingHardware(true);
    setCameraError(null);
    setGpsError(null);
    setLastScannedResult(null);
    setOutOfRangeBlockedInfo(null);

    try {
      // Step 1: Request GPS Permission FIRST (await before requesting Camera)
      let liveCheck: { lat: number; lng: number; dist: number } | null = precheckedGps || null;
      if (isGpsQrCombined && !liveCheck) {
        setPermissionStepStatus('gps');
        const gpsResult = await requestGpsPermissionSequential(targetCenter);
        if (!gpsResult.ok || !gpsResult.coords) {
          setUserLocation(null);
          setGpsDistance(null);
          setGpsPermissionDenied(Boolean(gpsResult.isDenied));
          const gpsMsg = gpsResult.message || GPS_DENIED_MESSAGE;
          setGpsError(gpsMsg);
          setCameraError(gpsMsg);
          // STOP immediately: never request Camera permission if GPS failed
          return;
        }
        liveCheck = {
          lat: gpsResult.coords.lat,
          lng: gpsResult.coords.lng,
          dist: gpsResult.distanceMeters ?? 0,
        };
        setUserLocation(gpsResult.coords);
        setGpsDistance(liveCheck.dist);
        setGpsPermissionDenied(false);
        setGpsError(null);
      }

      if (streamRef.current) {
        stopScanner();
      }

      // Step 2: Request Camera Permission ONLY AFTER GPS succeeded
      setPermissionStepStatus('camera');
      const activeFacing = overrideFacingMode || facingMode;
      const camResult = await requestCameraPermissionSequential({
        facingMode: activeFacing,
        keepStreamOpen: true,
      });

      if (!camResult.ok || !camResult.stream) {
        setCameraError(camResult.message || CAMERA_DENIED_MESSAGE);
        setIsScanning(false);
        return;
      }

      const stream = camResult.stream;

      // Save permissions granted once!
      localStorage.setItem(PERMISSION_GRANTED_KEY, 'true');
      setPermissionsSaved(true);
      setGpsPermissionDenied(false);

      streamRef.current = stream;
      setIsScanning(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.muted = true;
        await videoRef.current.play().catch(() => {});

        const tick = async () => {
          if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
            if (!canvasRef.current) {
              canvasRef.current = document.createElement('canvas');
            }
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });

            if (ctx) {
              canvas.height = videoRef.current.videoHeight;
              canvas.width = videoRef.current.videoWidth;
              ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'attemptBoth',
              });

              if (code && code.data) {
                const validation = validateDynamicQrPayload(
                  code.data,
                  centers.map((c) => c.id)
                );

                if (!validation.valid) {
                  stopScanner();
                  setCameraError(validation.reason || 'الباركود غير صالح أو قديم.');
                  return;
                }

                const snapshotUrl = await captureCameraFrameSnapshot();
                stopScanner();

                const scannedCenter = validation.centerId || selectedCenterId;
                const scannedCenterObj = centers.find((c) => c.id === scannedCenter);
                const coordsUsed = liveCheck
                  ? { lat: liveCheck.lat, lng: liveCheck.lng }
                  : userLocation;

                if (!coordsUsed) {
                  setCameraError(
                    gpsPermissionDenied
                      ? DENIED_LOCK_GUIDANCE
                      : '❌ الموقع غير محدد حالياً — اضغط [تحديد موقعي الآن] وإعادة المحاولة.'
                  );
                  return;
                }

                const finalDist = scannedCenterObj
                  ? calculateDistanceMeters(
                      coordsUsed.lat,
                      coordsUsed.lng,
                      scannedCenterObj.lat,
                      scannedCenterObj.lng
                    )
                  : liveCheck?.dist ?? gpsDistance ?? 999999;

                const forcedMode = punchDirectionRef.current !== 'auto' ? punchDirectionRef.current : undefined;
                await processAttendancePunch(isGpsQrCombined ? 'gps_qr' : 'qr', scannedCenter, {
                  photoDataUrl: snapshotUrl,
                  qrToken: code.data,
                  overrideDistance: finalDist,
                  overrideCoords: coordsUsed,
                  overridePunchType: forcedMode,
                });
                return;
              }
            }
          }

          if (streamRef.current) {
            animationFrameId.current = requestAnimationFrame(tick);
          }
        };

        requestAnimationFrame(tick);
      }
    } catch {
      setCameraError(CAMERA_DENIED_MESSAGE);
      setIsScanning(false);
    } finally {
      permissionLockRef.current = false;
      setIsPreparingHardware(false);
      setPermissionStepStatus('idle');
    }
  };

  // Fallback: Upload QR image from Studio Gallery and decode cleanly via jsQR
  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError(null);
    setLastScannedResult(null);

    const img = new Image();
    const reader = new FileReader();
    reader.onload = () => {
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            setCameraError('تعذر قراءة الصورة من الجهاز.');
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'attemptBoth',
          });

          if (!code || !code.data) {
            setCameraError('لم يتم العثور على رمز QR واضح داخل الصورة المرفوعة — حاول صورة أوضح.');
            return;
          }

          const validation = validateDynamicQrPayload(
            code.data,
            centers.map((c) => c.id)
          );
          if (!validation.valid) {
            setCameraError(validation.reason || 'باركود QR الموجود بالصورة غير صالح أو منتهي الصلاحية.');
            return;
          }

          const liveGps = userLocation
            ? { lat: userLocation.lat, lng: userLocation.lng, dist: gpsDistance ?? 0 }
            : await checkCurrentLocation();

          if (!liveGps) {
            setCameraError(DENIED_LOCK_GUIDANCE);
            return;
          }

          const scannedCenter = validation.centerId || selectedCenterId;
          const scannedCenterObj = centers.find((c) => c.id === scannedCenter);
          const finalDist = scannedCenterObj
            ? calculateDistanceMeters(liveGps.lat, liveGps.lng, scannedCenterObj.lat, scannedCenterObj.lng)
            : liveGps.dist;

          await processAttendancePunch('gps_qr', scannedCenter, {
            qrToken: code.data,
            overrideDistance: finalDist,
            overrideCoords: { lat: liveGps.lat, lng: liveGps.lng },
          });
        } catch {
          setCameraError('حدث خطأ أثناء فك تشفير صورة QR.');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, [stopScanner]);

  const activeAllowedRadius = targetCenter?.radiusMeters || workRules.gpsRadiusMeters || 100;
  const isWithin100m = gpsDistance !== null && gpsDistance <= activeAllowedRadius;
  const isWithinGpsRadius =
    gpsDistance !== null && gpsDistance <= Math.max(activeAllowedRadius, workRules.gpsRadiusMeters || 200);
  const canShowOnlineAttendanceOption = canUseOnlineAttendance(currentUser);

  const todayIsoStr = new Date().toISOString().slice(0, 10);
  const centerLookup = new Map(centers.map((c) => [c.id, c.name]));

  // Service-layer defense-in-depth sanitization inside attendance UI
  const safeAttendance = sanitizeAttendanceList(attendance, currentUser);
  const sheetEligibleStaff = staff.filter((s) => !isHiddenOnlineDeveloperStaff(s));
  const todayPresentRecords = safeAttendance.filter(
    (a) => a.date === todayIsoStr && a.type === 'حضور'
  );
  const todayLateRecords = todayPresentRecords.filter((a) => (a.delay || 0) > 0);
  const todayCheckoutRecords = safeAttendance.filter(
    (a) => a.date === todayIsoStr && a.type === 'انصراف'
  );
  const presentNameSet = new Set(todayPresentRecords.map((a) => a.name));
  const todayAbsentStaffList = sheetEligibleStaff.filter((s) => !presentNameSet.has(s.name));

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      {/* Instant Smart Sub-Tabs inside Attendance/Scanner Page */}
      {/* Live Attendance Spark Plan Notice */}
      <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl px-4 py-2 text-[11px] font-bold text-emerald-400 flex flex-wrap items-center justify-between gap-2">
        <span>🟢 بث الحضور المباشر (Live onSnapshot) نشط داخل هذه الصفحة فقط</span>
        <span className="text-[10px] text-emerald-300/90">يتوقف تلقائياً فور الخروج لتوفير استهلاك الباقة المجانية Spark</span>
      </div>

      {/* Interactive Sub-Tabs for Today / Late / Absent / Checkout directly synced */}
      <div className="bg-theme-card border border-theme-main rounded-2xl p-2 shadow-lg flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold">
        {[
          { id: 'punch', label: '📍 تسجيل GPS + QR' },
          { id: 'today', label: `اليوم (${todayPresentRecords.length})` },
          { id: 'late', label: `المتأخرين (${todayLateRecords.length})` },
          { id: 'absent', label: `الغائبين (${todayAbsentStaffList.length})` },
          { id: 'checkout', label: `المنصرفين (${todayCheckoutRecords.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setScannerSubTab(tab.id as typeof scannerSubTab);
              setListPage(1);
            }}
            className={`px-3 py-2 rounded-xl transition cursor-pointer whitespace-nowrap ${
              scannerSubTab === tab.id
                ? 'bg-theme-accent text-[#0A1020] font-black shadow'
                : 'bg-theme-sub text-theme-secondary hover:text-theme-primary border border-theme-main'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Quick Filter Views (Today / Late / Absent / Checkout) */}
      {scannerSubTab !== 'punch' && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-xl space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-theme-main pb-3">
            <h3 className="font-black text-base text-theme-primary">
              {scannerSubTab === 'today' && `سجل حضور اليوم (${todayIsoStr})`}
              {scannerSubTab === 'late' && `قائمة المتأخرين اليوم (${todayIsoStr})`}
              {scannerSubTab === 'absent' && `قائمة غير المسجلين / الغائبين اليوم (${todayIsoStr})`}
              {scannerSubTab === 'checkout' && `قائمة المنصرفين اليوم (${todayIsoStr})`}
            </h3>
            <button
              type="button"
              onClick={() => setScannerSubTab('punch')}
              className="liquid-btn px-3 py-1.5 rounded-xl bg-theme-accent text-theme-accent-contrast font-black text-[11px] cursor-pointer"
            >
              عودة للتسجيل
            </button>
          </div>

          {scannerSubTab === 'absent' ? (
            todayAbsentStaffList.length === 0 ? (
              <p className="text-center py-6 text-emerald-400 font-bold">
                جميع الموظفين في النطاق سجلوا الحضور اليوم بنجاح!
              </p>
            ) : (
              (() => {
                const totalPages = Math.max(1, Math.ceil(todayAbsentStaffList.length / SCANNER_PAGE_SIZE));
                const safePage = Math.min(listPage, totalPages);
                const pageItems = todayAbsentStaffList.slice(
                  (safePage - 1) * SCANNER_PAGE_SIZE,
                  safePage * SCANNER_PAGE_SIZE
                );
                return (
                  <div className="space-y-3">
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {pageItems.map((s) => (
                        <div
                          key={s.id}
                          onClick={() => onOpenStaffProfile?.(s.id)}
                          className={`p-3 rounded-2xl bg-theme-sub border border-theme-main hover:border-theme-accent flex items-center justify-between gap-2 transition ${
                            onOpenStaffProfile ? 'cursor-pointer' : ''
                          }`}
                        >
                          <div>
                            <strong className="text-theme-primary block">{s.name}</strong>
                            <span className="text-[11px] text-theme-secondary">
                              {s.jobTitle || s.hierarchy} • {centerLookup.get(s.centerId) || s.centerId}
                            </span>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[10px] font-black">
                            لم يسجل اليوم
                          </span>
                        </div>
                      ))}
                    </div>
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between pt-2 border-t border-theme-main text-[11px]">
                        <span className="text-theme-secondary font-bold">
                          عرض {pageItems.length} من {todayAbsentStaffList.length} (صفحة {safePage} / {totalPages})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setListPage((p) => Math.max(1, p - 1))}
                            className="px-2.5 py-1 rounded-lg bg-theme-sub border border-theme-main disabled:opacity-40 font-black cursor-pointer"
                          >
                            السابق
                          </button>
                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setListPage((p) => Math.min(totalPages, p + 1))}
                            className="px-2.5 py-1 rounded-lg bg-theme-sub border border-theme-main disabled:opacity-40 font-black cursor-pointer"
                          >
                            التالي 20
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            )
          ) : (
            (() => {
              const targetList =
                scannerSubTab === 'today'
                  ? todayPresentRecords
                  : scannerSubTab === 'late'
                  ? todayLateRecords
                  : todayCheckoutRecords;
              if (targetList.length === 0) {
                return (
                  <p className="text-center py-6 text-theme-muted font-bold">
                    لا توجد حركات مسجلة في هذا التبويب اليوم حتى الآن.
                  </p>
                );
              }
              const totalPages = Math.max(1, Math.ceil(targetList.length / SCANNER_PAGE_SIZE));
              const safePage = Math.min(listPage, totalPages);
              const pageRecords = targetList.slice(
                (safePage - 1) * SCANNER_PAGE_SIZE,
                safePage * SCANNER_PAGE_SIZE
              );
              return (
                <div className="space-y-3">
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {pageRecords.map((rec) => {
                      const canSeePersonalOnlineMeta =
                        canViewOnlineAttendanceMeta(currentUser, rec) &&
                        isOnlineOrExceptionAttendance(rec as AttendanceRecord & Record<string, unknown>);
                      const isSanitizedNormal = isSanitizedNormalAttendanceDisplay(rec, currentUser);
                      return (
                      <div
                        key={rec.id}
                        onClick={() => onOpenAttendanceDetail?.(rec)}
                        className={`p-3 rounded-2xl bg-theme-sub border border-theme-main hover:border-theme-accent flex flex-wrap items-center justify-between gap-2 transition ${
                          onOpenAttendanceDetail ? 'cursor-pointer' : ''
                        }`}
                      >
                        <div>
                          <strong className="text-theme-primary block">{rec.name}</strong>
                          <span className="text-[11px] text-theme-secondary">
                            {centerLookup.get(rec.centerId) || rec.centerId} •{' '}
                            {rec.timeWithSeconds || rec.time}
                          </span>
                          {canSeePersonalOnlineMeta && (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-black">
                              حضور أون لاين{rec.distanceMeters !== undefined ? ` • GPS: ${rec.distanceMeters}م` : ''}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {rec.delay > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[10px] font-black">
                              تأخير {rec.delay} د
                            </span>
                          )}
                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-black">
                            {canSeePersonalOnlineMeta
                              ? `${rec.type} (أون لاين)`
                              : isSanitizedNormal
                              ? `${rec.type} (حضور طبيعي)`
                              : `${rec.type} (${rec.method})`}
                          </span>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between pt-2 border-t border-theme-main text-[11px]">
                      <span className="text-theme-secondary font-bold">
                        عرض {pageRecords.length} من {targetList.length} (صفحة {safePage} / {totalPages})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setListPage((p) => Math.max(1, p - 1))}
                          className="px-2.5 py-1 rounded-lg bg-theme-sub border border-theme-main disabled:opacity-40 font-black cursor-pointer"
                        >
                          السابق
                        </button>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setListPage((p) => Math.min(totalPages, p + 1))}
                          className="px-2.5 py-1 rounded-lg bg-theme-sub border border-theme-main disabled:opacity-40 font-black cursor-pointer"
                        >
                          التالي 20
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>
      )}

      {scannerSubTab === 'punch' && (
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5 text-theme-primary">
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-theme-accent-light text-theme-accent border border-theme-accent/30 text-xs font-bold mb-1">
            <Compass className="w-3.5 h-3.5" />
            <span>نظام الحضور الموثق GPS + QR المتحرك (كل 30 ثانية)</span>
          </div>
          <h2 className="text-xl md:text-2xl font-black text-theme-primary">
            تسجيل الحضور والانصراف الذكي — مراكز تأهيل البحيرة
          </h2>
          <p className="text-xs text-theme-secondary">
            يتحقق من الموقع الجغرافي (نطاق 100م) + يمسح QR المتجدد من شاشة المركز + حفظ تلقائي أوفلاين
          </p>
        </div>

        {/* Offline Banner Notice inside Scanner */}
        {!navigator.onLine && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-xs font-bold flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              أنت غير متصل بالإنترنت حالياً — سيتم تسجيل حركتك محلياً بأمان ومزامنتها فور عودة النت بدون تكرار.
            </span>
          </div>
        )}

        {/* Employee's Own Sessions Count Card (اليوم - الأسبوع - الشهر - السنة) */}
        {activeStaff && (() => {
          const ownTotals = computeSessionsSummary(attendance, {
            staffId: activeStaff.id,
            staffName: activeStaff.name,
            todayStr: todayIsoStr,
          });
          return (
            <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-theme-accent flex items-center gap-1.5">
                  <ClipboardCheck className="w-4 h-4" />
                  <span>جلساتي المسجلة ({activeStaff.name}):</span>
                </span>
                <span className="text-[10px] text-theme-muted font-bold">
                  الحركات الرسمية المعتمدة فقط
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
                <div className="p-2 rounded-xl bg-theme-card border border-theme-main">
                  <span className="text-[10px] text-theme-muted block">جلسات اليوم</span>
                  <strong className="text-base font-black text-emerald-400">{ownTotals.today}</strong>
                </div>
                <div className="p-2 rounded-xl bg-theme-card border border-theme-main">
                  <span className="text-[10px] text-theme-muted block">الأسبوع</span>
                  <strong className="text-base font-black text-blue-400">{ownTotals.week}</strong>
                </div>
                <div className="p-2 rounded-xl bg-theme-card border border-theme-main">
                  <span className="text-[10px] text-theme-muted block">الشهر</span>
                  <strong className="text-base font-black text-amber-400">{ownTotals.month}</strong>
                </div>
                <div className="p-2 rounded-xl bg-theme-card border border-theme-main">
                  <span className="text-[10px] text-theme-muted block">السنة</span>
                  <strong className="text-base font-black text-theme-primary">{ownTotals.year}</strong>
                </div>
              </div>
            </div>
          );
        })()}

        {/* HTTPS Security Warning Banner when opened on non-HTTPS origin */}
        {!isHttpsSecure && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border-2 border-rose-500/50 text-rose-300 text-xs font-black flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{HTTPS_REQUIRED_MESSAGE}</span>
          </div>
        )}

        {/* NEW ADDITION - لا تمسح القديم: Direct Auto Location + Camera Permission Button (For Employees & Supervisors) */}
        <div className="p-4 rounded-2xl bg-indigo-500/15 border-2 border-indigo-500/40 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-indigo-300 font-black">
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <span>زر مباشر لأخذ إذن تحديد الموقع وفتح الكاميرا تلقائياً</span>
            </div>
            {permissionsSaved && !gpsPermissionDenied && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-black text-[10px]">
                الأذونات مفعّلة ✓
              </span>
            )}
          </div>
          <p className="text-theme-secondary leading-relaxed">
            يعمل تلقائياً عند الضغط على الحضور أو الانصراف، أو بالضغط هنا مباشرة في أي وقت يحتاج فيه المشرف أو الموظف تحديد الموقع وفتح الكاميرا.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePrepareHardwarePermissions}
              disabled={isPreparingHardware || isCheckingGps}
              className="flex-1 min-w-[200px] min-h-[46px] bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-wait text-white font-black py-2.5 px-4 rounded-xl cursor-pointer transition flex items-center justify-center gap-2 shadow-md"
            >
              {isPreparingHardware ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              ) : (
                <>
                  <Camera className="w-4 h-4 shrink-0" />
                  <MapPin className="w-4 h-4 shrink-0" />
                </>
              )}
              <span>
                {isPreparingHardware
                  ? permissionStepStatus === 'gps'
                    ? 'الخطوة 1/2: بانتظار السماح بالموقع (GPS)...'
                    : permissionStepStatus === 'camera'
                    ? 'الخطوة 2/2: بانتظار السماح بالكاميرا...'
                    : 'جاري أخذ إذن الموقع والكاميرا تلقائياً...'
                  : 'أخذ إذن تحديد الموقع والكاميرا تلقائياً'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleSupervisorLocationRefresh()}
              disabled={isPreparingHardware || isCheckingGps}
              className="px-4 min-h-[46px] rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 disabled:opacity-60 text-emerald-300 border border-emerald-500/40 font-black text-xs flex items-center gap-1.5 cursor-pointer transition"
            >
              {isCheckingGps ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              ) : (
                <MapPin className="w-4 h-4 shrink-0" />
              )}
              <span>{isCheckingGps ? 'جاري تحديد الموقع...' : 'تحديد موقع المشرف الآن'}</span>
            </button>
            {gpsPermissionDenied && (
              <button
                type="button"
                onClick={handlePrepareHardwarePermissions}
                disabled={isPreparingHardware || isCheckingGps}
                className="px-4 min-h-[46px] rounded-xl bg-amber-500 text-[#0A1020] font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${isPreparingHardware ? 'animate-spin' : ''}`} />
                <span>إعادة الفحص</span>
              </button>
            )}
          </div>
        </div>

        {/* Punch Type, Direct الحضور / الانصراف Buttons (Auto Location + Camera) & Mandatory Checkout Sessions Count */}
        {(() => {
          const staffName = activeStaff?.name || currentUser.name;
          const userTodayOfficialCount = safeAttendance.filter(
            (a) => a.name === staffName && a.date === todayIsoStr && !a.isFirstTimeTest
          ).length;
          const effectiveNextType: 'حضور' | 'انصراف' =
            punchDirectionMode === 'auto'
              ? userTodayOfficialCount % 2 === 0
                ? 'حضور'
                : 'انصراف'
              : punchDirectionMode;
          const detectedDesktop =
            typeof isDesktopMode === 'boolean'
              ? isDesktopMode
              : typeof window !== 'undefined' &&
                !/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);

          const handleDirectPunchPress = async (targetType: 'حضور' | 'انصراف') => {
            if (permissionLockRef.current || isPreparingHardware || isCheckingGps) return;
            setPunchDirectionSynced(targetType);
            setCameraError(null);
            setGpsError(null);
            if (!isHttpsSecureContext()) {
              setGpsError(HTTPS_REQUIRED_MESSAGE);
              setCameraError(HTTPS_REQUIRED_MESSAGE);
              return;
            }
            if (detectedDesktop) {
              const { gpsRes } = await ensureAutoLocationAndCamera({
                requestCamera: false,
                silentSuccess: true,
              });
              if (!gpsRes) return;
              await processAttendancePunch('gps', selectedCenterId, {
                overrideCoords: { lat: gpsRes.lat, lng: gpsRes.lng },
                overrideDistance: gpsRes.dist,
                overridePunchType: targetType,
              });
            } else {
              // Sequential on mobile: await Step 1 (GPS) -> ONLY if succeeded, await Step 2 (Camera)
              await startScanner(true);
            }
          };

          const handleOnlineAttendancePress = async () => {
            if (!canShowOnlineAttendanceOption) return;
            setCameraError(null);
            setGpsError(null);
            await processAttendancePunch('online', selectedCenterId, {
              overridePunchType: effectiveNextType,
            });
          };

          return (
            <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-theme-primary">نوع التسجيل الحالي:</span>
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'auto', label: `تلقائي (${userTodayOfficialCount % 2 === 0 ? 'حضور' : 'انصراف'})` },
                    { id: 'حضور', label: 'حضور' },
                    { id: 'انصراف', label: 'انصراف' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        const nextMode = mode.id as typeof punchDirectionMode;
                        setPunchDirectionSynced(nextMode);
                      }}
                      className={`px-3 py-1.5 rounded-xl font-black border cursor-pointer transition ${
                        punchDirectionMode === mode.id
                          ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent'
                          : 'bg-theme-card text-theme-secondary border-theme-main'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Exclusive Side-by-Side Choice for Authorized Abadeya Director ONLY:
                  1. تسجيل حضور (حضور طبيعي GPS)  |  2. حضور أون لاين */}
              {canShowOnlineAttendanceOption && (
                <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/35 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-indigo-300 flex items-center gap-1.5 text-xs">
                      <Sparkles className="w-4 h-4 text-[#E9B44C]" />
                      <span>خيارات تسجيل الحضور لحسابك</span>
                    </span>
                    <span className="text-[10px] text-theme-muted font-bold">
                      {effectiveNextType}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleDirectPunchPress(effectiveNextType)}
                      disabled={isPreparingHardware || isCheckingGps}
                      className="min-h-[48px] bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 px-4 rounded-xl cursor-pointer transition flex items-center justify-center gap-2 shadow-md active:scale-95 disabled:opacity-60 disabled:cursor-wait"
                    >
                      {isPreparingHardware || isCheckingGps ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                      ) : (
                        <MapPin className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {isPreparingHardware
                          ? permissionStepStatus === 'gps'
                            ? 'جاري طلب إذن الموقع...'
                            : 'جاري طلب إذن الكاميرا...'
                          : 'تسجيل حضور'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOnlineAttendancePress()}
                      disabled={isPreparingHardware || isCheckingGps}
                      className="min-h-[48px] bg-[#E9B44C] hover:bg-[#d89f35] text-[#0A1020] font-black py-2.5 px-4 rounded-xl cursor-pointer transition flex items-center justify-center gap-2 shadow-md active:scale-95 disabled:opacity-60"
                    >
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>حضور أون لاين</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Direct One-Tap الحضور & الانصراف Buttons with Sequential Location -> Camera Permissions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void handleDirectPunchPress('حضور')}
                  disabled={isPreparingHardware || isCheckingGps}
                  className="min-h-[48px] bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 px-4 rounded-xl cursor-pointer transition flex items-center justify-center gap-2 shadow-md active:scale-95 disabled:opacity-60 disabled:cursor-wait"
                >
                  {isPreparingHardware || isCheckingGps ? (
                    <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {isPreparingHardware
                      ? permissionStepStatus === 'gps'
                        ? 'بانتظار إذن الموقع (1/2)...'
                        : permissionStepStatus === 'camera'
                        ? 'بانتظار إذن الكاميرا (2/2)...'
                        : 'جاري التحقق من الأذونات...'
                      : 'حضور الآن (موقع + كاميرا تلقائي)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDirectPunchPress('انصراف')}
                  disabled={isPreparingHardware || isCheckingGps}
                  className="min-h-[48px] bg-amber-500 hover:bg-amber-400 text-[#0A1020] font-black py-2.5 px-4 rounded-xl cursor-pointer transition flex items-center justify-center gap-2 shadow-md active:scale-95 disabled:opacity-60 disabled:cursor-wait"
                >
                  {isPreparingHardware || isCheckingGps ? (
                    <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                  ) : (
                    <Clock className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {isPreparingHardware
                      ? permissionStepStatus === 'gps'
                        ? 'بانتظار إذن الموقع (1/2)...'
                        : permissionStepStatus === 'camera'
                        ? 'بانتظار إذن الكاميرا (2/2)...'
                        : 'جاري التحقق من الأذونات...'
                      : 'انصراف الآن (موقع + كاميرا تلقائي)'}
                  </span>
                </button>
              </div>

              {effectiveNextType === 'انصراف' && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2">
                  <label className="font-black text-amber-300 block">
                    عدد الجلسات اليومى (حقل إجباري قبل حفظ الانصراف) *:
                  </label>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={sessionsTodayInput}
                    onChange={(e) => setSessionsTodayInput(e.target.value)}
                    placeholder="أدخل عدد الجلسات التي أتممتها اليوم (مثال: 6)"
                    className="w-full bg-theme-card border border-amber-500/50 text-theme-primary font-black p-3 rounded-xl focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}
            </div>
          );
        })()}

        {/* Adaptive Desktop Screen / Mobile Camera Scan */}
        {(() => {
          const detectedDesktop =
            typeof isDesktopMode === 'boolean'
              ? isDesktopMode
              : typeof window !== 'undefined' &&
                !/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);

          if (detectedDesktop) {
            return (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-blue-300 font-black">
                    <Monitor className="w-5 h-5 shrink-0" />
                    <span>وضع شاشة الديسك توب للمركز — المسح على الشاشة + الموقع + المزامنة</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void checkCurrentLocation()}
                      disabled={isCheckingGps || isPreparingHardware}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black text-[11px] flex items-center gap-1 cursor-pointer hover:bg-amber-500/30 disabled:opacity-60"
                    >
                      {isCheckingGps ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5" />
                      )}
                      <span>{isCheckingGps ? 'جاري تحديد الموقع...' : 'تحديد موقعي الآن'}</span>
                    </button>
                    {onManualSync && (
                      <button
                        type="button"
                        onClick={onManualSync}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 font-black text-[11px] flex items-center gap-1 cursor-pointer hover:bg-emerald-600/30"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>مزامنة فورية</span>
                      </button>
                    )}
                    {onOpenQrScreen && (
                      <button
                        type="button"
                        onClick={onOpenQrScreen}
                        className="px-2.5 py-1.5 rounded-xl bg-theme-accent-light text-theme-accent border border-theme-accent/40 font-black text-[11px] flex items-center gap-1 cursor-pointer hover:opacity-90"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>عرض باركود شاشة المركز</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* NEW ADDITION - لا تمسح القديم: Exact Branch Desktop Activation + Pairing + GPS + Firebase Button */}
                {onActivateDesktopBranch && (
                  <button
                    type="button"
                    onClick={() => void onActivateDesktopBranch(selectedCenterId)}
                    className="w-full min-h-[52px] bg-emerald-600 hover:bg-emerald-500 text-white font-black py-3 px-4 rounded-2xl text-xs sm:text-sm transition shadow-lg shadow-emerald-600/25 active:scale-95 cursor-pointer flex items-center justify-center gap-2 border border-emerald-400/40"
                  >
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                    <span>تفعيل واقتران وتحديد الموقع GPS وربط Firebase</span>
                  </button>
                )}

                {/* Desktop Large Prominent Screen Scan Button */}
                <button
                  type="button"
                  disabled={isPreparingHardware || isCheckingGps}
                  onClick={() =>
                    void (async () => {
                      const gpsRes = await checkCurrentLocation();
                      if (!gpsRes) return;
                      await processAttendancePunch('gps', selectedCenterId, {
                        overrideCoords: { lat: gpsRes.lat, lng: gpsRes.lng },
                        overrideDistance: gpsRes.dist,
                      });
                    })()
                  }
                  className="w-full min-h-[64px] bg-gradient-to-l from-[#E9B44C] via-[#f0c467] to-[#E9B44C] hover:opacity-95 disabled:opacity-60 disabled:cursor-wait text-[#0A1020] font-black py-4 px-5 rounded-2xl text-base sm:text-lg transition shadow-2xl shadow-[#E9B44C]/30 active:scale-95 cursor-pointer flex items-center justify-center gap-2.5 border-2 border-white/25"
                >
                  {isCheckingGps || isPreparingHardware ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <Monitor className="w-6 h-6" />
                  )}
                  <span>
                    {isCheckingGps || isPreparingHardware
                      ? 'جاري التحقق من الموقع (GPS)...'
                      : 'تسجيل الحضور / الانصراف — مسح على شاشة الديسك توب (GPS)'}
                  </span>
                </button>
              </div>
            );
          }

          return (
            /* Mobile Large Camera Scan Button (Sequential GPS -> Camera) */
            <button
              type="button"
              disabled={isPreparingHardware || isCheckingGps}
              onClick={() => (isScanning ? stopScanner() : void startScanner(true))}
              className="w-full min-h-[56px] bg-gradient-to-l from-[#E9B44C] via-[#f0c467] to-[#E9B44C] hover:opacity-95 disabled:opacity-60 disabled:cursor-wait text-[#0A1020] font-black py-4 px-5 rounded-2xl text-base sm:text-lg transition shadow-2xl shadow-[#E9B44C]/30 active:scale-95 cursor-pointer flex items-center justify-center gap-2.5 border-2 border-white/25"
            >
              {isPreparingHardware || isCheckingGps ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Camera className="w-5 h-5" />
              )}
              <span>
                {isPreparingHardware || isCheckingGps
                  ? permissionStepStatus === 'gps'
                    ? 'الخطوة 1/2: بانتظار السماح بالموقع (GPS)...'
                    : permissionStepStatus === 'camera'
                    ? 'الخطوة 2/2: بانتظار السماح بالكاميرا...'
                    : 'جاري طلب الأذونات...'
                  : isScanning
                  ? 'إغلاق الكاميرا الآن'
                  : 'تسجيل الحضور / الانصراف — مسح بالكاميرا (GPS + QR)'}
              </span>
            </button>
          );
        })()}

        {/* Always-Available Camera Fallback & Control Row (فتح الكاميرا يدوياً + رفع صورة QR من الاستوديو) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <button
              type="button"
              disabled={isPreparingHardware || isCheckingGps}
              onClick={() => (isScanning ? stopScanner() : void startScanner(true, 'environment'))}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-theme-sub hover:border-theme-accent border border-theme-main text-theme-primary font-black flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-60 disabled:cursor-wait"
            >
              {isPreparingHardware ? (
                <Loader2 className="w-4 h-4 text-theme-accent animate-spin" />
              ) : (
                <Camera className="w-4 h-4 text-theme-accent" />
              )}
              <span>
                {isPreparingHardware
                  ? 'جاري طلب الأذونات...'
                  : isScanning
                  ? 'إغلاق الكاميرا'
                  : 'فتح الكاميرا يدوياً'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => studioFileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-theme-sub hover:border-theme-accent border border-theme-main text-theme-primary font-black flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <ImagePlus className="w-4 h-4 text-emerald-400" />
              <span>رفع صورة QR من الاستوديو</span>
            </button>
            <input
              ref={studioFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleQrImageUpload}
              className="hidden"
            />
          </div>

        {/* Toggle for Secondary/Backup Controls (Preserves Legacy Buttons without Clutter) */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-theme-sub border border-theme-main flex items-center gap-2 flex-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-bold text-theme-secondary">حالة الأذونات:</span>
            <span className="font-black text-[11px] text-emerald-400">
              {permissionsSaved && !gpsPermissionDenied ? 'مفعّلة معاً ✓' : 'تنتظر التفعيل'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedScannerTools((v) => !v)}
            className="px-3 py-2.5 rounded-xl bg-theme-sub border border-theme-main text-theme-secondary font-bold text-[11px] cursor-pointer hover:text-theme-primary"
          >
            {showAdvancedScannerTools ? 'إخفاء الأدوات المتقدمة' : 'خيارات الفحص المتقدمة'}
          </button>
        </div>

        {showAdvancedScannerTools && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs p-3 rounded-2xl bg-theme-sub/60 border border-theme-main">
            <button
              type="button"
              onClick={handlePrepareHardwarePermissions}
              disabled={isPreparingHardware}
              className="p-3 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 font-black transition cursor-pointer"
            >
              {isPreparingHardware ? 'جاري الفحص...' : 'إعادة فحص أذونات الكاميرا والموقع'}
            </button>

            <button
              type="button"
              onClick={() => setEnableFaceCheck((v) => !v)}
              className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                enableFaceCheck
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : 'bg-theme-sub border-theme-main text-theme-secondary'
              }`}
            >
              <span className="font-bold flex items-center gap-1.5">
                <ScanFace className="w-4 h-4" />
                <span>لقطة تحقق مع المسح:</span>
              </span>
              <span className="font-black text-[11px]">
                {enableFaceCheck ? 'مفعّلة ✓' : 'معطّلة'}
              </span>
            </button>
          </div>
        )}

        {/* Exact Hardware & Coordinate Status Box */}
        <div className="p-4 bg-theme-sub rounded-2xl border border-theme-main space-y-2">
          <div className="flex justify-between items-center text-xs gap-2">
            <span className="text-theme-secondary font-bold flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-theme-accent" />
              <span>الموقع الحالي بالنسبة لفرع {targetCenter?.name}:</span>
            </span>
            <button
              type="button"
              onClick={() => void checkCurrentLocation()}
              className="px-3 py-1.5 rounded-lg bg-theme-accent-light text-theme-accent border border-theme-accent/40 hover:opacity-90 text-[11px] font-black cursor-pointer shrink-0"
            >
              {isCheckingGps
                ? 'جاري الفحص...'
                : gpsPermissionDenied
                ? 'إعادة الفحص'
                : !userLocation
                ? 'تحديد موقعي الآن'
                : 'إعادة الفحص'}
            </button>
          </div>

          <div className="flex flex-wrap justify-between items-center pt-1 gap-2 text-xs">
            <span className="text-theme-secondary">
              المسافة المقدرة:{' '}
              <strong className="text-theme-primary">
                {gpsDistance !== null
                  ? `${gpsDistance} متر`
                  : gpsPermissionDenied
                  ? 'إذن GPS مرفوض'
                  : 'غير محددة بعد'}
              </strong>
            </span>
            <span
              className={`font-black px-3 py-1 rounded-full text-[11px] border ${
                gpsPermissionDenied
                  ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                  : gpsDistance === null
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : isWithin100m
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : isWithinGpsRadius
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                  : 'bg-rose-500/20 text-rose-400 border-rose-500/40'
              }`}
            >
              {gpsPermissionDenied
                ? 'إذن GPS مرفوض ❌'
                : gpsDistance === null
                ? 'الموقع غير محدد — اضغط [تحديد موقعي الآن]'
                : isWithin100m
                ? 'أنت داخل المركز ✅'
                : `خارج النطاق ❌ - المسافة: ${gpsDistance} متر`}
            </span>
          </div>

          {gpsError && (
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold flex flex-wrap items-center justify-between gap-2">
              <span className="flex-1 leading-relaxed">{gpsError}</span>
              <button
                type="button"
                onClick={() => void checkCurrentLocation()}
                className="px-3 py-1 rounded-lg bg-amber-500 text-[#0A1020] font-black text-[10px] cursor-pointer shrink-0"
              >
                {gpsPermissionDenied ? 'إعادة الفحص' : 'تحديد موقعي الآن'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] text-theme-muted font-mono pt-1" dir="ltr">
            <span className="truncate">
              إحداثيات المركز: {targetCenter?.lat}, {targetCenter?.lng}
            </span>
            <span className="truncate sm:text-left">
              إحداثيات الجهاز:{' '}
              {userLocation ? `${userLocation.lat.toFixed(6)}, ${userLocation.lng.toFixed(6)}` : 'غير محددة'}
            </span>
          </div>
        </div>

        {/* Out-of-Range Manager Approval Request Banner */}
        {outOfRangeBlockedInfo && (
          <div className="p-4 rounded-2xl bg-rose-500/15 border-2 border-rose-500/50 space-y-3 text-xs">
            <p className="font-black text-rose-400">
              ❌ أنت خارج المركز - المسافة: {outOfRangeBlockedInfo.distance} متر (أكبر من 100م). لا يُسمح بالتسجيل إلا بموافقة مدير الفرع.
            </p>
            <button
              type="button"
              onClick={() =>
                processAttendancePunch('gps_qr', outOfRangeBlockedInfo.centerId, {
                  qrToken: outOfRangeBlockedInfo.qrToken,
                  overrideDistance: outOfRangeBlockedInfo.distance,
                  overrideCoords:
                    outOfRangeBlockedInfo.lat !== undefined && outOfRangeBlockedInfo.lng !== undefined
                      ? { lat: outOfRangeBlockedInfo.lat, lng: outOfRangeBlockedInfo.lng }
                      : undefined,
                  photoDataUrl: capturedPhotoUrl || undefined,
                  managerApprovalStatus: 'pending',
                })
              }
              className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>إرسال طلب تسجيل خارج النطاق لموافقة مدير الفرع</span>
            </button>
          </div>
        )}

        {/* Device Lock Indicator */}
        <div className="flex justify-between items-center p-3 bg-theme-sub rounded-xl border border-theme-main text-xs">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-theme-accent" />
            <div>
              <span className="text-theme-primary font-bold block">
                الجهاز: {deviceType}
              </span>
              <span className="text-[10px] text-theme-muted font-mono" dir="ltr">
                {currentDeviceId}
              </span>
            </div>
          </div>
          {activeStaff?.boundDeviceId && (
            <button
              onClick={() => onUnlinkDevice(activeStaff.id)}
              className="text-[10px] bg-rose-500/20 hover:bg-rose-600 text-rose-400 hover:text-white font-bold px-2.5 py-1.5 rounded-lg border border-rose-500/30 transition cursor-pointer"
            >
              فك ربط جهاز الموظف
            </button>
          )}
        </div>

        {/* Success Alert Banner + Last Captured Snapshot Preview */}
        {lastScannedResult && (
          <div className="p-4 rounded-2xl bg-emerald-950/80 border border-emerald-600/50 text-emerald-200 text-xs font-bold flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="flex-1">
              <p>{lastScannedResult}</p>
              <p className="text-[10px] text-emerald-400/80 mt-0.5">
                تم توثيق الوقت بالثانية وإحداثيات GPS الحقيقية ونوع الجهاز بالكامل.
              </p>
            </div>
            {capturedPhotoUrl && (
              <img
                src={capturedPhotoUrl}
                alt="لقطة الكاميرا"
                className="w-12 h-12 rounded-xl object-cover border border-emerald-400/50 shrink-0"
              />
            )}
          </div>
        )}

        {/* Error Alert */}
        {cameraError && (
          <div className="p-4 rounded-2xl bg-rose-950/80 border border-rose-600/50 text-rose-200 text-xs font-bold flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <p>{cameraError}</p>
            </div>
          </div>
        )}

        {/* Staff & Center Selectors */}
        <div className="space-y-3 bg-theme-sub p-4 rounded-2xl border border-theme-main">
          <div>
            <label className="text-[11px] font-bold text-theme-secondary block mb-1">
              اسم الأخصائي / الكادر المسجل:
            </label>
            <select
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(Number(e.target.value))}
              className="w-full bg-theme-card text-theme-primary font-bold text-xs p-3 rounded-xl border border-theme-main focus:outline-none focus:border-theme-accent"
            >
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.hierarchy} - {s.spec})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-theme-secondary block mb-1">
              المركز المعتمد:
            </label>
            <select
              value={selectedCenterId}
              onChange={(e) => setSelectedCenterId(e.target.value)}
              className="w-full bg-theme-card text-theme-primary font-bold text-xs p-3 rounded-xl border border-theme-main focus:outline-none focus:border-theme-accent"
            >
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city}) - GPS: {c.lat.toFixed(3)}, {c.lng.toFixed(3)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* BACKUP - ORIGINAL CODE (Collapsed Secondary Controls when Advanced Tools Toggled) */}
        {showAdvancedScannerTools && (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => processAttendancePunch('gps', selectedCenterId)}
              disabled={!isWithin100m}
              className={`liquid-btn w-full font-black py-3 px-4 rounded-xl text-xs transition shadow-lg flex items-center justify-center gap-2 ${
                !isWithin100m
                  ? 'bg-theme-sub border border-theme-main text-theme-muted cursor-not-allowed opacity-70'
                  : 'bg-theme-accent hover:opacity-90 text-theme-accent-contrast active:scale-95 cursor-pointer'
              }`}
            >
              <MapPin className="w-4 h-4" />
              <span>
                {!isWithin100m
                  ? 'تسجيل GPS فقط مغلق (يلزم التواجد داخل نطاق 100م)'
                  : 'تسجيل مباشر بموقع GPS فقط'}
              </span>
            </button>

            {!isScanning && (
              <button
                onClick={() => startScanner(false)}
                className="w-full bg-theme-sub hover:border-theme-accent text-theme-accent border border-theme-accent/40 font-bold py-2.5 px-4 rounded-xl text-xs transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" />
                <span>تشغيل الكاميرا لمسح باركود المركز (QR) فقط</span>
              </button>
            )}
          </div>
        )}

        {/* Live Camera Video Preview — kept permanently mounted so mobile videoRef.current is NEVER null on first tap */}
        <div className={isScanning ? 'space-y-3' : 'hidden'}>
          <div className="relative rounded-2xl overflow-hidden border-2 border-[#E9B44C] bg-black aspect-square max-w-sm mx-auto shadow-2xl flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-56 h-56 border-2 border-[#E9B44C] rounded-3xl relative flex items-center justify-center shadow-[0_0_20px_rgba(233,180,76,0.4)]">
                <div className="w-full h-0.5 bg-[#E9B44C]"></div>
              </div>
            </div>
          </div>

          <div className="flex gap-2 justify-center max-w-sm mx-auto">
            <button
              type="button"
              onClick={() => {
                const nextMode = facingMode === 'environment' ? 'user' : 'environment';
                setFacingMode(nextMode);
                void startScanner(true, nextMode);
              }}
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SwitchCamera className="w-4 h-4" />
              <span>تبديل الكاميرا</span>
            </button>
            <button
              type="button"
              onClick={stopScanner}
              className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>إغلاق الكاميرا</span>
            </button>
          </div>
        </div>

        {/* Mandatory Checkout Sessions Modal when QR/Punch triggers Checkout without Sessions Entered */}
        {pendingCheckoutModal && (
          <div className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
            <div className="bg-theme-card border-2 border-amber-500 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 text-theme-primary">
              <div className="flex items-center justify-between border-b border-theme-main pb-3">
                <h3 className="font-black text-base text-amber-400">
                  عدد الجلسات اليومى قبل الانصراف
                </h3>
                <button
                  type="button"
                  onClick={() => setPendingCheckoutModal(null)}
                  className="text-theme-muted hover:text-theme-primary cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-xs text-theme-secondary leading-relaxed">
                أنت تسجل حركة <strong className="text-theme-primary">انصراف</strong> الآن. لا يمكن حفظ الانصراف قبل إدخال عدد الجلسات اليومى.
              </p>
              {checkoutModalError && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-xs font-bold">
                  {checkoutModalError}
                </div>
              )}
              <div>
                <label className="text-xs font-black text-theme-secondary block mb-1.5">
                  عدد الجلسات اليومى *:
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  autoFocus
                  value={checkoutModalSessions}
                  onChange={(e) => {
                    setCheckoutModalSessions(e.target.value);
                    setCheckoutModalError('');
                  }}
                  placeholder="مثال: 5"
                  className="w-full bg-theme-sub border border-amber-500/50 text-theme-primary font-black p-3 rounded-xl text-center text-lg focus:outline-none focus:border-amber-400"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (
                    checkoutModalSessions.trim() === '' ||
                    Number.isNaN(Number(checkoutModalSessions)) ||
                    Number(checkoutModalSessions) < 0
                  ) {
                    setCheckoutModalError('❌ يرجى إدخال عدد الجلسات اليومى (0 أو أكثر) لحفظ الانصراف.');
                    return;
                  }
                  const req = pendingCheckoutModal;
                  const countVal = Math.floor(Number(checkoutModalSessions));
                  setPendingCheckoutModal(null);
                  setSessionsTodayInput(String(countVal));
                  void processAttendancePunch(req.method, req.centerToRecordId, {
                    ...req.options,
                    explicitSessionsToday: countVal,
                  });
                }}
                className="w-full min-h-[46px] bg-amber-500 hover:bg-amber-400 text-[#0A1020] font-black rounded-xl text-sm cursor-pointer"
              >
                تأكيد وحفظ الانصراف مع عدد الجلسات
              </button>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
};
