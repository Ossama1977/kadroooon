import React, { useState, useRef } from 'react';
import { Staff, Center, AttendanceRecord } from '../types';
import {
  X,
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  FileText,
  RefreshCw,
  Layers,
  CalendarCheck,
} from 'lucide-react';
import {
  parseStaffImportText,
  downloadStaffTemplate,
  ParsedImportResult,
} from '../utils/staffExportImport';

interface StaffImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  centers: Center[];
  existingStaff: Staff[];
  onCommitImport: (
    importedStaff: Staff[],
    importedAttendance: AttendanceRecord[],
    mode: 'merge' | 'replace'
  ) => void;
}

export const StaffImportModal: React.FC<StaffImportModalProps> = ({
  isOpen,
  onClose,
  centers,
  existingStaff,
  onCommitImport,
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'paste'>('upload');
  const [pastedText, setPastedText] = useState('');
  const [fileName, setFileName] = useState('');
  const [importResult, setImportResult] = useState<ParsedImportResult | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [includeAttendanceInImport, setIncludeAttendanceInImport] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const centerMap = new Map(centers.map((c) => [c.id, c.name]));

  const processContent = (text: string) => {
    setIsProcessing(true);
    try {
      const res = parseStaffImportText(text, centers, existingStaff);
      setImportResult(res);
    } catch (err: any) {
      setImportResult({
        validStaff: [],
        validAttendance: [],
        summary: { totalRows: 0, staffCount: 0, attendanceCount: 0, hasAttendanceData: false },
        errors: [`حدث خطأ أثناء تحليل الملف: ${err.message || 'تنسيق غير صالح'}`],
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        processContent(content);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleApplyPaste = () => {
    if (!pastedText.trim()) return;
    setFileName('بيانات_منسوخة.csv');
    processContent(pastedText);
  };

  const handleReset = () => {
    setImportResult(null);
    setFileName('');
    setPastedText('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExecuteImport = () => {
    if (!importResult || importResult.validStaff.length === 0) return;

    const attendanceToPass = includeAttendanceInImport ? importResult.validAttendance : [];
    onCommitImport(importResult.validStaff, attendanceToPass, importMode);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-[#0F1E3A] border border-slate-700/80 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 bg-[#0A1020] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E9B44C]/15 border border-[#E9B44C]/40 text-[#E9B44C] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <span>استيراد كشف العاملين والأخصائيين</span>
                <span className="text-xs bg-[#E9B44C]/20 text-[#E9B44C] px-2 py-0.5 rounded-full font-bold">
                  CSV / JSON
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                استيراد جماعي لبيانات قرار رقم 463 لسنة 2026 وتوزيع العاملين على الفروع الـ 4 تلقائياً بدون تكرار الأسماء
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

        {/* Templates Banner */}
        <div className="px-5 py-3 bg-gradient-to-r from-slate-900 via-[#0b162c] to-slate-900 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Download className="w-4 h-4 text-[#E9B44C]" />
            <span className="font-bold">تحميل قوالب الإكسيل الجاهزة للتعبئة:</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => downloadStaffTemplate(false)}
              className="bg-[#0A1020] hover:bg-slate-800 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer text-[11px]"
            >
              <FileText className="w-3.5 h-3.5 text-blue-400" />
              <span>قالب كشف العاملين (بدون حضور)</span>
            </button>

            <button
              onClick={() => downloadStaffTemplate(true)}
              className="bg-[#E9B44C]/15 hover:bg-[#E9B44C]/25 border border-[#E9B44C]/50 text-[#E9B44C] px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer text-[11px]"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>قالب كشف العاملين (مع الحضور والانصراف)</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {!importResult ? (
            <div className="space-y-4">
              {/* Method Tabs */}
              <div className="flex gap-2 p-1 bg-[#0A1020] rounded-2xl border border-slate-800 w-fit text-xs font-bold">
                <button
                  onClick={() => setActiveTab('upload')}
                  className={`px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-2 ${
                    activeTab === 'upload'
                      ? 'bg-[#E9B44C] text-[#0A1020] shadow-md font-black'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>رفع ملف إكسيل / CSV</span>
                </button>
                <button
                  onClick={() => setActiveTab('paste')}
                  className={`px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-2 ${
                    activeTab === 'paste'
                      ? 'bg-[#E9B44C] text-[#0A1020] shadow-md font-black'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>لصق بيانات نصية مباشرة</span>
                </button>
              </div>

              {activeTab === 'upload' ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-700 hover:border-[#E9B44C] bg-[#0A1020]/60 rounded-3xl p-8 sm:p-12 text-center cursor-pointer transition group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.txt,.json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <div className="w-16 h-16 rounded-3xl bg-slate-800/80 group-hover:bg-[#E9B44C]/20 border border-slate-700 group-hover:border-[#E9B44C]/50 text-slate-300 group-hover:text-[#E9B44C] flex items-center justify-center mx-auto mb-4 transition">
                    <UploadCloud className="w-8 h-8" />
                  </div>
                  <h4 className="text-base font-bold text-white mb-1">
                    اضغط لاختيار ملف كشف العاملين (CSV أو JSON)
                  </h4>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    يدعم الملفات المصدرة من إكسيل باللغة العربية بتنسيق UTF-8. يتعرف تلقائياً على كود الموظف، الاسم، المركز، التخصص، والراتب وحركات الحضور.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-300">
                    الصق أسطر CSV أو كود JSON هنا:
                  </label>
                  <textarea
                    rows={8}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="كود الموظف,الاسم الرباعي,الفرع,الدرجة,التخصص,الراتب,الهاتف"
                    className="w-full bg-[#0A1020] text-slate-200 border border-slate-700 rounded-2xl p-3 text-xs font-mono focus:border-[#E9B44C] outline-none"
                    dir="ltr"
                  />
                  <button
                    onClick={handleApplyPaste}
                    disabled={!pastedText.trim() || isProcessing}
                    className="bg-[#E9B44C] hover:bg-[#d89f35] disabled:opacity-50 text-[#0A1020] font-black text-xs px-5 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تحليل ومعاينة البيانات</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Analysis & Preview Result */
            <div className="space-y-4">
              {/* Summary stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-[#0A1020] border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block font-bold">الملف المفحوص</span>
                    <span className="text-xs font-bold text-white truncate block max-w-[150px]">
                      {fileName || 'ملف بيانات'}
                    </span>
                  </div>
                </div>

                <div className="bg-[#0A1020] border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block font-bold">الأخصائيين المكتشفين</span>
                    <span className="text-base font-black text-emerald-400">
                      {importResult.summary.staffCount} موظف/أخصائي
                    </span>
                  </div>
                </div>

                <div className="bg-[#0A1020] border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#E9B44C]/15 text-[#E9B44C] flex items-center justify-center shrink-0">
                    <CalendarCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block font-bold">سجلات الحضور المرفقة</span>
                    <span className="text-base font-black text-[#E9B44C]">
                      {importResult.summary.attendanceCount} حركة حضور/انصراف
                    </span>
                  </div>
                </div>
              </div>

              {/* Errors if any */}
              {importResult.errors.length > 0 && (
                <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 text-xs text-rose-300 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-rose-400 mb-1">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>ملاحظات التحليل والتحذيرات:</span>
                  </div>
                  {importResult.errors.map((err, idx) => (
                    <div key={idx}>• {err}</div>
                  ))}
                </div>
              )}

              {/* Import Options */}
              <div className="bg-[#0A1020] border border-slate-800 rounded-2xl p-4 space-y-3">
                <h4 className="text-xs font-black text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#E9B44C]" />
                  <span>خيارات تطبيق الاستيراد:</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                      importMode === 'merge'
                        ? 'bg-[#E9B44C]/10 border-[#E9B44C]/50 text-white'
                        : 'bg-slate-900/60 border-slate-800 text-slate-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                      className="mt-0.5 text-[#E9B44C] focus:ring-[#E9B44C]"
                    />
                    <div>
                      <span className="font-black text-white block">دمج وتحديث الكادر الحالي (موصى به)</span>
                      <span className="text-[11px] text-slate-400">
                        يضيف الأخصائيين الجدد ويحدّث بيانات المطابقين بالاسم أو الهاتف دون مسح الكادر السابق.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                      importMode === 'replace'
                        ? 'bg-rose-500/10 border-rose-500/50 text-white'
                        : 'bg-slate-900/60 border-slate-800 text-slate-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="mt-0.5 text-rose-500 focus:ring-rose-500"
                    />
                    <div>
                      <span className="font-black text-rose-300 block">استبدال الكادر الحالي بالكامل</span>
                      <span className="text-[11px] text-slate-400">
                        استبدال قائمة الأخصائيين الحالية بالقائمة المستوردة من هذا الكشف فقط.
                      </span>
                    </div>
                  </label>
                </div>

                {importResult.summary.attendanceCount > 0 && (
                  <label className="flex items-center gap-2.5 pt-2 border-t border-slate-800 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAttendanceInImport}
                      onChange={(e) => setIncludeAttendanceInImport(e.target.checked)}
                      className="rounded border-slate-700 text-[#E9B44C] focus:ring-[#E9B44C] w-4 h-4"
                    />
                    <span className="font-bold">
                      استيراد سجلات الحركات المسجلة في هذا الكشف ({importResult.summary.attendanceCount} حركة)
                    </span>
                  </label>
                )}
              </div>

              {/* Preview Table */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-300">
                    معاينة عينة من الكادر المستورد (أول {Math.min(importResult.validStaff.length, 6)} أخصائيين):
                  </span>
                  <button
                    onClick={handleReset}
                    className="text-[#E9B44C] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>تغيير الملف أو إعادة الفحص</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0A1020]">
                  <table className="w-full text-right text-xs text-slate-300">
                    <thead className="bg-slate-900 text-slate-400 text-[11px] font-bold border-b border-slate-800">
                      <tr>
                        <th className="p-2.5">الكود</th>
                        <th className="p-2.5">اسم الأخصائي</th>
                        <th className="p-2.5">المركز</th>
                        <th className="p-2.5">المسمى</th>
                        <th className="p-2.5">التخصص</th>
                        <th className="p-2.5">الراتب</th>
                        <th className="p-2.5">الهاتف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-medium">
                      {importResult.validStaff.slice(0, 6).map((s, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30">
                          <td className="p-2.5 font-mono text-[#E9B44C]">{s.code || '-'}</td>
                          <td className="p-2.5 font-bold text-white">{s.name}</td>
                          <td className="p-2.5">{centerMap.get(s.centerId) || s.centerId}</td>
                          <td className="p-2.5">{s.hierarchy}</td>
                          <td className="p-2.5 text-slate-400">{s.spec}</td>
                          <td className="p-2.5 font-mono">{s.salary ? `${s.salary} ج` : '-'}</td>
                          <td className="p-2.5 font-mono text-slate-400">{s.phone}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-800 bg-[#0A1020] flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            إلغاء
          </button>

          {importResult && (
            <button
              onClick={handleExecuteImport}
              disabled={importResult.validStaff.length === 0}
              className="bg-[#E9B44C] hover:bg-[#d89f35] disabled:opacity-50 text-[#0A1020] font-black text-xs sm:text-sm px-6 py-2.5 rounded-xl transition shadow-lg shadow-[#E9B44C]/25 flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                تأكيد واعتماد استيراد ({importResult.validStaff.length}) أخصائي
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
