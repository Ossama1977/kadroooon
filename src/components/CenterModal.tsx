import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Center, Staff, PermissionRequest, AttendanceRecord } from '../types';
import {
  Building2,
  Users,
  MapPin,
  X,
  ArrowUpRight,
  Printer,
  FileDown,
  Phone,
  MessageSquare,
  ExternalLink,
  Clock,
  Edit3,
  Trash2,
  Save,
} from 'lucide-react';
import { generateDynamicQrPayload } from '../utils/geo';
import { ReportPreviewModal, ReportPreviewPayload } from './ReportPreviewModal';

interface CenterModalProps {
  centerId: string;
  centers: Center[];
  staff: Staff[];
  permissions: PermissionRequest[];
  attendance?: AttendanceRecord[];
  canManage?: boolean;
  onEditCenter?: (centerId: string, updated: Partial<Center>) => void;
  onDeleteCenter?: (centerId: string) => void;
  onOpenStaffProfile: (staffId: number) => void;
  onClose: () => void;
}

export const CenterModal: React.FC<CenterModalProps> = ({
  centerId,
  centers,
  staff,
  permissions,
  attendance = [],
  canManage = false,
  onEditCenter,
  onDeleteCenter,
  onOpenStaffProfile,
  onClose,
}) => {
  const center = centers.find((c) => c.id === centerId);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [previewPayload, setPreviewPayload] = useState<ReportPreviewPayload | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const touchStartYRef = useRef<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  const [editName, setEditName] = useState(center?.name || '');
  const [editCity, setEditCity] = useState(center?.city || '');
  const [editManagerName, setEditManagerName] = useState(center?.managerName || '');
  const [editManagerPhone, setEditManagerPhone] = useState(center?.managerPhone || center?.phone || '');
  const [editAddress, setEditAddress] = useState(center?.address || '');
  const [editRadius, setEditRadius] = useState(String(center?.radiusMeters || 100));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!center || !qrCanvasRef.current) return;
    const { payload } = generateDynamicQrPayload(center.id, 'morning', 360);
    QRCode.toCanvas(qrCanvasRef.current, payload, {
      width: 140,
      margin: 1,
      color: { dark: '#0A1020', light: '#ffffff' },
    }).catch(() => {});
  }, [center]);

  if (!center) return null;

  const todayStr = new Date().toISOString().slice(0, 10);
  const centerStaff = staff.filter((s) => s.centerId === centerId);
  const centerPermissions = permissions.filter((p) => p.centerId === centerId);
  const todayPresentNames = new Set(
    attendance
      .filter((a) => a.centerId === centerId && a.date === todayStr && a.type === 'حضور')
      .map((a) => a.name)
  );
  const attendancePercent =
    centerStaff.length > 0 ? Math.round((todayPresentNames.size / centerStaff.length) * 100) : 0;

  const cleanPhone = (center.whatsapp || center.managerPhone || center.phone || '').replace(/\D/g, '');
  const waNum = cleanPhone.startsWith('0')
    ? '2' + cleanPhone
    : cleanPhone.startsWith('2')
    ? cleanPhone
    : '20' + cleanPhone;

  const mapUrl = `https://www.google.com/maps?q=${center.lat},${center.lng}`;

  const openCenterReportPreview = () => {
    const rows = centerStaff.map((s, idx) => {
      const isHere = todayPresentNames.has(s.name);
      return [
        idx + 1,
        s.name,
        s.jobTitle || s.hierarchy,
        s.phone || '-',
        isHere ? 'حاضر اليوم' : 'لم يسجل',
      ];
    });

    setPreviewPayload({
      title: `تقرير الفرع: ${center.name}`,
      subtitle: `العنوان: ${center.address || center.city} • GPS: ${center.lat}, ${center.lng}`,
      scopeLabel: center.name,
      periodLabel: `اليوم (${todayStr})`,
      columns: [
        { id: 'num', label: 'م', type: 'number' },
        { id: 'name', label: 'الاسم' },
        { id: 'job', label: 'الوظيفة' },
        { id: 'phone', label: 'الهاتف', type: 'phone' },
        { id: 'status', label: 'حالة اليوم' },
      ],
      rows,
      summaryStats: [
        { label: 'المدير المسؤول', value: center.managerName || '-' },
        { label: 'عدد الموظفين', value: centerStaff.length },
        { label: 'حضور اليوم', value: todayPresentNames.size },
        { label: 'نسبة الحضور', value: `${attendancePercent}%` },
      ],
      whatsappTargetPhone: center.whatsapp || center.managerPhone || center.phone,
      filenamePrefix: `تقرير_فرع_${center.id}`,
    });
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="mobile-bottom-sheet bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl space-y-5 text-theme-primary transition-transform"
        style={dragOffsetY > 0 ? { transform: `translateY(${dragOffsetY}px)` } : undefined}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartYRef.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchMove={(e) => {
          if (touchStartYRef.current === null) return;
          const dy = (e.touches[0]?.clientY ?? 0) - touchStartYRef.current;
          if (dy > 0) setDragOffsetY(Math.min(dy, 180));
        }}
        onTouchEnd={() => {
          if (dragOffsetY > 90) {
            setDragOffsetY(0);
            onClose();
          } else {
            setDragOffsetY(0);
          }
          touchStartYRef.current = null;
        }}
      >
        <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto mb-1" />
        {/* Header */}
        <div className="flex flex-wrap justify-between items-start gap-2 border-b border-theme-main pb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-theme-accent-light border border-theme-accent/40 text-theme-accent flex items-center justify-center font-black shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg md:text-xl font-black text-theme-primary">{center.name}</h3>
              <p className="text-xs text-theme-secondary flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-theme-accent" />
                <span>
                  {center.city} • {center.address || 'محافظة البحيرة'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 no-print flex-wrap">
            <button
              type="button"
              onClick={openCenterReportPreview}
              className="liquid-btn p-2 text-theme-accent-contrast bg-theme-accent rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">معاينة / طباعة / PDF</span>
            </button>
            <button
              type="button"
              onClick={openCenterReportPreview}
              className="p-2 text-theme-accent bg-theme-sub border border-theme-main rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تقرير</span>
            </button>
            {canManage && onEditCenter && (
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className="p-2 text-theme-accent bg-theme-accent-light border border-theme-accent/40 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">تعديل</span>
              </button>
            )}
            {canManage && onDeleteCenter && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="p-2 text-rose-400 bg-rose-500/15 border border-rose-500/40 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">حذف</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 text-theme-secondary hover:text-theme-primary rounded-xl bg-theme-sub border border-theme-main cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Confirm Delete Banner */}
        {confirmDelete && onDeleteCenter && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 space-y-2 text-xs">
            <p className="font-black text-rose-400">تأكيد حذف فرع ({center.name}) من Firestore؟</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onDeleteCenter(center.id);
                  onClose();
                }}
                className="flex-1 bg-rose-600 text-white font-black py-2 rounded-xl cursor-pointer"
              >
                نعم، حذف الفرع
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 bg-theme-card border border-theme-main text-theme-primary font-bold py-2 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {/* Inline Edit Form */}
        {isEditing && onEditCenter && (
          <div className="p-4 rounded-2xl bg-theme-sub border-2 border-theme-accent/40 space-y-2.5 text-xs">
            <h4 className="font-black text-theme-accent">تعديل بيانات الفرع:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="اسم الفرع"
                className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
              />
              <input
                type="text"
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
                placeholder="المدينة"
                className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
              />
              <input
                type="text"
                value={editManagerName}
                onChange={(e) => setEditManagerName(e.target.value)}
                placeholder="اسم مدير الفرع"
                className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
              />
              <input
                type="text"
                dir="ltr"
                value={editManagerPhone}
                onChange={(e) => setEditManagerPhone(e.target.value)}
                placeholder="رقم الهاتف"
                className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
              />
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="العنوان"
                className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
              />
              <input
                type="number"
                value={editRadius}
                onChange={(e) => setEditRadius(e.target.value)}
                placeholder="النطاق بالمتر"
                className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onEditCenter(center.id, {
                    name: editName.trim() || center.name,
                    city: editCity.trim() || center.city,
                    managerName: editManagerName.trim(),
                    managerPhone: editManagerPhone.trim(),
                    phone: editManagerPhone.trim(),
                    address: editAddress.trim(),
                    radiusMeters: Number(editRadius) || 100,
                  });
                  setIsEditing(false);
                }}
                className="liquid-btn flex-1 bg-theme-accent text-theme-accent-contrast font-black py-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ التعديلات</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="flex-1 bg-theme-card border border-theme-main text-theme-secondary font-bold py-2 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {/* Center Details + QR Side-by-Side */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 grid grid-cols-2 gap-3 p-4 bg-theme-sub rounded-2xl border border-theme-main text-xs">
            <div>
              <span className="text-theme-muted block mb-0.5">مدير الفرع:</span>
              <strong className="text-theme-primary">{center.managerName || 'إدارة المركز'}</strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">نسبة الحضور اليوم:</span>
              <strong className="text-emerald-400 text-sm font-black">
                {attendancePercent}% ({todayPresentNames.size}/{centerStaff.length})
              </strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">إحداثيات GPS المعتمدة:</span>
              <strong className="text-theme-accent font-mono text-[11px]" dir="ltr">
                {center.lat}, {center.lng}
              </strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">مواعيد العمل والنطاق:</span>
              <strong className="text-theme-primary text-[11px] flex items-center gap-1">
                <Clock className="w-3 h-3 text-theme-accent" />
                <span>
                  {center.workStartTime || '08:00'} - {center.workEndTime || '14:00'} ({center.radiusMeters || 200}م)
                </span>
              </strong>
            </div>

            <div className="col-span-2 flex flex-wrap gap-2 pt-2 border-t border-theme-main no-print">
              <a
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 bg-theme-card border border-theme-main hover:border-theme-accent text-theme-accent py-2 px-3 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>الموقع على الخريطة</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              {(center.managerPhone || center.phone) && (
                <a
                  href={`tel:${center.managerPhone || center.phone}`}
                  className="liquid-btn bg-theme-accent text-theme-accent-contrast py-2 px-3 rounded-xl font-black text-[11px] flex items-center justify-center gap-1"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>اتصال</span>
                </a>
              )}
              {waNum && (
                <a
                  href={`https://wa.me/${waNum}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-600 text-white py-2 px-3 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>واتساب</span>
                </a>
              )}
            </div>
          </div>

          {/* Live Branch QR Preview */}
          <div className="p-3 bg-white rounded-2xl border-2 border-[#E9B44C] flex flex-col items-center justify-center text-center">
            <canvas ref={qrCanvasRef} className="rounded-lg" />
            <span className="text-[10px] font-black text-slate-800 mt-1.5">
              QR الفرع المباشر (30ث)
            </span>
          </div>
        </div>

        {/* Staff */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h4 className="font-bold text-xs text-theme-primary flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-theme-accent" />
              <span>فريق العمل بالفرع ({centerStaff.length}) • الاستئذانات ({centerPermissions.length}):</span>
            </h4>
          </div>

          <div className="space-y-1.5 max-h-[190px] overflow-y-auto p-1.5 bg-theme-sub rounded-2xl border border-theme-main text-xs">
            {centerStaff.map((s) => (
              <div
                key={s.id}
                onClick={() => {
                  onClose();
                  onOpenStaffProfile(s.id);
                }}
                className="p-2.5 rounded-xl bg-theme-card border border-theme-main hover:border-theme-accent flex justify-between items-center transition cursor-pointer"
              >
                <div>
                  <span className="font-bold text-theme-primary text-xs">{s.name}</span>
                  <span className="text-[10px] bg-theme-sub text-theme-secondary px-2 py-0.5 rounded mr-2">
                    {s.hierarchy}
                  </span>
                  <p className="text-[10px] text-theme-muted mt-0.5">{s.spec}</p>
                </div>
                <span className="text-theme-accent font-bold text-xs flex items-center gap-1">
                  <span>الملف</span>
                  <ArrowUpRight className="w-3 h-3" />
                </span>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full bg-theme-sub hover:opacity-85 border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl text-xs transition cursor-pointer no-print"
        >
          إغلاق ملف المركز
        </button>
      </div>

      <ReportPreviewModal
        isOpen={Boolean(previewPayload)}
        onClose={() => setPreviewPayload(null)}
        report={previewPayload}
      />
    </div>
  );
};
