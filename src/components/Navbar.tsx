import React from 'react';
import { UserAccount, Center, ThemeConfig } from '../types';
import {
  LogOut,
  Clock,
  Smartphone,
  Monitor,
  MapPin,
  Palette,
  RotateCcw,
  Menu,
  X,
  Sun,
  Moon,
  Sparkles,
  Search,
} from 'lucide-react';
import { isSecretOsamaUser, isCentralAdminUser } from '../utils/authCheck';

interface NavbarProps {
  currentUser: UserAccount;
  currentCenter?: Center;
  themeConfig: ThemeConfig;
  isMobileMenuOpen: boolean;
  deviceViewMode: 'auto' | 'mobile' | 'desktop';
  onToggleMobileMenu: () => void;
  onToggleDeviceViewMode: (mode: 'auto' | 'mobile' | 'desktop') => void;
  onOpenThemeModal: () => void;
  onLogout: () => void;
  onQuickPunch: () => void;
  onUnlinkCurrentDevice: () => void;
  onRequestResetData: () => void;
  // NEW ADDITION - لا تمسح القديم
  isLightMode?: boolean;
  onToggleLightDark?: () => void;
  isNewDesign?: boolean;
  onToggleNewDesign?: () => void;
  onOpenQuickSearch?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  currentCenter,
  isMobileMenuOpen,
  deviceViewMode,
  onToggleMobileMenu,
  onToggleDeviceViewMode,
  onOpenThemeModal,
  onLogout,
  onQuickPunch,
  onRequestResetData,
  isLightMode = true,
  onToggleLightDark,
  isNewDesign = true,
  onToggleNewDesign,
  onOpenQuickSearch,
}) => {
  const isOsamaOnly = isSecretOsamaUser(currentUser);
  const isAdmin = isCentralAdminUser(currentUser);

  const cycleDeviceMode = () => {
    if (deviceViewMode === 'mobile') onToggleDeviceViewMode('desktop');
    else if (deviceViewMode === 'desktop') onToggleDeviceViewMode('auto');
    else onToggleDeviceModeSafe('mobile');
  };

  const onToggleDeviceModeSafe = (mode: 'auto' | 'mobile' | 'desktop') => {
    onToggleDeviceViewMode(mode);
  };

  return (
    <header className="bg-theme-sidebar border-b border-theme-main text-theme-primary sticky top-0 z-[60] px-2.5 sm:px-4 md:px-6 py-2.5 shadow-lg no-print transition-colors">
      <div className="flex justify-between items-center max-w-7xl mx-auto gap-2">
        {/* Right side in RTL: Smart Top-Right Sidebar Toggle Button (Visible on ALL screens, always unobstructed) */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
          {/* Universal Smart Sidebar Toggle Button */}
          <button
            type="button"
            data-sidebar-toggle="true"
            onClick={onToggleMobileMenu}
            aria-expanded={isMobileMenuOpen}
            aria-controls="kadroooon-smart-sidebar"
            className={`px-2.5 sm:px-3 h-9 rounded-xl border flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer active:scale-95 shrink-0 font-black text-xs ${
              isMobileMenuOpen
                ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow-md'
                : 'bg-theme-sub hover:bg-theme-main text-theme-accent border-theme-accent/40'
            }`}
            aria-label={isMobileMenuOpen ? 'إغلاق القائمة الجانبية' : 'فتح القائمة الجانبية'}
            title="فتح / إغلاق القائمة الجانبية"
          >
            {isMobileMenuOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
            <span>{isMobileMenuOpen ? 'إغلاق' : 'القائمة'}</span>
          </button>

          {/* Brand Logo */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-theme-accent text-theme-accent-contrast flex items-center justify-center font-black text-lg shadow-md border border-white/20 shrink-0">
              K
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-sm sm:text-base md:text-lg text-theme-accent truncate">
                  kadroooon - مراكز تأهيل البحيرة
                </span>
                <span className="hidden md:inline-flex text-[10px] bg-theme-accent-light text-theme-accent font-bold px-2 py-0.5 rounded-full border border-theme-accent/30 whitespace-nowrap">
                  الحضور والانصراف الذكي
                </span>
              </div>
              <p className="text-[10px] text-theme-muted hidden lg:block leading-tight truncate max-w-md">
                مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة - مراكز شباب (الابعادية - ايتاي البارود - بريم بكوم حماده - رشيد)
              </p>
            </div>
          </div>

          <div className="hidden xl:flex items-center gap-1.5 bg-theme-sub text-theme-accent border border-theme-main text-xs px-3 py-1 rounded-full font-bold whitespace-nowrap">
            <MapPin className="w-3.5 h-3.5 text-theme-accent" />
            <span>4 فروع بالبحيرة (GPS + QR)</span>
          </div>
        </div>

        {/* Left side in RTL: Action Controls */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Device Toggle: Mobile / Computer Button */}
          <button
            onClick={cycleDeviceMode}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-black transition cursor-pointer active:scale-95 border ${
              deviceViewMode === 'mobile'
                ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-sm'
                : deviceViewMode === 'desktop'
                ? 'bg-blue-500/20 text-blue-400 border-blue-500/40 shadow-sm'
                : 'bg-theme-sub text-theme-primary border-theme-main hover:border-theme-accent/40'
            }`}
            title="تبديل طريقة العرض: عرض موبايل، عرض كمبيوتر، أو تلقائي"
          >
            {deviceViewMode === 'mobile' ? (
              <>
                <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">📱 وضع الموبايل</span>
                <span className="sm:hidden text-[10px]">موبايل</span>
              </>
            ) : deviceViewMode === 'desktop' ? (
              <>
                <Monitor className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="hidden sm:inline">💻 وضع الكمبيوتر</span>
                <span className="sm:hidden text-[10px]">كمبيوتر</span>
              </>
            ) : (
              <>
                <Smartphone className="w-3.5 h-3.5 text-theme-accent shrink-0" />
                <span className="hidden sm:inline">📱/💻 تلقائي</span>
                <span className="sm:hidden text-[10px]">تلقائي</span>
              </>
            )}
          </button>

          {/* Developer Online Administrative Attendance Button (ONLY for Osama) */}
          {isOsamaOnly && (
            <button
              onClick={onQuickPunch}
              className="liquid-btn flex items-center gap-1.5 bg-theme-accent hover:opacity-90 text-theme-accent-contrast text-xs font-black px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl transition shadow-md cursor-pointer active:scale-95 shrink-0"
              title="حضور اداري اون لاين - مطور النظام"
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">حضور اداري اون لاين</span>
            </button>
          )}

          {/* NEW ADDITION - Quick Search (Ctrl+K) */}
          {onOpenQuickSearch && (
            <button
              type="button"
              onClick={onOpenQuickSearch}
              className="min-w-[40px] min-h-[40px] sm:px-2.5 flex items-center justify-center gap-1 bg-theme-sub hover:border-theme-accent text-theme-primary border border-theme-main text-xs font-bold rounded-xl transition cursor-pointer shrink-0"
              title="بحث سريع (Ctrl+K)"
            >
              <Search className="w-4 h-4 text-theme-accent shrink-0" />
            </button>
          )}

          {/* NEW ADDITION - 1-Tap Light / Dark Header Toggle */}
          {onToggleLightDark && (
            <button
              type="button"
              onClick={onToggleLightDark}
              className="min-w-[40px] min-h-[40px] sm:px-2.5 flex items-center justify-center gap-1.5 bg-theme-sub hover:border-theme-accent text-theme-primary border border-theme-main text-xs font-black rounded-xl transition cursor-pointer shrink-0"
              title="التبديل بين الوضع النهاري والليلي (Alt+L)"
            >
              {isLightMode ? (
                <>
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="hidden xl:inline">نهاري</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span className="hidden xl:inline">ليلي</span>
                </>
              )}
            </button>
          )}

          {/* NEW ADDITION - Quick Classic / New Design Toggle */}
          {onToggleNewDesign && (
            <button
              type="button"
              onClick={onToggleNewDesign}
              className={`min-w-[40px] min-h-[40px] sm:px-2.5 flex items-center justify-center gap-1 border text-xs font-black rounded-xl transition cursor-pointer shrink-0 ${
                isNewDesign
                  ? 'bg-theme-accent-light text-theme-accent border-theme-accent/40'
                  : 'bg-theme-sub text-theme-secondary border-theme-main'
              }`}
              title="التبديل بين التصميم الجديد والتصميم الأساسي (Alt+T)"
            >
              {isNewDesign ? (
                <>
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="hidden xl:inline">الجديد</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span className="hidden xl:inline">الأساسي</span>
                </>
              )}
            </button>
          )}

          {/* Theme Customizer Button */}
          <button
            onClick={onOpenThemeModal}
            className="w-8 h-8 sm:w-auto sm:h-auto flex items-center justify-center gap-1.5 bg-theme-sub hover:opacity-85 text-theme-primary border border-theme-main text-xs font-bold sm:px-2.5 sm:py-2 rounded-xl transition cursor-pointer shrink-0"
            title="تخصيص الألوان والثيم والتبديل بين الفاتح والداكن"
          >
            <Palette className="w-4 h-4 text-theme-accent shrink-0" />
            <span className="hidden md:inline">الثيم</span>
          </button>

          {/* Reset Data Button (Admin only) */}
          {isAdmin && (
            <button
              onClick={onRequestResetData}
              className="w-8 h-8 sm:w-auto sm:h-auto flex items-center justify-center gap-1.5 bg-rose-500/15 hover:bg-rose-500 text-rose-500 hover:text-white border border-rose-500/30 text-xs font-bold sm:px-2.5 sm:py-2 rounded-xl transition cursor-pointer shrink-0"
              title="إعادة تعيين كافة البيانات"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline">إعادة تعيين</span>
            </button>
          )}

          {/* User Info Badge */}
          <div className="flex items-center gap-1.5 sm:gap-2 bg-theme-sub border border-theme-main px-2 sm:px-2.5 py-1.5 rounded-2xl shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-theme-accent-light border border-theme-accent/40 text-theme-accent font-black text-xs flex items-center justify-center shrink-0">
              {currentUser.name.replace('أ. ', '').replace('د. ', '').trim().charAt(0) || 'م'}
            </div>
            <div className="text-right hidden sm:block">
              <span className="text-xs font-black text-theme-primary block leading-tight truncate max-w-[130px]">
                {currentUser.name}
              </span>
              <span className="text-[10px] text-theme-secondary font-bold block leading-tight mt-0.5 truncate max-w-[130px]">
                {currentUser.hierarchy} • {currentCenter?.name?.replace('م. ش. ', '').replace('فرع م.ش ', '') || 'الإدارة المركزية'}
              </span>
            </div>
          </div>

          {/* Logout */}
          <button
            onClick={onLogout}
            className="w-8 h-8 sm:w-auto sm:h-auto flex items-center justify-center gap-1 bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold sm:px-3 sm:py-2 rounded-xl transition cursor-pointer shadow shrink-0"
            title="تسجيل الخروج"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </div>
    </header>
  );
};
