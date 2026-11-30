// NEW ADDITION - لا تمسح القديم
// Post-registration optional Specialist Profile completion + Mandatory First-Time Test (checkin -> checkout -> finish test + auto sync notification)
import React, { useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AttendanceRecord,
  Center,
  FIXED_JOB_TITLES,
  SmartNotification,
  Staff,
  UserAccount,
} from '../types';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ImagePlus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { compressDataUrlImage, getDeviceId, getDeviceTypeLabel, validateDynamicQrPayload } from '../utils/geo';
import { playSuccessChime } from '../utils/audio';

interface CopyProfileAndTestFlowProps {
  currentUser: UserAccount;
  centers: Center[];
  staffRecord?: Staff;
  initialStage: 'profile' | 'test';
  onSaveProfile: (updates: Partial<Staff>) => Promise<void> | void;
  onSkipProfile: () => Promise<void> | void;
  onSaveTestAttendance: (record: Omit<AttendanceRecord, 'id'>) => Promise<void>;
  onFinishFirstTimeTest: (summary: {
    staffName: string;
    centerId: string;
    centerName: string;
    sessionsToday: number;
    timeStr: string;
  }) => Promise<boolean>;
  onEnterHome: () => void;
}

export const CopyProfileAndTestFlow: React.FC<CopyProfileAndTestFlowProps> = ({
  currentUser,
  centers,
  staffRecord,
  initialStage,
  onSaveProfile,
  onSkipProfile,
  onSaveTestAttendance,
  onFinishFirstTimeTest,
  onEnterHome,
}) => {
  const [stage, setStage] = useState<'profile' | 'test' | 'completed'>(initialStage);

  // Step A: Optional Specialist Profile state (ALL fields optional)
  const [name, setName] = useState(staffRecord?.name || currentUser.name || '');
  const [phone, setPhone] = useState(staffRecord?.phone || currentUser.phone || '');
  const [nationalId, setNationalId] = useState('');
  const [jobTitle, setJobTitle] = useState(staffRecord?.jobTitle || currentUser.hierarchy || 'اخصائي تخاطب');
  const [centerId, setCenterId] = useState(
    staffRecord?.centerId || currentUser.centerId || centers[0]?.id || 'ABADEYA-005'
  );
  const [photoUrl, setPhotoUrl] = useState(staffRecord?.photoUrl || currentUser.photoUrl || '');
  const [hireDate, setHireDate] = useState(staffRecord?.hireDate || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Step B: First-Time Test state
  const [testCheckInDone, setTestCheckInDone] = useState(false);
  const [testCheckOutDone, setTestCheckOutDone] = useState(false);
  const [testSessionsInput, setTestSessionsInput] = useState('');
  const [testStatusMsg, setTestStatusMsg] = useState('');
  const [testErrorMsg, setTestErrorMsg] = useState('');
  const [isRecordingTest, setIsRecordingTest] = useState(false);
  const [isFinishingTest, setIsFinishingTest] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const [syncNotificationSent, setSyncNotificationSent] = useState<SmartNotification | null>(null);

  // Optional live camera QR scan for test punches
  const [qrScanMode, setQrScanMode] = useState<'حضور' | 'انصراف' | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopTestCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setQrScanMode(null);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const compressed = await compressDataUrlImage(String(reader.result || ''), 280, 0.7).catch(() =>
        String(reader.result || '')
      );
      setPhotoUrl(compressed);
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onSaveProfile({
        name: name.trim() || currentUser.name,
        phone: phone.trim(),
        nationalId: nationalId.trim() || undefined,
        jobTitle: jobTitle.trim() || 'اخصائي تخاطب',
        centerId,
        photoUrl: photoUrl || undefined,
        hireDate: hireDate || undefined,
        profileSelfCompleted: true,
      });
      setStage('test');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleProfileSkip = async () => {
    setSavingProfile(true);
    try {
      await onSkipProfile();
      setStage('test');
    } finally {
      setSavingProfile(false);
    }
  };

  const recordTestStep = async (type: 'حضور' | 'انصراف', qrToken?: string) => {
    setTestErrorMsg('');
    setTestStatusMsg('');

    let parsedSessions = 0;
    if (type === 'انصراف') {
      if (
        testSessionsInput.trim() === '' ||
        Number.isNaN(Number(testSessionsInput)) ||
        Number(testSessionsInput) < 0
      ) {
        setTestErrorMsg('❌ يرجى إدخال عدد الجلسات اليومى (0 أو أكثر) قبل تجربة تسجيل الانصراف.');
        return;
      }
      parsedSessions = Math.floor(Number(testSessionsInput));
    }

    setIsRecordingTest(true);
    try {
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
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

      const resolvedName = name.trim() || staffRecord?.name || currentUser.name || currentUser.username || 'موظف';
      const resolvedBranchId = centerId || currentUser.centerId || centers[0]?.id || 'ABADEYA-005';

      await onSaveTestAttendance({
        name: resolvedName,
        staffId: staffRecord?.id || currentUser.staffId,
        employeeId: staffRecord?.id || currentUser.staffId,
        centerId: resolvedBranchId,
        branchId: resolvedBranchId,
        type,
        time: timeStr,
        timeWithSeconds,
        checkIn: type === 'حضور' ? timeWithSeconds : undefined,
        checkOut: type === 'انصراف' ? timeWithSeconds : undefined,
        sessionsToday: type === 'انصراف' ? parsedSessions : undefined,
        date: todayStr,
        delay: 0,
        method: qrToken ? 'qr' : 'manual',
        isWithinGps: true,
        locationVerified: true,
        deviceId: getDeviceId(),
        deviceType: getDeviceTypeLabel(),
        qrToken,
        managerApprovalStatus: 'approved',
        isFirstTimeTest: true,
        testLabel: 'تيست أول مرة',
        testApprovedByManager: false,
        idempotencyKey: `TEST_${resolvedName}_${type}_${todayStr}_${Date.now()}`,
        syncedToCloud: navigator.onLine,
        notes:
          type === 'انصراف'
            ? `تيست أول مرة - تسجيل انصراف تجريبي (عدد الجلسات: ${parsedSessions})`
            : 'تيست أول مرة - تسجيل حضور تجريبي',
      });

      playSuccessChime();
      if (type === 'حضور') {
        setTestCheckInDone(true);
        setTestStatusMsg('تم تسجيل الحضور التجريبي بنجاح');
      } else {
        setTestCheckOutDone(true);
        setTestStatusMsg('تم تسجيل الانصراف التجريبي بنجاح');
      }
    } catch {
      setTestErrorMsg('فشلت المزامنة - دوس إعادة المحاولة');
    } finally {
      setIsRecordingTest(false);
    }
  };

  const startTestQrCamera = async (type: 'حضور' | 'انصراف') => {
    setTestErrorMsg('');
    if (
      type === 'انصراف' &&
      (testSessionsInput.trim() === '' ||
        Number.isNaN(Number(testSessionsInput)) ||
        Number(testSessionsInput) < 0)
    ) {
      setTestErrorMsg('❌ أدخل عدد الجلسات اليومى أولاً قبل مسح QR للانصراف التجريبي.');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setTestErrorMsg('الكاميرا غير مدعومة على هذا المتصفح — يمكنك استخدام زر التجربة المباشر.');
      return;
    }

    try {
      stopTestCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setQrScanMode(type);
      setTimeout(async () => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play().catch(() => {});

        const canvas = document.createElement('canvas');
        const tick = () => {
          if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
            canvas.width = videoRef.current.videoWidth;
            canvas.height = videoRef.current.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height);
              if (code?.data) {
                const check = validateDynamicQrPayload(
                  code.data,
                  centers.map((c) => c.id)
                );
                if (check.valid) {
                  stopTestCamera();
                  void recordTestStep(type, code.data);
                  return;
                }
              }
            }
          }
          if (streamRef.current) {
            rafRef.current = requestAnimationFrame(tick);
          }
        };
        rafRef.current = requestAnimationFrame(tick);
      }, 60);
    } catch {
      setTestErrorMsg('تعذر فتح الكاميرا — يمكنك استخدام زر [تجربة حضور / انصراف] مباشرة.');
    }
  };

  const handleFinishTestClick = async () => {
    setTestErrorMsg('');
    setSyncFailed(false);
    setIsFinishingTest(true);
    try {
      const resolvedName =
        name.trim() || staffRecord?.name || currentUser.name || currentUser.username || 'موظف';
      const resolvedBranchId = centerId || currentUser.centerId || centers[0]?.id || 'ABADEYA-005';
      const resolvedBranchName =
        centers.find((c) => c.id === resolvedBranchId)?.name || resolvedBranchId;
      const nowTime = new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      const ok = await onFinishFirstTimeTest({
        staffName: resolvedName,
        centerId: resolvedBranchId,
        centerName: resolvedBranchName,
        sessionsToday: Number(testSessionsInput) || 0,
        timeStr: nowTime,
      });

      if (!ok) {
        setSyncFailed(true);
        setTestErrorMsg('فشلت المزامنة - دوس إعادة المحاولة');
        return;
      }

      setSyncNotificationSent({
        id: `SYNC_OK_${Date.now()}`,
        centerId: resolvedBranchId,
        staffName: resolvedName,
        category: 'sync_test_complete',
        title: 'تمت المزامنة ✅',
        message: `تمت المزامنة بنجاح - الموظف ${resolvedName} أتم تيست الحضور والانصراف في فرع ${resolvedBranchName} - الساعة ${nowTime} - الجهاز جاهز للعمل`,
        isRead: false,
        isSyncSuccess: true,
        syncBadgeText: 'تمت المزامنة ✅',
        createdAt: new Date().toISOString(),
      });
      setStage('completed');
    } catch {
      setSyncFailed(true);
      setTestErrorMsg('فشلت المزامنة - دوس إعادة المحاولة');
    } finally {
      setIsFinishingTest(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-theme-app p-4 font-sans" dir="rtl">
      <div className="w-full max-w-lg bg-theme-card border-2 border-theme-accent/60 rounded-3xl p-6 md:p-7 shadow-2xl space-y-5 text-theme-primary">
        {stage === 'profile' && (
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div className="text-center space-y-1.5 border-b border-theme-main pb-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-theme-accent text-theme-accent-contrast flex items-center justify-center shadow-lg">
                <User className="w-6 h-6" />
              </div>
              <h1 className="text-lg md:text-xl font-black text-theme-primary">
                ملف الأخصائي
              </h1>
              <p className="text-xs text-theme-secondary">
                جميع الحقول اختيارية — يمكنك استكمال بياناتك الآن أو تخطيها وإكمالها لاحقاً.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-theme-secondary block mb-1">الاسم (اختياري):</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="الاسم الكامل"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-theme-secondary block mb-1">الموبايل (اختياري):</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono text-right"
                />
              </div>

              <div>
                <label className="font-bold text-theme-secondary block mb-1">الرقم القومي (اختياري):</label>
                <input
                  type="text"
                  dir="ltr"
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value)}
                  placeholder="14 رقم (اختياري)"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono text-right"
                />
              </div>

              <div>
                <label className="font-bold text-theme-secondary block mb-1">الوظيفة (اختياري):</label>
                <select
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                >
                  {FIXED_JOB_TITLES.map((jt) => (
                    <option key={jt} value={jt}>
                      {jt}
                    </option>
                  ))}
                  <option value="مشرف عام">مشرف عام</option>
                  <option value="مدير عام">مدير عام</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-theme-secondary block mb-1">الفرع (اختياري):</label>
                <select
                  value={centerId}
                  onChange={(e) => setCenterId(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                >
                  {centers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-theme-secondary block mb-1">تاريخ التعيين (اختياري):</label>
                <input
                  type="date"
                  value={hireDate}
                  onChange={(e) => setHireDate(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                />
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="الصورة الشخصية"
                    className="w-10 h-10 rounded-xl object-cover border border-theme-accent/40"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-theme-card border border-theme-main flex items-center justify-center text-theme-muted">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                )}
                <span className="font-bold text-theme-secondary">صورة شخصية اختيارية</span>
              </div>
              <label className="px-3 py-1.5 rounded-xl bg-theme-card border border-theme-main font-black cursor-pointer hover:border-theme-accent">
                <span>رفع صورة</span>
                <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="submit"
                disabled={savingProfile}
                className="liquid-btn min-h-[46px] bg-theme-accent text-theme-accent-contrast font-black rounded-xl text-sm cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? 'جاري الحفظ...' : 'حفظ البيانات'}
              </button>
              <button
                type="button"
                disabled={savingProfile}
                onClick={() => void handleProfileSkip()}
                className="min-h-[46px] bg-theme-sub hover:bg-theme-main border border-theme-main text-theme-primary font-black rounded-xl text-sm cursor-pointer disabled:opacity-60"
              >
                تخطي وإكمال لاحقاً
              </button>
            </div>
          </form>
        )}

        {stage === 'test' && (
          <div className="space-y-4">
            <div className="text-center space-y-1.5 border-b border-theme-main pb-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center shadow-lg">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <h1 className="text-lg md:text-xl font-black text-theme-primary">
                تيست أول مرة - تجربة الحضور والانصراف
              </h1>
              <p className="text-xs text-theme-secondary leading-relaxed">
                أتمم الخطوات الثلاث لتجربة التسجيل الفعلي وتأكيد المزامنة مع السحابة ولوحة الإدارة.
              </p>
            </div>

            {testStatusMsg && (
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-black flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{testStatusMsg}</span>
              </div>
            )}

            {testErrorMsg && (
              <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-black flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{testErrorMsg}</span>
                </div>
                {syncFailed && (
                  <button
                    type="button"
                    onClick={() => void handleFinishTestClick()}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 text-[#0A1020] font-black text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>إعادة المحاولة</span>
                  </button>
                )}
              </div>
            )}

            {/* Step 1: Test Check-in */}
            <div className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${testCheckInDone ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-theme-sub border-theme-main'}`}>
              <div className="flex items-center justify-between">
                <strong className="font-black text-theme-primary">1. تجربة تسجيل حضور</strong>
                {testCheckInDone && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-black text-[10px]">
                    مكتمل ✓
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isRecordingTest}
                  onClick={() => void recordTestStep('حضور')}
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black cursor-pointer disabled:opacity-50"
                >
                  تجربة تسجيل حضور
                </button>
                <button
                  type="button"
                  disabled={isRecordingTest}
                  onClick={() => void startTestQrCamera('حضور')}
                  className="px-3 py-2 rounded-xl bg-theme-card border border-theme-main hover:border-theme-accent font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-theme-accent" />
                  <span>مسح QR</span>
                </button>
              </div>
            </div>

            {/* Step 2: Test Check-out with Mandatory Sessions Count */}
            <div className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${testCheckOutDone ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-theme-sub border-theme-main'}`}>
              <div className="flex items-center justify-between">
                <strong className="font-black text-theme-primary">2. تجربة تسجيل انصراف</strong>
                {testCheckOutDone && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-black text-[10px]">
                    مكتمل ✓
                  </span>
                )}
              </div>
              <div>
                <label className="text-[11px] font-bold text-theme-secondary block mb-1">
                  عدد الجلسات اليومى (إجباري للتجربة) *:
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={testSessionsInput}
                  onChange={(e) => setTestSessionsInput(e.target.value)}
                  placeholder="أدخل رقم الجلسات (مثال: 1 أو 5)"
                  className="w-full bg-theme-card border border-theme-main text-theme-primary font-black p-2.5 rounded-xl"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isRecordingTest || !testCheckInDone}
                  onClick={() => void recordTestStep('انصراف')}
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0A1020] font-black cursor-pointer disabled:opacity-45"
                >
                  تجربة تسجيل انصراف
                </button>
                <button
                  type="button"
                  disabled={isRecordingTest || !testCheckInDone}
                  onClick={() => void startTestQrCamera('انصراف')}
                  className="px-3 py-2 rounded-xl bg-theme-card border border-theme-main hover:border-theme-accent font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  <Camera className="w-4 h-4 text-theme-accent" />
                  <span>مسح QR</span>
                </button>
              </div>
            </div>

            {qrScanMode && (
              <div className="p-3 rounded-2xl bg-black border border-theme-accent space-y-2">
                <video ref={videoRef} playsInline muted autoPlay className="w-full h-48 object-cover rounded-xl" />
                <button
                  type="button"
                  onClick={stopTestCamera}
                  className="w-full py-2 rounded-xl bg-rose-600 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>إغلاق الكاميرا</span>
                </button>
              </div>
            )}

            {/* Step 3: Finish First-Time Test + Sync Notification */}
            <button
              type="button"
              disabled={!testCheckInDone || !testCheckOutDone || isFinishingTest}
              onClick={() => void handleFinishTestClick()}
              className="liquid-btn w-full min-h-[48px] bg-theme-accent text-theme-accent-contrast font-black rounded-xl text-sm shadow-xl cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isFinishingTest ? 'جاري المزامنة وإرسال الإشعار...' : 'إنهاء التيست'}</span>
            </button>
          </div>
        )}

        {stage === 'completed' && (
          <div className="space-y-4 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center shadow-lg">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h2 className="text-xl font-black text-emerald-400">
              تم التيست بنجاح - حسابك جاهز للعمل
            </h2>
            {syncNotificationSent && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-right space-y-1.5 text-xs">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[11px]">
                  تمت المزامنة ✅
                </span>
                <p className="text-theme-primary font-bold leading-relaxed">
                  {syncNotificationSent.message}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={onEnterHome}
              className="liquid-btn w-full min-h-[48px] bg-theme-accent text-theme-accent-contrast font-black rounded-xl text-sm shadow-xl cursor-pointer"
            >
              دخول للرئيسية
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
