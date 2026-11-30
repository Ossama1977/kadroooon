// NEW ADDITION - لا تمسح القديم
// Service-Layer Authorization, Sanitization, Registration & Internal Audit Log for Exclusive Online Attendance

import {
  ONLINE_ATTENDANCE_AUDIT_STORAGE_KEY,
  ONLINE_ATTENDANCE_EXCEPTION,
} from '../config/attendanceExceptions';
import {
  AttendanceRecord,
  OnlineAttendanceAuditLog,
  Staff,
  UserAccount,
} from '../types';

export type AttendanceIdentityCandidate =
  | (Partial<UserAccount> & { branch?: string; branchName?: string; branchId?: string; jobTitle?: string })
  | (Partial<Staff> & {
      role?: string;
      branch?: string;
      branchName?: string;
      branchId?: string;
      staffId?: number;
      authUid?: string;
      isDeveloperAdmin?: boolean;
      isObserver?: boolean;
    })
  | null
  | undefined;

export function normalizeArabicTextStrict(val?: string | null): string {
  return (val || '')
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Normalizes Egyptian mobile numbers to canonical 11-digit form (01xxxxxxxxx).
 * Never accepts partial prefixes like 01069.
 */
export function normalizeEgyptPhoneStrict(raw?: string | null): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 12 && digits.startsWith('20')) {
    return `0${digits.slice(2)}`;
  }
  if (digits.length === 13 && digits.startsWith('020')) {
    return `0${digits.slice(3)}`;
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    return `0${digits}`;
  }
  return digits;
}

function matchesAbadeyaBranch(user: NonNullable<AttendanceIdentityCandidate>): boolean {
  const targetBranchId = ONLINE_ATTENDANCE_EXCEPTION.branchId;
  const targetBranchAr = normalizeArabicTextStrict(ONLINE_ATTENDANCE_EXCEPTION.branch);
  const candidateCenterId = (user.centerId || user.branchId || '').trim().toUpperCase();
  if (candidateCenterId === targetBranchId) {
    return true;
  }
  const branchText = normalizeArabicTextStrict(user.branch || user.branchName || '');
  return Boolean(branchText && branchText.includes(targetBranchAr));
}

function matchesBranchManagerRole(user: NonNullable<AttendanceIdentityCandidate>): boolean {
  const roleRaw = String((user as { role?: unknown }).role || '').trim().toLowerCase();
  const hierarchyRaw = normalizeArabicTextStrict(
    `${user.hierarchy || ''} ${(user as { jobTitle?: string }).jobTitle || ''}`
  );

  if (
    (user as { isObserver?: boolean }).isObserver === true ||
    roleRaw === 'observer' ||
    roleRaw === 'worker' ||
    roleRaw === 'specialist' ||
    roleRaw === 'employee' ||
    roleRaw === 'supervisor'
  ) {
    return false;
  }

  if (
    hierarchyRaw.includes('مشرف عام') ||
    hierarchyRaw.includes('المشرف العام') ||
    hierarchyRaw.includes('متابع') ||
    hierarchyRaw.includes('عامل') ||
    hierarchyRaw.includes('اخصائي')
  ) {
    return false;
  }

  if (
    roleRaw === 'branch_manager' ||
    roleRaw === 'manager' ||
    roleRaw === 'مدير فرع' ||
    roleRaw === 'مدير المركز'
  ) {
    return true;
  }

  // Supports Osama's active app session where LoginPage/App sets role='admin' alongside centerId='ABADEYA-005' and manager hierarchy
  if (
    roleRaw === 'admin' &&
    (Boolean((user as { isDeveloperAdmin?: boolean }).isDeveloperAdmin) ||
      hierarchyRaw.includes('مدير المركز') ||
      hierarchyRaw.includes('مدير فني') ||
      hierarchyRaw.includes('مدير فرع') ||
      hierarchyRaw.includes('مدير عام'))
  ) {
    return true;
  }

  return (
    hierarchyRaw.includes('مدير المركز') ||
    hierarchyRaw.includes('مدير فني') ||
    hierarchyRaw.includes('مدير فرع')
  );
}

/**
 * Strict multi-factor verification:
 * Requires Phone (01069579757) + Branch (الأبعادية / ABADEYA-005) + Role (branch_manager / مدير فرع) TOGETHER.
 * Never grants access on name alone or partial phone prefix.
 */
export function canUseOnlineAttendance(user: AttendanceIdentityCandidate): boolean {
  if (!user || !ONLINE_ATTENDANCE_EXCEPTION.allow_online) return false;
  const normalizedPhone = normalizeEgyptPhoneStrict(user.phone);
  if (normalizedPhone !== ONLINE_ATTENDANCE_EXCEPTION.phone) {
    return false;
  }
  if (!matchesAbadeyaBranch(user)) {
    return false;
  }
  if (!matchesBranchManagerRole(user)) {
    return false;
  }
  return true;
}

/**
 * Checks if a viewer is explicitly authorized to see online/GPS/exception metadata
 * for online attendance records. Supervisors, branch managers, observers, and staff receive false.
 */
export function canViewOnlineAttendanceMeta(
  viewer: AttendanceIdentityCandidate,
  _record?: Partial<AttendanceRecord> | null
): boolean {
  return canUseOnlineAttendance(viewer);
}

export function isOnlineOrExceptionAttendance(
  record: Partial<AttendanceRecord> & Record<string, unknown>
): boolean {
  if (!record) return false;
  if (record.method === 'online') return true;
  if (record.isOnline === true || record.is_online === true) return true;
  if (record.attendanceType === 'online' || record.attendance_type === 'online') return true;
  if (record.isApprovedException === true || record.exceptionFlag === true || record.exception_flag === true) {
    return true;
  }
  if (record.exceptionLabel || record.exceptionApprovedBy || record.approvalRef) {
    return true;
  }
  const notesNorm = normalizeArabicTextStrict(typeof record.notes === 'string' ? record.notes : '');
  if (
    notesNorm.includes('اون لاين') ||
    notesNorm.includes('استثناء معتمد') ||
    notesNorm.includes('مطور النظام') ||
    notesNorm.includes('خارج النطاق')
  ) {
    return true;
  }
  return false;
}

/**
 * Detects whether a record was sanitized into clean "حضور طبيعي" display for an unauthorized viewer.
 */
export function isSanitizedNormalAttendanceDisplay(
  record: Partial<AttendanceRecord> | null | undefined,
  viewer?: AttendanceIdentityCandidate
): boolean {
  if (!record) return false;
  if (viewer && canViewOnlineAttendanceMeta(viewer, record)) return false;
  return (
    record.distanceMeters === undefined &&
    record.lat === undefined &&
    record.lng === undefined &&
    !record.isApprovedException &&
    !record.isOnline &&
    record.notes === 'حضور طبيعي'
  );
}

/**
 * Service-Layer Sanitization (Backend/Service Layer):
 * Strips ALL sensitive fields (method='online', isOnline, attendanceType, exceptionFlag,
 * gps, lat, lng, distanceMeters, exceptionLabel, deviceId, deviceType, source, etc.)
 * BEFORE returning records to any unauthorized caller (including Supervisors & Employees).
 */
export function sanitizeAttendanceRecord(
  record: AttendanceRecord,
  viewer?: AttendanceIdentityCandidate
): AttendanceRecord {
  if (!record) return record;
  if (canViewOnlineAttendanceMeta(viewer, record)) {
    return record;
  }
  if (!isOnlineOrExceptionAttendance(record as AttendanceRecord & Record<string, unknown>)) {
    return record;
  }

  const sanitized: AttendanceRecord = {
    id: record.id,
    name: record.name,
    ...(record.staffId !== undefined ? { staffId: record.staffId } : {}),
    centerId: record.centerId,
    type: record.type,
    time: record.time,
    ...(record.timeWithSeconds !== undefined ? { timeWithSeconds: record.timeWithSeconds } : {}),
    date: record.date,
    delay: record.delay,
    method: 'gps',
    isWithinGps: true,
    locationVerified: true,
    ...(record.faceVerified !== undefined ? { faceVerified: record.faceVerified } : {}),
    managerApprovalStatus: 'approved',
    ...(record.photoDataUrl ? { photoDataUrl: record.photoDataUrl } : {}),
    ...(record.idempotencyKey ? { idempotencyKey: record.idempotencyKey } : {}),
    ...(record.syncedToCloud !== undefined ? { syncedToCloud: record.syncedToCloud } : {}),
    notes: 'حضور طبيعي',
    ...(record.employeeId !== undefined ? { employeeId: record.employeeId } : {}),
    ...(record.branchId !== undefined ? { branchId: record.branchId } : {}),
    ...(record.checkIn !== undefined ? { checkIn: record.checkIn } : {}),
    ...(record.checkOut !== undefined ? { checkOut: record.checkOut } : {}),
    ...(record.sessionsToday !== undefined ? { sessionsToday: record.sessionsToday } : {}),
    ...(record.isFirstTimeTest !== undefined ? { isFirstTimeTest: record.isFirstTimeTest } : {}),
    ...(record.testLabel !== undefined ? { testLabel: record.testLabel } : {}),
    ...(record.testApprovedByManager !== undefined ? { testApprovedByManager: record.testApprovedByManager } : {}),
    ...(record.testApprovedBy !== undefined ? { testApprovedBy: record.testApprovedBy } : {}),
  };

  return sanitized;
}

/**
 * Alias matching the requested `sanitizeAttendance(record, viewer)` helper name,
 * supporting both single `AttendanceRecord` and generic raw record objects.
 */
export function sanitizeAttendance<T extends Record<string, unknown>>(
  record: T,
  viewer?: AttendanceIdentityCandidate
): T {
  if (!record || typeof record !== 'object') return record;
  if (canViewOnlineAttendanceMeta(viewer, record as Partial<AttendanceRecord>)) {
    return record;
  }
  if (
    'id' in record &&
    'name' in record &&
    'centerId' in record &&
    'type' in record &&
    'time' in record &&
    'date' in record
  ) {
    return sanitizeAttendanceRecord(record as unknown as AttendanceRecord, viewer) as unknown as T;
  }

  const clone: Record<string, unknown> = { ...record };
  const sensitiveKeys = [
    'attendance_type',
    'attendanceType',
    'is_online',
    'isOnline',
    'gps',
    'lat',
    'lng',
    'distanceMeters',
    'exception_flag',
    'exceptionFlag',
    'isApprovedException',
    'exceptionLabel',
    'exceptionApprovedBy',
    'approvalRef',
    'isDeveloperOnline',
    'label',
    'visibleToSupervisors',
    'locationLabel',
    'source',
    'device',
    'deviceId',
    'deviceType',
    'qrToken',
  ];
  sensitiveKeys.forEach((k) => {
    delete clone[k];
  });
  clone.method = 'gps';
  clone.isWithinGps = true;
  clone.locationVerified = true;
  clone.notes = 'حضور طبيعي';
  return clone as T;
}

export function sanitizeAttendanceList(
  records: AttendanceRecord[],
  viewer?: AttendanceIdentityCandidate
): AttendanceRecord[] {
  if (!Array.isArray(records)) return [];
  if (canViewOnlineAttendanceMeta(viewer)) return records;
  return records.map((rec) => sanitizeAttendanceRecord(rec, viewer));
}

export interface RegisterOnlineAttendanceMeta {
  punchType?: 'حضور' | 'انصراف';
  centerId?: string;
  staffId?: number;
  lat?: number;
  lng?: number;
  distanceMeters?: number;
  deviceId?: string;
  deviceType?: string;
  sessionsToday?: number;
  delay?: number;
  notes?: string;
  now?: Date;
}

export function appendLocalOnlineAttendanceAuditLog(entry: OnlineAttendanceAuditLog): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(ONLINE_ATTENDANCE_AUDIT_STORAGE_KEY);
    const existing: OnlineAttendanceAuditLog[] = raw ? JSON.parse(raw) : [];
    const next = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, 200);
    localStorage.setItem(ONLINE_ATTENDANCE_AUDIT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/**
 * Registers an exclusive Online Attendance record ONLY after verifying identity via
 * canUseOnlineAttendance(user) (Phone + Role + Branch).
 * Emits both the attendance payload and a non-UI-exposed internal Audit Log entry.
 */
export function registerOnlineAttendance(
  user: AttendanceIdentityCandidate,
  meta: RegisterOnlineAttendanceMeta = {}
): {
  recordData: Omit<AttendanceRecord, 'id'>;
  auditEntry: OnlineAttendanceAuditLog;
} {
  if (!canUseOnlineAttendance(user)) {
    throw new Error(
      'UNAUTHORIZED_ONLINE_ATTENDANCE: غير مصرح بتسجيل الحضور أون لاين إلا لمدير فرع الأبعادية المعتمد فقط.'
    );
  }

  const now = meta.now || new Date();
  const punchType: 'حضور' | 'انصراف' = meta.punchType === 'انصراف' ? 'انصراف' : 'حضور';
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toLocaleTimeString('ar-EG', {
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
  const branchId = meta.centerId || user?.centerId || ONLINE_ATTENDANCE_EXCEPTION.branchId;
  const resolvedStaffId =
    meta.staffId ??
    (user as { staffId?: number; id?: number } | null | undefined)?.staffId ??
    (user as { id?: number } | null | undefined)?.id;
  const resolvedName = user?.name || ONLINE_ATTENDANCE_EXCEPTION.name;
  const normalizedPhone = normalizeEgyptPhoneStrict(user?.phone);
  const resolvedAuthUid = (user as { authUid?: string } | null | undefined)?.authUid;

  const recordData: Omit<AttendanceRecord, 'id'> = {
    name: resolvedName,
    ...(resolvedStaffId !== undefined ? { staffId: resolvedStaffId, employeeId: resolvedStaffId } : {}),
    centerId: branchId,
    branchId,
    type: punchType,
    time: timeStr,
    timeWithSeconds,
    ...(punchType === 'حضور' ? { checkIn: timeWithSeconds } : { checkOut: timeWithSeconds }),
    ...(punchType === 'انصراف' && typeof meta.sessionsToday === 'number'
      ? { sessionsToday: Math.max(0, Math.floor(meta.sessionsToday)) }
      : {}),
    date: dateStr,
    delay: Number(meta.delay) || 0,
    method: 'online',
    isOnline: true,
    attendanceType: 'online',
    exceptionFlag: true,
    source: 'online_exception_portal',
    ...(meta.lat !== undefined ? { lat: meta.lat } : {}),
    ...(meta.lng !== undefined ? { lng: meta.lng } : {}),
    ...(meta.distanceMeters !== undefined ? { distanceMeters: meta.distanceMeters } : {}),
    isWithinGps: true,
    locationVerified: true,
    isApprovedException: true,
    exceptionLabel: 'حضور أون لاين',
    deviceId: meta.deviceId,
    deviceType: meta.deviceType,
    managerApprovalStatus: 'approved',
    notes: meta.notes?.trim() || 'حضور أون لاين',
  };

  const auditEntry: OnlineAttendanceAuditLog = {
    id: `AUD_ONL_${now.getTime()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    action: 'ONLINE_ATTENDANCE_REGISTERED',
    userId: String(resolvedStaffId || resolvedAuthUid || normalizedPhone),
    userName: resolvedName,
    userPhone: normalizedPhone,
    branchId,
    branchName: ONLINE_ATTENDANCE_EXCEPTION.branch,
    role: ONLINE_ATTENDANCE_EXCEPTION.role,
    punchType,
    date: dateStr,
    time: timeWithSeconds,
    timestamp: now.toISOString(),
    ...(meta.lat !== undefined ? { lat: meta.lat } : {}),
    ...(meta.lng !== undefined ? { lng: meta.lng } : {}),
    ...(meta.distanceMeters !== undefined ? { distanceMeters: meta.distanceMeters } : {}),
    ...(meta.deviceId ? { deviceId: meta.deviceId } : {}),
    ...(meta.deviceType ? { deviceType: meta.deviceType } : {}),
  };

  appendLocalOnlineAttendanceAuditLog(auditEntry);

  return { recordData, auditEntry };
}
