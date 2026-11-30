import { AttendanceRecord, Center, PermissionRequest, Staff } from '../types';
import { formatHijriAndGregorianDate } from './egyptianId';

const WA_SENT_ALERTS_KEY = 'kadroooon_wa_sent_alerts_v1';

export type WhatsAppAlertType = 'late' | 'absence' | 'report_10am' | 'report_3pm';

export interface SentWhatsAppLog {
  key: string; // `${entityId}_${date}_${type}`
  type: WhatsAppAlertType;
  date: string;
  sentAt: string;
  targetName: string;
}

export function loadSentWhatsAppAlerts(): Record<string, SentWhatsAppLog> {
  try {
    const raw =
      localStorage.getItem(WA_SENT_ALERTS_KEY) ||
      localStorage.getItem('sanad_wa_sent_alerts_v1');
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function buildAlertKey(entityId: string | number, dateStr: string, type: WhatsAppAlertType): string {
  return `${entityId}_${dateStr}_${type}`;
}

export function wasAlertSentToday(
  entityId: string | number,
  dateStr: string,
  type: WhatsAppAlertType
): boolean {
  const logs = loadSentWhatsAppAlerts();
  return Boolean(logs[buildAlertKey(entityId, dateStr, type)]);
}

export function markAlertSentToday(
  entityId: string | number,
  dateStr: string,
  type: WhatsAppAlertType,
  targetName: string
): Record<string, SentWhatsAppLog> {
  const logs = loadSentWhatsAppAlerts();
  const key = buildAlertKey(entityId, dateStr, type);
  const next = {
    ...logs,
    [key]: {
      key,
      type,
      date: dateStr,
      sentAt: new Date().toISOString(),
      targetName,
    },
  };
  try {
    localStorage.setItem(WA_SENT_ALERTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function buildLateWhatsAppMessage(
  employeeName: string,
  delayMinutes: number,
  branchName: string,
  timeStr: string
): string {
  return `تنبيه: تأخرت اليوم ${delayMinutes} دقيقة - فرع ${branchName} - الساعة ${timeStr} (${employeeName})`;
}

export function buildAbsenceWhatsAppMessage(employeeName: string, branchName: string): string {
  return `تنبيه: الموظف ${employeeName} غائب اليوم بدون إذن - فرع ${branchName}`;
}

export function normalizeEgyptWhatsAppUrl(phone: string, text: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const egyptPhone = digits.startsWith('20')
    ? digits
    : digits.startsWith('0')
    ? `2${digits}`
    : `20${digits}`;
  return `https://wa.me/${egyptPhone}?text=${encodeURIComponent(text)}`;
}

export function build10AmAttendanceReport(
  center: Center,
  branchStaff: Staff[],
  todayAttendance: AttendanceRecord[],
  todayPermissions: PermissionRequest[],
  dateStr: string
) {
  const { hijri, gregorian } = formatHijriAndGregorianDate();
  const branchAtt = todayAttendance.filter((a) => a.centerId === center.id && a.date === dateStr);
  const checkIns = branchAtt.filter((a) => a.type === 'حضور');

  const presentNames = new Set(checkIns.map((a) => a.name));
  const lateRecords = checkIns.filter((a) => (a.delay || 0) >= 15);
  const excusedNames = new Set(
    todayPermissions
      .filter(
        (p) =>
          p.centerId === center.id &&
          p.status === 'مقبول' &&
          p.from.slice(0, 10) <= dateStr &&
          p.to.slice(0, 10) >= dateStr
      )
      .map((p) => p.staffName)
  );

  const absentStaff = branchStaff.filter((s) => !presentNames.has(s.name) && !excusedNames.has(s.name));
  const totalCount = branchStaff.length;
  const presentCount = presentNames.size;
  const absentCount = absentStaff.length;
  const lateCount = lateRecords.length;
  const attendanceRate = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

  const lateNamesText =
    lateRecords.length > 0
      ? lateRecords.map((r) => `${r.name} (${r.delay}د)`).join('، ')
      : 'لا يوجد متأخرون اليوم';
  const absentNamesText =
    absentStaff.length > 0
      ? absentStaff.map((s) => s.name).join('، ')
      : 'لا يوجد غياب بدون إذن';

  const negatives: string[] = [];
  if (lateCount > 0) negatives.push(`تأخير ${lateCount} موظف عن موعد الحضور الرسمي`);
  if (absentCount > 0) negatives.push(`غياب ${absentCount} موظف بدون إذن مسجل حتى الساعة 10:00 ص`);
  const exceptionRecs = checkIns.filter((r) => r.isApprovedException);
  if (exceptionRecs.length > 0) {
    negatives.push(
      `ملاحظة: تسجيل حالة استثناء معتمد من الإدارة المركزية خارج النطاق (${exceptionRecs.map((e) => e.name).join('، ')})`
    );
  }
  const negativesText = negatives.length > 0 ? negatives.join(' | ') : 'لا توجد سلبيات مرصودة — التزام كامل';

  const rows = [
    ['عدد الحاضرين', String(presentCount), 'عدد الكادر الكلي المسجل بالفرع', String(totalCount)],
    ['عدد الغائبين بدون إذن', String(absentCount), 'أسماء الغائبين', absentNamesText],
    ['عدد المتأخرين (≥ 15 د)', String(lateCount), 'أسماء المتأخرين', lateNamesText],
    ['نسبة الحضور بالفرع', `${attendanceRate}%`, 'السلبيات والملاحظات', negativesText],
  ];

  const whatsappFullText = [
    `📋 *تقرير الحضور الصباحي (الساعة 10:00 ص)*`,
    `🏢 *${center.name}*`,
    `📅 الهجري: ${hijri} | الميلادي: ${gregorian}`,
    `✅ عدد الحاضرين: ${presentCount} من ${totalCount}`,
    `❌ عدد الغائبين: ${absentCount}`,
    `⏰ عدد المتأخرين: ${lateCount}`,
    `📊 نسبة الحضور: ${attendanceRate}%`,
    `📌 أسماء المتأخرين: ${lateNamesText}`,
    `📌 أسماء الغائبين: ${absentNamesText}`,
    `⚠️ السلبيات: ${negativesText}`,
    `— kadroooon - مراكز تأهيل البحيرة`,
  ].join('\n');

  return {
    title: `تقرير الحضور اليومي (10:00 ص) — ${center.name}`,
    branchName: center.name,
    periodLabel: `الساعة 10:00 صباحاً | ${hijri}`,
    kpis: [
      { label: 'عدد الحاضرين', value: presentCount },
      { label: 'عدد الغائبين', value: absentCount },
      { label: 'عدد المتأخرين', value: lateCount },
      { label: 'نسبة الحضور', value: `${attendanceRate}%` },
    ],
    headers: ['البند', 'القيمة', 'التفاصيل والأسماء', 'المرجع'],
    rows,
    summaryNote: `السلبيات: ${negativesText}`,
    whatsappFullText,
    filename: `تقرير_الحضور_10ص_${center.id}_${dateStr}`,
  };
}

export function build3PmCheckoutReport(
  center: Center,
  branchStaff: Staff[],
  todayAttendance: AttendanceRecord[],
  dateStr: string
) {
  const { hijri, gregorian } = formatHijriAndGregorianDate();
  const branchAtt = todayAttendance.filter((a) => a.centerId === center.id && a.date === dateStr);
  const checkIns = branchAtt.filter((a) => a.type === 'حضور');
  const checkOuts = branchAtt.filter((a) => a.type === 'انصراف');

  const checkedInNames = new Set(checkIns.map((a) => a.name));
  const checkedOutNames = new Set(checkOuts.map((a) => a.name));

  const notCheckedOut = Array.from(checkedInNames).filter((n) => !checkedOutNames.has(n));
  const lateCheckouts = checkOuts.filter((r) => {
    const t = r.time || '';
    const isPm = t.includes('م');
    const hourMatch = t.match(/^(\d{1,2}):(\d{2})/);
    if (!hourMatch) return false;
    let h = Number(hourMatch[1]);
    const m = Number(hourMatch[2]);
    if (isPm && h < 12) h += 12;
    return h > 15 || (h === 15 && m > 0);
  });

  const negatives: string[] = [];
  if (notCheckedOut.length > 0) {
    negatives.push(`عدد (${notCheckedOut.length}) حاضر لم يسجل بصمة انصراف حتى 3:00 م: ${notCheckedOut.join('، ')}`);
  }
  if (lateCheckouts.length > 0) {
    negatives.push(`عدد (${lateCheckouts.length}) متأخر في تسجيل الانصراف بعد 3:00 م`);
  }
  if (branchStaff.length > 0 && checkedInNames.size === 0) {
    negatives.push('لم تسجل أي حركات حضور اليوم بهذا الفرع');
  }
  const negativesText = negatives.length > 0 ? negatives.join(' | ') : 'انتظام كامل في مواعيد الانصراف — لا توجد سلبيات';

  const rows = [
    ['عدد المنصرفين', String(checkedOutNames.size), 'من إجمالي الحاضرين اليوم', String(checkedInNames.size)],
    ['عدد لم ينصرف', String(notCheckedOut.length), 'الأسماء', notCheckedOut.join('، ') || 'لا يوجد'],
    ['عدد المتأخرين في الانصراف', String(lateCheckouts.length), 'الأسماء', lateCheckouts.map((r) => r.name).join('، ') || 'لا يوجد'],
    ['السلبيات والملاحظات', negativesText, 'التاريخ', dateStr],
  ];

  const whatsappFullText = [
    `🏁 *تقرير الانصراف اليومي (الساعة 3:00 م)*`,
    `🏢 *${center.name}*`,
    `📅 الهجري: ${hijri} | الميلادي: ${gregorian}`,
    `✅ عدد المنصرفين: ${checkedOutNames.size}`,
    `⏳ عدد لم ينصرف: ${notCheckedOut.length}`,
    `🕒 عدد المتأخرين في الانصراف: ${lateCheckouts.length}`,
    `📌 لم يسجلوا انصراف: ${notCheckedOut.join('، ') || 'لا يوجد'}`,
    `⚠️ السلبيات: ${negativesText}`,
    `— kadroooon - مراكز تأهيل البحيرة`,
  ].join('\n');

  return {
    title: `تقرير الانصراف اليومي (3:00 م) — ${center.name}`,
    branchName: center.name,
    periodLabel: `الساعة 3:00 عصراً | ${hijri}`,
    kpis: [
      { label: 'عدد المنصرفين', value: checkedOutNames.size },
      { label: 'لم ينصرف', value: notCheckedOut.length },
      { label: 'متأخر في الانصراف', value: lateCheckouts.length },
      { label: 'إجمالي الحضور اليوم', value: checkedInNames.size },
    ],
    headers: ['البند', 'العدد / البيان', 'التفاصيل', 'ملاحظة'],
    rows,
    summaryNote: `السلبيات: ${negativesText}`,
    whatsappFullText,
    filename: `تقرير_الانصراف_3م_${center.id}_${dateStr}`,
  };
}
