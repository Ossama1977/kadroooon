import React, { useMemo, useState } from 'react';
import {
  CaseFileRecord,
  CaseScheduleSlot,
  CaseServiceRecord,
  SpecialistSession,
  Staff,
} from '../../types';
import {
  CASE_SERVICE_CATALOG,
  TIME_SLOTS_SMART,
  WEEK_DAYS_AR,
  detectSpecialistScheduleConflict,
} from '../../utils/caseHelpers';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';

interface TabServicesSchedulingProps {
  caseFile: CaseFileRecord;
  caseServices: CaseServiceRecord[];
  allServices: CaseServiceRecord[];
  allCases: CaseFileRecord[];
  staffList: Staff[];
  existingSessions: SpecialistSession[];
  readOnly?: boolean;
  onAddService: (service: CaseServiceRecord) => void;
  onToggleServiceActive: (serviceId: string) => void;
  onDeleteService: (serviceId: string) => void;
}

export const TabServicesScheduling: React.FC<TabServicesSchedulingProps> = ({
  caseFile,
  caseServices,
  allServices,
  allCases,
  staffList,
  existingSessions,
  readOnly = false,
  onAddService,
  onToggleServiceActive,
  onDeleteService,
}) => {
  const activeSpecialists = useMemo(() => {
    const valid = staffList.filter(
      (s) =>
        !s.isArchived &&
        s.status !== 'موقوف' &&
        (s.hierarchy === 'أخصائي' ||
          (s.jobTitle || '').includes('أخصائي') ||
          (s.jobTitle || '').includes('مدير'))
    );
    const sameBranch = valid.filter((s) => s.centerId === caseFile.centerId);
    return sameBranch.length > 0 ? sameBranch : valid;
  }, [staffList, caseFile.centerId]);

  const [serviceName, setServiceName] = useState(CASE_SERVICE_CATALOG[0].name);
  const [sessionsPerWeek, setSessionsPerWeek] = useState(2);
  const [totalPlannedSessions, setTotalPlannedSessions] = useState(24);
  const [specialistId, setSpecialistId] = useState<number>(() => activeSpecialists[0]?.id || 0);
  const [dayOfWeek, setDayOfWeek] = useState(WEEK_DAYS_AR[0]);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:30');
  const [extraSlots, setExtraSlots] = useState<CaseScheduleSlot[]>([]);
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState('');

  const selectedSpecialist = useMemo(
    () =>
      activeSpecialists.find((s) => s.id === specialistId) ||
      staffList.find((s) => s.id === specialistId),
    [activeSpecialists, staffList, specialistId]
  );

  const combinedSlots = useMemo<CaseScheduleSlot[]>(() => {
    return [
      { id: 'primary', dayOfWeek, startTime, endTime },
      ...extraSlots,
    ];
  }, [dayOfWeek, startTime, endTime, extraSlots]);

  // Live Schedule Overlap Check for the selected specialist
  const liveConflict = useMemo(() => {
    if (!selectedSpecialist) return { hasConflict: false };
    return detectSpecialistScheduleConflict(
      {
        caseId: caseFile.id,
        specialistId: selectedSpecialist.id,
        specialistName: selectedSpecialist.name,
        dayOfWeek,
        startTime,
        endTime,
        scheduleSlots: combinedSlots,
      },
      allServices,
      allCases,
      existingSessions
    );
  }, [
    selectedSpecialist,
    caseFile.id,
    dayOfWeek,
    startTime,
    endTime,
    combinedSlots,
    allServices,
    allCases,
    existingSessions,
  ]);

  const handleSelectCatalogService = (nameVal: string) => {
    setServiceName(nameVal);
    const cat = CASE_SERVICE_CATALOG.find((c) => c.name === nameVal);
    if (cat) {
      setSessionsPerWeek(cat.defaultSessionsPerWeek);
      setTotalPlannedSessions(cat.defaultTotalPlanned);
    }
  };

  const handleAddExtraSlot = () => {
    setExtraSlots((prev) => [
      ...prev,
      {
        id: `slot_${Date.now()}_${prev.length}`,
        dayOfWeek: WEEK_DAYS_AR[(prev.length + 2) % WEEK_DAYS_AR.length],
        startTime,
        endTime,
      },
    ]);
  };

  const handleCreateService = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!serviceName.trim()) {
      setSubmitError('يرجى تحديد اسم الخدمة أو التخصص.');
      return;
    }
    if (!selectedSpecialist) {
      setSubmitError('يرجى اختيار الأخصائي المسئول أولاً.');
      return;
    }
    if (liveConflict.hasConflict) {
      setSubmitError(liveConflict.reason || 'يوجد تعارض في مواعيد الأخصائي المختار.');
      return;
    }

    const nowIso = new Date().toISOString();
    const newRecord: CaseServiceRecord = {
      id: `csrv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      caseId: caseFile.id,
      centerId: caseFile.centerId,
      serviceName: serviceName.trim(),
      sessionsPerWeek: Math.max(1, Number(sessionsPerWeek) || 1),
      totalPlannedSessions: Math.max(1, Number(totalPlannedSessions) || 1),
      completedSessions: 0,
      specialistId: selectedSpecialist.id,
      specialistName: selectedSpecialist.name,
      dayOfWeek,
      startTime,
      endTime,
      scheduleSlots: combinedSlots,
      isActive: true,
      notes: notes.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onAddService(newRecord);
    setExtraSlots([]);
    setNotes('');
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Add Service & Schedule Slot Form */}
      {!readOnly && (
        <form
          onSubmit={handleCreateService}
          className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-black text-sm text-theme-accent flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4" />
              <span>إضافة خدمة وتسكين موعد أخصائي (مع منع التعارض التلقائي)</span>
            </h4>
            <span className="text-[10px] font-bold text-theme-muted">
              يمنع حجز حالتين لنفس الأخصائي في نفس اليوم والتوقيت
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div>
              <label className="font-bold text-theme-secondary block mb-1">الخدمة / التخصص:</label>
              <input
                type="text"
                list="case-services-catalog"
                value={serviceName}
                onChange={(e) => handleSelectCatalogService(e.target.value)}
                className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
              />
              <datalist id="case-services-catalog">
                {CASE_SERVICE_CATALOG.map((cat) => (
                  <option key={cat.name} value={cat.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="font-bold text-theme-secondary block mb-1">الأخصائي المسئول:</label>
              <select
                value={specialistId}
                onChange={(e) => setSpecialistId(Number(e.target.value))}
                className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
              >
                {activeSpecialists.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name} — {sp.spec || sp.jobTitle || 'أخصائي'}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-theme-secondary block mb-1">جلسات/أسبوع:</label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={sessionsPerWeek}
                  onChange={(e) => setSessionsPerWeek(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-theme-secondary block mb-1">إجمالي المخطط:</label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={totalPlannedSessions}
                  onChange={(e) => setTotalPlannedSessions(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-theme-secondary block mb-1">اليوم الأساسي:</label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
                className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
              >
                {WEEK_DAYS_AR.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-theme-secondary block mb-1">من الساعة:</label>
              <select
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono font-bold"
              >
                {TIME_SLOTS_SMART.map((slot) => (
                  <option key={slot.value} value={slot.value}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-theme-secondary block mb-1">إلى الساعة:</label>
              <select
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono font-bold"
              >
                {TIME_SLOTS_SMART.map((slot) => (
                  <option key={slot.value} value={slot.value}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Extra Weekly Slots */}
          {extraSlots.length > 0 && (
            <div className="space-y-2 pt-1">
              {extraSlots.map((slot, idx) => (
                <div key={slot.id} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center bg-theme-card p-2 rounded-xl border border-theme-main">
                  <select
                    value={slot.dayOfWeek}
                    onChange={(e) =>
                      setExtraSlots((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, dayOfWeek: e.target.value } : s))
                      )
                    }
                    className="bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-lg font-bold"
                  >
                    {WEEK_DAYS_AR.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <select
                    value={slot.startTime}
                    onChange={(e) =>
                      setExtraSlots((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, startTime: e.target.value } : s))
                      )
                    }
                    className="bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-lg font-mono"
                  >
                    {TIME_SLOTS_SMART.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={slot.endTime}
                    onChange={(e) =>
                      setExtraSlots((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, endTime: e.target.value } : s))
                      )
                    }
                    className="bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-lg font-mono"
                  >
                    {TIME_SLOTS_SMART.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setExtraSlots((prev) => prev.filter((_, i) => i !== idx))}
                    className="px-2.5 py-2 rounded-lg bg-rose-500/15 text-rose-400 font-bold cursor-pointer"
                  >
                    حذف الموعد
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات على الجلسة أو القاعة..."
              className="sm:col-span-2 bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl"
            />
            <button
              type="button"
              onClick={handleAddExtraSlot}
              className="px-3 py-2.5 rounded-xl bg-theme-card border border-theme-main text-theme-accent font-bold hover:border-theme-accent cursor-pointer"
            >
              + إضافة يوم إضافي بالجدول
            </button>
          </div>

          {/* Live Schedule Conflict Indicator */}
          {liveConflict.hasConflict ? (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{liveConflict.reason}</span>
            </div>
          ) : selectedSpecialist ? (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>
                الموعد متاح بالكامل للأخصائي ({selectedSpecialist.name}) يوم {dayOfWeek} ({startTime} - {endTime}) بدون أي تعارض ✓
              </span>
            </div>
          ) : null}

          {submitError && (
            <div className="p-2.5 rounded-xl bg-rose-600/20 border border-rose-500 text-rose-300 font-black">
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={liveConflict.hasConflict || !selectedSpecialist}
            className="liquid-btn w-full sm:w-auto px-5 py-2.5 rounded-xl bg-theme-accent text-theme-accent-contrast font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة الخدمة وحجز الموعد في الجدول</span>
          </button>
        </form>
      )}

      {/* Scheduled Services List */}
      <div className="space-y-2.5">
        <h4 className="font-black text-theme-primary flex items-center gap-1.5">
          <UserCheck className="w-4 h-4 text-theme-accent" />
          <span>جدول الخدمات والمواعيد المرتبطة بالحالة ({caseServices.length})</span>
        </h4>

        {caseServices.length === 0 ? (
          <div className="p-6 rounded-2xl bg-theme-sub border border-theme-main text-center text-theme-muted">
            لم يتم إضافة خدمات أو تخصصات لهذه الحالة بعد.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-theme-main">
            <table className="w-full text-right text-xs">
              <thead className="bg-theme-sub text-theme-accent font-black">
                <tr>
                  <th className="p-2.5">الخدمة / التخصص</th>
                  <th className="p-2.5">الأخصائي</th>
                  <th className="p-2.5">المواعيد الأسبوعية</th>
                  <th className="p-2.5">الإنجاز</th>
                  <th className="p-2.5">الحالة</th>
                  {!readOnly && <th className="p-2.5">إجراءات</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-main">
                {caseServices.map((srv) => {
                  const pct =
                    srv.totalPlannedSessions > 0
                      ? Math.min(
                          100,
                          Math.round((srv.completedSessions / srv.totalPlannedSessions) * 100)
                        )
                      : 0;
                  const slots =
                    srv.scheduleSlots && srv.scheduleSlots.length > 0
                      ? srv.scheduleSlots
                      : [{ id: 'p', dayOfWeek: srv.dayOfWeek, startTime: srv.startTime, endTime: srv.endTime }];
                  return (
                    <tr key={srv.id} className="bg-theme-card">
                      <td className="p-2.5 font-black text-theme-primary">
                        {srv.serviceName}
                        <span className="block text-[10px] text-theme-muted font-normal">
                          {srv.sessionsPerWeek} جلسات / أسبوع
                        </span>
                      </td>
                      <td className="p-2.5 font-bold text-theme-secondary">
                        أ/ {srv.specialistName}
                      </td>
                      <td className="p-2.5">
                        <div className="flex flex-wrap gap-1">
                          {slots.map((sl, i) => (
                            <span
                              key={`${srv.id}_${sl.id}_${i}`}
                              className="px-2 py-0.5 rounded-lg bg-theme-sub border border-theme-main font-mono text-[10px]"
                            >
                              {sl.dayOfWeek}: {sl.startTime}-{sl.endTime}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-2.5 tabular-nums">
                        <div className="font-black text-theme-accent">
                          {srv.completedSessions} / {srv.totalPlannedSessions} ({pct}%)
                        </div>
                        <div className="w-24 h-1.5 bg-theme-sub rounded-full overflow-hidden mt-1">
                          <div
                            className="h-full bg-theme-accent"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                            srv.isActive
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-500/20 text-slate-400'
                          }`}
                        >
                          {srv.isActive ? 'نشط' : 'موقوف'}
                        </span>
                      </td>
                      {!readOnly && (
                        <td className="p-2.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onToggleServiceActive(srv.id)}
                              className="px-2 py-1 rounded-lg bg-theme-sub border border-theme-main text-theme-secondary hover:text-theme-primary font-bold cursor-pointer"
                            >
                              {srv.isActive ? 'إيقاف' : 'تفعيل'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteService(srv.id)}
                              className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                              title="حذف الخدمة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
