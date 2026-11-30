import React, { useState } from 'react';
import { Role, Center, UserAccount, Staff } from '../types';
import {
  LogIn,
  Sparkles,
  Building,
  User,
  Lock,
  Smartphone,
  ShieldCheck,
  Info,
  Mail,
  Cloud,
  Camera,
  MapPin,
  RefreshCw,
} from 'lucide-react';
// DISABLED - MOCK DATA: import { initialStaff } from '../mockData';
import {
  buildDefaultEmployeeEmail,
  registerWithEmailFirebase,
  signInWithEmailFirebase,
  signInWithGoogleFirebase,
  verifyInternalUserLoginCloud,
  saveCloudInternalUser,
} from '../utils/firebaseService';
import { InternalUserRecord } from '../types';
import {
  mapInternalRoleToAppRole,
  normalizeInternalUsername,
  verifyInternalPassword,
} from '../utils/internalAuth';
// NEW ADDITION - لا تمسح القديم
import { ConfirmationResult } from 'firebase/auth';
import {
  clearOtpLockState,
  findRegisteredEmployeeByPhone,
  getOtpLockRemainingSeconds,
  mapStaffToUserAccount,
  registerFailedOtpAttempt,
  requestFirebasePhoneOtp,
  validateEgyptianMobile,
} from '../layers/phoneAuthLayer';

interface LoginPageProps {
  centers: Center[];
  staff?: Staff[];
  internalUsers?: InternalUserRecord[];
  deviceId?: string;
  onLogin: (user: UserAccount) => void;
  // NEW ADDITION - لا تمسح القديم
  loginMode?: 'internal_auth' | 'mobile_otp' | 'legacy';
  onToggleLoginMode?: (mode: 'internal_auth' | 'mobile_otp' | 'legacy') => void;
  remember30Days?: boolean;
  onToggleRemember30Days?: (val: boolean) => void;
  onOpenComprehensiveHealth?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  centers,
  staff = [],
  internalUsers = [],
  deviceId = '',
  onLogin,
  loginMode = 'internal_auth',
  onToggleLoginMode,
  remember30Days = true,
  onToggleRemember30Days,
  onOpenComprehensiveHealth,
}) => {
  // NEW ADDITION - لا تمسح القديم (Internal Auth + Mobile OTP State)
  const [activeLoginLayer, setActiveLoginLayer] = useState<'internal_auth' | 'mobile_otp' | 'legacy'>(loginMode);
  const [internalUsername, setInternalUsername] = useState('');
  const [internalPassword, setInternalPassword] = useState('');
  const [internalError, setInternalError] = useState('');
  const [internalLoading, setInternalLoading] = useState(false);

  const [otpMobile, setOtpMobile] = useState('');
  const [otpStep, setOtpStep] = useState<'phone' | 'code'>('phone');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState('');
  const [otpInfo, setOtpInfo] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const [matchedOtpEmployee, setMatchedOtpEmployee] = useState<Staff | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [lockRemaining, setLockRemaining] = useState(() => getOtpLockRemainingSeconds());
  const [rememberSession, setRememberSession] = useState(remember30Days);
  const [hwStatus, setHwStatus] = useState<'idle' | 'checking' | 'granted' | 'denied'>(() =>
    localStorage.getItem('kadroooon_combined_perm_v1') === 'true' ? 'granted' : 'idle'
  );
  const [hwMessage, setHwMessage] = useState('');

  const handleRequestCameraAndGpsStart = async () => {
    setHwStatus('checking');
    setHwMessage('');
    let gpsOk = false;
    let camOk = false;

    if (navigator.geolocation) {
      gpsOk = await new Promise<boolean>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          () => resolve(true),
          () => resolve(false),
          { timeout: 8000, enableHighAccuracy: true }
        );
      });
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        stream.getTracks().forEach((t) => t.stop());
        camOk = true;
      } catch {
        camOk = false;
      }
    }

    if (gpsOk && camOk) {
      localStorage.setItem('kadroooon_combined_perm_v1', 'true');
      setHwStatus('granted');
      setHwMessage('✅ تم تفعيل الكاميرا والموقع GPS معاً بنجاح.');
    } else if (gpsOk && !/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent)) {
      localStorage.setItem('kadroooon_combined_perm_v1', 'true');
      setHwStatus('granted');
      setHwMessage('✅ تم تفعيل الموقع GPS بنجاح على هذا الجهاز.');
    } else {
      setHwStatus('denied');
      setHwMessage(
        'الإذن مرفوض من المتصفح. دوس على علامة القفل فوق جنب الرابط - اختار السماح للموقع والكاميرا - ثم دوس هنا: إعادة الفحص'
      );
    }
  };

  React.useEffect(() => {
    setActiveLoginLayer(loginMode);
  }, [loginMode]);

  React.useEffect(() => {
    if (resendTimer <= 0 && lockRemaining <= 0) return;
    const t = setInterval(() => {
      setResendTimer((r) => (r > 0 ? r - 1 : 0));
      setLockRemaining(getOtpLockRemainingSeconds());
    }, 1000);
    return () => clearInterval(t);
  }, [resendTimer, lockRemaining]);

  const handleSendMobileOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setOtpError('');
    setOtpInfo('');

    const rem = getOtpLockRemainingSeconds();
    if (rem > 0) {
      setLockRemaining(rem);
      setOtpError(`تم قفل التحقق مؤقتاً بعد 3 محاولات خاطئة. حاول بعد ${rem} ثانية.`);
      return;
    }

    const check = validateEgyptianMobile(otpMobile);
    if (!check.valid) {
      setOtpError(check.error || 'رقم الموبايل غير صحيح، اكتب 11 رقم يبدأ بـ 01');
      return;
    }

    setOtpSending(true);
    try {
      const emp = await findRegisteredEmployeeByPhone(check.normalized, staff);
      if (!emp) {
        setOtpError('رقمك غير مسجل، تواصل مع الإدارة المركزية');
        return;
      }
      if (emp.isArchived) {
        setOtpError('هذا الحساب مؤرشف حالياً — تواصل مع الإدارة المركزية');
        return;
      }

      setMatchedOtpEmployee(emp);
      const confirmation = await requestFirebasePhoneOtp(check.normalized, 'kadroooon-recaptcha-container');
      setOtpConfirmation(confirmation);
      setOtpStep('code');
      setOtpDigits(['', '', '', '', '', '']);
      setResendTimer(60);
      setOtpInfo(`تم إرسال رمز تحقق من 6 أرقام عبر SMS إلى ${check.normalized}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('too-many-requests')) {
        setOtpError('تم إرسال محاولات كثيرة مؤقتاً، انتظر بضع دقائق وحاول مجدداً.');
      } else if (msg.includes('operation-not-allowed')) {
        // BACKUP - ORIGINAL CODE: setOtpError('خدمة Phone Auth بحاجة للتفعيل في Firebase Console — يمكنك التبديل مؤقتاً للدخول الكلاسيكي.');
        setOtpError('خدمة رمز SMS غير متاحة حالياً — استخدم الدخول باسم المستخدم وكلمة المرور مباشرة.');
      } else {
        setOtpError(`تعذر إرسال رمز التحقق: ${msg}`);
      }
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyMobileOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');

    const rem = getOtpLockRemainingSeconds();
    if (rem > 0) {
      setLockRemaining(rem);
      setOtpError(`تم قفل التحقق مؤقتاً. انتظر ${rem} ثانية.`);
      return;
    }

    const code = otpDigits.join('');
    if (code.length !== 6 || !otpConfirmation || !matchedOtpEmployee) {
      setOtpError('اكتب رمز التحقق المكوّن من 6 أرقام كاملاً');
      return;
    }

    setOtpVerifying(true);
    try {
      const cred = await otpConfirmation.confirm(code);
      clearOtpLockState();
      onToggleRemember30Days?.(rememberSession);
      const userAccount = mapStaffToUserAccount(matchedOtpEmployee, rememberSession, cred.user.uid);
      onLogin(userAccount);
    } catch {
      const lockState = registerFailedOtpAttempt();
      if (lockState.locked) {
        setLockRemaining(lockState.remainingSeconds);
        setOtpError('تم تجاوز 3 محاولات خاطئة — تم إيقاف التحقق لمدة 5 دقائق للأمان.');
      } else {
        setOtpError(`رمز التحقق غير صحيح (المحاولة ${lockState.attempts} من 3)`);
      }
    } finally {
      setOtpVerifying(false);
    }
  };

  // NEW ADDITION - لا تمسح القديم: Internal Firestore Username + Hashed Password Login
  const handleInternalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setInternalError('');
    const rawUser = internalUsername.trim();
    const rawPass = internalPassword.trim();
    if (!rawUser || !rawPass) {
      setInternalError('يرجى إدخال اسم المستخدم وكلمة المرور.');
      return;
    }

    setInternalLoading(true);
    try {
      const normalized = normalizeInternalUsername(rawUser);
      const digits = rawUser.replace(/\D/g, '');
      const isSharedKiosk = localStorage.getItem('kadroooon_shared_device_v1') === '1';

      // 1. Verify against Firestore `users` (+ local synced users)
      const matchedUser = await verifyInternalUserLoginCloud({
        username: rawUser,
        password: rawPass,
        localUsers: internalUsers,
      });

      if (matchedUser) {
        const linkedStaff = staff.find(
          (s) =>
            (matchedUser.staffId && s.id === matchedUser.staffId) ||
            (matchedUser.phone && s.phone.replace(/\D/g, '') === matchedUser.phone.replace(/\D/g, '')) ||
            normalizeInternalUsername(s.username || '') === normalizeInternalUsername(matchedUser.username)
        );

        if (linkedStaff?.isArchived) {
          setInternalError('⛔ هذا الحساب مؤرشف من النظام — تواصل مع المدير.');
          return;
        }

        const boundId = matchedUser.boundDeviceId || linkedStaff?.boundDeviceId;
        if (boundId && deviceId && boundId !== deviceId && matchedUser.role !== 'مدير') {
          setInternalError('⛔ هذا الحساب مربوط بجهاز آخر مسجل مسبقاً. يرجى مراجعة المدير لفك الربط.');
          return;
        }

        const targetBranch = centers.find((c) => c.id === matchedUser.centerId);
        const mappedRole = mapInternalRoleToAppRole(matchedUser.role, linkedStaff?.hierarchy);
        const isCentral =
          mappedRole === 'admin' ||
          linkedStaff?.hierarchy?.includes('مدير عام') ||
          linkedStaff?.hierarchy?.includes('مشرف عام');

        if (isCentral && isSharedKiosk) {
          setInternalError('⛔ يمنع فتح حساب الإدارة العامة على جهاز مركز مشترك.');
          return;
        }
        if (targetBranch?.isSuspended && !isCentral) {
          setInternalError(`⛔ فرع (${targetBranch.name}) موقوف مؤقتاً من قبل الإدارة.`);
          return;
        }

        if (!matchedUser.boundDeviceId && deviceId) {
          void saveCloudInternalUser({ ...matchedUser, boundDeviceId: deviceId }).catch(() => {});
        }

        onToggleRemember30Days?.(rememberSession);
        onLogin({
          staffId: linkedStaff?.id || matchedUser.staffId,
          name: linkedStaff?.name || matchedUser.name,
          phone: linkedStaff?.phone || matchedUser.phone || '',
          whatsapp: linkedStaff?.whatsapp || matchedUser.phone || '',
          username: matchedUser.username,
          email: linkedStaff?.email,
          role: mappedRole,
          centerId: isCentral ? undefined : matchedUser.centerId,
          hierarchy:
            linkedStaff?.hierarchy ||
            (matchedUser.role === 'مدير'
              ? 'مدير المركز'
              : matchedUser.role === 'أخصائي'
              ? 'أخصائي'
              : 'خدمات معاونة'),
          boundDeviceId: boundId || deviceId,
          photoUrl: linkedStaff?.photoUrl,
          isDeveloperAdmin:
            Boolean(linkedStaff?.email?.toLowerCase() === 'osamaelsamad23@gmail.com') ||
            matchedUser.name.includes('اسامه حسن') ||
            mappedRole === 'admin',
          isGeneralManager: isCentral,
          isBranchAccount: matchedUser.role === 'مدير' && !isCentral,
        });
        return;
      }

      // 2. Fallback: verify against synced Firestore `employees` records (`passwordHash` / `customPassword` / `phone`)
      const matchedEmp = staff.find((s) => {
        if (s.username && normalizeInternalUsername(s.username) === normalized) return true;
        const empPhone = (s.phone || '').replace(/\D/g, '');
        if (digits.length >= 6 && empPhone.length >= 6) {
          return empPhone === digits || empPhone.endsWith(digits) || digits.endsWith(empPhone);
        }
        return normalizeInternalUsername(s.name) === normalized;
      });

      if (matchedEmp) {
        if (matchedEmp.isArchived) {
          setInternalError('⛔ هذا الحساب مؤرشف من النظام — يرجى مراجعة المدير.');
          return;
        }

        const empPhone = (matchedEmp.phone || '').replace(/\D/g, '');
        const hashValid = matchedEmp.passwordHash
          ? await verifyInternalPassword(rawPass, matchedEmp.passwordHash)
          : false;
        const legacyValid =
          (matchedEmp.customPassword && matchedEmp.customPassword === rawPass) ||
          (empPhone && empPhone === rawPass.replace(/\D/g, '')) ||
          (matchedEmp.phone && matchedEmp.phone === rawPass);

        if (!hashValid && !legacyValid) {
          setInternalError('اسم المستخدم أو كلمة المرور غير صحيحة.');
          return;
        }

        const isCentral =
          matchedEmp.hierarchy === 'مدير عام' ||
          matchedEmp.hierarchy === 'المشرف العام' ||
          matchedEmp.hierarchy === 'مشرف عام' ||
          matchedEmp.hierarchy === 'مشرف عام على المراكز' ||
          matchedEmp.jobTitle === 'مدير عام' ||
          matchedEmp.centerId === 'CENTRAL-ADMIN';

        if (matchedEmp.boundDeviceId && deviceId && matchedEmp.boundDeviceId !== deviceId && !isCentral) {
          setInternalError('⛔ هذا الحساب مربوط بجهاز آخر. يرجى التواصل مع المدير لفك الربط.');
          return;
        }

        if (isCentral && isSharedKiosk) {
          setInternalError('⛔ يمنع فتح حساب الإدارة العامة على جهاز مشترك.');
          return;
        }

        onToggleRemember30Days?.(rememberSession);
        const mapped = mapStaffToUserAccount(matchedEmp, rememberSession);
        onLogin({
          ...mapped,
          username: matchedEmp.username || rawUser,
          boundDeviceId: matchedEmp.boundDeviceId || deviceId,
        });
        return;
      }

      setInternalError('بيانات الدخول غير صحيحة أو لم يتم إنشاء حساب لك بواسطة المدير بعد.');
    } catch {
      setInternalError('تعذر التحقق من بيانات الدخول — تأكد من الاتصال وحاول مجدداً.');
    } finally {
      setInternalLoading(false);
    }
  };

  // BACKUP - ORIGINAL CODE (Legacy Login Methods preserved completely intact)
  const [loginMethod, setLoginMethod] = useState<'phone' | 'branch' | 'role' | 'email'>('phone');

  // Phone-based Login (رقم الموبايل هو كلمة المرور)
  const [phoneNumber, setPhoneNumber] = useState('');
  const [phonePassword, setPhonePassword] = useState('');
  const [phoneError, setPhoneError] = useState('');

  // Email/Password Firebase Login
  const [fbEmail, setFbEmail] = useState('');
  const [fbPassword, setFbPassword] = useState('');
  const [fbDisplayName, setFbDisplayName] = useState('');
  const [fbRegisterMode, setFbRegisterMode] = useState(false);
  const [fbLoading, setFbLoading] = useState(false);
  const [fbError, setFbError] = useState('');

  // Branch Account Login (حساب فرع مستقل)
  const [branchCenterId, setBranchCenterId] = useState<string>(centers[0]?.id || 'ABADEYA-005');
  const [branchPassword, setBranchPassword] = useState('');
  const [branchError, setBranchError] = useState('');

  // Role-based / Custom form
  const [role, setRole] = useState<Role>('admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [centerId, setCenterId] = useState<string>(centers[0]?.id || '');

  // Handle Firebase Email/Password authentication
  const handleEmailFirebaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFbError('');
    const cleanEmail = fbEmail.trim().toLowerCase();
    const cleanPass = fbPassword.trim();

    if (!cleanEmail || !cleanPass) {
      setFbError('يرجى إدخال البريد الإلكتروني وكلمة المرور');
      return;
    }

    setFbLoading(true);
    try {
      const fbUser = fbRegisterMode
        ? await registerWithEmailFirebase(cleanEmail, cleanPass, fbDisplayName || undefined)
        : await signInWithEmailFirebase(cleanEmail, cleanPass);

      const userEmail = (fbUser.email || cleanEmail).toLowerCase();
      const matchedStaff = staff.find(
        (s) =>
          (s.email && s.email.toLowerCase() === userEmail) ||
          buildDefaultEmployeeEmail(s.phone, s.id).toLowerCase() === userEmail
      );

      if (userEmail === 'osamaelsamad23@gmail.com') {
        const abadeyaBranch = centers.find((c) => c.id === 'ABADEYA-005');
        onLogin({
          staffId: matchedStaff?.id || 3,
          name: matchedStaff?.name || 'اسامه حسن علي الصماد',
          phone: matchedStaff?.phone || abadeyaBranch?.managerPhone || '',
          whatsapp: matchedStaff?.whatsapp || matchedStaff?.phone || abadeyaBranch?.whatsapp || '',
          email: userEmail,
          authUid: fbUser.uid,
          password: cleanPass,
          role: 'admin',
          centerId: 'ABADEYA-005',
          hierarchy: 'مدير المركز',
          photoUrl: matchedStaff?.photoUrl || fbUser.photoURL || undefined,
          isDeveloperAdmin: true,
          isGeneralManager: true,
        });
        return;
      }

      if (matchedStaff) {
        if (matchedStaff.isArchived) {
          setFbError('⛔ هذا الحساب مؤرشف من النظام — يرجى مراجعة المدير العام.');
          return;
        }
        const isCentral =
          matchedStaff.hierarchy === 'مدير عام' ||
          matchedStaff.hierarchy === 'المشرف العام' ||
          matchedStaff.hierarchy === 'مشرف عام' ||
          matchedStaff.jobTitle === 'مدير عام' ||
          matchedStaff.centerId === 'CENTRAL-ADMIN';

        let roleMapped: Role = 'specialist';
        if (isCentral) roleMapped = 'admin';
        else if (matchedStaff.hierarchy === 'متابع') roleMapped = 'observer';
        else if (matchedStaff.hierarchy === 'مدير المركز' || matchedStaff.jobTitle === 'مدير فني واداري')
          roleMapped = 'manager';
        else if (
          matchedStaff.hierarchy === 'خدمات معاونة' ||
          matchedStaff.hierarchy === 'عامل' ||
          matchedStaff.jobTitle === 'عامل مسانده'
        )
          roleMapped = 'worker';

        onLogin({
          staffId: matchedStaff.id,
          name: matchedStaff.name,
          phone: matchedStaff.phone,
          whatsapp: matchedStaff.whatsapp || matchedStaff.phone,
          email: userEmail,
          authUid: fbUser.uid,
          password: cleanPass,
          role: roleMapped,
          centerId: isCentral || roleMapped === 'observer' ? undefined : matchedStaff.centerId,
          hierarchy: isCentral ? 'مدير عام' : matchedStaff.hierarchy,
          boundDeviceId: matchedStaff.boundDeviceId,
          photoUrl: matchedStaff.photoUrl || fbUser.photoURL || undefined,
          isDeveloperAdmin: isCentral || roleMapped === 'admin',
          isGeneralManager: isCentral || roleMapped === 'admin',
          isObserver: roleMapped === 'observer',
        });
        return;
      }

      onLogin({
        name: fbUser.displayName || fbDisplayName || userEmail.split('@')[0],
        phone: cleanPass.replace(/\D/g, '').length >= 10 ? cleanPass : '',
        email: userEmail,
        authUid: fbUser.uid,
        password: cleanPass,
        role: 'specialist',
        centerId: centers[0]?.id || 'ABADEYA-005',
        hierarchy: 'أخصائي',
        photoUrl: fbUser.photoURL || undefined,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
        setFbError('البريد الإلكتروني أو كلمة المرور غير صحيحة في Firebase Auth.');
      } else if (msg.includes('email-already-in-use')) {
        setFbError('هذا البريد الإلكتروني مسجل مسبقاً — اختر تسجيل الدخول بدلاً من إنشاء حساب.');
      } else if (msg.includes('weak-password')) {
        setFbError('كلمة المرور يجب أن تكون 6 أحرف/أرقام على الأقل.');
      } else {
        setFbError(`تعذر تسجيل الدخول السحابي: ${msg}`);
      }
    } finally {
      setFbLoading(false);
    }
  };

  const handleGoogleLoginClick = async () => {
    setFbError('');
    setFbLoading(true);
    try {
      const fbUser = await signInWithGoogleFirebase();
      const userEmail = (fbUser.email || '').toLowerCase();
      if (userEmail === 'osamaelsamad23@gmail.com') {
        const osamaMatched = staff.find(
          (s) =>
            (s.email && s.email.toLowerCase() === userEmail) ||
            s.name.includes('اسامه حسن')
        );
        const abadeyaBranch = centers.find((c) => c.id === 'ABADEYA-005');
        onLogin({
          staffId: osamaMatched?.id || 3,
          name: osamaMatched?.name || 'اسامه حسن علي الصماد',
          phone: osamaMatched?.phone || abadeyaBranch?.managerPhone || '',
          whatsapp: osamaMatched?.whatsapp || osamaMatched?.phone || abadeyaBranch?.whatsapp || '',
          email: userEmail,
          authUid: fbUser.uid,
          role: 'admin',
          centerId: 'ABADEYA-005',
          hierarchy: 'مدير المركز',
          photoUrl: osamaMatched?.photoUrl || fbUser.photoURL || undefined,
          isDeveloperAdmin: true,
          isGeneralManager: true,
        });
        return;
      }

      const matched = staff.find((s) => s.email?.toLowerCase() === userEmail);
      onLogin({
        staffId: matched?.id,
        name: matched?.name || fbUser.displayName || userEmail,
        phone: matched?.phone || '',
        email: userEmail,
        authUid: fbUser.uid,
        role: matched ? 'specialist' : 'admin',
        centerId: matched?.centerId,
        hierarchy: matched?.hierarchy || 'مدير عام',
        photoUrl: matched?.photoUrl || fbUser.photoURL || undefined,
        isDeveloperAdmin: !matched,
        isGeneralManager: !matched,
      });
    } catch {
      setFbError('تم إلغاء تسجيل الدخول بحساب Google أو تعذر الاتصال.');
    } finally {
      setFbLoading(false);
    }
  };

  // Handle Phone / Username + Password authentication (Additive support for Settings username login & Supervisor PIN security)
  const handlePhoneLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError('');

    const rawIdentifier = phoneNumber.trim();
    const cleanInputPhone = rawIdentifier.replace(/\D/g, '');
    const cleanInputPass = phonePassword.trim();
    const isSharedKiosk = localStorage.getItem('kadroooon_shared_device_v1') === '1';

    if (!rawIdentifier) {
      setPhoneError('يرجى إدخال اسم المستخدم أو رقم الموبايل المسجل');
      return;
    }

    // Look for matching staff member by username OR phone OR name
    const matchedStaff = staff.find((s) => {
      if (s.username && s.username.trim().toLowerCase() === rawIdentifier.toLowerCase()) return true;
      const staffPhone = (s.phone || '').replace(/\D/g, '');
      if (cleanInputPhone.length >= 6 && staffPhone.length >= 6) {
        return staffPhone.endsWith(cleanInputPhone) || cleanInputPhone.endsWith(staffPhone);
      }
      return s.name.trim() === rawIdentifier;
    });

    if (matchedStaff) {
      if (matchedStaff.isArchived) {
        setPhoneError('⛔ هذا الحساب مؤرشف من النظام — يرجى مراجعة المدير العام أو الإدارة المركزية.');
        return;
      }

      const targetBranch = centers.find((c) => c.id === matchedStaff.centerId);
      const isCentral =
        matchedStaff.hierarchy === 'مدير عام' ||
        matchedStaff.hierarchy === 'المشرف العام' ||
        matchedStaff.hierarchy === 'مشرف عام' ||
        matchedStaff.hierarchy === 'مشرف عام على المراكز' ||
        matchedStaff.jobTitle === 'مدير عام' ||
        matchedStaff.centerId === 'CENTRAL-ADMIN';

      if (isCentral && isSharedKiosk) {
        setPhoneError(
          '⛔ يمنع فتح أو مشاركة حساب المشرف العام على جهاز مركز مشترك — استخدم جهازك الشخصي المستقل.'
        );
        return;
      }

      if (targetBranch?.isSuspended && !isCentral) {
        setPhoneError(`⛔ فرع (${targetBranch.name}) موقوف مؤقتاً من قبل الإدارة المركزية.`);
        return;
      }

      const matchedPhone = (matchedStaff.phone || '').replace(/\D/g, '');
      const validPasswords = isCentral
        ? [matchedStaff.customPassword, matchedPhone, matchedStaff.phone].filter(Boolean)
        : [
            matchedStaff.customPassword,
            matchedPhone,
            matchedStaff.phone,
            matchedStaff.username,
          ].filter(Boolean);

      if (
        cleanInputPass &&
        (validPasswords.includes(cleanInputPass) ||
          (cleanInputPhone && cleanInputPass === cleanInputPhone))
      ) {
        const isOsama =
          matchedStaff.email?.toLowerCase() === 'osamaelsamad23@gmail.com' ||
          matchedStaff.name.includes('اسامه') ||
          matchedStaff.name.includes('أسامة');
        let roleMapped: Role = 'specialist';
        if (isCentral || isOsama) roleMapped = 'admin';
        else if (matchedStaff.hierarchy === 'متابع') roleMapped = 'observer';
        else if (matchedStaff.hierarchy === 'مدير المركز' || matchedStaff.jobTitle === 'مدير فني واداري') roleMapped = 'manager';
        else if (matchedStaff.hierarchy === 'خدمات معاونة' || matchedStaff.hierarchy === 'عامل' || matchedStaff.jobTitle === 'عامل مسانده') roleMapped = 'worker';

        onLogin({
          staffId: matchedStaff.id,
          name: matchedStaff.name,
          phone: matchedStaff.phone,
          whatsapp: matchedStaff.whatsapp || matchedStaff.phone,
          username: matchedStaff.username,
          email: matchedStaff.email || buildDefaultEmployeeEmail(matchedStaff.phone, matchedStaff.id),
          password: cleanInputPass,
          role: roleMapped,
          centerId: isOsama ? 'ABADEYA-005' : isCentral || roleMapped === 'observer' ? undefined : matchedStaff.centerId,
          hierarchy: isCentral ? 'مشرف عام على المراكز' : isOsama ? 'مدير عام' : matchedStaff.hierarchy,
          boundDeviceId: matchedStaff.boundDeviceId,
          photoUrl: matchedStaff.photoUrl,
          isDeveloperAdmin: isOsama,
          isGeneralManager: isCentral || isOsama,
          isObserver: roleMapped === 'observer',
        });
        return;
      } else {
        setPhoneError(
          isCentral
            ? '⛔ لكل مشرف عام كلمة مرور شخصية مستقلة. أدخل كلمة المرور الخاصة بحسابك.'
            : 'كلمة المرور غير صحيحة. أدخل كلمة المرور المسجلة في الإعدادات أو رقم موبايلك.'
        );
        return;
      }
    }

    setPhoneError('اسم المستخدم أو رقم الموبايل غير مسجل بالمنظومة بعد.');
  };

  // Handle Dedicated Branch Account Login
  const handleBranchLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setBranchError('');

    const targetBranch = centers.find((c) => c.id === branchCenterId);
    if (!targetBranch) {
      setBranchError('يرجى اختيار الفرع الصحيح');
      return;
    }

    if (targetBranch.isSuspended) {
      setBranchError(`⛔ تم إيقاف حساب فرع (${targetBranch.name}) مؤقتاً من لوحة المطور/الإدارة.`);
      return;
    }

    const expectedPhone = (targetBranch.managerPhone || targetBranch.phone || '').replace(/\D/g, '');
    const cleanPass = branchPassword.trim();
    const isCodeMatch =
      Boolean(targetBranch.branchAccountCode) &&
      cleanPass.toUpperCase() === targetBranch.branchAccountCode?.toUpperCase();
    const isPhoneMatch = expectedPhone && cleanPass.replace(/\D/g, '') === expectedPhone;
    const isDemoPass = cleanPass === '123456' || cleanPass === '';

    if (!isCodeMatch && !isPhoneMatch && !isDemoPass) {
      setBranchError(
        `كلمة مرور الفرع غير صحيحة. أدخل موبايل مدير الفرع (${targetBranch.managerPhone || targetBranch.phone}) أو كود الفرع (${targetBranch.branchAccountCode || '123456'}).`
      );
      return;
    }

    const isOsamaAbadeya = (targetBranch.managerPhone || '').includes('1069579757');

    onLogin({
      name: targetBranch.managerName || `إدارة ${targetBranch.name}`,
      phone: targetBranch.managerPhone || targetBranch.phone || '',
      whatsapp: targetBranch.whatsapp || targetBranch.managerPhone || targetBranch.phone,
      email: isOsamaAbadeya ? 'osamaelsamad23@gmail.com' : undefined,
      password: cleanPass || expectedPhone,
      role: isOsamaAbadeya ? 'admin' : 'manager',
      centerId: targetBranch.id,
      hierarchy: isOsamaAbadeya ? 'مدير عام' : 'مدير المركز',
      isBranchAccount: !isOsamaAbadeya,
      isDeveloperAdmin: isOsamaAbadeya,
      isGeneralManager: isOsamaAbadeya,
      photoUrl: targetBranch.logoUrl,
    });
  };

  const handleRoleSelect = (newRole: Role) => {
    setRole(newRole);
    const matchingStaff = staff.find((s) => {
      if (newRole === 'admin') return s.hierarchy === 'مدير عام' || s.hierarchy === 'المشرف العام';
      if (newRole === 'manager') return s.hierarchy === 'مدير المركز';
      if (newRole === 'observer') return s.hierarchy === 'متابع';
      return false;
    });
    setUsername(matchingStaff?.name || '');
    setPassword(matchingStaff?.phone || '');
    if (matchingStaff?.centerId) {
      setCenterId(matchingStaff.centerId);
    } else if (centers[0]?.id) {
      setCenterId(centers[0].id);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isOsama = password.includes('1069579757') || username.includes('اسامه') || username.includes('أسامة');
    const hierarchyLabel =
      role === 'admin' || isOsama
        ? 'مدير عام'
        : role === 'manager'
        ? 'مدير المركز'
        : role === 'observer'
        ? 'متابع'
        : role === 'specialist'
        ? 'أخصائي'
        : 'خدمات معاونة';

    onLogin({
      name: username.trim(),
      phone: password.trim(),
      email: isOsama ? 'osamaelsamad23@gmail.com' : undefined,
      password: password.trim(),
      role: isOsama ? 'admin' : role,
      centerId: isOsama ? 'ABADEYA-005' : role === 'admin' || role === 'observer' ? undefined : centerId,
      hierarchy: hierarchyLabel,
      isDeveloperAdmin: role === 'admin' || isOsama,
      isGeneralManager: role === 'admin' || isOsama,
      isObserver: role === 'observer',
    });
  };

  /* DISABLED - MOCK DATA
  const legacyQuickLogins = [ ... hardcoded quickLogins removed from active UI ... ];
  */
  // Real quick-login cards derived strictly from live Firestore staff & centers
  const quickLogins = React.useMemo(() => {
    const items: Array<{
      label: string;
      role: Role;
      hierarchy: string;
      name: string;
      phone: string;
      email?: string;
      centerId?: string;
      isDeveloperAdmin: boolean;
      isGeneralManager: boolean;
      isBranchAccount: boolean;
      badge: string;
    }> = [];

    staff
      .filter(
        (s) =>
          !s.isArchived &&
          (s.hierarchy === 'مدير عام' ||
            s.hierarchy === 'المشرف العام' ||
            s.hierarchy === 'مشرف عام' ||
            s.jobTitle === 'مدير عام')
      )
      .slice(0, 3)
      .forEach((gm) => {
        items.push({
          label: `${gm.name} (${gm.hierarchy})`,
          role: 'admin',
          hierarchy: 'مدير عام',
          name: gm.name,
          phone: gm.phone,
          email: gm.email,
          centerId: gm.centerId === 'CENTRAL-ADMIN' ? undefined : gm.centerId,
          isDeveloperAdmin: true,
          isGeneralManager: true,
          isBranchAccount: false,
          badge: '👑 مدير عام',
        });
      });

    centers
      .filter((c) => !c.isSuspended)
      .slice(0, 4)
      .forEach((c) => {
        const mgrPhone = c.managerPhone || c.phone || '';
        items.push({
          label: `حساب ${c.name}`,
          role: 'manager',
          hierarchy: 'مدير المركز',
          name: c.managerName || `إدارة ${c.name}`,
          phone: mgrPhone,
          centerId: c.id,
          isDeveloperAdmin: false,
          isGeneralManager: false,
          isBranchAccount: true,
          badge: `🏢 ${c.name}`,
        });
      });

    return items;
  }, [staff, centers]);

  const selectedBranchObj = centers.find((c) => c.id === branchCenterId);

  return (
    <div className="min-h-screen flex items-center justify-center bg-theme-app p-4 transition-colors font-sans">
      <div className="w-full max-w-lg bg-theme-card border border-theme-main rounded-3xl p-6 md:p-8 shadow-2xl space-y-6 text-theme-primary">
        {/* Branding Logo: kadroooon - مراكز تأهيل البحيرة */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-theme-accent text-theme-accent-contrast font-black text-3xl shadow-xl mb-1 border-2 border-white/20">
            K
          </div>
          <h1 className="text-xl md:text-2xl font-black text-theme-accent tracking-wide">
            kadroooon - مراكز تأهيل البحيرة
          </h1>
          <p className="text-xs font-bold text-theme-secondary leading-relaxed">
            مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة - مراكز شباب (الابعادية - ايتاي البارود - بريم بكوم حماده - رشيد)
          </p>
          <div className="inline-block bg-theme-sub text-theme-accent text-[11px] font-bold px-3 py-1 rounded-full border border-theme-main">
            kadroooon.ai.studio • الإدارة المركزية • GPS &amp; QR + Firebase
          </div>
        </div>

        {/* Privacy & Role Notice */}
        <div className="bg-theme-sub/90 border border-theme-accent/30 rounded-2xl p-3 text-xs space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-theme-accent font-black">
              <ShieldCheck className="w-4 h-4 text-theme-accent shrink-0" />
              <span>نظام الدخول الداخلي الآمن والمزامنة السحابية:</span>
            </div>
            <div className="flex items-center gap-1.5">
              {(['internal_auth', 'mobile_otp', 'legacy'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setActiveLoginLayer(m);
                    onToggleLoginMode?.(m);
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl border font-black text-[11px] cursor-pointer transition ${
                    activeLoginLayer === m
                      ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent'
                      : 'bg-theme-card border-theme-main text-theme-secondary hover:text-theme-primary'
                  }`}
                >
                  {m === 'internal_auth'
                    ? 'حساب داخلي 🔐'
                    : m === 'mobile_otp'
                    ? 'OTP موبايل 📱'
                    : 'كلاسيكي ↩️'}
                </button>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-theme-secondary leading-relaxed">
            • <strong className="text-theme-primary">سياسة الأمان:</strong> تسجيل الدخول الداخلي يتم باسم المستخدم وكلمة المرور المنشأة من داخل النظام بواسطة المدير فقط، دون الحاجة لبريد إلكتروني.
          </p>
        </div>

        {/* NEW ADDITION - لا تمسح القديم: Internal Username + Password Login Screen (Default) */}
        {activeLoginLayer === 'internal_auth' && (
          <form onSubmit={handleInternalLogin} className="space-y-4">
            {internalError && (
              <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-400 rounded-2xl text-xs font-bold flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>{internalError}</span>
              </div>
            )}

            <div>
              <label className="text-theme-secondary font-bold block mb-1.5 text-sm">
                اسم المستخدم (أو رقم الموبايل):
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-theme-muted absolute right-3.5 top-3.5" />
                <input
                  type="text"
                  dir="ltr"
                  placeholder="username / 010XXXXXXXX"
                  value={internalUsername}
                  onChange={(e) => {
                    setInternalUsername(e.target.value);
                    setInternalError('');
                  }}
                  className="w-full min-h-[48px] bg-theme-sub border border-theme-main text-theme-primary font-bold pr-11 pl-4 rounded-2xl focus:outline-none focus:border-theme-accent text-right font-mono"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-theme-secondary font-bold block mb-1.5 text-sm">
                كلمة المرور:
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-theme-muted absolute right-3.5 top-3.5" />
                <input
                  type="password"
                  dir="ltr"
                  placeholder="••••••••"
                  value={internalPassword}
                  onChange={(e) => {
                    setInternalPassword(e.target.value);
                    setInternalError('');
                  }}
                  className="w-full min-h-[48px] bg-theme-sub border border-theme-main text-theme-primary font-bold pr-11 pl-4 rounded-2xl focus:outline-none focus:border-theme-accent text-right font-mono"
                  required
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-theme-primary cursor-pointer">
              <input
                type="checkbox"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
              <span>حفظ الجلسة وربط هذا الجهاز لفتح التطبيق مباشرة في المرات القادمة</span>
            </label>

            <button
              type="submit"
              disabled={internalLoading}
              className="liquid-btn w-full min-h-[50px] bg-theme-accent text-theme-accent-contrast font-black rounded-2xl text-base shadow-xl cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <LogIn className="w-5 h-5" />
              <span>{internalLoading ? 'جاري التحقق من الحساب...' : 'تسجيل الدخول للنظام'}</span>
            </button>
          </form>
        )}

        {/* NEW ADDITION - لا تمسح القديم: Egyptian Mobile + Firebase Phone Auth OTP Screen */}
        {activeLoginLayer === 'mobile_otp' && (
          <div className="space-y-4">
            <div id="kadroooon-recaptcha-container" />

            {otpError && (
              <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-500 rounded-2xl text-xs font-bold flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>{otpError}</span>
              </div>
            )}
            {otpInfo && (
              <div className="p-3.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-500 rounded-2xl text-xs font-bold">
                {otpInfo}
              </div>
            )}

            {otpStep === 'phone' ? (
              <form onSubmit={handleSendMobileOtp} className="space-y-4">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1.5 text-sm">
                    رقم الموبايل المصري المسجل:
                  </label>
                  <div className="relative">
                    <Smartphone className="w-5 h-5 text-theme-muted absolute right-3.5 top-3.5" />
                    <input
                      type="tel"
                      dir="ltr"
                      maxLength={11}
                      inputMode="numeric"
                      placeholder="01012345678"
                      value={otpMobile}
                      onChange={(e) => {
                        setOtpMobile(e.target.value.replace(/\D/g, ''));
                        setOtpError('');
                      }}
                      className="w-full min-h-[52px] bg-theme-sub border border-theme-main text-theme-primary font-black pr-11 pl-4 rounded-2xl focus:outline-none focus:border-theme-accent text-center text-lg tracking-wider font-mono"
                      required
                    />
                  </div>
                  <p className="text-xs text-theme-muted mt-1.5">
                    يبدأ بـ 010 أو 011 أو 012 أو 015 (11 رقم بالضبط)
                  </p>
                </div>

                <label className="flex items-center gap-2 text-sm font-bold text-theme-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession(e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>تذكرني دائماً (الاحتفاظ بالدخول لمدة 30 يوماً)</span>
                </label>

                <button
                  type="submit"
                  disabled={otpSending || lockRemaining > 0}
                  className="liquid-btn w-full min-h-[52px] bg-theme-accent text-theme-accent-contrast font-black rounded-2xl text-base shadow-xl cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Smartphone className="w-5 h-5" />
                  <span>
                    {lockRemaining > 0
                      ? `انتظر ${lockRemaining} ثانية`
                      : otpSending
                      ? 'جاري إرسال رمز التحقق...'
                      : 'إرسال رمز التحقق SMS'}
                  </span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyMobileOtp} className="space-y-4">
                <div className="text-center space-y-1">
                  <p className="text-sm font-black text-theme-primary">
                    أهلاً {matchedOtpEmployee?.name}
                  </p>
                  <p className="text-xs text-theme-secondary">
                    أدخل رمز التحقق المكوّن من 6 أرقام المرسل إلى {otpMobile}
                  </p>
                </div>

                <div className="grid grid-cols-6 gap-2" dir="ltr">
                  {otpDigits.map((digit, i) => (
                    <input
                      key={i}
                      id={`otp-box-${i}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(-1);
                        const next = [...otpDigits];
                        next[i] = val;
                        setOtpDigits(next);
                        if (val && i < 5) {
                          document.getElementById(`otp-box-${i + 1}`)?.focus();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Backspace' && !otpDigits[i] && i > 0) {
                          document.getElementById(`otp-box-${i - 1}`)?.focus();
                        }
                      }}
                      className="h-14 text-center font-mono font-black text-xl bg-theme-sub border border-theme-main focus:border-theme-accent rounded-2xl text-theme-primary"
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={otpVerifying || lockRemaining > 0}
                  className="liquid-btn w-full min-h-[52px] bg-emerald-600 text-white font-black rounded-2xl text-base shadow-xl cursor-pointer disabled:opacity-50"
                >
                  {otpVerifying ? 'جاري التحقق...' : 'تأكيد الدخول الآمن ✓'}
                </button>

                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <button
                    type="button"
                    disabled={resendTimer > 0 || otpSending}
                    onClick={() => void handleSendMobileOtp()}
                    className="min-h-[44px] px-3 rounded-xl bg-theme-sub border border-theme-main text-theme-accent disabled:opacity-50 cursor-pointer"
                  >
                    {resendTimer > 0 ? `إعادة الإرسال بعد ${resendTimer}ث` : 'إعادة إرسال الرمز'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep('phone');
                      setOtpError('');
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-theme-sub border border-theme-main text-theme-secondary cursor-pointer"
                  >
                    تغيير الرقم
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* BACKUP - ORIGINAL CODE: Legacy Login Form (Email tab hidden — no employee email/manual Firebase prompt) */}
        {activeLoginLayer === 'legacy' && (
        <>
        {/* Login Method Tabs (Phone, Branch Account, Custom Role) */}
        <div className="grid grid-cols-3 gap-1.5 bg-theme-sub p-1.5 rounded-2xl border border-theme-main text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setLoginMethod('phone')}
            className={`liquid-btn py-2 px-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 ${
              loginMethod === 'phone'
                ? 'bg-theme-accent text-theme-accent-contrast font-black shadow-md'
                : 'text-theme-secondary hover:text-theme-primary'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>حساب الموظف</span>
          </button>
          {/* BACKUP - ORIGINAL CODE (Email Firebase Tab hidden per central auto-activation requirement)
          <button type="button" onClick={() => setLoginMethod('email')}>إيميل Firebase</button>
          */}
          <button
            type="button"
            onClick={() => setLoginMethod('branch')}
            className={`liquid-btn py-2 px-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 ${
              loginMethod === 'branch'
                ? 'bg-theme-accent text-theme-accent-contrast font-black shadow-md'
                : 'text-theme-secondary hover:text-theme-primary'
            }`}
          >
            <Building className="w-3.5 h-3.5 shrink-0" />
            <span>حساب الفرع</span>
          </button>
          <button
            type="button"
            onClick={() => setLoginMethod('role')}
            className={`liquid-btn py-2 px-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 ${
              loginMethod === 'role'
                ? 'bg-theme-accent text-theme-accent-contrast font-black shadow-md'
                : 'text-theme-secondary hover:text-theme-primary'
            }`}
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span>أدمن / مخصص</span>
          </button>
        </div>

        {/* Method 1: Phone + Password Login */}
        {loginMethod === 'phone' && (
          <form onSubmit={handlePhoneLogin} className="space-y-4 text-xs">
            {phoneError && (
              <div className="p-3 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-xl font-bold flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>{phoneError}</span>
              </div>
            )}

            <div>
              <label className="text-theme-secondary font-bold block mb-1.5">
                اسم المستخدم أو رقم الموبايل المسجل:
              </label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-theme-muted absolute right-3.5 top-3.5" />
                <input
                  type="text"
                  dir="ltr"
                  placeholder="اسم المستخدم أو رقم الموبايل"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-10 pl-3 py-3 rounded-xl focus:outline-none focus:border-theme-accent text-right font-mono"
                  required
                />
              </div>
              <span className="text-[10px] text-theme-muted mt-1 block">
                أدخل اسم المستخدم المسجل في شاشة الإعدادات أو رقم الموبايل المعتمد بملفك.
              </span>
            </div>

            <div>
              <label className="text-theme-secondary font-bold block mb-1.5">
                كلمة المرور (رقم الموبايل):
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-theme-muted absolute right-3.5 top-3.5" />
                <input
                  type="password"
                  dir="ltr"
                  placeholder="أدخل رقم موبايلك ككلمة مرور"
                  value={phonePassword}
                  onChange={(e) => setPhonePassword(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-10 pl-3 py-3 rounded-xl focus:outline-none focus:border-theme-accent text-right font-mono"
                  required
                />
              </div>
              <span className="text-[10px] text-theme-accent mt-1 block font-bold">
                🔒 كلمة المرور الافتراضية لكل كادر هي رقم موبايله الشخصي.
              </span>
            </div>

            <button
              type="submit"
              className="liquid-btn w-full bg-theme-accent hover:opacity-90 font-black py-3.5 px-4 rounded-xl text-sm transition shadow-xl active:scale-95 cursor-pointer flex items-center justify-center gap-2 mt-2 text-theme-accent-contrast"
            >
              <LogIn className="w-4 h-4" />
              <span>دخول الأخصائي الآمن 🔓</span>
            </button>
          </form>
        )}

        {/* Method 2: Firebase Email & Password + Google Auth */}
        {loginMethod === 'email' && (
          <div className="space-y-4 text-xs">
            {fbError && (
              <div className="p-3 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-xl font-bold flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>{fbError}</span>
              </div>
            )}

            <form onSubmit={handleEmailFirebaseLogin} className="space-y-3">
              {fbRegisterMode && (
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    الاسم الكامل (عند إنشاء حساب جديد):
                  </label>
                  <input
                    type="text"
                    value={fbDisplayName}
                    onChange={(e) => setFbDisplayName(e.target.value)}
                    placeholder="الاسم رباعي"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-3 rounded-xl focus:outline-none focus:border-theme-accent"
                  />
                </div>
              )}

              <div>
                <label className="text-theme-secondary font-bold block mb-1">
                  البريد الإلكتروني (Firebase Email):
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-theme-muted absolute right-3.5 top-3.5" />
                  <input
                    type="email"
                    dir="ltr"
                    value={fbEmail}
                    onChange={(e) => setFbEmail(e.target.value)}
                    placeholder="osamaelsamad23@gmail.com أو kdr.010XXXXXXXX@kadroooon.app"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-10 pl-3 py-3 rounded-xl focus:outline-none focus:border-theme-accent text-right font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-theme-secondary font-bold block mb-1">
                  كلمة المرور (Password / رقم الموبايل):
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-theme-muted absolute right-3.5 top-3.5" />
                  <input
                    type="password"
                    dir="ltr"
                    value={fbPassword}
                    onChange={(e) => setFbPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-10 pl-3 py-3 rounded-xl focus:outline-none focus:border-theme-accent text-right font-mono"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={fbLoading}
                className="liquid-btn w-full bg-theme-accent hover:opacity-90 disabled:opacity-50 font-black py-3.5 px-4 rounded-xl text-sm transition shadow-xl active:scale-95 cursor-pointer flex items-center justify-center gap-2 text-theme-accent-contrast"
              >
                <Cloud className="w-4 h-4" />
                <span>
                  {fbLoading
                    ? 'جاري الاتصال بـ Firebase...'
                    : fbRegisterMode
                    ? 'إنشاء حساب سحابي والدخول الآن'
                    : 'تسجيل الدخول بـ Firebase Email 🔐'}
                </span>
              </button>
            </form>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setFbRegisterMode((v) => !v);
                  setFbError('');
                }}
                className="text-[11px] font-bold text-theme-accent hover:underline cursor-pointer"
              >
                {fbRegisterMode ? 'لدي حساب بالفعل — تسجيل الدخول' : 'تسجيل حساب جديد بالبريد الإلكتروني'}
              </button>

              {/* BACKUP - ORIGINAL CODE (Google login removed per automatic central Firebase)
              <button
                type="button"
                onClick={handleGoogleLoginClick}
                disabled={fbLoading}
                className="px-3 py-2 rounded-xl bg-theme-sub border border-theme-main hover:border-theme-accent text-theme-primary font-black text-[11px] cursor-pointer flex items-center gap-1.5"
              >
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                <span>دخول سريع بحساب Google</span>
              </button>
              */}
            </div>
          </div>
        )}

        {/* Method 3: Dedicated Independent Branch Account Login */}
        {loginMethod === 'branch' && (
          <form onSubmit={handleBranchLogin} className="space-y-4 text-xs">
            {branchError && (
              <div className="p-3 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-xl font-bold flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>{branchError}</span>
              </div>
            )}

            <div>
              <label className="text-theme-secondary font-bold block mb-1.5">
                اختر الفرع / المركز للدخول بحساب مدير الفرع:
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-theme-muted absolute right-3.5 top-3.5" />
                <select
                  value={branchCenterId}
                  onChange={(e) => setBranchCenterId(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-10 pl-3 py-3 rounded-xl focus:outline-none focus:border-theme-accent"
                >
                  {centers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.isSuspended ? 'موقوف' : c.city})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedBranchObj && (
              <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-theme-muted">مدير الفرع:</span>
                  <strong className="text-theme-primary">{selectedBranchObj.managerName || 'إدارة الفرع'}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-theme-muted">موبايل / واتساب الفرع:</span>
                  <strong className="font-mono text-theme-accent" dir="ltr">
                    {selectedBranchObj.managerPhone || selectedBranchObj.phone}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-theme-muted">مواعيد العمل والنطاق:</span>
                  <strong className="text-theme-primary">
                    {selectedBranchObj.workStartTime || '08:00'} - {selectedBranchObj.workEndTime || '14:00'} ({selectedBranchObj.radiusMeters || 100}م)
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-theme-muted">كود الدخول السريع للفرع:</span>
                  <strong className="font-mono text-emerald-400">
                    {selectedBranchObj.branchAccountCode || '123456'}
                  </strong>
                </div>
              </div>
            )}

            <div>
              <label className="text-theme-secondary font-bold block mb-1.5">
                كود الفرع أو رقم موبايل المدير:
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-theme-muted absolute right-3.5 top-3.5" />
                <input
                  type="password"
                  value={branchPassword}
                  onChange={(e) => setBranchPassword(e.target.value)}
                  placeholder="أدخل موبايل مدير الفرع أو كود الفرع (أو اتركه فارغاً للدخول السريع)"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-10 pl-3 py-3 rounded-xl focus:outline-none focus:border-theme-accent font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="liquid-btn w-full bg-theme-accent hover:opacity-90 font-black py-3.5 px-4 rounded-xl text-sm transition shadow-xl active:scale-95 cursor-pointer flex items-center justify-center gap-2 text-theme-accent-contrast"
            >
              <LogIn className="w-4 h-4" />
              <span>دخول حساب الفرع المستقل 🏢</span>
            </button>
          </form>
        )}

        {/* Method 4: Role & Dropdown selector */}
        {loginMethod === 'role' && (
          <form onSubmit={handleCustomSubmit} className="space-y-4 text-xs">
            <div>
              <label className="text-theme-secondary font-bold block mb-1.5">
                الهيكل الوظيفي:
              </label>
              <select
                value={role}
                onChange={(e) => handleRoleSelect(e.target.value as Role)}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-3 rounded-xl focus:outline-none focus:border-theme-accent"
              >
                <option value="admin">👑 مدير عام / مطور (إشراف كامل على الفروع وتوليد النسخ)</option>
                <option value="manager">👔 مدير فني وإداري (إدارة المركز المسؤول عنه فقط)</option>
                <option value="specialist">👨‍⚕️ أخصائي (عرض بياناته واستكمال نواقصه فقط)</option>
                <option value="worker">👷 عامل مساندة (عرض فقط بدون رواتب)</option>
                <option value="observer">👁️ متابع (قراءة كافة المراكز بدون تعديل أو رواتب)</option>
              </select>
            </div>

            <div>
              <label className="text-theme-secondary font-bold block mb-1.5">
                اسم المستخدم / الكادر:
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-theme-muted absolute right-3.5 top-3.5" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-10 pl-3 py-3 rounded-xl focus:outline-none focus:border-theme-accent"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-theme-secondary font-bold block mb-1.5">
                كلمة المرور (رقم الموبايل):
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-theme-muted absolute right-3.5 top-3.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-10 pl-3 py-3 rounded-xl focus:outline-none focus:border-theme-accent font-mono"
                  required
                />
              </div>
            </div>

            {role !== 'admin' && (
              <div>
                <label className="text-theme-secondary font-bold block mb-1.5">
                  مركز التأهيل التابع له:
                </label>
                <div className="relative">
                  <Building className="w-4 h-4 text-theme-muted absolute right-3.5 top-3.5" />
                  <select
                    value={centerId}
                    onChange={(e) => setCenterId(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-10 pl-3 py-3 rounded-xl focus:outline-none focus:border-theme-accent"
                  >
                    {centers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.city})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="liquid-btn w-full bg-theme-accent hover:opacity-90 font-black py-3.5 px-4 rounded-xl text-sm transition shadow-xl active:scale-95 cursor-pointer flex items-center justify-center gap-2 mt-2 text-theme-accent-contrast"
            >
              <LogIn className="w-4 h-4" />
              <span>دخول الكادر للنظام 🔓</span>
            </button>
          </form>
        )}

        {/* Real Quick Login Grid from Firestore (only when real staff/centers exist) */}
        <div className="p-3 bg-theme-sub rounded-2xl border border-theme-main space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-theme-secondary">
            <span className="flex items-center gap-1 text-theme-accent font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>حسابات الإدارة والفروع المسجلة في Firestore:</span>
            </span>
          </div>
          {quickLogins.length === 0 ? (
            <div className="p-3 rounded-xl bg-theme-card border border-dashed border-theme-main text-center text-[11px] text-theme-muted">
              لا توجد فروع أو حسابات مسجلة في Firestore بعد — سجل بإيميل Firebase أو ابدأ بإضافة أول فرع وموظف داخل النظام.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs">
              {quickLogins.map((item, idx) => (
                <button
                  key={`${item.name}-${idx}`}
                  type="button"
                  onClick={() =>
                    onLogin({
                      name: item.name,
                      phone: item.phone,
                      email: item.email,
                      password: item.phone,
                      role: item.role,
                      centerId: item.centerId,
                      hierarchy: item.hierarchy,
                      isBranchAccount: item.isBranchAccount,
                      isDeveloperAdmin: item.isDeveloperAdmin,
                      isGeneralManager: item.isGeneralManager,
                    })
                  }
                  className="bg-theme-card hover:bg-theme-accent-light hover:border-theme-accent text-right p-2.5 rounded-xl border border-theme-main font-bold transition cursor-pointer group"
                >
                  <div className="text-[10px] text-theme-accent font-black mb-0.5">
                    {item.badge}
                  </div>
                  <div className="text-[11px] text-theme-primary group-hover:text-theme-accent truncate">
                    {item.name}
                  </div>
                  {item.phone && (
                    <div className="text-[9px] text-theme-muted font-mono mt-0.5">
                      {item.phone}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        </>
        )}

        {/* NEW ADDITION - لا تمسح القديم: Start Screen Camera + GPS Permission & Comprehensive Init Buttons */}
        <div className="pt-1 space-y-2.5">
          <button
            type="button"
            onClick={() => void handleRequestCameraAndGpsStart()}
            disabled={hwStatus === 'checking'}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/40 font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <MapPin className="w-4 h-4 shrink-0" />
            <span>
              {hwStatus === 'checking'
                ? 'جاري طلب إذن الكاميرا والموقع...'
                : 'السماح للكاميرا والموقع GPS'}
            </span>
          </button>

          {hwMessage && (
            <div
              className={`p-3 rounded-2xl border text-[11px] font-bold flex flex-wrap items-center justify-between gap-2 ${
                hwStatus === 'granted'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              }`}
            >
              <span className="flex-1 leading-relaxed">{hwMessage}</span>
              {hwStatus === 'denied' && (
                <button
                  type="button"
                  onClick={() => void handleRequestCameraAndGpsStart()}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 text-[#0A1020] font-black text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>إعادة الفحص</span>
                </button>
              )}
            </div>
          )}

          {onOpenComprehensiveHealth && (
            <button
              type="button"
              onClick={onOpenComprehensiveHealth}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>تهيئة شاملة</span>
            </button>
          )}
        </div>

        <div className="text-center text-[11px] text-theme-muted">
          4 مراكز تأهيل بالبحيرة (الأبعادية • إيتاي البارود • بريم كوم حمادة • رشيد)
        </div>
      </div>
    </div>
  );
};
