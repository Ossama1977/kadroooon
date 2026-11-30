import React, { useState } from 'react';
import {
  AttendanceRecord,
  BackupEntry,
  FirebaseStorageStats,
  ArchivedReport,
  Center,
  Staff,
} from '../types';
import {
  Wrench,
  HardDrive,
  Image as ImageIcon,
  Video,
  FileArchive,
  CalendarClock,
  Minimize2,
  ShieldAlert,
  AlertTriangle,
  Download,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Database,
  Clock,
} from 'lucide-react';

interface MaintenanceTabProps {
  storageStats: FirebaseStorageStats;
  attendance: AttendanceRecord[];
  staff: Staff[];
  centers: Center[];
  backups: BackupEntry[];
  reports: ArchivedReport[];
  compressPhotosOnUpload: boolean;
  onToggleCompressPhotos: (val: boolean) => void;
  onRunCleanupAction: (action: CleanupActionType) => {
    deletedCount: number;
    savedMB: string;
  };
  onPreviewCleanupAction: (action: CleanupActionType) => {
    count: number;
    estimatedMB: string;
    label: string;
  };
  onExportBackup: () => void;
  onExportFullBackupNow?: () => void;
  onTriggerMidnightBackup: () => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export type CleanupActionType =
  | 'old_photos_30d'
  | 'old_videos_30d'
  | 'old_files'
  | 'old_attendance_1y'
  | 'compress_existing';

export const MaintenanceTab: React.FC<MaintenanceTabProps> = ({
  storageStats,
  attendance,
  staff,
  centers,
  backups,
  reports,
  compressPhotosOnUpload,
  onToggleCompressPhotos,
  onRunCleanupAction,
  onPreviewCleanupAction,
  onExportBackup,
  onExportFullBackupNow,
  onTriggerMidnightBackup,
  onShowToast,
}) => {
  const [pendingAction, setPendingAction] = useState<{
    type: CleanupActionType;
    count: number;
    estimatedMB: string;
    label: string;
  } | null>(null);

  const handleOpenConfirm = (type: CleanupActionType) => {
    const preview = onPreviewCleanupAction(type);
    setPendingAction({
      type,
      ...preview,
    });
  };

  const handleConfirmExecute = () => {
    if (!pendingAction) return;
    const res = onRunCleanupAction(pendingAction.type);
    onShowToast(
      `تم التنفيذ بنجاح! تم حذف/معالجة ${res.deletedCount} عنصر وتوفير ${res.savedMB} MB من المساحة.`,
      'success'
    );
    setPendingAction(null);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-theme-accent-light border border-theme-accent/40 text-theme-accent flex items-center justify-center shrink-0">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-black text-theme-primary">
              صفحة الصيانة الذكية وإدارة مساحة Firebase
            </h2>
            <p className="text-xs text-theme-secondary mt-1">
              مراقبة الخطة المجانية (1 GB)، الحفظ التلقائي كل 10 ثواني، النسخ الاحتياطي الليلي الساعة 12، وضغط الوسائط
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (onExportFullBackupNow) {
                onExportFullBackupNow();
              } else {
                onExportBackup();
                onTriggerMidnightBackup();
              }
            }}
            className="bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>💾 حفظ نسخة احتياطية كاملة الآن (Excel + JSON + سحابي)</span>
          </button>

          <button
            type="button"
            onClick={onTriggerMidnightBackup}
            className="bg-theme-accent hover:opacity-90 text-[#0A1020] font-black text-xs px-4 py-2.5 rounded-xl shadow flex items-center gap-2 cursor-pointer"
          >
            <Database className="w-4 h-4" />
            <span>أخذ نسخة سحابية</span>
          </button>
        </div>
      </div>

      {/* Firebase 1 GB Free Plan Quota Visualization */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-theme-accent" />
            <h3 className="font-black text-base text-theme-primary">
              استهلاك مساحة الخطة المجانية (Firebase Free Plan - 1 GB)
            </h3>
          </div>
          <span className="font-mono font-black text-sm text-theme-accent">
            المساحة: {storageStats.usedGB.toFixed(4)} GB من 1 GB - {storageStats.percent}%
          </span>
        </div>

        <div className="w-full h-4 bg-theme-sub rounded-full overflow-hidden border border-theme-main">
          <div
            className={`h-full transition-all duration-500 ${
              storageStats.isCritical95
                ? 'bg-rose-500'
                : storageStats.isWarning80
                ? 'bg-amber-500'
                : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.max(2, storageStats.percent)}%` }}
          />
        </div>

        {storageStats.isCritical95 && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-xs font-bold flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <span>
              تحذير أحمر (95%+): تم إيقاف رفع الصور والفيديوهات تلقائياً للحفاظ على استمرار النظام، وسيتم حفظ الحركات نصوص فقط.
            </span>
          </div>
        )}

        {!storageStats.isCritical95 && storageStats.isWarning80 && (
          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-400 text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>
              ⚠️ المساحة قربت تخلص ({storageStats.percent}%) - يرجى استخدام أدوات التنظيف أدناه لتفريغ المساحة.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
          <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
            <span className="text-theme-muted block">الصور والوسائط</span>
            <strong className="text-theme-primary font-mono text-sm">
              {(storageStats.breakdown.photosBytes / (1024 * 1024)).toFixed(2)} MB
            </strong>
          </div>
          <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
            <span className="text-theme-muted block">سجلات الحضور والكادر</span>
            <strong className="text-theme-primary font-mono text-sm">
              {(storageStats.breakdown.recordsBytes / 1024).toFixed(1)} KB
            </strong>
          </div>
          <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
            <span className="text-theme-muted block">النسخ والتقارير المؤرشفة</span>
            <strong className="text-theme-primary font-mono text-sm">
              {(storageStats.breakdown.backupsBytes / 1024).toFixed(1)} KB
            </strong>
          </div>
          <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
            <span className="text-theme-muted block">الإشعارات والباركود</span>
            <strong className="text-theme-primary font-mono text-sm">
              {(storageStats.breakdown.otherBytes / 1024).toFixed(1)} KB
            </strong>
          </div>
        </div>
      </div>

      {/* Smart Maintenance Action Buttons */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
        <h3 className="font-black text-base text-theme-primary border-b border-theme-main pb-3">
          أدوات الصيانة والتنظيف الذكية (مع معاينة المساحة والنسخ قبل الحذف)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {/* 1. Delete Old Photos > 30 days */}
          <button
            type="button"
            onClick={() => handleOpenConfirm('old_photos_30d')}
            className="p-4 rounded-2xl bg-theme-sub border border-theme-main hover:border-theme-accent text-right flex items-center justify-between gap-3 transition cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <ImageIcon className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-theme-primary block text-sm group-hover:text-theme-accent">
                  حذف صور قديمة أقدم من 30 يوم
                </strong>
                <span className="text-theme-muted text-[11px]">
                  يحذف لقطات الكاميرا القديمة مع إبقاء سجل الحضور النصي كاملاً
                </span>
              </div>
            </div>
            <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
          </button>

          {/* 2. Delete Old Videos > 30 days */}
          <button
            type="button"
            onClick={() => handleOpenConfirm('old_videos_30d')}
            className="p-4 rounded-2xl bg-theme-sub border border-theme-main hover:border-theme-accent text-right flex items-center justify-between gap-3 transition cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0">
                <Video className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-theme-primary block text-sm group-hover:text-theme-accent">
                  حذف فيديوهات قديمة أقدم من 30 يوم
                </strong>
                <span className="text-theme-muted text-[11px]">
                  تنظيف ملفات الفيديو المؤقتة الأقدم من شهر من Storage
                </span>
              </div>
            </div>
            <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
          </button>

          {/* 3. Delete Old Files */}
          <button
            type="button"
            onClick={() => handleOpenConfirm('old_files')}
            className="p-4 rounded-2xl bg-theme-sub border border-theme-main hover:border-theme-accent text-right flex items-center justify-between gap-3 transition cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
                <FileArchive className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-theme-primary block text-sm group-hover:text-theme-accent">
                  حذف ملفات قديمة
                </strong>
                <span className="text-theme-muted text-[11px]">
                  إزالة جلسات QR المنتهية والإشعارات المقروءة القديمة
                </span>
              </div>
            </div>
            <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
          </button>

          {/* 4. Delete Attendance Older Than 1 Year while Keeping Report */}
          <button
            type="button"
            onClick={() => handleOpenConfirm('old_attendance_1y')}
            className="p-4 rounded-2xl bg-theme-sub border border-theme-main hover:border-theme-accent text-right flex items-center justify-between gap-3 transition cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-theme-primary block text-sm group-hover:text-theme-accent">
                  حذف سجلات حضور أقدم من سنة مع الاحتفاظ بالتقرير
                </strong>
                <span className="text-theme-muted text-[11px]">
                  يرحّل الإجماليات لمجموعة reports قبل مسح الحركات اليومية القديمة
                </span>
              </div>
            </div>
            <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
          </button>
        </div>

        {/* 5. Compress Photos Before Upload Toggle & Batch Compress */}
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Minimize2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <strong className="text-xs sm:text-sm text-theme-primary block">
                ضغط الصور قبل الرفع (تقليل الحجم حتى 85% مجاناً)
              </strong>
              <span className="text-[11px] text-theme-secondary">
                يضمن حفظ صور التحقق بالوجه والكاميرا بأقل مساحة ممكنة ضمن خطة 1 GB المجانية.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onToggleCompressPhotos(!compressPhotosOnUpload);
                onShowToast(
                  !compressPhotosOnUpload
                    ? 'تم تفعيل ضغط الصور التلقائي قبل الرفع'
                    : 'تم إيقاف ضغط الصور التلقائي',
                  'info'
                );
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                compressPhotosOnUpload
                  ? 'bg-emerald-500 text-white'
                  : 'bg-theme-sub border border-theme-main text-theme-secondary'
              }`}
            >
              {compressPhotosOnUpload ? '✓ مفعّل تلقائياً' : 'معطّل'}
            </button>

            <button
              type="button"
              onClick={() => handleOpenConfirm('compress_existing')}
              className="px-3.5 py-2 rounded-xl bg-theme-card border border-emerald-500/40 text-emerald-400 text-xs font-bold hover:bg-emerald-500/15 transition cursor-pointer"
            >
              ضغط الصور الحالية
            </button>
          </div>
        </div>
      </div>

      {/* Automated Midnight Backups & Retained Reports Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-xl space-y-3">
          <div className="flex justify-between items-center border-b border-theme-main pb-2.5">
            <h4 className="font-black text-sm text-theme-primary flex items-center gap-2">
              <Clock className="w-4 h-4 text-theme-accent" />
              <span>سجل النسخ الاحتياطي التلقائي (الساعة 12 ليلاً)</span>
            </h4>
            <span className="text-[10px] bg-theme-accent-light text-theme-accent px-2 py-0.5 rounded-full font-bold">
              {backups.length} نسخة
            </span>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
            {backups.length === 0 ? (
              <p className="text-theme-muted text-center py-4">
                سيتم حفظ نسخة احتياطية تلقائياً الساعة 12:00 منتصف الليل أو عند الضغط على الزر أعلاه.
              </p>
            ) : (
              backups.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded-xl bg-theme-sub border border-theme-main flex justify-between items-center"
                >
                  <div>
                    <strong className="text-theme-primary block">{b.label}</strong>
                    <span className="text-[10px] text-theme-muted">
                      {b.createdAt} • {b.countsSummary || ''}
                    </span>
                  </div>
                  <span className="font-mono text-theme-accent text-[11px] font-bold">
                    {(b.sizeBytes / 1024).toFixed(1)} KB
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-xl space-y-3">
          <div className="flex justify-between items-center border-b border-theme-main pb-2.5">
            <h4 className="font-black text-sm text-theme-primary flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>التقارير المجمعة المحفوظة (reports)</span>
            </h4>
            <span className="text-[10px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded-full font-bold">
              {reports.length} تقرير
            </span>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
            {reports.length === 0 ? (
              <p className="text-theme-muted text-center py-4">
                التقارير المجمعة (اليومية/السنوية) تحفظ تلقائياً عند تنظيف السجلات أو إرسال تقرير 8 مساءً.
              </p>
            ) : (
              reports.map((r) => (
                <div
                  key={r.id}
                  className="p-2.5 rounded-xl bg-theme-sub border border-theme-main flex justify-between items-center"
                >
                  <div>
                    <strong className="text-theme-primary block">
                      {r.reportDate} ({r.periodType})
                    </strong>
                    <span className="text-[10px] text-theme-muted">
                      حضور: {r.presentCount} • تأخير: {r.lateCount} • انضباط: {r.attendanceRate}%
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-bold">محفوظ</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal with Pre-Delete Backup Button */}
      {pendingAction && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPendingAction(null)}
        >
          <div
            className="bg-theme-card border-2 border-amber-500/60 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 text-theme-primary"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-theme-main pb-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-black text-base text-theme-primary">تأكيد عملية الصيانة</h3>
                <p className="text-xs text-theme-secondary">{pendingAction.label}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main text-xs font-bold leading-relaxed text-theme-primary">
              هل أنت متأكد؟ سيتم توفير{' '}
              <span className="text-emerald-400 font-black">{pendingAction.estimatedMB} MB</span>{' '}
              من المساحة (عدد العناصر المتأثرة: <span className="text-amber-400 font-black">{pendingAction.count}</span> عنصر).
            </div>

            <button
              type="button"
              onClick={() => {
                if (onExportFullBackupNow) {
                  onExportFullBackupNow();
                } else {
                  onExportBackup();
                  onTriggerMidnightBackup();
                }
              }}
              className="w-full bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-400 font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>حفظ نسخة قبل الحذف</span>
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirmExecute}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-black py-2.5 rounded-xl text-xs cursor-pointer"
              >
                نعم، تنفيذ الصيانة الآن
              </button>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="flex-1 bg-theme-sub border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
