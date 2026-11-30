import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  X,
  Building2,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  Clock,
  Calendar,
} from 'lucide-react';
import {
  Center,
  SpecialistSession,
  SpecialistStatusRecord,
  Staff,
  UserAccount,
} from '../types';
import { normalizeSessionPayload } from '../utils/sessionRegistry';
import { resolveStaffSpecialistStatus } from '../utils/specialistStatuses';
import { isCentralAdminUser, isObserverUser, isWorkerUser } from '../utils/authCheck';

const SESSION_CATEGORIES = [
  'علاج نطق وتخاطب',
  'تنمية مهارات وتعديل سلوك',
  'تكامل حسي وعلاج وظيفي',
  'علاج طبيعي وتأهيل حركي',
  'تقييم ومتابعة نفسية',
  'إدارة وإشراف تأهيلي',
] as const;

interface AddSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  staff: Staff[];
  centers: Center[];
  currentUser: UserAccount;
  specialistStatuses?: SpecialistStatusRecord[];
  onAddSession: (sessionData: Omit<SpecialistSession, 'id'>) => void;
}

export const AddSessionModal: React.FC<AddSessionModalProps> = ({
  isOpen,
  onClose,
  staff,
  centers,
  currentUser,
  specialistStatuses = [],
  onAddSession,
}) => {
  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const isSupervisor = isCentralAdminUser(currentUser);
  const isDirector =
    !isSupervisor &&
    !isObserver &&
    !isWorker &&
    (currentUser.role === 'manager' ||
      currentUser.hierarchy === 'مدير المركز' ||
      Boolean(currentUser.isBranchAccount));
  const isSpecialist = !isSupervisor && !isDirector && !isObserver && !isWorker;

  const availableStaff = useMemo(() => {
    const activeOnly = staff.filter((s) => !s.isArchived);
    if (isSupervisor || isObserver) return activeOnly;
    if (isDirector && currentUser.centerId) {
      return activeOnly.filter((s) => s.centerId === currentUser.centerId);
    }
    const own = activeOnly.filter(
      (s) =>
        (currentUser.staffId && s.id === currentUser.staffId) ||
        s.name === currentUser.name ||
        (currentUser.phone && s.phone === currentUser.phone)
    );
    return own.length > 0 ? own : activeOnly;
  }, [staff, isSupervisor, isObserver, isDirector, currentUser]);

  const availableCenters = useMemo(() => {
    if (isSupervisor || isObserver || !currentUser.centerId) return centers;
    const scoped = centers.filter((c) => c.id === currentUser.centerId);
    return scoped.length > 0 ? scoped : centers;
  }, [centers, isSupervisor, isObserver, currentUser.centerId]);

  const defaultStaff = availableStaff[0];
  const defaultCenter =
    centers.find((c) => c.id === (defaultStaff?.centerId || currentUser.centerId)) ||
    availableCenters[0] ||
    centers[0];

  const [title, setTitle] = useState('');
  const [selectedSpecialistId, setSelectedSpecialistId] = useState<string>(
    defaultStaff ? String(defaultStaff.id) : ''
  );
  const [customSpecialistName, setCustomSpecialistName] = useState(
    defaultStaff?.name || currentUser.name || ''
  );
  const [selectedCenterId, setSelectedCenterId] = useState<string>(defaultCenter?.id || '');
  const [category, setCategory] = useState<string>(SESSION_CATEGORIES[0]);
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState<string>('10:00 ص');
  const [status, setStatus] = useState<SpecialistSession['status']>('قادمة');
  const [casesCount, setCasesCount] = useState<string>('1');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    const firstStaff = availableStaff[0];
    const firstCenter =
      centers.find((c) => c.id === (firstStaff?.centerId || currentUser.centerId)) ||
      availableCenters[0] ||
      centers[0];
    setTitle('');
    setSelectedSpecialistId(firstStaff ? String(firstStaff.id) : '');
    setCustomSpecialistName(firstStaff?.name || currentUser.name || '');
    setSelectedCenterId(firstCenter?.id || '');
    setCategory(SESSION_CATEGORIES[0]);
    setDate(new Date().toISOString().slice(0, 10));
    setTime('10:00 ص');
    setStatus('قادمة');
    setCasesCount('1');
    setNotes('');
    setErrorMsg('');
  }, [isOpen, availableStaff, availableCenters, centers, currentUser.centerId, currentUser.name]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const selectedStaffObj = useMemo(() => {
    if (!selectedSpecialistId) return undefined;
    return availableStaff.find((s) => String(s.id) === selectedSpecialistId);
  }, [availableStaff, selectedSpecialistId]);

  const selectedSpecialistStatusInfo = useMemo(() => {
    if (!selectedStaffObj) return null;
    return resolveStaffSpecialistStatus(selectedStaffObj, specialistStatuses);
  }, [selectedStaffObj, specialistStatuses]);

  const handleSpecialistChange = (val: string) => {
    setSelectedSpecialistId(val);
    const found = availableStaff.find((s) => String(s.id) === val);
    if (found) {
      setCustomSpecialistName(found.name);
      if (found.centerId) {
        setSelectedCenterId(found.centerId);
      }
    }
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isObserver || isWorker) {
      setErrorMsg('حسابك للعرض فقط ولا يملك صلاحية إضافة جلسات.');
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('يرجى إدخال عنوان الجلسة أولاً.');
      return;
    }
    const chosenCenter =
      centers.find((c) => c.id === selectedCenterId) || availableCenters[0] || centers[0];
    const resolvedSpecName =
      selectedStaffObj?.name || customSpecialistName.trim() || currentUser.name;

    if (!resolvedSpecName) {
      setErrorMsg('يرجى تحديد الأخصائي المسؤول عن الجلسة.');
      return;
    }

    const payload = normalizeSessionPayload(
      {
        title: cleanTitle,
        specialistId: selectedStaffObj?.id,
        specialistName: resolvedSpecName,
        category,
        date,
        time,
        centerId: chosenCenter?.id,
        centerName: chosenCenter?.name || currentUser.centerId || 'المركز الرئيسي',
        status,
        casesCount: Math.max(1, Number(casesCount) || 1),
        specialistStatus: selectedSpecialistStatusInfo?.status,
        notes: notes.trim() || undefined,
      },
      staff,
      centers,
      specialistStatuses
    );

    onAddSession(payload);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[95] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      dir="rtl"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mobile-bottom-sheet bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl space-y-4 text-theme-primary"
      >
        <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto mb-1" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-theme-main pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-theme-accent-light text-theme-accent border border-theme-accent/40 flex items-center justify-center shrink-0">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg text-theme-primary">
                إضافة جلسة تأهيلية جديدة
              </h3>
              <p className="text-[11px] text-theme-secondary">
                ربط الجلسة بالأخصائي والفرع والتاريخ والموعد وحفظها تلقائياً في Firestore
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-theme-sub border border-theme-main text-theme-secondary hover:text-theme-primary cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="text-theme-secondary font-black block mb-1">
              عنوان الجلسة التأهيلية <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: جلسة تخاطب وتنمية مهارات لغوية - مستوى أول"
              className="w-full bg-theme-sub border border-theme-main focus:border-theme-accent text-theme-primary p-3 rounded-xl font-bold outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Specialist Selector */}
            <div>
              <label className="text-theme-secondary font-black flex items-center gap-1 mb-1">
                <UserCheck className="w-3.5 h-3.5 text-theme-accent" />
                <span>الأخصائي المسؤول:</span>
              </label>
              {availableStaff.length > 0 ? (
                <select
                  value={selectedSpecialistId}
                  onChange={(e) => handleSpecialistChange(e.target.value)}
                  disabled={isSpecialist && availableStaff.length === 1}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                >
                  {availableStaff.map((s) => {
                    const stInfo = resolveStaffSpecialistStatus(s, specialistStatuses);
                    return (
                      <option key={s.id} value={String(s.id)}>
                        {s.name} ({stInfo.status})
                      </option>
                    );
                  })}
                </select>
              ) : (
                <input
                  type="text"
                  value={customSpecialistName}
                  onChange={(e) => setCustomSpecialistName(e.target.value)}
                  placeholder="اسم الأخصائي"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                />
              )}
            </div>

            {/* Branch Selector */}
            <div>
              <label className="text-theme-secondary font-black flex items-center gap-1 mb-1">
                <Building2 className="w-3.5 h-3.5 text-theme-accent" />
                <span>الفرع / المركز:</span>
              </label>
              <select
                value={selectedCenterId}
                onChange={(e) => setSelectedCenterId(e.target.value)}
                disabled={!isSupervisor && availableCenters.length <= 1}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
              >
                {availableCenters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Specialist Status Info Pill */}
            {selectedSpecialistStatusInfo && (
              <div className="sm:col-span-2 p-2.5 rounded-2xl bg-theme-sub border border-theme-main flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${selectedSpecialistStatusInfo.meta.dotColorClass}`}
                  />
                  <span className="text-[11px] font-bold text-theme-secondary">
                    حالة الأخصائي الحالية:
                  </span>
                  <span
                    className={`text-[11px] font-black px-2.5 py-0.5 rounded-lg border ${selectedSpecialistStatusInfo.meta.badgeClasses}`}
                  >
                    {selectedSpecialistStatusInfo.status} ({selectedSpecialistStatusInfo.code})
                  </span>
                </div>
                {selectedSpecialistStatusInfo.status === 'منقطع' && (
                  <span className="text-[11px] font-bold text-rose-400">
                    تنبيه: حالة الأخصائي مسجلة حالياً كـ (منقطع)
                  </span>
                )}
              </div>
            )}

            {/* Category */}
            <div>
              <label className="text-theme-secondary font-black block mb-1">التخصص / الفئة:</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
              >
                {SESSION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Session Status */}
            <div>
              <label className="text-theme-secondary font-black block mb-1">حالة الجلسة:</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SpecialistSession['status'])}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
              >
                <option value="قادمة">قادمة</option>
                <option value="جارية">جارية</option>
                <option value="مكتملة">مكتملة</option>
              </select>
            </div>

            {/* Date */}
            <div>
              <label className="text-theme-secondary font-black flex items-center gap-1 mb-1">
                <Calendar className="w-3.5 h-3.5 text-theme-accent" />
                <span>تاريخ الجلسة:</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
                required
              />
            </div>

            {/* Time */}
            <div>
              <label className="text-theme-secondary font-black flex items-center gap-1 mb-1">
                <Clock className="w-3.5 h-3.5 text-theme-accent" />
                <span>الموعد / الوقت:</span>
              </label>
              <input
                type="text"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="مثال: 10:30 ص"
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                required
              />
            </div>

            {/* Cases Count */}
            <div>
              <label className="text-theme-secondary font-black block mb-1">عدد الحالات:</label>
              <input
                type="number"
                min={1}
                max={200}
                value={casesCount}
                onChange={(e) => setCasesCount(e.target.value)}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono font-bold"
              />
            </div>

            {/* Notes */}
            <div className="sm:col-span-2">
              <label className="text-theme-secondary font-black block mb-1">
                ملاحظات الجلسة (اختياري):
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أهداف الجلسة، ملاحظات المتابعة أو خطة التدخل..."
                className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-theme-main">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-theme-sub border border-theme-main text-theme-secondary font-bold py-3 rounded-xl cursor-pointer hover:text-theme-primary transition"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="flex-[2] liquid-btn bg-theme-accent text-theme-accent-contrast font-black py-3 rounded-xl shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>حفظ وإضافة الجلسة في السحابة</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
