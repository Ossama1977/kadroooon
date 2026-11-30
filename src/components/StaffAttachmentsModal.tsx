import React, { useState } from 'react';
import {
  Staff,
  StaffAttachment,
  StaffAttachmentCategory,
  UserAccount,
} from '../types';
import {
  Paperclip,
  Upload,
  Eye,
  Download,
  Trash2,
  X,
  FileText,
  Image as ImageIcon,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { compressDataUrlImage } from '../utils/geo';

const ATTACHMENT_CATEGORIES: StaffAttachmentCategory[] = [
  'صورة شخصية',
  'صورة البطاقة وش وظهر',
  'المؤهل',
  'الشهادات',
  'خبرات سابقة',
  'أخرى (PDF / صورة)',
];

interface StaffAttachmentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  staff: Staff;
  currentUser: UserAccount;
  mediaBlocked?: boolean;
  onSaveAttachments: (staffId: number, attachments: StaffAttachment[]) => void;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const StaffAttachmentsModal: React.FC<StaffAttachmentsModalProps> = ({
  isOpen,
  onClose,
  staff,
  currentUser,
  mediaBlocked = false,
  onSaveAttachments,
  onShowToast,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<StaffAttachmentCategory>('صورة شخصية');
  const [customTitle, setCustomTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [previewItem, setPreviewItem] = useState<StaffAttachment | null>(null);

  if (!isOpen) return null;

  const attachments: StaffAttachment[] = staff.attachments || [];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (mediaBlocked) {
      onShowToast?.(
        'تم تجاوز 95% من سعة التخزين السحابي — يُمنع رفع مرفقات جديدة قبل تحرير مساحة.',
        'error'
      );
      return;
    }

    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isImage && !isPdf) {
      onShowToast?.('يُسمح فقط برفع الصور أو ملفات PDF.', 'error');
      return;
    }

    if (isPdf && file.size > 1.5 * 1024 * 1024) {
      onShowToast?.('حجم ملف PDF كبير جداً (الحد الأقصى 1.5 ميجابايت).', 'error');
      return;
    }

    setIsUploading(true);
    try {
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('invalid'));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(file);
      });

      const finalDataUrl = isImage
        ? await compressDataUrlImage(rawDataUrl, 680, 0.68)
        : rawDataUrl;

      const sizeBytes = Math.round((finalDataUrl.length * 3) / 4);
      const newAttachment: StaffAttachment = {
        id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: selectedCategory,
        title: customTitle.trim() || selectedCategory,
        fileName: file.name,
        mimeType: isImage ? 'image/jpeg' : 'application/pdf',
        dataUrl: finalDataUrl,
        sizeBytes,
        uploadedAt: new Date().toISOString(),
        uploadedBy: currentUser.name,
      };

      const nextList = [newAttachment, ...attachments];
      onSaveAttachments(staff.id, nextList);
      setCustomTitle('');
      onShowToast?.(`تم رفع وضغط المرفق (${newAttachment.title}) بنجاح.`, 'success');
    } catch {
      onShowToast?.('تعذر قراءة أو ضغط الملف المرفق.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = (attId: string) => {
    const nextList = attachments.filter((a) => a.id !== attId);
    onSaveAttachments(staff.id, nextList);
    if (previewItem?.id === attId) setPreviewItem(null);
    onShowToast?.('تم حذف المرفق من ملف الموظف.', 'info');
  };

  const handleDownload = (att: StaffAttachment) => {
    const link = document.createElement('a');
    link.href = att.dataUrl;
    link.download = att.fileName || `${att.title}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="bg-theme-card border border-theme-accent/40 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-theme-primary"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-theme-main bg-theme-sub flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-theme-accent-light text-theme-accent border border-theme-accent/30">
              <Paperclip className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base">
                📎 مرفقات ومستندات الموظف: {staff.name}
              </h3>
              <p className="text-[11px] text-theme-secondary">
                يتم ضغط الصور تلقائياً لحفظ مساحة قاعدة البيانات — متاح فقط للإدارة المركزية ومدير الفرع
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-theme-card hover:bg-rose-500/20 text-theme-secondary hover:text-rose-400 border border-theme-main cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {mediaBlocked && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>تم حظر رفع صور/مرفقات جديدة مؤقتاً لوصول الاستهلاك السحابي إلى 95%.</span>
            </div>
          )}

          {/* Upload Panel */}
          <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-3 text-xs">
            <h4 className="font-black text-theme-accent">إضافة مرفق جديد لملف الموظف:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-theme-secondary font-bold block mb-1">تصنيف المستند:</label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value as StaffAttachmentCategory)}
                  className="w-full bg-theme-card border border-theme-main rounded-xl p-2.5 text-theme-primary font-bold"
                >
                  {ATTACHMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-theme-secondary font-bold block mb-1">عنوان / ملاحظة (اختياري):</label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="مثال: شهادة التخاطب المعتمدة 2024"
                  className="w-full bg-theme-card border border-theme-main rounded-xl p-2.5 text-theme-primary"
                />
              </div>
            </div>

            <label
              className={`w-full py-3 px-4 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 font-black transition ${
                mediaBlocked
                  ? 'opacity-50 cursor-not-allowed border-rose-500/30 text-rose-400'
                  : 'cursor-pointer border-theme-accent/50 bg-theme-accent-light text-theme-accent hover:opacity-90'
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>
                {isUploading
                  ? 'جاري ضغط وحفظ المرفق...'
                  : `رفع مرفق (${selectedCategory}) — صورة أو PDF`}
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                disabled={mediaBlocked || isUploading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {/* Inline Preview Viewer */}
          {previewItem && (
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-theme-accent/50 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <strong className="text-theme-accent font-black">
                  معاينة: {previewItem.title} ({previewItem.category})
                </strong>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="px-2.5 py-1 rounded-lg bg-theme-card border border-theme-main text-theme-secondary text-[11px] font-bold cursor-pointer"
                >
                  إغلاق المعاينة
                </button>
              </div>
              {previewItem.mimeType.startsWith('image/') ? (
                <img
                  src={previewItem.dataUrl}
                  alt={previewItem.title}
                  className="max-h-80 mx-auto rounded-xl border border-theme-main object-contain"
                />
              ) : (
                <div className="p-4 rounded-xl bg-theme-card border border-theme-main text-center space-y-2 text-xs">
                  <FileText className="w-8 h-8 text-theme-accent mx-auto" />
                  <p className="font-bold text-theme-primary">{previewItem.fileName}</p>
                  <button
                    type="button"
                    onClick={() => handleDownload(previewItem)}
                    className="px-4 py-2 rounded-xl bg-theme-accent text-[#0A1020] font-black cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>تحميل وفتح ملف PDF</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Attachments List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <h4 className="font-black text-theme-primary flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>المرفقات المحفوظة بالملف ({attachments.length})</span>
              </h4>
            </div>

            {attachments.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-theme-sub border border-theme-main text-xs text-theme-muted font-bold">
                لا توجد مرفقات مضافة لهذا الموظف بعد.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="p-3 rounded-2xl bg-theme-sub border border-theme-main flex items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {att.mimeType.startsWith('image/') ? (
                        <img
                          src={att.dataUrl}
                          alt={att.title}
                          className="w-11 h-11 rounded-xl object-cover border border-theme-accent/40 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-rose-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <strong className="text-theme-primary block truncate">{att.title}</strong>
                        <span className="text-[10px] text-theme-accent font-bold block">
                          {att.category}
                        </span>
                        <span className="text-[10px] text-theme-muted font-mono">
                          {formatSize(att.sizeBytes)} •{' '}
                          {new Date(att.uploadedAt).toLocaleDateString('ar-EG')}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(att)}
                        title="عرض"
                        className="p-2 rounded-lg bg-blue-500/15 text-blue-400 hover:bg-blue-500/25 border border-blue-500/30 cursor-pointer"
                      >
                        {att.mimeType.startsWith('image/') ? (
                          <ImageIcon className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(att)}
                        title="تحميل"
                        className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(att.id)}
                        title="حذف"
                        className="p-2 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 border border-rose-500/30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
