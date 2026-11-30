import React, { useEffect, useState } from 'react';
import {
  AttendanceRecord,
  Center,
  EntityDetailTarget,
  PermissionRequest,
  PermissionStatus,
  PermissionType,
  SmartNotification,
  SpecialistSession,
  Staff,
  UserAccount,
} from '../types';
import { getSpecialistStatusMeta } from '../utils/specialistStatuses';
import {
  canViewOnlineAttendanceMeta,
  isSanitizedNormalAttendanceDisplay,
  sanitizeAttendanceRecord,
} from '../utils/onlineAttendanceService';
import {
  X,
  Edit3,
  Trash2,
  Printer,
  Save,
  AlertTriangle,
  Calendar,
  Clock,
  MapPin,
  User,
  CheckCircle2,
  Bell,
  FileText,
  Stethoscope,
} from 'lucide-react';
import { exportPrintablePdfReport } from '../utils/export';

interface EntityDetailModalProps {
  target: EntityDetailTarget | null;
  centers: Center[];
  staff?: Staff[];
  currentUser?: UserAccount | null;
  canEdit?: boolean;
  onClose: () => void;
  onSaveSession?: (session: SpecialistSession) => void;
  onDeleteSession?: (sessionId: number) => void;
  onSaveAttendance?: (record: AttendanceRecord) => void;
  onDeleteAttendance?: (recordId: number) => void;
  onSavePermission?: (perm: PermissionRequest) => void;
  onDeletePermission?: (permId: number) => void;
  onMarkNotificationRead?: (notifId: string) => void;
  onDeleteNotification?: (notifId: string) => void;
  onOpenStaffProfileByName?: (name: string, staffId?: number) => void;
}

export const EntityDetailModal: React.FC<EntityDetailModalProps> = ({
  target,
  centers,
  staff = [],
  currentUser,
  canEdit = true,
  onClose,
  onSaveSession,
  onDeleteSession,
  onSaveAttendance,
  onDeleteAttendance,
  onSavePermission,
  onDeletePermission,
  onMarkNotificationRead,
  onDeleteNotification,
  onOpenStaffProfileByName,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Editable states initialized whenever target changes
  const [sessionForm, setSessionForm] = useState<SpecialistSession | null>(null);
  const [attForm, setAttForm] = useState<AttendanceRecord | null>(null);
  const [permForm, setPermForm] = useState<PermissionRequest | null>(null);
  const [notifData, setNotifData] = useState<SmartNotification | null>(null);

  useEffect(() => {
    setIsEditing(false);
    setConfirmDelete(false);
    if (!target) {
      setSessionForm(null);
      setAttForm(null);
      setPermForm(null);
      setNotifData(null);
      return;
    }
    if (target.kind === 'session') setSessionForm({ ...target.data });
    if (target.kind === 'attendance') setAttForm(sanitizeAttendanceRecord({ ...target.data }, currentUser));
    if (target.kind === 'permission') setPermForm({ ...target.data });
    if (target.kind === 'notification') setNotifData({ ...target.data });
  }, [target, currentUser]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const centerMap = new Map(centers.map((c) => [c.id, c.name]));

  const buildRowsHtml = (subtitle: string, rows: [string, string][]) => {
    const esc = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    return `<p style="font-size:12px;font-weight:700;color:#334155;margin-bottom:10px">${esc(subtitle)}</p>
      <table>
        <thead><tr><th>البند</th><th>التفاصيل</th></tr></thead>
        <tbody>
          ${rows.map(([k, v]) => `<tr><td><strong>${esc(k)}</strong></td><td>${esc(v)}</td></tr>`).join('')}
        </tbody>
      </table>`;
  };

  const handlePrintPdf = () => {
    if (target.kind === 'session' && sessionForm) {
      exportPrintablePdfReport(
        `تفاصيل الجلسة التأهيلية: ${sessionForm.title}`,
        buildRowsHtml(
          `الأخصائي: ${sessionForm.specialistName} • الفرع: ${sessionForm.centerName}`,
          [
            ['عنوان الجلسة', sessionForm.title],
            ['الأخصائي', sessionForm.specialistName],
            ['التخصص / الفئة', sessionForm.category],
            ['الفرع', sessionForm.centerName],
            ['التاريخ والوقت', `${sessionForm.date} • ${sessionForm.time}`],
            ['الحالة', sessionForm.status],
            ['عدد الحالات', String(sessionForm.casesCount)],
            ['ملاحظات', sessionForm.notes || '-'],
          ]
        ),
        `تفاصيل_جلسة_${sessionForm.id}`
      );
    } else if (target.kind === 'attendance' && attForm) {
      const canViewOnline = canViewOnlineAttendanceMeta(currentUser, attForm);
      const isNormalSanitized =
        !canViewOnline && isSanitizedNormalAttendanceDisplay(attForm, currentUser);
      const isOwnOnline =
        canViewOnline &&
        (attForm.method === 'online' || attForm.isOnline || attForm.isApprovedException);
      const methodLabel = isNormalSanitized
        ? 'حضور طبيعي'
        : isOwnOnline
        ? 'حضور أون لاين'
        : attForm.method;
      const distLabel = isNormalSanitized
        ? '-'
        : attForm.distanceMeters !== undefined
        ? `${attForm.distanceMeters} متر`
        : '-';
      const notesLabel = isNormalSanitized
        ? 'حضور طبيعي'
        : attForm.notes || attForm.exceptionLabel || '-';
      exportPrintablePdfReport(
        `تفاصيل حركة ${attForm.type}: ${attForm.name}`,
        buildRowsHtml(
          `الفرع: ${centerMap.get(attForm.centerId) || attForm.centerId}`,
          [
            ['الموظف / الأخصائي', attForm.name],
            ['الفرع', centerMap.get(attForm.centerId) || attForm.centerId],
            ['نوع الحركة', attForm.type],
            ['التاريخ', attForm.date],
            ['الوقت', attForm.timeWithSeconds || attForm.time],
            ['طريقة التسجيل', methodLabel],
            ['التأخير', `${attForm.delay || 0} دقيقة`],
            ['المسافة من المركز', distLabel],
            ['حالة الاعتماد', attForm.managerApprovalStatus || 'approved'],
            ['ملاحظات', notesLabel],
          ]
        ),
        `سجل_حضور_${attForm.id}`
      );
    } else if (target.kind === 'permission' && permForm) {
      exportPrintablePdfReport(
        `طلب استئذان / إجازة: ${permForm.staffName}`,
        buildRowsHtml(
          `الفرع: ${centerMap.get(permForm.centerId) || permForm.centerId}`,
          [
            ['اسم الموظف', permForm.staffName],
            ['نوع الطلب', permForm.type],
            ['من', permForm.from],
            ['إلى', permForm.to],
            ['السبب', permForm.reason],
            ['الحالة', permForm.status],
            ['المراجع', permForm.reviewedBy || '-'],
          ]
        ),
        `استئذان_${permForm.id}`
      );
    } else if (target.kind === 'notification' && notifData) {
      exportPrintablePdfReport(
        `إشعار النظام: ${notifData.title}`,
        buildRowsHtml(notifData.createdAt, [
          ['العنوان', notifData.title],
          ['الرسالة', notifData.message],
          ['الموظف المرتبط', notifData.staffName || '-'],
          ['الفرع', notifData.centerId ? centerMap.get(notifData.centerId) || notifData.centerId : '-'],
        ]),
        `تنبيه_${notifData.id}`
      );
    }
  };

  const handleConfirmDelete = () => {
    if (target.kind === 'session' && sessionForm && onDeleteSession) {
      onDeleteSession(sessionForm.id);
    } else if (target.kind === 'attendance' && attForm && onDeleteAttendance) {
      onDeleteAttendance(attForm.id);
    } else if (target.kind === 'permission' && permForm && onDeletePermission) {
      onDeletePermission(permForm.id);
    } else if (target.kind === 'notification' && notifData && onDeleteNotification) {
      onDeleteNotification(notifData.id);
    }
    setConfirmDelete(false);
    onClose();
  };

  const handleSave = () => {
    if (target.kind === 'session' && sessionForm && onSaveSession) {
      onSaveSession(sessionForm);
    } else if (target.kind === 'attendance' && attForm && onSaveAttendance) {
      onSaveAttendance(attForm);
    } else if (target.kind === 'permission' && permForm && onSavePermission) {
      onSavePermission(permForm);
    }
    setIsEditing(false);
  };

  // NEW ADDITION - Swipe Down to Close Mobile Bottom Sheet
  const touchStartYRef = React.useRef<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="mobile-bottom-sheet bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 text-theme-primary transition-transform"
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
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-theme-main pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-theme-accent-light text-theme-accent border border-theme-accent/40 flex items-center justify-center shrink-0">
              {target.kind === 'session' && <Stethoscope className="w-5 h-5" />}
              {target.kind === 'attendance' && <Clock className="w-5 h-5" />}
              {target.kind === 'permission' && <FileText className="w-5 h-5" />}
              {target.kind === 'notification' && <Bell className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-black text-base text-theme-primary">
                {target.kind === 'session' && (sessionForm?.title || 'تفاصيل الجلسة')}
                {target.kind === 'attendance' && `سجل ${attForm?.type}: ${attForm?.name}`}
                {target.kind === 'permission' && `طلب إذن: ${permForm?.staffName}`}
                {target.kind === 'notification' && (notifData?.title || 'تفاصيل التنبيه')}
              </h3>
              <span className="text-[11px] text-theme-secondary block">
                {target.kind === 'session' && 'ملف الجلسة التأهيلية الكامل'}
                {target.kind === 'attendance' && 'حركة بصمة / GPS موثقة'}
                {target.kind === 'permission' && 'طلب استئذان / إجازة رسمية'}
                {target.kind === 'notification' && 'تنبيه إداري من النظام'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 no-print">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="liquid-btn bg-theme-accent text-theme-accent-contrast px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer shadow"
              title="طباعة / تحميل PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة PDF</span>
            </button>
            {canEdit && target.kind !== 'notification' && (
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className="p-2 rounded-xl bg-theme-accent-light text-theme-accent border border-theme-accent/40 text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="تعديل"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>تعديل</span>
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 cursor-pointer"
                title="حذف نهائي من Firestore"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-theme-sub border border-theme-main text-theme-secondary hover:text-theme-primary cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Delete Confirmation Inline Banner */}
        {confirmDelete && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border-2 border-rose-500/50 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 font-black text-rose-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>تأكيد الحذف النهائي من السجل و Firestore؟</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-black py-2 rounded-xl cursor-pointer"
              >
                نعم، احذف الآن
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 bg-theme-card border border-theme-main text-theme-secondary font-bold py-2 rounded-xl cursor-pointer"
              >
                تراجع
              </button>
            </div>
          </div>
        )}

        {/* CONTENT: SESSION */}
        {target.kind === 'session' && sessionForm && (
          isEditing ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="text-theme-secondary font-bold block mb-1">عنوان الجلسة:</label>
                  <input
                    type="text"
                    value={sessionForm.title}
                    onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الأخصائي:</label>
                  {staff.length > 0 ? (
                    <select
                      value={sessionForm.specialistName}
                      onChange={(e) => {
                        const chosen = staff.find((s) => s.name === e.target.value);
                        const chosenCenter = chosen
                          ? centers.find((c) => c.id === chosen.centerId)
                          : undefined;
                        setSessionForm({
                          ...sessionForm,
                          specialistName: e.target.value,
                          specialistId: chosen?.id,
                          specialistStatus: chosen?.specialistStatus || sessionForm.specialistStatus,
                          centerId: chosenCenter?.id || sessionForm.centerId,
                          centerName: chosenCenter?.name || sessionForm.centerName,
                        });
                      }}
                      className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                    >
                      {!staff.some((s) => s.name === sessionForm.specialistName) && (
                        <option value={sessionForm.specialistName}>{sessionForm.specialistName}</option>
                      )}
                      {staff.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={sessionForm.specialistName}
                      onChange={(e) => setSessionForm({ ...sessionForm, specialistName: e.target.value })}
                      className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                    />
                  )}
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">التخصص:</label>
                  <input
                    type="text"
                    value={sessionForm.category}
                    onChange={(e) => setSessionForm({ ...sessionForm, category: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الفرع:</label>
                  <select
                    value={sessionForm.centerName}
                    onChange={(e) => {
                      const matched = centers.find((c) => c.name === e.target.value);
                      setSessionForm({
                        ...sessionForm,
                        centerName: e.target.value,
                        centerId: matched?.id || sessionForm.centerId,
                      });
                    }}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  >
                    {centers.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الحالة:</label>
                  <select
                    value={sessionForm.status}
                    onChange={(e) =>
                      setSessionForm({ ...sessionForm, status: e.target.value as SpecialistSession['status'] })
                    }
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  >
                    <option value="قادمة">قادمة</option>
                    <option value="جارية">جارية</option>
                    <option value="مكتملة">مكتملة</option>
                  </select>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">التاريخ:</label>
                  <input
                    type="date"
                    value={sessionForm.date}
                    onChange={(e) => setSessionForm({ ...sessionForm, date: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الوقت:</label>
                  <input
                    type="text"
                    value={sessionForm.time}
                    onChange={(e) => setSessionForm({ ...sessionForm, time: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">عدد الحالات:</label>
                  <input
                    type="number"
                    min={1}
                    value={sessionForm.casesCount}
                    onChange={(e) => setSessionForm({ ...sessionForm, casesCount: Number(e.target.value) || 1 })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-theme-secondary font-bold block mb-1">ملاحظات:</label>
                  <textarea
                    rows={2}
                    value={sessionForm.notes || ''}
                    onChange={(e) => setSessionForm({ ...sessionForm, notes: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 liquid-btn bg-theme-accent text-theme-accent-contrast font-black py-2.5 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ التعديلات في Firestore</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex-1 bg-theme-sub border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-theme-sub border border-theme-main text-xs">
              <div>
                <span className="text-theme-muted block">الأخصائي:</span>
                <strong className="text-theme-primary">{sessionForm.specialistName}</strong>
              </div>
              <div>
                <span className="text-theme-muted block">التخصص:</span>
                <strong className="text-theme-accent">{sessionForm.category}</strong>
              </div>
              <div>
                <span className="text-theme-muted block">الفرع:</span>
                <strong className="text-theme-primary">{sessionForm.centerName}</strong>
              </div>
              <div>
                <span className="text-theme-muted block">التاريخ والوقت:</span>
                <strong className="text-theme-primary">{sessionForm.date} • {sessionForm.time}</strong>
              </div>
              <div>
                <span className="text-theme-muted block">الحالة:</span>
                <strong className="text-emerald-400">{sessionForm.status}</strong>
              </div>
              <div>
                <span className="text-theme-muted block">عدد الحالات:</span>
                <strong className="text-theme-primary">{sessionForm.casesCount} حالة</strong>
              </div>
              {sessionForm.specialistStatus && (
                <div className="col-span-2">
                  <span className="text-theme-muted block mb-0.5">حالة الأخصائي وقت الجلسة:</span>
                  <span
                    className={`inline-block text-[11px] font-black px-2.5 py-0.5 rounded-lg border ${
                      getSpecialistStatusMeta(sessionForm.specialistStatus).badgeClasses
                    }`}
                  >
                    {sessionForm.specialistStatus} ({getSpecialistStatusMeta(sessionForm.specialistStatus).code})
                  </span>
                </div>
              )}
              {sessionForm.notes && (
                <div className="col-span-2 pt-2 border-t border-theme-main">
                  <span className="text-theme-muted block">ملاحظات:</span>
                  <p className="text-theme-primary mt-0.5">{sessionForm.notes}</p>
                </div>
              )}
            </div>
          )
        )}

        {/* CONTENT: ATTENDANCE RECORD */}
        {target.kind === 'attendance' && attForm && (
          isEditing ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">النوع:</label>
                  <select
                    value={attForm.type}
                    onChange={(e) => setAttForm({ ...attForm, type: e.target.value as 'حضور' | 'انصراف' })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  >
                    <option value="حضور">حضور</option>
                    <option value="انصراف">انصراف</option>
                  </select>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">التأخير (دقيقة):</label>
                  <input
                    type="number"
                    min={0}
                    value={attForm.delay}
                    onChange={(e) => setAttForm({ ...attForm, delay: Number(e.target.value) || 0 })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الوقت:</label>
                  <input
                    type="text"
                    value={attForm.time}
                    onChange={(e) => setAttForm({ ...attForm, time: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">حالة الاعتماد:</label>
                  <select
                    value={attForm.managerApprovalStatus || 'approved'}
                    onChange={(e) =>
                      setAttForm({
                        ...attForm,
                        managerApprovalStatus: e.target.value as AttendanceRecord['managerApprovalStatus'],
                      })
                    }
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  >
                    <option value="approved">معتمد</option>
                    <option value="pending">معلق</option>
                    <option value="rejected">مرفوض</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-theme-secondary font-bold block mb-1">ملاحظات إدارية:</label>
                  <textarea
                    rows={2}
                    value={attForm.notes || ''}
                    onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 liquid-btn bg-theme-accent text-theme-accent-contrast font-black py-2.5 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ التعديل</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex-1 bg-theme-sub border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {attForm.photoDataUrl && (
                <div className="rounded-2xl overflow-hidden border border-theme-main bg-black/30 flex justify-center p-2">
                  <img
                    src={attForm.photoDataUrl}
                    alt={`صورة التحقق - ${attForm.name}`}
                    className="max-h-56 rounded-xl object-contain"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-theme-sub border border-theme-main text-xs">
                <div>
                  <span className="text-theme-muted block">الموظف:</span>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenStaffProfileByName?.(attForm.name, attForm.staffId);
                      onClose();
                    }}
                    className="font-black text-theme-accent hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>{attForm.name}</span>
                  </button>
                </div>
                <div>
                  <span className="text-theme-muted block">الفرع:</span>
                  <strong className="text-theme-primary flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-theme-accent" />
                    <span>{centerMap.get(attForm.centerId) || attForm.centerId}</span>
                  </strong>
                </div>
                <div>
                  <span className="text-theme-muted block">التاريخ والوقت:</span>
                  <strong className="text-theme-primary font-mono flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-theme-accent" />
                    <span>{attForm.date} • {attForm.timeWithSeconds || attForm.time}</span>
                  </strong>
                </div>
                <div>
                  <span className="text-theme-muted block">التأخير / الطريقة:</span>
                  <strong className={attForm.delay > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                    {attForm.delay > 0 ? `+${attForm.delay} د` : 'منتظم ✓'} •{' '}
                    {!canViewOnlineAttendanceMeta(currentUser, attForm) &&
                    isSanitizedNormalAttendanceDisplay(attForm, currentUser)
                      ? 'حضور طبيعي'
                      : canViewOnlineAttendanceMeta(currentUser, attForm) &&
                        (attForm.method === 'online' ||
                          attForm.isOnline ||
                          attForm.isApprovedException)
                      ? 'حضور أون لاين'
                      : attForm.method}
                  </strong>
                </div>
                {(canViewOnlineAttendanceMeta(currentUser, attForm) ||
                  !isSanitizedNormalAttendanceDisplay(attForm, currentUser)) &&
                  attForm.distanceMeters !== undefined && (
                    <div>
                      <span className="text-theme-muted block">المسافة عن GPS الفرع:</span>
                      <strong className="text-theme-accent font-mono">{attForm.distanceMeters} متر</strong>
                    </div>
                  )}
                {(canViewOnlineAttendanceMeta(currentUser, attForm) ||
                  !isSanitizedNormalAttendanceDisplay(attForm, currentUser)) &&
                  attForm.deviceType && (
                    <div>
                      <span className="text-theme-muted block">الجهاز:</span>
                      <strong className="text-theme-primary">{attForm.deviceType}</strong>
                    </div>
                  )}
                {(attForm.notes ||
                  (canViewOnlineAttendanceMeta(currentUser, attForm) && attForm.exceptionLabel)) && (
                  <div className="col-span-2 pt-2 border-t border-theme-main">
                    <span className="text-theme-muted block">الملاحظات:</span>
                    <p className="text-theme-primary mt-0.5">
                      {!canViewOnlineAttendanceMeta(currentUser, attForm) &&
                      isSanitizedNormalAttendanceDisplay(attForm, currentUser)
                        ? 'حضور طبيعي'
                        : attForm.notes || attForm.exceptionLabel}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* CONTENT: PERMISSION REQUEST */}
        {target.kind === 'permission' && permForm && (
          isEditing ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">النوع:</label>
                  <select
                    value={permForm.type}
                    onChange={(e) => setPermForm({ ...permForm, type: e.target.value as PermissionType })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  >
                    <option value="استئذان ساعات">استئذان ساعات</option>
                    <option value="غياب ليوم محدد">غياب ليوم محدد</option>
                    <option value="غياب لفترة (إجازة)">غياب لفترة (إجازة)</option>
                  </select>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الحالة:</label>
                  <select
                    value={permForm.status}
                    onChange={(e) => setPermForm({ ...permForm, status: e.target.value as PermissionStatus })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  >
                    <option value="معلق">معلق</option>
                    <option value="مقبول">مقبول</option>
                    <option value="مرفوض">مرفوض</option>
                  </select>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">من:</label>
                  <input
                    type="text"
                    value={permForm.from}
                    onChange={(e) => setPermForm({ ...permForm, from: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">إلى:</label>
                  <input
                    type="text"
                    value={permForm.to}
                    onChange={(e) => setPermForm({ ...permForm, to: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-theme-secondary font-bold block mb-1">السبب:</label>
                  <textarea
                    rows={3}
                    value={permForm.reason}
                    onChange={(e) => setPermForm({ ...permForm, reason: e.target.value })}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 liquid-btn bg-theme-accent text-theme-accent-contrast font-black py-2.5 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ التعديلات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex-1 bg-theme-sub border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-theme-sub border border-theme-main text-xs">
              <div>
                <span className="text-theme-muted block">الموظف:</span>
                <button
                  type="button"
                  onClick={() => {
                    onOpenStaffProfileByName?.(permForm.staffName, permForm.staffId);
                    onClose();
                  }}
                  className="font-black text-theme-accent hover:underline cursor-pointer"
                >
                  {permForm.staffName}
                </button>
              </div>
              <div>
                <span className="text-theme-muted block">الفرع:</span>
                <strong className="text-theme-primary">{centerMap.get(permForm.centerId) || permForm.centerId}</strong>
              </div>
              <div>
                <span className="text-theme-muted block">النوع والحالة:</span>
                <strong className="text-theme-primary">{permForm.type} ({permForm.status})</strong>
              </div>
              <div>
                <span className="text-theme-muted block">الفترة:</span>
                <strong className="text-theme-primary font-mono" dir="ltr">{permForm.from} ➔ {permForm.to}</strong>
              </div>
              <div className="col-span-2 pt-2 border-t border-theme-main">
                <span className="text-theme-muted block">السبب:</span>
                <p className="text-theme-primary mt-0.5 leading-relaxed">{permForm.reason}</p>
              </div>
              {permForm.reviewedBy && (
                <div className="col-span-2 text-[11px] text-emerald-400 font-bold">
                  تمت المراجعة بواسطة: {permForm.reviewedBy}
                </div>
              )}
            </div>
          )
        )}

        {/* CONTENT: NOTIFICATION */}
        {target.kind === 'notification' && notifData && (
          <div className="space-y-3 p-4 rounded-2xl bg-theme-sub border border-theme-main text-xs">
            <p className="text-sm font-black text-theme-primary">{notifData.title}</p>
            <p className="text-theme-secondary leading-relaxed">{notifData.message}</p>
            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-theme-main text-[11px] text-theme-muted">
              <span>التوقيت: {notifData.createdAt}</span>
              {notifData.staffName && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenStaffProfileByName?.(notifData.staffName!);
                    onClose();
                  }}
                  className="text-theme-accent font-black hover:underline cursor-pointer"
                >
                  عرض ملف {notifData.staffName}
                </button>
              )}
            </div>
            {!notifData.isRead && onMarkNotificationRead && (
              <button
                type="button"
                onClick={() => {
                  onMarkNotificationRead(notifData.id);
                  onClose();
                }}
                className="w-full liquid-btn bg-emerald-600 text-white font-black py-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>تعليم كمقروء</span>
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full bg-theme-sub hover:opacity-85 border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl text-xs cursor-pointer no-print"
        >
          إغلاق النافذة
        </button>
      </div>
    </div>
  );
};
