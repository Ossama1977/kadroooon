import React, { useState, useMemo } from 'react';
import {
  X,
  Eye,
  Edit3,
  Printer,
  FileDown,
  FileSpreadsheet,
  MessageCircle,
  Check,
  Calendar,
} from 'lucide-react';
import { formatHijriAndGregorianDate } from '../utils/egyptianId';
import { exportPrintablePdfReport, printFormattedHtmlReport } from '../utils/export';
import { downloadGenuineXlsx } from '../utils/staffExportImport';

export interface ReportPreviewColumn {
  id: string;
  label: string;
  type?: 'text' | 'number' | 'currency' | 'phone' | 'badge';
}

export interface ReportPreviewPayload {
  title: string;
  subtitle?: string;
  scopeLabel: string;
  periodLabel: string;
  columns: ReportPreviewColumn[];
  rows: (string | number)[][];
  notes?: string;
  summaryStats?: { label: string; value: string | number }[];
  whatsappTargetPhone?: string;
  whatsappFullText?: string;
  filenamePrefix?: string;
}

interface ReportPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: ReportPreviewPayload | null;
  onConfirmSendNow?: () => void;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const ReportPreviewModal: React.FC<ReportPreviewModalProps> = ({
  isOpen,
  onClose,
  report,
  onConfirmSendNow,
  onShowToast,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [editedSubtitle, setEditedSubtitle] = useState('');
  const [editedScope, setEditedScope] = useState('');
  const [editedNotes, setEditedNotes] = useState('');
  const [hiddenColIds, setHiddenColIds] = useState<string[]>([]);

  // Reset inline edits whenever a new report payload opens
  const [lastReportKey, setLastReportKey] = useState('');
  const currentKey = report ? `${report.title}_${report.rows.length}_${report.scopeLabel}` : '';
  if (report && currentKey !== lastReportKey) {
    setLastReportKey(currentKey);
    setEditedTitle(report.title);
    setEditedSubtitle(
      report.subtitle ||
        'مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة - مراكز شباب (الابعادية - ايتاي البارود - بريم بكوم حماده - رشيد)'
    );
    setEditedScope(report.scopeLabel);
    setEditedNotes(report.notes || '');
    setHiddenColIds([]);
    setIsEditing(false);
  }

  const dates = useMemo(() => formatHijriAndGregorianDate(), [isOpen]);

  if (!isOpen || !report) return null;

  const activeColumns = report.columns.filter((c) => !hiddenColIds.includes(c.id));
  const activeColIndices = report.columns
    .map((c, idx) => (!hiddenColIds.includes(c.id) ? idx : -1))
    .filter((idx) => idx !== -1);

  const visibleRows = report.rows.map((r) => activeColIndices.map((idx) => r[idx] ?? '-'));

  const toggleColumn = (colId: string) => {
    setHiddenColIds((prev) => {
      if (prev.includes(colId)) return prev.filter((id) => id !== colId);
      if (report.columns.length - prev.length <= 1) return prev;
      return [...prev, colId];
    });
  };

  const buildSectionsHtml = () => {
    const kpiHtml =
      report.summaryStats && report.summaryStats.length > 0
        ? `<div class="kpi-grid">${report.summaryStats
            .map(
              (s) =>
                `<div class="kpi"><strong>${s.value}</strong><span>${s.label}</span></div>`
            )
            .join('')}</div>`
        : '';

    const metaBanner = `<p style="font-size:12px; margin-bottom:10px; color:#334155;"><strong>النطاق:</strong> ${editedScope} &nbsp;|&nbsp; <strong>الفترة:</strong> ${report.periodLabel}</p>`;
    const notesHtml = editedNotes
      ? `<div style="margin-top:14px; padding:10px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc; font-size:11px;"><strong>ملاحظات واعتماد:</strong> ${editedNotes}</div>`
      : '';

    const tableHtml = `
      <table>
        <thead>
          <tr>${activeColumns.map((c) => `<th>${c.label}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${visibleRows
            .map(
              (row) =>
                `<tr>${row.map((cell) => `<td>${String(cell ?? '-')}</td>`).join('')}</tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
    return `${metaBanner}${kpiHtml}${tableHtml}${notesHtml}`;
  };

  const handlePrint = () => {
    printFormattedHtmlReport(editedTitle || report.title, buildSectionsHtml());
    onShowToast?.('تم تجهيز التقرير للطباعة العربية النظيفة.', 'success');
  };

  const handleDownloadPdf = () => {
    exportPrintablePdfReport(
      editedTitle || report.title,
      buildSectionsHtml(),
      report.filenamePrefix || 'تقرير_مراكز_تأهيل_البحيرة'
    );
    onShowToast?.('تم تحميل ملف التقرير العربي للطباعة/الحفظ كـ PDF.', 'success');
  };

  const handleDownloadExcel = async () => {
    await downloadGenuineXlsx({
      filename: `${report.filenamePrefix || 'تقرير_مراكز_تأهيل_البحيرة'}_${new Date().toISOString().slice(0, 10)}`,
      title: editedTitle || report.title,
      subtitle: editedSubtitle,
      metaRows: [
        { label: 'نطاق التقرير', value: editedScope },
        { label: 'الفترة الزمنية', value: report.periodLabel },
        { label: 'عدد السجلات', value: `${visibleRows.length} سجل` },
        ...(editedNotes ? [{ label: 'ملاحظات', value: editedNotes }] : []),
      ],
      headers: activeColumns.map((c) => c.label),
      rows: visibleRows,
      fieldTypes: activeColumns.map((c) => c.type || 'text'),
    });
    onShowToast?.('تم تصدير ملف Excel (.xlsx) بنجاح بتنسيق احترافي.', 'success');
  };

  const handleSendWhatsApp = () => {
    const cleanPhone = (report.whatsappTargetPhone || '').replace(/\D/g, '');
    const waTarget = cleanPhone.startsWith('0') ? `20${cleanPhone.slice(1)}` : cleanPhone;

    const previewLines = visibleRows
      .slice(0, 15)
      .map((r, i) => `${i + 1}. ${r.slice(0, 4).join(' | ')}`)
      .join('\n');

    const text =
      report.whatsappFullText && !isEditing
        ? report.whatsappFullText
        : [
            `*kadroooon - مراكز تأهيل البحيرة*`,
            `*${editedTitle}*`,
            `النطاق: ${editedScope}`,
            `الفترة: ${report.periodLabel}`,
            `الهجري: ${dates.hijri}`,
            `الميلادي: ${dates.gregorian}`,
            `إجمالي السجلات: ${visibleRows.length}`,
            previewLines ? `\n${previewLines}` : '',
            editedNotes ? `\nملاحظة: ${editedNotes}` : '',
          ]
            .filter(Boolean)
            .join('\n');

    const url = waTarget
      ? `https://wa.me/${waTarget}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    onConfirmSendNow?.();
    onShowToast?.('تم تجهيز وفتح واتساب لإرسال التقرير المنسق.', 'success');
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-fadeIn"
      dir="rtl"
    >
      <div className="bg-theme-card border border-theme-accent/40 rounded-3xl shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Top Action Bar */}
        <div className="p-4 sm:p-5 border-b border-theme-main bg-theme-sub flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-theme-accent-light text-theme-accent border border-theme-accent/30">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-theme-primary">
                معاينة التقرير الرسمي قبل الإخراج — kadroooon - مراكز تأهيل البحيرة
              </h3>
              <p className="text-[11px] text-theme-secondary">
                يمكنك المعاينة، التعديل المباشر، تخصيص الأعمدة، ثم الطباعة أو حفظ PDF/Excel أو الإرسال للواتساب
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-theme-card hover:bg-rose-500/20 text-theme-secondary hover:text-rose-400 border border-theme-main transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 6 Required Interactive Controls */}
        <div className="px-4 sm:px-6 py-3 border-b border-theme-main bg-theme-card flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsEditing(false)}
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition cursor-pointer ${
              !isEditing
                ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow'
                : 'bg-theme-sub text-theme-secondary border-theme-main'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>معاينة</span>
          </button>

          <button
            onClick={() => setIsEditing((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition cursor-pointer ${
              isEditing
                ? 'bg-blue-600 text-white border-blue-500 shadow'
                : 'bg-theme-sub text-theme-primary hover:border-blue-400 border-theme-main'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            <span>{isEditing ? 'حفظ التعديل' : 'تعديل قبل الإرسال'}</span>
          </button>

          <button
            onClick={handlePrint}
            className="px-3 py-2 rounded-xl text-xs font-black bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/40 flex items-center gap-1.5 transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>

          <button
            onClick={handleDownloadPdf}
            className="px-3 py-2 rounded-xl text-xs font-black bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>تحميل PDF</span>
          </button>

          <button
            onClick={handleDownloadExcel}
            className="px-3 py-2 rounded-xl text-xs font-black bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تحميل Excel</span>
          </button>

          <button
            onClick={handleSendWhatsApp}
            className="px-3 py-2 rounded-xl text-xs font-black bg-green-600 hover:bg-green-700 text-white flex items-center gap-1.5 transition shadow cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>موافق - ارسال الآن</span>
          </button>
        </div>

        {/* Column Toggle Chips */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-theme-main bg-theme-sub/60 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-theme-secondary ml-2">أعمدة التقرير الظاهرة:</span>
          {report.columns.map((c) => {
            const active = !hiddenColIds.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => toggleColumn(c.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition cursor-pointer ${
                  active
                    ? 'bg-theme-accent-light border-theme-accent/50 text-theme-accent'
                    : 'bg-theme-card border-theme-main text-theme-muted opacity-65'
                }`}
              >
                {active && <Check className="w-3 h-3" />}
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>

        {/* Report Body Scrollable Paper Preview */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950/50 space-y-4">
          {isEditing && (
            <div className="bg-blue-950/40 border border-blue-500/40 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-blue-200 block mb-1">عنوان التقرير</label>
                <input
                  type="text"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  className="w-full bg-theme-card border border-theme-main rounded-xl px-3 py-2 text-theme-primary"
                />
              </div>
              <div>
                <label className="font-bold text-blue-200 block mb-1">نطاق التقرير / الفرع</label>
                <input
                  type="text"
                  value={editedScope}
                  onChange={(e) => setEditedScope(e.target.value)}
                  className="w-full bg-theme-card border border-theme-main rounded-xl px-3 py-2 text-theme-primary"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-blue-200 block mb-1">الوصف الرسمي</label>
                <input
                  type="text"
                  value={editedSubtitle}
                  onChange={(e) => setEditedSubtitle(e.target.value)}
                  className="w-full bg-theme-card border border-theme-main rounded-xl px-3 py-2 text-theme-primary"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-blue-200 block mb-1">ملاحظات إضافية أسفل التقرير</label>
                <textarea
                  rows={2}
                  value={editedNotes}
                  onChange={(e) => setEditedNotes(e.target.value)}
                  placeholder="أضف أية ملاحظات أو توقيعات اعتماد..."
                  className="w-full bg-theme-card border border-theme-main rounded-xl px-3 py-2 text-theme-primary"
                />
              </div>
            </div>
          )}

          {/* Paper Sheet */}
          <div className="bg-white text-slate-900 rounded-2xl shadow-2xl p-5 sm:p-7 border-t-4 border-[#E9B44C] space-y-5">
            {/* Official Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b-2 border-[#0F1E3A] pb-4">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-[#0F1E3A]">
                  kadroooon - مراكز تأهيل البحيرة — {editedTitle}
                </h2>
                <p className="text-xs font-bold text-slate-600 mt-1">{editedSubtitle}</p>
                <div className="flex flex-wrap gap-2 mt-2 text-[11px]">
                  <span className="bg-slate-100 border border-slate-300 px-2.5 py-0.5 rounded-md font-bold text-slate-800">
                    النطاق: {editedScope}
                  </span>
                  <span className="bg-amber-50 border border-amber-300 px-2.5 py-0.5 rounded-md font-bold text-amber-900">
                    الفترة: {report.periodLabel}
                  </span>
                </div>
              </div>

              <div className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700 space-y-1 shrink-0">
                <div className="flex items-center gap-1.5 font-bold text-[#0F1E3A]">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  <span>الهجري: {dates.hijri}</span>
                </div>
                <div className="font-bold">الميلادي: {dates.gregorian}</div>
                <div className="text-slate-500">وقت الإصدار: {dates.time}</div>
              </div>
            </div>

            {/* Summary KPIs */}
            {report.summaryStats && report.summaryStats.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {report.summaryStats.map((st, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center"
                  >
                    <strong className="text-lg font-black text-[#0F1E3A] block">
                      {st.value}
                    </strong>
                    <span className="text-[11px] font-bold text-slate-600">{st.label}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Data Table */}
            <div className="overflow-x-auto border border-slate-300 rounded-xl">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="bg-[#0F1E3A] text-[#E9B44C]">
                    {activeColumns.map((col) => (
                      <th
                        key={col.id}
                        className="p-2.5 font-black border border-slate-700 whitespace-nowrap"
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={activeColumns.length}
                        className="p-6 text-center text-slate-500 font-bold"
                      >
                        لا توجد سجلات مطابقة لمعايير التصفية المختارة.
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={rIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="p-2 border border-slate-200 text-slate-800 font-semibold whitespace-nowrap"
                          >
                            {String(cell ?? '-')}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {editedNotes && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-xs text-slate-800">
                <strong className="font-black">ملاحظات:</strong> {editedNotes}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
