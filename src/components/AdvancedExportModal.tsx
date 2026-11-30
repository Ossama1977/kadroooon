import React, { useState } from 'react';
import { Staff, Center, AttendanceRecord, CustomField } from '../types';
import {
  X,
  FileSpreadsheet,
  Download,
  CheckSquare,
  Square,
  Sparkles,
  Sliders,
  CheckCircle2,
  CalendarCheck,
  Building2,
  UserCheck,
  ShieldCheck,
  Tag,
  DollarSign,
  Smartphone,
  ChevronRight,
} from 'lucide-react';
import {
  BASE_EXPORT_FIELDS,
  EXPORT_PRESETS,
  exportCustomStaffRoster,
  ExportPreset,
} from '../utils/staffExportImport';

interface AdvancedExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  staff: Staff[];
  centers: Center[];
  attendance: AttendanceRecord[];
  customFields?: CustomField[];
  hideSalaries?: boolean;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const AdvancedExportModal: React.FC<AdvancedExportModalProps> = ({
  isOpen,
  onClose,
  staff,
  centers,
  attendance,
  customFields = [],
  hideSalaries = false,
  onShowToast,
}) => {
  const [selectedCenter, setSelectedCenter] = useState<string>('all');
  const [selectedHierarchy, setSelectedHierarchy] = useState<string>('all');
  const [includeAttendance, setIncludeAttendance] = useState<boolean>(true);
  const [exportFormat, setExportFormat] = useState<'xlsx' | 'excel' | 'csv'>('xlsx');
  const [activePresetId, setActivePresetId] = useState<string>('full_comprehensive');

  // Build complete field list including dynamic custom fields (strictly hide salary if forbidden)
  const visibleBaseFields = hideSalaries
    ? BASE_EXPORT_FIELDS.filter((f) => f.id !== 'salary')
    : BASE_EXPORT_FIELDS;
  const visiblePresets = hideSalaries
    ? EXPORT_PRESETS.filter((p) => p.id !== 'payroll_salaries')
    : EXPORT_PRESETS;

  const allFields = [
    ...visibleBaseFields,
    ...customFields.map((cf) => ({
      id: `cf_${cf.name}`,
      label: `${cf.name} (حقل إضافي)`,
      category: 'custom' as const,
      type: 'text' as const,
      defaultSelected: true,
    })),
  ];

  const [selectedFieldIds, setSelectedFieldIds] = useState<string[]>(
    EXPORT_PRESETS[0].fieldIds
  );

  if (!isOpen) return null;

  const handleApplyPreset = (preset: ExportPreset) => {
    setActivePresetId(preset.id);
    setSelectedFieldIds(preset.fieldIds);
    setIncludeAttendance(preset.includeAttendance);
  };

  const handleToggleField = (id: string) => {
    setActivePresetId(''); // custom
    setSelectedFieldIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setActivePresetId('');
    setSelectedFieldIds(allFields.map((f) => f.id));
  };

  const handleDeselectAll = () => {
    setActivePresetId('');
    setSelectedFieldIds(['index', 'name']);
  };

  const filteredStaffCount = staff.filter((s) => {
    if (selectedCenter !== 'all' && s.centerId !== selectedCenter) return false;
    if (selectedHierarchy !== 'all' && s.hierarchy !== selectedHierarchy && s.jobTitle !== selectedHierarchy) return false;
    return true;
  }).length;

  const handleExecuteExport = () => {
    if (selectedFieldIds.length === 0) {
      onShowToast('يرجى تحديد حقل واحد على الأقل للتصدير', 'error');
      return;
    }

    const safeFieldIds = hideSalaries
      ? selectedFieldIds.filter((id) => id !== 'salary')
      : selectedFieldIds;

    exportCustomStaffRoster({
      staffList: staff,
      centers,
      attendanceList: attendance,
      customFields,
      selectedFieldIds: safeFieldIds,
      includeAttendance,
      centerFilter: selectedCenter !== 'all' ? selectedCenter : undefined,
      hierarchyFilter: selectedHierarchy !== 'all' ? selectedHierarchy : undefined,
      format: exportFormat,
      hideSalaries,
    });

    onShowToast(
      `تم تصدير الكشف المتقدم بنجاح (${filteredStaffCount} موظف - ${safeFieldIds.length} حقل مختار)!`,
      'success'
    );
    onClose();
  };

  // Group fields by category
  const basicFields = allFields.filter((f) => f.category === 'basic');
  const personalFields = allFields.filter((f) => f.category === 'personal');
  const securityFields = allFields.filter((f) => f.category === 'security');
  const customFieldsList = allFields.filter((f) => f.category === 'custom');
  const attendanceFields = allFields.filter((f) => f.category === 'attendance');

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-[#0F1E3A] border-2 border-[#E9B44C]/50 rounded-3xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 bg-[#0A1020] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#E9B44C]/20 border border-[#E9B44C]/60 text-[#E9B44C] flex items-center justify-center shrink-0 shadow-lg shadow-[#E9B44C]/15">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg md:text-xl font-black text-white">
                  التصدير المتقدم — kadroooon - مراكز تأهيل البحيرة (Excel)
                </h3>
                <span className="text-[10px] bg-[#E9B44C] text-[#0A1020] font-black px-2 py-0.5 rounded uppercase">
                  .xlsx حقيقي
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                تحديد حقول البيانات الشخصية والتعاقدية، ضبط الفلاتر، وتصدير إكسيل منسق بالعربية
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-6 overflow-y-auto flex-1">
          {/* Section 1: Quick Presets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#E9B44C] flex items-center gap-1.5">
                <Sliders className="w-4 h-4" />
                <span>نماذج سريعة جاهزة للاختيار الفوري (Presets):</span>
              </span>
              <span className="text-[11px] text-slate-400">
                اختر نموذجاً لتحديد الحقول تلقائياً
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {visiblePresets.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className={`text-right p-3 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-[#E9B44C]/15 border-[#E9B44C] shadow-lg shadow-[#E9B44C]/10 text-white'
                        : 'bg-[#0A1020]/70 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-bold text-xs text-white truncate">{preset.name}</span>
                      {isSelected ? (
                        <CheckCircle2 className="w-4 h-4 text-[#E9B44C] shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 leading-tight line-clamp-2">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Filters & Options */}
          <div className="bg-[#0A1020] border border-slate-800 rounded-2xl p-4 space-y-3">
            <span className="text-xs font-black text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#E9B44C]" />
              <span>فلاتر النطاق وصيغة الملف المصدر:</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">نطاق الفرع:</label>
                <select
                  value={selectedCenter}
                  onChange={(e) => setSelectedCenter(e.target.value)}
                  className="w-full bg-[#0F1E3A] border border-slate-700 text-white p-2.5 rounded-xl font-bold focus:border-[#E9B44C] outline-none"
                >
                  <option value="all">كافة فروع البحيرة الـ 4</option>
                  {centers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">المسمى الوظيفي / الكادر:</label>
                <select
                  value={selectedHierarchy}
                  onChange={(e) => setSelectedHierarchy(e.target.value)}
                  className="w-full bg-[#0F1E3A] border border-slate-700 text-white p-2.5 rounded-xl font-bold focus:border-[#E9B44C] outline-none"
                >
                  <option value="all">كافة الكوادر والوظائف</option>
                  <option value="المشرف العام">المشرف العام</option>
                  <option value="مدير المركز">مدير فني وإداري</option>
                  <option value="أخصائي">الأخصائيين</option>
                  <option value="خدمات معاونة">عامل مساندة</option>
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">تضمين حركة الحضور:</label>
                <div className="flex items-center h-10">
                  <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAttendance}
                      onChange={(e) => setIncludeAttendance(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-700 text-[#E9B44C] focus:ring-[#E9B44C]"
                    />
                    <span className="font-bold">شمل حركات الحضور والانصراف</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">صيغة الملف المصدر:</label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExportFormat('xlsx')}
                    className={`flex-1 py-2 px-2 rounded-xl border text-center font-bold text-[11px] transition cursor-pointer ${
                      exportFormat === 'xlsx'
                        ? 'bg-[#E9B44C] text-[#0A1020] border-[#E9B44C] font-black'
                        : 'bg-[#0F1E3A] text-slate-300 border-slate-700 hover:text-white'
                    }`}
                  >
                    Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('excel')}
                    className={`flex-1 py-2 px-2 rounded-xl border text-center font-bold text-[11px] transition cursor-pointer ${
                      exportFormat === 'excel'
                        ? 'bg-[#E9B44C] text-[#0A1020] border-[#E9B44C] font-black'
                        : 'bg-[#0F1E3A] text-slate-300 border-slate-700 hover:text-white'
                    }`}
                  >
                    .xls
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('csv')}
                    className={`flex-1 py-2 px-2 rounded-xl border text-center font-bold text-[11px] transition cursor-pointer ${
                      exportFormat === 'csv'
                        ? 'bg-[#E9B44C] text-[#0A1020] border-[#E9B44C] font-black'
                        : 'bg-[#0F1E3A] text-slate-300 border-slate-700 hover:text-white'
                    }`}
                  >
                    CSV
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Field Selection (اختيار الحقول المصدرة بالكشف) */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800 pb-3">
              <div>
                <h4 className="text-sm font-black text-white flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-[#E9B44C]" />
                  <span>تخصيص واختيار البيانات المصدرة بالكشف (Field Picker):</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  ضع علامة (✓) بجوار الحقول التي ترغب في ظهورها بأعمدة شيت الإكسيل المصدر
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-[#E9B44C] hover:underline font-bold cursor-pointer"
                >
                  تحديد الكل
                </button>
                <span className="text-slate-600">|</span>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  إلغاء التحديد
                </button>
              </div>
            </div>

            {/* Group 1: Basic Staff Info */}
            <div className="bg-[#0A1020]/80 border border-slate-800/80 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-slate-200">
                <UserCheck className="w-4 h-4 text-blue-400" />
                <span>1. البيانات الوظيفية الأساسية</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {basicFields.map((f) => {
                  const isChecked = selectedFieldIds.includes(f.id);
                  return (
                    <label
                      key={f.id}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition select-none ${
                        isChecked
                          ? 'bg-blue-500/10 border-blue-500/50 text-white'
                          : 'bg-[#0F1E3A]/40 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleField(f.id)}
                        className="rounded border-slate-700 text-blue-500 focus:ring-blue-500 w-4 h-4"
                      />
                      <span className="font-bold">{f.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Group 2: Personal & Contractual Info (Requested by user) */}
            <div className="bg-[#0A1020]/80 border-2 border-[#E9B44C]/30 rounded-2xl p-4 space-y-2.5 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-black text-[#E9B44C]">
                  <DollarSign className="w-4 h-4" />
                  <span>2. بيانات الكادر الشخصية والتعاقدية المسجلة بالملف</span>
                </div>
                <span className="text-[10px] bg-[#E9B44C]/15 text-[#E9B44C] font-bold px-2 py-0.5 rounded-md">
                  حفظ دقيق لأصفار الهاتف والهوية
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {personalFields.map((f) => {
                  const isChecked = selectedFieldIds.includes(f.id);
                  return (
                    <label
                      key={f.id}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition select-none ${
                        isChecked
                          ? 'bg-[#E9B44C]/15 border-[#E9B44C]/60 text-white'
                          : 'bg-[#0F1E3A]/40 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleField(f.id)}
                        className="rounded border-slate-700 text-[#E9B44C] focus:ring-[#E9B44C] w-4 h-4"
                      />
                      <span className="font-bold">{f.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Group 3: Security & Custom Fields */}
            {(securityFields.length > 0 || customFieldsList.length > 0) && (
              <div className="bg-[#0A1020]/80 border border-slate-800/80 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-black text-slate-200">
                  <ShieldCheck className="w-4 h-4 text-purple-400" />
                  <span>3. البيانات التقنية والحقول الإضافية المخصصة</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {[...securityFields, ...customFieldsList].map((f) => {
                    const isChecked = selectedFieldIds.includes(f.id);
                    return (
                      <label
                        key={f.id}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition select-none ${
                          isChecked
                            ? 'bg-purple-500/10 border-purple-500/50 text-white'
                            : 'bg-[#0F1E3A]/40 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleField(f.id)}
                          className="rounded border-slate-700 text-purple-500 focus:ring-purple-500 w-4 h-4"
                        />
                        <span className="font-bold">{f.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Group 4: Attendance and Punch Movement Fields */}
            {includeAttendance && (
              <div className="bg-[#0A1020]/80 border border-emerald-500/30 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-black text-emerald-400">
                    <CalendarCheck className="w-4 h-4" />
                    <span>4. بيانات حركة الحضور والانصراف والبصمة</span>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-bold">
                    أوقات، تأخير، ومسافات GPS
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {attendanceFields.map((f) => {
                    const isChecked = selectedFieldIds.includes(f.id);
                    return (
                      <label
                        key={f.id}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition select-none ${
                          isChecked
                            ? 'bg-emerald-500/15 border-emerald-500/60 text-white'
                            : 'bg-[#0F1E3A]/40 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleField(f.id)}
                          className="rounded border-slate-700 text-emerald-500 focus:ring-emerald-500 w-4 h-4"
                        />
                        <span className="font-bold">{f.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Smart Excel Highlights Box */}
          <div className="p-4 bg-gradient-to-r from-slate-900 via-[#0a1426] to-slate-900 border border-slate-800 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <span className="font-black text-[#E9B44C] block flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>مزايا التنسيق الذكي لملف الإكسيل المصدر:</span>
              </span>
              <p className="text-[11px] text-slate-400">
                ترويسة كحلية وذهبية أنيقة • حدود واضحة للخلايا • اتجاه عربي كامل RTL • تنسيق احترافي للعملة (ج.م) • ثبات أصفار الهواتف والأرقام القومية من التلف • ملخص وإجمالي في آخر الكشف.
              </p>
            </div>

            <div className="bg-[#0F1E3A] border border-slate-700 px-3.5 py-2 rounded-xl text-center shrink-0">
              <span className="text-[10px] text-slate-400 block font-bold">الحقول المحددة</span>
              <span className="text-sm font-black text-[#E9B44C]">
                {selectedFieldIds.length} من {allFields.length}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-800 bg-[#0A1020] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            إلغاء
          </button>

          <button
            type="button"
            onClick={handleExecuteExport}
            disabled={selectedFieldIds.length === 0}
            className="bg-[#E9B44C] hover:bg-[#d89f35] disabled:opacity-50 text-[#0A1020] font-black text-xs sm:text-sm px-6 py-2.5 rounded-xl transition shadow-xl shadow-[#E9B44C]/25 flex items-center gap-2 cursor-pointer active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>
              تصدير الكشف المتقدم الآن ({exportFormat === 'xlsx' ? 'Excel (.xlsx)' : exportFormat === 'excel' ? 'Excel (.xls)' : 'CSV'})
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
