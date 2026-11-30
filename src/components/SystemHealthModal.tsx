// NEW ADDITION - لا تمسح القديم
// Simple Plain-Arabic Diagnostic & Auto-Repair Result Modal
import React from 'react';
import {
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
  AlertTriangle,
} from 'lucide-react';
import { DiagnosticReport } from '../utils/systemDiagnostics';

interface SystemHealthModalProps {
  report: DiagnosticReport | null;
  running: boolean;
  onRerun: () => void;
  onClose: () => void;
}

export const SystemHealthModal: React.FC<SystemHealthModalProps> = ({
  report,
  running,
  onRerun,
  onClose,
}) => {
  if (!report) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 font-sans"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className={`w-full max-w-xl max-h-[90vh] overflow-y-auto bg-theme-card border-2 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 text-theme-primary ${
          report.ready ? 'border-emerald-500/60' : 'border-amber-500/60'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-theme-main pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                report.ready
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-amber-500/20 text-amber-400'
              }`}
            >
              {report.ready ? (
                <CheckCircle2 className="w-6 h-6" />
              ) : (
                <Wrench className="w-6 h-6" />
              )}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-theme-primary">
                {report.title}
              </h3>
              <p className="text-[11px] text-theme-muted mt-0.5">
                وقت الفحص: {report.checkedAt} • {report.deviceType}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-theme-sub border border-theme-main text-theme-muted hover:text-theme-primary cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Readiness Result Banner */}
        <div
          className={`p-4 rounded-2xl border-2 space-y-1.5 ${
            report.ready
              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/50 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2 font-black text-sm sm:text-base">
            {report.ready ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
            )}
            <span>{report.statusBanner}</span>
          </div>
          <p className="text-xs text-theme-primary leading-relaxed font-bold">
            {report.summaryText}
          </p>
          <p className="text-[11px] font-black pt-0.5">
            حالة الجهاز النهائية:{' '}
            <span className={report.ready ? 'text-emerald-400' : 'text-amber-400'}>
              {report.ready ? 'الجهاز جاهز للعمل ✅' : 'الجهاز غير مكتمل التهيئة بعد ⚠️'}
            </span>
          </p>
        </div>

        {/* What was repaired + What is working now */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-2">
            <div className="flex items-center gap-1.5 font-black text-theme-accent">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>ما تم إصلاحه تلقائياً ({report.fixedItems.length})</span>
            </div>
            {report.fixedItems.length === 0 ? (
              <p className="text-[11px] text-theme-muted">
                كل العناصر كانت مضبوطة بالفعل ولم تحتاج لتصحيح إضافي.
              </p>
            ) : (
              <ul className="space-y-1 text-[11px] text-theme-primary">
                {report.fixedItems.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-emerald-400 font-black">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-2">
            <div className="flex items-center gap-1.5 font-black text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>ما يعمل الآن ({report.workingItems.length})</span>
            </div>
            <ul className="space-y-1 text-[11px] text-theme-primary">
              {report.workingItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-emerald-400 font-black">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Missing / Manual Browser Actions if any */}
        {report.missingActions.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-black text-amber-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>المطلوب تنفيذه الآن بخطوة واحدة:</span>
            </div>
            <ul className="space-y-1 text-[11px] text-theme-primary font-bold">
              {report.missingActions.map((act, idx) => (
                <li key={idx}>• {act}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Full Item-by-Item Breakdown */}
        <div className="space-y-2">
          <h4 className="text-xs font-black text-theme-secondary">
            تفاصيل الفحص الشامل ({report.items.length} عناصر):
          </h4>
          <div className="space-y-1.5">
            {report.items.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-theme-sub border border-theme-main flex items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <strong className="text-theme-primary block">{item.label}</strong>
                  <span className="text-[11px] text-theme-secondary block leading-relaxed">
                    {item.detail}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 border ${
                    item.status === 'pass'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : item.status === 'fixed'
                      ? 'bg-blue-500/15 text-blue-400 border-blue-500/30'
                      : item.status === 'warn'
                      ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                      : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  }`}
                >
                  {item.status === 'pass'
                    ? 'يعمل ✓'
                    : item.status === 'fixed'
                    ? 'تم إصلاحه ✓'
                    : item.status === 'warn'
                    ? 'ملاحظة'
                    : 'يحتاج تفعيل ✕'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-theme-main">
          <button
            type="button"
            onClick={onRerun}
            disabled={running}
            className="liquid-btn flex-1 min-h-[44px] bg-theme-accent text-theme-accent-contrast font-black py-2.5 px-4 rounded-2xl text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
            <span>{running ? 'جاري الفحص والإصلاح...' : 'إعادة الفحص والإصلاح تلقائياً'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-theme-sub border border-theme-main text-theme-secondary hover:text-theme-primary font-black text-xs cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
