// NEW ADDITION - لا تمسح القديم
// Central Admin Field Visits Layer + STRICTLY ISOLATED Abadeya Branch Director Exceptional Online Punch

import React, { useState } from 'react';
import {
  Center,
  ExceptionalAttendanceRecord,
  FieldVisitRecord,
  UserAccount,
} from '../types';
import {
  canViewDeveloperOnlineAttendance,
  isCentralSupervisorOnly,
} from '../utils/authCheck';
import { canUseOnlineAttendance } from '../utils/onlineAttendanceService';
import { getDeviceTypeLabel } from '../utils/geo';
import {
  MapPin,
  ShieldCheck,
  Clock,
  Lock,
  PlusCircle,
  CheckCircle2,
  EyeOff,
  Compass,
  Calendar,
} from 'lucide-react';

interface CentralVisitsAndSecretLayerProps {
  currentUser: UserAccount;
  centers: Center[];
  visits: FieldVisitRecord[];
  exceptionalRecords: ExceptionalAttendanceRecord[];
  onRecordFieldVisit: (visit: Omit<FieldVisitRecord, 'id' | 'createdAt' | 'ownerId'>) => Promise<void> | void;
  onRecordExceptionalPunch: (
    payload: Omit<ExceptionalAttendanceRecord, 'id' | 'ownerId' | 'createdAt'>
  ) => Promise<void> | void;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const CentralVisitsAndSecretLayer: React.FC<CentralVisitsAndSecretLayerProps> = ({
  currentUser,
  centers,
  visits,
  exceptionalRecords,
  onRecordFieldVisit,
  onRecordExceptionalPunch,
  onShowToast,
}) => {
  const showCentralVisits = isCentralSupervisorOnly(currentUser);
  // Strict Privacy Rule: Online attendance section visible ONLY to authorized Abadeya Director (NEVER Supervisors or other users)
  const showDeveloperOnlineSection =
    canUseOnlineAttendance(currentUser) && canViewDeveloperOnlineAttendance(currentUser);
  const canRecordDeveloperOnline = canUseOnlineAttendance(currentUser);

  // Field Visit Modal state
  const [isVisitModalOpen, setIsVisitModalOpen] = useState(false);
  const [visitCenterId, setVisitCenterId] = useState(centers[0]?.id || 'ABADEYA-005');
  const [visitNotes, setVisitNotes] = useState('');
  const [visitSaving, setVisitSaving] = useState(false);

  // Developer Online Attendance Modal state
  const [isExcModalOpen, setIsExcModalOpen] = useState(false);
  const [excType, setExcType] = useState<'حضور' | 'انصراف'>('حضور');
  const [excReason, setExcReason] = useState('');
  const [excSaving, setExcSaving] = useState(false);

  if (!showCentralVisits && !showDeveloperOnlineSection) {
    return null;
  }

  const handleSaveVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCenter = centers.find((c) => c.id === visitCenterId) || centers[0];
    const now = new Date();
    setVisitSaving(true);
    try {
      await onRecordFieldVisit({
        visitorName: currentUser.name,
        visitorRole: currentUser.hierarchy || 'مدير عام',
        centerId: targetCenter?.id || visitCenterId,
        centerName: targetCenter?.name || 'مركز تأهيل',
        visitType: 'field_visit',
        deviceLabel: getDeviceTypeLabel(),
        pageName: 'زيارة ميدانية',
        notes: visitNotes.trim() || 'متابعة إشرافية ميدانية لسير العمل والأخصائيين بالفرع',
        date: now.toISOString().slice(0, 10),
        time: now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: true }),
      });
      setVisitNotes('');
      setIsVisitModalOpen(false);
      onShowToast?.('تم تسجيل الزيارة الميدانية في سجل الإدارة المركزية ✓', 'success');
    } finally {
      setVisitSaving(false);
    }
  };

  const handleCommitSecretAbadeyaPunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRecordDeveloperOnline) {
      onShowToast?.('تسجيل الحضور الأون لاين متاح لحساب مطور النظام فقط', 'error');
      return;
    }

    const commitWithCoords = async (lat?: number, lng?: number) => {
      const now = new Date();
      const time = now.toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      const timeWithSeconds = now.toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
      try {
        await onRecordExceptionalPunch({
          staffId: currentUser.staffId || 3,
          staffName: currentUser.name,
          centerId: 'ABADEYA-005',
          branchTag: 'الأبعادية',
          type: excType,
          reason: excReason.trim() || 'حضور اداري اون لاين - مطور النظام',
          label: 'حضور اداري اون لاين - مطور النظام',
          time,
          timeWithSeconds,
          date: now.toISOString().slice(0, 10),
          lat,
          lng,
          locationLabel:
            lat !== undefined && lng !== undefined
              ? `${lat.toFixed(5)}, ${lng.toFixed(5)}`
              : 'حضور اداري اون لاين - مطور النظام',
          isExceptional: true,
          isDeveloperOnline: true,
          visibleToSupervisors: true,
        });
        setExcReason('');
        setIsExcModalOpen(false);
        onShowToast?.(`تم توثيق ${excType} تحت مسمى (حضور اداري اون لاين - مطور النظام) ✓`, 'success');
      } finally {
        setExcSaving(false);
      }
    };

    setExcSaving(true);
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => void commitWithCoords(pos.coords.latitude, pos.coords.longitude),
        () => void commitWithCoords(undefined, undefined),
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
      );
    } else {
      await commitWithCoords(undefined, undefined);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Central Administration Field Visits & Auto Access Panel */}
      {showCentralVisits && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 shadow-lg space-y-3">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-500 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-black text-sm sm:text-base text-theme-primary">
                  بوابة الإدارة المركزية — سجل الزيارات الميدانية والمتابعة
                </h3>
                <p className="text-xs text-theme-secondary">
                  الإدارة المركزية غير خاضعة لبصمة الحضور اليومية — يتم تسجيل الدخول والزيارات الميدانية تلقائياً في سجل الإشراف.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsVisitModalOpen(true)}
              className="liquid-btn min-h-[48px] px-4 py-2.5 rounded-2xl bg-theme-accent text-theme-accent-contrast font-black text-xs sm:text-sm flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Compass className="w-4 h-4" />
              <span>تسجيل زيارة ميدانية</span>
            </button>
          </div>

          {visits.length === 0 ? (
            <div className="p-4 rounded-2xl bg-theme-sub border border-dashed border-theme-main text-center text-xs text-theme-secondary">
              لا توجد زيارات مسجلة بعد — اضغط "تسجيل زيارة ميدانية" لإضافة أول زيارة إشرافية لفرع.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {visits.slice(0, 6).map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-2xl bg-theme-sub border border-theme-main flex flex-col justify-between gap-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-theme-primary truncate">{v.centerName}</strong>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${
                        v.visitType === 'field_visit'
                          ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                          : 'bg-blue-500/15 text-blue-500 border border-blue-500/30'
                      }`}
                    >
                      {v.visitType === 'field_visit' ? 'زيارة ميدانية' : 'دخول متابعة'}
                    </span>
                  </div>
                  <p className="text-[11px] text-theme-secondary">
                    {v.visitorName} • {v.deviceLabel}
                  </p>
                  {v.notes && <p className="text-[11px] text-theme-muted line-clamp-2">{v.notes}</p>}
                  <div className="flex items-center justify-between text-[10px] text-theme-muted pt-1 border-t border-theme-main font-mono">
                    <span>{v.date}</span>
                    <span>{v.time}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Developer Online Administrative Attendance Section (Visible ONLY to Developer + General Supervisors) */}
      {showDeveloperOnlineSection && (
        <div className="bg-theme-card border-2 border-amber-500/40 rounded-3xl p-4 sm:p-5 shadow-lg space-y-3">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-500 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-black text-sm sm:text-base text-theme-primary">
                    حضور اداري اون لاين - مطور النظام
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-500 border border-amber-500/30 text-[10px] font-black">
                    <EyeOff className="w-3 h-3" />
                    <span>مطور برنامج kadroooon ومدير نظام • مرئي للمطور والمشرف العام فقط</span>
                  </span>
                </div>
                <p className="text-xs text-theme-secondary mt-0.5">
                  سجل خاص ومفصول تماماً عن كشف حضور الموظفين العاديين — يظهر فقط لحساب المطور ولوحة المشرف العام.
                </p>
              </div>
            </div>

            {canRecordDeveloperOnline && (
              <button
                type="button"
                onClick={() => setIsExcModalOpen(true)}
                className="liquid-btn min-h-[48px] px-4 py-2.5 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 cursor-pointer shrink-0 shadow-md"
              >
                <PlusCircle className="w-4 h-4" />
                <span>حضور اداري اون لاين - مطور النظام</span>
              </button>
            )}
          </div>

          {exceptionalRecords.length === 0 ? (
            <div className="p-4 rounded-2xl bg-theme-sub border border-dashed border-theme-main text-center text-xs text-theme-secondary">
              لا توجد حركات مسجلة تحت مسمى "حضور اداري اون لاين - مطور النظام" حتى الآن.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {exceptionalRecords.slice(0, 9).map((rec) => (
                <div
                  key={rec.id}
                  className="p-3 rounded-2xl bg-theme-sub border border-amber-500/30 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-500 font-black text-[11px]">
                      {rec.type} • {rec.label || 'حضور اداري اون لاين - مطور النظام'}
                    </span>
                    <span className="text-[11px] font-mono text-theme-muted tabular-nums">
                      {rec.date}
                    </span>
                  </div>
                  <p className="font-bold text-theme-primary leading-relaxed">
                    {rec.staffName} — {rec.reason}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-theme-secondary pt-1 border-t border-theme-main">
                    <span className="flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="w-3 h-3 text-amber-500" />
                      {rec.timeWithSeconds || rec.time}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] text-theme-muted font-mono" dir="ltr">
                      <MapPin className="w-3 h-3 text-amber-500" />
                      {rec.locationLabel || 'Online'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Record Field Visit */}
      {isVisitModalOpen && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsVisitModalOpen(false)}
        >
          <form
            onSubmit={handleSaveVisit}
            onClick={(e) => e.stopPropagation()}
            className="bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-md shadow-2xl space-y-4 text-theme-primary max-h-[90vh] overflow-y-auto"
          >
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto mb-1" />
            <div className="flex justify-between items-center border-b border-theme-main pb-3">
              <h3 className="font-black text-base flex items-center gap-2">
                <Calendar className="w-5 h-5 text-theme-accent" />
                <span>تسجيل زيارة ميدانية للفرع</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsVisitModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-theme-sub text-theme-muted cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="block font-bold text-theme-secondary mb-1 text-xs">
                  اختر الفرع المستهدف:
                </label>
                <select
                  value={visitCenterId}
                  onChange={(e) => setVisitCenterId(e.target.value)}
                  className="w-full min-h-[48px] bg-theme-sub border border-theme-main rounded-xl px-3 font-bold text-theme-primary"
                >
                  {centers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-theme-secondary mb-1 text-xs">
                  ملاحظات وتوصيات الزيارة:
                </label>
                <textarea
                  rows={3}
                  value={visitNotes}
                  onChange={(e) => setVisitNotes(e.target.value)}
                  placeholder="مثال: مراجعة انتظام الجلسات وحضور الأخصائيين..."
                  className="w-full bg-theme-sub border border-theme-main rounded-xl p-3 text-theme-primary"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsVisitModalOpen(false)}
                className="flex-1 min-h-[48px] rounded-xl bg-theme-sub border border-theme-main font-bold text-theme-secondary cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={visitSaving}
                className="flex-1 min-h-[48px] rounded-xl bg-theme-accent text-theme-accent-contrast font-black cursor-pointer flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{visitSaving ? 'جاري الحفظ...' : 'حفظ الزيارة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Developer Online Administrative Attendance Punch */}
      {isExcModalOpen && canRecordDeveloperOnline && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsExcModalOpen(false)}
        >
          <form
            onSubmit={handleCommitSecretAbadeyaPunch}
            onClick={(e) => e.stopPropagation()}
            className="bg-theme-card border-2 border-amber-500/60 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-md shadow-2xl space-y-4 text-theme-primary max-h-[90vh] overflow-y-auto"
          >
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-amber-500/40 mx-auto mb-1" />
            <div className="flex justify-between items-center border-b border-theme-main pb-3">
              <div>
                <h3 className="font-black text-base text-amber-500 flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  <span>حضور اداري اون لاين - مطور النظام</span>
                </h3>
                <p className="text-[11px] text-theme-secondary mt-0.5">
                  يُحفظ كسجل إداري خاص بمطور النظام ويظهر فقط لحساب المطور ولوحة المشرف العام.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsExcModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-theme-sub text-theme-muted cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['حضور', 'انصراف'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setExcType(t)}
                  className={`min-h-[48px] rounded-xl font-black text-sm border cursor-pointer transition ${
                    excType === t
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-theme-sub text-theme-secondary border-theme-main'
                  }`}
                >
                  تسجيل {t}
                </button>
              ))}
            </div>

            <div>
              <label className="block font-bold text-theme-secondary mb-1 text-xs">
                بيان / ملاحظة المتابعة الإدارية (اختياري):
              </label>
              <textarea
                rows={3}
                value={excReason}
                onChange={(e) => setExcReason(e.target.value)}
                placeholder="مثال: حضور اداري اون لاين - متابعة وتطوير نظام kadroooon وإدارة فرع الأبعادية"
                className="w-full bg-theme-sub border border-theme-main rounded-xl p-3 text-sm text-theme-primary"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsExcModalOpen(false)}
                className="flex-1 min-h-[48px] rounded-xl bg-theme-sub border border-theme-main font-bold text-theme-secondary cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={excSaving}
                className="flex-1 min-h-[48px] rounded-xl bg-amber-500 text-slate-950 font-black cursor-pointer"
              >
                {excSaving ? 'جاري التوثيق...' : 'تسجيل حضور اداري اون لاين'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
