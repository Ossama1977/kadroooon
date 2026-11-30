// NEW ADDITION - لا تمسح القديم
// Additive Database Schema & Safe Local/Cloud Migration Definitions for `sessions` and `specialist_status`
import {
  Center,
  SpecialistSession,
  SpecialistStatusRecord,
  Staff,
} from '../types';
import {
  getSpecialistStatusCode,
  normalizeSpecialistStatusValue,
} from '../utils/specialistStatuses';

export const KADROOOON_STORAGE_KEYS = {
  SESSIONS: 'sanad_sessions_v1',
  SPECIALIST_STATUSES: 'kadroooon_specialist_status_v1',
  SCHEMA_VERSION: 'kadroooon_schema_version_v1',
  // NEW ADDITION - لا تمسح القديم: Case File Storage Keys
  CASES: 'kadroooon_cases_v1',
  CASE_SERVICES: 'kadroooon_case_services_v1',
  CASE_SESSIONS: 'kadroooon_case_sessions_v1',
  CASE_ASSESSMENTS: 'kadroooon_case_assessments_v1',
  CASE_PLANS: 'kadroooon_case_plans_v1',
  CASE_ATTACHMENTS: 'kadroooon_case_attachments_v1',
} as const;

export const KADROOOON_CASE_STORAGE_KEYS = {
  CASES: KADROOOON_STORAGE_KEYS.CASES,
  CASE_SERVICES: KADROOOON_STORAGE_KEYS.CASE_SERVICES,
  CASE_SESSIONS: KADROOOON_STORAGE_KEYS.CASE_SESSIONS,
  CASE_ASSESSMENTS: KADROOOON_STORAGE_KEYS.CASE_ASSESSMENTS,
  CASE_PLANS: KADROOOON_STORAGE_KEYS.CASE_PLANS,
  CASE_ATTACHMENTS: KADROOOON_STORAGE_KEYS.CASE_ATTACHMENTS,
} as const;

export const KADROOOON_FIRESTORE_COLLECTIONS = {
  SESSIONS: 'sessions',
  SPECIALIST_STATUS: 'specialist_status',
  EMPLOYEES: 'employees',
  BRANCHES: 'branches',
  ONLINE_ATTENDANCE_AUDIT_LOGS: 'online_attendance_audit_logs',
  // NEW ADDITION - لا تمسح القديم: Case Profile Collections
  CASES: 'cases',
  CASE_SERVICES: 'case_services',
  CASE_SESSIONS: 'case_sessions',
  CASE_ASSESSMENTS: 'case_assessments',
  CASE_PLANS: 'case_plans',
  CASE_ATTACHMENTS: 'case_attachments',
} as const;

export const KADROOOON_SCHEMA_VERSION = 3;

export interface SchemaMigrationSummary {
  version: number;
  migratedSessionsCount: number;
  migratedStatusesCount: number;
}

/**
 * Non-destructive additive migration:
 * 1. Backfills relational `specialistId`, `centerId`, and `specialistStatus` onto any legacy `sessions` records.
 * 2. Ensures every staff member has an initialized entry in `specialist_status` without removing or overwriting existing fields.
 */
export function runAdditiveSchemaMigration(params: {
  staff: Staff[];
  centers: Center[];
  sessions: SpecialistSession[];
  specialistStatuses: SpecialistStatusRecord[];
}): {
  sessions: SpecialistSession[];
  specialistStatuses: SpecialistStatusRecord[];
  staff: Staff[];
  summary: SchemaMigrationSummary;
} {
  const centerById = new Map(params.centers.map((c) => [c.id, c]));
  const centerByName = new Map(params.centers.map((c) => [c.name.trim(), c]));
  const staffById = new Map(params.staff.map((s) => [s.id, s]));
  const staffByName = new Map(params.staff.map((s) => [s.name.trim(), s]));

  let migratedSessionsCount = 0;
  const migratedSessions = params.sessions.map((sess) => {
    const matchedStaff =
      (sess.specialistId ? staffById.get(sess.specialistId) : undefined) ||
      staffByName.get((sess.specialistName || '').trim());
    const matchedCenter =
      (sess.centerId ? centerById.get(sess.centerId) : undefined) ||
      centerByName.get((sess.centerName || '').trim()) ||
      (matchedStaff ? centerById.get(matchedStaff.centerId) : undefined);

    const nextSpecialistId = sess.specialistId ?? matchedStaff?.id;
    const nextCenterId = sess.centerId ?? matchedCenter?.id;
    const nextSpecialistStatus =
      sess.specialistStatus ??
      (matchedStaff
        ? normalizeSpecialistStatusValue(matchedStaff.specialistStatus, matchedStaff.status)
        : undefined);

    if (
      nextSpecialistId !== sess.specialistId ||
      nextCenterId !== sess.centerId ||
      nextSpecialistStatus !== sess.specialistStatus
    ) {
      migratedSessionsCount += 1;
      return {
        ...sess,
        ...(nextSpecialistId !== undefined ? { specialistId: nextSpecialistId } : {}),
        ...(nextCenterId !== undefined ? { centerId: nextCenterId } : {}),
        ...(nextSpecialistStatus !== undefined ? { specialistStatus: nextSpecialistStatus } : {}),
      };
    }
    return sess;
  });

  const existingStatusMap = new Map<number, SpecialistStatusRecord>();
  params.specialistStatuses.forEach((rec) => {
    if (rec && typeof rec.staffId === 'number') {
      existingStatusMap.set(rec.staffId, rec);
    }
  });

  let migratedStatusesCount = 0;
  const migratedStaff = params.staff.map((s) => {
    const existingRec = existingStatusMap.get(s.id);
    const resolvedStatus = normalizeSpecialistStatusValue(
      s.specialistStatus || existingRec?.status,
      s.status
    );
    const resolvedCode = getSpecialistStatusCode(resolvedStatus);

    if (!existingRec) {
      migratedStatusesCount += 1;
      existingStatusMap.set(s.id, {
        id: `sts_${s.id}`,
        staffId: s.id,
        staffName: s.name,
        centerId: s.centerId,
        centerName: centerById.get(s.centerId)?.name || s.centerId,
        status: resolvedStatus,
        statusCode: resolvedCode,
        notes: s.specialistStatusNotes || '',
        updatedBy: 'تهيئة النظام التلقائية',
        updatedAt: s.specialistStatusUpdatedAt || new Date().toISOString(),
      });
    }

    if (s.specialistStatus !== resolvedStatus || s.specialistStatusCode !== resolvedCode) {
      return {
        ...s,
        specialistStatus: resolvedStatus,
        specialistStatusCode: resolvedCode,
      };
    }
    return s;
  });

  return {
    sessions: migratedSessions,
    specialistStatuses: Array.from(existingStatusMap.values()),
    staff: migratedStaff,
    summary: {
      version: KADROOOON_SCHEMA_VERSION,
      migratedSessionsCount,
      migratedStatusesCount,
    },
  };
}

