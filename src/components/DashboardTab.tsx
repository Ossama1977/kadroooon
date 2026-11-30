import React, { useState, useMemo } from 'react';
import { Staff, AttendanceRecord, PermissionRequest, Center } from '../types';
import {
  Users,
  UserCheck,
  TrendingUp,
  FileCheck2,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  ArrowUpRight,
  AlertTriangle,
  Compass,
  Stethoscope,
  Filter,
  SlidersHorizontal,
  RotateCcw,
  Search,
  Check,
  Smartphone,
  ChevronDown,
  Layers,
  TableProperties,
  CreditCard,
  Lock,
  Unlock,
  Shield,
  RefreshCw,
  Sparkles,
  Briefcase,
  Sliders,
  DollarSign,
  CalendarRange,
  MessageSquare,
  Bell,
  FileDown,
  Building2,
} from 'lucide-react';
// DISABLED - MOCK DATA
// import { initialMonthlyAttendance, initialSpecialistSessions } from '../mockData';
import {
  SmartNotification,
  UserAccount,
  SpecialistSession,
  EntityDetailTarget,
  FieldVisitRecord,
  ExceptionalAttendanceRecord,
} from '../types';

const SESSION_CATEGORIES = [
  'علاج نطق وتخاطب',
  'تنمية مهارات وتعديل سلوك',
  'تكامل حسي وعلاج وظيفي',
  'علاج طبيعي وتأهيل حركي',
  'تقييم ومتابعة نفسية',
  'إدارة وإشراف تأهيلي',
] as const;
import { StaffAttendanceTotals } from './StaffAttendanceTotals';
import { HierarchyBadge } from './HierarchyBadge';
import {
  wasAlertSentToday,
  markAlertSentToday,
  buildAbsenceWhatsAppMessage,
  normalizeEgyptWhatsAppUrl,
} from '../utils/whatsappAlerts';
import {
  isCentralAdminUser,
  isCentralSupervisorOnly,
  isHiddenOnlineDeveloperStaff,
  isObserverUser,
  isWorkerUser,
} from '../utils/authCheck';
import { CentralVisitsAndSecretLayer } from '../layers/CentralVisitsAndSecretLayer';
import { DashboardKpiModal, DashboardKpiModalType } from './DashboardKpiModal';
// NEW ADDITION - لا تمسح القديم
import {
  isOfficialAttendanceRecord,
  computeSessionsSummary,
  computeBranchStaffSessionsSummary,
  computeAllBranchesSessionsSummary,
} from '../utils/sessionsHelper';
import {
  canViewOnlineAttendanceMeta,
  isSanitizedNormalAttendanceDisplay,
  sanitizeAttendanceList,
} from '../utils/onlineAttendanceService';

interface DashboardTabProps {
  staff: Staff[];
  attendance: AttendanceRecord[];
  permissions: PermissionRequest[];
  centers: Center[];
  sessions?: SpecialistSession[];
  currentUser?: UserAccount;
  notifications?: SmartNotification[];
  onOpenStaffProfile: (staffId: number) => void;
  onOpenCenterProfile: (centerId: string) => void;
  onQuickPunch: () => void;
  onMarkNotificationRead?: (id: string) => void;
  onApproveOutOfRange?: (recordId: number, approve: boolean) => void;
  onTriggerBranchEveningReport?: (centerId: string) => void;
  onPreview10AmReport?: (centerId: string) => void;
  onPreview3PmReport?: (centerId: string) => void;
  onSelfUpdateOwnProfile?: (staffId: number, updates: Partial<Staff>) => void;
  onAddSession?: (session: Omit<SpecialistSession, 'id'>) => void;
  onOpenEntityDetail?: (target: EntityDetailTarget) => void;
  onOpenAddStaff?: () => void;
  onOpenAddCenter?: () => void;
  // NEW ADDITION - لا تمسح القديم (Visits & Secret Abadeya Layer)
  showNewStructureLayer?: boolean;
  visits?: FieldVisitRecord[];
  exceptionalRecords?: ExceptionalAttendanceRecord[];
  onRecordFieldVisit?: (visit: Omit<FieldVisitRecord, 'id' | 'createdAt' | 'ownerId'>) => Promise<void> | void;
  onRecordExceptionalPunch?: (
    payload: Omit<ExceptionalAttendanceRecord, 'id' | 'ownerId' | 'createdAt'>
  ) => Promise<void> | void;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  staff,
  attendance,
  permissions,
  centers,
  sessions = [],
  currentUser,
  notifications = [],
  onOpenStaffProfile,
  onOpenCenterProfile,
  onQuickPunch,
  onMarkNotificationRead,
  onApproveOutOfRange,
  onTriggerBranchEveningReport,
  onPreview10AmReport,
  onPreview3PmReport,
  onSelfUpdateOwnProfile,
  onAddSession,
  onOpenEntityDetail,
  onOpenAddStaff,
  onOpenAddCenter,
  showNewStructureLayer = true,
  visits = [],
  exceptionalRecords = [],
  onRecordFieldVisit,
  onRecordExceptionalPunch,
  onShowToast,
}) => {
  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const hideRegularPunchForCentralAdmin =
    showNewStructureLayer && isCentralSupervisorOnly(currentUser);
  const hideSalaries = isObserver || isWorker;
  const [, setWaSentTick] = useState(0);
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);
  const centerMap = useMemo(() => new Map(centers.map((c) => [c.id, c.name])), [centers]);
  const safeAttendance = useMemo(
    () => sanitizeAttendanceList(attendance, currentUser),
    [attendance, currentUser]
  );

  const ownStaffRecord = useMemo(() => {
    if (!currentUser) return undefined;
    return staff.find(
      (s) =>
        (currentUser.staffId && s.id === currentUser.staffId) ||
        s.name === currentUser.name ||
        (currentUser.phone && s.phone === currentUser.phone)
    );
  }, [staff, currentUser]);

  const [selfFormOpen, setSelfFormOpen] = useState(false);
  const [selfPhone, setSelfPhone] = useState(ownStaffRecord?.phone || '');
  const [selfWhatsapp, setSelfWhatsapp] = useState(ownStaffRecord?.whatsapp || ownStaffRecord?.phone || '');
  const [selfAddress, setSelfAddress] = useState(ownStaffRecord?.address || '');
  const [selfQualification, setSelfQualification] = useState(ownStaffRecord?.qualification || '');
  const [selfBirthDate, setSelfBirthDate] = useState(ownStaffRecord?.birthDate || '');
  const [selfHireDate, setSelfHireDate] = useState(ownStaffRecord?.hireDate || '');
  const [selfBankAccount, setSelfBankAccount] = useState(ownStaffRecord?.bankAccountNumber || '');

  React.useEffect(() => {
    if (ownStaffRecord) {
      setSelfPhone(ownStaffRecord.phone || '');
      setSelfWhatsapp(ownStaffRecord.whatsapp || ownStaffRecord.phone || '');
      setSelfAddress(ownStaffRecord.address || '');
      setSelfQualification(ownStaffRecord.qualification || '');
      setSelfBirthDate(ownStaffRecord.birthDate || '');
      setSelfHireDate(ownStaffRecord.hireDate || '');
      setSelfBankAccount(ownStaffRecord.bankAccountNumber || '');
    }
  }, [ownStaffRecord]);

  const hasMissingSelfFields = Boolean(
    ownStaffRecord &&
      (!ownStaffRecord.address ||
        !ownStaffRecord.qualification ||
        !ownStaffRecord.birthDate ||
        !ownStaffRecord.hireDate ||
        !ownStaffRecord.bankAccountNumber ||
        !ownStaffRecord.whatsapp)
  );
  const canSelfCompleteOwn = Boolean(
    onSelfUpdateOwnProfile &&
      ownStaffRecord &&
      !isObserver &&
      !isWorker &&
      !currentUser?.isBranchAccount
  );

  // Main Display View Mode (Harmonized from user's 9 reference images)
  // 'table' = MTR-HR Daily Attendance Table (Images 2 & 6)
  // 'cards' = Aman Cashier Staff & Permissions & Salaries (Image 1)
  // 'analytics' = Moon ERP 6-month chart & Sessions (Images 3, 4, 5)
  // 'centers' = 5 El Beheira Centers GPS grid (Image 7 & 9 modular grid)
  const [activeViewMode, setActiveViewMode] = useState<
    'table' | 'cards' | 'analytics' | 'centers' | 'totals'
  >('table');

  // Filter States
  const [selectedCenterFilter, setSelectedCenterFilter] = useState<string>('all');
  const [selectedSpecFilter, setSelectedSpecFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [selectedTimeRange, setSelectedTimeRange] = useState<string>('today');
  const [selectedMethodFilter, setSelectedMethodFilter] = useState<string>('all');
  const [selectedChartMetric, setSelectedChartMetric] = useState<'attendance' | 'delays' | 'sessions'>('attendance');
  const [selectedSortOrder, setSelectedSortOrder] = useState<string>('newest');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [kpiModalType, setKpiModalType] = useState<DashboardKpiModalType | null>(null);

  // Inline Add Session form state
  const [showAddSessionForm, setShowAddSessionForm] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionSpecialist, setNewSessionSpecialist] = useState(staff[0]?.name || currentUser?.name || '');
  const [newSessionCenter, setNewSessionCenter] = useState(centers[0]?.name || '');
  const [newSessionCategory, setNewSessionCategory] = useState<string>(SESSION_CATEGORIES[0]);
  const [newSessionDate, setNewSessionDate] = useState(todayStr);
  const [newSessionTime, setNewSessionTime] = useState('10:00 ص');
  const [newSessionCases, setNewSessionCases] = useState('1');
  const [newSessionNotes, setNewSessionNotes] = useState('');

  React.useEffect(() => {
    if (!newSessionSpecialist && staff[0]?.name) {
      setNewSessionSpecialist(staff[0].name);
    }
    if (!newSessionCenter && centers[0]?.name) {
      setNewSessionCenter(centers[0].name);
    }
  }, [staff, centers, newSessionSpecialist, newSessionCenter]);

  // Extract unique specialties from staff
  const availableSpecialties = useMemo(() => {
    const specs = new Set<string>();
    staff.forEach((s) => {
      if (s.spec) {
        if (s.spec.includes('تخاطب') || s.spec.includes('نطق')) specs.add('علاج نطق وتخاطب');
        else if (s.spec.includes('مهارات') || s.spec.includes('سلوك')) specs.add('تنمية مهارات وتعديل سلوك');
        else if (s.spec.includes('طبيعي') || s.spec.includes('حركي')) specs.add('علاج طبيعي وتأهيل حركي');
        else if (s.spec.includes('حسي') || s.spec.includes('وظيفي')) specs.add('تكامل حسي وعلاج وظيفي');
        else if (s.spec.includes('إدارة') || s.spec.includes('إشراف')) specs.add('إدارة وإشراف تأهيلي');
        else specs.add(s.spec);
      }
    });
    return Array.from(specs);
  }, [staff]);

  const handleResetFilters = () => {
    setSelectedCenterFilter('all');
    setSelectedSpecFilter('all');
    setSelectedStatusFilter('all');
    setSelectedTimeRange('today');
    setSelectedMethodFilter('all');
    setSelectedChartMetric('attendance');
    setSelectedSortOrder('newest');
    setSearchQuery('');
  };

  const isFiltersActive =
    selectedCenterFilter !== 'all' ||
    selectedSpecFilter !== 'all' ||
    selectedStatusFilter !== 'all' ||
    selectedTimeRange !== 'today' ||
    selectedMethodFilter !== 'all' ||
    searchQuery.trim() !== '';

  // Filtered Staff (Excludes hidden online Developer from regular daily attendance sheets & absence metrics)
  const filteredStaff = useMemo(() => {
    return staff.filter((s) => {
      if (isHiddenOnlineDeveloperStaff(s)) return false;
      if (selectedCenterFilter !== 'all' && s.centerId !== selectedCenterFilter) return false;
      if (selectedSpecFilter !== 'all') {
        const matchesSpec = s.spec.includes(selectedSpecFilter.replace('علاج ', ''));
        if (!matchesSpec) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches = s.name.toLowerCase().includes(q) || s.spec.toLowerCase().includes(q) || (s.code && s.code.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [staff, selectedCenterFilter, selectedSpecFilter, searchQuery]);

  const filteredStaffNames = useMemo(() => new Set(filteredStaff.map((s) => s.name)), [filteredStaff]);

  // Filtered Attendance Records (Official records only — excludes unapproved first-time test punches)
  const filteredAttendance = useMemo(() => {
    return safeAttendance.filter((a) => {
      if (!isOfficialAttendanceRecord(a)) return false;
      if (selectedCenterFilter !== 'all' && a.centerId !== selectedCenterFilter) return false;
      if (filteredStaffNames.size > 0 && !filteredStaffNames.has(a.name)) return false;
      if (selectedMethodFilter !== 'all') {
        if (selectedMethodFilter === 'gps' && a.method !== 'gps') return false;
        if (selectedMethodFilter === 'qr' && a.method !== 'qr') return false;
        if (selectedMethodFilter === 'online' && a.method !== 'online') return false;
      }
      if (selectedTimeRange === 'today' && a.date !== todayStr) return false;
      if (selectedTimeRange === 'week') {
        const diffMs = new Date(todayStr).getTime() - new Date(a.date).getTime();
        const diffDays = diffMs / (1000 * 60 * 60 * 24);
        if (diffDays < 0 || diffDays > 7) return false;
      }
      if (selectedTimeRange === 'month' && !a.date.startsWith(currentMonthStr)) return false;
      return true;
    });
  }, [safeAttendance, selectedCenterFilter, filteredStaffNames, selectedMethodFilter, selectedTimeRange, todayStr, currentMonthStr]);

  // Filtered Permissions
  const filteredPermissions = useMemo(() => {
    return permissions.filter((p) => {
      if (selectedCenterFilter !== 'all' && p.centerId !== selectedCenterFilter) return false;
      if (filteredStaffNames.size > 0 && !filteredStaffNames.has(p.staffName)) return false;
      return true;
    });
  }, [permissions, selectedCenterFilter, filteredStaffNames]);

  // Filtered Sessions (from real Firestore sessions prop)
  const filteredSessions = useMemo(() => {
    return sessions.filter((session) => {
      if (selectedCenterFilter !== 'all') {
        const targetCenterName = centerMap.get(selectedCenterFilter);
        if (
          targetCenterName &&
          session.centerName !== targetCenterName &&
          !session.centerName.includes(targetCenterName.replace('مركز تأهيل ', ''))
        ) {
          return false;
        }
      }
      if (selectedSpecFilter !== 'all' && !session.category.includes(selectedSpecFilter.replace('علاج ', ''))) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          session.title.toLowerCase().includes(q) ||
          session.specialistName.toLowerCase().includes(q) ||
          session.centerName.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [sessions, selectedCenterFilter, selectedSpecFilter, searchQuery, centerMap]);

  // Metrics
  const todayPunches = filteredAttendance.filter((a) => a.date === todayStr && a.type === 'حضور');
  const todayCheckOuts = filteredAttendance.filter((a) => a.date === todayStr && a.type === 'انصراف');
  const presentSpecialistNames = useMemo(() => new Set(todayPunches.map((a) => a.name)), [todayPunches]);
  const checkedOutNames = useMemo(() => new Set(todayCheckOuts.map((a) => a.name)), [todayCheckOuts]);
  const totalSpecialistsInScope = filteredStaff.length;
  const presentCountInScope = presentSpecialistNames.size;
  const delayedTodayCount = useMemo(
    () => new Set(todayPunches.filter((a) => a.delay > 0).map((a) => a.name)).size,
    [todayPunches]
  );
  const unexcusedAbsentStaff = useMemo(() => {
    return filteredStaff.filter((s) => {
      const isPresent = presentSpecialistNames.has(s.name);
      const hasApprovedLeave = filteredPermissions.some(
        (p) => p.staffName === s.name && p.status === 'مقبول'
      );
      return !isPresent && !hasApprovedLeave;
    });
  }, [filteredStaff, presentSpecialistNames, filteredPermissions]);
  const absentCountInScope = Math.max(0, totalSpecialistsInScope - presentCountInScope);
  const calculatedAttendanceRate = totalSpecialistsInScope > 0
    ? Math.round((presentCountInScope / totalSpecialistsInScope) * 100)
    : 0;

  const boundDevicesCount = staff.filter((s) => s.boundDeviceId).length;
  const pendingApprovalsCount = permissions.filter((p) => p.status === 'معلق').length;
  const pendingGpsApprovals = useMemo(
    () => safeAttendance.filter((a) => isOfficialAttendanceRecord(a) && a.managerApprovalStatus === 'pending'),
    [safeAttendance]
  );

  // NEW ADDITION - لا تمسح القديم: Role-aware Sessions Totals (اليوم - الأسبوع - الشهر - السنة)
  const sessionsDashboardData = useMemo(() => {
    const isCentralOrObs = isCentralAdminUser(currentUser) || isObserver;
    const isBranchMgr = currentUser?.role === 'manager' || Boolean(currentUser?.isBranchAccount);
    const activeBranchId =
      selectedCenterFilter !== 'all' ? selectedCenterFilter : currentUser?.centerId;

    const employeeOwn = computeSessionsSummary(safeAttendance, {
      staffId: currentUser?.staffId,
      staffName: currentUser?.name,
      centerId: currentUser?.centerId,
      todayStr,
    });

    const branchTotals = computeSessionsSummary(safeAttendance, {
      centerId: activeBranchId,
      todayStr,
    });

    const branchStaffRows = computeBranchStaffSessionsSummary(
      filteredStaff,
      safeAttendance,
      activeBranchId,
      todayStr
    );

    const allBranches = computeAllBranchesSessionsSummary(centers, safeAttendance, todayStr);

    return {
      isCentralOrObs,
      isBranchMgr,
      activeBranchId,
      employeeOwn,
      branchTotals,
      branchStaffRows,
      allBranches,
    };
  }, [safeAttendance, centers, currentUser, isObserver, selectedCenterFilter, filteredStaff, todayStr]);

  // Delays Map
  const delayMap = useMemo(() => {
    const map = new Map<string, { minutes: number; count: number }>();
    filteredAttendance.forEach((a) => {
      if (a.delay && a.delay > 0) {
        const prev = map.get(a.name) || { minutes: 0, count: 0 };
        map.set(a.name, {
          minutes: prev.minutes + a.delay,
          count: prev.count + 1,
        });
      }
    });
    return map;
  }, [filteredAttendance]);

  // Staff Status List for MTR Table & Cards
  const staffStatusList = useMemo(() => {
    return filteredStaff.filter((s) => {
      const isPresent = presentSpecialistNames.has(s.name);
      const delayInfo = delayMap.get(s.name);
      const hasDelay = delayInfo && delayInfo.minutes > 0;
      const hasPermission = filteredPermissions.some((p) => p.staffName === s.name && p.status === 'مقبول');

      if (selectedStatusFilter === 'present_on_time') return isPresent && !hasDelay;
      if (selectedStatusFilter === 'delayed') return hasDelay;
      if (selectedStatusFilter === 'leaves') return hasPermission;
      if (selectedStatusFilter === 'absent_today') return !isPresent && !hasPermission;
      return true;
    });
  }, [filteredStaff, presentSpecialistNames, delayMap, filteredPermissions, selectedStatusFilter]);

  // Sorted list
  const sortedStaffList = useMemo(() => {
    const list = [...staffStatusList];
    if (selectedSortOrder === 'delays_high') {
      list.sort((a, b) => (delayMap.get(b.name)?.minutes || 0) - (delayMap.get(a.name)?.minutes || 0));
    } else if (selectedSortOrder === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    }
    return list;
  }, [staffStatusList, selectedSortOrder, delayMap]);

  // Real Chart Data computed strictly from Firestore attendance, staff, and sessions
  const monthsData = useMemo(() => {
    /* DISABLED - MOCK DATA
    if (selectedChartMetric === 'delays') {
      return [{ month: 'مايو', rate: 18 }, ...];
    }
    */
    const formatMonthLabel = (ym: string) => {
      const [yStr, mStr] = ym.split('-');
      const y = Number(yStr);
      const m = Number(mStr);
      if (!y || !m) return ym;
      return new Date(y, m - 1, 1).toLocaleDateString('ar-EG', { month: 'long' });
    };

    if (selectedChartMetric === 'sessions') {
      const byMonth = new Map<string, number>();
      filteredSessions.forEach((s) => {
        const ym = (s.date || '').slice(0, 7);
        if (!ym) return;
        byMonth.set(ym, (byMonth.get(ym) || 0) + 1);
      });
      return Array.from(byMonth.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-6)
        .map(([ym, count]) => ({ month: formatMonthLabel(ym), rate: count }));
    }

    const byMonth = new Map<string, { presentPairs: Set<string>; delaySum: number }>();
    filteredAttendance.forEach((a) => {
      const ym = (a.date || '').slice(0, 7);
      if (!ym) return;
      const entry = byMonth.get(ym) || { presentPairs: new Set<string>(), delaySum: 0 };
      if (a.type === 'حضور') {
        entry.presentPairs.add(`${a.date}_${a.name}`);
      }
      entry.delaySum += a.delay || 0;
      byMonth.set(ym, entry);
    });

    const staffDenom = Math.max(1, filteredStaff.length);
    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([ym, info]) => {
        if (selectedChartMetric === 'delays') {
          return { month: formatMonthLabel(ym), rate: info.delaySum };
        }
        const activeDays = new Set(
          filteredAttendance
            .filter((a) => (a.date || '').startsWith(ym) && a.type === 'حضور')
            .map((a) => a.date)
        ).size;
        const expected = Math.max(1, staffDenom * Math.max(1, activeDays));
        const pct = Math.min(100, Math.round((info.presentPairs.size / expected) * 100));
        return { month: formatMonthLabel(ym), rate: pct };
      });
  }, [selectedChartMetric, filteredAttendance, filteredStaff.length, filteredSessions]);

  const topCenterSummary = useMemo(() => {
    if (centers.length === 0 || staff.length === 0) return null;
    let bestName = '';
    let bestRate = -1;
    centers.forEach((c) => {
      const cStaff = staff.filter((s) => s.centerId === c.id);
      if (cStaff.length === 0) return;
      const cPresent = new Set(
        attendance
          .filter((a) => isOfficialAttendanceRecord(a) && a.centerId === c.id && a.date === todayStr && a.type === 'حضور')
          .map((a) => a.name)
      ).size;
      const rate = Math.round((cPresent / cStaff.length) * 100);
      if (rate > bestRate) {
        bestRate = rate;
        bestName = c.name.replace('مركز تأهيل ', '');
      }
    });
    if (!bestName) return null;
    return `${bestName} (${bestRate}%)`;
  }, [centers, staff, attendance, todayStr]);

  const maxRate = useMemo(() => {
    if (monthsData.length === 0) return selectedChartMetric === 'delays' ? 30 : 100;
    const peak = Math.max(...monthsData.map((m) => m.rate));
    if (selectedChartMetric === 'attendance') return 100;
    return Math.max(10, Math.ceil(peak * 1.2));
  }, [monthsData, selectedChartMetric]);
  const minRate = 0;
  const chartWidth = 500;
  const chartHeight = 180;
  const paddingX = 40;
  const paddingY = 30;
  const usableWidth = chartWidth - paddingX * 2;
  const usableHeight = chartHeight - paddingY * 2;

  const points = monthsData.map((item, index) => {
    const x =
      monthsData.length <= 1
        ? chartWidth / 2
        : paddingX + (index / (monthsData.length - 1)) * usableWidth;
    const range = Math.max(1, maxRate - minRate);
    const normalized = (item.rate - minRate) / range;
    const y = chartHeight - paddingY - Math.max(0, Math.min(1, normalized)) * usableHeight;
    return { x, y, month: item.month, rate: item.rate };
  });

  const pathD =
    points.length > 0
      ? points.reduce((acc, curr, index) => {
          if (index === 0) return `M ${curr.x} ${curr.y}`;
          const prev = points[index - 1];
          const cx = (prev.x + curr.x) / 2;
          return `${acc} C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
        }, '')
      : '';

  const areaD =
    points.length > 1
      ? `${pathD} L ${points[points.length - 1].x} ${chartHeight - paddingY} L ${points[0].x} ${chartHeight - paddingY} Z`
      : '';

  return (
    <div className="space-y-6">
      {/* 1. Beheira Centers Header Strip */}
      <div className="bg-gradient-to-r from-[#0F1E3A] via-[#14264C] to-[#0F1E3A] border border-[#1E293B] rounded-3xl p-5 shadow-2xl relative overflow-hidden text-white">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 relative z-10">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E9B44C]"></span>
              <h1 className="text-xl md:text-2xl font-black text-white tracking-wide">
                kadroooon - مراكز تأهيل البحيرة
              </h1>
              <span className="text-[11px] bg-[#E9B44C]/20 text-[#E9B44C] border border-[#E9B44C]/40 px-2.5 py-0.5 rounded-full font-bold">
                نظام الحضور والتقارير الذكي
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة - مراكز شباب (الابعادية - ايتاي البارود - بريم بكوم حماده - رشيد)
            </p>
          </div>

          {/* Moon ERP Style Counter Badges */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setKpiModalType('attendance_rate')}
              className="bg-rose-500/20 text-rose-300 border border-rose-500/40 px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer hover:bg-rose-500/30 transition"
              title="عرض ملخص الانضباط"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>السنة: 2026</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveViewMode('analytics')}
              className="bg-amber-500/20 text-amber-300 border border-amber-500/40 px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer hover:bg-amber-500/30 transition tabular-nums"
              title="الانتقال لقسم الجلسات"
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>الجلسات: {sessions.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setKpiModalType('active_staff')}
              className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer hover:bg-emerald-500/30 transition tabular-nums"
              title="عرض قائمة الأخصائيين"
            >
              <Users className="w-3.5 h-3.5" />
              <span>الأخصائيين: {staff.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setKpiModalType('attendance_rate')}
              className="bg-purple-500/20 text-purple-300 border border-purple-500/40 px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer hover:bg-purple-500/30 transition tabular-nums"
              title="عرض تفصيل نسبة الانضباط"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>الانضباط: {calculatedAttendanceRate}%</span>
            </button>
            <button
              type="button"
              onClick={() => setKpiModalType('active_centers')}
              className="bg-blue-500/20 text-blue-300 border border-blue-500/40 px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer hover:bg-blue-500/30 transition tabular-nums"
              title="عرض قائمة المراكز"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>المراكز: {centers.length}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Real Firestore Empty / Onboarding Banner (Never displays fake numbers) */}
      {(staff.length === 0 || centers.length === 0) && (
        <div className="bg-theme-card border border-theme-accent/40 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-theme-primary">
              لا توجد بيانات بعد في قاعدة بيانات Firestore
            </h3>
            <p className="text-xs text-theme-secondary mt-1">
              ابدأ بإضافة أول فرع وأول موظف أو جلسة — جميع البطاقات والإحصائيات تعرض البيانات الحقيقية من Firestore فقط.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenAddCenter && (
              <button
                type="button"
                onClick={onOpenAddCenter}
                className="liquid-btn bg-theme-accent text-theme-accent-contrast px-4 py-2 rounded-2xl text-xs font-black cursor-pointer"
              >
                + إضافة أول فرع
              </button>
            )}
            {onOpenAddStaff && (
              <button
                type="button"
                onClick={onOpenAddStaff}
                className="liquid-btn bg-theme-sub border border-theme-main hover:border-theme-accent text-theme-primary px-4 py-2 rounded-2xl text-xs font-black cursor-pointer"
              >
                + إضافة أول موظف
              </button>
            )}
          </div>
        </div>
      )}

      {/* NEW ADDITION - لا تمسح القديم: Central Admin Field Visits + Secret Isolated Abadeya Director Panel */}
      {showNewStructureLayer && currentUser && onRecordFieldVisit && onRecordExceptionalPunch && (
        <CentralVisitsAndSecretLayer
          currentUser={currentUser}
          centers={centers}
          visits={visits}
          exceptionalRecords={exceptionalRecords}
          onRecordFieldVisit={onRecordFieldVisit}
          onRecordExceptionalPunch={onRecordExceptionalPunch}
          onShowToast={onShowToast}
        />
      )}

      {/* 2. Top 4 Metric Cards (Design Reference: Images 2 & 6 - MTR-HR) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: الموظفون النشطون */}
        <button
          type="button"
          onClick={() => setKpiModalType('active_staff')}
          className="text-right bg-theme-card border border-theme-main hover:border-theme-accent rounded-3xl p-5 shadow-xl flex items-center justify-between transition hover:-translate-y-1 cursor-pointer tabular-nums"
          title="اضغط لعرض قائمة الموظفين النشطين"
        >
          <div>
            <p className="text-xs font-bold text-theme-secondary mb-1">الموظفون والأخصائيون النشطون</p>
            <h3 className="text-3xl font-black text-theme-primary tracking-tight">
              {totalSpecialistsInScope}
            </h3>
            <span className="text-[11px] font-bold text-emerald-500 flex items-center gap-1 mt-1">
              <span>{presentCountInScope} حاضرون اليوم في النطاق</span>
            </span>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-theme-accent-light border border-theme-accent/40 flex items-center justify-center text-theme-accent shadow-md shrink-0">
            <Users className="w-7 h-7" />
          </div>
        </button>

        {/* Card 2: الفروع والمراكز الظاهرة */}
        <button
          type="button"
          onClick={() => setKpiModalType('active_centers')}
          className="text-right bg-theme-card border border-theme-main hover:border-blue-500/60 rounded-3xl p-5 shadow-xl flex items-center justify-between transition hover:-translate-y-1 cursor-pointer tabular-nums"
          title="اضغط لعرض تفاصيل الفروع والمراكز"
        >
          <div>
            <p className="text-xs font-bold text-theme-secondary mb-1">الفروع والمراكز الظاهرة</p>
            <h3 className="text-3xl font-black text-theme-primary tracking-tight">
              {selectedCenterFilter === 'all' ? centers.length : centers.length > 0 ? 1 : 0}
            </h3>
            <span className="text-[11px] font-bold text-blue-500 flex items-center gap-1 mt-1">
              <span>نطاق جغرافي GPS 100م</span>
            </span>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-blue-500/15 border border-blue-500/40 flex items-center justify-center text-blue-500 shadow-md shrink-0">
            <Compass className="w-7 h-7" />
          </div>
        </button>

        {/* Card 3: أجهزة البصمة والربط الموثقة */}
        <button
          type="button"
          onClick={() => setKpiModalType('bound_devices')}
          className="text-right bg-theme-card border border-theme-main hover:border-purple-500/60 rounded-3xl p-5 shadow-xl flex items-center justify-between transition hover:-translate-y-1 cursor-pointer tabular-nums"
          title="اضغط لعرض الأجهزة المقترنة"
        >
          <div>
            <p className="text-xs font-bold text-theme-secondary mb-1">أجهزة البصمة والربط الرقمي</p>
            <h3 className="text-3xl font-black text-theme-primary tracking-tight">
              {boundDevicesCount}
            </h3>
            <span className="text-[11px] font-bold text-purple-500 flex items-center gap-1 mt-1">
              <span>أجهزة مقترنة + QR 30 ثانية</span>
            </span>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-purple-500/15 border border-purple-500/40 flex items-center justify-center text-purple-500 shadow-md shrink-0">
            <Smartphone className="w-7 h-7" />
          </div>
        </button>

        {/* Card 4: طلبات بانتظار الاعتماد */}
        <button
          type="button"
          onClick={() => setKpiModalType('pending_approvals')}
          className="text-right bg-theme-card border border-theme-main hover:border-amber-500/60 rounded-3xl p-5 shadow-xl flex items-center justify-between transition hover:-translate-y-1 cursor-pointer tabular-nums"
          title="اضغط لعرض الطلبات بانتظار الاعتماد"
        >
          <div>
            <p className="text-xs font-bold text-theme-secondary mb-1">طلبات بانتظار الاعتماد</p>
            <h3 className="text-3xl font-black text-theme-primary tracking-tight">
              {pendingApprovalsCount + pendingGpsApprovals.length}
            </h3>
            <span className="text-[11px] font-bold text-amber-500 flex items-center gap-1 mt-1">
              <span>استئذانات وموافقات GPS خارج النطاق</span>
            </span>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-500 shadow-md shrink-0">
            <FileCheck2 className="w-7 h-7" />
          </div>
        </button>
      </div>

      {/* Self-Service Missing Profile Completion Card (Specialist / Manager own profile only) */}
      {canSelfCompleteOwn && ownStaffRecord && (
        <div className="bg-theme-card border border-emerald-500/40 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-black text-emerald-400">
                استكمال بياناتي الناقصة ({ownStaffRecord.name})
              </h3>
              <p className="text-[11px] text-theme-secondary">
                {hasMissingSelfFields
                  ? 'يوجد حقول ناقصة في ملفك الشخصي — يمكنك استكمال بيانات التواصل والمؤهل والحساب البنكي بنفسك.'
                  : 'بياناتك الأساسية مكتملة ويمكنك تحديث بيانات التواصل والحساب البنكي.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelfFormOpen((v) => !v)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
            >
              {selfFormOpen ? 'إغلاق النموذج' : 'استكمال بياناتي الناقصة'}
            </button>
          </div>

          {selfFormOpen && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-theme-main text-xs">
              <div>
                <label className="text-theme-muted font-bold block mb-1">رقم الموبايل:</label>
                <input
                  type="text"
                  dir="ltr"
                  value={selfPhone}
                  onChange={(e) => setSelfPhone(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                />
              </div>
              <div>
                <label className="text-theme-muted font-bold block mb-1">واتساب:</label>
                <input
                  type="text"
                  dir="ltr"
                  value={selfWhatsapp}
                  onChange={(e) => setSelfWhatsapp(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                />
              </div>
              <div>
                <label className="text-theme-muted font-bold block mb-1">رقم الحساب البنكي:</label>
                <input
                  type="text"
                  dir="ltr"
                  value={selfBankAccount}
                  onChange={(e) => setSelfBankAccount(e.target.value)}
                  placeholder="أدخل رقم الحساب البنكي"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                />
              </div>
              <div>
                <label className="text-theme-muted font-bold block mb-1">المؤهل الدراسي:</label>
                <input
                  type="text"
                  value={selfQualification}
                  onChange={(e) => setSelfQualification(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl"
                />
              </div>
              <div>
                <label className="text-theme-muted font-bold block mb-1">تاريخ الميلاد:</label>
                <input
                  type="date"
                  value={selfBirthDate}
                  onChange={(e) => setSelfBirthDate(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl"
                />
              </div>
              <div>
                <label className="text-theme-muted font-bold block mb-1">تاريخ التعيين:</label>
                <input
                  type="date"
                  value={selfHireDate}
                  onChange={(e) => setSelfHireDate(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="text-theme-muted font-bold block mb-1">العنوان التفصيلي:</label>
                <input
                  type="text"
                  value={selfAddress}
                  onChange={(e) => setSelfAddress(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onSelfUpdateOwnProfile?.(ownStaffRecord.id, {
                      phone: selfPhone.trim() || ownStaffRecord.phone,
                      whatsapp: selfWhatsapp.trim() || selfPhone.trim() || ownStaffRecord.phone,
                      address: selfAddress.trim(),
                      qualification: selfQualification.trim(),
                      birthDate: selfBirthDate,
                      hireDate: selfHireDate,
                      bankAccountNumber: selfBankAccount.trim() || undefined,
                    });
                    setSelfFormOpen(false);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs cursor-pointer"
                >
                  حفظ بياناتي المستكملة ✓
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Branch Dashboard Strip & Smart Alerts (حساب الفرع / المدير / المدير العام / متابع قراءة فقط) */}
      {(currentUser?.role === 'admin' || currentUser?.role === 'manager' || currentUser?.isBranchAccount || isObserver) && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-theme-main pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-theme-accent" />
              <div>
                <h3 className="text-sm sm:text-base font-black text-theme-primary">
                  {currentUser?.isBranchAccount
                    ? `داشبورد حساب الفرع: ${centerMap.get(currentUser.centerId || '') || currentUser.centerId}`
                    : 'مؤشرات الحضور الفورية والتنبيهات الذكية للفروع'}
                </h3>
                <p className="text-[11px] text-theme-muted">
                  ملخص اليوم ({todayStr}): الحاضرون • الغائبون • المتأخرون • المنصرفون • نسبة الحضور
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentUser?.centerId && (
                <button
                  type="button"
                  onClick={() => onOpenCenterProfile(currentUser.centerId!)}
                  className="bg-theme-sub hover:border-theme-accent border border-theme-main text-theme-primary px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  تفاصيل و QR الفرع
                </button>
              )}
              {onPreview10AmReport && (
                <button
                  type="button"
                  onClick={() => {
                    const targetCid =
                      selectedCenterFilter !== 'all'
                        ? selectedCenterFilter
                        : currentUser?.centerId || centers[0]?.id;
                    if (targetCid) onPreview10AmReport(targetCid);
                  }}
                  disabled={centers.length === 0 && !currentUser?.centerId}
                  className="bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>تقرير 10 ص (معاينة وإرسال)</span>
                </button>
              )}
              {onPreview3PmReport && (
                <button
                  type="button"
                  onClick={() => {
                    const targetCid =
                      selectedCenterFilter !== 'all'
                        ? selectedCenterFilter
                        : currentUser?.centerId || centers[0]?.id;
                    if (targetCid) onPreview3PmReport(targetCid);
                  }}
                  disabled={centers.length === 0 && !currentUser?.centerId}
                  className="bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/40 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>تقرير 3 م (معاينة وإرسال)</span>
                </button>
              )}
              {onTriggerBranchEveningReport && (
                <button
                  type="button"
                  onClick={() => {
                    const targetCid =
                      selectedCenterFilter !== 'all'
                        ? selectedCenterFilter
                        : currentUser?.centerId || centers[0]?.id;
                    if (targetCid) onTriggerBranchEveningReport(targetCid);
                  }}
                  disabled={centers.length === 0 && !currentUser?.centerId}
                  className="liquid-btn bg-theme-accent hover:opacity-90 text-theme-accent-contrast px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow disabled:opacity-40"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>تقرير 8 مساءً للفرع (PDF + واتساب)</span>
                </button>
              )}
            </div>
          </div>

          {/* 5 Branch Day KPI Interactive Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center text-xs tabular-nums">
            <button
              type="button"
              onClick={() => setKpiModalType('present_today')}
              className="p-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 hover:border-emerald-400 transition cursor-pointer"
              title="اضغط لعرض الحاضرين اليوم"
            >
              <span className="text-emerald-400 text-[11px] font-bold block">الحاضرون اليوم</span>
              <strong className="text-xl font-black text-emerald-400">{presentCountInScope}</strong>
            </button>
            <button
              type="button"
              onClick={() => setKpiModalType('absent_today')}
              className="p-3 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 hover:border-rose-400 transition cursor-pointer"
              title="اضغط لعرض الغائبين اليوم والأسباب"
            >
              <span className="text-rose-400 text-[11px] font-bold block">الغائبون اليوم</span>
              <strong className="text-xl font-black text-rose-400">{absentCountInScope}</strong>
            </button>
            <button
              type="button"
              onClick={() => setKpiModalType('late_today')}
              className="p-3 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 hover:border-amber-400 transition cursor-pointer"
              title="اضغط لعرض المتأخرين اليوم"
            >
              <span className="text-amber-400 text-[11px] font-bold block">المتأخرون</span>
              <strong className="text-xl font-black text-amber-400">{delayedTodayCount}</strong>
            </button>
            <button
              type="button"
              onClick={() => setKpiModalType('checked_out_today')}
              className="p-3 rounded-2xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 hover:border-blue-400 transition cursor-pointer"
              title="اضغط لعرض المنصرفين اليوم"
            >
              <span className="text-blue-400 text-[11px] font-bold block">المنصرفون</span>
              <strong className="text-xl font-black text-blue-400">{checkedOutNames.size}</strong>
            </button>
            <button
              type="button"
              onClick={() => setKpiModalType('attendance_rate')}
              className="p-3 rounded-2xl bg-theme-accent-light hover:opacity-90 border border-theme-accent/40 col-span-2 sm:col-span-1 transition cursor-pointer"
              title="اضغط لعرض تفصيل نسبة الحضور"
            >
              <span className="text-theme-accent text-[11px] font-bold block">نسبة الحضور</span>
              <strong className="text-xl font-black text-theme-accent">{calculatedAttendanceRate}%</strong>
            </button>
          </div>

          {/* Out-of-range GPS Manager Approval Queue (hidden for read-only observer) */}
          {!isObserver && pendingGpsApprovals.length > 0 && onApproveOutOfRange && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/40 space-y-2">
              <h4 className="text-xs font-black text-amber-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>طلبات تسجيل حضور خارج نطاق 100م بانتظار موافقة مدير الفرع ({pendingGpsApprovals.length})</span>
              </h4>
              <div className="space-y-1.5">
                {pendingGpsApprovals.map((rec) => (
                  <div
                    key={rec.id}
                    onClick={() => onOpenEntityDetail?.({ kind: 'attendance', data: rec })}
                    className="p-2.5 rounded-xl bg-theme-sub border border-theme-main hover:border-theme-accent flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer transition"
                    title="اضغط لعرض وتعديل تفاصيل السجل"
                  >
                    <div>
                      <strong className="text-theme-primary">{rec.name}</strong>{' '}
                      <span className="text-rose-400 font-bold">
                        (المسافة: {rec.distanceMeters || 0} متر • {rec.timeWithSeconds || rec.time})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onApproveOutOfRange(rec.id, true)}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-black text-[11px] cursor-pointer"
                      >
                        ✅ موافقة مدير الفرع
                      </button>
                      <button
                        type="button"
                        onClick={() => onApproveOutOfRange(rec.id, false)}
                        className="px-3 py-1 rounded-lg bg-rose-600 text-white font-black text-[11px] cursor-pointer"
                      >
                        ❌ رفض
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Unexcused Absence & Delay Notifications + WhatsApp Actions */}
          {(notifications.filter((n) => !n.isRead).length > 0 || unexcusedAbsentStaff.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
              {notifications.filter((n) => !n.isRead).length > 0 && (
                <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-theme-accent flex items-center gap-1.5">
                      <Bell className="w-4 h-4" />
                      <span>تنبيهات التأخير والتقارير ({notifications.filter((n) => !n.isRead).length})</span>
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {notifications
                      .filter((n) => !n.isRead)
                      .slice(0, 6)
                      .map((n) => {
                        const alertKeyId = n.staffName || n.id;
                        const alertKind = n.category === 'late_alert' ? 'late' : 'report_10am';
                        const alreadySentToday = wasAlertSentToday(alertKeyId, todayStr, alertKind);
                        return (
                          <div
                            key={n.id}
                            onClick={() => onOpenEntityDetail?.({ kind: 'notification', data: n })}
                            className="p-2 rounded-xl bg-theme-card border border-theme-main hover:border-theme-accent flex items-center justify-between gap-2 cursor-pointer transition"
                            title="اضغط لعرض تفاصيل التنبيه"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <strong className="text-theme-primary truncate">{n.title}</strong>
                                {(n.category === 'sync_test_complete' || n.isSyncSuccess) && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-[10px]">
                                    {n.syncBadgeText || 'تمت المزامنة ✅'}
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-theme-secondary block">{n.message}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                              {n.phone &&
                                (alreadySentToday ? (
                                  <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-[10px]">
                                    ✓ تم الإرسال اليوم
                                  </span>
                                ) : (
                                  <a
                                    href={normalizeEgyptWhatsAppUrl(n.phone, n.message)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => {
                                      markAlertSentToday(
                                        alertKeyId,
                                        todayStr,
                                        alertKind,
                                        n.staffName || n.title
                                      );
                                      setWaSentTick((v) => v + 1);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] flex items-center gap-1"
                                  >
                                    <MessageSquare className="w-3 h-3" />
                                    <span>واتساب</span>
                                  </a>
                                ))}
                              {onMarkNotificationRead && (
                                <button
                                  type="button"
                                  onClick={() => onMarkNotificationRead(n.id)}
                                  className="px-2 py-1 rounded-lg bg-theme-sub border border-theme-main text-theme-muted text-[10px] cursor-pointer"
                                >
                                  تم
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {(isCentralAdminUser(currentUser) ||
                currentUser?.role === 'manager' ||
                Boolean(currentUser?.isBranchAccount)) &&
                unexcusedAbsentStaff.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-rose-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      <span>تنبيه الغياب بدون إذن اليوم ({unexcusedAbsentStaff.length} موظف)</span>
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {unexcusedAbsentStaff.slice(0, 6).map((s) => {
                      const branch = centers.find((c) => c.id === s.centerId);
                      const mgrPhone = branch?.whatsapp || branch?.managerPhone || branch?.phone || '';
                      const msgText = buildAbsenceWhatsAppMessage(
                        s.name,
                        branch?.name || s.centerId
                      );
                      const alreadySentToday = wasAlertSentToday(s.id, todayStr, 'absence');
                      return (
                        <div
                          key={s.id}
                          className="p-2 rounded-xl bg-theme-card border border-theme-main flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenStaffProfile(s.id)}
                            className="font-bold text-theme-primary hover:text-theme-accent text-right truncate cursor-pointer"
                          >
                            {s.name} ({branch?.name.replace('مركز تأهيل ', '') || s.centerId})
                          </button>
                          {mgrPhone &&
                            (alreadySentToday ? (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-[10px] shrink-0">
                                ✓ تم إبلاغ المدير اليوم
                              </span>
                            ) : (
                              <a
                                href={normalizeEgyptWhatsAppUrl(mgrPhone, msgText)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => {
                                  markAlertSentToday(s.id, todayStr, 'absence', s.name);
                                  setWaSentTick((v) => v + 1);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 font-bold text-[10px] shrink-0"
                              >
                                إبلاغ مدير الفرع واتساب
                              </a>
                            ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* NEW ADDITION - لا تمسح القديم: Daily Sessions Totals Dashboard (Employee / Branch Manager / Central Admin) */}
      <div className="bg-theme-card border border-theme-accent/30 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-theme-main pb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-theme-accent/15 text-theme-accent flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-theme-primary">
                {sessionsDashboardData.isCentralOrObs
                  ? 'إجمالي عدد الجلسات اليومي — كل فرع لوحده وكل الفروع معاً'
                  : sessionsDashboardData.isBranchMgr
                  ? `إجمالي عدد جلسات الفرع (${
                      centerMap.get(sessionsDashboardData.activeBranchId || '') ||
                      sessionsDashboardData.activeBranchId ||
                      'الفرع'
                    })`
                  : 'إحصائيات جلساتي المسجلة عند الانصراف'}
              </h2>
              <p className="text-[11px] text-theme-secondary">
                مجمع تلقائياً من سجلات الانصراف الرسمية (اليوم • الأسبوع • الشهر • السنة) — يستبعد سجلات التيست التجريبية غير المعتمدة
              </p>
            </div>
          </div>
        </div>

        {/* Summary 4 Period Cards */}
        {(() => {
          const activeTotals = sessionsDashboardData.isCentralOrObs
            ? sessionsDashboardData.allBranches.total
            : sessionsDashboardData.isBranchMgr
            ? sessionsDashboardData.branchTotals
            : sessionsDashboardData.employeeOwn;

          return (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
                <span className="text-[11px] font-bold text-emerald-400 block">جلسات اليوم</span>
                <strong className="text-xl font-black text-theme-primary">{activeTotals.today}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/30">
                <span className="text-[11px] font-bold text-blue-400 block">جلسات الأسبوع</span>
                <strong className="text-xl font-black text-theme-primary">{activeTotals.week}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30">
                <span className="text-[11px] font-bold text-amber-400 block">جلسات الشهر</span>
                <strong className="text-xl font-black text-theme-primary">{activeTotals.month}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/30">
                <span className="text-[11px] font-bold text-purple-400 block">جلسات السنة</span>
                <strong className="text-xl font-black text-theme-primary">{activeTotals.year}</strong>
              </div>
            </div>
          );
        })()}

        {/* Central Admin: All 4 Branches Individual Breakdown + Combined Row */}
        {sessionsDashboardData.isCentralOrObs && (
          <div className="overflow-x-auto rounded-2xl border border-theme-main bg-theme-sub">
            <table className="w-full text-right text-xs">
              <thead className="bg-theme-card border-b border-theme-main text-theme-secondary font-bold">
                <tr>
                  <th className="p-3">الفرع</th>
                  <th className="p-3 text-center">جلسات اليوم</th>
                  <th className="p-3 text-center">جلسات الأسبوع</th>
                  <th className="p-3 text-center">جلسات الشهر</th>
                  <th className="p-3 text-center">جلسات السنة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-main">
                {sessionsDashboardData.allBranches.branches.map((b) => (
                  <tr key={b.centerId} className="hover:bg-theme-card/50 transition">
                    <td className="p-3 font-bold text-theme-primary">{b.centerName}</td>
                    <td className="p-3 text-center font-black text-emerald-400">{b.today}</td>
                    <td className="p-3 text-center font-black text-blue-400">{b.week}</td>
                    <td className="p-3 text-center font-black text-amber-400">{b.month}</td>
                    <td className="p-3 text-center font-black text-purple-400">{b.year}</td>
                  </tr>
                ))}
                <tr className="bg-theme-accent-light font-black border-t-2 border-theme-accent/40">
                  <td className="p-3 text-theme-accent">إجمالي كل الفروع معاً</td>
                  <td className="p-3 text-center text-theme-primary">{sessionsDashboardData.allBranches.total.today}</td>
                  <td className="p-3 text-center text-theme-primary">{sessionsDashboardData.allBranches.total.week}</td>
                  <td className="p-3 text-center text-theme-primary">{sessionsDashboardData.allBranches.total.month}</td>
                  <td className="p-3 text-center text-theme-primary">{sessionsDashboardData.allBranches.total.year}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Branch Manager OR Central Admin filtered branch: Staff Breakdown */}
        {(sessionsDashboardData.isBranchMgr || (sessionsDashboardData.isCentralOrObs && selectedCenterFilter !== 'all')) &&
          sessionsDashboardData.branchStaffRows.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-theme-main bg-theme-sub">
              <table className="w-full text-right text-xs">
                <thead className="bg-theme-card border-b border-theme-main text-theme-secondary font-bold">
                  <tr>
                    <th className="p-2.5">الأخصائي / الموظف</th>
                    <th className="p-2.5 text-center">اليوم</th>
                    <th className="p-2.5 text-center">الأسبوع</th>
                    <th className="p-2.5 text-center">الشهر</th>
                    <th className="p-2.5 text-center">السنة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-main">
                  {sessionsDashboardData.branchStaffRows.map((row) => (
                    <tr key={row.staffId} className="hover:bg-theme-card/50">
                      <td className="p-2.5 font-bold text-theme-primary">{row.staffName}</td>
                      <td className="p-2.5 text-center font-bold text-emerald-400">{row.today}</td>
                      <td className="p-2.5 text-center font-bold text-blue-400">{row.week}</td>
                      <td className="p-2.5 text-center font-bold text-amber-400">{row.month}</td>
                      <td className="p-2.5 text-center font-bold text-purple-400">{row.year}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

      {/* 3. Dropdown Controls & Filter Toolbar */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-theme-main pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-theme-accent" />
            <div>
              <h2 className="text-base font-black text-theme-primary">
                شريط التحكم والتصفية بالقوائم المنسدلة
              </h2>
              <p className="text-xs text-theme-secondary mt-0.5">
                تصفية وعرض بيانات الحضور، الجلسات، ونطاق المراكز الأربعة بالبحيرة
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
            {/* Instant Smart Quick Tabs (اليوم · الأسبوع · الشهر · كل الفروع) */}
            <div className="flex items-center gap-1 bg-theme-sub p-1 rounded-xl border border-theme-main text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setSelectedTimeRange('today')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  selectedTimeRange === 'today' ? 'bg-theme-accent text-theme-accent-contrast font-black' : 'text-theme-secondary hover:text-theme-primary'
                }`}
              >
                اليوم
              </button>
              <button
                type="button"
                onClick={() => setSelectedTimeRange('week')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  selectedTimeRange === 'week' ? 'bg-theme-accent text-theme-accent-contrast font-black' : 'text-theme-secondary hover:text-theme-primary'
                }`}
              >
                الأسبوع
              </button>
              <button
                type="button"
                onClick={() => setSelectedTimeRange('month')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  selectedTimeRange === 'month' ? 'bg-theme-accent text-theme-accent-contrast font-black' : 'text-theme-secondary hover:text-theme-primary'
                }`}
              >
                الشهر
              </button>
              <button
                type="button"
                onClick={() => setSelectedCenterFilter('all')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  selectedCenterFilter === 'all' ? 'bg-emerald-500/20 text-emerald-400 font-black border border-emerald-500/30' : 'text-theme-secondary hover:text-theme-primary'
                }`}
              >
                كل الفروع
              </button>
            </div>

            {isFiltersActive && (
              <button
                onClick={handleResetFilters}
                className="bg-rose-500/15 hover:bg-rose-500 text-rose-500 hover:text-white border border-rose-500/30 text-xs font-bold px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5"
                title="إلغاء كل الفلاتر"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إلغاء الفلاتر</span>
              </button>
            )}
            <span className="text-xs bg-theme-accent-light text-theme-accent font-bold px-3 py-1.5 rounded-xl border border-theme-accent/30">
              المطابق: {totalSpecialistsInScope} فرد
            </span>
          </div>
        </div>

        {/* 6 Dropdowns Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          {/* Dropdown 1: المراكز */}
          <div>
            <label className="text-[11px] font-bold text-theme-secondary block mb-1">
              المركز / الفرع:
            </label>
            <select
              value={selectedCenterFilter}
              onChange={(e) => setSelectedCenterFilter(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-2.5 rounded-xl focus:outline-none focus:border-theme-accent"
            >
              <option value="all">كافة مراكز البحيرة الـ 4</option>
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
          </div>

          {/* Dropdown 2: التخصص */}
          <div>
            <label className="text-[11px] font-bold text-theme-secondary block mb-1">
              التخصص التأهيلي:
            </label>
            <select
              value={selectedSpecFilter}
              onChange={(e) => setSelectedSpecFilter(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-2.5 rounded-xl focus:outline-none focus:border-theme-accent"
            >
              <option value="all">كافة التخصصات التأهيلية</option>
              {availableSpecialties.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>

          {/* Dropdown 3: حالة الحضور */}
          <div>
            <label className="text-[11px] font-bold text-theme-secondary block mb-1">
              حالة الحضور اليوم:
            </label>
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-2.5 rounded-xl focus:outline-none focus:border-theme-accent"
            >
              <option value="all">جميع الحالات</option>
              <option value="present_on_time">حاضر في الموعد</option>
              <option value="delayed">مسجل بتأخير</option>
              <option value="leaves">استئذان / إجازة رسمية</option>
              <option value="absent_today">لم يسجل بعد اليوم</option>
            </select>
          </div>

          {/* Dropdown 4: النطاق الزمني */}
          <div>
            <label className="text-[11px] font-bold text-theme-secondary block mb-1">
              الفترة الزمنية:
            </label>
            <select
              value={selectedTimeRange}
              onChange={(e) => setSelectedTimeRange(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-2.5 rounded-xl focus:outline-none focus:border-theme-accent"
            >
              <option value="today">اليوم الحالي</option>
              <option value="week">الأسبوع الحالي (آخر 7 أيام)</option>
              <option value="month">الشهر الحالي</option>
              <option value="all_time">كافة السجلات التاريخية</option>
            </select>
          </div>

          {/* Dropdown 5: طريقة التوثيق */}
          <div>
            <label className="text-[11px] font-bold text-theme-secondary block mb-1">
              طريقة التوثيق:
            </label>
            <select
              value={selectedMethodFilter}
              onChange={(e) => setSelectedMethodFilter(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-2.5 rounded-xl focus:outline-none focus:border-theme-accent"
            >
              <option value="all">كافة الوسائل</option>
              <option value="gps">GPS المباشر (100م)</option>
              <option value="qr">باركود المركز (QR 30ث)</option>
              <option value="online">تسجيل إلكتروني مباشر</option>
            </select>
          </div>

          {/* Dropdown 6: مقياس المخطط */}
          <div>
            <label className="text-[11px] font-bold text-theme-secondary block mb-1">
              مؤشر المخطط:
            </label>
            <select
              value={selectedChartMetric}
              onChange={(e) => setSelectedChartMetric(e.target.value as any)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-2.5 rounded-xl focus:outline-none focus:border-theme-accent"
            >
              <option value="attendance">نسبة الحضور والانضباط %</option>
              <option value="delays">دقائق التأخير الشهرية</option>
              <option value="sessions">الجلسات التأهيلية المنفذة</option>
            </select>
          </div>
        </div>

        {/* Search & Quick Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-theme-muted absolute right-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو الهاتف أو كود الأخصائي (SP-2001)..."
              className="w-full bg-theme-sub border border-theme-main text-theme-primary pr-9 pl-3 py-2 rounded-xl text-xs focus:outline-none focus:border-theme-accent"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto text-[11px] font-bold">
            {centers.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCenterFilter(selectedCenterFilter === c.id ? 'all' : c.id)}
                className={`px-3 py-2 rounded-xl border transition cursor-pointer whitespace-nowrap ${
                  selectedCenterFilter === c.id
                    ? 'bg-theme-accent border-theme-accent text-theme-accent-contrast font-black'
                    : 'bg-theme-sub border-theme-main text-theme-secondary hover:text-theme-primary'
                }`}
              >
                {c.name.replace('مركز تأهيل ', '')}
              </button>
            ))}
            <button
              onClick={() => setSelectedStatusFilter('delayed')}
              className={`px-3 py-2 rounded-xl border transition cursor-pointer whitespace-nowrap ${
                selectedStatusFilter === 'delayed'
                  ? 'bg-theme-accent border-theme-accent text-theme-accent-contrast font-black'
                  : 'bg-theme-sub border-theme-main text-theme-secondary hover:text-theme-primary'
              }`}
            >
              المتأخرون
            </button>
            <button
              onClick={() => setSelectedMethodFilter('gps')}
              className={`px-3 py-2 rounded-xl border transition cursor-pointer whitespace-nowrap ${
                selectedMethodFilter === 'gps'
                  ? 'bg-theme-accent border-theme-accent text-theme-accent-contrast font-black'
                  : 'bg-theme-sub border-theme-main text-theme-secondary hover:text-theme-primary'
              }`}
            >
              نطاق GPS 100م
            </button>
          </div>
        </div>
      </div>

      {/* 4. Harmonized Visual Mode Tabs (Design Synthesis from User's 9 Reference Images) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-theme-main">
        <button
          onClick={() => setActiveViewMode('table')}
          className={`liquid-btn flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
            activeViewMode === 'table'
              ? 'bg-theme-accent text-theme-accent-contrast shadow-lg'
              : 'bg-theme-card text-theme-secondary hover:text-theme-primary border border-theme-main'
          }`}
        >
          <TableProperties className="w-4 h-4" />
          <span>جدول الحضور اليومي الشامل (MTR-HR)</span>
        </button>

        <button
          onClick={() => setActiveViewMode('cards')}
          className={`liquid-btn flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
            activeViewMode === 'cards'
              ? 'bg-theme-accent text-theme-accent-contrast shadow-lg'
              : 'bg-theme-card text-theme-secondary hover:text-theme-primary border border-theme-main'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>{hideSalaries ? 'صلاحيات وبيانات الكادر' : 'صلاحيات ورواتب الكادر (نمط أمان كاشير)'}</span>
        </button>

        <button
          onClick={() => setActiveViewMode('analytics')}
          className={`liquid-btn flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
            activeViewMode === 'analytics'
              ? 'bg-theme-accent text-theme-accent-contrast shadow-lg'
              : 'bg-theme-card text-theme-secondary hover:text-theme-primary border border-theme-main'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>المخطط الإحصائي والجلسات (Moon ERP)</span>
        </button>

        <button
          onClick={() => setActiveViewMode('centers')}
          className={`liquid-btn flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
            activeViewMode === 'centers'
              ? 'bg-theme-accent text-theme-accent-contrast shadow-lg'
              : 'bg-theme-card text-theme-secondary hover:text-theme-primary border border-theme-main'
          }`}
        >
          <MapPin className="w-4 h-4" />
          <span>مراكز تأهيل البحيرة (GPS 100م)</span>
        </button>

        <button
          onClick={() => setActiveViewMode('totals')}
          className={`liquid-btn flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
            activeViewMode === 'totals'
              ? 'bg-theme-accent text-theme-accent-contrast shadow-lg'
              : 'bg-theme-card text-theme-secondary hover:text-theme-primary border border-theme-main'
          }`}
        >
          <CalendarRange className="w-4 h-4" />
          <span>إجماليات الكادر (أسبوع • شهر • سنة)</span>
        </button>
      </div>

      {/* 5. View Mode 1: MTR-HR Daily Attendance Table (Images 2 & 6) */}
      {activeViewMode === 'table' && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-2xl space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-theme-main pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-theme-accent"></span>
                <h3 className="text-lg font-black text-theme-primary">
                  الحضور اليوم ({todayStr})
                </h3>
                <span className="text-[10px] bg-emerald-500/15 text-emerald-400 font-bold px-2.5 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  <span>مزامنة نشطة 🟢</span>
                </span>
              </div>
              <p className="text-xs text-theme-secondary mt-0.5">
                متابعة سريعة للحضور وبيانات الفرع والدوام المسموح لك به • نظام ربط البصمات المباشر
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleResetFilters()}
                className="bg-theme-sub hover:opacity-85 text-theme-primary border border-theme-main text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-theme-accent" />
                <span>تحديث فوري</span>
              </button>
              <button
                onClick={onQuickPunch}
                className="liquid-btn bg-theme-accent text-theme-accent-contrast hover:opacity-90 font-black text-xs px-4 py-2 rounded-xl transition shadow-md cursor-pointer flex items-center gap-1.5 min-h-[44px]"
              >
                {hideRegularPunchForCentralAdmin ? (
                  <>
                    <Compass className="w-3.5 h-3.5" />
                    <span>تسجيل زيارة ميدانية</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>فتح سجل الحضور والانصراف</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* MTR-HR Daily Table View */}
          <div className="overflow-x-auto rounded-2xl border border-theme-main">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-theme-sub/90 border-b border-theme-main text-theme-secondary font-bold">
                  <th className="p-3 text-center">الكود</th>
                  <th className="p-3">الموظف / الأخصائي</th>
                  <th className="p-3">الفرع / المركز</th>
                  <th className="p-3">الشفت والدوام</th>
                  <th className="p-3 text-center">Check-in</th>
                  <th className="p-3 text-center">Check-out</th>
                  <th className="p-3 text-center">التأخير</th>
                  <th className="p-3 text-center">الخروج المبكر</th>
                  <th className="p-3 text-center">الحالة وطريقة التوثيق</th>
                  <th className="p-3 text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-main">
                {sortedStaffList.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center">
                      <div className="max-w-md mx-auto space-y-3">
                        <p className="text-sm font-black text-theme-primary">
                          لا توجد بيانات بعد — أضف أول موظف / فرع
                        </p>
                        <p className="text-xs text-theme-secondary">
                          {isFiltersActive
                            ? 'لا توجد نتائج مطابقة للفلاتر المحددة حالياً.'
                            : 'سيتم عرض بيانات الموظفين وسجلات الحضور الحقيقية هنا بمجرد إضافتها إلى Firestore.'}
                        </p>
                        <div className="flex flex-wrap justify-center gap-2 pt-1">
                          {isFiltersActive && (
                            <button
                              type="button"
                              onClick={handleResetFilters}
                              className="px-4 py-2 rounded-xl bg-theme-sub border border-theme-main text-xs font-bold text-theme-primary cursor-pointer"
                            >
                              إلغاء الفلاتر
                            </button>
                          )}
                          {onOpenAddStaff && (
                            <button
                              type="button"
                              onClick={onOpenAddStaff}
                              className="liquid-btn px-4 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast text-xs font-black cursor-pointer"
                            >
                              + إضافة موظف جديد
                            </button>
                          )}
                          {onOpenAddCenter && (
                            <button
                              type="button"
                              onClick={onOpenAddCenter}
                              className="px-4 py-2 rounded-xl bg-theme-sub border border-theme-main text-xs font-bold text-theme-primary cursor-pointer"
                            >
                              + إضافة فرع
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  sortedStaffList.map((s) => {
                    const sPunches = filteredAttendance.filter((a) => a.name === s.name && a.date === todayStr);
                    const checkIn = sPunches.find((a) => a.type === 'حضور');
                    const checkOut = sPunches.find((a) => a.type === 'انصراف');
                    const delayInfo = delayMap.get(s.name);
                    const centerName = centerMap.get(s.centerId) || s.centerId;
                    const hasPermission = filteredPermissions.some((p) => p.staffName === s.name && p.status === 'مقبول');

                    let statusText = 'لم يبدأ / لم ينته الشفت';
                    let statusColor = 'bg-slate-500/15 text-theme-muted border-slate-500/30';

                    if (checkIn) {
                      if (delayInfo && delayInfo.minutes > 0) {
                        statusText = `متأخر ${delayInfo.minutes} د`;
                        statusColor = 'bg-rose-500/20 text-rose-400 border-rose-500/40';
                      } else {
                        statusText = 'حاضر في الموعد ✓';
                        statusColor = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
                      }
                    } else if (hasPermission) {
                      statusText = 'استئذان / إجازة رسمية';
                      statusColor = 'bg-blue-500/20 text-blue-400 border-blue-500/40';
                    }

                    const initialLetter = s.name.replace('أ. ', '').replace('د. ', '').trim().charAt(0) || 'أ';

                    return (
                      <tr
                        key={s.id}
                        onClick={() => onOpenStaffProfile(s.id)}
                        className="hover:bg-theme-sub/60 transition cursor-pointer group"
                      >
                        {/* الكود */}
                        <td className="p-3 text-center font-mono font-bold text-theme-accent">
                          {s.code || `#${2000 + s.id}`}
                        </td>

                        {/* الموظف */}
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-theme-accent-light border border-theme-accent/40 text-theme-accent font-black flex items-center justify-center shrink-0">
                              {initialLetter}
                            </div>
                            <div>
                              <span className="font-extrabold text-theme-primary block group-hover:text-theme-accent transition">
                                {s.name}
                              </span>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <HierarchyBadge hierarchy={s.hierarchy} compact={true} />
                                <span className="text-[10px] text-theme-secondary truncate max-w-[140px]">
                                  {s.spec}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* الفرع */}
                        <td className="p-3 font-bold text-theme-secondary">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-theme-accent shrink-0" />
                            <span>{centerName}</span>
                          </div>
                        </td>

                        {/* الشفت */}
                        <td className="p-3 text-[11px] text-theme-secondary">
                          {s.shift || 'دوام أخصائيين (08:30 ص - 02:00 م)'}
                        </td>

                        {/* Check-in */}
                        <td
                          className="p-3 text-center font-mono font-bold text-theme-primary"
                          onClick={(e) => {
                            if (checkIn && onOpenEntityDetail) {
                              e.stopPropagation();
                              onOpenEntityDetail({ kind: 'attendance', data: checkIn });
                            }
                          }}
                        >
                          {checkIn ? (
                            <span className="underline decoration-dotted hover:text-theme-accent">
                              {checkIn.time}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>

                        {/* Check-out */}
                        <td
                          className="p-3 text-center font-mono font-bold text-theme-primary"
                          onClick={(e) => {
                            if (checkOut && onOpenEntityDetail) {
                              e.stopPropagation();
                              onOpenEntityDetail({ kind: 'attendance', data: checkOut });
                            }
                          }}
                        >
                          {checkOut ? (
                            <span className="underline decoration-dotted hover:text-theme-accent">
                              {checkOut.time}
                            </span>
                          ) : checkIn ? (
                            'قيد الدوام'
                          ) : (
                            '-'
                          )}
                        </td>

                        {/* التأخير */}
                        <td className="p-3 text-center font-bold">
                          {delayInfo && delayInfo.minutes > 0 ? (
                            <span className="text-rose-400 font-mono">+{delayInfo.minutes} د</span>
                          ) : (
                            <span className="text-emerald-400">0 د</span>
                          )}
                        </td>

                        {/* الخروج المبكر */}
                        <td className="p-3 text-center font-bold text-theme-muted">
                          0 د
                        </td>

                        {/* الحالة وطريقة التوثيق */}
                        <td
                          className="p-3 text-center"
                          onClick={(e) => {
                            if (checkIn && onOpenEntityDetail) {
                              e.stopPropagation();
                              onOpenEntityDetail({ kind: 'attendance', data: checkIn });
                            }
                          }}
                        >
                          <div className="inline-flex flex-col items-center gap-1">
                            <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${statusColor}`}>
                              {statusText}
                            </span>
                            {checkIn && (() => {
                              const canViewOnlineMeta = canViewOnlineAttendanceMeta(currentUser, checkIn);
                              const isOwnOnline =
                                canViewOnlineMeta &&
                                (checkIn.method === 'online' ||
                                  checkIn.isOnline ||
                                  checkIn.isApprovedException);
                              const isNormalSanitized =
                                !canViewOnlineMeta &&
                                isSanitizedNormalAttendanceDisplay(checkIn, currentUser);

                              if (isNormalSanitized) {
                                return (
                                  <span className="text-[9px] font-bold text-theme-muted">
                                    حضور طبيعي
                                  </span>
                                );
                              }
                              if (isOwnOnline) {
                                return (
                                  <span
                                    className="text-[9px] font-mono text-amber-300 font-bold"
                                    dir="ltr"
                                  >
                                    {`أون لاين${
                                      checkIn.distanceMeters !== undefined
                                        ? ` • GPS: ${checkIn.distanceMeters}m`
                                        : ''
                                    }`}
                                  </span>
                                );
                              }
                              return (
                                <span
                                  className={`text-[9px] font-mono ${
                                    checkIn.isApprovedException ? 'text-amber-300 font-bold' : 'text-theme-muted'
                                  }`}
                                  dir="ltr"
                                >
                                  {checkIn.isApprovedException
                                    ? `[استثناء معتمد - تسجيل خارج النطاق${
                                        checkIn.distanceMeters !== undefined ? ` • ${checkIn.distanceMeters}m` : ''
                                      }]`
                                    : checkIn.distanceMeters !== undefined
                                    ? `GPS: ${checkIn.distanceMeters}m`
                                    : checkIn.method}
                                </span>
                              );
                            })()}
                          </div>
                        </td>

                        {/* إجراء */}
                        <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => onOpenStaffProfile(s.id)}
                            className="p-1.5 rounded-lg bg-theme-sub hover:bg-theme-accent-light text-theme-accent transition cursor-pointer"
                            title="عرض الملف"
                          >
                            <ArrowUpRight className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. View Mode 2: Aman Cashier Staff & Permissions & Salaries Cards (Image 1) */}
      {activeViewMode === 'cards' && (
        <div className="space-y-4">
          <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-theme-accent" />
                <h3 className="text-lg font-black text-theme-primary">
                  {hideSalaries ? 'الموظفين وصلاحيات لكل مستخدم' : 'الموظفين والمرتبات وصلاحيات لكل مستخدم'}
                </h3>
              </div>
              <p className="text-xs text-theme-secondary mt-0.5">
                {hideSalaries
                  ? 'عرض صلاحيات التحضير الذاتي وبيانات الكادر (القراءة فقط)'
                  : 'تصميم متناسق مستوحى من بطاقات أمان كاشير للمرتبات وصلاحيات التحضير الذاتي وإدارة الكادر'}
              </p>
            </div>
            <span className="text-xs bg-theme-accent-light text-theme-accent font-bold px-3 py-1.5 rounded-full border border-theme-accent/30">
              إجمالي الكادر: {sortedStaffList.length} فرد
            </span>
          </div>

          {sortedStaffList.length === 0 ? (
            <div className="bg-theme-card border border-theme-main rounded-3xl p-8 text-center space-y-3 shadow-xl">
              <p className="text-sm font-black text-theme-primary">
                لا توجد بيانات بعد — أضف أول موظف / فرع
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {onOpenAddStaff && (
                  <button
                    type="button"
                    onClick={onOpenAddStaff}
                    className="liquid-btn px-4 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast text-xs font-black cursor-pointer"
                  >
                    + إضافة موظف
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedStaffList.map((s) => {
                const centerName = centerMap.get(s.centerId) || s.centerId;
                const initialLetter = s.name.replace('أ. ', '').replace('د. ', '').trim().charAt(0) || 'أ';
                /* DISABLED - MOCK DATA: Fallback fake salaries (11000 / 9500 / 7000) disabled */
                const salaryAmount = s.salary;
                const isManagerOrAdmin =
                  s.hierarchy === 'مدير المركز' ||
                  s.hierarchy === 'المشرف العام' ||
                  s.hierarchy === 'مدير عام';

                return (
                  <div
                    key={s.id}
                    onClick={() => onOpenStaffProfile(s.id)}
                    className="bg-theme-card border border-theme-main hover:border-theme-accent rounded-3xl p-5 shadow-xl transition cursor-pointer group flex flex-col justify-between space-y-4"
                  >
                    <div>
                      {/* Top Row: Avatar + Name + Salary Badge (hidden for observer & worker) */}
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-teal-500/20 border border-teal-500/40 text-teal-400 font-black text-xl flex items-center justify-center shrink-0">
                            {initialLetter}
                          </div>
                          <div>
                            <h4 className="font-extrabold text-base text-theme-primary group-hover:text-theme-accent transition">
                              {s.name}
                            </h4>
                            <p className="text-xs text-theme-secondary">
                              {s.jobTitle || s.hierarchy} • {s.spec.split('-')[0]}
                            </p>
                          </div>
                        </div>

                        {!hideSalaries && (
                          <div className="text-left">
                            {salaryAmount ? (
                              <>
                                <span className="font-mono font-black text-sm text-theme-accent block">
                                  {salaryAmount.toLocaleString('en-US')} ج
                                </span>
                                <span className="text-[10px] text-theme-muted font-bold block -mt-0.5">
                                  / شهر
                                </span>
                              </>
                            ) : (
                              <span className="text-[11px] text-theme-muted font-bold block">
                                غير مسجل
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                    <div className="mt-3 p-2.5 bg-theme-sub rounded-2xl border border-theme-main flex justify-between items-center text-xs">
                      <span className="text-theme-secondary">المركز التابع له:</span>
                      <strong className="text-theme-primary">{centerName}</strong>
                    </div>

                    {/* Permissions Buttons / Pills (Aman Cashier Style: Selling, Inventory, Reports) */}
                    <div className="mt-3 pt-3 border-t border-theme-main space-y-2">
                      <span className="text-[11px] font-bold text-theme-secondary block mb-1">
                        صلاحيات المستخدم المعتمدة:
                      </span>

                      <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-bold">
                        {/* 1. التحضير والبصمة */}
                        <div className="p-2 rounded-xl bg-teal-500/15 border border-teal-500/40 text-teal-400 flex items-center justify-center gap-1">
                          <Check className="w-3 h-3 text-teal-400 shrink-0" />
                          <span>بصمة GPS</span>
                        </div>

                        {/* 2. إدارة الاستئذانات */}
                        <div
                          className={`p-2 rounded-xl border flex items-center justify-center gap-1 ${
                            isManagerOrAdmin
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                              : 'bg-theme-sub border-theme-main text-theme-muted'
                          }`}
                        >
                          {isManagerOrAdmin ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                              <span>الاستئذانات</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3 text-theme-muted shrink-0" />
                              <span>الاستئذانات</span>
                            </>
                          )}
                        </div>

                        {/* 3. التقارير */}
                        <div
                          className={`p-2 rounded-xl border flex items-center justify-center gap-1 ${
                            isManagerOrAdmin
                              ? 'bg-blue-500/15 border-blue-500/40 text-blue-400'
                              : 'bg-theme-sub border-theme-main text-theme-muted'
                          }`}
                        >
                          {isManagerOrAdmin ? (
                            <>
                              <Check className="w-3 h-3 text-blue-400 shrink-0" />
                              <span>التقارير</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3 text-theme-muted shrink-0" />
                              <span>التقارير</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-theme-main text-[11px]">
                    <span className="text-theme-muted font-mono" dir="ltr">
                      {s.boundDeviceId ? `📱 ${s.boundDeviceId}` : 'جهاز غير مقترن'}
                    </span>
                    <button
                      onClick={() => onOpenStaffProfile(s.id)}
                      className="text-theme-accent hover:underline font-bold flex items-center gap-1"
                    >
                      <span>عرض الملف</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 7. View Mode 3: Moon ERP Analytics & Sessions (Images 3, 4, 5) */}
      {activeViewMode === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 6-Month Chart */}
          <div className="lg:col-span-7 bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-theme-main pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-theme-accent"></span>
                  <h3 className="text-base md:text-lg font-black text-theme-primary">
                    {selectedChartMetric === 'delays'
                      ? 'مخطط دقائق التأخير للأخصائيين (آخر 6 أشهر)'
                      : selectedChartMetric === 'sessions'
                      ? 'مخطط الجلسات التأهيلية المنفذة شهرياً'
                      : 'مخطط حضور وانضباط الأخصائيين (مايو - أكتوبر)'}
                  </h3>
                </div>
                <p className="text-xs text-theme-secondary mt-0.5">
                  {selectedCenterFilter === 'all'
                    ? 'تحليل مجمع لمراكز البحيرة الأربعة'
                    : `بيانات مركز (${centerMap.get(selectedCenterFilter)})`}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black bg-theme-accent-light text-theme-accent px-3 py-1 rounded-full border border-theme-accent/30">
                  {monthsData.length > 0
                    ? `${monthsData[monthsData.length - 1].month}: ${monthsData[monthsData.length - 1].rate}${
                        selectedChartMetric === 'delays' ? ' دقيقة' : selectedChartMetric === 'sessions' ? ' جلسة' : '%'
                      }`
                    : 'لا توجد بيانات بعد'}
                </span>
              </div>
            </div>

            {/* SVG Curve or Real Empty State */}
            <div className="relative pt-2">
              {monthsData.length === 0 ? (
                <div className="h-48 rounded-2xl border border-dashed border-theme-main bg-theme-sub flex items-center justify-center text-center p-4">
                  <p className="text-xs font-bold text-theme-secondary">
                    لا توجد بيانات حضور أو جلسات حقيقية بعد لعرض المخطط الإحصائي.
                  </p>
                </div>
              ) : (
                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-48 overflow-visible">
                  <defs>
                    <linearGradient id="themeGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent-color)" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="var(--accent-color)" stopOpacity="0.0" />
                    </linearGradient>
                    <filter id="accentGlow" x="-20%" y="-20%" width="140%" height="140%">
                      <feGaussianBlur stdDeviation="3" result="blur" />
                      <feComposite in="SourceGraphic" in2="blur" operator="over" />
                    </filter>
                  </defs>

                  {[minRate, Math.round((minRate + maxRate) / 2), maxRate].map((level, idx) => {
                    const normalized = (level - minRate) / Math.max(1, maxRate - minRate);
                    const y = chartHeight - paddingY - normalized * usableHeight;
                    return (
                      <g key={`grid-${idx}`}>
                        <line
                          x1={paddingX}
                          y1={y}
                          x2={chartWidth - paddingX}
                          y2={y}
                          stroke="var(--border-main)"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={paddingX - 10}
                          y={y + 4}
                          fill="var(--text-muted)"
                          fontSize="9"
                          textAnchor="end"
                          fontFamily="sans-serif"
                        >
                          {level}
                          {selectedChartMetric === 'delays' ? 'د' : selectedChartMetric === 'sessions' ? 'ج' : '%'}
                        </text>
                      </g>
                    );
                  })}

                  {areaD && <path d={areaD} fill="url(#themeGradient)" />}
                  {pathD && <path d={pathD} fill="none" stroke="var(--accent-color)" strokeWidth="3.5" filter="url(#accentGlow)" />}

                  {points.map((pt, i) => (
                    <g key={i}>
                      <circle cx={pt.x} cy={pt.y} r="5" fill="var(--bg-card)" stroke="var(--accent-color)" strokeWidth="3" />
                      <rect x={pt.x - 16} y={pt.y - 24} width="32" height="16" rx="4" fill="var(--accent-color)" />
                      <text
                        x={pt.x}
                        y={pt.y - 13}
                        fill="var(--accent-contrast)"
                        fontSize="9"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {pt.rate}{selectedChartMetric === 'delays' ? 'د' : selectedChartMetric === 'sessions' ? 'ج' : '%'}
                      </text>
                      <text
                        x={pt.x}
                        y={chartHeight - 8}
                        fill="var(--text-secondary)"
                        fontSize="10"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {pt.month}
                      </text>
                    </g>
                  ))}
                </svg>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-theme-main text-center text-xs">
              <div className="bg-theme-sub p-2.5 rounded-xl border border-theme-main">
                <span className="text-theme-muted block text-[10px]">متوسط الأداء المصفى</span>
                <strong className="text-theme-primary text-sm font-black">
                  {monthsData.length > 0
                    ? `${Math.round(monthsData.reduce((acc, c) => acc + c.rate, 0) / monthsData.length)}${
                        selectedChartMetric === 'delays' ? ' دقيقة' : selectedChartMetric === 'sessions' ? ' جلسة' : '%'
                      }`
                    : '—'}
                </strong>
              </div>
              <div className="bg-theme-sub p-2.5 rounded-xl border border-theme-main">
                <span className="text-theme-muted block text-[10px]">المركز الأكثر التزاماً</span>
                <strong className="text-theme-accent text-sm font-black">
                  {topCenterSummary || 'لا توجد بيانات بعد'}
                </strong>
              </div>
              <div className="bg-theme-sub p-2.5 rounded-xl border border-theme-main">
                <span className="text-theme-muted block text-[10px]">نطاق التحقق</span>
                <strong className="text-emerald-500 text-sm font-black">GPS 100م معتمد</strong>
              </div>
            </div>
          </div>

          {/* Specialist Sessions List */}
          <div className="lg:col-span-5 bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-4 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap justify-between items-center gap-2 border-b border-theme-main pb-3">
                <div className="flex items-center gap-2">
                  <Stethoscope className="w-5 h-5 text-theme-accent" />
                  <h3 className="text-base md:text-lg font-black text-theme-primary">
                    جلسات ومهام الأخصائيين
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-theme-muted">
                    {filteredSessions.length} جلسة
                  </span>
                  {onAddSession && !isObserver && (
                    <button
                      type="button"
                      onClick={() => setShowAddSessionForm((v) => !v)}
                      className="liquid-btn bg-theme-accent text-theme-accent-contrast px-3 py-1 rounded-xl text-[11px] font-black cursor-pointer"
                    >
                      {showAddSessionForm ? 'إغلاق' : '+ إضافة جلسة'}
                    </button>
                  )}
                </div>
              </div>

              {showAddSessionForm && onAddSession && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newSessionTitle.trim()) return;
                    onAddSession({
                      title: newSessionTitle.trim(),
                      specialistName: newSessionSpecialist.trim() || currentUser?.name || 'أخصائي',
                      centerName: newSessionCenter.trim() || centers[0]?.name || '',
                      category: newSessionCategory.trim() || 'علاج نطق وتخاطب',
                      date: newSessionDate || todayStr,
                      time: newSessionTime.trim() || '10:00 ص',
                      status: 'قادمة',
                      casesCount: Math.max(1, Number(newSessionCases) || 1),
                      notes: newSessionNotes.trim() || undefined,
                    });
                    setNewSessionTitle('');
                    setNewSessionNotes('');
                    setShowAddSessionForm(false);
                  }}
                  className="mt-3 p-3 rounded-2xl bg-theme-sub border border-theme-accent/40 space-y-2 text-xs"
                >
                  <input
                    type="text"
                    required
                    value={newSessionTitle}
                    onChange={(e) => setNewSessionTitle(e.target.value)}
                    placeholder="عنوان الجلسة (مثال: جلسة تخاطب وتنمية مهارات)"
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={newSessionSpecialist}
                      onChange={(e) => setNewSessionSpecialist(e.target.value)}
                      className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                    >
                      {staff.length === 0 ? (
                        <option value={currentUser?.name || 'أخصائي'}>{currentUser?.name || 'أخصائي'}</option>
                      ) : (
                        staff.map((s) => (
                          <option key={s.id} value={s.name}>
                            {s.name}
                          </option>
                        ))
                      )}
                    </select>
                    <select
                      value={newSessionCenter}
                      onChange={(e) => setNewSessionCenter(e.target.value)}
                      className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                    >
                      {centers.length === 0 ? (
                        <option value="">اختر الفرع</option>
                      ) : (
                        centers.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))
                      )}
                    </select>
                    <select
                      value={newSessionCategory}
                      onChange={(e) => setNewSessionCategory(e.target.value)}
                      className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                    >
                      {SESSION_CATEGORIES.map((sp: string) => (
                        <option key={sp} value={sp}>
                          {sp}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={newSessionCases}
                      onChange={(e) => setNewSessionCases(e.target.value)}
                      placeholder="عدد الحالات"
                      className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                    />
                    <input
                      type="date"
                      value={newSessionDate}
                      onChange={(e) => setNewSessionDate(e.target.value)}
                      className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                    />
                    <input
                      type="text"
                      value={newSessionTime}
                      onChange={(e) => setNewSessionTime(e.target.value)}
                      placeholder="الموعد (مثال: 10:00 ص)"
                      className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                    />
                  </div>
                  <input
                    type="text"
                    value={newSessionNotes}
                    onChange={(e) => setNewSessionNotes(e.target.value)}
                    placeholder="ملاحظات الجلسة (اختياري)"
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                  <button
                    type="submit"
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-xl font-black cursor-pointer"
                  >
                    حفظ الجلسة في Firestore ✓
                  </button>
                </form>
              )}

              <div className="space-y-3 mt-4 max-h-[300px] overflow-y-auto pr-1">
                {filteredSessions.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-dashed border-theme-main bg-theme-sub text-center space-y-2">
                    <p className="text-xs font-black text-theme-primary">
                      لا توجد بيانات بعد — أضف أول جلسة
                    </p>
                    {onAddSession && !isObserver && !showAddSessionForm && (
                      <button
                        type="button"
                        onClick={() => setShowAddSessionForm(true)}
                        className="liquid-btn bg-theme-accent text-theme-accent-contrast px-4 py-1.5 rounded-xl text-xs font-black cursor-pointer"
                      >
                        + إضافة أول جلسة
                      </button>
                    )}
                  </div>
                ) : (
                  filteredSessions.map((session) => (
                    <div
                      key={session.id}
                      onClick={() => onOpenEntityDetail?.({ kind: 'session', data: session })}
                      className="bg-theme-sub border border-theme-main hover:border-theme-accent/50 rounded-2xl p-3.5 transition group cursor-pointer"
                      title="اضغط لعرض وتعديل تفاصيل الجلسة"
                    >
                      <div className="flex justify-between items-start">
                        <h4 className="font-extrabold text-sm text-theme-primary group-hover:text-theme-accent transition">
                          {session.title}
                        </h4>
                        <span className="text-[10px] bg-theme-accent-light text-theme-accent px-2 py-0.5 rounded-md font-bold">
                          {session.category}
                        </span>
                      </div>

                      <p className="text-[11px] text-theme-secondary flex items-center gap-1.5 mt-1.5 font-bold">
                        <span>👨‍⚕️ الأخصائي: {session.specialistName}</span>
                      </p>

                      <p className="text-[11px] text-theme-muted flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-theme-accent" />
                        <span>{session.centerName}</span>
                      </p>

                      <div className="flex justify-between items-center pt-2 mt-2 border-t border-theme-main text-[11px]">
                        <span className="text-theme-muted flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{session.date} • {session.time}</span>
                        </span>
                        <span className="font-bold text-theme-accent bg-theme-accent-light px-2 py-0.5 rounded">
                          📋 {session.casesCount} حالات علاجية
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              onClick={onQuickPunch}
              className="liquid-btn w-full bg-theme-accent text-theme-accent-contrast hover:opacity-90 font-black py-3 rounded-2xl text-xs transition shadow-lg flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>تسجيل حضور فوري للأخصائي بالجلسة الحالية</span>
            </button>
          </div>
        </div>
      )}

      {/* 8. View Mode 4: 4 El Beheira Centers Overview */}
      {activeViewMode === 'centers' && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-theme-main pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-theme-accent" />
                <h3 className="text-base md:text-lg font-black text-theme-primary">
                  مراكز تأهيل محافظة البحيرة الـ 4 (نطاق GPS 100م لحضور الأخصائيين)
                </h3>
              </div>
              <p className="text-xs text-theme-secondary mt-0.5">
                الأبعادية (31.036297, 30.423582)، إيتاي البارود، بريم كوم حمادة، ورشيد
              </p>
            </div>
            <span className="text-xs bg-theme-accent-light text-theme-accent font-bold px-3 py-1 rounded-full border border-theme-accent/30">
              فحص GPS لحظي 100م
            </span>
          </div>

          {centers.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-theme-main bg-theme-sub text-center space-y-3">
              <p className="text-sm font-black text-theme-primary">
                لا توجد بيانات بعد — أضف أول فرع
              </p>
              {onOpenAddCenter && (
                <button
                  type="button"
                  onClick={onOpenAddCenter}
                  className="liquid-btn bg-theme-accent text-theme-accent-contrast px-4 py-2 rounded-xl text-xs font-black cursor-pointer"
                >
                  + إضافة فرع جديد
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {centers.map((c) => {
                const isCenterSelected = selectedCenterFilter === c.id;
                const count = staff.filter((s) => s.centerId === c.id).length;
                const present = safeAttendance.filter(
                  (a) => a.centerId === c.id && a.date === todayStr && a.type === 'حضور'
                ).length;

                return (
                  <div
                    key={c.id}
                    onClick={() => onOpenCenterProfile(c.id)}
                    className={`border rounded-2xl p-4 transition cursor-pointer group flex flex-col justify-between space-y-3 ${
                      isCenterSelected
                        ? 'bg-theme-accent-light border-theme-accent shadow-md'
                        : 'bg-theme-sub border-theme-main hover:border-theme-accent'
                    }`}
                    title="اضغط لعرض نافذة المركز التفصيلية والباركود"
                  >
                    <div>
                      <div className="flex justify-between items-start">
                        <h4 className="font-extrabold text-xs text-theme-primary group-hover:text-theme-accent transition">
                          {c.name}
                        </h4>
                        <span className="text-[10px] text-theme-accent font-bold bg-theme-card px-1.5 py-0.5 rounded">
                          100م
                        </span>
                      </div>
                      <p className="text-[11px] text-theme-secondary mt-1">{c.city}</p>
                      <p className="text-[10px] text-theme-muted font-mono mt-0.5" dir="ltr">
                        {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-theme-main text-[11px] flex justify-between items-center">
                      <span className="text-theme-secondary">
                        الأخصائيون: <strong className="text-theme-primary">{count}</strong>
                      </span>
                      <span className="text-emerald-500 font-bold">حاضر: {present}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 9. View Mode 5: Staff Attendance Totals (Week / Month / Year) */}
      {activeViewMode === 'totals' && (
        <StaffAttendanceTotals
          staff={staff}
          centers={centers}
          attendance={safeAttendance}
          permissions={permissions}
        />
      )}

      {/* NEW ADDITION - لا تمسح القديم: Interactive Dashboard KPI Drill-Down Modal */}
      <DashboardKpiModal
        isOpen={Boolean(kpiModalType)}
        kpiType={kpiModalType}
        todayStr={todayStr}
        initialCenterFilter={selectedCenterFilter}
        staff={staff}
        centers={centers}
        attendance={safeAttendance}
        permissions={permissions}
        onOpenStaffProfile={(staffId) => onOpenStaffProfile(staffId)}
        onOpenCenterProfile={(centerId) => onOpenCenterProfile(centerId)}
        onShowToast={onShowToast}
        onClose={() => setKpiModalType(null)}
      />
    </div>
  );
};
