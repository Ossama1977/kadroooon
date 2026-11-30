import React, { useMemo, useState } from 'react';
import {
  CaseFileRecord,
  CaseServiceRecord,
  CaseSessionAttendanceStatus,
  CaseSessionRecord,
  Center,
  Staff,
  UserAccount,
} from '../../types';
import { buildSessionReminderText } from '../../utils/caseHelpers';
import {
  requestGpsPermissionSequential,
  requestSequentialAttendancePermissions,
} from '../../utils/browserPermissions';
import {
  Bell,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  MessageSquare,
} from 'lucide-react';

interface TabAttendanceProps {
  caseFile: CaseFileRecord;
  caseServices: CaseServiceRecord[];
  caseSessions: CaseSessionRecord[];
  centers: Center[];
  staffList: Staff[];
  currentUser: UserAccount;
  readOnly?: boolean;
  onRecordCaseSession: (session: CaseSessionRecord) => void;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const ATTENDANCE_STATUSES: {
  value: CaseSessionAttendanceStatus;
  badgeClass: string;
}[] = [
  { value: 'تم جلسة', badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { value: 'حضور', badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  { value: 'انصراف', badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' },
  { value: 'غياب', badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  { value: 'منقطع', badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
];

export const TabAttendance: React.FC<TabAttendanceProps> = ({
  caseFile,
  caseServices,
  caseSessions,
  centers,
  staffList,
  currentUser,
  readOnly = false,
  onRecordCaseSession,
  onShowToast,
}) => {
  const activeCenter = useMemo(
    () => centers.find((c) => c.id === caseFile.centerId) || null,
    [centers, caseFile.centerId]
  );

  const activeSpecs = useMemo(
    () => staffList.filter((s) => !s.isArchived && s.centerId === caseFile.centerId),
    [staffList, caseFile.centerId]
  );

  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    caseServices[0]?.id || ''
  );
  const [attendanceStatus, setAttendanceStatus] =
    useState<CaseSessionAttendanceStatus>('تم جلسة');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(() =>
    new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  );
  const [notes, setNotes] = useState('');
  const [gpsMeta, setGpsMeta] = useState<{
    lat: number;
    lng: number;
    distanceMeters: number;
  } | null>(null);
  const [method, setMethod] = useState<CaseSessionRecord['method']>('manual');
  const [checkingPerms, setCheckingPerms] = useState(false);

  const selectedService = useMemo(
    () => caseServices.find((s) => s.id === selectedServiceId) || caseServices[0],
    [caseServices, selectedServiceId]
  );

  const [manualSpecId, setManualSpecId] = useState<number>(() => activeSpecs[0]?.id || 0);
  const resolvedSpecialist = useMemo(() => {
    if (selectedService) {
      return {
        id: selectedService.specialistId,
        name: selectedService.specialistName,
      };
    }
    const found =
      activeSpecs.find((s) => s.id === manualSpecId) ||
      staffList.find((s) => s.id === manualSpecId);
    return found
      ? { id: found.id, name: found.name }
      : { id: currentUser.staffId, name: currentUser.name };
  }, [selectedService, activeSpecs, staffList, manualSpecId, currentUser]);

  const reminderText = useMemo(
    () => buildSessionReminderText(caseFile, selectedService, activeCenter?.name),
    [caseFile, selectedService, activeCenter]
  );

  const cleanWaPhone = useMemo(() => {
    const digits = (caseFile.whatsapp || caseFile.phone || '').replace(/\D/g, '');
    if (!digits) return '';
    return digits.startsWith('0') ? `2${digits}` : digits.startsWith('2') ? digits : `20${digits}`;
  }, [caseFile.whatsapp, caseFile.phone]);

  const handleVerifyGpsOnly = async () => {
    setCheckingPerms(true);
    try {
      const res = await requestGpsPermissionSequential(activeCenter);
      if (res.ok && res.coords) {
        setGpsMeta({
          lat: res.coords.lat,
          lng: res.coords.lng,
          distanceMeters: res.distanceMeters ?? 0,
        });
        setMethod('gps');
        onShowToast?.(
          `تم تحديد الموقع بنجاح (${res.distanceMeters ?? 0} متر عن الفرع) ✓`,
          'success'
        );
      } else {
        onShowToast?.(res.message || 'تعذر تحديد الموقع الجغرافي.', 'error');
      }
    } finally {
      setCheckingPerms(false);
    }
  };

  const handleVerifyGpsAndCamera = async () => {
    setCheckingPerms(true);
    try {
      const res = await requestSequentialAttendancePermissions({
        targetCenter: activeCenter,
        requestCamera: true,
        keepStreamOpen: false,
      });
      if (res.ok && res.gps) {
        setGpsMeta({
          lat: res.gps.lat,
          lng: res.gps.lng,
          distanceMeters: res.gps.dist,
        });
        setMethod('gps_qr');
        onShowToast?.('تم التحقق من إذن الموقع والكاميرا للجلسة بنجاح ✓', 'success');
      } else {
        onShowToast?.(res.message || 'تعذر تفعيل الموقع أو الكاميرا.', 'error');
      }
    } finally {
      setCheckingPerms(false);
    }
  };

  const handleSubmitAttendance = (e: React.FormEvent) => {
    e.preventDefault();
    const serviceLabel = selectedService?.serviceName || caseFile.diagnosis || 'جلسة تأهيلية';
    const record: CaseSessionRecord = {
      id: `csess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      caseId: caseFile.id,
      caseName: caseFile.name,
      serviceId: selectedService?.id,
      serviceName: serviceLabel,
      specialistId: resolvedSpecialist.id,
      specialistName: resolvedSpecialist.name,
      centerId: caseFile.centerId,
      centerName: activeCenter?.name || caseFile.centerName || caseFile.centerId,
      date,
      time,
      checkInTime: attendanceStatus === 'انصراف' ? undefined : time,
      checkOutTime: attendanceStatus === 'انصراف' ? time : undefined,
      attendanceStatus,
      method,
      lat: gpsMeta?.lat,
      lng: gpsMeta?.lng,
      distanceMeters: gpsMeta?.distanceMeters,
      notes: notes.trim() || undefined,
      recordedBy: currentUser.name,
      createdAt: new Date().toISOString(),
    };
    onRecordCaseSession(record);
    setNotes('');
  };

  const doneCount = caseSessions.filter((s) => s.attendanceStatus === 'تم جلسة').length;
  const absentCount = caseSessions.filter(
    (s) => s.attendanceStatus === 'غياب' || s.attendanceStatus === 'منقطع'
  ).length;

  return (
    <div className="space-y-4 text-xs">
      {/* KPI Counters */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main text-center">
          <span className="text-[11px] text-theme-muted block">جلسات مكتملة (تم جلسة)</span>
          <strong className="text-lg font-black text-emerald-400 tabular-nums">{doneCount}</strong>
        </div>
        <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main text-center">
          <span className="text-[11px] text-theme-muted block">غياب / انقطاع</span>
          <strong className="text-lg font-black text-rose-400 tabular-nums">{absentCount}</strong>
        </div>
        <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main text-center">
          <span className="text-[11px] text-theme-muted block">إجمالي الحركات</span>
          <strong className="text-lg font-black text-theme-accent tabular-nums">
            {caseSessions.length}
          </strong>
        </div>
      </div>

      {/* Session Reminder Card */}
      <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="font-black text-theme-accent flex items-center gap-1.5">
            <Bell className="w-4 h-4" />
            <span>إشعار وتذكير ولي الأمر بموعد الجلسة</span>
          </div>
          <p className="text-[11px] text-theme-secondary leading-relaxed">{reminderText}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(reminderText);
              onShowToast?.('تم نسخ نص التذكير ✓', 'info');
            }}
            className="px-3 py-2 rounded-xl bg-theme-card border border-theme-main text-theme-primary font-bold flex items-center gap-1 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>نسخ</span>
          </button>
          {cleanWaPhone && (
            <a
              href={`https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(reminderText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black flex items-center gap-1"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>واتساب</span>
            </a>
          )}
        </div>
      </div>

      {/* Attendance Recording Form */}
      {!readOnly && (
        <form
          onSubmit={handleSubmitAttendance}
          className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-3"
        >
          <h4 className="font-black text-sm text-theme-primary flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-theme-accent" />
            <span>تسجيل حضور / انصراف / تنفيذ جلسة (مرتبط بسجل الأخصائي والمركز)</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label className="font-bold text-theme-secondary block mb-1">الخدمة المجدولة:</label>
              {caseServices.length > 0 ? (
                <select
                  value={selectedService?.id || ''}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                >
                  {caseServices.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.serviceName} — أ/ {srv.specialistName}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={manualSpecId}
                  onChange={(e) => setManualSpecId(Number(e.target.value))}
                  className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                >
                  {activeSpecs.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      أ/ {sp.name} ({sp.spec || sp.jobTitle})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="font-bold text-theme-secondary block mb-1">الحالة المسجلة:</label>
              <select
                value={attendanceStatus}
                onChange={(e) =>
                  setAttendanceStatus(e.target.value as CaseSessionAttendanceStatus)
                }
                className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-black"
              >
                {ATTENDANCE_STATUSES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.value}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-theme-secondary block mb-1">التاريخ:</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
              />
            </div>

            <div>
              <label className="font-bold text-theme-secondary block mb-1">الوقت:</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checkingPerms}
              onClick={handleVerifyGpsOnly}
              className="px-3 py-2 rounded-xl bg-theme-card border border-theme-main text-theme-accent font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>تحقق موقع GPS (اختياري)</span>
            </button>
            <button
              type="button"
              disabled={checkingPerms}
              onClick={handleVerifyGpsAndCamera}
              className="px-3 py-2 rounded-xl bg-theme-card border border-theme-main text-theme-primary font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>تفعيل GPS + الكاميرا</span>
            </button>
            {gpsMeta && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-bold text-[11px]">
                تم توثيق الموقع ({gpsMeta.distanceMeters}م) ✓
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات الجلسة أو سبب الانقطاع / الغياب..."
              className="flex-1 bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl"
            />
            <button
              type="submit"
              className="liquid-btn px-5 py-2.5 rounded-xl bg-theme-accent text-theme-accent-contrast font-black cursor-pointer"
            >
              تسجيل ({attendanceStatus})
            </button>
          </div>
        </form>
      )}

      {/* Sessions Log */}
      <div className="space-y-2">
        <h4 className="font-black text-theme-primary flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-theme-accent" />
          <span>سجل الجلسات والحضور ({caseSessions.length})</span>
        </h4>
        {caseSessions.length === 0 ? (
          <div className="p-6 rounded-2xl bg-theme-sub border border-theme-main text-center text-theme-muted">
            لا توجد حركات حضور أو جلسات مسجلة لهذه الحالة بعد.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-72 overflow-y-auto">
            {caseSessions.map((cs) => {
              const stMeta =
                ATTENDANCE_STATUSES.find((s) => s.value === cs.attendanceStatus) ||
                ATTENDANCE_STATUSES[0];
              return (
                <div
                  key={cs.id}
                  className="p-3 rounded-xl bg-theme-sub border border-theme-main flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <strong className="text-theme-primary">{cs.serviceName}</strong>
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-black ${stMeta.badgeClass}`}
                      >
                        {cs.attendanceStatus}
                      </span>
                      {cs.linkedSessionId && (
                        <span className="px-2 py-0.5 rounded-lg bg-theme-accent-light text-theme-accent text-[10px] font-bold">
                          مربوط بسجل الأخصائي ✓
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-theme-muted mt-0.5">
                      أ/ {cs.specialistName} • {cs.date} ({cs.time})
                      {cs.distanceMeters !== undefined ? ` • GPS ${cs.distanceMeters}م` : ''}
                      {cs.notes ? ` • ${cs.notes}` : ''}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-theme-secondary">
                    سجّل بواسطة: {cs.recordedBy || 'الإدارة'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
