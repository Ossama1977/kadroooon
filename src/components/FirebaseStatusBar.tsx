import React from 'react';
import { FirebaseConnectionState, FirebaseStorageStats } from '../types';
import {
  Cloud,
  AlertTriangle,
  ShieldAlert,
  HardDrive,
  RefreshCw,
  LogIn,
  Wrench,
  Sun,
  Moon,
  Type,
} from 'lucide-react';

interface FirebaseStatusBarProps {
  connectionState: FirebaseConnectionState;
  lastSyncedTime: string;
  offlineQueueCount: number;
  storageStats: FirebaseStorageStats;
  firebaseUserEmail: string | null;
  activeProjectId?: string;
  sparkReadsToday?: number;
  isAnonymousAuth?: boolean;
  canManageCloudActivation?: boolean;
  authConnectingMessage?: string | null;
  isDarkTheme: boolean;
  isLargeFont: boolean;
  isCloudActivated?: boolean;
  consecutiveFailures?: number;
  onReconnectCloud?: () => void;
  onGoogleSyncLogin?: () => void;
  onForceSyncNow: () => void;
  onManualRefreshCloud?: () => void;
  onOpenMaintenance: () => void;
  onToggleLightDark: () => void;
  onToggleLargeFont: () => void;
}

export const FirebaseStatusBar: React.FC<FirebaseStatusBarProps> = ({
  connectionState,
  lastSyncedTime,
  offlineQueueCount,
  storageStats,
  firebaseUserEmail,
  activeProjectId = 'kadroooon',
  sparkReadsToday = 0,
  isAnonymousAuth = false,
  canManageCloudActivation = false,
  authConnectingMessage = null,
  isDarkTheme,
  isLargeFont,
  isCloudActivated = true,
  consecutiveFailures = 0,
  onReconnectCloud,
  onGoogleSyncLogin,
  onForceSyncNow,
  onManualRefreshCloud,
  onOpenMaintenance,
  onToggleLightDark,
  onToggleLargeFont,
}) => {
  void isAnonymousAuth;
  void canManageCloudActivation;
  void firebaseUserEmail;
  void onGoogleSyncLogin;
  void isCloudActivated;

  const usedGbDisplay =
    storageStats.usedGB < 0.01
      ? `${(storageStats.usedBytes / (1024 * 1024)).toFixed(2)} MB (${storageStats.usedGB} GB)`
      : `${storageStats.usedGB.toFixed(2)} GB`;

  return (
    <div className="bg-theme-card/95 border-b border-theme-main px-3 sm:px-5 py-2 text-[11px] no-print transition-colors">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        {/* Live Firebase Connection Indicator */}
        <div className="flex flex-wrap items-center gap-2">
          {authConnectingMessage && consecutiveFailures < 3 ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/40 font-black animate-pulse">
              <RefreshCw className="w-3 h-3 animate-spin" />
              <span>{authConnectingMessage}</span>
            </span>
          ) : connectionState === 'connected' ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-black">
              <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>متصل بالسحابة ✅</span>
              <span className="hidden md:inline text-[10px] text-emerald-300/80 font-bold">
                • {activeProjectId} • {lastSyncedTime}
              </span>
            </span>
          ) : null}

          {!authConnectingMessage && connectionState === 'syncing' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30 font-bold animate-pulse">
              <span>🟡</span>
              <span>جاري المزامنة مع ({activeProjectId})...</span>
            </span>
          )}

          {(connectionState === 'offline' || consecutiveFailures >= 3) && (
            <div className="inline-flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30 font-bold">
                <span>🔴</span>
                <span>
                  {consecutiveFailures >= 3
                    ? 'تعذر الاتصال بالسحابة'
                    : 'جاري إعادة الاتصال التلقائي بالسحابة...'}
                  {offlineQueueCount > 0 ? ` (${offlineQueueCount} حركة معلقة)` : ''}
                </span>
              </span>
              {consecutiveFailures >= 3 && (
                <button
                  type="button"
                  onClick={() => (onReconnectCloud ? onReconnectCloud() : onForceSyncNow())}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 hover:bg-amber-400 text-[#0A1020] font-black transition cursor-pointer shadow-sm"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>إعادة الاتصال بالسحابة</span>
                </button>
              )}
            </div>
          )}

          {/* Storage Usage Pill */}
          <button
            type="button"
            onClick={onOpenMaintenance}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-bold cursor-pointer transition ${
              storageStats.isCritical95
                ? 'bg-rose-500/20 text-rose-400 border-rose-500/50 animate-pulse'
                : storageStats.isWarning80
                ? 'bg-amber-500/20 text-amber-400 border-amber-500/50'
                : 'bg-theme-sub text-theme-secondary border-theme-main hover:border-theme-accent/50'
            }`}
            title="اضغط لفتح صفحة الصيانة الذكية وتنظيف المساحة"
          >
            <HardDrive className="w-3.5 h-3.5 text-theme-accent" />
            <span>
              المساحة: {usedGbDisplay} • قراءات اليوم: {sparkReadsToday.toLocaleString('ar-EG')}
            </span>
          </button>

          {/* Always-Available Spark Manual Cloud Refresh Button (getDocs on-demand) */}
          <button
            type="button"
            onClick={() => (onManualRefreshCloud ? onManualRefreshCloud() : onForceSyncNow())}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 font-black hover:bg-emerald-600/30 transition cursor-pointer"
            title="سحب وتحديث البيانات يدوياً من Firestore للحفاظ على باقة Spark المجانية"
          >
            <RefreshCw className={`w-3 h-3 ${connectionState === 'syncing' ? 'animate-spin' : ''}`} />
            <span>تحديث يدوي</span>
          </button>

          {/* BACKUP - ORIGINAL CODE (Removed Google / manual cloud activation buttons permanently)
          {canManageCloudActivation && !isAnonymousAuth ? (
            <button onClick={onGoogleSyncLogin}>تفعيل سحابة Firebase (Google)</button>
          ) : ...}
          */}
        </div>

        {/* Accessibility & Quick Controls: Night/Day, Large Font, Maintenance */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLightDark}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-theme-sub border border-theme-main text-theme-primary font-bold hover:border-theme-accent transition cursor-pointer"
            title="تبديل الوضع الليلي والنهاري"
          >
            {isDarkTheme ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden md:inline">نهاري</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-indigo-500" />
                <span className="hidden md:inline">ليلي</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleLargeFont}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border font-bold transition cursor-pointer ${
              isLargeFont
                ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent'
                : 'bg-theme-sub border-theme-main text-theme-primary hover:border-theme-accent'
            }`}
            title="خط كبير واضح لكبار السن"
          >
            <Type className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isLargeFont ? 'خط قياسي' : 'خط كبير'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenMaintenance}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-theme-sub border border-theme-main text-theme-secondary hover:text-theme-accent font-bold transition cursor-pointer"
            title="صفحة الصيانة الذكية والنسخ الاحتياطي"
          >
            <Wrench className="w-3.5 h-3.5 text-theme-accent" />
            <span className="hidden sm:inline">الصيانة</span>
          </button>
        </div>
      </div>

      {/* Conditional 80% / 95% Free Plan Quota Alerts */}
      {storageStats.isCritical95 && (
        <div className="max-w-7xl mx-auto mt-2 p-2.5 rounded-2xl bg-rose-600/20 border border-rose-500 text-rose-400 font-black flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500" />
            <span>
              🚨 تنبيه أحمر حرج: وصلت مساحة Firebase إلى {storageStats.percent}% — تم إيقاف رفع الصور والفيديوهات تلقائياً وسيتم حفظ البيانات كنصوص فقط حتى يتم التنظيف!
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenMaintenance}
            className="bg-rose-600 text-white px-3 py-1 rounded-xl text-[11px] font-black cursor-pointer"
          >
            فتح الصيانة وتنظيف المساحة الآن
          </button>
        </div>
      )}

      {!storageStats.isCritical95 && storageStats.isWarning80 && (
        <div className="max-w-7xl mx-auto mt-2 p-2 rounded-2xl bg-amber-500/20 border border-amber-500/60 text-amber-400 font-black flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>⚠️ المساحة قربت تخلص ({storageStats.percent}%) - نظف ملفات قديمة</span>
          </div>
          <button
            type="button"
            onClick={onOpenMaintenance}
            className="bg-amber-500 text-[#0A1020] px-3 py-1 rounded-xl text-[11px] font-black cursor-pointer"
          >
            تنظيف الملفات القديمة
          </button>
        </div>
      )}
    </div>
  );
};
