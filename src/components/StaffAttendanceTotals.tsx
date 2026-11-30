import React, { useState, useMemo } from 'react';
import { Staff, Center, AttendanceRecord, PermissionRequest } from '../types';
import {
  Calendar,
  Clock,
  AlertCircle,
  FileCheck2,
  Download,
  Filter,
  Search,
  CheckCircle2,
  CalendarRange,
  Users,
  ChevronDown,
  Building2,
  TrendingUp,
  Percent,
} from 'lucide-react';
import { downloadGenuineXlsx, downloadSmartExcel } from '../utils/staffExportImport';
import { downloadCSV } from '../utils/export';
import { HierarchyBadge } from './HierarchyBadge';
import { ReportPreviewModal, ReportPreviewPayload } from './ReportPreviewModal';
import { getRecordSessionsCount, isOfficialAttendanceRecord } from '../utils/sessionsHelper';

interface StaffAttendanceTotalsProps {
  staff: Staff[];
  centers: Center[];
  attendance: AttendanceRecord[];
  permissions: PermissionRequest[];
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export type TimeframePeriod = 'week' | 'month' | 'year' | 'custom';

export const StaffAttendanceTotals: React.FC<StaffAttendanceTotalsProps> = ({
  staff,
  centers,
  attendance,
  permissions,
  onShowToast,
}) => {
  const [period, setPeriod] = useState<TimeframePeriod>('month');
  const [selectedCenter, setSelectedCenter] = useState<string>('all');
  const [selectedHierarchy, setSelectedHierarchy] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [previewReport, setPreviewReport] = useState<ReportPreviewPayload | null>(null);

  // Custom date range state
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const startOfMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;

  const [customStartDate, setCustomStartDate] = useState<string>(startOfMonthStr);
  const [customEndDate, setCustomEndDate] = useState<string>(todayStr);

  const centerMap = useMemo(() => new Map(centers.map((c) => [c.id, c.name])), [centers]);

  // Compute active date range boundaries based on selected period
  const { startDate, endDate, periodLabel, expectedWorkDays } = useMemo(() => {
    const now = new Date();
    let start = new Date();
    let end = new Date();
    let label = '';

    if (period === 'week') {
      start.setDate(now.getDate() - 6);
      label = `الأسبوع الحالي (${start.toLocaleDateString('ar-EG')} - ${end.toLocaleDateString('ar-EG')})`;
    } else if (period === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      label = `الشهر الحالي (${now.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })})`;
    } else if (period === 'year') {
      start = new Date(now.getFullYear(), 0, 1);
      label = `السنة الحالية (${now.getFullYear()})`;
    } else {
      start = new Date(customStartDate || todayStr);
      end = new Date(customEndDate || todayStr);
      label = `فترة مخصصة (${start.toLocaleDateString('ar-EG')} - ${end.toLocaleDateString('ar-EG')})`;
    }

    const startStr = start.toISOString().slice(0, 10);
    const endStr = end.toISOString().slice(0, 10);

    let workDaysCount = 0;
    const cur = new Date(start);
    while (cur <= end) {
      const dayOfWeek = cur.getDay();
      if (dayOfWeek !== 5) {
        workDaysCount++;
      }
      cur.setDate(cur.getDate() + 1);
    }
    const safeWorkDays = Math.max(workDaysCount, 1);

    return {
      startDate: startStr,
      endDate: endStr,
      periodLabel: label,
      expectedWorkDays: safeWorkDays,
    };
  }, [period, customStartDate, customEndDate, todayStr]);

  const filteredStaff = useMemo(() => {
    return staff.filter((s) => {
      if (selectedCenter !== 'all' && s.centerId !== selectedCenter) return false;
      if (selectedHierarchy !== 'all' && s.hierarchy !== selectedHierarchy && s.jobTitle !== selectedHierarchy)
        return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesName = s.name.toLowerCase().includes(q);
        const matchesPhone = s.phone.includes(q);
        const matchesCode = s.code?.toLowerCase().includes(q);
        const matchesSpec = s.spec.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesCode && !matchesSpec) return false;
      }
      return true;
    });
  }, [staff, selectedCenter, selectedHierarchy, searchQuery]);

  const staffTotals = useMemo(() => {
    const periodAttendance = attendance.filter((a) => {
      return isOfficialAttendanceRecord(a) && a.date >= startDate && a.date <= endDate;
    });

    const periodPermissions = permissions.filter((p) => {
      const createdDate = p.createdAt?.slice(0, 10) || p.from?.slice(0, 10) || todayStr;
      return createdDate >= startDate && createdDate <= endDate && p.status === 'مقبول';
    });

    return filteredStaff.map((s) => {
      const staffLogs = periodAttendance.filter(
        (a) => a.name === s.name || (a.staffId && a.staffId === s.id) || (a.employeeId && a.employeeId === s.id)
      );

      const attendedDatesSet = new Set<string>();
      let delayMinutesTotal = 0;
      let delayCount = 0;
      let sessionsTotal = 0;

      staffLogs.forEach((log) => {
        if (log.type === 'حضور' || log.time) {
          attendedDatesSet.add(log.date);
        }
        if (log.delay && log.delay > 0) {
          delayMinutesTotal += log.delay;
          delayCount++;
        }
        sessionsTotal += getRecordSessionsCount(log);
      });

      const attendanceDays = attendedDatesSet.size;

      const staffPerms = periodPermissions.filter(
        (p) => p.staffName === s.name || (p.staffId && p.staffId === s.id)
      );

      let permissionHours = 0;
      let permissionDays = 0;
      staffPerms.forEach((p) => {
        if (p.type === 'استئذان ساعات') {
          permissionHours += 2;
        } else {
          permissionDays += 1;
        }
      });

      const rawAbsence = Math.max(expectedWorkDays - attendanceDays - permissionDays, 0);
      const absenceDays = Math.min(rawAbsence, expectedWorkDays);

      const commitmentRate = Math.min(
        Math.round(((attendanceDays + permissionDays * 0.5) / expectedWorkDays) * 100),
        100
      );

      return {
        staff: s,
        centerName: centerMap.get(s.centerId) || s.centerId,
        attendanceDays,
        sessionsTotal,
        delayMinutesTotal,
        delayCount,
        absenceDays,
        permissionsCount: staffPerms.length,
        permissionHours,
        permissionDays,
        commitmentRate: isNaN(commitmentRate) ? 100 : commitmentRate,
      };
    });
  }, [filteredStaff, attendance, permissions, startDate, endDate, expectedWorkDays, centerMap, todayStr]);

  const overallKPIs = useMemo(() => {
    let totalAttDays = 0;
    let totalSessions = 0;
    let totalDelaysMins = 0;
    let totalAbsDays = 0;
    let totalPermCount = 0;

    staffTotals.forEach((t) => {
      totalAttDays += t.attendanceDays;
      totalSessions += t.sessionsTotal;
      totalDelaysMins += t.delayMinutesTotal;
      totalAbsDays += t.absenceDays;
      totalPermCount += t.permissionsCount;
    });

    const avgCommitment =
      staffTotals.length > 0
        ? Math.round(
            staffTotals.reduce((acc, curr) => acc + curr.commitmentRate, 0) / staffTotals.length
          )
        : 100;

    return {
      totalAttDays,
      totalSessions,
      totalDelaysMins,
      totalAbsDays,
      totalPermCount,
      avgCommitment,
    };
  }, [staffTotals]);

  const handleOpenPreview = () => {
    setPreviewReport({
      title: `كشف إجماليات الحضور والجلسات والتأخير والغياب (${periodLabel})`,
      scopeLabel:
        selectedCenter === 'all'
          ? 'كافة فروع kadroooon - مراكز تأهيل البحيرة الـ 4'
          : centerMap.get(selectedCenter) || selectedCenter,
      periodLabel,
      filenamePrefix: `اجماليات_kadroooon_البحيرة_${period}`,
      summaryStats: [
        { label: 'أيام الحضور', value: overallKPIs.totalAttDays },
        { label: 'إجمالي الجلسات', value: overallKPIs.totalSessions },
        { label: 'أيام الغياب', value: overallKPIs.totalAbsDays },
        { label: 'نسبة الالتزام', value: `${overallKPIs.avgCommitment}%` },
      ],
      columns: [
        { id: 'name', label: 'الاسم', type: 'text' },
        { id: 'jobTitle', label: 'الوظيفة', type: 'text' },
        { id: 'centerName', label: 'الفرع', type: 'text' },
        { id: 'attCount', label: 'أيام الحضور', type: 'number' },
        { id: 'sessionsCount', label: 'عدد الجلسات', type: 'number' },
        { id: 'absCount', label: 'أيام الغياب', type: 'number' },
        { id: 'delayCount', label: 'التأخير (دقيقة)', type: 'number' },
        { id: 'rate', label: 'نسبة الالتزام', type: 'text' },
      ],
      rows: staffTotals.map((item) => [
        item.staff.name,
        item.staff.jobTitle || item.staff.hierarchy,
        item.centerName,
        item.attendanceDays,
        item.sessionsTotal,
        item.absenceDays,
        item.delayMinutesTotal,
        `${item.commitmentRate}%`,
      ]),
    });
  };

  const handleExportSmartExcel = () => {
    const filename = `اجمالي_حضور_وغياب_الكادر_${period}_${todayStr}`;
    const title = `كشف إجماليات الحضور والتأخير والغياب والاستئذان لكل موظف (${periodLabel})`;

    const metaRows = [
      { label: 'الفترة المحسوبة', value: periodLabel },
      { label: 'أيام العمل الرسمية بالفترة', value: `${expectedWorkDays} يوم عمل (بدون الجمعة)` },
      {
        label: 'نطاق الفرع',
        value: selectedCenter === 'all' ? 'كافة فروع مراكز تأهيل البحيرة الـ 4' : centerMap.get(selectedCenter) || selectedCenter,
      },
      { label: 'إجمالي عدد الكادر المستخرج', value: `${staffTotals.length} موظف` },
      {
        label: 'تاريخ وساعة الاستخراج',
        value: `${new Date().toLocaleDateString('ar-EG')} - ${new Date().toLocaleTimeString('ar-EG')}`,
      },
    ];

    const headers = [
      'م',
      'كود الموظف',
      'الاسم',
      'الفرع',
      'الوظيفة',
      'أيام الحضور الفعلية',
      'عدد الجلسات',
      'نسبة الالتزام %',
      'إجمالي التأخير (دقائق)',
      'مرات التأخير',
      'أيام الغياب',
      'الاستئذانات المعتمدة',
      'حالة الانضباط',
    ];

    const fieldTypes: ('text' | 'number' | 'currency' | 'phone' | 'badge')[] = [
      'number',
      'text',
      'text',
      'text',
      'text',
      'number',
      'number',
      'text',
      'number',
      'number',
      'number',
      'text',
      'badge',
    ];

    const rows: (string | number)[][] = staffTotals.map((item, idx) => {
      let statusBadge = 'منضبط ومتميز';
      if (item.commitmentRate < 75 || item.absenceDays >= 3) {
        statusBadge = 'يحتاج متابعة وتنبيه';
      } else if (item.delayMinutesTotal > 60) {
        statusBadge = 'تأخير متكرر';
      }

      return [
        idx + 1,
        item.staff.code || `SP-${1000 + item.staff.id}`,
        item.staff.name,
        item.centerName,
        item.staff.jobTitle || item.staff.hierarchy,
        item.attendanceDays,
        item.sessionsTotal,
        `${item.commitmentRate}%`,
        item.delayMinutesTotal,
        item.delayCount,
        item.absenceDays,
        `${item.permissionsCount} طلب (${item.permissionHours}س)`,
        statusBadge,
      ];
    });

    const summaryRow: (string | number)[] = [
      'الإجمالي العام',
      '-',
      `عدد الكادر: ${staffTotals.length}`,
      '-',
      '-',
      overallKPIs.totalAttDays,
      overallKPIs.totalSessions,
      `متوسط: ${overallKPIs.avgCommitment}%`,
      overallKPIs.totalDelaysMins,
      '-',
      overallKPIs.totalAbsDays,
      `${overallKPIs.totalPermCount} استئذان`,
      'تقرير معتمد',
    ];

    void downloadGenuineXlsx({
      filename,
      title,
      metaRows,
      headers,
      rows,
      fieldTypes,
      summaryRow,
    });
    downloadSmartExcel(filename, title, metaRows, headers, rows, fieldTypes, summaryRow);
    onShowToast?.('تم تصدير كشف الإجماليات بنجاح بتنسيق Excel (.xlsx)!', 'success');
  };

  const handleExportCSV = () => {
    const filename = `تقرير_اجمالي_الحضور_والتأخير_${period}_${todayStr}`;
    const rows: string[][] = [
      ['kadroooon - مراكز تأهيل البحيرة — مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة'],
      [`كشف إجماليات الحضور والجلسات والتأخير والغياب والاستئذان لكل موظف (${periodLabel})`],
      [`نطاق الفرع: ${selectedCenter === 'all' ? 'كافة الفروع' : centerMap.get(selectedCenter)}`],
      [],
      [
        'م',
        'كود الموظف',
        'الاسم',
        'الفرع',
        'الوظيفة',
        'أيام الحضور',
        'عدد الجلسات',
        'نسبة الالتزام %',
        'دقائق التأخير',
        'أيام الغياب',
        'عدد الاستئذانات',
      ],
    ];

    staffTotals.forEach((t, i) => {
      rows.push([
        String(i + 1),
        t.staff.code || `SP-${1000 + t.staff.id}`,
        t.staff.name,
        t.centerName,
        t.staff.jobTitle || t.staff.hierarchy,
        String(t.attendanceDays),
        String(t.sessionsTotal),
        `${t.commitmentRate}%`,
        String(t.delayMinutesTotal),
        String(t.absenceDays),
        String(t.permissionsCount),
      ]);
    });

    downloadCSV(filename, rows);
    onShowToast?.('تم تصدير التقرير بنجاح بصيغة CSV!', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Top Banner Card */}
      <div className="bg-gradient-to-br from-[#0F1E3A] via-[#14284d] to-[#0F1E3A] border-2 border-[#E9B44C]/40 rounded-3xl p-4 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-64 h-64 bg-[#E9B44C]/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          {/* Header Title + Action Buttons */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-slate-700/60 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#E9B44C]/20 border border-[#E9B44C]/50 text-[#E9B44C] flex items-center justify-center shrink-0 shadow-lg shadow-[#E9B44C]/10">
                <CalendarRange className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-xl font-black text-white">
                    إجمالي أيام الحضور والتأخير والغياب والاستئذان لكل موظف
                  </h3>
                  <span className="text-[10px] bg-[#E9B44C] text-[#0A1020] font-black px-2 py-0.5 rounded">
                    أسبوع • شهر • سنة
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  رصد تراكمي دقيق لمعدلات الانضباط والحركات المعتمدة لكل موظف بفروع kadroooon - مراكز تأهيل البحيرة
                </p>
              </div>
            </div>

            {/* Export Buttons */}
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <button
                onClick={handleOpenPreview}
                className="flex-1 md:flex-none bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs px-3.5 py-2.5 rounded-xl transition shadow-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4" />
                <span>معاينة وطباعة / PDF</span>
              </button>

              <button
                onClick={handleExportSmartExcel}
                className="flex-1 md:flex-none bg-[#E9B44C] hover:bg-[#d89f35] text-[#0A1020] font-black text-xs px-3.5 py-2.5 rounded-xl transition shadow-lg shadow-[#E9B44C]/20 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Download className="w-4 h-4" />
                <span>تصدير Excel (.xlsx)</span>
              </button>

              <button
                onClick={handleExportCSV}
                className="bg-[#0A1020] hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs px-3 py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#E9B44C]" />
                <span className="hidden sm:inline">CSV</span>
              </button>
            </div>
          </div>

          <ReportPreviewModal
            isOpen={Boolean(previewReport)}
            onClose={() => setPreviewReport(null)}
            report={previewReport}
            onShowToast={onShowToast}
          />

          {/* Timeframe Selector Tabs (أسبوع / شهر / سنة / مخصص) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 bg-[#0A1020] p-1 rounded-2xl border border-slate-800 text-xs font-bold">
              <button
                onClick={() => setPeriod('week')}
                className={`px-3 sm:px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                  period === 'week'
                    ? 'bg-[#E9B44C] text-[#0A1020] font-black shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>أسبوعي (7 أيام)</span>
              </button>

              <button
                onClick={() => setPeriod('month')}
                className={`px-3 sm:px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                  period === 'month'
                    ? 'bg-[#E9B44C] text-[#0A1020] font-black shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>شهري (الشهر الحالي)</span>
              </button>

              <button
                onClick={() => setPeriod('year')}
                className={`px-3 sm:px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                  period === 'year'
                    ? 'bg-[#E9B44C] text-[#0A1020] font-black shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                <span>سنوي ({new Date().getFullYear()})</span>
              </button>

              <button
                onClick={() => setPeriod('custom')}
                className={`px-3 sm:px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                  period === 'custom'
                    ? 'bg-[#E9B44C] text-[#0A1020] font-black shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>فترة مخصصة</span>
              </button>
            </div>

            <div className="text-xs text-[#E9B44C] font-bold bg-[#0A1020] border border-slate-800 px-3 py-1.5 rounded-xl">
              <span>{periodLabel}</span>
              <span className="text-slate-400 mr-2">({expectedWorkDays} يوم عمل)</span>
            </div>
          </div>

          {/* Custom Date Pickers if selected */}
          {period === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">من تاريخ:</label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full bg-[#0A1020] border border-slate-700 text-white p-2 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="text-slate-300 font-bold block mb-1">إلى تاريخ:</label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full bg-[#0A1020] border border-slate-700 text-white p-2 rounded-xl text-xs"
                />
              </div>
            </div>
          )}

          {/* Filter Bar (Center + Hierarchy + Search) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 text-xs">
            <div>
              <label className="text-slate-300 font-bold block mb-1">تصفية المركز:</label>
              <select
                value={selectedCenter}
                onChange={(e) => setSelectedCenter(e.target.value)}
                className="w-full bg-[#0A1020] border border-slate-700 text-white p-2 rounded-xl font-bold"
              >
                <option value="all">كافة مراكز تأهيل البحيرة الـ 4</option>
                {centers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-slate-300 font-bold block mb-1">تصفية الكادر:</label>
              <select
                value={selectedHierarchy}
                onChange={(e) => setSelectedHierarchy(e.target.value)}
                className="w-full bg-[#0A1020] border border-slate-700 text-white p-2 rounded-xl font-bold"
              >
                <option value="all">كافة الكوادر الوظيفية</option>
                <option value="مدير عام">مدير عام</option>
                <option value="مدير المركز">مدير المركز</option>
                <option value="أخصائي">أخصائي تأهيل</option>
                <option value="عامل">عامل وخدمات</option>
              </select>
            </div>

            <div className="relative">
              <label className="text-slate-300 font-bold block mb-1">بحث سريع:</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو الكود..."
                  className="w-full bg-[#0A1020] text-white pr-8 pl-3 py-2 rounded-xl border border-slate-700 text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Aggregate KPI Summary Cards (إجمالي الأرقام للفترة المحددة) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {/* 1. أيام الحضور */}
        <div className="bg-[#0F1E3A] border border-emerald-500/30 rounded-2xl p-3.5 shadow-lg flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block font-bold">إجمالي أيام الحضور</span>
            <span className="text-base sm:text-lg font-black text-emerald-400">
              {overallKPIs.totalAttDays} يوم
            </span>
          </div>
        </div>

        {/* 1.5 إجمالي عدد الجلسات */}
        <div className="bg-[#0F1E3A] border border-[#E9B44C]/40 rounded-2xl p-3.5 shadow-lg flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E9B44C]/20 text-[#E9B44C] flex items-center justify-center shrink-0 font-black">
            #
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block font-bold">إجمالي عدد الجلسات</span>
            <span className="text-base sm:text-lg font-black text-[#E9B44C]">
              {overallKPIs.totalSessions} جلسة
            </span>
          </div>
        </div>

        {/* 2. دقائق التأخير */}
        <div className="bg-[#0F1E3A] border border-amber-500/30 rounded-2xl p-3.5 shadow-lg flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block font-bold">إجمالي التأخير المسجل</span>
            <span className="text-base sm:text-lg font-black text-amber-400">
              {overallKPIs.totalDelaysMins} دقيقة
            </span>
          </div>
        </div>

        {/* 3. أيام الغياب */}
        <div className="bg-[#0F1E3A] border border-rose-500/30 rounded-2xl p-3.5 shadow-lg flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block font-bold">إجمالي أيام الغياب</span>
            <span className="text-base sm:text-lg font-black text-rose-400">
              {overallKPIs.totalAbsDays} يوم
            </span>
          </div>
        </div>

        {/* 4. الاستئذانات المعتمدة */}
        <div className="bg-[#0F1E3A] border border-blue-500/30 rounded-2xl p-3.5 shadow-lg flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block font-bold">الاستئذانات المعتمدة</span>
            <span className="text-base sm:text-lg font-black text-blue-400">
              {overallKPIs.totalPermCount} طلب
            </span>
          </div>
        </div>
      </div>

      {/* Cadre Breakdown Container: Table for Desktop, Adaptive Cards for Mobile */}
      <div className="bg-[#0F1E3A] border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-slate-800">
          <div>
            <h4 className="font-extrabold text-sm sm:text-base text-white">
              بيان تفصيلي لكل كادر ({staffTotals.length} أخصائي / موظف)
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              مقارنة أيام الحضور الفعلية مقابل أيام العمل الرسمية والتأخير والاستئذان
            </p>
          </div>
          <span className="text-xs text-[#E9B44C] font-bold bg-[#E9B44C]/10 px-3 py-1 rounded-xl border border-[#E9B44C]/30">
            متوسط الالتزام: {overallKPIs.avgCommitment}%
          </span>
        </div>

        {/* 1. Mobile Cards View (Visible on screens < 768px to ensure flawless mobile UX) */}
        <div className="grid grid-cols-1 gap-3 md:hidden">
          {staffTotals.map((item, idx) => (
            <div
              key={item.staff.id}
              className="bg-[#0A1020] border border-slate-800 rounded-2xl p-4 space-y-3"
            >
              {/* Staff Header */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-[#E9B44C] font-bold">
                      {item.staff.code || `SP-${1000 + item.staff.id}`}
                    </span>
                    <h5 className="font-bold text-sm text-white">{item.staff.name}</h5>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <HierarchyBadge hierarchy={item.staff.hierarchy} compact={true} />
                    <span className="text-[10px] text-slate-400">
                      {item.centerName} • {item.staff.spec}
                    </span>
                  </div>
                </div>
                <div className="text-left">
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                      item.commitmentRate >= 90
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : item.commitmentRate >= 75
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {item.commitmentRate}% التزام
                  </span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    item.commitmentRate >= 90
                      ? 'bg-emerald-400'
                      : item.commitmentRate >= 75
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                  }`}
                  style={{ width: `${item.commitmentRate}%` }}
                />
              </div>

              {/* 5 Metrics Grid */}
              <div className="grid grid-cols-5 gap-1.5 text-center text-xs pt-1">
                <div className="bg-[#0F1E3A] p-2 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-bold">حضور</span>
                  <span className="font-black text-emerald-400">{item.attendanceDays}</span>
                </div>

                <div className="bg-[#0F1E3A] p-2 rounded-xl border border-[#E9B44C]/30">
                  <span className="text-[10px] text-[#E9B44C] block font-bold">جلسات</span>
                  <span className="font-black text-[#E9B44C]">{item.sessionsTotal}</span>
                </div>

                <div className="bg-[#0F1E3A] p-2 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-bold">تأخير</span>
                  <span
                    className={`font-black ${
                      item.delayMinutesTotal > 0 ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  >
                    {item.delayMinutesTotal} د
                  </span>
                </div>

                <div className="bg-[#0F1E3A] p-2 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-bold">غياب</span>
                  <span
                    className={`font-black ${
                      item.absenceDays > 0 ? 'text-rose-400' : 'text-slate-400'
                    }`}
                  >
                    {item.absenceDays}
                  </span>
                </div>

                <div className="bg-[#0F1E3A] p-2 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-bold">استئذان</span>
                  <span className="font-black text-blue-400">
                    {item.permissionsCount}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 2. Desktop Table View (Hidden on mobile to avoid horizontal squishing) */}
        <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-800 bg-[#0A1020]">
          <table className="w-full text-right text-xs text-slate-300">
            <thead className="bg-[#0b162c] text-slate-400 text-[11px] font-bold border-b border-slate-800">
              <tr>
                <th className="p-3">م</th>
                <th className="p-3">الكود</th>
                <th className="p-3">اسم الأخصائي</th>
                <th className="p-3">المركز</th>
                <th className="p-3">المسمى</th>
                <th className="p-3">أيام الحضور</th>
                <th className="p-3">عدد الجلسات</th>
                <th className="p-3">نسبة الالتزام</th>
                <th className="p-3">التأخير (دقيقة)</th>
                <th className="p-3">أيام الغياب</th>
                <th className="p-3">الاستئذانات</th>
                <th className="p-3">حالة الانضباط</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {staffTotals.map((item, idx) => (
                <tr key={item.staff.id} className="hover:bg-slate-800/30 transition">
                  <td className="p-3 font-mono text-slate-400">{idx + 1}</td>
                  <td className="p-3 font-mono text-[#E9B44C]">
                    {item.staff.code || `SP-${1000 + item.staff.id}`}
                  </td>
                  <td className="p-3 font-bold text-white">{item.staff.name}</td>
                  <td className="p-3">{item.centerName}</td>
                  <td className="p-3"><HierarchyBadge hierarchy={item.staff.hierarchy} compact={true} /></td>
                  <td className="p-3">
                    <span className="font-black text-emerald-400">
                      {item.attendanceDays}
                    </span>
                    <span className="text-[10px] text-slate-500 mr-1">/ {expectedWorkDays} يوم</span>
                  </td>
                  <td className="p-3 font-mono font-black text-[#E9B44C]">
                    {item.sessionsTotal}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            item.commitmentRate >= 90
                              ? 'bg-emerald-400'
                              : item.commitmentRate >= 75
                              ? 'bg-amber-400'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${item.commitmentRate}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-white">
                        {item.commitmentRate}%
                      </span>
                    </div>
                  </td>
                  <td className="p-3">
                    {item.delayMinutesTotal > 0 ? (
                      <span className="text-amber-400 font-bold">
                        {item.delayMinutesTotal} د ({item.delayCount} مرات)
                      </span>
                    ) : (
                      <span className="text-emerald-400 font-bold">0 دقيقة</span>
                    )}
                  </td>
                  <td className="p-3">
                    {item.absenceDays > 0 ? (
                      <span className="text-rose-400 font-bold">{item.absenceDays} يوم</span>
                    ) : (
                      <span className="text-emerald-400">لا يوجد غياب</span>
                    )}
                  </td>
                  <td className="p-3">
                    {item.permissionsCount > 0 ? (
                      <span className="text-blue-400 font-bold">
                        {item.permissionsCount} طلب ({item.permissionHours}س)
                      </span>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                        item.commitmentRate >= 90
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : item.commitmentRate >= 75
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {item.commitmentRate >= 90
                        ? 'منضبط ومتميز'
                        : item.commitmentRate >= 75
                        ? 'مستوى جيد'
                        : 'يحتاج متابعة'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
