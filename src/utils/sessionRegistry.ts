// NEW ADDITION - لا تمسح القديم
// Dedicated Session Registry, Relational Normalization & Reporting Engine
import {
  Center,
  SpecialistSession,
  SpecialistStatusRecord,
  SpecialistStatusValue,
  Staff,
} from '../types';
import { resolveStaffSpecialistStatus } from './specialistStatuses';

export interface SessionCreateInput {
  title: string;
  specialistId?: number;
  specialistName: string;
  category: string;
  date: string;
  time: string;
  centerId?: string;
  centerName: string;
  status: SpecialistSession['status'];
  casesCount: number;
  specialistStatus?: SpecialistStatusValue;
  notes?: string;
}

export function normalizeSessionPayload(
  input: SessionCreateInput,
  staffList: Staff[],
  centers: Center[],
  statusRecords?: SpecialistStatusRecord[]
): Omit<SpecialistSession, 'id'> {
  const matchedStaff =
    (input.specialistId ? staffList.find((s) => s.id === input.specialistId) : undefined) ||
    staffList.find((s) => s.name.trim() === input.specialistName.trim());

  const matchedCenter =
    (input.centerId ? centers.find((c) => c.id === input.centerId) : undefined) ||
    centers.find((c) => c.name.trim() === input.centerName.trim()) ||
    (matchedStaff ? centers.find((c) => c.id === matchedStaff.centerId) : undefined);

  const resolvedSpecialistStatus: SpecialistStatusValue | undefined =
    input.specialistStatus ||
    (matchedStaff ? resolveStaffSpecialistStatus(matchedStaff, statusRecords).status : undefined);

  return {
    title: input.title.trim() || 'جلسة تأهيلية',
    specialistId: matchedStaff?.id ?? input.specialistId,
    specialistName: (matchedStaff?.name || input.specialistName || 'أخصائي').trim(),
    category: (input.category || 'تأهيل وتخاطب').trim(),
    date: (input.date || new Date().toISOString().slice(0, 10)).slice(0, 20),
    time: (input.time || '10:00 ص').trim(),
    centerId: matchedCenter?.id ?? input.centerId,
    centerName: (matchedCenter?.name || input.centerName || 'المركز الرئيسي').trim(),
    status: input.status || 'قادمة',
    casesCount: Math.max(1, Math.floor(Number(input.casesCount) || 1)),
    ...(resolvedSpecialistStatus ? { specialistStatus: resolvedSpecialistStatus } : {}),
    ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 600) } : {}),
  };
}

export interface SpecialistSessionReportRow {
  specialistKey: string;
  specialistId?: number;
  specialistName: string;
  centerId: string;
  centerName: string;
  jobTitle: string;
  specialistStatus: SpecialistStatusValue;
  totalSessions: number;
  upcomingCount: number;
  ongoingCount: number;
  completedCount: number;
  totalCases: number;
  latestSessionDate?: string;
}

export function computeSessionsBySpecialist(
  sessions: SpecialistSession[],
  staffList: Staff[],
  centers: Center[],
  statusRecords?: SpecialistStatusRecord[]
): SpecialistSessionReportRow[] {
  const centerMap = new Map(centers.map((c) => [c.id, c.name]));
  const rowsMap = new Map<string, SpecialistSessionReportRow>();

  // Pre-seed all staff so every specialist appears individually (even with 0 sessions)
  staffList.forEach((s) => {
    const key = `id_${s.id}`;
    const resolvedStatus = resolveStaffSpecialistStatus(s, statusRecords).status;
    rowsMap.set(key, {
      specialistKey: key,
      specialistId: s.id,
      specialistName: s.name,
      centerId: s.centerId,
      centerName: centerMap.get(s.centerId) || s.centerId,
      jobTitle: s.jobTitle || s.hierarchy,
      specialistStatus: resolvedStatus,
      totalSessions: 0,
      upcomingCount: 0,
      ongoingCount: 0,
      completedCount: 0,
      totalCases: 0,
    });
  });

  sessions.forEach((sess) => {
    const matchedStaff =
      (sess.specialistId ? staffList.find((s) => s.id === sess.specialistId) : undefined) ||
      staffList.find((s) => s.name.trim() === sess.specialistName.trim());

    const key = matchedStaff
      ? `id_${matchedStaff.id}`
      : `name_${(sess.specialistName || 'أخصائي').trim()}`;

    let row = rowsMap.get(key);
    if (!row) {
      const matchedCenter =
        (sess.centerId ? centers.find((c) => c.id === sess.centerId) : undefined) ||
        centers.find((c) => c.name.trim() === sess.centerName.trim());
      row = {
        specialistKey: key,
        specialistId: sess.specialistId,
        specialistName: sess.specialistName || 'أخصائي',
        centerId: matchedCenter?.id || sess.centerId || 'UNKNOWN',
        centerName: matchedCenter?.name || sess.centerName || 'غير محدد',
        jobTitle: 'أخصائي',
        specialistStatus: sess.specialistStatus || 'حالي نشط',
        totalSessions: 0,
        upcomingCount: 0,
        ongoingCount: 0,
        completedCount: 0,
        totalCases: 0,
      };
      rowsMap.set(key, row);
    }

    row.totalSessions += 1;
    row.totalCases += Math.max(1, Number(sess.casesCount) || 1);
    if (sess.status === 'قادمة') row.upcomingCount += 1;
    else if (sess.status === 'جارية') row.ongoingCount += 1;
    else row.completedCount += 1;

    if (!row.latestSessionDate || sess.date > row.latestSessionDate) {
      row.latestSessionDate = sess.date;
    }
  });

  return Array.from(rowsMap.values()).sort((a, b) => {
    if (b.totalSessions !== a.totalSessions) return b.totalSessions - a.totalSessions;
    return a.specialistName.localeCompare(b.specialistName, 'ar');
  });
}

export interface BranchSessionReportRow {
  centerId: string;
  centerName: string;
  city: string;
  totalSessions: number;
  upcomingCount: number;
  ongoingCount: number;
  completedCount: number;
  totalCases: number;
  uniqueSpecialistsCount: number;
}

export function computeSessionsByBranch(
  sessions: SpecialistSession[],
  centers: Center[]
): BranchSessionReportRow[] {
  const rowsMap = new Map<string, BranchSessionReportRow & { _specialists: Set<string> }>();

  centers.forEach((c) => {
    rowsMap.set(c.id, {
      centerId: c.id,
      centerName: c.name,
      city: c.city,
      totalSessions: 0,
      upcomingCount: 0,
      ongoingCount: 0,
      completedCount: 0,
      totalCases: 0,
      uniqueSpecialistsCount: 0,
      _specialists: new Set<string>(),
    });
  });

  sessions.forEach((sess) => {
    const matchedCenter =
      (sess.centerId ? centers.find((c) => c.id === sess.centerId) : undefined) ||
      centers.find((c) => c.name.trim() === sess.centerName.trim());

    const cid = matchedCenter?.id || sess.centerId || sess.centerName || 'OTHER';
    const cname = matchedCenter?.name || sess.centerName || 'فرع غير محدد';

    let bucket = rowsMap.get(cid);
    if (!bucket) {
      bucket = {
        centerId: cid,
        centerName: cname,
        city: matchedCenter?.city || '',
        totalSessions: 0,
        upcomingCount: 0,
        ongoingCount: 0,
        completedCount: 0,
        totalCases: 0,
        uniqueSpecialistsCount: 0,
        _specialists: new Set<string>(),
      };
      rowsMap.set(cid, bucket);
    }

    bucket.totalSessions += 1;
    bucket.totalCases += Math.max(1, Number(sess.casesCount) || 1);
    if (sess.status === 'قادمة') bucket.upcomingCount += 1;
    else if (sess.status === 'جارية') bucket.ongoingCount += 1;
    else bucket.completedCount += 1;
    bucket._specialists.add(
      sess.specialistId ? `id_${sess.specialistId}` : sess.specialistName.trim()
    );
    bucket.uniqueSpecialistsCount = bucket._specialists.size;
  });

  return Array.from(rowsMap.values()).map(({ _specialists: _unused, ...rest }) => rest);
}

export interface TotalSessionsOverview {
  grandTotalSessions: number;
  grandTotalCases: number;
  upcomingCount: number;
  ongoingCount: number;
  completedCount: number;
  branchesCount: number;
  activeSpecialistsWithSessions: number;
}

export function computeTotalSessionsOverview(
  sessions: SpecialistSession[],
  centers: Center[],
  staffList: Staff[]
): TotalSessionsOverview {
  let upcomingCount = 0;
  let ongoingCount = 0;
  let completedCount = 0;
  let grandTotalCases = 0;
  const specialistKeys = new Set<string>();

  sessions.forEach((sess) => {
    grandTotalCases += Math.max(1, Number(sess.casesCount) || 1);
    if (sess.status === 'قادمة') upcomingCount += 1;
    else if (sess.status === 'جارية') ongoingCount += 1;
    else completedCount += 1;
    specialistKeys.add(sess.specialistId ? `id_${sess.specialistId}` : sess.specialistName.trim());
  });

  void staffList;
  return {
    grandTotalSessions: sessions.length,
    grandTotalCases,
    upcomingCount,
    ongoingCount,
    completedCount,
    branchesCount: centers.length,
    activeSpecialistsWithSessions: specialistKeys.size,
  };
}

export function getSpecialistScheduleRows(
  sessions: SpecialistSession[],
  centers: Center[],
  staffList: Staff[],
  filter?: { specialistId?: number; specialistName?: string; centerId?: string; status?: string }
): SpecialistSession[] {
  return sessions
    .filter((sess) => {
      if (filter?.specialistId) {
        const matched = staffList.find((s) => s.id === filter.specialistId);
        const matchesId = sess.specialistId === filter.specialistId;
        const matchesName = matched && sess.specialistName.trim() === matched.name.trim();
        if (!matchesId && !matchesName) return false;
      } else if (filter?.specialistName && filter.specialistName !== 'all') {
        if (sess.specialistName.trim() !== filter.specialistName.trim()) return false;
      }

      if (filter?.centerId && filter.centerId !== 'all') {
        const centerObj = centers.find((c) => c.id === filter.centerId);
        const matchesCid = sess.centerId === filter.centerId;
        const matchesCname = centerObj && sess.centerName.trim() === centerObj.name.trim();
        if (!matchesCid && !matchesCname) return false;
      }

      if (filter?.status && filter.status !== 'all' && sess.status !== filter.status) {
        return false;
      }

      return true;
    })
    .slice()
    .sort((a, b) => {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (a.time || '').localeCompare(b.time || '', 'ar');
    });
}

export function getBranchSessionRows(
  sessions: SpecialistSession[],
  centers: Center[],
  filter?: { centerId?: string; status?: string }
): Array<SpecialistSession & { resolvedCenterId: string; resolvedCenterName: string }> {
  return sessions
    .map((sess) => {
      const matchedCenter =
        (sess.centerId ? centers.find((c) => c.id === sess.centerId) : undefined) ||
        centers.find((c) => c.name.trim() === sess.centerName.trim());
      return {
        ...sess,
        resolvedCenterId: matchedCenter?.id || sess.centerId || 'UNKNOWN',
        resolvedCenterName: matchedCenter?.name || sess.centerName || 'غير محدد',
      };
    })
    .filter((row) => {
      if (filter?.centerId && filter.centerId !== 'all' && row.resolvedCenterId !== filter.centerId) {
        return false;
      }
      if (filter?.status && filter.status !== 'all' && row.status !== filter.status) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const branchCmp = a.resolvedCenterName.localeCompare(b.resolvedCenterName, 'ar');
      if (branchCmp !== 0) return branchCmp;
      return (b.date || '').localeCompare(a.date || '');
    });
}
