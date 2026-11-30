import React, { useMemo, useState } from 'react';
import {
  FileText,
  X,
  CheckCircle2,
  Filter,
  Building2,
  Users,
  ArrowUpRight,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  Center,
  SpecialistSession,
  SpecialistStatusRecord,
  SpecialistStatusValue,
  Staff,
} from '../types';
import {
  SPECIALIST_STATUS_VALUES,
  buildSpecialistStatusFile,
  computeSpecialistStatusStats,
  getSpecialistStatusMeta,
  resolveStaffSpecialistStatus,
} from '../utils/specialistStatuses';

interface SpecialistStatusFilterPanelProps {
  staff: Staff[];
  centers: Center[];
  sessions: SpecialistSession[];
  specialistStatuses: SpecialistStatusRecord[];
  selectedStatusFilter: 'all' | SpecialistStatusValue;
  onSelectStatusFilter: (val: 'all' | SpecialistStatusValue) => void;
  canEdit?: boolean;
  onUpdateSpecialistStatus?: (
    staffId: number,
    nextStatus: SpecialistStatusValue,
    notes?: string
  ) => void;
  onOpenStaffProfile?: (staffId: number) => void;
}

export const SpecialistStatusFilterPanel: React.FC<SpecialistStatusFilterPanelProps> = ({
  staff,
  centers,
  sessions,
  specialistStatuses,
  selectedStatusFilter,
  onSelectStatusFilter,
  canEdit = false,
  onUpdateSpecialistStatus,
  onOpenStaffProfile,
}) => {
  const [openedDossierStatus, setOpenedDossierStatus] = useState<SpecialistStatusValue | null>(
    null
  );
  const [editingNoteStaffId, setEditingNoteStaffId] = useState<number | null>(null);
  const [draftNotes, setDraftNotes] = useState<string>('');

  const stats = useMemo(
    () => computeSpecialistStatusStats(staff, specialistStatuses),
    [staff, specialistStatuses]
  );

  const dossier = useMemo(() => {
    if (!openedDossierStatus) return null;
    return buildSpecialistStatusFile(
      openedDossierStatus,
      staff,
      centers,
      sessions,
      specialistStatuses
    );
  }, [openedDossierStatus, staff, centers, sessions, specialistStatuses]);

  return (
    <div className="space-y-3" dir="rtl">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-theme-accent" />
          <h4 className="text-sm font-black text-theme-primary">
            تصنيف وحالات الأخصائيين (4 ملفات وحالات مستقلة)
          </h4>
        </div>

        <button
          type="button"
          onClick={() => onSelectStatusFilter('all')}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-black border cursor-pointer transition ${
            selectedStatusFilter === 'all'
              ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow'
              : 'bg-theme-sub text-theme-secondary border-theme-main hover:text-theme-primary'
          }`}
        >
          عرض كل الحالات ({stats.total})
        </button>
      </div>

      {/* 4 Dedicated Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {stats.items.map((item) => {
          const isSelected = selectedStatusFilter === item.definition.value;
          return (
            <div
              key={item.definition.code}
              className={`bg-theme-card border rounded-2xl p-3.5 space-y-2.5 transition shadow-sm ${
                isSelected
                  ? 'border-theme-accent ring-1 ring-theme-accent/40'
                  : item.definition.cardBorderClasses
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.definition.dotColorClass}`}
                    />
                    <span className="font-black text-sm text-theme-primary">
                      {item.definition.shortLabel}
                    </span>
                  </div>
                  <span className="inline-block font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-theme-sub text-theme-muted border border-theme-main">
                    {item.definition.code}
                  </span>
                </div>

                <div className="text-left">
                  <strong className="text-xl font-black text-theme-primary tabular-nums block">
                    {item.count}
                  </strong>
                  <span className="text-[10px] font-bold text-theme-muted tabular-nums">
                    {item.percentage}%
                  </span>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-theme-sub overflow-hidden">
                <div
                  className={`h-full rounded-full ${item.definition.dotColorClass}`}
                  style={{ width: `${Math.max(item.percentage, item.count > 0 ? 8 : 0)}%` }}
                />
              </div>

              <p className="text-[11px] text-theme-secondary leading-relaxed line-clamp-2">
                {item.definition.description}
              </p>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onSelectStatusFilter(isSelected ? 'all' : item.definition.value)
                  }
                  className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-black border flex items-center justify-center gap-1 cursor-pointer transition ${
                    isSelected
                      ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent'
                      : 'bg-theme-sub text-theme-primary border-theme-main hover:border-theme-accent/40'
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  <span>{isSelected ? 'إلغاء الفلترة' : 'تصفية القائمة'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpenedDossierStatus(item.definition.value)}
                  className="py-1.5 px-2.5 rounded-xl text-[11px] font-black bg-theme-accent-light text-theme-accent border border-theme-accent/30 hover:bg-theme-accent hover:text-theme-accent-contrast flex items-center gap-1 cursor-pointer transition"
                  title="عرض ملف الحالة الكامل والقواعد التشغيلية"
                >
                  <FileText className="w-3 h-3" />
                  <span>ملف الحالة</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Status File Modal (ملف الحالة الكامل) */}
      {openedDossierStatus && dossier && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[105] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setOpenedDossierStatus(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mobile-bottom-sheet bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 text-theme-primary"
          >
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto mb-1" />

            {/* Modal Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-theme-main pb-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`w-3 h-3 rounded-full ${dossier.definition.dotColorClass}`}
                  />
                  <h3 className="text-base sm:text-lg font-black text-theme-primary">
                    {dossier.definition.title}
                  </h3>
                  <span
                    className={`text-[11px] font-black px-2.5 py-0.5 rounded-lg border font-mono ${dossier.definition.badgeClasses}`}
                  >
                    {dossier.definition.code}
                  </span>
                </div>
                <p className="text-xs text-theme-secondary leading-relaxed">
                  {dossier.definition.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setOpenedDossierStatus(null)}
                className="p-2 rounded-xl bg-theme-sub border border-theme-main text-theme-secondary hover:text-theme-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Operational Rules & Summary KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-2">
                <h4 className="font-black text-theme-accent flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>الضوابط والقواعد التشغيلية للحالة</span>
                </h4>
                <ul className="space-y-1.5 text-theme-secondary">
                  {dossier.definition.operationalRules.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-theme-accent font-black">•</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-theme-card border border-theme-main">
                    <span className="text-[10px] text-theme-muted block">الأخصائيين</span>
                    <strong className="text-base font-black text-theme-primary tabular-nums">
                      {dossier.matchedCount}
                    </strong>
                  </div>
                  <div className="p-2 rounded-xl bg-theme-card border border-theme-main">
                    <span className="text-[10px] text-theme-muted block">الجلسات</span>
                    <strong className="text-base font-black text-theme-accent tabular-nums">
                      {dossier.totalSessionsCount}
                    </strong>
                  </div>
                  <div className="p-2 rounded-xl bg-theme-card border border-theme-main">
                    <span className="text-[10px] text-theme-muted block">الحالات</span>
                    <strong className="text-base font-black text-emerald-400 tabular-nums">
                      {dossier.totalCasesCount}
                    </strong>
                  </div>
                </div>

                {dossier.branchBreakdown.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-theme-muted flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-theme-accent" />
                      <span>التوزيع على الفروع:</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {dossier.branchBreakdown.map((b) => (
                        <span
                          key={b.centerId}
                          className="px-2.5 py-1 rounded-lg bg-theme-card border border-theme-main text-[11px] font-bold text-theme-primary"
                        >
                          {b.centerName}: <strong className="text-theme-accent">{b.count}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Matched Specialists Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-theme-primary flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-theme-accent" />
                  <span>الأخصائيون المسجلون تحت حالة ({dossier.definition.shortLabel})</span>
                </h4>
                <span className="text-[11px] text-theme-muted font-bold">
                  {dossier.entries.length} فرد
                </span>
              </div>

              {dossier.entries.length === 0 ? (
                <div className="p-6 rounded-2xl border-2 border-dashed border-theme-main text-center text-xs text-theme-muted font-bold">
                  لا يوجد أخصائيون مسجلون حالياً بهذه الحالة.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-theme-main">
                  <table className="w-full text-xs text-right">
                    <thead className="bg-theme-sub text-theme-secondary font-black border-b border-theme-main">
                      <tr>
                        <th className="p-2.5">الاسم</th>
                        <th className="p-2.5">الفرع</th>
                        <th className="p-2.5">الجلسات</th>
                        <th className="p-2.5">الحالات</th>
                        <th className="p-2.5">ملاحظات الحالة</th>
                        {canEdit && onUpdateSpecialistStatus && (
                          <th className="p-2.5">تغيير الحالة</th>
                        )}
                        <th className="p-2.5">الملف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-theme-main">
                      {dossier.entries.map((entry) => {
                        const resolved = resolveStaffSpecialistStatus(
                          entry.staff,
                          specialistStatuses
                        );
                        const isEditingNote = editingNoteStaffId === entry.staff.id;
                        return (
                          <tr key={entry.staff.id} className="hover:bg-theme-sub/50">
                            <td className="p-2.5 font-black text-theme-primary">
                              {entry.staff.name}
                              <span className="block text-[10px] font-normal text-theme-muted">
                                {entry.staff.jobTitle || entry.staff.hierarchy}
                              </span>
                            </td>
                            <td className="p-2.5 text-theme-secondary font-bold">
                              {entry.centerName}
                            </td>
                            <td className="p-2.5 font-black text-theme-accent tabular-nums">
                              {entry.sessionsCount}
                            </td>
                            <td className="p-2.5 font-bold text-emerald-400 tabular-nums">
                              {entry.casesCount}
                            </td>
                            <td className="p-2.5 max-w-[220px]">
                              {isEditingNote && canEdit && onUpdateSpecialistStatus ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={draftNotes}
                                    onChange={(e) => setDraftNotes(e.target.value)}
                                    placeholder="سبب أو ملاحظة الحالة..."
                                    className="w-full bg-theme-card border border-theme-accent rounded-lg px-2 py-1 text-[11px]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onUpdateSpecialistStatus(
                                        entry.staff.id,
                                        resolved.status,
                                        draftNotes
                                      );
                                      setEditingNoteStaffId(null);
                                    }}
                                    className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                                    title="حفظ الملاحظة"
                                  >
                                    <Save className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[11px] text-theme-secondary truncate">
                                    {entry.notes || 'لا توجد ملاحظات'}
                                  </span>
                                  {canEdit && onUpdateSpecialistStatus && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingNoteStaffId(entry.staff.id);
                                        setDraftNotes(entry.notes || '');
                                      }}
                                      className="text-[10px] text-theme-accent hover:underline shrink-0 cursor-pointer"
                                    >
                                      تعديل
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                            {canEdit && onUpdateSpecialistStatus && (
                              <td className="p-2.5">
                                <select
                                  value={resolved.status}
                                  onChange={(e) =>
                                    onUpdateSpecialistStatus(
                                      entry.staff.id,
                                      e.target.value as SpecialistStatusValue,
                                      entry.notes
                                    )
                                  }
                                  className="bg-theme-sub border border-theme-main rounded-lg px-2 py-1 text-[11px] font-bold text-theme-primary"
                                >
                                  {SPECIALIST_STATUS_VALUES.map((val) => {
                                    const m = getSpecialistStatusMeta(val);
                                    return (
                                      <option key={val} value={val}>
                                        {val} ({m.code})
                                      </option>
                                    );
                                  })}
                                </select>
                              </td>
                            )}
                            <td className="p-2.5">
                              {onOpenStaffProfile && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenedDossierStatus(null);
                                    onOpenStaffProfile(entry.staff.id);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-theme-accent-light text-theme-accent text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <span>فتح</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
