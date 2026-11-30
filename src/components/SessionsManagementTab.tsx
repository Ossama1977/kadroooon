import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CalendarPlus,
  Building2,
  Users,
  BarChart3,
  TableProperties,
  CheckCircle2,
  Clock,
  Layers,
  Filter,
  ArrowUpRight,
  Search,
} from 'lucide-react';
import {
  Center,
  EntityDetailTarget,
  SpecialistSession,
  SpecialistStatusRecord,
  SpecialistStatusValue,
  Staff,
  UserAccount,
} from '../types';
import {
  computeSessionsByBranch,
  computeSessionsBySpecialist,
  computeTotalSessionsOverview,
  getBranchSessionRows,
  getSpecialistScheduleRows,
} from '../utils/sessionRegistry';
import {
  SPECIALIST_STATUS_VALUES,
  filterStaffBySpecialistStatus,
  getSpecialistStatusMeta,
  resolveStaffSpecialistStatus,
} from '../utils/specialistStatuses';
import { SpecialistStatusFilterPanel } from './SpecialistStatusFilterPanel';
import { isCentralAdminUser, isObserverUser, isWorkerUser } from '../utils/authCheck';

interface SessionsManagementTabProps {
  sessions: SpecialistSession[];
  staff: Staff[];
  centers: Center[];
  specialistStatuses: SpecialistStatusRecord[];
  currentUser: UserAccount;
  onOpenAddSession: () => void;
  onOpenEntityDetail: (target: EntityDetailTarget) => void;
  onOpenStaffProfile: (staffId: number) => void;
  onUpdateSpecialistStatus: (
    staffId: number,
    nextStatus: SpecialistStatusValue,
    notes?: string
  ) => void;
}

export const SessionsManagementTab: React.FC<SessionsManagementTabProps> = ({
  sessions,
  staff,
  centers,
  specialistStatuses,
  currentUser,
  onOpenAddSession,
  onOpenEntityDetail,
  onOpenStaffProfile,
  onUpdateSpecialistStatus,
}) => {
  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const isSupervisor = isCentralAdminUser(currentUser);
  const canEdit = !isObserver && !isWorker;

  const [selectedCenterId, setSelectedCenterId] = useState<string>(
    !isSupervisor && !isObserver && currentUser.centerId ? currentUser.centerId : 'all'
  );
  const [selectedSpecialistFilter, setSelectedSpecialistFilter] = useState<string>('all');
  const [selectedSessionStatus, setSelectedSessionStatus] = useState<string>('all');
  const [selectedSpecStatusFilter, setSelectedSpecStatusFilter] = useState<
    'all' | SpecialistStatusValue
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const activeStaffList = useMemo(() => {
    const nonArchived = staff.filter((s) => !s.isArchived);
    if (selectedCenterId === 'all') return nonArchived;
    return nonArchived.filter((s) => s.centerId === selectedCenterId);
  }, [staff, selectedCenterId]);

  const statusFilteredStaff = useMemo(
    () =>
      filterStaffBySpecialistStatus(
        activeStaffList,
        selectedSpecStatusFilter,
        specialistStatuses
      ),
    [activeStaffList, selectedSpecStatusFilter, specialistStatuses]
  );

  // Scoped sessions matching branch + status + search filters
  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((sess) => {
      if (selectedCenterId !== 'all') {
        const centerObj = centers.find((c) => c.id === selectedCenterId);
        const matchCid = sess.centerId === selectedCenterId;
        const matchCname = centerObj && sess.centerName.trim() === centerObj.name.trim();
        if (!matchCid && !matchCname) return false;
      }
      if (selectedSessionStatus !== 'all' && sess.status !== selectedSessionStatus) {
        return false;
      }
      if (selectedSpecStatusFilter !== 'all') {
        const staffMatch =
          (sess.specialistId ? staff.find((s) => s.id === sess.specialistId) : undefined) ||
          staff.find((s) => s.name.trim() === sess.specialistName.trim());
        const effectiveStatus = staffMatch
          ? resolveStaffSpecialistStatus(staffMatch, specialistStatuses).status
          : sess.specialistStatus || 'حالي نشط';
        if (effectiveStatus !== selectedSpecStatusFilter) return false;
      }
      if (q) {
        const hay = `${sess.title} ${sess.specialistName} ${sess.category} ${sess.centerName} ${sess.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    sessions,
    selectedCenterId,
    selectedSessionStatus,
    selectedSpecStatusFilter,
    searchQuery,
    centers,
    staff,
    specialistStatuses,
  ]);

  // [B] 1. Grand total overview across all branches
  const grandOverview = useMemo(
    () => computeTotalSessionsOverview(sessions, centers, staff),
    [sessions, centers, staff]
  );

  // [B] 2. Per-branch session reports
  const branchReports = useMemo(
    () => computeSessionsByBranch(sessions, centers),
    [sessions, centers]
  );

  // [B] 3. Per-specialist session counts individually
  const specialistReports = useMemo(() => {
    const rows = computeSessionsBySpecialist(
      filteredSessions,
      statusFilteredStaff,
      centers,
      specialistStatuses
    );
    const q = searchQuery.trim().toLowerCase();
    return q ? rows.filter((r) => r.specialistName.toLowerCase().includes(q)) : rows;
  }, [filteredSessions, statusFilteredStaff, centers, specialistStatuses, searchQuery]);

  // [C] Table 1: Specialist Schedule Rows (جدول مواعيد جلسات الأخصائي)
  const specialistScheduleRows = useMemo(() => {
    const chosenId =
      selectedSpecialistFilter !== 'all' && !Number.isNaN(Number(selectedSpecialistFilter))
        ? Number(selectedSpecialistFilter)
        : undefined;
    return getSpecialistScheduleRows(filteredSessions, centers, staff, {
      specialistId: chosenId,
      centerId: selectedCenterId,
      status: selectedSessionStatus,
    });
  }, [
    filteredSessions,
    centers,
    staff,
    selectedSpecialistFilter,
    selectedCenterId,
    selectedSessionStatus,
  ]);

  // [C] Table 2: Branch Sessions Rows (جدول الجلسات لكل فرع)
  const branchSessionRows = useMemo(
    () =>
      getBranchSessionRows(filteredSessions, centers, {
        centerId: selectedCenterId,
        status: selectedSessionStatus,
      }),
    [filteredSessions, centers, selectedCenterId, selectedSessionStatus]
  );

  const staffByIdOrName = useMemo(() => {
    const byId = new Map<number, Staff>();
    const byName = new Map<string, Staff>();
    staff.forEach((s) => {
      byId.set(s.id, s);
      byName.set(s.name.trim(), s);
    });
    return { byId, byName };
  }, [staff]);

  return (
    <div className="space-y-5 font-sans" dir="rtl">
      {/* Header Banner */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-6 shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-6 h-6 text-theme-accent" />
            <h2 className="text-xl md:text-2xl font-black text-theme-primary">
              إدارة الجلسات وتقارير الأخصائيين والفروع
            </h2>
          </div>
          <p className="text-xs text-theme-secondary">
            إحصائيات الجلسات لكل أخصائي ولكل فرع والإجمالي العام، جدول مواعيد الأخصائيين، وحالات الأخصائيين الـ 4
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={onOpenAddSession}
            className="liquid-btn bg-theme-accent hover:opacity-90 text-theme-accent-contrast font-black text-xs px-5 py-3 rounded-2xl shadow-lg flex items-center gap-2 cursor-pointer active:scale-95 shrink-0"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>إضافة جلسات</span>
          </button>
        )}
      </div>

      {/* [B] 1. Grand Total Overview Banner across ALL Branches */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
        <div className="bg-theme-card border border-theme-accent/40 rounded-2xl p-3.5 shadow-sm">
          <span className="text-[11px] font-bold text-theme-secondary block">
            الإجمالي العام للجلسات
          </span>
          <strong className="text-2xl font-black text-theme-accent tabular-nums">
            {grandOverview.grandTotalSessions}
          </strong>
          <span className="text-[10px] text-theme-muted block">
            عبر {grandOverview.branchesCount} فروع
          </span>
        </div>
        <div className="bg-theme-card border border-theme-main rounded-2xl p-3.5 shadow-sm">
          <span className="text-[11px] font-bold text-theme-secondary block">جلسات مكتملة</span>
          <strong className="text-2xl font-black text-emerald-400 tabular-nums">
            {grandOverview.completedCount}
          </strong>
        </div>
        <div className="bg-theme-card border border-theme-main rounded-2xl p-3.5 shadow-sm">
          <span className="text-[11px] font-bold text-theme-secondary block">جلسات جارية</span>
          <strong className="text-2xl font-black text-amber-400 tabular-nums">
            {grandOverview.ongoingCount}
          </strong>
        </div>
        <div className="bg-theme-card border border-theme-main rounded-2xl p-3.5 shadow-sm">
          <span className="text-[11px] font-bold text-theme-secondary block">جلسات قادمة</span>
          <strong className="text-2xl font-black text-sky-400 tabular-nums">
            {grandOverview.upcomingCount}
          </strong>
        </div>
        <div className="bg-theme-card border border-theme-main rounded-2xl p-3.5 shadow-sm">
          <span className="text-[11px] font-bold text-theme-secondary block">إجمالي الحالات</span>
          <strong className="text-2xl font-black text-theme-primary tabular-nums">
            {grandOverview.grandTotalCases}
          </strong>
        </div>
        <div className="bg-theme-card border border-theme-main rounded-2xl p-3.5 shadow-sm">
          <span className="text-[11px] font-bold text-theme-secondary block">أخصائيين نشطين</span>
          <strong className="text-2xl font-black text-purple-400 tabular-nums">
            {grandOverview.activeSpecialistsWithSessions}
          </strong>
        </div>
      </div>

      {/* [D] Specialist 4 Statuses Panel + Full Status File */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 shadow-md">
        <SpecialistStatusFilterPanel
          staff={activeStaffList}
          centers={centers}
          sessions={sessions}
          specialistStatuses={specialistStatuses}
          selectedStatusFilter={selectedSpecStatusFilter}
          onSelectStatusFilter={setSelectedSpecStatusFilter}
          canEdit={canEdit && (isSupervisor || currentUser.role === 'manager' || Boolean(currentUser.isBranchAccount))}
          onUpdateSpecialistStatus={onUpdateSpecialistStatus}
          onOpenStaffProfile={onOpenStaffProfile}
        />
      </div>

      {/* Global Search & Filters Bar */}
      <div className="bg-theme-card border border-theme-main rounded-2xl p-3 flex flex-wrap items-center gap-2.5 text-xs">
        <div className="flex items-center gap-1.5 text-theme-accent font-black">
          <Filter className="w-4 h-4" />
          <span>تصفية التقارير والجداول:</span>
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-theme-muted absolute right-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بعنوان الجلسة، الأخصائي، التخصص..."
            className="w-full bg-theme-sub border border-theme-main text-theme-primary pr-8 pl-3 py-2 rounded-xl text-xs"
          />
        </div>

        {(isSupervisor || isObserver) && (
          <select
            value={selectedCenterId}
            onChange={(e) => setSelectedCenterId(e.target.value)}
            className="bg-theme-sub border border-theme-main text-theme-primary px-3 py-2 rounded-xl font-bold"
          >
            <option value="all">كل الفروع الـ 4</option>
            {centers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={selectedSessionStatus}
          onChange={(e) => setSelectedSessionStatus(e.target.value)}
          className="bg-theme-sub border border-theme-main text-theme-primary px-3 py-2 rounded-xl font-bold"
        >
          <option value="all">كل حالات الجلسة</option>
          <option value="قادمة">قادمة</option>
          <option value="جارية">جارية</option>
          <option value="مكتملة">مكتملة</option>
        </select>

        <select
          value={selectedSpecStatusFilter}
          onChange={(e) =>
            setSelectedSpecStatusFilter(e.target.value as 'all' | SpecialistStatusValue)
          }
          className="bg-theme-sub border border-theme-main text-theme-primary px-3 py-2 rounded-xl font-bold"
        >
          <option value="all">كل حالات الأخصائي</option>
          {SPECIALIST_STATUS_VALUES.map((val) => (
            <option key={val} value={val}>
              {val}
            </option>
          ))}
        </select>
      </div>

      {/* [B] 2. Per-Branch Session Statistics Cards */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-black text-theme-primary flex items-center gap-2">
            <Building2 className="w-4 h-4 text-theme-accent" />
            <span>تقرير عدد الجلسات لكل فرع على حدة</span>
          </h3>
          <span className="text-[11px] font-black text-theme-accent">
            الإجمالي العام: {grandOverview.grandTotalSessions} جلسة
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {branchReports.map((br) => (
            <div
              key={br.centerId}
              className={`p-3.5 rounded-2xl border transition cursor-pointer ${
                selectedCenterId === br.centerId
                  ? 'bg-theme-accent-light/30 border-theme-accent'
                  : 'bg-theme-sub border-theme-main hover:border-theme-accent/40'
              }`}
              onClick={() =>
                setSelectedCenterId((prev) => (prev === br.centerId ? 'all' : br.centerId))
              }
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <strong className="text-sm font-black text-theme-primary block">
                    {br.centerName}
                  </strong>
                  <span className="text-[10px] text-theme-muted">{br.city}</span>
                </div>
                <span className="text-xl font-black text-theme-accent tabular-nums">
                  {br.totalSessions}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-center text-[10px] font-bold">
                <div className="p-1.5 rounded-lg bg-theme-card border border-theme-main">
                  <span className="text-sky-400 block">قادمة</span>
                  <strong className="tabular-nums">{br.upcomingCount}</strong>
                </div>
                <div className="p-1.5 rounded-lg bg-theme-card border border-theme-main">
                  <span className="text-amber-400 block">جارية</span>
                  <strong className="tabular-nums">{br.ongoingCount}</strong>
                </div>
                <div className="p-1.5 rounded-lg bg-theme-card border border-theme-main">
                  <span className="text-emerald-400 block">مكتملة</span>
                  <strong className="tabular-nums">{br.completedCount}</strong>
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] text-theme-muted mt-2 pt-2 border-t border-theme-main">
                <span>الحالات: {br.totalCases}</span>
                <span>الأخصائيين: {br.uniqueSpecialistsCount}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* [B] 3. Per-Specialist Individual Session Report */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-black text-theme-primary flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-theme-accent" />
            <span>إحصائيات عدد الجلسات لكل أخصائي منفرداً</span>
          </h3>
          <span className="text-[11px] font-bold text-theme-muted">
            {specialistReports.length} أخصائي
          </span>
        </div>

        {specialistReports.length === 0 ? (
          <div className="p-6 rounded-2xl border-2 border-dashed border-theme-main text-center text-xs text-theme-muted font-bold">
            لا يوجد أخصائيون مطابقون لمعايير التصفية الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-theme-main">
            <table className="w-full text-xs text-right">
              <thead className="bg-theme-sub text-theme-secondary font-black border-b border-theme-main">
                <tr>
                  <th className="p-2.5">الأخصائي</th>
                  <th className="p-2.5">حالة الأخصائي</th>
                  <th className="p-2.5">الفرع</th>
                  <th className="p-2.5 text-center">إجمالي الجلسات</th>
                  <th className="p-2.5 text-center">قادمة</th>
                  <th className="p-2.5 text-center">جارية</th>
                  <th className="p-2.5 text-center">مكتملة</th>
                  <th className="p-2.5 text-center">إجمالي الحالات</th>
                  <th className="p-2.5">آخر جلسة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-main">
                {specialistReports.map((row) => {
                  const statusMeta = getSpecialistStatusMeta(row.specialistStatus);
                  return (
                    <tr
                      key={row.specialistKey}
                      className="hover:bg-theme-sub/50 transition"
                    >
                      <td className="p-2.5 font-black text-theme-primary">
                        {row.specialistId ? (
                          <button
                            type="button"
                            onClick={() => onOpenStaffProfile(row.specialistId!)}
                            className="hover:text-theme-accent inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>{row.specialistName}</span>
                            <ArrowUpRight className="w-3 h-3 text-theme-accent" />
                          </button>
                        ) : (
                          row.specialistName
                        )}
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-lg border ${statusMeta.badgeClasses}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotColorClass}`} />
                          <span>{row.specialistStatus}</span>
                        </span>
                      </td>
                      <td className="p-2.5 text-theme-secondary font-bold">{row.centerName}</td>
                      <td className="p-2.5 text-center font-black text-theme-accent tabular-nums">
                        {row.totalSessions}
                      </td>
                      <td className="p-2.5 text-center font-bold text-sky-400 tabular-nums">
                        {row.upcomingCount}
                      </td>
                      <td className="p-2.5 text-center font-bold text-amber-400 tabular-nums">
                        {row.ongoingCount}
                      </td>
                      <td className="p-2.5 text-center font-bold text-emerald-400 tabular-nums">
                        {row.completedCount}
                      </td>
                      <td className="p-2.5 text-center font-bold text-theme-primary tabular-nums">
                        {row.totalCases}
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-theme-muted">
                        {row.latestSessionDate || '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* [C] Table 1: جدول مواعيد جلسات الأخصائي */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-theme-accent" />
            <h3 className="text-sm sm:text-base font-black text-theme-primary">
              جدول مواعيد جلسات الأخصائي
            </h3>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Users className="w-3.5 h-3.5 text-theme-muted" />
            <select
              value={selectedSpecialistFilter}
              onChange={(e) => setSelectedSpecialistFilter(e.target.value)}
              className="bg-theme-sub border border-theme-main text-theme-primary px-3 py-1.5 rounded-xl font-bold"
            >
              <option value="all">كل الأخصائيين ({specialistScheduleRows.length} جلسة)</option>
              {activeStaffList.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {specialistScheduleRows.length === 0 ? (
          <div className="p-6 rounded-2xl border-2 border-dashed border-theme-main text-center space-y-2">
            <p className="text-xs text-theme-muted font-bold">
              لا توجد مواعيد جلسات مسجلة حالياً ضمن الفلتر المختار.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onOpenAddSession}
                className="px-4 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>إضافة أول جلسة</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-theme-main">
            <table className="w-full text-xs text-right">
              <thead className="bg-theme-sub text-theme-secondary font-black border-b border-theme-main">
                <tr>
                  <th className="p-2.5">الأخصائي</th>
                  <th className="p-2.5">حالة الأخصائي</th>
                  <th className="p-2.5">عنوان الجلسة</th>
                  <th className="p-2.5">التخصص</th>
                  <th className="p-2.5">الفرع</th>
                  <th className="p-2.5">التاريخ</th>
                  <th className="p-2.5">الوقت</th>
                  <th className="p-2.5">حالة الجلسة</th>
                  <th className="p-2.5 text-center">الحالات</th>
                  <th className="p-2.5">ملاحظات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-main">
                {specialistScheduleRows.map((sess) => {
                  const matchedStaff =
                    (sess.specialistId ? staffByIdOrName.byId.get(sess.specialistId) : undefined) ||
                    staffByIdOrName.byName.get((sess.specialistName || '').trim());
                  const resolvedSpecStatus = matchedStaff
                    ? resolveStaffSpecialistStatus(matchedStaff, specialistStatuses).status
                    : sess.specialistStatus || 'حالي نشط';
                  const specMeta = getSpecialistStatusMeta(resolvedSpecStatus);

                  return (
                    <tr
                      key={sess.id}
                      onClick={() => onOpenEntityDetail({ kind: 'session', data: sess })}
                      className="hover:bg-theme-sub/60 cursor-pointer transition"
                    >
                      <td className="p-2.5 font-black text-theme-primary">{sess.specialistName}</td>
                      <td className="p-2.5">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-lg border ${specMeta.badgeClasses}`}
                        >
                          {resolvedSpecStatus}
                        </span>
                      </td>
                      <td className="p-2.5 font-bold text-theme-primary">{sess.title}</td>
                      <td className="p-2.5 text-theme-accent font-bold">{sess.category}</td>
                      <td className="p-2.5 text-theme-secondary">{sess.centerName}</td>
                      <td className="p-2.5 font-mono text-theme-primary">{sess.date}</td>
                      <td className="p-2.5 font-bold text-theme-secondary">{sess.time}</td>
                      <td className="p-2.5">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            sess.status === 'مكتملة'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : sess.status === 'جارية'
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-sky-500/20 text-sky-400'
                          }`}
                        >
                          {sess.status}
                        </span>
                      </td>
                      <td className="p-2.5 text-center font-black text-theme-primary tabular-nums">
                        {sess.casesCount}
                      </td>
                      <td className="p-2.5 text-theme-muted max-w-[180px] truncate">
                        {sess.notes || '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* [C] Table 2: جدول الجلسات لكل فرع */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TableProperties className="w-4 h-4 text-theme-accent" />
            <h3 className="text-sm sm:text-base font-black text-theme-primary">
              جدول الجلسات لكل فرع (الترتيب حسب الفروع)
            </h3>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-bold text-theme-muted">
            <Layers className="w-3.5 h-3.5 text-theme-accent" />
            <span>{branchSessionRows.length} جلسة معروضة</span>
          </div>
        </div>

        {branchSessionRows.length === 0 ? (
          <div className="p-6 rounded-2xl border-2 border-dashed border-theme-main text-center text-xs text-theme-muted font-bold">
            لا توجد جلسات مسجلة في الفروع ضمن الفلتر الحالي.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-theme-main">
            <table className="w-full text-xs text-right">
              <thead className="bg-theme-sub text-theme-secondary font-black border-b border-theme-main">
                <tr>
                  <th className="p-2.5">الفرع</th>
                  <th className="p-2.5">عنوان الجلسة</th>
                  <th className="p-2.5">الأخصائي</th>
                  <th className="p-2.5">التخصص</th>
                  <th className="p-2.5">التاريخ والوقت</th>
                  <th className="p-2.5">الحالة</th>
                  <th className="p-2.5 text-center">عدد الحالات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-main">
                {branchSessionRows.map((row) => (
                  <tr
                    key={`${row.resolvedCenterId}_${row.id}`}
                    onClick={() => onOpenEntityDetail({ kind: 'session', data: row })}
                    className="hover:bg-theme-sub/60 cursor-pointer transition"
                  >
                    <td className="p-2.5 font-black text-theme-accent">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{row.resolvedCenterName}</span>
                      </span>
                    </td>
                    <td className="p-2.5 font-bold text-theme-primary">{row.title}</td>
                    <td className="p-2.5 font-bold text-theme-secondary">{row.specialistName}</td>
                    <td className="p-2.5 text-theme-secondary">{row.category}</td>
                    <td className="p-2.5 font-mono text-theme-primary">
                      {row.date} • {row.time}
                    </td>
                    <td className="p-2.5">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full ${
                          row.status === 'مكتملة'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : row.status === 'جارية'
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-sky-500/20 text-sky-400'
                        }`}
                      >
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        <span>{row.status}</span>
                      </span>
                    </td>
                    <td className="p-2.5 text-center font-black text-theme-primary tabular-nums">
                      {row.casesCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
