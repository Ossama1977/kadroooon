// NEW ADDITION - لا تمسح القديم
// Mobile Quick Actions: Top 8-Shortcut Bar, Floating Action Button (+), Global Quick Search (Ctrl+K)

import React, { useMemo, useState } from 'react';
import { Center, Staff, UserAccount } from '../types';
import { isCentralAdminUser, isCentralSupervisorOnly, isObserverUser, isWorkerUser } from '../utils/authCheck';
import {
  BarChart3,
  CalendarPlus,
  CheckCircle2,
  Compass,
  LogOut,
  Plus,
  Search,
  Settings,
  UserPlus,
  X,
} from 'lucide-react';
import { TabId } from '../components/Sidebar';

interface MobileQuickActionsLayerProps {
  currentUser: UserAccount;
  staff: Staff[];
  centers: Center[];
  isSearchOpen: boolean;
  onCloseSearch: () => void;
  onOpenSearch: () => void;
  onNavigateTab: (tab: TabId, subTarget?: string) => void;
  onQuickPunch: () => void;
  onOpenAddStaff: () => void;
  onOpenAddSession: () => void;
  onOpenFieldVisit: () => void;
  onOpenStaffProfile: (staffId: number) => void;
}

export const MobileQuickActionsLayer: React.FC<MobileQuickActionsLayerProps> = ({
  currentUser,
  staff,
  centers,
  isSearchOpen,
  onCloseSearch,
  onOpenSearch,
  onNavigateTab,
  onQuickPunch,
  onOpenAddStaff,
  onOpenAddSession,
  onOpenFieldVisit,
  onOpenStaffProfile,
}) => {
  const [fabOpen, setFabOpen] = useState(false);
  const [query, setQuery] = useState('');

  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const isCentralOnly = isCentralSupervisorOnly(currentUser);
  const canManage = !isObserver && !isWorker && (isCentralAdminUser(currentUser) || currentUser.role === 'manager' || currentUser.isBranchAccount);

  const centerMap = useMemo(() => new Map(centers.map((c) => [c.id, c.name])), [centers]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return staff.slice(0, 8);
    return staff
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.jobTitle || '').toLowerCase().includes(q) ||
          (centerMap.get(s.centerId) || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [query, staff, centerMap]);

  const isPersonalSentEmployeeCopy = Boolean(
    currentUser.generatedLinkToken &&
      !isObserver &&
      !isCentralAdminUser(currentUser) &&
      currentUser.role !== 'manager' &&
      !currentUser.isBranchAccount
  );

  // 8 Quick Shortcuts Bar
  const shortcuts = isPersonalSentEmployeeCopy
    ? [
        {
          id: 'in',
          label: 'تسجيل حضور',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
          action: () => onNavigateTab('scan'),
        },
        {
          id: 'out',
          label: 'تسجيل انصراف',
          icon: <LogOut className="w-4 h-4 text-blue-500" />,
          action: () => onNavigateTab('scan'),
        },
        {
          id: 'settings',
          label: 'الإعدادات',
          icon: <Settings className="w-4 h-4 text-slate-500" />,
          action: () => onNavigateTab('settings'),
        },
      ]
    : [
    ...(!isCentralOnly
      ? [
          {
            id: 'in',
            label: 'تسجيل حضور',
            icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
            action: onQuickPunch,
          },
          {
            id: 'out',
            label: 'تسجيل انصراف',
            icon: <LogOut className="w-4 h-4 text-blue-500" />,
            action: onQuickPunch,
          },
        ]
      : []),
    ...(isCentralAdminUser(currentUser)
      ? [
          {
            id: 'visit',
            label: 'تسجيل زيارة',
            icon: <Compass className="w-4 h-4 text-indigo-500" />,
            action: onOpenFieldVisit,
          },
        ]
      : []),
    ...(canManage
      ? [
          {
            id: 'add_staff',
            label: 'إضافة موظف',
            icon: <UserPlus className="w-4 h-4 text-amber-500" />,
            action: onOpenAddStaff,
          },
        ]
      : []),
    ...(!isObserver && !isWorker
      ? [
          {
            id: 'add_session',
            label: 'إضافة جلسة',
            icon: <CalendarPlus className="w-4 h-4 text-teal-500" />,
            action: onOpenAddSession,
          },
        ]
      : []),
    {
      id: 'today_rep',
      label: 'تقارير اليوم',
      icon: <BarChart3 className="w-4 h-4 text-purple-500" />,
      action: () => onNavigateTab('reports', 'preview'),
    },
    {
      id: 'search',
      label: 'بحث سريع',
      icon: <Search className="w-4 h-4 text-theme-accent" />,
      action: onOpenSearch,
    },
    {
      id: 'settings',
      label: 'الإعدادات',
      icon: <Settings className="w-4 h-4 text-slate-500" />,
      action: () => onNavigateTab('settings'),
    },
  ];

  return (
    <>
      {/* 8-Shortcut Strip (Always single clean scrollable row with >=44px touch targets) */}
      <div className="bg-theme-card/90 border-b border-theme-main px-3 py-2 no-print">
        <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-x-auto">
          {shortcuts.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={sc.action}
              className="min-h-[44px] px-3 py-1.5 rounded-2xl bg-theme-sub hover:border-theme-accent border border-theme-main text-xs font-black text-theme-primary flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition"
            >
              {sc.icon}
              <span>{sc.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Floating Action Button (+) in Natural Thumb Zone */}
      {!isObserver && (
        <div className="fixed bottom-20 left-4 z-40 md:hidden no-print flex flex-col items-start gap-2">
          {fabOpen && (
            <div className="bg-theme-card border border-theme-main rounded-2xl p-2 shadow-2xl space-y-1.5 min-w-[200px] animate-slideInRight">
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    onOpenAddStaff();
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl bg-theme-sub text-theme-primary font-black text-sm flex items-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-amber-500" />
                  <span>إضافة موظف</span>
                </button>
              )}
              {!isWorker && (
                <button
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    onOpenAddSession();
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl bg-theme-sub text-theme-primary font-black text-sm flex items-center gap-2 cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4 text-teal-500" />
                  <span>إضافة جلسة</span>
                </button>
              )}
              {isCentralAdminUser(currentUser) && (
                <button
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    onOpenFieldVisit();
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl bg-theme-sub text-theme-primary font-black text-sm flex items-center gap-2 cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-indigo-500" />
                  <span>تسجيل زيارة</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  onOpenSearch();
                }}
                className="w-full min-h-[48px] px-3 rounded-xl bg-theme-sub text-theme-primary font-black text-sm flex items-center gap-2 cursor-pointer"
              >
                <Search className="w-4 h-4 text-theme-accent" />
                <span>بحث سريع</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setFabOpen((v) => !v)}
            aria-label="إجراءات سريعة"
            className="w-14 h-14 rounded-full bg-theme-accent text-theme-accent-contrast shadow-2xl flex items-center justify-center border-2 border-white/30 active:scale-95 transition cursor-pointer"
          >
            {fabOpen ? <X className="w-6 h-6" /> : <Plus className="w-6 h-6" />}
          </button>
        </div>
      )}

      {/* Global Quick Search Modal (Ctrl+K or Search button) */}
      {isSearchOpen && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[130] flex items-end sm:items-start sm:pt-20 justify-center p-0 sm:p-4"
          onClick={onCloseSearch}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-2xl space-y-4 text-theme-primary"
          >
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto" />
            <div className="flex items-center justify-between gap-2 border-b border-theme-main pb-3">
              <div className="flex items-center gap-2">
                <Search className="w-5 h-5 text-theme-accent" />
                <h3 className="font-black text-base">بحث سريع (Ctrl+K)</h3>
              </div>
              <button
                type="button"
                onClick={onCloseSearch}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-theme-sub text-theme-muted cursor-pointer"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="اكتب اسم الموظف، الوظيفة، أو اسم الفرع..."
              className="w-full min-h-[48px] bg-theme-sub border border-theme-accent rounded-2xl px-4 text-sm text-theme-primary"
            />

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {searchResults.length === 0 ? (
                <p className="text-center text-sm text-theme-muted py-6">
                  لا توجد نتائج مطابقة للبحث.
                </p>
              ) : (
                searchResults.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onCloseSearch();
                      onOpenStaffProfile(s.id);
                    }}
                    className="w-full min-h-[52px] p-3 rounded-2xl bg-theme-sub hover:border-theme-accent border border-theme-main text-right flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <strong className="text-sm text-theme-primary block">{s.name}</strong>
                      <span className="text-xs text-theme-secondary">
                        {s.jobTitle || s.hierarchy} • {centerMap.get(s.centerId) || s.centerId}
                      </span>
                    </div>
                    <span className="text-xs font-black text-theme-accent">فتح ←</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
