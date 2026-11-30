// NEW ADDITION - لا تمسح القديم
// Pure calculation helpers for Daily Sessions & Official vs First-Time Test records
import { AttendanceRecord, Center, Staff } from '../types';

export interface SessionsPeriodTotals {
  today: number;
  week: number;
  month: number;
  year: number;
}

/**
 * First-time test records (`isFirstTimeTest === true`) are stored in Firestore `attendance`
 * for real logging, but MUST be excluded from official reports and official sessions totals
 * unless explicitly approved by Branch Manager / Central Admin (`testApprovedByManager === true`).
 */
export function isOfficialAttendanceRecord(record: AttendanceRecord): boolean {
  if (record.isFirstTimeTest && !record.testApprovedByManager) {
    return false;
  }
  return true;
}

export function getRecordSessionsCount(record: AttendanceRecord): number {
  if (typeof record.sessionsToday === 'number' && Number.isFinite(record.sessionsToday)) {
    return Math.max(0, Math.floor(record.sessionsToday));
  }
  return 0;
}

export function getSessionsDateBounds(refDateStr?: string): {
  todayStr: string;
  weekStartStr: string;
  monthStartStr: string;
  yearStartStr: string;
} {
  const now = refDateStr ? new Date(refDateStr) : new Date();
  const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
  const todayStr = refDateStr || safeNow.toISOString().slice(0, 10);

  const weekStart = new Date(safeNow);
  weekStart.setDate(safeNow.getDate() - 6);
  const weekStartStr = weekStart.toISOString().slice(0, 10);

  const monthStartStr = `${todayStr.slice(0, 7)}-01`;
  const yearStartStr = `${todayStr.slice(0, 4)}-01-01`;

  return { todayStr, weekStartStr, monthStartStr, yearStartStr };
}

export function matchesStaffRecord(
  record: AttendanceRecord,
  filter?: { staffId?: number; staffName?: string }
): boolean {
  if (!filter) return true;
  if (filter.staffId && (record.staffId === filter.staffId || record.employeeId === filter.staffId)) {
    return true;
  }
  if (filter.staffName && record.name === filter.staffName) {
    return true;
  }
  return false;
}

export function computeSessionsSummary(
  attendance: AttendanceRecord[],
  filter?: {
    staffId?: number;
    staffName?: string;
    centerId?: string;
    todayStr?: string;
  }
): SessionsPeriodTotals {
  const { todayStr, weekStartStr, monthStartStr, yearStartStr } = getSessionsDateBounds(
    filter?.todayStr
  );

  const totals: SessionsPeriodTotals = { today: 0, week: 0, month: 0, year: 0 };

  attendance.forEach((a) => {
    if (!isOfficialAttendanceRecord(a)) return;
    if (filter?.centerId && (a.branchId || a.centerId) !== filter.centerId) return;
    if ((filter?.staffId || filter?.staffName) && !matchesStaffRecord(a, filter)) return;

    const count = getRecordSessionsCount(a);
    if (count <= 0) return;

    const d = (a.date || '').slice(0, 10);
    if (!d) return;

    if (d === todayStr) totals.today += count;
    if (d >= weekStartStr && d <= todayStr) totals.week += count;
    if (d >= monthStartStr && d <= todayStr) totals.month += count;
    if (d >= yearStartStr && d <= todayStr) totals.year += count;
  });

  return totals;
}

export function computeBranchStaffSessionsSummary(
  staff: Staff[],
  attendance: AttendanceRecord[],
  centerId?: string,
  todayStr?: string
): Array<{ staffId: number; staffName: string; centerId: string } & SessionsPeriodTotals> {
  const scopedStaff = centerId ? staff.filter((s) => s.centerId === centerId) : staff;
  return scopedStaff.map((s) => ({
    staffId: s.id,
    staffName: s.name,
    centerId: s.centerId,
    ...computeSessionsSummary(attendance, {
      staffId: s.id,
      staffName: s.name,
      centerId: s.centerId,
      todayStr,
    }),
  }));
}

export function computeAllBranchesSessionsSummary(
  centers: Center[],
  attendance: AttendanceRecord[],
  todayStr?: string
): {
  branches: Array<{ centerId: string; centerName: string } & SessionsPeriodTotals>;
  total: SessionsPeriodTotals;
} {
  const branches = centers.map((c) => ({
    centerId: c.id,
    centerName: c.name,
    ...computeSessionsSummary(attendance, { centerId: c.id, todayStr }),
  }));

  const total = branches.reduce<SessionsPeriodTotals>(
    (acc, b) => ({
      today: acc.today + b.today,
      week: acc.week + b.week,
      month: acc.month + b.month,
      year: acc.year + b.year,
    }),
    { today: 0, week: 0, month: 0, year: 0 }
  );

  return { branches, total };
}
