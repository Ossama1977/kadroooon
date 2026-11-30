import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  QrCode,
  Camera,
  FileText,
  PhoneCall,
  Building2,
  Users,
  BarChart3,
  Sliders,
  Settings,
  Sparkles,
  Smartphone,
  Palette,
  RotateCcw,
  X,
  ShieldCheck,
  Wrench,
  Link2,
  MapPin,
  CalendarPlus,
  CalendarClock,
  FolderPlus,
} from 'lucide-react';
import { UserAccount } from '../types';
import {
  isSecretOsamaUser,
  isCentralAdminUser,
  isObserverUser,
  isWorkerUser,
  canAccessVersionGenerator,
} from '../utils/authCheck';

export type TabId =
  | 'dashboard'
  | 'qr'
  | 'scan'
  | 'permissions'
  | 'branch_directory'
  | 'directory'
  | 'centers'
  | 'staff'
  | 'distribution'
  | 'reports'
  | 'rules'
  | 'settings'
  | 'central_admin'
  | 'maintenance'
  | 'versions'
  | 'sessions'
  | 'cases';

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId, subTarget?: string) => void;
  currentUser: UserAccount;
  isOpenOnMobile?: boolean;
  onCloseMobile?: () => void;
  onAdminFastOnline: () => void;
  onUnlinkCurrentDevice: () => void;
  onOpenThemeModal: () => void;
  onRequestResetData: () => void;
  onOpenAddSessionModal?: () => void;
  pendingPermissionsCount: number;
  pendingAlertsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  currentUser,
  isOpenOnMobile = false,
  onCloseMobile,
  onAdminFastOnline,
  onUnlinkCurrentDevice,
  onOpenThemeModal,
  onRequestResetData,
  onOpenAddSessionModal,
  pendingPermissionsCount,
  pendingAlertsCount = 0,
}) => {
  const isSecretOsama = isSecretOsamaUser(currentUser);
  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const canGenerateVersions = canAccessVersionGenerator(currentUser);
  const isSupervisor = !isObserver && isCentralAdminUser(currentUser);
  const isDirector =
    !isObserver &&
    !isSupervisor &&
    !isWorker &&
    (currentUser.hierarchy === 'مدير المركز' ||
      currentUser.role === 'manager' ||
      Boolean(currentUser.isBranchAccount));
  const isSpecialistOrWorker = !isObserver && !isSupervisor && !isDirector;

  interface NavSubLink {
    label: string;
    tab: TabId;
    subTarget: string;
  }

  interface NavItem {
    id: TabId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    subLinks?: NavSubLink[];
  }

  const navItems: NavItem[] = [];

  if (isObserver) {
    // Observer (متابع): Read-only access across all 4 centers, NO edits, NO salaries, NO version generator
    navItems.push(
      { id: 'dashboard', label: 'متابعة المراكز الـ 4 (قراءة فقط)', icon: <LayoutDashboard className="w-4 h-4" /> },
      { id: 'centers', label: 'بيانات ومؤشرات الفروع (عرض فقط)', icon: <Building2 className="w-4 h-4" /> },
      { id: 'distribution', label: 'توزيع الموظفين (عرض فقط)', icon: <Users className="w-4 h-4" /> },
      { id: 'branch_directory', label: 'دليل الفروع', icon: <MapPin className="w-4 h-4" /> },
      { id: 'reports', label: 'تقارير الحضور (بدون رواتب)', icon: <BarChart3 className="w-4 h-4" /> },
      { id: 'sessions', label: 'تقارير الجلسات وحالات الأخصائيين (قراءة فقط)', icon: <CalendarClock className="w-4 h-4" /> },
      { id: 'cases', label: 'ملفات الحالات والتقييمات (عرض فقط)', icon: <FolderPlus className="w-4 h-4" /> },
      { id: 'directory', label: 'دليل التواصل (قراءة فقط)', icon: <PhoneCall className="w-4 h-4" /> },
      { id: 'settings', label: 'مظهر الواجهة والثيم', icon: <Settings className="w-4 h-4" /> }
    );
  } else if (isSpecialistOrWorker) {
    // NEW ADDITION - لا تمسح القديم: Personal sent employee copies see own attendance/checkout, own reports, and branch directory
    if (currentUser.generatedLinkToken) {
      navItems.push(
        { id: 'scan', label: 'تسجيل حضور أو انصراف فقط', icon: <Camera className="w-4 h-4" /> },
        { id: 'dashboard', label: 'حالتي وحضوري اليوم', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'reports', label: 'تقاريري الخاصة', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'branch_directory', label: 'دليل الفروع الأخرى', icon: <MapPin className="w-4 h-4" /> },
        { id: 'settings', label: 'الإعدادات والثيمات', icon: <Settings className="w-4 h-4" /> }
      );
    } else {
      navItems.push(
        { id: 'dashboard', label: isWorker ? 'ملفي وسجل حضوري (قراءة)' : 'لوحتي وسجل حضوري', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'qr', label: 'باركود QR للمركز', icon: <QrCode className="w-4 h-4" /> },
        { id: 'scan', label: 'تحقق الموقع + مسح QR', icon: <Camera className="w-4 h-4" /> },
        ...(!isWorker
          ? [
              {
                id: 'permissions' as TabId,
                label: 'استئذاناتي وإجازاتي',
                icon: <FileText className="w-4 h-4" />,
                badge: pendingPermissionsCount,
              },
            ]
          : []),
        { id: 'branch_directory', label: 'دليل الفروع', icon: <MapPin className="w-4 h-4" /> },
        { id: 'sessions', label: isWorker ? 'جدول الجلسات (قراءة)' : 'جلساتي وجدول المواعيد', icon: <CalendarClock className="w-4 h-4" /> },
        { id: 'cases', label: isWorker ? 'ملفات الحالات (عرض فقط)' : 'ملف الحالة / إضافة حالة', icon: <FolderPlus className="w-4 h-4" /> },
        { id: 'reports', label: 'بيان حضوري وتأخيري', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'settings', label: 'الإعدادات والثيمات', icon: <Settings className="w-4 h-4" /> }
      );
    }
  } else if (isDirector) {
    navItems.push(
      {
        id: 'dashboard',
        label: currentUser.isBranchAccount ? 'داشبورد حساب الفرع' : 'متابعة موظفي الفرع',
        icon: <LayoutDashboard className="w-4 h-4" />,
        badge: pendingAlertsCount,
      },
      { id: 'qr', label: 'باركود الفرع (صباح/مساء/طوارئ)', icon: <QrCode className="w-4 h-4" /> },
      {
        id: 'scan',
        label: 'الحضور والتحقق GPS + QR',
        icon: <Camera className="w-4 h-4" />,
        subLinks: [
          { label: 'اليوم', tab: 'scan', subTarget: 'today' },
          { label: 'المتأخرين', tab: 'scan', subTarget: 'late' },
          { label: 'الغائبين', tab: 'scan', subTarget: 'absent' },
        ],
      },
      {
        id: 'permissions',
        label: 'استئذانات موظفي الفرع',
        icon: <FileText className="w-4 h-4" />,
        badge: pendingPermissionsCount,
      },
      {
        id: 'staff',
        label: 'الموظفين (كادر الفرع)',
        icon: <Users className="w-4 h-4" />,
        subLinks: [
          { label: 'الكل', tab: 'staff', subTarget: 'all' },
          { label: 'حسب الوظيفة', tab: 'staff', subTarget: 'role' },
        ],
      },
      { id: 'distribution', label: 'توزيع الموظفين والنقل', icon: <Users className="w-4 h-4" /> },
      { id: 'sessions', label: 'إدارة الجلسات وحالات الأخصائيين', icon: <CalendarClock className="w-4 h-4" /> },
      { id: 'cases', label: 'ملف الحالة / إضافة حالة', icon: <FolderPlus className="w-4 h-4" /> },
      { id: 'branch_directory', label: 'دليل الفروع', icon: <MapPin className="w-4 h-4" /> },
      { id: 'directory', label: 'دليل تواصل الفرع', icon: <PhoneCall className="w-4 h-4" /> },
      {
        id: 'reports',
        label: 'التقارير والتصدير (Excel/PDF)',
        icon: <BarChart3 className="w-4 h-4" />,
        subLinks: [
          { label: 'معاينة', tab: 'reports', subTarget: 'preview' },
          { label: 'PDF', tab: 'reports', subTarget: 'pdf' },
          { label: 'Excel', tab: 'reports', subTarget: 'excel' },
        ],
      },
      { id: 'maintenance', label: 'الصيانة والمساحة (Firebase)', icon: <Wrench className="w-4 h-4" /> },
      { id: 'settings', label: 'الإعدادات والثيمات', icon: <Settings className="w-4 h-4" /> }
    );
  } else {
    // Central Administration (General Supervisor / Full Admin)
    navItems.push(
      {
        id: 'dashboard',
        label: 'لوحة المتابعة الشاملة',
        icon: <LayoutDashboard className="w-4 h-4" />,
        badge: pendingAlertsCount,
      },
      {
        id: 'central_admin',
        label: 'الإدارة المركزية (المنسقين والمراقبين)',
        icon: <ShieldCheck className="w-4 h-4" />,
        subLinks: [
          { label: 'مركز توليد النسخ', tab: 'central_admin', subTarget: 'versions' },
          { label: 'الصيانة', tab: 'central_admin', subTarget: 'maintenance' },
          { label: 'الاستثناءات المعتمدة', tab: 'central_admin', subTarget: 'exceptions' },
        ],
      },
      { id: 'qr', label: 'باركود QR المتجدد (30ث)', icon: <QrCode className="w-4 h-4" /> },
      {
        id: 'scan',
        label: 'الحضور والتحقق GPS + QR',
        icon: <Camera className="w-4 h-4" />,
        subLinks: [
          { label: 'اليوم', tab: 'scan', subTarget: 'today' },
          { label: 'المتأخرين', tab: 'scan', subTarget: 'late' },
          { label: 'الغائبين', tab: 'scan', subTarget: 'absent' },
        ],
      },
      {
        id: 'permissions',
        label: 'استئذانات وغياب الموظفين',
        icon: <FileText className="w-4 h-4" />,
        badge: pendingPermissionsCount,
      },
      {
        id: 'centers',
        label: 'الفروع وإدارة النقل',
        icon: <Building2 className="w-4 h-4" />,
        subLinks: [{ label: 'دليل الفروع', tab: 'branch_directory', subTarget: 'all' }],
      },
      {
        id: 'staff',
        label: 'الموظفين والكادر التأهيلي',
        icon: <Users className="w-4 h-4" />,
        subLinks: [
          { label: 'الكل', tab: 'staff', subTarget: 'all' },
          { label: 'حسب الفرع', tab: 'staff', subTarget: 'branch' },
          { label: 'حسب الوظيفة', tab: 'staff', subTarget: 'role' },
        ],
      },
      { id: 'distribution', label: 'توزيع الموظفين (قرار 463)', icon: <Users className="w-4 h-4" /> },
      { id: 'sessions', label: 'إدارة الجلسات وحالات الأخصائيين', icon: <CalendarClock className="w-4 h-4" /> },
      { id: 'cases', label: 'ملف الحالة / إضافة حالة', icon: <FolderPlus className="w-4 h-4" /> },
      ...(canGenerateVersions
        ? [{ id: 'versions' as TabId, label: 'مركز توليد النسخ (مدير عام / مطور)', icon: <Link2 className="w-4 h-4" /> }]
        : []),
      {
        id: 'reports',
        label: 'التقارير والتصدير (Excel/PDF)',
        icon: <BarChart3 className="w-4 h-4" />,
        subLinks: [
          { label: 'معاينة', tab: 'reports', subTarget: 'preview' },
          { label: 'PDF', tab: 'reports', subTarget: 'pdf' },
          { label: 'Excel', tab: 'reports', subTarget: 'excel' },
        ],
      },
      { id: 'directory', label: 'دليل تواصل الكادر', icon: <PhoneCall className="w-4 h-4" /> },
      { id: 'maintenance', label: 'الصيانة الذكية والمساحة', icon: <Wrench className="w-4 h-4" /> },
      { id: 'rules', label: 'قواعد الدوام والجزاءات', icon: <Sliders className="w-4 h-4" /> },
      { id: 'settings', label: 'الإعدادات الذكية والثيمات', icon: <Settings className="w-4 h-4" /> }
    );
  }

  useEffect(() => {
    if (!isOpenOnMobile || !onCloseMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpenOnMobile, onCloseMobile]);

  const handleTabClick = (tabId: TabId, subTarget?: string) => {
    onSelectTab(tabId, subTarget);
    onCloseMobile?.();
  };

  if (!isOpenOnMobile) return null;

  return (
    <div
      id="kadroooon-smart-sidebar"
      className="fixed inset-x-0 bottom-0 top-[57px] sm:top-[61px] z-50 flex justify-start no-print"
      dir="rtl"
    >
      {/* Backdrop overlay — clicking anywhere outside closes the smart sidebar */}
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-sm transition-opacity cursor-pointer"
        onClick={onCloseMobile}
      />

      {/* Right-anchored RTL Slide-over Drawer (unobstructed below top-right Menu toggle button) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-[82vw] max-w-[340px] sm:w-80 bg-theme-sidebar border-l border-theme-main p-4 h-full overflow-y-auto shadow-2xl z-10 space-y-3 animate-slideInRight"
      >
        {/* Brand Header */}
        <div className="p-3 bg-theme-sub rounded-2xl border border-theme-main flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-theme-accent text-theme-accent-contrast flex items-center justify-center font-black text-lg shadow-md border border-white/20 shrink-0">
              K
            </div>
            <div>
              <span className="font-black text-sm text-theme-accent tracking-wide block">
                kadroooon - مراكز تأهيل البحيرة
              </span>
              <span className="text-[10px] text-theme-muted block -mt-0.5">
                {isObserver
                  ? 'حساب متابع — عرض كافة الفروع (قراءة فقط)'
                  : isSupervisor
                  ? 'مدير عام / الإدارة المركزية — كل الصلاحيات'
                  : currentUser.isBranchAccount
                  ? 'حساب المركز المستقل'
                  : isDirector
                  ? 'مدير فني وإداري معتمد'
                  : isWorker
                  ? 'حساب عامل (عرض فقط بدون رواتب)'
                  : 'حساب أخصائي محمي'}
              </span>
            </div>
          </div>

          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="w-8 h-8 rounded-xl bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
              aria-label="إغلاق القائمة"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Role Isolation Status Pill */}
        <div className="px-3 py-1.5 bg-theme-sub/60 rounded-xl border border-theme-main text-[10px] flex items-center gap-1.5 text-theme-secondary font-bold">
          <ShieldCheck className="w-3.5 h-3.5 text-theme-accent shrink-0" />
          <span className="truncate">
            {isObserver
              ? 'صلاحية متابع: قراءة المراكز الـ 4 بدون تعديل أو رواتب'
              : isSupervisor
              ? 'مدير عام: إشراف شامل على الـ 4 فروع'
              : currentUser.isBranchAccount || isDirector
              ? 'عزل كامل: مقتصر على بيانات فرعك فقط'
              : 'خصوصية كاملة: بياناتك الشخصية فقط'}
          </span>
        </div>

        {/* Quick Prominent Add Session Button in Sidebar */}
        {!isObserver && !isWorker && onOpenAddSessionModal && (
          <button
            type="button"
            onClick={() => {
              onOpenAddSessionModal();
              onCloseMobile?.();
            }}
            className="liquid-btn w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-theme-accent text-theme-accent-contrast font-black text-xs shadow-lg hover:opacity-95 active:scale-95 transition cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>إضافة جلسات</span>
          </button>
        )}

        {/* Nav Items List with Smart Sub-tabs */}
        <div className="space-y-1.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <div key={item.id} className="space-y-1">
                <button
                  onClick={() => handleTabClick(item.id)}
                  className={`liquid-btn w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                    isActive
                      ? 'bg-theme-accent text-theme-accent-contrast font-black shadow-lg'
                      : 'text-theme-secondary hover:bg-theme-sub hover:text-theme-primary'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={isActive ? 'text-inherit' : 'text-theme-accent'}>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 ? (
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        isActive ? 'bg-black/20 text-inherit' : 'bg-rose-500 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>

                {item.subLinks && item.subLinks.length > 0 && (
                  <div className="flex flex-wrap gap-1 pr-6 pb-1">
                    {item.subLinks.map((sub) => (
                      <button
                        key={`${sub.tab}_${sub.subTarget}`}
                        type="button"
                        onClick={() => handleTabClick(sub.tab, sub.subTarget)}
                        className="px-2 py-1 rounded-lg bg-theme-sub hover:bg-theme-accent-light border border-theme-main hover:border-theme-accent/50 text-[10px] font-bold text-theme-secondary hover:text-theme-accent transition cursor-pointer"
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Developer Online Administrative Attendance Box - Visible ONLY for Osama */}
        {isSecretOsama && (
          <div className="mt-3 p-3 bg-theme-sub border border-theme-main rounded-2xl text-xs space-y-2.5 shadow-sm">
            <div className="flex items-center gap-1.5 text-theme-accent font-bold">
              <Sparkles className="w-4 h-4 text-theme-accent" />
              <span>حضور اداري اون لاين - مطور النظام</span>
            </div>
            <p className="text-[11px] text-theme-secondary leading-relaxed">
              مطور برنامج kadroooon ومدير نظام — يسجل أون لاين ويظهر للمطور والمشرف العام فقط.
            </p>
            <button
              onClick={() => {
                onAdminFastOnline();
                onCloseMobile?.();
              }}
              className="liquid-btn w-full bg-theme-accent hover:opacity-90 text-theme-accent-contrast font-black p-2.5 rounded-xl transition shadow flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 text-xs"
            >
              <span>حضور اداري اون لاين - مطور النظام</span>
            </button>
          </div>
        )}

        {/* Quick Action Tools in Sidebar Footer */}
        <div className="pt-2 border-t border-theme-main space-y-1.5">
          <button
            onClick={() => {
              onOpenThemeModal();
              onCloseMobile?.();
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-theme-secondary hover:bg-theme-sub hover:text-theme-primary transition font-bold cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Palette className="w-3.5 h-3.5 text-theme-accent" />
              <span>ألوان وثيم الواجهة</span>
            </div>
            <span className="text-[10px] text-theme-muted">خيارات متعددة</span>
          </button>

          <button
            onClick={() => {
              onUnlinkCurrentDevice();
              onCloseMobile?.();
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-theme-secondary hover:bg-theme-sub hover:text-theme-primary transition font-bold cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Smartphone className="w-3.5 h-3.5 text-theme-accent" />
              <span>فك ربط جهازي</span>
            </div>
            <span className="text-[10px] text-theme-muted">إلغاء القفل</span>
          </button>

          {isSupervisor && (
            <button
              onClick={() => {
                onRequestResetData();
                onCloseMobile?.();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-rose-400 hover:bg-rose-500/10 transition font-bold cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة تعيين البيانات</span>
              </div>
              <span className="text-[10px] text-rose-500/80">افتراضي</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
