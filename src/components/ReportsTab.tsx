import React, { useState, useMemo } from 'react';
import {
  Staff,
  Center,
  AttendanceRecord,
  PermissionRequest,
  CustomField,
  UserAccount,
  FIXED_JOB_TITLES,
} from '../types';
import {
  Printer,
  Download,
  Search,
  UploadCloud,
  FileSpreadsheet,
  Users,
  CalendarCheck,
  Filter,
  Sparkles,
  CalendarRange,
  TableProperties,
  Eye,
  FileDown,
  MessageCircle,
  CheckSquare,
} from 'lucide-react';
import { exportStaffRoster, downloadStaffTemplate, REPORT_COLUMN_OPTIONS } from '../utils/staffExportImport';
import { StaffImportModal } from './StaffImportModal';
import { AdvancedExportModal } from './AdvancedExportModal';
import { StaffAttendanceTotals } from './StaffAttendanceTotals';
import { ReportPreviewModal, ReportPreviewPayload } from './ReportPreviewModal';
import { calculateAgeFromBirthDate, parseEgyptianNationalId } from '../utils/egyptianId';
import { decryptNationalId, maskNationalId } from '../utils/privacy';
import {
  isHiddenOnlineDeveloperStaff,
  isObserverUser,
  isWorkerUser,
} from '../utils/authCheck';
import { getRecordSessionsCount, isOfficialAttendanceRecord } from '../utils/sessionsHelper';
import {
  canViewOnlineAttendanceMeta,
  isSanitizedNormalAttendanceDisplay,
  sanitizeAttendanceList,
} from '../utils/onlineAttendanceService';

interface ReportsTabProps {
  staff: Staff[];
  centers: Center[];
  attendance: AttendanceRecord[];
  permissions: PermissionRequest[];
  customFields?: CustomField[];
  currentUser?: UserAccount | null;
  initialActionMode?: 'builder' | 'totals' | 'detailed' | 'preview' | 'pdf' | 'excel';
  onAuditPiiReveal?: () => void;
  onImportStaff?: (
    importedStaff: Staff[],
    importedAttendance: AttendanceRecord[],
    mode: 'merge' | 'replace'
  ) => void;
  onOpenAttendanceDetail?: (rec: AttendanceRecord) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

type TargetMode = 'all' | 'branch' | 'single' | 'multi' | 'role';
type PeriodMode = 'today' | 'week' | 'month' | 'year' | 'single_date' | 'custom';

export const ReportsTab: React.FC<ReportsTabProps> = ({
  staff,
  centers,
  attendance,
  permissions,
  customFields = [],
  currentUser,
  initialActionMode,
  onAuditPiiReveal: _onAuditPiiReveal,
  onImportStaff,
  onOpenAttendanceDetail,
  onShowToast,
}) => {
  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const hideSalaries = isObserver || isWorker;
  const [reportView, setReportView] = useState<'builder' | 'totals' | 'detailed'>('builder');
  const [targetMode, setTargetMode] = useState<TargetMode>('all');
  const [selectedCenter, setSelectedCenter] = useState<string>(centers[0]?.id || 'ABADEYA-005');
  const [selectedSingleStaffId, setSelectedSingleStaffId] = useState<number>(staff[0]?.id || 1);
  const [multiSelectedIds, setMultiSelectedIds] = useState<number[]>([]);
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('مدير فني واداري');

  const todayStr = new Date().toISOString().slice(0, 10);
  const monthStartStr = `${todayStr.slice(0, 7)}-01`;
  const yearStartStr = `${todayStr.slice(0, 4)}-01-01`;
  const [periodMode, setPeriodMode] = useState<PeriodMode>('month');
  const [singleDate, setSingleDate] = useState<string>(todayStr);
  const [fromDate, setFromDate] = useState<string>(monthStartStr);
  const [toDate, setToDate] = useState<string>(todayStr);

  const [selectedColumns, setSelectedColumns] = useState<string[]>(
    REPORT_COLUMN_OPTIONS.filter((c) => c.id !== 'nationalId').map((c) => c.id)
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isAdvancedExportOpen, setIsAdvancedExportOpen] = useState(false);
  const [previewPayload, setPreviewPayload] = useState<ReportPreviewPayload | null>(null);
  const ATTENDANCE_PAGE_SIZE = 20;
  const [attendancePage, setAttendancePage] = useState(1);

  const centerMap = useMemo(() => new Map(centers.map((c) => [c.id, c.name])), [centers]);
  const safeAttendance = useMemo(
    () => sanitizeAttendanceList(attendance, currentUser),
    [attendance, currentUser]
  );

  // Resolve Date Range
  const { startDate, endDate, periodLabel } = useMemo(() => {
    const now = new Date();
    if (periodMode === 'today') {
      return { startDate: todayStr, endDate: todayStr, periodLabel: `اليوم (${todayStr})` };
    }
    if (periodMode === 'week') {
      const start = new Date();
      start.setDate(now.getDate() - 6);
      const sStr = start.toISOString().slice(0, 10);
      return { startDate: sStr, endDate: todayStr, periodLabel: `الأسبوع (${sStr} - ${todayStr})` };
    }
    if (periodMode === 'month') {
      return {
        startDate: monthStartStr,
        endDate: todayStr,
        periodLabel: `الشهر الحالي (${now.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })})`,
      };
    }
    if (periodMode === 'year') {
      return {
        startDate: yearStartStr,
        endDate: todayStr,
        periodLabel: `السنة الحالية (${todayStr.slice(0, 4)})`,
      };
    }
    if (periodMode === 'single_date') {
      const d = singleDate || todayStr;
      return {
        startDate: d,
        endDate: d,
        periodLabel: `تاريخ محدد (${d})`,
      };
    }
    return {
      startDate: fromDate || monthStartStr,
      endDate: toDate || todayStr,
      periodLabel: `من ${fromDate} إلى ${toDate}`,
    };
  }, [periodMode, todayStr, monthStartStr, yearStartStr, singleDate, fromDate, toDate]);

  // Regular attendance sheet staff excludes Developer (who attends online via حضور اداري اون لاين - مطور النظام)
  const sheetStaff = useMemo(
    () => staff.filter((s) => !isHiddenOnlineDeveloperStaff(s)),
    [staff]
  );

  // Filter target employees
  const targetStaff = useMemo(() => {
    if (targetMode === 'branch') return sheetStaff.filter((s) => s.centerId === selectedCenter);
    if (targetMode === 'single') return staff.filter((s) => s.id === selectedSingleStaffId);
    if (targetMode === 'multi') {
      return multiSelectedIds.length > 0
        ? sheetStaff.filter((s) => multiSelectedIds.includes(s.id))
        : sheetStaff;
    }
    if (targetMode === 'role') {
      return sheetStaff.filter(
        (s) => s.jobTitle === selectedRoleFilter || s.hierarchy === selectedRoleFilter
      );
    }
    return sheetStaff;
  }, [
    staff,
    sheetStaff,
    targetMode,
    selectedCenter,
    selectedSingleStaffId,
    multiSelectedIds,
    selectedRoleFilter,
  ]);

  const hiddenDevNameSet = useMemo(
    () => new Set(staff.filter((s) => isHiddenOnlineDeveloperStaff(s)).map((s) => s.name)),
    [staff]
  );

  const filteredAttendance = useMemo(() => {
    return safeAttendance.filter((a) => {
      if (!isOfficialAttendanceRecord(a)) return false;
      if (hiddenDevNameSet.has(a.name)) return false;
      if (targetMode === 'branch' && a.centerId !== selectedCenter) return false;
      if (a.date < startDate || a.date > endDate) return false;
      if (searchTerm && !a.name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  }, [safeAttendance, hiddenDevNameSet, targetMode, selectedCenter, startDate, endDate, searchTerm]);

  const toggleColumn = (colId: string) => {
    setSelectedColumns((prev) => {
      if (prev.includes(colId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== colId);
      }
      return [...prev, colId];
    });
  };

  const toggleMultiStaff = (id: number) => {
    setMultiSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Build Report Preview Payload (MANDATORY Preview before Print / PDF / Excel / WhatsApp)
  const buildAndOpenPreview = (hintMsg?: string) => {
    const activeColumnDefs = REPORT_COLUMN_OPTIONS.filter((c) => selectedColumns.includes(c.id));
    const periodAtt = safeAttendance.filter(
      (a) => isOfficialAttendanceRecord(a) && a.date >= startDate && a.date <= endDate
    );
    const periodPerms = permissions.filter((p) => p.status === 'مقبول');

    const totalPresentSum = { val: 0 };
    const totalAbsSum = { val: 0 };
    const totalDelaySum = { val: 0 };
    const totalSessionsSum = { val: 0 };

    const rows = targetStaff.map((s) => {
      const sLogs = periodAtt.filter(
        (a) => a.name === s.name || a.staffId === s.id || a.employeeId === s.id
      );
      const attDays = new Set(sLogs.filter((a) => a.type === 'حضور').map((a) => a.date)).size;
      const delayMins = sLogs.reduce((acc, a) => acc + (a.delay || 0), 0);
      const sessionsSum = sLogs.reduce((acc, a) => acc + getRecordSessionsCount(a), 0);
      const absDays = periodPerms.filter(
        (p) => (p.staffName === s.name || p.staffId === s.id) && p.type !== 'استئذان ساعات'
      ).length;

      totalPresentSum.val += attDays;
      totalAbsSum.val += absDays;
      totalDelaySum.val += delayMins;
      totalSessionsSum.val += sessionsSum;

      const rawNid = s.nationalIdEncrypted ? decryptNationalId(s.nationalIdEncrypted) : s.nationalId;
      const dob =
        s.birthDate ||
        (rawNid && !rawNid.includes('•') ? parseEgyptianNationalId(rawNid).birthDate : '');
      const age = calculateAgeFromBirthDate(dob);

      return activeColumnDefs.map((col) => {
        switch (col.id) {
          case 'name':
            return s.name;
          case 'nationalId':
            return 'محجوب للخصوصية 🔒';
          case 'age':
            return age !== null ? age : '-';
          case 'city':
            return s.city || '-';
          case 'qualification':
            return s.qualification || s.customValues?.['المؤهل الدراسي'] || '-';
          case 'jobTitle':
            return s.jobTitle || s.hierarchy;
          case 'centerName':
            return centerMap.get(s.centerId) || s.centerId;
          case 'hireDate':
            return s.hireDate || '-';
          case 'attCount':
            return attDays;
          case 'absCount':
            return absDays;
          case 'delayCount':
            return `${delayMins} د`;
          case 'sessionsCount':
            return sessionsSum;
          default:
            return '-';
        }
      });
    });

    const scopeText =
      targetMode === 'all'
        ? 'جميع موظفي kadroooon - مراكز تأهيل البحيرة'
        : targetMode === 'branch'
        ? centerMap.get(selectedCenter) || selectedCenter
        : targetMode === 'single'
        ? staff.find((s) => s.id === selectedSingleStaffId)?.name || 'موظف واحد'
        : targetMode === 'multi'
        ? `تحديد متعدد (${targetStaff.length} موظف)`
        : `حسب الوظيفة (${selectedRoleFilter})`;

    setPreviewPayload({
      title: 'تقرير بيان العاملين والحضور والغياب والتأخير — kadroooon',
      scopeLabel: scopeText,
      periodLabel,
      filenamePrefix: 'تقرير_kadroooon_البحيرة',
      summaryStats: [
        { label: 'عدد الموظفين', value: targetStaff.length },
        { label: 'إجمالي أيام الحضور', value: totalPresentSum.val },
        { label: 'إجمالي الجلسات', value: totalSessionsSum.val },
        { label: 'إجمالي دقائق التأخير', value: totalDelaySum.val },
      ],
      columns: activeColumnDefs.map((c) => ({
        id: c.id,
        label: c.label,
        type:
          c.id === 'nationalId'
            ? 'phone'
            : c.id === 'age' || c.id === 'attCount' || c.id === 'absCount' || c.id === 'sessionsCount'
            ? 'number'
            : 'text',
      })),
      rows,
    });

    if (hintMsg) {
      onShowToast(hintMsg, 'info');
    }
  };

  React.useEffect(() => {
    if (!initialActionMode) return;
    if (initialActionMode === 'totals') setReportView('totals');
    else if (initialActionMode === 'detailed') setReportView('detailed');
    else if (initialActionMode === 'builder') setReportView('builder');
    else if (initialActionMode === 'excel') setIsAdvancedExportOpen(true);
    else if (initialActionMode === 'preview') buildAndOpenPreview();
    else if (initialActionMode === 'pdf') {
      buildAndOpenPreview('راجع التقرير ثم اضغط [تحميل PDF] أو [طباعة] من نافذة المعاينة.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialActionMode]);

  return (
    <div className="space-y-6">
      {/* Top Hero Card with Instant Output Smart Tabs (معاينة · PDF · Excel · واتساب) */}
      <div className="bg-gradient-to-br from-[#0F1E3A] via-[#13274c] to-[#0F1E3A] border-2 border-[#E9B44C]/50 rounded-3xl p-4 sm:p-6 shadow-2xl relative overflow-hidden">
        <div className="relative z-10 space-y-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-700/60 pb-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#E9B44C]/20 border border-[#E9B44C]/60 text-[#E9B44C] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-2xl font-black text-white">
                  التقارير والتصدير — kadroooon - مراكز تأهيل البحيرة
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  تقارير عربية RTL كاملة بتواريخ هجري وميلادي، معاينة وتعديل إلزامي قبل الطباعة، وتصدير Excel حقيقي (.xlsx)
                </p>
              </div>
            </div>

            {/* Instant Output Action Tabs: معاينة · PDF · Excel · واتساب */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => buildAndOpenPreview()}
                className="bg-[#E9B44C] hover:opacity-90 text-[#0A1020] font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow"
              >
                <Eye className="w-4 h-4" />
                <span>معاينة</span>
              </button>
              <button
                onClick={() =>
                  buildAndOpenPreview('راجع التقرير ثم اضغط [تحميل PDF] أو [طباعة] من نافذة المعاينة.')
                }
                className="bg-rose-500/20 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-500/40 font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>PDF</span>
              </button>
              <button
                onClick={() =>
                  buildAndOpenPreview('راجع التقرير ثم اضغط [تحميل Excel] للحصول على ملف .xlsx حقيقي.')
                }
                className="bg-emerald-500/20 hover:bg-emerald-600 text-emerald-200 hover:text-white border border-emerald-500/40 font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Excel</span>
              </button>
              <button
                onClick={() =>
                  buildAndOpenPreview('راجع التقرير ثم اضغط [إرسال واتساب] من نافذة المعاينة.')
                }
                className="bg-green-600 hover:bg-green-700 text-white font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>واتساب</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setIsAdvancedExportOpen(true)}
                className="bg-[#0A1020] hover:bg-slate-800 border border-[#E9B44C]/50 text-[#E9B44C] font-black px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>تصدير Excel متقدم (.xlsx)</span>
              </button>
              {onImportStaff && !isObserver && !isWorker && (
                <button
                  onClick={() => setIsImportModalOpen(true)}
                  className="bg-[#0A1020] hover:bg-slate-800 border border-slate-700 text-white font-bold px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4 text-[#E9B44C]" />
                  <span>استيراد كشف العاملين</span>
                </button>
              )}
              <button
                onClick={() => exportStaffRoster(staff, centers, attendance, true, undefined, hideSalaries)}
                className="bg-[#0A1020] hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 font-bold px-3 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <CalendarCheck className="w-4 h-4" />
                <span>شامل (بيانات + حضور)</span>
              </button>
              <button
                onClick={() => exportStaffRoster(staff, centers, attendance, false, undefined, hideSalaries)}
                className="bg-[#0A1020] hover:bg-slate-800 border border-blue-500/40 text-blue-300 font-bold px-3 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>كادر فقط (بدون حضور)</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <span>قوالب الاستيراد:</span>
              <button onClick={() => downloadStaffTemplate(false)} className="underline cursor-pointer">
                كادر فقط
              </button>
              <span>•</span>
              <button
                onClick={() => downloadStaffTemplate(true)}
                className="text-[#E9B44C] font-bold underline cursor-pointer"
              >
                كادر مع حضور
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-theme-card border border-theme-main rounded-2xl w-fit text-xs font-bold">
        <button
          onClick={() => setReportView('builder')}
          className={`liquid-btn px-4 py-2 rounded-xl transition flex items-center gap-2 cursor-pointer ${
            reportView === 'builder'
              ? 'bg-theme-accent text-theme-accent-contrast font-black shadow-lg'
              : 'text-theme-secondary hover:text-theme-primary'
          }`}
        >
          <Printer className="w-4 h-4" />
          <span>مُنشئ التقارير الذكي والمعاينة</span>
        </button>

        <button
          onClick={() => setReportView('totals')}
          className={`liquid-btn px-4 py-2 rounded-xl transition flex items-center gap-2 cursor-pointer ${
            reportView === 'totals'
              ? 'bg-theme-accent text-theme-accent-contrast font-black shadow-lg'
              : 'text-theme-secondary hover:text-theme-primary'
          }`}
        >
          <CalendarRange className="w-4 h-4" />
          <span>إجماليات الكادر (أسبوع • شهر • سنة)</span>
        </button>

        <button
          onClick={() => setReportView('detailed')}
          className={`liquid-btn px-4 py-2 rounded-xl transition flex items-center gap-2 cursor-pointer ${
            reportView === 'detailed'
              ? 'bg-theme-accent text-theme-accent-contrast font-black shadow-lg'
              : 'text-theme-secondary hover:text-theme-primary'
          }`}
        >
          <TableProperties className="w-4 h-4" />
          <span>سجل الحركات اليومية</span>
        </button>
      </div>

      {/* VIEW 1: Smart Report Builder with Selectable Columns, Target Scope, Period & Mandatory Preview */}
      {reportView === 'builder' && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-5 text-xs">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-theme-main pb-4">
            <div>
              <h3 className="text-base md:text-lg font-black text-theme-primary flex items-center gap-2">
                <Filter className="w-5 h-5 text-theme-accent" />
                <span>تخصيص التقرير الرسمي (فلاتر النطاق والفترة والأعمدة)</span>
              </h3>
              <p className="text-xs text-theme-secondary mt-0.5">
                اختر الفئة المستهدفة والفترة والأعمدة المطلوبة ثم اضغط "طباعة تقرير كامل بالبيانات" للمعاينة والتعديل والإخراج
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => buildAndOpenPreview()}
                className="liquid-btn bg-theme-accent hover:opacity-90 text-theme-accent-contrast font-black px-5 py-3 rounded-xl shadow-lg flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة تقرير كامل بالبيانات</span>
              </button>
            </div>
          </div>

          {/* 1. Target Selector */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-theme-sub border border-theme-main rounded-2xl p-4 space-y-3">
              <label className="font-black text-theme-accent block">1. الفئة المستهدفة:</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'كل الموظفين' },
                  { id: 'branch', label: 'فرع محدد' },
                  { id: 'single', label: 'موظف واحد' },
                  { id: 'multi', label: 'تحديد متعدد' },
                  { id: 'role', label: 'حسب الوظيفة' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTargetMode(opt.id as TargetMode)}
                    className={`px-3 py-1.5 rounded-xl font-bold border transition cursor-pointer ${
                      targetMode === opt.id
                        ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent font-black'
                        : 'bg-theme-card text-theme-secondary border-theme-main'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {targetMode === 'branch' && (
                <select
                  value={selectedCenter}
                  onChange={(e) => setSelectedCenter(e.target.value)}
                  className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                >
                  {centers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              {targetMode === 'single' && (
                <select
                  value={selectedSingleStaffId}
                  onChange={(e) => setSelectedSingleStaffId(Number(e.target.value))}
                  className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                >
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {centerMap.get(s.centerId) || s.centerId}
                    </option>
                  ))}
                </select>
              )}

              {targetMode === 'role' && (
                <select
                  value={selectedRoleFilter}
                  onChange={(e) => setSelectedRoleFilter(e.target.value)}
                  className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                >
                  <option value="مدير عام">مدير عام</option>
                  {FIXED_JOB_TITLES.map((jt) => (
                    <option key={jt} value={jt}>
                      {jt}
                    </option>
                  ))}
                </select>
              )}

              {targetMode === 'multi' && (
                <div className="max-h-40 overflow-y-auto space-y-1 p-2 bg-theme-card border border-theme-main rounded-xl">
                  {staff.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-theme-sub cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={multiSelectedIds.includes(s.id)}
                        onChange={() => toggleMultiStaff(s.id)}
                        className="rounded text-theme-accent"
                      />
                      <span className="font-bold text-theme-primary">{s.name}</span>
                      <span className="text-[10px] text-theme-muted mr-auto">
                        {centerMap.get(s.centerId)}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Period Selector */}
            <div className="bg-theme-sub border border-theme-main rounded-2xl p-4 space-y-3">
              <label className="font-black text-theme-accent block">2. الفترة الزمنية:</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'today', label: 'اليوم' },
                  { id: 'week', label: 'الأسبوع' },
                  { id: 'month', label: 'الشهر' },
                  { id: 'year', label: 'السنة' },
                  { id: 'single_date', label: 'اختيار تاريخ معين' },
                  { id: 'custom', label: 'من تاريخ إلى تاريخ' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPeriodMode(p.id as PeriodMode)}
                    className={`px-3 py-1.5 rounded-xl font-bold border transition cursor-pointer ${
                      periodMode === p.id
                        ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent font-black'
                        : 'bg-theme-card text-theme-secondary border-theme-main'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {periodMode === 'single_date' && (
                <div className="pt-1">
                  <span className="text-theme-muted block mb-1">اختر التاريخ المطلوب:</span>
                  <input
                    type="date"
                    value={singleDate}
                    onChange={(e) => setSingleDate(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
              )}

              {periodMode === 'custom' && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <span className="text-theme-muted block mb-1">من تاريخ:</span>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                    />
                  </div>
                  <div>
                    <span className="text-theme-muted block mb-1">إلى تاريخ:</span>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                    />
                  </div>
                </div>
              )}

              <div className="p-2.5 bg-theme-card border border-theme-main rounded-xl text-[11px] text-theme-secondary">
                النطاق المحدد: <strong className="text-theme-accent">{targetStaff.length}</strong> موظف • الفترة: <strong className="text-theme-primary">{periodLabel}</strong>
              </div>
            </div>
          </div>

          {/* 3. Selectable Columns Checkboxes */}
          <div className="bg-theme-sub border border-theme-main rounded-2xl p-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="font-black text-theme-accent flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4" />
                <span>3. اختيار أعمدة التقرير:</span>
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedColumns(REPORT_COLUMN_OPTIONS.map((c) => c.id))}
                  className="text-theme-accent hover:underline font-bold cursor-pointer"
                >
                  تحديد كل الأعمدة
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {REPORT_COLUMN_OPTIONS.map((col) => {
                const checked = selectedColumns.includes(col.id);
                return (
                  <label
                    key={col.id}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition ${
                      checked
                        ? 'bg-theme-accent-light border-theme-accent text-theme-accent font-black'
                        : 'bg-theme-card border-theme-main text-theme-secondary font-bold'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleColumn(col.id)}
                      className="rounded text-theme-accent"
                    />
                    <span>{col.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: Staff Attendance Totals */}
      {reportView === 'totals' && (
        <StaffAttendanceTotals
          staff={staff}
          centers={centers}
          attendance={safeAttendance}
          permissions={permissions}
          onShowToast={onShowToast}
        />
      )}

      {/* VIEW 3: Detailed Daily Punch Records */}
      {reportView === 'detailed' && (
        <div className="space-y-6">
          <div className="bg-[#0F1E3A] border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 no-print">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <Filter className="w-4 h-4 text-[#E9B44C]" />
                  <span>سجل حركات الحضور التفصيلية ({periodLabel})</span>
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => buildAndOpenPreview()}
                  className="p-2.5 bg-[#E9B44C] text-[#0A1020] rounded-xl transition text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>معاينة وطباعة</span>
                </button>
              </div>
            </div>

            <div className="relative pt-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-4" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="بحث فوري بالاسم..."
                className="w-full bg-[#0A1020] text-white pr-9 pl-3 py-2 rounded-xl border border-slate-700 text-xs"
              />
            </div>
          </div>

          <div className="bg-[#0F1E3A] border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0A1020]">
              <table className="w-full text-right text-xs text-slate-300">
                <thead className="bg-[#0b162c] text-slate-400 text-[11px] font-bold border-b border-slate-800">
                  <tr>
                    <th className="p-3">م</th>
                    <th className="p-3">الاسم</th>
                    <th className="p-3">الفرع</th>
                    <th className="p-3">الحركة</th>
                    <th className="p-3">التاريخ</th>
                    <th className="p-3">الوقت</th>
                    <th className="p-3">التأخير</th>
                    <th className="p-3">عدد الجلسات</th>
                    <th className="p-3">نطاق GPS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-medium">
                  {filteredAttendance.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-400">
                        لا توجد حركات مسجلة مطابقة للفلاتر المحددة حالياً.
                      </td>
                    </tr>
                  ) : (
                    filteredAttendance
                      .slice(
                        (Math.min(attendancePage, Math.max(1, Math.ceil(filteredAttendance.length / ATTENDANCE_PAGE_SIZE))) - 1) * ATTENDANCE_PAGE_SIZE,
                        Math.min(attendancePage, Math.max(1, Math.ceil(filteredAttendance.length / ATTENDANCE_PAGE_SIZE))) * ATTENDANCE_PAGE_SIZE
                      )
                      .map((a, idx) => {
                        const safePage = Math.min(attendancePage, Math.max(1, Math.ceil(filteredAttendance.length / ATTENDANCE_PAGE_SIZE)));
                        const rowNumber = (safePage - 1) * ATTENDANCE_PAGE_SIZE + idx + 1;
                        return (
                      <tr
                        key={a.id}
                        onClick={() => onOpenAttendanceDetail?.(a)}
                        className={`hover:bg-slate-800/30 transition ${onOpenAttendanceDetail ? 'cursor-pointer' : ''}`}
                      >
                        <td className="p-3 font-mono text-slate-400">{rowNumber}</td>
                        <td className="p-3 font-bold text-white">{a.name}</td>
                        <td className="p-3">{centerMap.get(a.centerId) || a.centerId}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              a.type === 'حضور'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-blue-500/20 text-blue-300'
                            }`}
                          >
                            {a.type}
                          </span>
                        </td>
                        <td className="p-3 font-mono">{a.date}</td>
                        <td className="p-3 font-mono">{a.timeWithSeconds || a.time}</td>
                        <td className="p-3">
                          {a.delay > 0 ? (
                            <span className="text-rose-400 font-bold">{a.delay} دقيقة</span>
                          ) : (
                            <span className="text-emerald-400">منتظم</span>
                          )}
                        </td>
                        <td className="p-3 font-mono font-bold text-[#E9B44C]">
                          {typeof a.sessionsToday === 'number' ? a.sessionsToday : '-'}
                        </td>
                        <td className="p-3 text-[11px] font-mono">
                          {!canViewOnlineAttendanceMeta(currentUser, a) &&
                          isSanitizedNormalAttendanceDisplay(a, currentUser) ? (
                            <span className="font-sans text-slate-300">حضور طبيعي</span>
                          ) : canViewOnlineAttendanceMeta(currentUser, a) &&
                            (a.method === 'online' || a.isOnline || a.isApprovedException) ? (
                            <span className="font-sans text-amber-300 font-bold">
                              حضور أون لاين{a.distanceMeters !== undefined ? ` • ${a.distanceMeters}م` : ''}
                            </span>
                          ) : (
                            <>
                              <span className={a.isApprovedException ? 'text-amber-300 font-bold' : 'text-[#E9B44C]'}>
                                {a.distanceMeters !== undefined ? `${a.distanceMeters}م` : a.method}
                              </span>
                              {a.isApprovedException && (
                                <span className="block text-[10px] font-sans font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 rounded px-1.5 py-0.5 mt-1 w-fit">
                                  [استثناء معتمد من الإدارة المركزية - تسجيل خارج النطاق]
                                </span>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>

            {filteredAttendance.length > ATTENDANCE_PAGE_SIZE && (() => {
              const totalPages = Math.max(1, Math.ceil(filteredAttendance.length / ATTENDANCE_PAGE_SIZE));
              const safePage = Math.min(attendancePage, totalPages);
              const startNum = (safePage - 1) * ATTENDANCE_PAGE_SIZE + 1;
              const endNum = Math.min(filteredAttendance.length, safePage * ATTENDANCE_PAGE_SIZE);
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-300">
                  <span className="font-bold">
                    عرض {startNum} - {endNum} من أصل {filteredAttendance.length} حركة (20 لكل صفحة)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setAttendancePage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-xl bg-[#0A1020] border border-slate-700 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      السابق
                    </button>
                    <span className="px-3 py-1.5 rounded-xl bg-[#E9B44C]/15 text-[#E9B44C] font-black">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setAttendancePage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1.5 rounded-xl bg-[#0A1020] border border-slate-700 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      التالي
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {onImportStaff && !isObserver && !isWorker && (
        <StaffImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          centers={centers}
          existingStaff={staff}
          onCommitImport={(importedStaff, importedAttendance, mode) => {
            onImportStaff(importedStaff, importedAttendance, mode);
          }}
        />
      )}

      <AdvancedExportModal
        isOpen={isAdvancedExportOpen}
        onClose={() => setIsAdvancedExportOpen(false)}
        staff={staff}
        centers={centers}
        attendance={safeAttendance}
        customFields={customFields}
        hideSalaries={hideSalaries}
        onShowToast={onShowToast}
      />

      <ReportPreviewModal
        isOpen={Boolean(previewPayload)}
        onClose={() => setPreviewPayload(null)}
        report={previewPayload}
        onShowToast={onShowToast}
      />
    </div>
  );
};
