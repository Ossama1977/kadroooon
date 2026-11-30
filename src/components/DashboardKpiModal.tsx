// NEW ADDITION - لا تمسح القديم
// Interactive Drill-Down Modal for Dashboard KPI Cards, Branch Day Counters & Header Badges
import React, { useMemo, useState, useEffect } from 'react';
import {
  AttendanceRecord,
  Center,
  PermissionRequest,
  Staff,
} from '../types';
import {
  Building2,
  Clock,
  FileDown,
  Printer,
  Search,
  Smartphone,
  UserCheck,
  UserX,
  Users,
  X,
  Eye,
  AlertTriangle,
  FileCheck2,
} from 'lucide-react';
import { exportPrintablePdfReport, printFormattedHtmlReport } from '../utils/export';
import { ReportPreviewModal, ReportPreviewPayload } from './ReportPreviewModal';
import { isHiddenOnlineDeveloperStaff } from '../utils/authCheck';

export type DashboardKpiModalType =
  | 'present_today'
  | 'absent_today'
  | 'late_today'
  | 'checked_out_today'
  | 'attendance_rate'
  | 'active_staff'
  | 'active_centers'
  | 'bound_devices'
  | 'pending_approvals';

interface DashboardKpiModalProps {
  isOpen: boolean;
  kpiType: DashboardKpiModalType | null;
  todayStr: string;
  initialCenterFilter?: string;
  staff: Staff[];
  centers: Center[];
  attendance: AttendanceRecord[];
  permissions: PermissionRequest[];
  onOpenStaffProfile: (staffId: number) => void;
  onOpenCenterProfile: (centerId: string) => void;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onClose: () => void;
}

const KPI_TITLES: Record<DashboardKpiModalType, string> = {
  present_today: 'قائمة الحاضرين اليوم بالتفصيل',
  absent_today: 'قائمة الغائبين اليوم وأسباب الغياب',
  late_today: 'قائمة المتأخرين اليوم ومدة التأخير',
  checked_out_today: 'قائمة المنصرفين اليوم بالتفصيل',
  attendance_rate: 'تفصيل نسبة الحضور والانضباط حسب الفرع',
  active_staff: 'قائمة الموظفين والأخصائيين النشطين',
  active_centers: 'تفاصيل الفروع والمراكز المعتمدة',
  bound_devices: 'الأجهزة المقترنة وبصمة الجهاز الموثقة',
  pending_approvals: 'الطلبات والموافقات بانتظار الاعتماد',
};

export const DashboardKpiModal: React.FC<DashboardKpiModalProps> = ({
  isOpen,
  kpiType,
  todayStr,
  initialCenterFilter = 'all',
  staff,
  centers,
  attendance,
  permissions,
  onOpenStaffProfile,
  onOpenCenterProfile,
  onShowToast,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [centerFilter, setCenterFilter] = useState(initialCenterFilter || 'all');
  const [previewPayload, setPreviewPayload] = useState<ReportPreviewPayload | null>(null);

  useEffect(() => {
    setCenterFilter(initialCenterFilter || 'all');
    setSearch('');
  }, [kpiType, initialCenterFilter]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const centerMap = useMemo(() => new Map(centers.map((c) => [c.id, c.name])), [centers]);

  const activeStaffInScope = useMemo(() => {
    return staff.filter((s) => {
      if (isHiddenOnlineDeveloperStaff(s) || s.isArchived) return false;
      if (centerFilter !== 'all' && s.centerId !== centerFilter) return false;
      return true;
    });
  }, [staff, centerFilter]);

  const todayAttInScope = useMemo(() => {
    return attendance.filter((a) => {
      if (a.date !== todayStr) return false;
      if (centerFilter !== 'all' && a.centerId !== centerFilter) return false;
      return true;
    });
  }, [attendance, todayStr, centerFilter]);

  const rowsData = useMemo(() => {
    if (!kpiType) return [] as Array<{
      key: string;
      staffId?: number;
      centerId?: string;
      name: string;
      branchName: string;
      col3: string;
      col4: string;
      statusTone: 'emerald' | 'rose' | 'amber' | 'blue' | 'slate';
    }>;

    const q = search.trim().toLowerCase();
    const matchesSearch = (text: string) => !q || text.toLowerCase().includes(q);
    const staffByName = new Map(staff.map((s) => [s.name, s]));

    if (kpiType === 'present_today') {
      const seen = new Set<string>();
      return todayAttInScope
        .filter((a) => a.type === 'حضور')
        .filter((a) => {
          if (seen.has(a.name)) return false;
          seen.add(a.name);
          return true;
        })
        .map((a) => {
          const emp = staff.find((s) => s.id === a.staffId || s.name === a.name);
          const branchName = centerMap.get(a.centerId) || a.centerId;
          return {
            key: `p_${a.id}`,
            staffId: emp?.id || a.staffId,
            centerId: a.centerId,
            name: a.name,
            branchName,
            col3: `وقت الحضور: ${a.timeWithSeconds || a.time}`,
            col4: a.delay > 0 ? `متأخر +${a.delay} د (${a.method})` : `في الموعد (${a.method})`,
            statusTone: (a.delay > 0 ? 'amber' : 'emerald') as 'amber' | 'emerald',
          };
        })
        .filter((r) => matchesSearch(`${r.name} ${r.branchName} ${r.col3} ${r.col4}`));
    }

    if (kpiType === 'late_today') {
      return todayAttInScope
        .filter((a) => a.type === 'حضور' && a.delay > 0)
        .map((a) => {
          const emp = staff.find((s) => s.id === a.staffId || s.name === a.name);
          const branchName = centerMap.get(a.centerId) || a.centerId;
          return {
            key: `l_${a.id}`,
            staffId: emp?.id || a.staffId,
            centerId: a.centerId,
            name: a.name,
            branchName,
            col3: `الحضور: ${a.timeWithSeconds || a.time}`,
            col4: `تأخير ${a.delay} دقيقة`,
            statusTone: 'amber' as const,
          };
        })
        .filter((r) => matchesSearch(`${r.name} ${r.branchName} ${r.col3} ${r.col4}`));
    }

    if (kpiType === 'checked_out_today') {
      const seen = new Set<string>();
      return todayAttInScope
        .filter((a) => a.type === 'انصراف')
        .filter((a) => {
          if (seen.has(a.name)) return false;
          seen.add(a.name);
          return true;
        })
        .map((a) => {
          const emp = staff.find((s) => s.id === a.staffId || s.name === a.name);
          const branchName = centerMap.get(a.centerId) || a.centerId;
          return {
            key: `co_${a.id}`,
            staffId: emp?.id || a.staffId,
            centerId: a.centerId,
            name: a.name,
            branchName,
            col3: `وقت الانصراف: ${a.timeWithSeconds || a.time}`,
            col4: `طريقة التسجيل: ${a.method}`,
            statusTone: 'blue' as const,
          };
        })
        .filter((r) => matchesSearch(`${r.name} ${r.branchName} ${r.col3} ${r.col4}`));
    }

    if (kpiType === 'absent_today') {
      const presentNames = new Set(
        todayAttInScope.filter((a) => a.type === 'حضور').map((a) => a.name)
      );
      return activeStaffInScope
        .filter((s) => !presentNames.has(s.name))
        .map((s) => {
          const branchName = centerMap.get(s.centerId) || s.centerId;
          const leave = permissions.find(
            (p) =>
              (p.staffName === s.name || p.staffId === s.id) &&
              p.status !== 'مرفوض' &&
              (!p.from || p.from <= todayStr) &&
              (!p.to || p.to >= todayStr)
          );
          const reasonText = leave
            ? `${leave.type} (${leave.status}): ${leave.reason || 'إذن/إجازة'}`
            : s.status === 'إجازة'
            ? 'إجازة مسجلة بملف الموظف'
            : 'غياب بدون تسجيل حضور أو إذن';
          return {
            key: `ab_${s.id}`,
            staffId: s.id,
            centerId: s.centerId,
            name: s.name,
            branchName,
            col3: s.jobTitle || s.hierarchy,
            col4: reasonText,
            statusTone: (leave ? 'blue' : 'rose') as 'blue' | 'rose',
          };
        })
        .filter((r) => matchesSearch(`${r.name} ${r.branchName} ${r.col3} ${r.col4}`));
    }

    if (kpiType === 'active_centers' || kpiType === 'attendance_rate') {
      return centers
        .filter((c) => centerFilter === 'all' || c.id === centerFilter)
        .map((c) => {
          const cStaff = staff.filter(
            (s) => s.centerId === c.id && !s.isArchived && !isHiddenOnlineDeveloperStaff(s)
          );
          const cPresent = new Set(
            attendance
              .filter((a) => a.centerId === c.id && a.date === todayStr && a.type === 'حضور')
              .map((a) => a.name)
          ).size;
          const rate = cStaff.length > 0 ? Math.round((cPresent / cStaff.length) * 100) : 0;
          return {
            key: `c_${c.id}`,
            centerId: c.id,
            name: c.name,
            branchName: c.city || 'البحيرة',
            col3: `الحاضرون: ${cPresent} من ${cStaff.length}`,
            col4: `نسبة الانضباط: ${rate}%`,
            statusTone: (rate >= 75 ? 'emerald' : rate >= 40 ? 'amber' : 'rose') as
              | 'emerald'
              | 'amber'
              | 'rose',
          };
        })
        .filter((r) => matchesSearch(`${r.name} ${r.branchName} ${r.col3} ${r.col4}`));
    }

    if (kpiType === 'bound_devices') {
      return activeStaffInScope
        .filter((s) => Boolean(s.boundDeviceId))
        .map((s) => ({
          key: `dev_${s.id}`,
          staffId: s.id,
          centerId: s.centerId,
          name: s.name,
          branchName: centerMap.get(s.centerId) || s.centerId,
          col3: `Device ID: ${s.boundDeviceId}`,
          col4: s.jobTitle || s.hierarchy,
          statusTone: 'slate' as const,
        }))
        .filter((r) => matchesSearch(`${r.name} ${r.branchName} ${r.col3} ${r.col4}`));
    }

    if (kpiType === 'pending_approvals') {
      const list: Array<{
        key: string;
        staffId?: number;
        centerId?: string;
        name: string;
        branchName: string;
        col3: string;
        col4: string;
        statusTone: 'emerald' | 'rose' | 'amber' | 'blue' | 'slate';
      }> = [];

      permissions
        .filter((p) => p.status === 'معلق' && (centerFilter === 'all' || p.centerId === centerFilter))
        .forEach((p) => {
          const emp = staffByName.get(p.staffName);
          list.push({
            key: `perm_${p.id}`,
            staffId: p.staffId || emp?.id,
            centerId: p.centerId,
            name: p.staffName,
            branchName: centerMap.get(p.centerId) || p.centerId,
            col3: `${p.type} (${p.from} ← ${p.to || p.from})`,
            col4: p.reason || 'بانتظار مراجعة المدير',
            statusTone: 'amber',
          });
        });

      attendance
        .filter(
          (a) =>
            a.managerApprovalStatus === 'pending' &&
            (centerFilter === 'all' || a.centerId === centerFilter)
        )
        .forEach((a) => {
          const emp = staffByName.get(a.name);
          list.push({
            key: `gps_${a.id}`,
            staffId: a.staffId || emp?.id,
            centerId: a.centerId,
            name: a.name,
            branchName: centerMap.get(a.centerId) || a.centerId,
            col3: `بصمة خارج النطاق (${a.distanceMeters || 0}م) • ${a.date}`,
            col4: a.timeWithSeconds || a.time,
            statusTone: 'rose',
          });
        });

      return list.filter((r) => matchesSearch(`${r.name} ${r.branchName} ${r.col3} ${r.col4}`));
    }

    // active_staff
    return activeStaffInScope
      .map((s) => {
        const isPresent = todayAttInScope.some((a) => a.type === 'حضور' && a.name === s.name);
        return {
          key: `st_${s.id}`,
          staffId: s.id,
          centerId: s.centerId,
          name: s.name,
          branchName: centerMap.get(s.centerId) || s.centerId,
          col3: s.jobTitle || s.hierarchy,
          col4: isPresent ? 'حاضر اليوم ✓' : s.status || 'نشط',
          statusTone: (isPresent ? 'emerald' : 'slate') as 'emerald' | 'slate',
        };
      })
      .filter((r) => matchesSearch(`${r.name} ${r.branchName} ${r.col3} ${r.col4}`));
  }, [
    kpiType,
    search,
    staff,
    centers,
    centerFilter,
    activeStaffInScope,
    todayAttInScope,
    attendance,
    permissions,
    centerMap,
    todayStr,
  ]);

  if (!isOpen || !kpiType) return null;

  const title = KPI_TITLES[kpiType];
  const scopeLabel =
    centerFilter === 'all' ? 'جميع الفروع المعتمدة بالبحيرة' : centerMap.get(centerFilter) || centerFilter;

  const buildReportHtml = () => {
    const trs = rowsData
      .map(
        (r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${r.name}</td>
        <td>${r.branchName}</td>
        <td>${r.col3}</td>
        <td>${r.col4}</td>
      </tr>`
      )
      .join('');
    return `
      <p><strong>النطاق:</strong> ${scopeLabel} • <strong>التاريخ:</strong> ${todayStr} • <strong>الإجمالي:</strong> ${rowsData.length}</p>
      <table>
        <thead>
          <tr><th>م</th><th>الاسم / الفرع</th><th>الفرع / المدينة</th><th>البيان الأساسي</th><th>الحالة / التفاصيل</th></tr>
        </thead>
        <tbody>${trs || '<tr><td colspan="5" style="text-align:center;">لا توجد بيانات مطابقة</td></tr>'}</tbody>
      </table>`;
  };

  const handleDirectPrint = () => {
    printFormattedHtmlReport(title, buildReportHtml());
  };

  const handleDirectPdf = () => {
    exportPrintablePdfReport(title, buildReportHtml(), `kadroooon_${kpiType}`);
    onShowToast?.('تم تجهيز وتحميل ملف التقرير القابل للطباعة PDF بنجاح', 'success');
  };

  const handleOpenPreview = () => {
    setPreviewPayload({
      title,
      scopeLabel,
      periodLabel: `تاريخ ${todayStr}`,
      filenamePrefix: `kadroooon_${kpiType}`,
      summaryStats: [
        { label: 'إجمالي العناصر', value: rowsData.length },
        { label: 'النطاق', value: scopeLabel },
      ],
      columns: [
        { id: 'name', label: 'الاسم / الجهة', type: 'text' },
        { id: 'branch', label: 'الفرع / المدينة', type: 'text' },
        { id: 'col3', label: 'البيان', type: 'text' },
        { id: 'col4', label: 'التفاصيل', type: 'text' },
      ],
      rows: rowsData.map((r) => [r.name, r.branchName, r.col3, r.col4]),
    });
  };

  const HeaderIcon =
    kpiType === 'present_today'
      ? UserCheck
      : kpiType === 'absent_today'
      ? UserX
      : kpiType === 'late_today'
      ? Clock
      : kpiType === 'active_centers'
      ? Building2
      : kpiType === 'bound_devices'
      ? Smartphone
      : kpiType === 'pending_approvals'
      ? FileCheck2
      : Users;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="mobile-bottom-sheet bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-4xl max-h-[88vh] flex flex-col gap-4 shadow-2xl text-theme-primary"
        >
          <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto" />

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme-main pb-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-theme-accent-light border border-theme-accent/40 text-theme-accent flex items-center justify-center shrink-0">
                <HeaderIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-theme-primary">{title}</h3>
                <p className="text-xs text-theme-secondary tabular-nums">
                  {scopeLabel} • {todayStr} • الإجمالي: <strong>{rowsData.length}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleOpenPreview}
                className="px-3 py-2 rounded-xl bg-theme-sub border border-theme-main hover:border-theme-accent text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-theme-accent" />
                <span>معاينة</span>
              </button>
              <button
                type="button"
                onClick={handleDirectPrint}
                className="px-3 py-2 rounded-xl bg-theme-sub border border-theme-main hover:border-theme-accent text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-theme-accent" />
                <span>طباعة</span>
              </button>
              <button
                type="button"
                onClick={handleDirectPdf}
                className="liquid-btn px-3 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-theme-sub border border-theme-main text-theme-secondary hover:text-theme-primary cursor-pointer"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search + Branch Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-theme-muted absolute right-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالاسم، الفرع، الوقت، أو السبب..."
                className="w-full bg-theme-sub border border-theme-main text-theme-primary pr-9 pl-3 py-2.5 rounded-xl focus:outline-none focus:border-theme-accent"
              />
            </div>
            <select
              value={centerFilter}
              onChange={(e) => setCenterFilter(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
            >
              <option value="all">جميع الفروع ({centers.length})</option>
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Clickable Records Table / Cards */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
            {rowsData.length === 0 ? (
              <div className="p-8 rounded-2xl bg-theme-sub border border-dashed border-theme-main text-center space-y-1">
                <AlertTriangle className="w-6 h-6 text-theme-muted mx-auto" />
                <p className="text-sm font-black text-theme-primary">لا توجد سجلات مطابقة لهذا المؤشر</p>
                <p className="text-xs text-theme-muted">جرّب تغيير فلتر الفرع أو كلمة البحث.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-theme-main">
                <table className="w-full text-right text-xs border-collapse">
                  <thead className="bg-theme-sub text-theme-secondary font-black border-b border-theme-main">
                    <tr>
                      <th className="p-3">#</th>
                      <th className="p-3">الاسم / الجهة</th>
                      <th className="p-3">الفرع / المدينة</th>
                      <th className="p-3">البيان</th>
                      <th className="p-3">التفاصيل / الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-main tabular-nums">
                    {rowsData.map((row, idx) => (
                      <tr
                        key={row.key}
                        onClick={() => {
                          if ('staffId' in row && row.staffId) {
                            onOpenStaffProfile(row.staffId);
                          } else if ('centerId' in row && row.centerId) {
                            onOpenCenterProfile(row.centerId);
                          }
                        }}
                        className="hover:bg-theme-sub/80 transition cursor-pointer"
                      >
                        <td className="p-3 font-mono text-theme-muted">{idx + 1}</td>
                        <td className="p-3 font-black text-theme-accent hover:underline">
                          {row.name}
                        </td>
                        <td className="p-3 text-theme-secondary font-bold">{row.branchName}</td>
                        <td className="p-3 text-theme-primary font-mono">{row.col3}</td>
                        <td className="p-3">
                          <span
                            className={`font-bold ${
                              row.statusTone === 'emerald'
                                ? 'text-emerald-400'
                                : row.statusTone === 'rose'
                                ? 'text-rose-400'
                                : row.statusTone === 'amber'
                                ? 'text-amber-400'
                                : row.statusTone === 'blue'
                                ? 'text-blue-400'
                                : 'text-theme-secondary'
                            }`}
                          >
                            {row.col4}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      <ReportPreviewModal
        isOpen={Boolean(previewPayload)}
        onClose={() => setPreviewPayload(null)}
        report={previewPayload}
        onShowToast={onShowToast}
      />
    </>
  );
};
