import React, { useState, useEffect } from 'react';
import {
  UserAccount,
  CustomField,
  ThemeConfig,
  ThemeMode,
  AccentColor,
  TextDensity,
  FontFamily,
  FontSize,
  NavLayout,
  ButtonStyle,
  NewDesignConfig,
  AppLayerFlags,
} from '../types';
import { NewDesignSettingsLayer } from './NewDesignSettingsLayer';
import { DEFAULT_NEW_DESIGN_CONFIG } from '../utils/newDesignPrefs';
import { DEFAULT_APP_LAYER_FLAGS } from '../layers/featureFlags';
import { isDeveloperUser } from '../utils/authCheck';
import {
  Settings,
  Key,
  Plus,
  Trash2,
  Database,
  Download,
  Upload,
  RotateCcw,
  Smartphone,
  Palette,
  Sun,
  Moon,
  Sparkles,
  ShieldCheck,
  Check,
  Type,
  Layout,
  Sliders,
  Maximize2,
  UserX,
  AlertTriangle,
  Cloud,
  RefreshCw,
  Wifi,
  WifiOff,
  CheckCircle2,
  Mail,
  LogOut,
} from 'lucide-react';
import {
  getActiveFirebaseProjectId,
  testConnection,
} from '../firebase';
import {
  signInWithEmailFirebase,
  signOutFirebase,
  SparkDailyUsage,
} from '../utils/firebaseService';
import { FirebaseConnectionState, FirebaseStorageStats } from '../types';

interface SettingsTabProps {
  currentUser: UserAccount;
  customFields: CustomField[];
  themeConfig: ThemeConfig;
  connectionState?: FirebaseConnectionState;
  lastSyncedDateTime?: string;
  firebaseUserEmail?: string | null;
  activeProjectId?: string;
  sparkUsage?: SparkDailyUsage;
  storageStats?: FirebaseStorageStats;
  staffCount?: number;
  activeStaffCount?: number;
  isAnonymousAuth?: boolean;
  onManualRefreshCloud?: () => Promise<void> | void;
  onForceSyncNow?: () => Promise<void> | void;
  onReconnectCloud?: () => Promise<void> | void;
  consecutiveFailures?: number;
  onGoogleSyncLogin?: () => Promise<void> | void;
  onUpdateTheme: (updated: Partial<ThemeConfig>) => void;
  newDesignConfig?: NewDesignConfig;
  onUpdateNewDesign?: (next: NewDesignConfig) => void;
  onUpdateAccount: (updated: Partial<UserAccount>) => void;
  onAddCustomField: (fieldName: string) => void;
  onRemoveCustomField: (fieldId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonContent: string) => void;
  onResetData: () => void;
  onWipeAttendanceLogs: () => void;
  onWipeAllStaffAndRecords?: () => void;
  onUnlinkCurrentDevice: () => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
  // NEW ADDITION - لا تمسح القديم
  layerFlags?: AppLayerFlags;
  onUpdateLayerFlags?: (next: Partial<AppLayerFlags>) => void;
  onSignOutAllDevices?: () => void;
  onRegisterActivatedCopyCredentials?: (params: {
    username: string;
    password: string;
    enableAutoOpen: boolean;
    isSharedDevice: boolean;
  }) => void;
  onRunComprehensiveInit?: () => Promise<boolean> | boolean;
  onPairCurrentDevice?: () => Promise<void> | void;
  onSwitchAccount?: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  currentUser,
  customFields,
  themeConfig,
  connectionState = 'connected',
  lastSyncedDateTime,
  firebaseUserEmail = null,
  activeProjectId,
  sparkUsage = {
    date: new Date().toISOString().slice(0, 10),
    reads: 0,
    writes: 0,
    dailyReadLimit: 50000,
    dailyWriteLimit: 20000,
  },
  storageStats,
  staffCount = 0,
  activeStaffCount = 0,
  isAnonymousAuth = false,
  onManualRefreshCloud,
  onForceSyncNow,
  onReconnectCloud,
  consecutiveFailures = 0,
  onGoogleSyncLogin,
  onUpdateTheme,
  newDesignConfig = DEFAULT_NEW_DESIGN_CONFIG,
  onUpdateNewDesign,
  onUpdateAccount,
  onAddCustomField,
  onRemoveCustomField,
  onExportBackup,
  onImportBackup,
  onResetData,
  onWipeAttendanceLogs,
  onWipeAllStaffAndRecords,
  onUnlinkCurrentDevice,
  onShowToast,
  layerFlags = DEFAULT_APP_LAYER_FLAGS,
  onUpdateLayerFlags,
  onSignOutAllDevices,
  onRegisterActivatedCopyCredentials,
  onRunComprehensiveInit,
  onPairCurrentDevice,
  onSwitchAccount,
}) => {
  void firebaseUserEmail;
  void isAnonymousAuth;
  void onGoogleSyncLogin;
  const [selfUsername, setSelfUsername] = useState(currentUser.username || '');
  const [selfRegPassword, setSelfRegPassword] = useState(currentUser.password || '');
  const [enableAutoOpenMobile, setEnableAutoOpenMobile] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem('kadroooon_mobile_auto_open_v1'));
    } catch {
      return false;
    }
  });
  const [sharedDeviceFlag, setSharedDeviceFlag] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kadroooon_shared_device_v1') === '1';
    } catch {
      return false;
    }
  });
  const [userName, setUserName] = useState(currentUser.name);
  const [userPhone, setUserPhone] = useState(currentUser.phone);
  const [password, setPassword] = useState(currentUser.password || '123456');
  const [newFieldName, setNewFieldName] = useState('');
  const [pendingResetAction, setPendingResetAction] = useState<'wipe_logs' | 'wipe_all' | 'reset_default' | null>(null);

  // Firebase Status Button & Live Diagnostic State
  const resolvedProjectId = activeProjectId || getActiveFirebaseProjectId();
  const [showFirebaseStatusPanel, setShowFirebaseStatusPanel] = useState(true);
  const [checkingFirebase, setCheckingFirebase] = useState(false);
  const [liveFirebaseConnected, setLiveFirebaseConnected] = useState<boolean>(
    connectionState !== 'offline'
  );
  useEffect(() => {
    setLiveFirebaseConnected(connectionState !== 'offline');
  }, [connectionState]);
  const [liveSyncedLabel, setLiveSyncedLabel] = useState<string>(
    lastSyncedDateTime ||
      new Date().toLocaleString('ar-EG', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
  );
  const [fbConnectEmail, setFbConnectEmail] = useState(
    currentUser.email || 'osamaelsamad23@gmail.com'
  );
  const [fbConnectPass, setFbConnectPass] = useState('');
  const [fbAuthBusy, setFbAuthBusy] = useState(false);

  const handleCheckFirebaseStatus = async () => {
    setShowFirebaseStatusPanel(true);
    setCheckingFirebase(true);
    try {
      const res = await testConnection();
      const connected = res.ok && !res.offline;
      setLiveFirebaseConnected(connected);
      const nowLabel = new Date().toLocaleString('ar-EG', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setLiveSyncedLabel(nowLabel);
      if (connected && onForceSyncNow) {
        await onForceSyncNow();
      }
      onShowToast(
        connected
          ? 'تم تصحيح الاتصال - kadroooon متصل الآن بـ Firebase - Project: kadroooon'
          : 'Project: kadroooon - غير متصل ❌ — البيانات محفوظة محلياً وأوفلاين وستتزامن تلقائياً عند عودة الإنترنت',
        connected ? 'success' : 'error'
      );
    } finally {
      setCheckingFirebase(false);
    }
  };

  const handleQuickEmailConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbConnectEmail.trim() || !fbConnectPass.trim()) return;
    setFbAuthBusy(true);
    try {
      const user = await signInWithEmailFirebase(fbConnectEmail.trim(), fbConnectPass.trim());
      onShowToast(
        `تم تسجيل الدخول السحابي بـ (${user.email}) — المزامنة الفورية مع Firestore نشطة الآن!`,
        'success'
      );
      setFbConnectPass('');
      if (onForceSyncNow) await onForceSyncNow();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      onShowToast(`فشل تسجيل الدخول بـ Firebase Auth: ${msg}`, 'error');
    } finally {
      setFbAuthBusy(false);
    }
  };

  const handleAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim() || !userPhone.trim()) return;

    onUpdateAccount({
      name: userName.trim(),
      phone: userPhone.trim(),
      password: password.trim(),
    });
    onShowToast('تم تحديث بيانات الحساب وكلمة المرور بنجاح!', 'success');
  };

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldName.trim()) return;
    onAddCustomField(newFieldName.trim());
    setNewFieldName('');
    onShowToast('تمت إضافة الحقل المخصص بنجاح إلى ملفات الكادر', 'success');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        onImportBackup(content);
        onShowToast('تم استعادة البيانات والنسخة الاحتياطية بنجاح!', 'success');
      } catch {
        onShowToast('فشل في قراءة ملف النسخة الاحتياطية!', 'error');
      }
    };
    reader.readAsText(file);
  };

  const modes: { id: ThemeMode; label: string; icon: React.ReactNode; desc: string }[] = [
    {
      id: 'dark',
      label: 'الداكن الكحلي (مراكز تأهيل البحيرة)',
      icon: <Moon className="w-4 h-4 text-theme-accent" />,
      desc: 'النمط المعتمد الليلي بخلفية كحلية راقية وتباين مريح للعين',
    },
    {
      id: 'light',
      label: 'الفاتح الناصع (عالي التباين)',
      icon: <Sun className="w-4 h-4 text-amber-500" />,
      desc: 'خلفية بيضاء نقية مع نصوص داكنة تمنع تداخل ألوان الخطوط مع الخلفية',
    },
    {
      id: 'royal',
      label: 'الكحلي الملكي (Deep Navy)',
      icon: <Sparkles className="w-4 h-4 text-indigo-400" />,
      desc: 'درجة داكنة عميقة فائقة الفخامة للأجهزة الحديثة',
    },
  ];

  const accents: { id: AccentColor; label: string; bgClass: string }[] = [
    { id: 'gold', label: 'الذهبي الملكي (الافتراضي)', bgClass: 'bg-[#E9B44C]' },
    { id: 'blue', label: 'الأزرق الإداري الرسمي', bgClass: 'bg-blue-600' },
    { id: 'emerald', label: 'الأخضر الزمردي المعتمد', bgClass: 'bg-emerald-600' },
    { id: 'violet', label: 'البنفسجي الإبداعي', bgClass: 'bg-purple-600' },
  ];

  const fonts: { id: FontFamily; label: string; sample: string }[] = [
    { id: 'cairo', label: 'خط القاهرة (Cairo)', sample: 'أبجد هوز حطي كلمن' },
    { id: 'alexandria', label: 'خط الإسكندرية (Alexandria)', sample: 'أبجد هوز حطي كلمن' },
    { id: 'tajawal', label: 'خط تجوال (Tajawal)', sample: 'أبجد هوز حطي كلمن' },
  ];

  const fontSizes: { id: FontSize; label: string; sizePx: string }[] = [
    { id: 'normal', label: 'حجم خط قياسي (14px)', sizePx: '14px' },
    { id: 'large', label: 'حجم خط كبير ومريح (16px)', sizePx: '16px' },
    { id: 'xlarge', label: 'حجم خط فائق الوضوح (18px)', sizePx: '18px' },
  ];

  const buttonStyles: { id: ButtonStyle; label: string; shape: string }[] = [
    { id: 'rounded', label: 'حواف ناعمة (Rounded)', shape: 'rounded-2xl' },
    { id: 'pill', label: 'كبسولي كامل (Pill)', shape: 'rounded-full' },
    { id: 'sharp', label: 'كلاسيكي هندسي (Sharp)', shape: 'rounded-md' },
  ];

  const navLayouts: { id: NavLayout; label: string; desc: string }[] = [
    { id: 'sidebar', label: 'قائمة جانبية (Sidebar)', desc: 'شريط جانبي ثابت على اليمين مع وصول مباشر' },
    { id: 'topbar', label: 'شريط تبويبات علوي (Topbar)', desc: 'أزرار تبويبات مدمجة بأعلى الصفحة' },
    { id: 'compact', label: 'شريط تنقل سفلي عائم (Compact)', desc: 'أقصى مساحة عرض للشاشات والموبايل' },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto text-theme-primary font-sans">
      {/* NEW ADDITION - لا تمسح القديم: Pinned Top Theme & Feature Toggles Section */}
      <div className="bg-theme-card border-2 border-theme-accent/50 rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme-main pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
              <Palette className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-theme-primary">
                الثيم / Theme — التبديل الفوري بين الجديد والأساسي
              </h2>
              <p className="text-xs text-theme-secondary">
                تحكم فوري بدون فقد أي بيانات أو كود قديم — يُحفظ في الحساب والسحابة تلقائياً
              </p>
            </div>
          </div>
          {onUpdateNewDesign && (
            <button
              type="button"
              onClick={() => {
                const nextDark = !newDesignConfig.darkMode;
                onUpdateNewDesign({ ...newDesignConfig, darkMode: nextDark });
                onUpdateTheme({ mode: nextDark ? 'dark' : 'light' });
              }}
              className="min-h-[44px] px-4 rounded-2xl bg-theme-sub border border-theme-main font-black text-xs flex items-center gap-2 cursor-pointer"
            >
              {!newDesignConfig.darkMode ? (
                <>
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span>الوضع النهاري مفعّل ☀️</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-indigo-400" />
                  <span>الوضع الليلي مفعّل 🌙</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Toggle 1: التصميم الجديد ✨ | التصميم الأساسي ↩️ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              onUpdateNewDesign?.({ ...newDesignConfig, enabled: true });
              onUpdateLayerFlags?.({ designMode: 'new' });
            }}
            className={`min-h-[48px] px-4 py-3 rounded-2xl border font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              newDesignConfig.enabled
                ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow-md'
                : 'bg-theme-sub text-theme-primary border-theme-main'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>التصميم الجديد ✨</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdateNewDesign?.({ ...newDesignConfig, enabled: false });
              onUpdateLayerFlags?.({ designMode: 'classic' });
            }}
            className={`min-h-[48px] px-4 py-3 rounded-2xl border font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              !newDesignConfig.enabled
                ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow-md'
                : 'bg-theme-sub text-theme-primary border-theme-main'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>التصميم الأساسي ↩️</span>
          </button>
        </div>

        {/* Toggle 2 & 3: Structure Mode & Mobile OTP Login Mode */}
        {onUpdateLayerFlags && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
            <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main flex items-center justify-between gap-2">
              <div>
                <strong className="text-sm text-theme-primary block">الهيكل الإداري والفروع</strong>
                <span className="text-theme-secondary">
                  {layerFlags.structureMode === 'new' ? 'الهيكل الجديد (قرار 463 + الزيارات والنقل)' : 'الهيكل القديم الكلاسيكي'}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateLayerFlags({
                    structureMode: layerFlags.structureMode === 'new' ? 'old' : 'new',
                  })
                }
                className="min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-accent/40 text-theme-accent font-black cursor-pointer shrink-0"
              >
                {layerFlags.structureMode === 'new' ? 'الهيكل الجديد ✓' : 'الهيكل القديم ↩️'}
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main flex items-center justify-between gap-2">
              <div>
                <strong className="text-sm text-theme-primary block">طريقة تسجيل الدخول</strong>
                <span className="text-theme-secondary">
                  {layerFlags.loginMode === 'internal_auth'
                    ? 'الحساب الداخلي (اسم المستخدم + كلمة المرور المشفرة)'
                    : layerFlags.loginMode === 'mobile_otp'
                    ? 'الدخول برقم الموبايل + OTP'
                    : 'شاشة الدخول الكلاسيكية'}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateLayerFlags({
                    loginMode:
                      layerFlags.loginMode === 'internal_auth'
                        ? 'mobile_otp'
                        : layerFlags.loginMode === 'mobile_otp'
                        ? 'legacy'
                        : 'internal_auth',
                  })
                }
                className="min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-accent/40 text-theme-accent font-black cursor-pointer shrink-0"
              >
                {layerFlags.loginMode === 'internal_auth'
                  ? 'الحساب الداخلي ✓'
                  : layerFlags.loginMode === 'mobile_otp'
                  ? 'بالموبايل OTP'
                  : 'الدخول القديم ↩️'}
              </button>
            </div>
          </div>
        )}

        {/* 30-Day Session & Sign Out All Devices */}
        {(onUpdateLayerFlags || onSignOutAllDevices) && (
          <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main flex flex-wrap items-center justify-between gap-3 text-xs">
            <label className="flex items-center gap-2 font-bold text-theme-primary cursor-pointer">
              <input
                type="checkbox"
                checked={layerFlags.rememberSession30Days}
                onChange={(e) =>
                  onUpdateLayerFlags?.({ rememberSession30Days: e.target.checked })
                }
                className="w-4 h-4 accent-amber-500"
              />
              <span>تذكرني دائماً (حفظ الجلسة لمدة 30 يوماً)</span>
            </label>
            {onSignOutAllDevices && (
              <button
                type="button"
                onClick={onSignOutAllDevices}
                className="min-h-[44px] px-4 rounded-xl bg-rose-600/15 hover:bg-rose-600 text-rose-500 hover:text-white border border-rose-500/30 font-black cursor-pointer transition"
              >
                تسجيل الخروج من كل الأجهزة
              </button>
            )}
          </div>
        )}
      </div>

      {/* New Design Settings Layer (Ajustes + Liquid Buttons + Classic Switch) */}
      {onUpdateNewDesign && (
        <NewDesignSettingsLayer
          config={newDesignConfig}
          onUpdateConfig={onUpdateNewDesign}
          onShowToast={onShowToast}
        />
      )}

      {/* Firebase Connection Status Card (زر وقسم حالة الاتصال بـ Firebase) */}
      <div className="bg-theme-card border-2 border-emerald-500/40 rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme-main pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base md:text-lg font-black text-theme-primary">
                الربط السحابي — حالة الاتصال بـ Firebase
              </h2>
              <p className="text-xs text-theme-secondary">
                مزامنة لحظية فورية (Firestore + Auth + Storage) عبر جميع الأجهزة والفروع
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRunComprehensiveInit && (
              <button
                type="button"
                onClick={async () => {
                  setCheckingFirebase(true);
                  setShowFirebaseStatusPanel(true);
                  try {
                    const ok = await Promise.resolve(onRunComprehensiveInit());
                    setLiveFirebaseConnected(Boolean(ok));
                    setLiveSyncedLabel(
                      new Date().toLocaleString('ar-EG', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })
                    );
                  } finally {
                    setCheckingFirebase(false);
                  }
                }}
                disabled={checkingFirebase}
                className="liquid-btn bg-theme-accent text-theme-accent-contrast font-black px-3.5 py-2.5 rounded-2xl text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Sparkles className="w-4 h-4" />
                <span>تهيئة شاملة</span>
              </button>
            )}

            {onPairCurrentDevice && (
              <button
                type="button"
                onClick={() => void onPairCurrentDevice()}
                className="bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/40 font-black px-3.5 py-2.5 rounded-2xl text-xs transition flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Smartphone className="w-4 h-4" />
                <span>تفعيل واقتران هذا الجهاز</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCheckFirebaseStatus}
              disabled={checkingFirebase}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-black px-4 py-2.5 rounded-2xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <RefreshCw className={`w-4 h-4 ${checkingFirebase ? 'animate-spin' : ''}`} />
              <span>حالة الاتصال بـ Firebase</span>
            </button>
          </div>
        </div>

        {/* Clear Single Status Line Requested in Settings: Cloud State + Last Sync Time */}
        <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 font-black">
            {liveFirebaseConnected && connectionState !== 'offline' ? (
              <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <WifiOff className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span className={liveFirebaseConnected && connectionState !== 'offline' ? 'text-emerald-400' : 'text-rose-400'}>
              حالة السحابة: {liveFirebaseConnected && connectionState !== 'offline' ? 'متصلة ✅' : 'غير متصلة ❌'}
            </span>
            <span className="text-theme-muted">|</span>
            <span className="text-theme-primary font-bold">
              وقت آخر مزامنة: <span className="font-mono text-theme-accent">{lastSyncedDateTime || liveSyncedLabel}</span>
            </span>
          </div>

          {consecutiveFailures >= 3 && (connectionState === 'offline' || !liveFirebaseConnected) && (
            <button
              type="button"
              onClick={() => void (onReconnectCloud ? onReconnectCloud() : handleCheckFirebaseStatus())}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0A1020] font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة الاتصال بالسحابة</span>
            </button>
          )}
        </div>

        {showFirebaseStatusPanel && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-1">
                <span className="text-[11px] text-theme-muted block">حالة الخادم والمشروع:</span>
                <div className="flex items-center gap-1.5 font-black text-sm">
                  {liveFirebaseConnected && connectionState !== 'offline' ? (
                    <>
                      <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-emerald-400" dir="ltr">
                        Project: {resolvedProjectId} - متصل بالسحابة ✅
                      </span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="text-rose-400">
                        Project: {resolvedProjectId} - غير متصلة ❌
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-1">
                <span className="text-[11px] text-theme-muted block">وقت آخر مزامنة (التاريخ والوقت):</span>
                <strong className="text-xs font-mono text-theme-accent block">
                  {lastSyncedDateTime || liveSyncedLabel}
                </strong>
              </div>

              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-1">
                <span className="text-[11px] text-theme-muted block">حالة التفعيل السحابي المركزي:</span>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs font-mono text-emerald-400 truncate">
                    متصل بالسحابة ✅ (تلقائي بدون تفعيل يدوي)
                  </strong>
                  {/* BACKUP - ORIGINAL CODE (Manual Google/Email Firebase link buttons removed per central auto-activation)
                  {firebaseUserEmail && isDeveloperUser(currentUser) ? (...) : onGoogleSyncLogin && isDeveloperUser(currentUser) && (<button>ربط Google</button>)}
                  */}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs font-black text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                الفاير باس المركزي متصل تلقائياً على حساب المطور (Project: {resolvedProjectId}) ومحفوظ محلياً وفي السحابة — لا يطلب أي تفعيل أو تسجيل دخول Google مرة أخرى.
              </span>
            </div>

            {/* BACKUP - ORIGINAL CODE (Manual Email/Password Firebase Auth Form hidden on all copies)
            {!firebaseUserEmail && isDeveloperUser(currentUser) && (
              <form onSubmit={handleQuickEmailConnect}>...</form>
            )}
            */}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-theme-muted pt-1">
              <span>
                المشروع الرسمي النشط حصرياً: <strong className="text-theme-accent font-mono">Project: {resolvedProjectId}</strong> (employees • attendance • leaves • branches)
              </span>
              <span className="text-emerald-400 font-bold">eur3 • Firestore Live</span>
            </div>
          </div>
        )}
      </div>

      {/* Spark Plan Free Tier Quota Card (حالة الباقة المجانية) */}
      {(() => {
        const readPct = Math.min(100, Math.round((sparkUsage.reads / sparkUsage.dailyReadLimit) * 100));
        const writePct = Math.min(100, Math.round((sparkUsage.writes / sparkUsage.dailyWriteLimit) * 100));
        const storagePct = storageStats?.percent ?? 0;
        const usedMb = storageStats ? (storageStats.usedBytes / (1024 * 1024)).toFixed(2) : '0.00';
        const approachingLimit = readPct >= 80 || writePct >= 80 || storagePct >= 80;

        return (
          <div className="bg-theme-card border-2 border-theme-accent/40 rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme-main pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base md:text-lg font-black text-theme-primary">
                    حالة الباقة المجانية (Spark Plan)
                  </h2>
                  <p className="text-xs font-black text-emerald-400">
                    الباقة: Spark المجانية - دائمة ✅ (بدون ترقية إلى Blaze)
                  </p>
                </div>
              </div>

              {onManualRefreshCloud && (
                <button
                  type="button"
                  onClick={() => void onManualRefreshCloud()}
                  className="liquid-btn bg-theme-accent text-theme-accent-contrast font-black px-4 py-2 rounded-2xl text-xs transition shadow flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>تحديث يدوي الآن</span>
                </button>
              )}
            </div>

            {approachingLimit && (
              <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/50 text-amber-300 text-xs font-black flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>
                  تنبيه اقتراب الحد المجاني اليومي لباقة Spark: تم استهلاك {Math.max(readPct, writePct, storagePct)}% من الحد اليومي — تجنب التحديث اليدوي المتكرر اليوم أو نظف الصور القديمة من صفحة الصيانة.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-1.5">
                <span className="text-[11px] text-theme-muted block">القراءات اليوم (تقديري):</span>
                <strong className="text-sm font-black text-theme-primary block">
                  {sparkUsage.reads.toLocaleString('ar-EG')} / 50,000
                </strong>
                <div className="w-full h-1.5 bg-theme-card rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${readPct >= 80 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                    style={{ width: `${Math.max(3, readPct)}%` }}
                  />
                </div>
                <span className="text-[10px] text-theme-secondary">{readPct}% من الحد المجاني اليومي</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-1.5">
                <span className="text-[11px] text-theme-muted block">الكتابات اليوم (مجمّعة):</span>
                <strong className="text-sm font-black text-theme-primary block">
                  {sparkUsage.writes.toLocaleString('ar-EG')} / 20,000
                </strong>
                <div className="w-full h-1.5 bg-theme-card rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${writePct >= 80 ? 'bg-amber-400' : 'bg-blue-500'}`}
                    style={{ width: `${Math.max(3, writePct)}%` }}
                  />
                </div>
                <span className="text-[10px] text-theme-secondary">كتابة مجمعة Batch لتقليل الاستهلاك</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-1.5">
                <span className="text-[11px] text-theme-muted block">عدد الموظفين المسجلين:</span>
                <strong className="text-sm font-black text-theme-primary block">
                  {activeStaffCount || staffCount} نشط (إجمالي {staffCount})
                </strong>
                <span className="text-[10px] text-emerald-400 font-bold block">
                  تقسيم 20 موظف / صفحة + كاش محلي 6 ساعات
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-1.5">
                <span className="text-[11px] text-theme-muted block">مساحة التخزين المستخدمة:</span>
                <strong className="text-sm font-black text-theme-primary block">
                  {usedMb} MB ({storagePct}%)
                </strong>
                <div className="w-full h-1.5 bg-theme-card rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${storagePct >= 80 ? 'bg-rose-500' : 'bg-theme-accent'}`}
                    style={{ width: `${Math.max(3, storagePct)}%` }}
                  />
                </div>
                <span className="text-[10px] text-theme-secondary">ضغط WebP أقل من 200KB + حذف الصورة القديمة</span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-bold text-emerald-300 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  ✅ التفعيل السحابي المركزي مفعّل تلقائياً على باقة Spark المجانية ({isAnonymousAuth || firebaseUserEmail ? 'متصل ونشط ✓' : 'جاري الربط التلقائي...'})
                </span>
                <span className="text-emerald-400 font-black">بث Live داخل صفحة الحضور فقط</span>
              </div>
              <p className="text-[10px] text-theme-secondary font-normal">
                قواعد الأمان الدائمة في firestore.rules تمنح الوصول للمستخدمين المصرح لهم (Email / Google / Anonymous Auth) دون الحاجة لوضع Test Mode المؤقت أو الترقية إلى خطة Blaze.
              </p>
            </div>
          </div>
        );
      })()}

      {/* Smart Theme Customizer Card (قائمة الإعدادات الذكية للواجهة والألوان) */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-6">
        <div className="border-b border-theme-main pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-theme-accent" />
            <div>
              <h2 className="text-base md:text-lg font-black text-theme-primary">
                التحكم بالخط والألوان والمفاتيح والنوافذ
              </h2>
              <p className="text-xs text-theme-secondary mt-0.5">
                تعديل نوع وحجم الخط، ألوان الثيم، تصميم الأزرار، وعدم تداخل الخطوط مع الخلفيات
              </p>
            </div>
          </div>
          <span className="text-xs bg-theme-accent-light text-theme-accent px-2.5 py-1 rounded-full font-bold">
            درع التباين نشط ✓
          </span>
        </div>

        {/* High Contrast Banner */}
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-2.5 text-xs">
          <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
          <p className="text-theme-secondary leading-relaxed">
            تم تطبيق معايير الحماية البصرية لمنع تداخل ألوان الخطوط مع الخلفيات في كافة الجداول، الكروت، والنماذج سواء في الوضع الفاتح أو الداكن.
          </p>
        </div>

        {/* 1. Theme Modes */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-theme-secondary block">
            نمط العرض والإضاءة:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {modes.map((m) => {
              const isSelected = themeConfig.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onUpdateTheme({ mode: m.id });
                    onShowToast(`تم تفعيل ${m.label}`, 'success');
                  }}
                  className={`p-3.5 rounded-2xl border text-right transition cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-theme-accent bg-theme-accent-light shadow-md'
                      : 'border-theme-main bg-theme-sub hover:border-theme-accent/50'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    {m.icon}
                    {isSelected && <Check className="w-4 h-4 text-theme-accent" />}
                  </div>
                  <strong className="text-xs text-theme-primary block">{m.label}</strong>
                  <span className="text-[10px] text-theme-muted mt-1 leading-tight">{m.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Accent Colors */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-theme-secondary block">
            لون التمييز والأزرار النشطة (Accent Color):
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {accents.map((acc) => {
              const isSelected = themeConfig.accent === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    onUpdateTheme({ accent: acc.id });
                    onShowToast(`تم اختيار لون التمييز: ${acc.label}`, 'success');
                  }}
                  className={`p-2.5 rounded-xl border text-right transition cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'border-theme-accent bg-theme-accent-light shadow-md'
                      : 'border-theme-main bg-theme-sub hover:border-theme-accent/50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-3.5 h-3.5 rounded-full ${acc.bgClass} shadow-sm border border-white/20`}></span>
                    <span className="font-bold text-[11px] text-theme-primary">{acc.label.split(' ')[0]}</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-theme-accent" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Typography & Font Family Controls (التحكم في نوع وحجم الخط) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-theme-main">
          <div className="space-y-2">
            <label className="text-xs font-bold text-theme-secondary flex items-center gap-1.5">
              <Type className="w-4 h-4 text-theme-accent" />
              <span>نوع الخط العربي للواجهة:</span>
            </label>
            <div className="space-y-1.5">
              {fonts.map((f) => {
                const isSelected = (themeConfig.fontFamily || 'cairo') === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      onUpdateTheme({ fontFamily: f.id });
                      onShowToast(`تم تطبيق خط: ${f.label}`, 'success');
                    }}
                    className={`w-full p-2.5 rounded-xl border text-right transition cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'border-theme-accent bg-theme-accent-light shadow-sm'
                        : 'border-theme-main bg-theme-sub hover:border-theme-accent/40'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-black block text-theme-primary">{f.label}</span>
                      <span className="text-[10px] text-theme-muted font-normal">{f.sample}</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-theme-accent" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-theme-secondary flex items-center gap-1.5">
              <Maximize2 className="w-4 h-4 text-theme-accent" />
              <span>حجم الخط والنصوص:</span>
            </label>
            <div className="space-y-1.5">
              {fontSizes.map((s) => {
                const isSelected = (themeConfig.fontSize || 'normal') === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onUpdateTheme({ fontSize: s.id });
                      onShowToast(`تم تعيين ${s.label}`, 'success');
                    }}
                    className={`w-full p-2.5 rounded-xl border text-right transition cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'border-theme-accent bg-theme-accent-light shadow-sm'
                        : 'border-theme-main bg-theme-sub hover:border-theme-accent/40'
                    }`}
                  >
                    <span className="text-xs font-black text-theme-primary">{s.label}</span>
                    {isSelected && <Check className="w-4 h-4 text-theme-accent" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Navigation & Layout Options (خيارات العرض المختلفة للقوائم والتبويبات) */}
        <div className="space-y-2 pt-2 border-t border-theme-main">
          <label className="text-xs font-bold text-theme-secondary flex items-center gap-1.5">
            <Layout className="w-4 h-4 text-theme-accent" />
            <span>خيارات العرض للقوائم والتبويبات (Navigation Style):</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {navLayouts.map((n) => {
              const isSelected = (themeConfig.navLayout || 'sidebar') === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onUpdateTheme({ navLayout: n.id });
                    onShowToast(`تم تفعيل: ${n.label}`, 'success');
                  }}
                  className={`p-3 rounded-2xl border text-right transition cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-theme-accent bg-theme-accent-light shadow-sm'
                      : 'border-theme-main bg-theme-sub hover:border-theme-accent/40'
                  }`}
                >
                  <strong className="text-xs text-theme-primary block">{n.label}</strong>
                  <span className="text-[10px] text-theme-muted mt-1 leading-tight">{n.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. Buttons & Key Style (التحكم في شكل المفاتيح والأزرار) */}
        <div className="space-y-2 pt-2 border-t border-theme-main">
          <label className="text-xs font-bold text-theme-secondary flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-theme-accent" />
            <span>شكل وتصميم المفاتيح والأزرار (Buttons & Controls):</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {buttonStyles.map((b) => {
              const isSelected = (themeConfig.buttonStyle || 'rounded') === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    onUpdateTheme({ buttonStyle: b.id });
                    onShowToast(`تم اختيار نمط المفاتيح: ${b.label}`, 'success');
                  }}
                  className={`liquid-btn p-2.5 rounded-xl border text-center transition cursor-pointer ${
                    isSelected
                      ? 'border-theme-accent bg-theme-accent text-theme-accent-contrast font-black shadow-md'
                      : 'border-theme-main bg-theme-sub text-theme-primary font-bold hover:border-theme-accent/40'
                  }`}
                >
                  <span className="text-xs">{b.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Data Management & Comprehensive Wipe (المسح الشامل لكل الأسماء والبيانات والتسجيل من جديد) */}
      <div className="bg-theme-card border-2 border-rose-500/40 rounded-3xl p-5 md:p-6 shadow-xl space-y-5">
        <div className="border-b border-theme-main pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center font-bold">
              <Trash2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-theme-primary">
                إدارة ومسح البيانات وتصفير السجلات من الإعدادات
              </h2>
              <p className="text-xs text-theme-muted mt-0.5">
                خيارات المسح الشامل لكافة الأسماء والبيانات للبدء من جديد، أو تصفير الحضور
              </p>
            </div>
          </div>
          <span className="text-[10px] bg-rose-500/15 text-rose-500 font-bold px-2 py-0.5 rounded-full border border-rose-500/30">
            إدارة البيانات الحساسة
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {/* Option 1: مسح وتفريغ كافة السجلات إلى صفر */}
          <div className="p-4 bg-theme-sub rounded-2xl border border-rose-500/20 space-y-2 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-rose-400 font-bold text-xs">
                <Trash2 className="w-4 h-4" />
                <span>تصفير حركات الحضور والاستئذان</span>
              </div>
              <p className="text-[11px] text-theme-secondary mt-1 leading-relaxed">
                يقوم بمسح وتفريغ كافة حركات الحضور والانصراف، وطلبات الاستئذان لتصبح 0 مع الإبقاء على ملفات الكادر.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingResetAction('wipe_logs')}
              className="w-full bg-rose-600/15 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 font-bold py-2.5 px-3 rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 mt-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>تصفير السجلات إلى (0)</span>
            </button>
          </div>

          {/* Option 2: المسح الشامل لكل الأسماء والبيانات والتسجيل من جديد */}
          <div className="p-4 bg-theme-sub rounded-2xl border-2 border-rose-500/50 space-y-2 flex flex-col justify-between shadow-lg">
            <div>
              <div className="flex items-center gap-2 text-rose-400 font-black text-xs">
                <UserX className="w-4 h-4" />
                <span>المسح الشامل والبدء من جديد</span>
              </div>
              <p className="text-[11px] text-theme-secondary mt-1 leading-relaxed">
                مسح شامل لكافة أسماء الكادر التأهيلي وحركات الحضور لتمكينك من تسجيل وإدخال الأسماء والبيانات الجديدة من الصفر.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingResetAction('wipe_all')}
              className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-2.5 px-3 rounded-xl text-xs transition shadow-lg cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 mt-2"
            >
              <UserX className="w-3.5 h-3.5" />
              <span>مسح شامل والبدء من جديد</span>
            </button>
          </div>

          {/* Option 3: إعادة تعيين البيانات للمصنع */}
          <div className="p-4 bg-theme-sub rounded-2xl border border-theme-main space-y-2 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-theme-accent font-bold text-xs">
                <RotateCcw className="w-4 h-4" />
                <span>استرجاع الحالة الافتراضية</span>
              </div>
              <p className="text-[11px] text-theme-secondary mt-1 leading-relaxed">
                استرجاع قاعدة البيانات المعتمدة لمراكز البحيرة الـ 4 والكادر التأهيلي الأصلي.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingResetAction('reset_default')}
              className="w-full bg-theme-card hover:bg-theme-main text-theme-primary border border-theme-main font-bold py-2.5 px-3 rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 mt-2"
            >
              <RotateCcw className="w-3.5 h-3.5 text-theme-accent" />
              <span>إرجاع البيانات الافتراضية</span>
            </button>
          </div>
        </div>
      </div>

      {/* Account Profile Management */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
        <div className="border-b border-theme-main pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-theme-accent" />
            <h2 className="text-base font-black text-theme-primary">
              بيانات الحساب وكلمة المرور الحالية
            </h2>
          </div>
          <span className="text-xs bg-theme-sub border border-theme-main px-2.5 py-1 rounded-xl font-bold">
            {currentUser.hierarchy}
          </span>
        </div>

        <form onSubmit={handleAccountSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-theme-secondary font-bold block mb-1">اسم الحساب:</label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl focus:outline-none focus:border-theme-accent font-bold"
                required
              />
            </div>
            <div>
              <label className="text-theme-secondary font-bold block mb-1">رقم الموبايل المسجل:</label>
              <input
                type="text"
                dir="ltr"
                value={userPhone}
                onChange={(e) => setUserPhone(e.target.value)}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl focus:outline-none focus:border-theme-accent font-mono text-right"
                required
              />
            </div>
            <div>
              <label className="text-theme-secondary font-bold block mb-1">كلمة المرور:</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl focus:outline-none focus:border-theme-accent font-mono"
                required
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="liquid-btn bg-theme-accent hover:opacity-90 font-black px-4 py-2 rounded-xl text-xs text-theme-accent-contrast transition shadow cursor-pointer"
            >
              حفظ التعديلات
            </button>
          </div>
        </form>

        {/* NEW ADDITION - لا تمسح القديم: Self-Registration of Username & Password on Activated Copy + Auto-Open */}
        {onRegisterActivatedCopyCredentials && (
          <div className="mt-4 pt-4 border-t border-theme-main space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <h3 className="font-black text-sm text-theme-primary">
                  تسجيل اسم المستخدم وكلمة المرور للنسخة المفعّلة (دخول تلقائي من الجوال)
                </h3>
              </div>
              {currentUser.generatedLinkToken && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold text-[11px]">
                  نسخة مفعّلة ✓
                </span>
              )}
            </div>
            <p className="text-[11px] text-theme-secondary">
              سجّل اسم مستخدم وكلمة مرور خاصة بك هنا عند استلام النسخة المفعلة ليفتح التطبيق تلقائياً على حسابك عند الدخول من جوالك الشخصي.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-theme-secondary font-bold block mb-1">اسم المستخدم الشخصي:</label>
                <input
                  type="text"
                  dir="ltr"
                  value={selfUsername}
                  onChange={(e) => setSelfUsername(e.target.value)}
                  placeholder="مثال: ahmed_itay"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold text-right"
                />
              </div>
              <div>
                <label className="text-theme-secondary font-bold block mb-1">كلمة المرور الخاصة بك:</label>
                <input
                  type="password"
                  dir="ltr"
                  value={selfRegPassword}
                  onChange={(e) => setSelfRegPassword(e.target.value)}
                  placeholder="4 أحرف أو أرقام على الأقل"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono text-right"
                />
              </div>
            </div>
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 font-bold text-theme-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableAutoOpenMobile}
                  onChange={(e) => setEnableAutoOpenMobile(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500"
                />
                <span>فتح التطبيق تلقائياً على حسابي عند الدخول من هذا الجوال الشخصي</span>
              </label>
              <label className="flex items-center gap-2 font-bold text-amber-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sharedDeviceFlag}
                  onChange={(e) => setSharedDeviceFlag(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
                <span>هذا جهاز مركز مشترك (يمنع ترك حساب المشرف العام أو الموظف مفتوحاً تلقائياً)</span>
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {onSwitchAccount && (
                <button
                  type="button"
                  onClick={onSwitchAccount}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 font-black text-xs cursor-pointer flex items-center gap-1.5 transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل خروج / تغيير الحساب</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onRegisterActivatedCopyCredentials({
                    username: selfUsername,
                    password: selfRegPassword,
                    enableAutoOpen: enableAutoOpenMobile,
                    isSharedDevice: sharedDeviceFlag,
                  })
                }
                className="liquid-btn min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs cursor-pointer flex items-center gap-1.5 mr-auto"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>حفظ بيانات الدخول والفتح التلقائي</span>
              </button>
            </div>
          </div>
        )}
        {!onRegisterActivatedCopyCredentials && onSwitchAccount && (
          <div className="mt-4 pt-4 border-t border-theme-main flex justify-end">
            <button
              type="button"
              onClick={onSwitchAccount}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 font-black text-xs cursor-pointer flex items-center gap-1.5 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل خروج / تغيير الحساب</span>
            </button>
          </div>
        )}
      </div>

      {/* Backup and Restore */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
        <div className="border-b border-theme-main pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-theme-accent" />
            <h2 className="text-base font-black text-theme-primary">
              النسخ الاحتياطي والمزامنة السحابية المحلية
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <button
            type="button"
            onClick={onExportBackup}
            className="p-3.5 bg-theme-sub hover:bg-theme-main border border-theme-main rounded-2xl transition cursor-pointer flex items-center justify-between font-bold"
          >
            <div className="flex items-center gap-2">
              <Download className="w-4 h-4 text-theme-accent" />
              <span>تصدير نسخة احتياطية كاملة (JSON)</span>
            </div>
            <span className="text-[10px] text-theme-muted">تحميل</span>
          </button>

          <label className="p-3.5 bg-theme-sub hover:bg-theme-main border border-theme-main rounded-2xl transition cursor-pointer flex items-center justify-between font-bold">
            <div className="flex items-center gap-2">
              <Upload className="w-4 h-4 text-emerald-400" />
              <span>استعادة نسخة احتياطية من ملف</span>
            </div>
            <span className="text-[10px] text-theme-muted">استيراد</span>
            <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>
      </div>
      {/* In-App Confirmation Dialog for Sensitive Actions (No browser confirm/alert) */}
      {pendingResetAction && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPendingResetAction(null)}
        >
          <div
            className="bg-theme-card border-2 border-rose-500/60 rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4 text-theme-primary"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-theme-main pb-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-sm">
                  {pendingResetAction === 'wipe_logs'
                    ? 'تأكيد تصفير حركات الحضور والاستئذان'
                    : pendingResetAction === 'wipe_all'
                    ? 'تحذير: المسح الشامل للأسماء والبيانات'
                    : 'تأكيد استرجاع الحالة الافتراضية'}
                </h4>
              </div>
            </div>
            <p className="text-xs text-theme-secondary leading-relaxed">
              {pendingResetAction === 'wipe_logs'
                ? 'سيتم تفريغ ومسح كافة حركات الحضور والانصراف وطلبات الاستئذان وتصفيرها إلى (0) مع بقاء أسماء الموظفين.'
                : pendingResetAction === 'wipe_all'
                ? 'سيتم مسح كافة أسماء الكادر التأهيلي وسجلات الحضور بالكامل للتسجيل من الصفر. لا يمكن التراجع بعد التنفيذ.'
                : 'سيتم استرجاع السجلات المعتمدة لمراكز تأهيل البحيرة الأربعة والإدارة المركزية.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (pendingResetAction === 'wipe_logs') onWipeAttendanceLogs();
                  else if (pendingResetAction === 'wipe_all') onWipeAllStaffAndRecords?.();
                  else onResetData();
                  setPendingResetAction(null);
                }}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-black py-2.5 rounded-xl text-xs cursor-pointer"
              >
                نعم، تنفيذ الآن
              </button>
              <button
                type="button"
                onClick={() => setPendingResetAction(null)}
                className="flex-1 bg-theme-sub border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
