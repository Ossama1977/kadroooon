import {
  CaseAssessmentDomainScore,
  CaseFileRecord,
  CaseServiceRecord,
  CaseSessionRecord,
  CaseStatusValue,
  Center,
  SpecialistSession,
  Staff,
} from '../types';
import {
  calculateAgeFromBirthDate,
  normalizeArabicName,
  parseEgyptianNationalId,
} from './egyptianId';

export interface CaseStatusOption {
  value: CaseStatusValue;
  label: string;
  badgeClass: string;
  description: string;
}

export const CASE_STATUS_OPTIONS: CaseStatusOption[] = [
  {
    value: 'نشط',
    label: 'نشط (حالة حالية)',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    description: 'الحالة منتظمة حالياً في حضور الجلسات والبرنامج التأهيلي.',
  },
  {
    value: 'انتظار',
    label: 'انتظار (قائمة التقييم/الجدول)',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    description: 'في انتظار تسكين المواعيد أو استكمال التقييم الأولي.',
  },
  {
    value: 'متابعة',
    label: 'متابعة دورية',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    description: 'حالة تحسنت وتخضع لمتابعة دورية متباعدة.',
  },
  {
    value: 'متوقف',
    label: 'متوقف / منقطع',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    description: 'الحالة متوقفة أو منقطعة عن حضور الجلسات.',
  },
  {
    value: 'أكمل برامجه',
    label: 'أكمل برامجه بنجاح',
    badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    description: 'أتمت الحالة جميع الأهداف والبرامج التأهيلية المخططة.',
  },
];

export const CASE_SERVICE_CATALOG: {
  name: string;
  defaultSessionsPerWeek: number;
  defaultTotalPlanned: number;
  keywords: string[];
}[] = [
  {
    name: 'تخاطب',
    defaultSessionsPerWeek: 2,
    defaultTotalPlanned: 24,
    keywords: ['تخاطب', 'نطق', 'لغه', 'كلام', 'سمع'],
  },
  {
    name: 'تنمية مهارات',
    defaultSessionsPerWeek: 2,
    defaultTotalPlanned: 24,
    keywords: ['مهارات', 'ادراك', 'معرف', 'تنميه'],
  },
  {
    name: 'تكامل حسي',
    defaultSessionsPerWeek: 2,
    defaultTotalPlanned: 20,
    keywords: ['حسي', 'تكامل', 'حركي'],
  },
  {
    name: 'تعديل سلوك',
    defaultSessionsPerWeek: 2,
    defaultTotalPlanned: 24,
    keywords: ['سلوك', 'توحد', 'فرط', 'عنف'],
  },
  {
    name: 'صعوبات تعلم وتأهيل أكاديمي',
    defaultSessionsPerWeek: 2,
    defaultTotalPlanned: 20,
    keywords: ['صعوبات', 'تعلم', 'اكاديم'],
  },
  {
    name: 'علاج وظيفي',
    defaultSessionsPerWeek: 2,
    defaultTotalPlanned: 20,
    keywords: ['وظيفي', 'دقيقه', 'يد'],
  },
  {
    name: 'إرشاد أسري ونفسي',
    defaultSessionsPerWeek: 1,
    defaultTotalPlanned: 12,
    keywords: ['اسري', 'نفسي', 'ارشاد'],
  },
  {
    name: 'اختبار ذكاء وتقييم نمائي',
    defaultSessionsPerWeek: 1,
    defaultTotalPlanned: 2,
    keywords: ['ذكاء', 'تقييم', 'مقياس'],
  },
];

export const BEHEIRA_CITIES: string[] = [
  'دمنهور (الأبعادية)',
  'إيتاي البارود',
  'كوم حمادة (بريم)',
  'رشيد',
  'كفر الدوار',
  'أبو حمص',
  'المحمودية',
  'حوش عيسى',
  'الدلنجات',
  'شبراخيت',
  'الرحمانية',
  'إدكو',
  'أبو المطامير',
  'وادي النطرون',
  'بدر',
  'النوبارية',
];

export const COMMON_DIAGNOSES_SMART_LIST: string[] = [
  'تأخر نمو لغوي',
  'اضطراب طيف التوحد',
  'فرط الحركة وتشتت الانتباه (ADHD)',
  'صعوبات التعلم النمائية والأكاديمية',
  'اضطرابات النطق والكلام (لدغات / تلعثم)',
  'تأخر نمائي شامل',
  'متلازمة داون',
  'تأخر مهارات حركية وتكامل حسي',
  'اضطرابات سلوكية وتعديل سلوك',
  'إعاقة سمعية / تأهيل زراعة قوقعة',
  'قصور الانتباه والذاكرة العاملة',
];

export const WEEK_DAYS_AR: string[] = [
  'السبت',
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
];

export const TIME_SLOTS_SMART: { value: string; label: string }[] = [
  { value: '09:00', label: '09:00 ص' },
  { value: '09:30', label: '09:30 ص' },
  { value: '10:00', label: '10:00 ص' },
  { value: '10:30', label: '10:30 ص' },
  { value: '11:00', label: '11:00 ص' },
  { value: '11:30', label: '11:30 ص' },
  { value: '12:00', label: '12:00 م' },
  { value: '12:30', label: '12:30 م' },
  { value: '13:00', label: '01:00 م' },
  { value: '13:30', label: '01:30 م' },
  { value: '14:00', label: '02:00 م' },
  { value: '14:30', label: '02:30 م' },
  { value: '15:00', label: '03:00 م' },
  { value: '15:30', label: '03:30 م' },
  { value: '16:00', label: '04:00 م' },
  { value: '16:30', label: '04:30 م' },
  { value: '17:00', label: '05:00 م' },
  { value: '17:30', label: '05:30 م' },
  { value: '18:00', label: '06:00 م' },
  { value: '18:30', label: '06:30 م' },
  { value: '19:00', label: '07:00 م' },
  { value: '19:30', label: '07:30 م' },
  { value: '20:00', label: '08:00 م' },
  { value: '20:30', label: '08:30 م' },
  { value: '21:00', label: '09:00 م' },
];

export const ASSESSMENT_DOMAINS: string[] = [
  'التخاطب واللغة الاستقبالية والتعبيرية',
  'المهارات المعرفية والإدراكية',
  'السلوك التكيفي وتعديل السلوك',
  'التكامل الحسي والمهارات الحركية',
  'التواصل الاجتماعي والاستقلالية الذاتية',
];

export const CASE_ATTACHMENT_CATEGORIES: string[] = [
  'تقرير طبي',
  'مقياس / اختبار ذكاء',
  'صورة شخصية للحالة',
  'بطاقة ولي الأمر',
  'موافقة ولي الأمر',
  'ملف استيراد / آخر',
];

export const SMART_PLAN_TEMPLATES: {
  id: string;
  label: string;
  planTitle: string;
  objectivesSummary: string;
  defaultGoals: { domain: string; goalTitle: string }[];
}[] = [
  {
    id: 'speech_plan',
    label: 'قالب خطة التخاطب وتنمية اللغة',
    planTitle: 'خطة التأهيل التخاطبي وتنمية اللغة التعبيرية والاستقبالية',
    objectivesSummary:
      'رفع الحصيلة اللغوية الاستقبالية والتعبيرية، وتصحيح مخارج الأصوات، وتدريب الحالة على تكوين جمل وظيفية صحيحة.',
    defaultGoals: [
      { domain: 'التخاطب واللغة الاستقبالية والتعبيرية', goalTitle: 'تنفيذ الأوامر المركبة من خطوتين وثلاث خطوات' },
      { domain: 'التخاطب واللغة الاستقبالية والتعبيرية', goalTitle: 'تكوين جملة من 3 إلى 4 كلمات للتعبير عن الاحتياجات' },
      { domain: 'التواصل الاجتماعي والاستقلالية الذاتية', goalTitle: 'بدء الحوار البسيط والرد على الأسئلة المباشرة' },
    ],
  },
  {
    id: 'skills_behavior_plan',
    label: 'قالب خطة تنمية المهارات وتعديل السلوك',
    planTitle: 'خطة تنمية المهارات المعرفية وتعديل السلوك الإيجابي',
    objectivesSummary:
      'تنمية الانتباه والتركيز والذاكرة البصرية والسمعية، وخفض السلوكيات غير المرغوبة بالتعزيز الإيجابي المتدرج.',
    defaultGoals: [
      { domain: 'المهارات المعرفية والإدراكية', goalTitle: 'زيادة مدة الانتباه والتركيز أثناء المهمة إلى 15 دقيقة متصلة' },
      { domain: 'السلوك التكيفي وتعديل السلوك', goalTitle: 'تقليل السلوك الاندفاعي والالتزام بتعليمات القاعة' },
      { domain: 'التواصل الاجتماعي والاستقلالية الذاتية', goalTitle: 'المشاركة التعاونية في اللعب الجماعي وتبادل الأدوار' },
    ],
  },
  {
    id: 'sensory_comprehensive_plan',
    label: 'قالب خطة التكامل الحسي والتأهيل الشامل',
    planTitle: 'خطة التأهيل الشاملة (تكامل حسي + مهارات + تخاطب)',
    objectivesSummary:
      'تنظيم المدخلات الحسية (اللمسية والسمعية والدهليزية) بالتوازي مع تنمية المهارات الدقيقة والتواصل الوظيفي.',
    defaultGoals: [
      { domain: 'التكامل الحسي والمهارات الحركية', goalTitle: 'تحسين التآزر البصري الحركي والقبضة الثلاثية للقلم' },
      { domain: 'التكامل الحسي والمهارات الحركية', goalTitle: 'تنظيم الاستجابة للمثيرات الحسية أثناء الأنشطة الحركية' },
      { domain: 'المهارات المعرفية والإدراكية', goalTitle: 'التصنيف والمطابقة والفرز حسب اللون والشكل والحجم' },
    ],
  },
];

export function calculateCaseAgeFromBirthDate(birthDate?: string, referenceDate: Date = new Date()): number | null {
  return calculateAgeFromBirthDate(birthDate, referenceDate);
}

export function calculateDetailedCaseAge(
  birthDate?: string,
  referenceDate: Date = new Date()
): { years: number; months: number; label: string } | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [y, m, d] = birthDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dob = new Date(y, m - 1, d);
  if (Number.isNaN(dob.getTime()) || dob > referenceDate) return null;

  let years = referenceDate.getFullYear() - y;
  let months = referenceDate.getMonth() + 1 - m;
  if (referenceDate.getDate() < d) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0 || years >= 120) return null;
  const label =
    months > 0 ? `${years} سنة و ${months} شهر` : `${years} سنة`;
  return { years, months, label };
}

export function autofillFromEgyptianNationalId(rawNid: string): {
  isValidPrefix: boolean;
  isComplete: boolean;
  birthDate: string;
  age: number | null;
  governorate: string;
  gender?: 'ذكر' | 'أنثى';
  nationalIdLast4: string;
} {
  const digits = (rawNid || '').replace(/\D/g, '');
  const parsed = parseEgyptianNationalId(digits);
  return {
    isValidPrefix: parsed.isValidPrefix,
    isComplete: parsed.isComplete,
    birthDate: parsed.birthDate,
    age: parsed.age,
    governorate: parsed.governorate,
    gender: parsed.gender,
    nationalIdLast4: digits.length >= 4 ? digits.slice(-4) : '',
  };
}

export function autofillBranchMetadata(
  centerId: string,
  centers: Center[]
): { centerName: string; managerName: string; city: string } {
  const found = centers.find((c) => c.id === centerId);
  if (!found) {
    return { centerName: centerId || '', managerName: '', city: '' };
  }
  return {
    centerName: found.name,
    managerName: found.managerName || '',
    city: found.city || '',
  };
}

function normalizeDigitsToAscii(str: string): string {
  return (str || '').replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)));
}

export function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const clean = normalizeDigitsToAscii(timeStr).trim();
  const match = clean.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  let hours = Number(match[1]);
  const mins = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(mins) || mins < 0 || mins > 59) {
    return null;
  }
  const hasPm = /م|pm/i.test(clean);
  const hasAm = /ص|am/i.test(clean);
  if (hasPm && hours < 12) hours += 12;
  if (hasAm && hours === 12) hours = 0;
  if (hours < 0 || hours > 23) return null;
  return hours * 60 + mins;
}

export function formatMinutesToTimeLabel(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const suffix = h24 >= 12 ? 'م' : 'ص';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function getArabicWeekdayFromDate(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return '';
  const map: Record<number, string> = {
    0: 'الأحد',
    1: 'الإثنين',
    2: 'الثلاثاء',
    3: 'الأربعاء',
    4: 'الخميس',
    5: 'الجمعة',
    6: 'السبت',
  };
  return map[dt.getDay()] || '';
}

export interface ScheduleConflictCheckResult {
  hasConflict: boolean;
  reason?: string;
  conflictingService?: CaseServiceRecord;
  conflictingCaseName?: string;
}

/**
 * Strictly prevents booking two cases with the same specialist at an overlapping day/time.
 */
export function detectSpecialistScheduleConflict(
  candidate: {
    excludeServiceId?: string;
    caseId: string;
    specialistId: number;
    specialistName: string;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    scheduleSlots?: { dayOfWeek: string; startTime: string; endTime: string }[];
  },
  allServices: CaseServiceRecord[],
  allCases: CaseFileRecord[],
  existingSessions: SpecialistSession[] = []
): ScheduleConflictCheckResult {
  const candidateSlots =
    candidate.scheduleSlots && candidate.scheduleSlots.length > 0
      ? candidate.scheduleSlots
      : [
          {
            dayOfWeek: candidate.dayOfWeek,
            startTime: candidate.startTime,
            endTime: candidate.endTime,
          },
        ];

  const candidateSpecNorm = normalizeArabicName(candidate.specialistName);
  const caseNameMap = new Map(allCases.map((c) => [c.id, c.name]));

  for (const slot of candidateSlots) {
    const startA = parseTimeToMinutes(slot.startTime);
    const endA = parseTimeToMinutes(slot.endTime);
    if (startA === null || endA === null || endA <= startA) {
      return {
        hasConflict: true,
        reason: `توقيت الجلسة غير صالح في يوم (${slot.dayOfWeek}) — يجب أن يكون وقت الانتهاء بعد وقت البداية.`,
      };
    }

    for (const existing of allServices) {
      if (existing.isActive === false) continue;
      if (candidate.excludeServiceId && existing.id === candidate.excludeServiceId) continue;

      const sameSpec =
        (candidate.specialistId > 0 &&
          existing.specialistId > 0 &&
          existing.specialistId === candidate.specialistId) ||
        (candidateSpecNorm && normalizeArabicName(existing.specialistName) === candidateSpecNorm);

      if (!sameSpec) continue;

      const existingSlots =
        existing.scheduleSlots && existing.scheduleSlots.length > 0
          ? existing.scheduleSlots
          : [
              {
                dayOfWeek: existing.dayOfWeek,
                startTime: existing.startTime,
                endTime: existing.endTime,
              },
            ];

      for (const exSlot of existingSlots) {
        if (exSlot.dayOfWeek !== slot.dayOfWeek) continue;
        const startB = parseTimeToMinutes(exSlot.startTime);
        const endB = parseTimeToMinutes(exSlot.endTime);
        if (startB === null || endB === null) continue;

        const overlaps = startA < endB && startB < endA;
        if (overlaps) {
          const otherCaseName = caseNameMap.get(existing.caseId) || `حالة (${existing.caseId})`;
          return {
            hasConflict: true,
            conflictingService: existing,
            conflictingCaseName: otherCaseName,
            reason: `تعارض في جدول الأخصائي (${candidate.specialistName}): يوم ${slot.dayOfWeek} من ${exSlot.startTime} إلى ${exSlot.endTime} محجوز بالفعل لحالة (${otherCaseName} — خدمة ${existing.serviceName}). لا يمكن حجز حالتين لنفس الأخصائي في نفس الموعد.`,
          };
        }
      }
    }

    // Check against active/upcoming SpecialistSession records (30-min default duration)
    for (const sess of existingSessions) {
      if (sess.status === 'مكتملة') continue;
      const sameSpec =
        (candidate.specialistId > 0 &&
          sess.specialistId &&
          sess.specialistId === candidate.specialistId) ||
        (candidateSpecNorm && normalizeArabicName(sess.specialistName) === candidateSpecNorm);
      if (!sameSpec) continue;

      const sessDay = getArabicWeekdayFromDate(sess.date);
      if (!sessDay || sessDay !== slot.dayOfWeek) continue;

      const sessStart = parseTimeToMinutes(sess.time);
      if (sessStart === null) continue;
      const sessEnd = sessStart + 30;
      if (startA < sessEnd && sessStart < endA) {
        // Ignore if title already mentions this exact same case ID or name
        const currentCaseName = caseNameMap.get(candidate.caseId);
        if (currentCaseName && sess.title.includes(currentCaseName)) continue;
        return {
          hasConflict: true,
          reason: `تعارض مع جلسة مجدولة للأخصائي (${candidate.specialistName}) بتاريخ ${sess.date} (${sessDay}) الساعة ${sess.time} (${sess.title}).`,
        };
      }
    }
  }

  return { hasConflict: false };
}

export function generateSmartAssessmentRecommendations(params: {
  domainScores: CaseAssessmentDomainScore[];
  diagnosis: string;
  staffList: Staff[];
  centerId: string;
}): {
  recommendationsText: string;
  recommendedServices: string[];
  matchedSpecialists: Staff[];
} {
  const { domainScores, diagnosis, staffList, centerId } = params;
  const serviceSet = new Set<string>();
  const findings: string[] = [];

  domainScores.forEach((ds) => {
    const pct = ds.maxScore > 0 ? Math.round((ds.score / ds.maxScore) * 100) : 0;
    const domNorm = normalizeArabicName(ds.domain);
    if (pct < 70) {
      if (domNorm.includes('تخاطب') || domNorm.includes('لغ')) {
        serviceSet.add('تخاطب');
        findings.push(`أولوية تخاطب (${pct}%) لتنمية اللغة التعبيرية والاستقبالية.`);
      } else if (domNorm.includes('معرف') || domNorm.includes('مهار')) {
        serviceSet.add('تنمية مهارات');
        findings.push(`برنامج تنمية مهارات مكثف (${pct}%) لرفع الانتباه والإدراك.`);
      } else if (domNorm.includes('سلوك')) {
        serviceSet.add('تعديل سلوك');
        findings.push(`خطة تعديل سلوك (${pct}%) وتعزيز السلوك التكيفي.`);
      } else if (domNorm.includes('حسي') || domNorm.includes('حرك')) {
        serviceSet.add('تكامل حسي');
        findings.push(`جلسات تكامل حسي (${pct}%) لتحسين التنظيم الحسي والحركي.`);
      } else if (domNorm.includes('اجتماع')) {
        serviceSet.add('إرشاد أسري ونفسي');
        findings.push(`دعم التواصل الاجتماعي والإرشاد الأسري (${pct}%).`);
      }
    }
  });

  const diagNorm = normalizeArabicName(diagnosis);
  CASE_SERVICE_CATALOG.forEach((cat) => {
    if (cat.keywords.some((kw) => diagNorm.includes(normalizeArabicName(kw)))) {
      serviceSet.add(cat.name);
    }
  });

  if (serviceSet.size === 0) {
    serviceSet.add('تنمية مهارات');
    findings.push('المؤشرات العامة مستقرة — يوصى بمتابعة وقائية وتنمية مهارات.');
  }

  const recommendedServices = Array.from(serviceSet);

  const activeSpecs = staffList.filter(
    (s) =>
      !s.isArchived &&
      s.status !== 'موقوف' &&
      (s.hierarchy === 'أخصائي' || (s.jobTitle || '').includes('أخصائي'))
  );

  const branchSpecs = activeSpecs.filter((s) => s.centerId === centerId);
  const candidatePool = branchSpecs.length > 0 ? branchSpecs : activeSpecs;

  const matchedSpecialists: Staff[] = [];
  const addedIds = new Set<number>();

  recommendedServices.forEach((srv) => {
    const srvNorm = normalizeArabicName(srv);
    const match = candidatePool.find((sp) => {
      if (addedIds.has(sp.id)) return false;
      const specText = normalizeArabicName(`${sp.spec || ''} ${sp.jobTitle || ''}`);
      return (
        specText.includes(srvNorm) ||
        (srvNorm.includes('تخاطب') && specText.includes('تخاطب')) ||
        (srvNorm.includes('مهار') && specText.includes('مهار')) ||
        (srvNorm.includes('سلوك') && specText.includes('سلوك')) ||
        (srvNorm.includes('حسي') && specText.includes('حسي'))
      );
    });
    if (match) {
      matchedSpecialists.push(match);
      addedIds.add(match.id);
    }
  });

  if (matchedSpecialists.length === 0 && candidatePool.length > 0) {
    matchedSpecialists.push(candidatePool[0]);
  }

  const recommendationsText = [
    `بناءً على التقييم (${diagnosis || 'تقييم شامل'}) والمؤشرات النمائية:`,
    ...findings.map((f, idx) => `${idx + 1}. ${f}`),
    `الخدمات المقترحة: ${recommendedServices.join(' • ')}.`,
    matchedSpecialists.length > 0
      ? `الأخصائيون المرشحون بالفرع: ${matchedSpecialists.map((s) => s.name).join('، ')}.`
      : 'يرجى تعيين أخصائي متاح من قائمة الكادر بالفرع.',
  ].join('\n');

  return {
    recommendationsText,
    recommendedServices,
    matchedSpecialists,
  };
}

export function buildCaseAttendanceTotalsForSpecialist(
  staff: Staff,
  allCases: CaseFileRecord[],
  caseServices: CaseServiceRecord[],
  caseSessions: CaseSessionRecord[]
): {
  linkedCases: CaseFileRecord[];
  linkedServices: CaseServiceRecord[];
  completedCaseSessions: CaseSessionRecord[];
  totalCompletedCount: number;
} {
  const staffNorm = normalizeArabicName(staff.name);
  const isSpecMatch = (specId?: number, specName?: string) =>
    (typeof specId === 'number' && specId === staff.id) ||
    (specName ? normalizeArabicName(specName) === staffNorm : false);

  const linkedServices = caseServices.filter((srv) =>
    isSpecMatch(srv.specialistId, srv.specialistName)
  );
  const linkedCaseIds = new Set(linkedServices.map((s) => s.caseId));
  const completedCaseSessions = caseSessions.filter((cs) => {
    if (isSpecMatch(cs.specialistId, cs.specialistName)) {
      if (cs.caseId) linkedCaseIds.add(cs.caseId);
      return true;
    }
    return false;
  });

  const linkedCases = allCases.filter((c) => linkedCaseIds.has(c.id));
  const doneOnly = completedCaseSessions.filter((cs) => cs.attendanceStatus === 'تم جلسة');

  return {
    linkedCases,
    linkedServices,
    completedCaseSessions,
    totalCompletedCount: doneOnly.length,
  };
}

export function buildSessionReminderText(
  caseFile: CaseFileRecord,
  service?: CaseServiceRecord,
  branchName?: string
): string {
  const branchLabel = branchName || caseFile.centerName || caseFile.centerId;
  if (!service) {
    return `تذكير من (${branchLabel} - kadroooon): نرجو تأكيد موعد حضور الحالة (${caseFile.name}) للجلسات التأهيلية حسب الجدول المعتمد.`;
  }
  return `تذكير موعد جلسة (${branchLabel} - kadroooon): موعد جلسة (${service.serviceName}) للحالة (${caseFile.name}) يوم ${service.dayOfWeek} الساعة ${service.startTime} مع أ/ ${service.specialistName}. نرجو الحضور قبل الموعد بـ 10 دقائق.`;
}
