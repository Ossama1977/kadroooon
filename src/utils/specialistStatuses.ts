// NEW ADDITION - لا تمسح القديم
// Dedicated Specialist Program Statuses Module (حالي نشط | منقطع | انتظار | أنهى برامجه)
import {
  Center,
  SpecialistSession,
  SpecialistStatusCode,
  SpecialistStatusDefinition,
  SpecialistStatusRecord,
  SpecialistStatusValue,
  Staff,
} from '../types';

export const SPECIALIST_STATUS_VALUES: readonly SpecialistStatusValue[] = [
  'حالي نشط',
  'منقطع',
  'انتظار',
  'أنهى برامجه',
] as const;

export const SPECIALIST_STATUS_CODES: Record<SpecialistStatusValue, SpecialistStatusCode> = {
  'حالي نشط': 'STS-ACTIVE',
  منقطع: 'STS-DISCONTINUED',
  انتظار: 'STS-WAITING',
  'أنهى برامجه': 'STS-COMPLETED',
};

export const SPECIALIST_STATUS_DEFINITIONS: readonly SpecialistStatusDefinition[] = [
  {
    value: 'حالي نشط',
    code: 'STS-ACTIVE',
    title: 'حالي نشط — على رأس العمل التأهيلي',
    shortLabel: 'حالي نشط',
    description:
      'أخصائي أو كادر تأهيلي يباشر جلساته حالياً داخل المركز وفق الجدول المعتمد ويُسمح بتسكين جلسات جديدة له.',
    operationalRules: [
      'متاح لإسناد الجلسات الفردية والجماعية في الفرع',
      'يدخل ضمن نسب الإشغال والانضباط اليومي للجلسات',
      'يظهر في قوائم الحضور والتشغيل النشط',
    ],
    badgeClasses: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40',
    cardBorderClasses: 'border-emerald-500/40 hover:border-emerald-500/70',
    dotColorClass: 'bg-emerald-400',
    sortOrder: 1,
  },
  {
    value: 'منقطع',
    code: 'STS-DISCONTINUED',
    title: 'منقطع — متوقف مؤقتاً أو منقطع عن الجلسات',
    shortLabel: 'منقطع',
    description:
      'حالة تُسجل عند انقطاع الأخصائي أو توقف برنامجه قبل الإتمام، مع حفظ كامل سجلات جلساته السابقة دون حذف.',
    operationalRules: [
      'يُعلّق إسناد جلسات جديدة مع إبقاء أرشيف الجلسات السابقة ظاهراً بالتقارير',
      'يتطلب مراجعة إدارية أو إعادة تفعيل عند العودة',
      'يظهر في تقارير المتابعة والاستبدال بين الفروع',
    ],
    badgeClasses: 'bg-rose-500/15 text-rose-400 border-rose-500/40',
    cardBorderClasses: 'border-rose-500/40 hover:border-rose-500/70',
    dotColorClass: 'bg-rose-400',
    sortOrder: 2,
  },
  {
    value: 'انتظار',
    code: 'STS-WAITING',
    title: 'انتظار — قائمة الانتظار والتجهيز للتسكين',
    shortLabel: 'انتظار',
    description:
      'أخصائي أو حالة في مرحلة الانتظار بانتظار اعتماد الجدول أو استكمال إجراءات التسكين على الفرع.',
    operationalRules: [
      'مُسجّل بالكادر مع انتظار تحديد المواعيد الفعلية',
      'يظهر في كشف الانتظار لمديري الفروع والإدارة المركزية',
      'يمكن ترقيته مباشرة إلى (حالي نشط) بمجرد بدء أول جلسة',
    ],
    badgeClasses: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
    cardBorderClasses: 'border-amber-500/40 hover:border-amber-500/70',
    dotColorClass: 'bg-amber-400',
    sortOrder: 3,
  },
  {
    value: 'أنهى برامجه',
    code: 'STS-COMPLETED',
    title: 'أنهى برامجه — أتم الخطة والبرامج التأهيلية بنجاح',
    shortLabel: 'أنهى برامجه',
    description:
      'أتم جميع الجلسات والبرامج التأهيلية المقررة بنجاح مع توثيق إجمالي الجلسات والنتائج في الأرشيف الرسمي.',
    operationalRules: [
      'تُحتسب جميع جلساته المكتملة في الإحصائيات التاريخية والإجماليات',
      'يُوثّق كملف منجز قابل للطباعة والمراجعة',
      'يمكن إعادة فتح دورة برامج جديدة بتحديث الحالة إلى (حالي نشط)',
    ],
    badgeClasses: 'bg-sky-500/15 text-sky-400 border-sky-500/40',
    cardBorderClasses: 'border-sky-500/40 hover:border-sky-500/70',
    dotColorClass: 'bg-sky-400',
    sortOrder: 4,
  },
] as const;

export function getSpecialistStatusCode(status?: SpecialistStatusValue | string): SpecialistStatusCode {
  if (status && status in SPECIALIST_STATUS_CODES) {
    return SPECIALIST_STATUS_CODES[status as SpecialistStatusValue];
  }
  return 'STS-ACTIVE';
}

export function getSpecialistStatusMeta(
  statusOrCode?: SpecialistStatusValue | SpecialistStatusCode | string
): SpecialistStatusDefinition {
  if (statusOrCode) {
    const found = SPECIALIST_STATUS_DEFINITIONS.find(
      (def) => def.value === statusOrCode || def.code === statusOrCode
    );
    if (found) return found;
  }
  return SPECIALIST_STATUS_DEFINITIONS[0];
}

export function normalizeSpecialistStatusValue(
  raw?: unknown,
  fallbackStaffStatus?: Staff['status']
): SpecialistStatusValue {
  if (raw === 'حالي نشط' || raw === 'منقطع' || raw === 'انتظار' || raw === 'أنهى برامجه') {
    return raw;
  }
  if (fallbackStaffStatus === 'موقوف') return 'منقطع';
  if (fallbackStaffStatus === 'إجازة') return 'انتظار';
  return 'حالي نشط';
}

export function resolveStaffSpecialistStatus(
  staff: Staff,
  statusRecords?: SpecialistStatusRecord[]
): {
  status: SpecialistStatusValue;
  code: SpecialistStatusCode;
  updatedAt?: string;
  notes?: string;
  meta: SpecialistStatusDefinition;
} {
  const matchedRecord = statusRecords?.find((r) => r.staffId === staff.id);
  const status = normalizeSpecialistStatusValue(
    staff.specialistStatus || matchedRecord?.status,
    staff.status
  );
  const code = getSpecialistStatusCode(status);
  const meta = getSpecialistStatusMeta(status);
  return {
    status,
    code,
    updatedAt: staff.specialistStatusUpdatedAt || matchedRecord?.updatedAt,
    notes: staff.specialistStatusNotes ?? matchedRecord?.notes,
    meta,
  };
}

export interface SpecialistStatusSummaryItem {
  definition: SpecialistStatusDefinition;
  count: number;
  percentage: number;
  staffMembers: Staff[];
}

export function computeSpecialistStatusStats(
  staffList: Staff[],
  statusRecords?: SpecialistStatusRecord[]
): {
  total: number;
  byStatus: Record<SpecialistStatusValue, SpecialistStatusSummaryItem>;
  items: SpecialistStatusSummaryItem[];
} {
  const buckets = new Map<SpecialistStatusValue, Staff[]>();
  SPECIALIST_STATUS_VALUES.forEach((v) => buckets.set(v, []));

  staffList.forEach((s) => {
    const resolved = resolveStaffSpecialistStatus(s, statusRecords);
    buckets.get(resolved.status)?.push(s);
  });

  const total = staffList.length;
  const items: SpecialistStatusSummaryItem[] = SPECIALIST_STATUS_DEFINITIONS.map((def) => {
    const members = buckets.get(def.value) || [];
    const percentage = total > 0 ? Math.round((members.length / total) * 100) : 0;
    return {
      definition: def,
      count: members.length,
      percentage,
      staffMembers: members,
    };
  });

  const byStatus = {
    'حالي نشط': items[0],
    منقطع: items[1],
    انتظار: items[2],
    'أنهى برامجه': items[3],
  };

  return { total, byStatus, items };
}

export function filterStaffBySpecialistStatus(
  staffList: Staff[],
  filterValue: 'all' | SpecialistStatusValue,
  statusRecords?: SpecialistStatusRecord[]
): Staff[] {
  if (filterValue === 'all') return staffList;
  return staffList.filter((s) => resolveStaffSpecialistStatus(s, statusRecords).status === filterValue);
}

export interface SpecialistStatusFileDossier {
  definition: SpecialistStatusDefinition;
  matchedCount: number;
  totalSessionsCount: number;
  totalCasesCount: number;
  branchBreakdown: Array<{ centerId: string; centerName: string; count: number }>;
  entries: Array<{
    staff: Staff;
    centerName: string;
    sessionsCount: number;
    casesCount: number;
    updatedAt?: string;
    notes?: string;
  }>;
}

export function buildSpecialistStatusFile(
  statusValue: SpecialistStatusValue,
  staffList: Staff[],
  centers: Center[],
  sessions: SpecialistSession[],
  statusRecords?: SpecialistStatusRecord[]
): SpecialistStatusFileDossier {
  const definition = getSpecialistStatusMeta(statusValue);
  const centerMap = new Map(centers.map((c) => [c.id, c.name]));
  const matched = filterStaffBySpecialistStatus(staffList, statusValue, statusRecords);

  const branchCounter = new Map<string, number>();
  let totalSessionsCount = 0;
  let totalCasesCount = 0;

  const entries = matched.map((s) => {
    const resolved = resolveStaffSpecialistStatus(s, statusRecords);
    const staffSessions = sessions.filter(
      (sess) => sess.specialistId === s.id || sess.specialistName === s.name
    );
    const sessCount = staffSessions.length;
    const casesCount = staffSessions.reduce((acc, sess) => acc + (Number(sess.casesCount) || 1), 0);
    totalSessionsCount += sessCount;
    totalCasesCount += casesCount;
    branchCounter.set(s.centerId, (branchCounter.get(s.centerId) || 0) + 1);
    return {
      staff: s,
      centerName: centerMap.get(s.centerId) || s.centerId,
      sessionsCount: sessCount,
      casesCount,
      updatedAt: resolved.updatedAt,
      notes: resolved.notes,
    };
  });

  const branchBreakdown = Array.from(branchCounter.entries()).map(([centerId, count]) => ({
    centerId,
    centerName: centerMap.get(centerId) || centerId,
    count,
  }));

  return {
    definition,
    matchedCount: matched.length,
    totalSessionsCount,
    totalCasesCount,
    branchBreakdown,
    entries,
  };
}
