import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  serverTimestamp,
  writeBatch,
  getDocs,
  query,
  where,
  limit,
  startAfter,
  orderBy,
  onSnapshot,
  QueryDocumentSnapshot,
  DocumentData,
} from 'firebase/firestore';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
} from 'firebase/auth';
import {
  ref,
  uploadString,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import {
  db,
  auth,
  storage,
  googleProvider,
  getSecondaryAuth,
  ensureSparkAnonymousAuth,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import { compressImageToWebPUnder200KB } from './geo';
import {
  Center,
  Staff,
  AttendanceRecord,
  PermissionRequest,
  BackupEntry,
  SmartNotification,
  QrSessionRecord,
  ArchivedReport,
  GeneratedAppLink,
  FirebaseStorageStats,
  SpecialistSession,
  NewDesignConfig,
  FieldVisitRecord,
  StaffTransferRecord,
  ExceptionalAttendanceRecord,
  AppLayerFlags,
  InternalUserRecord,
  ThemeConfig,
  SpecialistStatusRecord,
  SpecialistStatusValue,
  SpecialistStatusCode,
  OnlineAttendanceAuditLog,
  CaseFileRecord,
  CaseServiceRecord,
  CaseSessionRecord,
  CaseAssessmentRecord,
  CasePlanRecord,
  CaseAttachmentRecord,
  CaseScheduleSlot,
  CaseAssessmentDomainScore,
  CaseCustomFieldItem,
  CasePlanGoalItem,
} from '../types';
import { normalizeStaffNationalId } from './privacy';
import { getScopedThemeStorageKeys, normalizeInternalUsername, verifyInternalPassword } from './internalAuth';
import { getSpecialistStatusCode, normalizeSpecialistStatusValue } from './specialistStatuses';
import { ONLINE_ATTENDANCE_AUDIT_COLLECTION } from '../config/attendanceExceptions';
import {
  AttendanceIdentityCandidate,
  canUseOnlineAttendance,
  canViewOnlineAttendanceMeta,
  isOnlineOrExceptionAttendance,
  sanitizeAttendanceList,
} from './onlineAttendanceService';

const OFFLINE_QUEUE_KEY = 'sanad_offline_attendance_queue_v1';
const FREE_PLAN_QUOTA_BYTES = 1024 * 1024 * 1024; // 1 GB Free Plan
const SPARK_USAGE_KEY = 'kadroooon_spark_daily_usage_v1';
const SPARK_CACHE_META_KEY = 'kadroooon_spark_cache_meta_v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours local cache for branches & employees

export interface SparkDailyUsage {
  date: string;
  reads: number;
  writes: number;
  dailyReadLimit: number;
  dailyWriteLimit: number;
}

export function getSparkDailyUsage(): SparkDailyUsage {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = JSON.parse(localStorage.getItem(SPARK_USAGE_KEY) || '{}');
    if (raw.date === today) {
      return {
        date: today,
        reads: Number(raw.reads) || 0,
        writes: Number(raw.writes) || 0,
        dailyReadLimit: 50000,
        dailyWriteLimit: 20000,
      };
    }
  } catch {
    // Fallback
  }
  return {
    date: today,
    reads: 0,
    writes: 0,
    dailyReadLimit: 50000,
    dailyWriteLimit: 20000,
  };
}

export function incrementSparkReads(count: number): SparkDailyUsage {
  const current = getSparkDailyUsage();
  const next: SparkDailyUsage = {
    ...current,
    reads: current.reads + Math.max(0, count),
  };
  try {
    localStorage.setItem(
      SPARK_USAGE_KEY,
      JSON.stringify({ date: next.date, reads: next.reads, writes: next.writes })
    );
  } catch {
    // Ignore
  }
  return next;
}

export function incrementSparkWrites(count: number): SparkDailyUsage {
  const current = getSparkDailyUsage();
  const next: SparkDailyUsage = {
    ...current,
    writes: current.writes + Math.max(0, count),
  };
  try {
    localStorage.setItem(
      SPARK_USAGE_KEY,
      JSON.stringify({ date: next.date, reads: next.reads, writes: next.writes })
    );
  } catch {
    // Ignore
  }
  return next;
}

interface SparkCacheMeta {
  branchesSyncedAt?: number;
  employeesSyncedAt?: number;
  attendanceSyncedAt?: number;
  leavesSyncedAt?: number;
  appLinksSyncedAt?: number;
}

function getSparkCacheMeta(): SparkCacheMeta {
  try {
    return JSON.parse(localStorage.getItem(SPARK_CACHE_META_KEY) || '{}');
  } catch {
    return {};
  }
}

export function markCollectionCacheSynced(
  col: 'branches' | 'employees' | 'attendance' | 'leaves' | 'appLinks'
): void {
  const meta = getSparkCacheMeta();
  const key = `${col}SyncedAt` as keyof SparkCacheMeta;
  meta[key] = Date.now();
  try {
    localStorage.setItem(SPARK_CACHE_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore
  }
}

export function invalidateSparkCache(
  col?: 'branches' | 'employees' | 'attendance' | 'leaves' | 'appLinks'
): void {
  if (!col) {
    localStorage.removeItem(SPARK_CACHE_META_KEY);
    return;
  }
  const meta = getSparkCacheMeta();
  const key = `${col}SyncedAt` as keyof SparkCacheMeta;
  delete meta[key];
  try {
    localStorage.setItem(SPARK_CACHE_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore
  }
}

export function isCollectionCacheFresh(
  col: 'branches' | 'employees',
  hasLocalItems: boolean
): boolean {
  if (!hasLocalItems) return false;
  const meta = getSparkCacheMeta();
  const ts = col === 'branches' ? meta.branchesSyncedAt : meta.employeesSyncedAt;
  if (!ts) return false;
  return Date.now() - ts < CACHE_TTL_MS;
}

// Tracks document paths confirmed to exist remotely so updates never overwrite immutable createdAt/ownerId
const knownRemoteDocPaths = new Set<string>();

export function markRemoteDocKnown(collectionName: string, docId: string): void {
  knownRemoteDocPaths.add(`${collectionName}/${docId}`);
}

export function isRemoteDocKnown(collectionName: string, docId: string): boolean {
  return knownRemoteDocPaths.has(`${collectionName}/${docId}`);
}

export function getOfflineQueue(): AttendanceRecord[] {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function enqueueOfflineAttendance(record: AttendanceRecord): AttendanceRecord[] {
  const queue = getOfflineQueue();
  const key =
    record.idempotencyKey ||
    `${record.name}_${record.type}_${record.date}_${record.time}`;
  const exists = queue.some(
    (q) => (q.idempotencyKey || `${q.name}_${q.type}_${q.date}_${q.time}`) === key
  );
  if (!exists) {
    queue.push({ ...record, idempotencyKey: key, syncedToCloud: false });
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  }
  return queue;
}

export function clearOfflineQueue(): void {
  localStorage.removeItem(OFFLINE_QUEUE_KEY);
}

/**
 * Generates a valid deterministic Firebase Auth email for a staff member when none is explicitly entered.
 */
export function buildDefaultEmployeeEmail(phone: string, staffId?: number): string {
  const cleanPhone = (phone || '').replace(/\D/g, '');
  if (cleanPhone.length >= 6) {
    return `kdr.${cleanPhone}@kadroooon.app`;
  }
  return `kdr.emp${staffId || Date.now()}@kadroooon.app`;
}

/**
 * Normalizes initial password to satisfy Firebase Auth's 6-char minimum (uses employee mobile number).
 */
export function buildInitialEmployeePassword(rawPassword: string): string {
  const trimmed = (rawPassword || '').trim();
  if (trimmed.length >= 6) return trimmed;
  return trimmed.padEnd(6, '0');
}

/**
 * Estimates real storage usage across collections and embedded media against the 1 GB Free Plan quota
 */
export function computeFirebaseStorageStats(params: {
  centers: Center[];
  staff: Staff[];
  attendance: AttendanceRecord[];
  backups: BackupEntry[];
  notifications: SmartNotification[];
  reports: ArchivedReport[];
  qrSessions: QrSessionRecord[];
  appLinks: GeneratedAppLink[];
  extraMediaBytes?: number;
}): FirebaseStorageStats {
  const enc = new TextEncoder();
  const byteSize = (obj: unknown) => enc.encode(JSON.stringify(obj)).length;

  let photosBytes = params.extraMediaBytes || 0;
  params.staff.forEach((s) => {
    if (s.photoUrl) photosBytes += enc.encode(s.photoUrl).length;
  });
  params.attendance.forEach((a) => {
    if (a.photoDataUrl) photosBytes += enc.encode(a.photoDataUrl).length;
  });

  const recordsBytes =
    byteSize(params.attendance) -
    params.attendance.reduce(
      (acc, a) => acc + (a.photoDataUrl ? enc.encode(a.photoDataUrl).length : 0),
      0
    ) +
    byteSize(params.staff) +
    byteSize(params.centers);

  const backupsBytes = byteSize(params.backups) + byteSize(params.reports);
  const otherBytes =
    byteSize(params.notifications) +
    byteSize(params.qrSessions) +
    byteSize(params.appLinks);

  const usedBytes = Math.max(1024, photosBytes + recordsBytes + backupsBytes + otherBytes);
  const usedGB = Number((usedBytes / FREE_PLAN_QUOTA_BYTES).toFixed(4));
  const percent = Math.min(100, Number(((usedBytes / FREE_PLAN_QUOTA_BYTES) * 100).toFixed(2)));

  return {
    usedBytes,
    quotaBytes: FREE_PLAN_QUOTA_BYTES,
    usedGB,
    percent,
    isWarning80: percent >= 80,
    isCritical95: percent >= 95,
    mediaBlocked: percent >= 95,
    breakdown: {
      photosBytes,
      recordsBytes: Math.max(0, recordsBytes),
      backupsBytes,
      otherBytes,
    },
  };
}

export async function signInWithGoogleFirebase() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error('Google Sign-In failed:', error);
    throw error;
  }
}

export async function signInWithEmailFirebase(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPass = buildInitialEmployeePassword(password);
  const result = await signInWithEmailAndPassword(auth, normalizedEmail, normalizedPass);
  return result.user;
}

export async function registerWithEmailFirebase(
  email: string,
  password: string,
  displayName?: string
) {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPass = buildInitialEmployeePassword(password);
  const result = await createUserWithEmailAndPassword(auth, normalizedEmail, normalizedPass);
  if (displayName && result.user) {
    await updateProfile(result.user, { displayName: displayName.trim() }).catch(() => {});
  }
  return result.user;
}

/**
 * Disabled per Kadroooon internal auth architecture:
 * Employees NEVER register in Firebase Auth so Console Users stays clean.
 * Accounts are managed strictly inside Firestore `users` and `employees` with hashed passwords.
 */
export async function provisionEmployeeAuthAccount(
  staffMember: { name: string; phone: string; email?: string; id?: number },
  customPassword?: string
): Promise<{ email: string; uid?: string; createdInFirebase: boolean; error?: string }> {
  void customPassword;
  const email = (staffMember.email || '').trim().toLowerCase() || buildDefaultEmployeeEmail(staffMember.phone, staffMember.id);
  return { email, createdInFirebase: false };

  /* BACKUP - ORIGINAL CODE
  const password = buildInitialEmployeePassword(customPassword || staffMember.phone || '123456');

  try {
    const secAuth = getSecondaryAuth();
    const cred = await createUserWithEmailAndPassword(secAuth, email, password);
    if (staffMember.name && cred.user) {
      await updateProfile(cred.user, { displayName: staffMember.name }).catch(() => {});
    }
    const uid = cred.user.uid;
    await signOut(secAuth).catch(() => {});
    return { email, uid, createdInFirebase: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('email-already-in-use')) {
      return { email, createdInFirebase: false };
    }
    return { email, createdInFirebase: false, error: msg };
  }
  */
}

export async function signOutFirebase() {
  await signOut(auth);
}

/**
 * Deletes an old image from Firebase Storage when an employee photo or ID card is replaced.
 */
export async function deleteOldStorageImage(oldUrl?: string): Promise<void> {
  if (!oldUrl) return;
  const trimmed = oldUrl.trim();
  if (
    !trimmed.includes('firebasestorage.googleapis.com') &&
    !trimmed.includes('storage.googleapis.com') &&
    !trimmed.startsWith('gs://')
  ) {
    return;
  }
  try {
    const oldRef = ref(storage, trimmed);
    await deleteObject(oldRef);
  } catch {
    // Ignore if already deleted or blocked by permissions
  }
}

/**
 * Compresses any staff image to WebP (< 200KB, max 500x500), uploads to Firebase Storage,
 * and deletes the previous Storage image if replaced.
 */
export async function uploadStaffImageToStorage(
  staffKey: string | number,
  kind: 'avatar' | 'id_card' | 'attachment',
  source: string | File,
  previousUrl?: string
): Promise<string> {
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  const rawDataUrl =
    typeof source === 'string'
      ? source
      : await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(source);
        });

  if (!rawDataUrl) return '';
  if (!rawDataUrl.startsWith('data:')) return rawDataUrl;

  const compressedWebP = await compressImageToWebPUnder200KB(rawDataUrl, 500, 200 * 1024);

  if (!isOnline) return compressedWebP;

  try {
    const isWebP = compressedWebP.startsWith('data:image/webp');
    const ext = isWebP ? 'webp' : 'jpg';
    const contentType = isWebP ? 'image/webp' : 'image/jpeg';
    const storageRef = ref(storage, `kadroooon/staff/${staffKey}/${kind}_${Date.now()}.${ext}`);
    await uploadString(storageRef, compressedWebP, 'data_url', { contentType });
    const downloadUrl = await getDownloadURL(storageRef);

    if (previousUrl && previousUrl !== downloadUrl) {
      await deleteOldStorageImage(previousUrl);
    }
    return downloadUrl;
  } catch {
    return compressedWebP;
  }
}

function mapBranchToFirestoreMutable(c: Center) {
  const safeId = c.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return {
    id: safeId,
    name: (c.name || 'مركز تأهيل').slice(0, 120),
    city: (c.city || 'البحيرة').slice(0, 100),
    managerName: (c.managerName || '').slice(0, 120),
    managerPhone: (c.managerPhone || c.phone || '').slice(0, 30),
    whatsapp: (c.whatsapp || c.phone || '').slice(0, 30),
    address: (c.address || '').slice(0, 250),
    phone: (c.phone || '').slice(0, 30),
    lat: Number(c.lat) || 31.036,
    lng: Number(c.lng) || 30.423,
    radiusMeters: Number(c.radiusMeters) || 200,
    workStartTime: (c.workStartTime || '08:00').slice(0, 10),
    workEndTime: (c.workEndTime || '14:00').slice(0, 10),
    logoUrl: (c.logoUrl || '').slice(0, 500),
    isSuspended: Boolean(c.isSuspended),
    updatedAt: serverTimestamp(),
  };
}

function mapEmployeeToFirestoreMutable(s: Staff) {
  const nidSafe = normalizeStaffNationalId(
    s.nationalId,
    s.nationalIdEncrypted,
    s.nationalIdLast4
  );
  return {
    id: Number(s.id),
    code: (s.code || '').slice(0, 40),
    name: (s.name || '').slice(0, 120),
    phone: (s.phone && s.phone.trim().length >= 5 ? s.phone.trim() : 'غير مسجل').slice(0, 30),
    whatsapp: (s.whatsapp || s.phone || '').slice(0, 30),
    email: (s.email || buildDefaultEmployeeEmail(s.phone, s.id)).slice(0, 150),
    authUid: (s.authUid || '').slice(0, 128),
    hierarchy: (s.hierarchy || 'أخصائي').slice(0, 50),
    jobTitle: (s.jobTitle || s.hierarchy || '').slice(0, 80),
    spec: (s.spec || '').slice(0, 200),
    centerId: (s.centerId || 'ABADEYA-005').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
    shift: (s.shift || '').slice(0, 100),
    salary: Number(s.salary) || 0,
    nationalId: (nidSafe.nationalId || '').slice(0, 30),
    nationalIdEncrypted: (nidSafe.nationalIdEncrypted || '').slice(0, 200),
    nationalIdLast4: (nidSafe.nationalIdLast4 || '').slice(0, 8),
    bankAccountNumber: (s.bankAccountNumber || '').slice(0, 60),
    birthDate: (s.birthDate || '').slice(0, 20),
    city: (s.city || '').slice(0, 80),
    governorate: (s.governorate || 'البحيرة').slice(0, 60),
    address: (s.address || '').slice(0, 250),
    qualification: (s.qualification || '').slice(0, 150),
    experience: (s.experience || '').slice(0, 500),
    certificates: (s.certificates || '').slice(0, 500),
    status: (s.status || 'نشط').slice(0, 30),
    hireDate: (s.hireDate || '').slice(0, 30),
    boundDeviceId: (s.boundDeviceId || '').slice(0, 120),
    photoUrl: (s.photoUrl || '').slice(0, 45000),
    idCardPhotoUrl: (s.idCardPhotoUrl || '').slice(0, 45000),
    isArchived: Boolean(s.isArchived),
    archivedAt: (s.archivedAt || '').slice(0, 40),
    archivedBy: (s.archivedBy || '').slice(0, 120),
    archiveReason: (s.archiveReason || '').slice(0, 200),
    managerNotes: (s.managerNotes || '').slice(0, 1000),
    username: (s.username || '').slice(0, 60),
    customPassword: (s.customPassword || '').slice(0, 80),
    passwordHash: (s.passwordHash || '').slice(0, 200),
    warningsJson: s.warnings ? JSON.stringify(s.warnings.slice(0, 40)).slice(0, 7800) : '',
    sharedDeviceBlocked: Boolean(s.sharedDeviceBlocked),
    transferHistoryJson: s.transferHistory ? JSON.stringify(s.transferHistory.slice(0, 25)).slice(0, 3900) : '',
    testStatus: s.testStatus || 'لم يعمل تيست',
    firstTimeTestCompletedAt: (s.firstTimeTestCompletedAt || '').slice(0, 40),
    profileSelfCompleted: Boolean(s.profileSelfCompleted),
    specialistStatus: normalizeSpecialistStatusValue(s.specialistStatus, s.status),
    specialistStatusCode: getSpecialistStatusCode(
      normalizeSpecialistStatusValue(s.specialistStatus, s.status)
    ),
    specialistStatusUpdatedAt: (s.specialistStatusUpdatedAt || '').slice(0, 40),
    specialistStatusNotes: (s.specialistStatusNotes || '').slice(0, 500),
    updatedAt: serverTimestamp(),
  };
}

function mapAttendanceToFirestore(a: AttendanceRecord, uid: string) {
  return {
    id: Number(a.id),
    name: (a.name || '').slice(0, 120),
    staffId: Number(a.staffId) || 0,
    centerId: (a.centerId || 'ABADEYA-005').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
    type: a.type === 'انصراف' ? 'انصراف' : 'حضور',
    time: (a.time || '').slice(0, 40),
    timeWithSeconds: (a.timeWithSeconds || a.time || '').slice(0, 40),
    date: (a.date || '').slice(0, 20),
    delay: Number(a.delay) || 0,
    method: a.method || 'gps',
    distanceMeters: Number(a.distanceMeters) || 0,
    isWithinGps: a.isWithinGps ?? true,
    locationVerified: a.locationVerified ?? true,
    lat: Number(a.lat) || 0,
    lng: Number(a.lng) || 0,
    deviceId: (a.deviceId || '').slice(0, 120),
    deviceType: (a.deviceType || '').slice(0, 80),
    photoDataUrl: (a.photoDataUrl || '').slice(0, 120000),
    faceVerified: Boolean(a.faceVerified),
    managerApprovalStatus: a.managerApprovalStatus || 'approved',
    approvedBy: (a.approvedBy || '').slice(0, 120),
    qrToken: (a.qrToken || '').slice(0, 160),
    notes: (a.notes || '').slice(0, 500),
    // NEW ADDITION - لا تمسح القديم
    employeeId: Number(a.employeeId || a.staffId) || 0,
    branchId: (a.branchId || a.centerId || 'ABADEYA-005').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
    checkIn: (a.checkIn || (a.type === 'حضور' ? a.timeWithSeconds || a.time : '') || '').slice(0, 40),
    checkOut: (a.checkOut || (a.type === 'انصراف' ? a.timeWithSeconds || a.time : '') || '').slice(0, 40),
    sessionsToday: typeof a.sessionsToday === 'number' && Number.isFinite(a.sessionsToday) ? Math.max(0, Math.floor(a.sessionsToday)) : 0,
    isFirstTimeTest: Boolean(a.isFirstTimeTest),
    testLabel: (a.testLabel || '').slice(0, 80),
    testApprovedByManager: Boolean(a.testApprovedByManager),
    testApprovedBy: (a.testApprovedBy || '').slice(0, 120),
    ...(typeof a.isOnline === 'boolean' ? { isOnline: a.isOnline } : {}),
    ...(a.attendanceType ? { attendanceType: a.attendanceType } : {}),
    ...(typeof a.exceptionFlag === 'boolean' ? { exceptionFlag: a.exceptionFlag } : {}),
    ...(typeof a.isApprovedException === 'boolean' ? { isApprovedException: a.isApprovedException } : {}),
    ...(a.exceptionLabel ? { exceptionLabel: a.exceptionLabel.slice(0, 160) } : {}),
    ...(a.source ? { source: a.source.slice(0, 60) } : {}),
    ownerId: uid,
    createdAt: serverTimestamp(),
  };
}

function mapLeaveToFirestoreMutable(p: PermissionRequest) {
  const createdFallback = (p.createdAt || new Date().toISOString().slice(0, 10)).slice(0, 20);
  const safeDate = p.from && p.from.trim().length >= 8 ? p.from.trim().slice(0, 20) : createdFallback.length >= 8 ? createdFallback : new Date().toISOString().slice(0, 10);
  return {
    id: Number(p.id),
    staffId: Number(p.staffId) || 0,
    staffName: (p.staffName || '').slice(0, 120),
    centerId: (p.centerId || 'ABADEYA-005').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
    type: p.type || 'استئذان ساعات',
    date: safeDate,
    endDate: (p.to || '').slice(0, 20),
    from: (p.from || '').slice(0, 40),
    to: (p.to || '').slice(0, 40),
    reason: (p.reason || '').slice(0, 600),
    status: p.status || 'معلق',
    reviewedBy: (p.reviewedBy || '').slice(0, 120),
    clientCreatedAt: (p.createdAt || new Date().toISOString().slice(0, 10)).slice(0, 30),
    updatedAt: serverTimestamp(),
  };
}

/**
 * Syncs core operational collections safely to Firestore adhering to firebase-blueprint.json schema.
 * Executes whenever Firebase Auth has an active user (Google verified OR Email/Password).
 * Uses updateDoc for existing docs (so immutable createdAt/ownerId are never mutated) and setDoc for new docs.
 */
export async function syncSnapshotToFirestore(payload: {
  centers: Center[];
  staff: Staff[];
  attendance: AttendanceRecord[];
  permissions?: PermissionRequest[];
  notifications: SmartNotification[];
  reports: ArchivedReport[];
  backups: BackupEntry[];
  qrSessions: QrSessionRecord[];
  appLinks: GeneratedAppLink[];
}): Promise<{ syncedCount: number }> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const uid = authRes.uid;
  const batch = writeBatch(db);
  const committedPaths: string[] = [];
  let count = 0;

  // 1. Branches
  for (const c of payload.centers.slice(0, 50)) {
    const safeId = c.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const refDoc = doc(db, 'branches', safeId);
    const mutable = mapBranchToFirestoreMutable(c);
    if (isRemoteDocKnown('branches', safeId)) {
      batch.update(refDoc, mutable);
    } else {
      batch.set(refDoc, { ...mutable, ownerId: uid, createdAt: serverTimestamp() });
      committedPaths.push(`branches/${safeId}`);
    }
    count++;
    if (count >= 420) break;
  }

  // 2. Employees
  for (const s of payload.staff.slice(0, 120)) {
    if (count >= 440) break;
    const docId = `emp_${s.id}`;
    const refDoc = doc(db, 'employees', docId);
    const mutable = mapEmployeeToFirestoreMutable(s);
    if (isRemoteDocKnown('employees', docId)) {
      batch.update(refDoc, mutable);
    } else {
      batch.set(refDoc, { ...mutable, ownerId: uid, createdAt: serverTimestamp() });
      committedPaths.push(`employees/${docId}`);
    }
    count++;
  }

  // 3. Attendance (sync unsynced / unknown remote records up to 150)
  for (const a of payload.attendance.slice(-150)) {
    if (count >= 450) break;
    const docId = `att_${a.id}`;
    if (isRemoteDocKnown('attendance', docId)) {
      // Attendance records are immutable except pending approval review (handled via recordCloudSingleAttendance)
      continue;
    }
    const refDoc = doc(db, 'attendance', docId);
    batch.set(refDoc, mapAttendanceToFirestore(a, uid));
    committedPaths.push(`attendance/${docId}`);
    count++;
  }

  // 4. Leaves / Permissions (leaves collection)
  for (const p of (payload.permissions || []).slice(0, 80)) {
    if (count >= 460) break;
    const docId = `leave_${p.id}`;
    const refDoc = doc(db, 'leaves', docId);
    const mutable = mapLeaveToFirestoreMutable(p);
    if (isRemoteDocKnown('leaves', docId)) {
      batch.update(refDoc, mutable);
    } else {
      batch.set(refDoc, { ...mutable, ownerId: uid, createdAt: serverTimestamp() });
      committedPaths.push(`leaves/${docId}`);
    }
    count++;
  }

  // 5. Reports
  for (const r of payload.reports.slice(0, 40)) {
    if (count >= 470) break;
    const safeId = r.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
    if (isRemoteDocKnown('reports', safeId)) continue;
    batch.set(doc(db, 'reports', safeId), {
      id: safeId,
      centerId: r.centerId.slice(0, 64),
      reportDate: r.reportDate.slice(0, 30),
      periodType: r.periodType,
      presentCount: Number(r.presentCount) || 0,
      absentCount: Number(r.absentCount) || 0,
      lateCount: Number(r.lateCount) || 0,
      attendanceRate: Number(r.attendanceRate) || 0,
      summaryText: (r.summaryText || '').slice(0, 4000),
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    committedPaths.push(`reports/${safeId}`);
    count++;
  }

  // 6. QR Codes
  for (const q of payload.qrSessions.slice(0, 30)) {
    if (count >= 478) break;
    const safeId = q.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    if (isRemoteDocKnown('qr_codes', safeId)) continue;
    batch.set(doc(db, 'qr_codes', safeId), {
      id: safeId,
      centerId: q.centerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
      shiftType: q.shiftType,
      token: q.token.slice(0, 200),
      validFrom: q.validFrom.slice(0, 40),
      validUntil: q.validUntil.slice(0, 40),
      isActive: Boolean(q.isActive),
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    committedPaths.push(`qr_codes/${safeId}`);
    count++;
  }

  // 7. Notifications
  for (const n of payload.notifications.slice(0, 50)) {
    if (count >= 485) break;
    const safeId = n.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
    if (isRemoteDocKnown('notifications', safeId)) continue;
    batch.set(doc(db, 'notifications', safeId), {
      id: safeId,
      centerId: (n.centerId || '').slice(0, 64),
      staffName: (n.staffName || '').slice(0, 120),
      category: n.category,
      title: n.title.slice(0, 150),
      message: n.message.slice(0, 600),
      phone: (n.phone || '').slice(0, 30),
      isRead: Boolean(n.isRead),
      isSyncSuccess: Boolean(n.isSyncSuccess),
      syncBadgeText: (n.syncBadgeText || '').slice(0, 60),
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    committedPaths.push(`notifications/${safeId}`);
    count++;
  }

  // 8. Backups
  for (const b of payload.backups.slice(0, 20)) {
    if (count >= 490) break;
    const safeId = b.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
    if (isRemoteDocKnown('backups', safeId)) continue;
    batch.set(doc(db, 'backups', safeId), {
      id: safeId,
      label: b.label.slice(0, 150),
      backupType: b.backupType,
      sizeBytes: Number(b.sizeBytes) || 0,
      countsSummary: (b.countsSummary || '').slice(0, 500),
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    committedPaths.push(`backups/${safeId}`);
    count++;
  }

  // 9. App Links
  for (const l of payload.appLinks.slice(0, 40)) {
    if (count >= 498) break;
    const safeId = l.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
    const linkRef = doc(db, 'app_links', safeId);
    const mutableLink = {
      id: safeId,
      token: l.token.slice(0, 100),
      copyCode: (l.copyCode || '').slice(0, 40),
      employeeId: Number(l.employeeId) || 0,
      employeeName: l.employeeName.slice(0, 120),
      centerId: l.centerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
      roleType: l.roleType,
      phone: (l.phone || '').slice(0, 30),
      whatsapp: (l.whatsapp || '').slice(0, 30),
      username: (l.username || '').slice(0, 60),
      activationCode: (l.activationCode || '').slice(0, 30),
      isActivated: Boolean(l.isActivated),
      activatedAt: (l.activatedAt || '').slice(0, 40),
      activationCodeUsedCount: Number(l.activationCodeUsedCount) || 0,
      boundDeviceId: (l.boundDeviceId || '').slice(0, 120),
      deviceType: (l.deviceType || '').slice(0, 80),
      accountRegistered: Boolean(l.accountRegistered),
      registeredPassword: (l.registeredPassword || '').slice(0, 80),
      unauthorizedAttemptCount: Number(l.unauthorizedAttemptCount) || 0,
      lastUnauthorizedAttemptAt: (l.lastUnauthorizedAttemptAt || '').slice(0, 40),
      lastUnauthorizedDevice: (l.lastUnauthorizedDevice || '').slice(0, 80),
      isActive: Boolean(l.isActive),
      updatedAt: serverTimestamp(),
    };
    if (isRemoteDocKnown('app_links', safeId)) {
      batch.update(linkRef, mutableLink);
    } else {
      batch.set(linkRef, { ...mutableLink, ownerId: uid, createdAt: serverTimestamp() });
      committedPaths.push(`app_links/${safeId}`);
    }
    count++;
  }

  if (count === 0) {
    return { syncedCount: 0 };
  }

  try {
    await batch.commit();
    committedPaths.forEach((p) => knownRemoteDocPaths.add(p));
    incrementSparkWrites(count);
    markCollectionCacheSynced('branches');
    markCollectionCacheSynced('employees');
    return { syncedCount: count };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_sync');
  }
}

export async function fetchOwnedCloudDocs(collectionName: string) {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const uid = authRes.uid;
  try {
    const q = query(collection(db, collectionName), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    incrementSparkReads(Math.max(1, snap.size));
    return snap.docs.map((d) => {
      markRemoteDocKnown(collectionName, d.id);
      return d.data();
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

/**
 * Consolidates multiple attendance writes/updates into a single batched Firestore write
 * to stay well within the Spark Plan 20,000 writes/day limit.
 */
export async function flushBatchedAttendanceWrites(
  records: AttendanceRecord[],
  actorUser?: AttendanceIdentityCandidate
): Promise<number> {
  if (!records.length) return 0;
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const uid = authRes.uid;
  const batch = writeBatch(db);
  const newPaths: string[] = [];
  let ops = 0;

  for (const record of records.slice(0, 450)) {
    if (
      actorUser !== undefined &&
      isOnlineOrExceptionAttendance(record as AttendanceRecord & Record<string, unknown>) &&
      !canUseOnlineAttendance(actorUser)
    ) {
      throw new Error('UNAUTHORIZED_ONLINE_ATTENDANCE: غير مصرح بتسجيل الحضور أون لاين إلا للحساب المعتمد.');
    }
    const docId = `att_${record.id}`;
    const docRef = doc(db, 'attendance', docId);
    if (isRemoteDocKnown('attendance', docId)) {
      batch.update(docRef, {
        managerApprovalStatus: record.managerApprovalStatus || 'approved',
        approvedBy: (record.approvedBy || '').slice(0, 120),
        notes: (record.notes || '').slice(0, 500),
      });
    } else {
      batch.set(docRef, mapAttendanceToFirestore(record, uid));
      newPaths.push(`attendance/${docId}`);
    }
    ops++;
  }

  if (ops === 0) return 0;
  try {
    await batch.commit();
    newPaths.forEach((p) => knownRemoteDocPaths.add(p));
    incrementSparkWrites(ops);
    return ops;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'attendance/batch');
  }
}

export async function recordCloudSingleAttendance(
  record: AttendanceRecord,
  actorUser?: AttendanceIdentityCandidate
) {
  if (
    actorUser !== undefined &&
    isOnlineOrExceptionAttendance(record as AttendanceRecord & Record<string, unknown>) &&
    !canUseOnlineAttendance(actorUser)
  ) {
    throw new Error('UNAUTHORIZED_ONLINE_ATTENDANCE: غير مصرح بتسجيل الحضور أون لاين إلا للحساب المعتمد.');
  }
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const uid = authRes.uid;
  const docId = `att_${record.id}`;
  const docRef = doc(db, 'attendance', docId);
  try {
    if (isRemoteDocKnown('attendance', docId)) {
      await updateDoc(docRef, {
        managerApprovalStatus: record.managerApprovalStatus || 'approved',
        approvedBy: (record.approvedBy || '').slice(0, 120),
        notes: (record.notes || '').slice(0, 500),
        sessionsToday:
          typeof record.sessionsToday === 'number' && Number.isFinite(record.sessionsToday)
            ? Math.max(0, Math.floor(record.sessionsToday))
            : 0,
        testApprovedByManager: Boolean(record.testApprovedByManager),
        testApprovedBy: (record.testApprovedBy || '').slice(0, 120),
      });
    } else {
      await setDoc(docRef, mapAttendanceToFirestore(record, uid));
      markRemoteDocKnown('attendance', docId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `attendance/${docId}`);
  }
}

/**
 * Internal Audit Log writer for exclusive online attendance events.
 * Strictly requires canUseOnlineAttendance when actorUser is provided and is never exposed in regular UI.
 */
export async function saveCloudOnlineAttendanceAuditLog(
  entry: OnlineAttendanceAuditLog,
  actorUser?: AttendanceIdentityCandidate
): Promise<void> {
  if (actorUser !== undefined && !canUseOnlineAttendance(actorUser)) {
    throw new Error('UNAUTHORIZED_ONLINE_ATTENDANCE: غير مصرح بتسجيل سجل المراجعة الأون لاين.');
  }
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return;
  const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  try {
    await setDoc(doc(db, ONLINE_ATTENDANCE_AUDIT_COLLECTION, safeId), {
      id: safeId,
      action: entry.action,
      userId: entry.userId.slice(0, 128),
      userName: entry.userName.slice(0, 120),
      userPhone: entry.userPhone.slice(0, 30),
      branchId: entry.branchId.slice(0, 64),
      branchName: entry.branchName.slice(0, 80),
      role: entry.role.slice(0, 40),
      punchType: entry.punchType,
      date: entry.date.slice(0, 20),
      time: entry.time.slice(0, 40),
      timestamp: entry.timestamp.slice(0, 50),
      ...(typeof entry.lat === 'number' ? { lat: entry.lat } : {}),
      ...(typeof entry.lng === 'number' ? { lng: entry.lng } : {}),
      ...(typeof entry.distanceMeters === 'number' ? { distanceMeters: entry.distanceMeters } : {}),
      ...(entry.deviceId ? { deviceId: entry.deviceId.slice(0, 120) } : {}),
      ...(entry.deviceType ? { deviceType: entry.deviceType.slice(0, 80) } : {}),
      ownerId: authRes.uid,
      createdAt: serverTimestamp(),
    });
    incrementSparkWrites(1);
  } catch {
    // Kept locally in ONLINE_ATTENDANCE_AUDIT_STORAGE_KEY if offline
  }
}

export async function saveCloudSingleBranch(center: Center) {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const uid = authRes.uid;
  const safeId = center.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const docRef = doc(db, 'branches', safeId);
  const mutable = mapBranchToFirestoreMutable(center);
  try {
    if (isRemoteDocKnown('branches', safeId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, { ...mutable, ownerId: uid, createdAt: serverTimestamp() });
      markRemoteDocKnown('branches', safeId);
    }
    incrementSparkWrites(1);
    markCollectionCacheSynced('branches');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `branches/${safeId}`);
  }
}

export async function saveCloudSingleEmployee(staffMember: Staff) {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const uid = authRes.uid;
  const docId = `emp_${staffMember.id}`;
  const docRef = doc(db, 'employees', docId);
  const mutable = mapEmployeeToFirestoreMutable(staffMember);
  try {
    if (isRemoteDocKnown('employees', docId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, { ...mutable, ownerId: uid, createdAt: serverTimestamp() });
      markRemoteDocKnown('employees', docId);
    }
    incrementSparkWrites(1);
    markCollectionCacheSynced('employees');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `employees/${docId}`);
  }
}

export async function saveCloudSingleLeave(leaveReq: PermissionRequest) {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const uid = authRes.uid;
  const docId = `leave_${leaveReq.id}`;
  const docRef = doc(db, 'leaves', docId);
  const mutable = mapLeaveToFirestoreMutable(leaveReq);
  try {
    if (isRemoteDocKnown('leaves', docId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, { ...mutable, ownerId: uid, createdAt: serverTimestamp() });
      markRemoteDocKnown('leaves', docId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaves/${docId}`);
  }
}

export async function saveCloudSingleAppLink(link: GeneratedAppLink) {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const uid = authRes.uid;
  const safeId = link.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const docRef = doc(db, 'app_links', safeId);
  const mutable = {
    id: safeId,
    token: link.token.slice(0, 100),
    copyCode: (link.copyCode || '').slice(0, 40),
    employeeId: Number(link.employeeId) || 0,
    employeeName: link.employeeName.slice(0, 120),
    centerId: link.centerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
    roleType: link.roleType,
    phone: (link.phone || '').slice(0, 30),
    whatsapp: (link.whatsapp || '').slice(0, 30),
    username: (link.username || '').slice(0, 60),
    activationCode: (link.activationCode || '').slice(0, 30),
    isActivated: Boolean(link.isActivated),
    activatedAt: (link.activatedAt || '').slice(0, 40),
    activationCodeUsedCount: Number(link.activationCodeUsedCount) || 0,
    boundDeviceId: (link.boundDeviceId || '').slice(0, 120),
    deviceType: (link.deviceType || '').slice(0, 80),
    accountRegistered: Boolean(link.accountRegistered),
    registeredPassword: (link.registeredPassword || '').slice(0, 80),
    unauthorizedAttemptCount: Number(link.unauthorizedAttemptCount) || 0,
    lastUnauthorizedAttemptAt: (link.lastUnauthorizedAttemptAt || '').slice(0, 40),
    lastUnauthorizedDevice: (link.lastUnauthorizedDevice || '').slice(0, 80),
    profileSetupDone: Boolean(link.profileSetupDone),
    firstTimeTestDone: Boolean(link.firstTimeTestDone),
    isActive: Boolean(link.isActive),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isRemoteDocKnown('app_links', safeId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, { ...mutable, ownerId: uid, createdAt: serverTimestamp() });
      markRemoteDocKnown('app_links', safeId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `app_links/${safeId}`);
  }
}

// NEW ADDITION - لا تمسح القديم: Direct Firestore single notification writer for instant Manager/Admin sync alerts
export async function saveCloudSingleNotification(notif: SmartNotification): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const safeId = notif.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const docRef = doc(db, 'notifications', safeId);
  try {
    await setDoc(docRef, {
      id: safeId,
      centerId: (notif.centerId || '').slice(0, 64),
      staffName: (notif.staffName || '').slice(0, 120),
      category: notif.category,
      title: notif.title.slice(0, 150),
      message: notif.message.slice(0, 600),
      phone: (notif.phone || '').slice(0, 30),
      isRead: Boolean(notif.isRead),
      isSyncSuccess: Boolean(notif.isSyncSuccess),
      syncBadgeText: (notif.syncBadgeText || '').slice(0, 60),
      clientCreatedAt: (notif.createdAt || new Date().toISOString()).slice(0, 40),
      ownerId: authRes.uid,
      createdAt: serverTimestamp(),
    });
    markRemoteDocKnown('notifications', safeId);
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `notifications/${safeId}`);
  }
}

// NEW ADDITION - لا تمسح القديم
// Reports unauthorized attempt to open an already-bound copy on another device straight to Developer's سجل النسخ
export async function reportUnauthorizedCopyAttemptCloud(
  link: GeneratedAppLink,
  attemptedDeviceLabel: string
): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return;
  const nowIso = new Date().toISOString();
  const safeId = link.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const nextCount = (Number(link.unauthorizedAttemptCount) || 0) + 1;
  const safeDevice = (attemptedDeviceLabel || 'جهاز غير معروف').slice(0, 80);

  try {
    await updateDoc(doc(db, 'app_links', safeId), {
      unauthorizedAttemptCount: nextCount,
      lastUnauthorizedAttemptAt: nowIso.slice(0, 40),
      lastUnauthorizedDevice: safeDevice,
      updatedAt: serverTimestamp(),
    });
    incrementSparkWrites(1);
  } catch {
    // Ignore rule/offline edge error cleanly without breaking lock screen
  }

  try {
    const notifId = `DEV_ALERT_${Date.now()}`;
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      centerId: link.centerId.slice(0, 64),
      staffName: link.employeeName.slice(0, 120),
      category: 'device_alert',
      title: '🚨 تنبيه: محاولة فتح نسخة من جهاز آخر',
      message: `تم حظر فتح نسخة (${link.employeeName}) على جهاز (${safeDevice}) لأنها مسجلة على جهاز آخر.`,
      phone: (link.phone || '').slice(0, 30),
      isRead: false,
      ownerId: authRes.uid,
      createdAt: serverTimestamp(),
    });
    incrementSparkWrites(1);
  } catch {
    // Ignore notification write errors if offline
  }
}

function mapBranchDoc(d: Record<string, unknown>): Center {
  return {
    id: String(d.id || ''),
    name: String(d.name || ''),
    city: String(d.city || ''),
    managerName: d.managerName ? String(d.managerName) : undefined,
    managerPhone: d.managerPhone ? String(d.managerPhone) : undefined,
    whatsapp: d.whatsapp ? String(d.whatsapp) : undefined,
    address: d.address ? String(d.address) : undefined,
    phone: d.phone ? String(d.phone) : undefined,
    lat: Number(d.lat) || 31.036,
    lng: Number(d.lng) || 30.423,
    radiusMeters: Number(d.radiusMeters) || 200,
    workStartTime: d.workStartTime ? String(d.workStartTime) : undefined,
    workEndTime: d.workEndTime ? String(d.workEndTime) : undefined,
    logoUrl: d.logoUrl ? String(d.logoUrl) : undefined,
    isSuspended: Boolean(d.isSuspended),
  };
}

export function mapEmployeeDoc(d: Record<string, unknown>): Staff {
  return {
    id: Number(d.id) || Date.now(),
    code: d.code ? String(d.code) : undefined,
    name: String(d.name || ''),
    phone: String(d.phone || ''),
    whatsapp: d.whatsapp ? String(d.whatsapp) : undefined,
    email: d.email ? String(d.email) : undefined,
    authUid: d.authUid ? String(d.authUid) : undefined,
    hierarchy: String(d.hierarchy || 'أخصائي'),
    jobTitle: d.jobTitle ? String(d.jobTitle) : undefined,
    spec: String(d.spec || ''),
    centerId: String(d.centerId || 'ABADEYA-005'),
    shift: d.shift ? String(d.shift) : undefined,
    salary: typeof d.salary === 'number' ? d.salary : undefined,
    nationalId: d.nationalId ? String(d.nationalId) : undefined,
    nationalIdEncrypted: d.nationalIdEncrypted ? String(d.nationalIdEncrypted) : undefined,
    nationalIdLast4: d.nationalIdLast4 ? String(d.nationalIdLast4) : undefined,
    bankAccountNumber: d.bankAccountNumber ? String(d.bankAccountNumber) : undefined,
    birthDate: d.birthDate ? String(d.birthDate) : undefined,
    city: d.city ? String(d.city) : undefined,
    governorate: d.governorate ? String(d.governorate) : undefined,
    address: d.address ? String(d.address) : undefined,
    qualification: d.qualification ? String(d.qualification) : undefined,
    experience: d.experience ? String(d.experience) : undefined,
    certificates: d.certificates ? String(d.certificates) : undefined,
    status: (d.status as Staff['status']) || 'نشط',
    hireDate: d.hireDate ? String(d.hireDate) : undefined,
    boundDeviceId: d.boundDeviceId ? String(d.boundDeviceId) : undefined,
    photoUrl: d.photoUrl ? String(d.photoUrl) : undefined,
    idCardPhotoUrl: d.idCardPhotoUrl ? String(d.idCardPhotoUrl) : undefined,
    isArchived: Boolean(d.isArchived),
    archivedAt: d.archivedAt ? String(d.archivedAt) : undefined,
    archivedBy: d.archivedBy ? String(d.archivedBy) : undefined,
    archiveReason: d.archiveReason ? String(d.archiveReason) : undefined,
    managerNotes: d.managerNotes ? String(d.managerNotes) : undefined,
    username: d.username ? String(d.username) : undefined,
    customPassword: d.customPassword ? String(d.customPassword) : undefined,
    passwordHash: d.passwordHash ? String(d.passwordHash) : undefined,
    warnings: (() => {
      if (!d.warningsJson || typeof d.warningsJson !== 'string') return undefined;
      try {
        const parsed = JSON.parse(d.warningsJson);
        return Array.isArray(parsed) ? parsed : undefined;
      } catch {
        return undefined;
      }
    })(),
    sharedDeviceBlocked: Boolean(d.sharedDeviceBlocked),
    transferHistory: (() => {
      if (!d.transferHistoryJson || typeof d.transferHistoryJson !== 'string') return undefined;
      try {
        const parsed = JSON.parse(d.transferHistoryJson);
        return Array.isArray(parsed) ? parsed : undefined;
      } catch {
        return undefined;
      }
    })(),
    testStatus: (d.testStatus as Staff['testStatus']) || undefined,
    firstTimeTestCompletedAt: d.firstTimeTestCompletedAt ? String(d.firstTimeTestCompletedAt) : undefined,
    profileSelfCompleted: typeof d.profileSelfCompleted === 'boolean' ? d.profileSelfCompleted : undefined,
    specialistStatus: d.specialistStatus
      ? (String(d.specialistStatus) as SpecialistStatusValue)
      : undefined,
    specialistStatusCode: d.specialistStatusCode
      ? (String(d.specialistStatusCode) as SpecialistStatusCode)
      : undefined,
    specialistStatusUpdatedAt: d.specialistStatusUpdatedAt
      ? String(d.specialistStatusUpdatedAt)
      : undefined,
    specialistStatusNotes: d.specialistStatusNotes
      ? String(d.specialistStatusNotes)
      : undefined,
  };
}

function mapAttendanceDoc(d: Record<string, unknown>): AttendanceRecord {
  return {
    id: Number(d.id) || Date.now(),
    name: String(d.name || ''),
    staffId: typeof d.staffId === 'number' ? d.staffId : undefined,
    centerId: String(d.centerId || 'ABADEYA-005'),
    type: d.type === 'انصراف' ? 'انصراف' : 'حضور',
    time: String(d.time || ''),
    timeWithSeconds: d.timeWithSeconds ? String(d.timeWithSeconds) : undefined,
    date: String(d.date || ''),
    delay: Number(d.delay) || 0,
    method: (d.method as AttendanceRecord['method']) || 'gps',
    distanceMeters: typeof d.distanceMeters === 'number' ? d.distanceMeters : undefined,
    isWithinGps: typeof d.isWithinGps === 'boolean' ? d.isWithinGps : undefined,
    locationVerified: typeof d.locationVerified === 'boolean' ? d.locationVerified : undefined,
    lat: typeof d.lat === 'number' ? d.lat : undefined,
    lng: typeof d.lng === 'number' ? d.lng : undefined,
    deviceId: d.deviceId ? String(d.deviceId) : undefined,
    deviceType: d.deviceType ? String(d.deviceType) : undefined,
    photoDataUrl: d.photoDataUrl ? String(d.photoDataUrl) : undefined,
    faceVerified: Boolean(d.faceVerified),
    managerApprovalStatus:
      (d.managerApprovalStatus as AttendanceRecord['managerApprovalStatus']) || 'approved',
    approvedBy: d.approvedBy ? String(d.approvedBy) : undefined,
    qrToken: d.qrToken ? String(d.qrToken) : undefined,
    notes: d.notes ? String(d.notes) : undefined,
    employeeId: typeof d.employeeId === 'number' ? d.employeeId : undefined,
    branchId: d.branchId ? String(d.branchId) : undefined,
    checkIn: d.checkIn ? String(d.checkIn) : undefined,
    checkOut: d.checkOut ? String(d.checkOut) : undefined,
    sessionsToday: typeof d.sessionsToday === 'number' ? d.sessionsToday : undefined,
    isFirstTimeTest: Boolean(d.isFirstTimeTest),
    testLabel: d.testLabel ? String(d.testLabel) : undefined,
    testApprovedByManager: Boolean(d.testApprovedByManager),
    testApprovedBy: d.testApprovedBy ? String(d.testApprovedBy) : undefined,
    isOnline: typeof d.isOnline === 'boolean' ? d.isOnline : undefined,
    attendanceType:
      d.attendanceType === 'online' || d.attendanceType === 'normal'
        ? d.attendanceType
        : undefined,
    exceptionFlag: typeof d.exceptionFlag === 'boolean' ? d.exceptionFlag : undefined,
    isApprovedException: typeof d.isApprovedException === 'boolean' ? d.isApprovedException : undefined,
    exceptionLabel: d.exceptionLabel ? String(d.exceptionLabel) : undefined,
    source: d.source ? String(d.source) : undefined,
    syncedToCloud: true,
  };
}

function mapLeaveDoc(d: Record<string, unknown>): PermissionRequest {
  return {
    id: Number(d.id) || Date.now(),
    staffId: Number(d.staffId) || undefined,
    staffName: String(d.staffName || ''),
    centerId: String(d.centerId || 'ABADEYA-005'),
    type: (d.type as PermissionRequest['type']) || 'استئذان ساعات',
    from: String(d.from || d.date || ''),
    to: String(d.to || d.endDate || ''),
    reason: String(d.reason || ''),
    status: (d.status as PermissionRequest['status']) || 'معلق',
    createdAt: String(d.clientCreatedAt || new Date().toISOString().slice(0, 10)),
    reviewedBy: d.reviewedBy ? String(d.reviewedBy) : undefined,
  };
}

function mapAppLinkDoc(d: Record<string, unknown>): GeneratedAppLink {
  const toIso = (val: unknown): string => {
    if (typeof val === 'string') return val;
    if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
      return (val as { toDate: () => Date }).toDate().toISOString();
    }
    return new Date().toISOString();
  };
  return {
    id: String(d.id || ''),
    token: String(d.token || ''),
    copyCode: d.copyCode ? String(d.copyCode) : undefined,
    employeeId: Number(d.employeeId) || 0,
    employeeName: String(d.employeeName || ''),
    centerId: String(d.centerId || 'ABADEYA-005'),
    roleType: d.roleType as GeneratedAppLink['roleType'],
    phone: String(d.phone || ''),
    whatsapp: String(d.whatsapp || ''),
    username: String(d.username || ''),
    activationCode: d.activationCode ? String(d.activationCode) : undefined,
    isActivated: d.isActive !== false ? true : Boolean(d.isActivated),
    activatedAt: d.activatedAt ? String(d.activatedAt) : toIso(d.createdAt),
    activationCodeUsedCount: Number(d.activationCodeUsedCount) || 0,
    boundDeviceId: d.boundDeviceId ? String(d.boundDeviceId) : undefined,
    deviceType: d.deviceType ? String(d.deviceType) : undefined,
    accountRegistered: Boolean(d.accountRegistered || d.boundDeviceId),
    registeredPassword: d.registeredPassword ? String(d.registeredPassword) : undefined,
    unauthorizedAttemptCount: Number(d.unauthorizedAttemptCount) || 0,
    lastUnauthorizedAttemptAt: d.lastUnauthorizedAttemptAt ? String(d.lastUnauthorizedAttemptAt) : undefined,
    lastUnauthorizedDevice: d.lastUnauthorizedDevice ? String(d.lastUnauthorizedDevice) : undefined,
    profileSetupDone: Boolean(d.profileSetupDone),
    firstTimeTestDone: Boolean(d.firstTimeTestDone),
    isActive: d.isActive !== false,
    createdAt: toIso(d.createdAt),
    updatedAt: toIso(d.updatedAt),
  };
}

export async function fetchAppLinkByTokenCloud(token: string): Promise<GeneratedAppLink | null> {
  if (!token.trim()) return null;
  try {
    const authRes = await ensureSparkAnonymousAuth();
    if (!authRes.uid) return null;
    const q = query(collection(db, 'app_links'), where('token', '==', token.trim()), limit(1));
    const snap = await getDocs(q);
    incrementSparkReads(Math.max(1, snap.size));
    if (snap.empty) return null;
    markRemoteDocKnown('app_links', snap.docs[0].id);
    return mapAppLinkDoc(snap.docs[0].data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

function mapSessionDoc(d: Record<string, unknown>): SpecialistSession {
  return {
    id: Number(d.id) || Date.now(),
    title: String(d.title || ''),
    specialistId: typeof d.specialistId === 'number' ? d.specialistId : undefined,
    specialistName: String(d.specialistName || ''),
    category: String(d.category || 'تأهيل'),
    date: String(d.date || ''),
    time: String(d.time || ''),
    centerId: d.centerId ? String(d.centerId) : undefined,
    centerName: String(d.centerName || ''),
    status: (d.status as SpecialistSession['status']) || 'قادمة',
    casesCount: Number(d.casesCount) || 1,
    specialistStatus: d.specialistStatus
      ? (String(d.specialistStatus) as SpecialistStatusValue)
      : undefined,
    notes: d.notes ? String(d.notes) : undefined,
  };
}

export async function saveCloudSingleSession(session: SpecialistSession): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = `sess_${session.id}`;
  const docRef = doc(db, 'sessions', docId);
  const safeTitle = (session.title || 'جلسة تأهيلية').trim();
  const safeSpecialistName = (session.specialistName || 'أخصائي').trim();
  const safeCategory = (session.category || 'تأهيل').trim();
  const safeCenterName = (session.centerName || 'المركز').trim();
  const safeDate = (session.date || new Date().toISOString().slice(0, 10)).trim();
  const safeTime = (session.time || '10:00 ص').trim();
  const mutable: Record<string, unknown> = {
    id: Number(session.id),
    title: (safeTitle.length >= 2 ? safeTitle : `${safeTitle} - جلسة`).slice(0, 150),
    specialistName: (safeSpecialistName.length >= 2 ? safeSpecialistName : `${safeSpecialistName} - أخصائي`).slice(0, 120),
    category: (safeCategory.length >= 2 ? safeCategory : 'تأهيل').slice(0, 80),
    date: (safeDate.length >= 8 ? safeDate : new Date().toISOString().slice(0, 10)).slice(0, 20),
    time: (safeTime.length >= 2 ? safeTime : '10:00 ص').slice(0, 30),
    centerName: (safeCenterName.length >= 2 ? safeCenterName : 'المركز الرئيسي').slice(0, 120),
    status: session.status || 'قادمة',
    casesCount: Math.max(1, Number(session.casesCount) || 1),
    notes: (session.notes || '').slice(0, 600),
    updatedAt: serverTimestamp(),
  };
  if (typeof session.specialistId === 'number' && Number.isFinite(session.specialistId)) {
    mutable.specialistId = Number(session.specialistId);
  }
  if (session.centerId) {
    mutable.centerId = session.centerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  }
  if (session.specialistStatus) {
    mutable.specialistStatus = normalizeSpecialistStatusValue(session.specialistStatus);
  }
  try {
    if (isRemoteDocKnown('sessions', docId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, { ...mutable, ownerId: authRes.uid, createdAt: serverTimestamp() });
      markRemoteDocKnown('sessions', docId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sessions/${docId}`);
  }
}

export function mapSpecialistStatusDoc(d: Record<string, unknown>): SpecialistStatusRecord {
  const statusVal = normalizeSpecialistStatusValue(d.status);
  return {
    id: String(d.id || `sts_${d.staffId || Date.now()}`),
    staffId: Number(d.staffId) || 0,
    staffName: String(d.staffName || ''),
    centerId: String(d.centerId || 'ABADEYA-005'),
    centerName: d.centerName ? String(d.centerName) : undefined,
    status: statusVal,
    statusCode: getSpecialistStatusCode(statusVal),
    notes: d.notes ? String(d.notes) : undefined,
    updatedBy: d.updatedBy ? String(d.updatedBy) : undefined,
    updatedAt: String(d.clientUpdatedAt || new Date().toISOString()),
  };
}

export async function saveCloudSpecialistStatus(record: SpecialistStatusRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const safeId = (record.id || `sts_${record.staffId}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  const docRef = doc(db, 'specialist_status', safeId);
  const statusVal = normalizeSpecialistStatusValue(record.status);
  const statusCode = getSpecialistStatusCode(statusVal);
  const mutable = {
    id: safeId,
    staffId: Number(record.staffId) || 0,
    staffName: (record.staffName || 'أخصائي').slice(0, 120),
    centerId: (record.centerId || 'ABADEYA-005').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
    centerName: (record.centerName || '').slice(0, 140),
    status: statusVal,
    statusCode,
    notes: (record.notes || '').slice(0, 500),
    updatedBy: (record.updatedBy || 'النظام').slice(0, 120),
    clientUpdatedAt: (record.updatedAt || new Date().toISOString()).slice(0, 40),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isRemoteDocKnown('specialist_status', safeId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, { ...mutable, ownerId: authRes.uid, createdAt: serverTimestamp() });
      markRemoteDocKnown('specialist_status', safeId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `specialist_status/${safeId}`);
  }
}

export async function fetchCloudSpecialistStatuses(): Promise<SpecialistStatusRecord[]> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return [];
  try {
    const snap = await getDocs(query(collection(db, 'specialist_status'), limit(200)));
    incrementSparkReads(Math.max(1, snap.size));
    const items: SpecialistStatusRecord[] = [];
    snap.forEach((docSnap) => {
      markRemoteDocKnown('specialist_status', docSnap.id);
      items.push(mapSpecialistStatusDoc(docSnap.data() as Record<string, unknown>));
    });
    return items;
  } catch {
    return [];
  }
}

export async function deleteCloudDocument(collectionName: string, docId: string): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  try {
    await deleteDoc(doc(db, collectionName, docId));
    knownRemoteDocPaths.delete(`${collectionName}/${docId}`);
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}

export async function loadUserDesignPreferences(uid?: string): Promise<Partial<NewDesignConfig> | null> {
  const authRes = await ensureSparkAnonymousAuth();
  const targetUid = uid || authRes.uid;
  if (!targetUid) return null;
  try {
    const snap = await getDoc(doc(db, 'user_preferences', targetUid));
    incrementSparkReads(1);
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    let parsedNotif: Partial<NewDesignConfig['notifications']> | undefined;
    if (typeof d.notificationsJson === 'string' && d.notificationsJson.trim()) {
      try {
        parsedNotif = JSON.parse(d.notificationsJson);
      } catch {
        parsedNotif = undefined;
      }
    }
    return {
      enabled: typeof d.enabled === 'boolean' ? d.enabled : true,
      darkMode: typeof d.darkMode === 'boolean' ? d.darkMode : false,
      accent: d.accent as NewDesignConfig['accent'],
      fontScale: d.fontScale as NewDesignConfig['fontScale'],
      uiStyle: d.uiStyle as NewDesignConfig['uiStyle'],
      language: d.language as NewDesignConfig['language'],
      ...(parsedNotif ? { notifications: parsedNotif as NewDesignConfig['notifications'] } : {}),
    };
  } catch {
    return null;
  }
}

export async function saveUserDesignPreferences(config: NewDesignConfig): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return;
  try {
    await setDoc(
      doc(db, 'user_preferences', authRes.uid),
      {
        uid: authRes.uid,
        enabled: Boolean(config.enabled),
        darkMode: Boolean(config.darkMode),
        accent: config.accent,
        fontScale: config.fontScale,
        uiStyle: config.uiStyle,
        language: config.language,
        notificationsJson: JSON.stringify(config.notifications).slice(0, 600),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    incrementSparkWrites(1);
  } catch {
    // Saved in localStorage fallback even if offline
  }
}

/**
 * Spark Plan On-Demand Snapshot Fetcher (getDocs instead of continuous onSnapshot).
 * Uses localStorage cache for branches & employees so unchanged master lists cost 0 extra reads.
 */
export async function fetchSparkSnapshotOnDemand(options: {
  isAdminScope: boolean;
  force?: boolean;
  hasLocalBranches?: boolean;
  hasLocalStaff?: boolean;
  viewerUser?: AttendanceIdentityCandidate;
}): Promise<{
  branches: Center[] | null;
  employees: Staff[] | null;
  attendance: AttendanceRecord[];
  leaves: PermissionRequest[];
  appLinks: GeneratedAppLink[];
  sessions: SpecialistSession[];
  specialistStatuses: SpecialistStatusRecord[];
  notifications: SmartNotification[];
  readsConsumed: number;
}> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  // Cross-device central DB sync: every verified Desktop/Mobile copy reads shared collections cleanly (no ownerId silo)
  void options.isAdminScope;
  let readsConsumed = 0;

  const fetchCollectionLimited = async <T,>(
    colName: string,
    maxDocs: number,
    mapper: (raw: Record<string, unknown>) => T
  ): Promise<T[]> => {
    const colRef = collection(db, colName);
    const q = query(colRef, limit(maxDocs));
    const snap = await getDocs(q);
    readsConsumed += Math.max(1, snap.size);
    const items: T[] = [];
    snap.forEach((docSnap) => {
      markRemoteDocKnown(colName, docSnap.id);
      items.push(mapper(docSnap.data() as Record<string, unknown>));
    });
    return items;
  };

  let branches: Center[] | null = null;
  if (options.force || !isCollectionCacheFresh('branches', Boolean(options.hasLocalBranches))) {
    branches = await fetchCollectionLimited('branches', 50, mapBranchDoc);
    markCollectionCacheSynced('branches');
  }

  let employees: Staff[] | null = null;
  if (options.force || !isCollectionCacheFresh('employees', Boolean(options.hasLocalStaff))) {
    employees = await fetchCollectionLimited('employees', 120, mapEmployeeDoc);
    markCollectionCacheSynced('employees');
  }

  const [rawAttendance, leaves, appLinks, sessions, specialistStatuses, notifications] = await Promise.all([
    fetchCollectionLimited('attendance', 200, mapAttendanceDoc),
    fetchCollectionLimited('leaves', 100, mapLeaveDoc),
    fetchCollectionLimited('app_links', 60, mapAppLinkDoc),
    fetchCollectionLimited('sessions', 200, mapSessionDoc),
    fetchCollectionLimited('specialist_status', 200, mapSpecialistStatusDoc).catch(() => []),
    fetchCollectionLimited('notifications', 40, (d): SmartNotification => ({
      id: String(d.id || ''),
      centerId: String(d.centerId || ''),
      staffName: d.staffName ? String(d.staffName) : undefined,
      category: (d.category as SmartNotification['category']) || 'gps_approval',
      title: String(d.title || ''),
      message: String(d.message || ''),
      phone: d.phone ? String(d.phone) : undefined,
      isRead: Boolean(d.isRead),
      isSyncSuccess: Boolean(d.isSyncSuccess),
      syncBadgeText: d.syncBadgeText ? String(d.syncBadgeText) : undefined,
      createdAt: d.clientCreatedAt ? String(d.clientCreatedAt) : new Date().toISOString(),
    })),
  ]);

  // Service-layer sanitization BEFORE returning attendance records to any caller
  const attendance = sanitizeAttendanceList(rawAttendance, options.viewerUser);

  incrementSparkReads(readsConsumed);
  return {
    branches,
    employees,
    attendance,
    leaves,
    appLinks,
    sessions,
    specialistStatuses,
    notifications,
    readsConsumed,
  };
}

/**
 * Paginated Firestore fetchers (20 items per page) to minimize Spark Plan document reads.
 */
export async function fetchEmployeesPage(
  pageSize = 20,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<{
  items: Staff[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const colRef = collection(db, 'employees');
  const q = cursor
    ? query(colRef, orderBy('id'), startAfter(cursor), limit(pageSize))
    : query(colRef, orderBy('id'), limit(pageSize));
  const snap = await getDocs(q);
  incrementSparkReads(Math.max(1, snap.size));
  const items = snap.docs.map((d) => {
    markRemoteDocKnown('employees', d.id);
    return mapEmployeeDoc(d.data() as Record<string, unknown>);
  });
  return {
    items,
    lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    hasMore: snap.docs.length === pageSize,
  };
}

export async function fetchAttendancePage(
  pageSize = 20,
  cursor?: QueryDocumentSnapshot<DocumentData> | null,
  viewerUser?: AttendanceIdentityCandidate
): Promise<{
  items: AttendanceRecord[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    throw new Error('AUTH_CONNECTING');
  }
  const colRef = collection(db, 'attendance');
  const q = cursor
    ? query(colRef, orderBy('id', 'desc'), startAfter(cursor), limit(pageSize))
    : query(colRef, orderBy('id', 'desc'), limit(pageSize));
  const snap = await getDocs(q);
  incrementSparkReads(Math.max(1, snap.size));
  const rawItems = snap.docs.map((d) => {
    markRemoteDocKnown('attendance', d.id);
    return mapAttendanceDoc(d.data() as Record<string, unknown>);
  });
  const items = sanitizeAttendanceList(rawItems, viewerUser);
  return {
    items,
    lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    hasMore: snap.docs.length === pageSize,
  };
}

/**
 * Attaches onSnapshot ONLY on the Live Attendance screen (scan) with limit(30)
 * strictly after signInAnonymously/auth completes, and immediately unsubscribes on exit.
 */
export function subscribeToLiveAttendanceOnly(options: {
  isAdminScope: boolean;
  viewerUser?: AttendanceIdentityCandidate;
  onLiveAttendance: (items: AttendanceRecord[]) => void;
  onSyncedUpdate?: () => void;
  onError?: (err: unknown) => void;
}): () => void {
  let cancelled = false;
  let activeUnsub: (() => void) | null = null;

  void ensureSparkAnonymousAuth().then((authRes) => {
    if (cancelled) return;
    if (!authRes.uid) {
      options.onError?.(new Error('AUTH_CONNECTING'));
      return;
    }

    const colRef = collection(db, 'attendance');
    // Shared cross-device live attendance feed so Desktop kiosk & Mobile punches reflect instantaneously
    void options.isAdminScope;
    const q = query(colRef, limit(40));

    activeUnsub = onSnapshot(
      q,
      (snap) => {
        const rawItems: AttendanceRecord[] = [];
        snap.forEach((docSnap) => {
          markRemoteDocKnown('attendance', docSnap.id);
          rawItems.push(mapAttendanceDoc(docSnap.data() as Record<string, unknown>));
        });
        incrementSparkReads(Math.max(1, snap.docChanges().length || snap.size));
        options.onLiveAttendance(sanitizeAttendanceList(rawItems, options.viewerUser));
        options.onSyncedUpdate?.();
      },
      (err) => {
        options.onError?.(err);
      }
    );
  });

  return () => {
    cancelled = true;
    try {
      activeUnsub?.();
    } catch {
      // Ignore cleanup errors
    }
  };
}

/**
 * Legacy-compatible wrapper that keeps onSnapshot restricted to live attendance only.
 */
export function subscribeToKadroooonRealtime(options: {
  isAdminScope: boolean;
  viewerUser?: AttendanceIdentityCandidate;
  onAttendance?: (items: AttendanceRecord[]) => void;
  onSyncedUpdate?: () => void;
  onError?: (err: unknown) => void;
}): () => void {
  if (!options.onAttendance) return () => {};
  return subscribeToLiveAttendanceOnly({
    isAdminScope: options.isAdminScope,
    viewerUser: options.viewerUser,
    onLiveAttendance: options.onAttendance,
    onSyncedUpdate: options.onSyncedUpdate,
    onError: options.onError,
  });
}

// ============================================================================
// NEW ADDITION - لا تمسح القديم
// Visits, Transfers & Strictly Private Abadeya Exceptional Punches Services
// ============================================================================

export async function saveUserLayerFlagsCloud(
  config: NewDesignConfig,
  flags: AppLayerFlags
): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return;
  try {
    await setDoc(
      doc(db, 'user_preferences', authRes.uid),
      {
        uid: authRes.uid,
        enabled: flags.designMode === 'new',
        darkMode: Boolean(config.darkMode),
        accent: config.accent,
        fontScale: config.fontScale,
        uiStyle: config.uiStyle,
        language: config.language,
        notificationsJson: JSON.stringify(config.notifications).slice(0, 600),
        designMode: flags.designMode,
        structureMode: flags.structureMode,
        loginMode: flags.loginMode,
        rememberSession30Days: Boolean(flags.rememberSession30Days),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    incrementSparkWrites(1);
  } catch {
    // Fallback saved locally
  }
}

export async function saveCloudFieldVisit(visit: FieldVisitRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = visit.id.replace(/[^a-zA-Z0-9_-]/g, '_');
  await setDoc(doc(db, 'visits', docId), {
    id: docId,
    visitorName: (visit.visitorName || '').slice(0, 110),
    visitorRole: (visit.visitorRole || '').slice(0, 75),
    centerId: visit.centerId || 'ABADEYA-005',
    centerName: (visit.centerName || '').slice(0, 130),
    visitType: visit.visitType || 'field_visit',
    deviceLabel: (visit.deviceLabel || '').slice(0, 110),
    pageName: (visit.pageName || '').slice(0, 110),
    notes: (visit.notes || '').slice(0, 550),
    date: visit.date,
    time: visit.time,
    ownerId: authRes.uid,
    createdAt: serverTimestamp(),
  });
  incrementSparkWrites(1);
}

export async function fetchCloudFieldVisits(isAdminScope: boolean): Promise<FieldVisitRecord[]> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return [];
  const colRef = collection(db, 'visits');
  const q = isAdminScope
    ? query(colRef, limit(50))
    : query(colRef, where('ownerId', '==', authRes.uid), limit(50));
  const snap = await getDocs(q);
  incrementSparkReads(Math.max(1, snap.size));
  const list: FieldVisitRecord[] = [];
  snap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    list.push({
      id: String(data.id || d.id),
      visitorName: String(data.visitorName || ''),
      visitorRole: String(data.visitorRole || ''),
      centerId: String(data.centerId || ''),
      centerName: String(data.centerName || ''),
      visitType: (data.visitType as FieldVisitRecord['visitType']) || 'field_visit',
      deviceLabel: String(data.deviceLabel || ''),
      pageName: data.pageName ? String(data.pageName) : undefined,
      notes: data.notes ? String(data.notes) : undefined,
      date: String(data.date || ''),
      time: String(data.time || ''),
      ownerId: data.ownerId ? String(data.ownerId) : undefined,
      createdAt: String(data.date || ''),
    });
  });
  return list;
}

export async function saveCloudStaffTransfer(transfer: StaffTransferRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = transfer.id.replace(/[^a-zA-Z0-9_-]/g, '_');
  const docRef = doc(db, 'transfers', docId);
  const mutable = {
    id: docId,
    staffId: Number(transfer.staffId),
    staffName: (transfer.staffName || '').slice(0, 110),
    fromCenterId: transfer.fromCenterId,
    fromCenterName: (transfer.fromCenterName || '').slice(0, 130),
    toCenterId: transfer.toCenterId,
    toCenterName: (transfer.toCenterName || '').slice(0, 130),
    requestedBy: (transfer.requestedBy || '').slice(0, 110),
    reason: (transfer.reason || '').slice(0, 480),
    status: transfer.status,
    approvedBy: transfer.approvedBy ? transfer.approvedBy.slice(0, 110) : '',
    decisionDate: transfer.decisionDate ? transfer.decisionDate.slice(0, 35) : '',
    updatedAt: serverTimestamp(),
  };
  if (isRemoteDocKnown('transfers', docId)) {
    await updateDoc(docRef, mutable);
  } else {
    await setDoc(docRef, { ...mutable, ownerId: authRes.uid, createdAt: serverTimestamp() });
    markRemoteDocKnown('transfers', docId);
  }
  incrementSparkWrites(1);
}

export async function fetchCloudStaffTransfers(isAdminScope: boolean): Promise<StaffTransferRecord[]> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return [];
  const colRef = collection(db, 'transfers');
  const q = isAdminScope
    ? query(colRef, limit(50))
    : query(colRef, where('ownerId', '==', authRes.uid), limit(50));
  const snap = await getDocs(q);
  incrementSparkReads(Math.max(1, snap.size));
  const list: StaffTransferRecord[] = [];
  snap.forEach((d) => {
    markRemoteDocKnown('transfers', d.id);
    const data = d.data() as Record<string, unknown>;
    list.push({
      id: String(data.id || d.id),
      staffId: Number(data.staffId) || 0,
      staffName: String(data.staffName || ''),
      fromCenterId: String(data.fromCenterId || ''),
      fromCenterName: String(data.fromCenterName || ''),
      toCenterId: String(data.toCenterId || ''),
      toCenterName: String(data.toCenterName || ''),
      requestedBy: String(data.requestedBy || ''),
      reason: data.reason ? String(data.reason) : undefined,
      status: (data.status as StaffTransferRecord['status']) || 'pending',
      approvedBy: data.approvedBy ? String(data.approvedBy) : undefined,
      decisionDate: data.decisionDate ? String(data.decisionDate) : undefined,
      createdAt: String(data.decisionDate || ''),
    });
  });
  return list;
}

/**
 * STRICTLY PRIVATE: Abadeya Branch Director ONLY exceptional online punch.
 * Stored inside isolated `/private_exceptional_attendance` where rules enforce
 * ownerId == request.auth.uid (NO admin bypass) and NEVER enters shared reports/exports.
 */
export async function savePrivateExceptionalPunch(
  rec: Omit<ExceptionalAttendanceRecord, 'ownerId'>
): Promise<ExceptionalAttendanceRecord> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = rec.id.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fullRec: ExceptionalAttendanceRecord = {
    ...rec,
    id: docId,
    label: rec.label || 'حضور اداري اون لاين - مطور النظام',
    isDeveloperOnline: rec.isDeveloperOnline ?? true,
    visibleToSupervisors: rec.visibleToSupervisors ?? true,
    ownerId: authRes.uid,
  };
  await setDoc(doc(db, 'private_exceptional_attendance', docId), {
    id: fullRec.id,
    staffId: Number(fullRec.staffId),
    staffName: fullRec.staffName.slice(0, 110),
    centerId: 'ABADEYA-005',
    branchTag: 'الأبعادية',
    type: fullRec.type,
    reason: fullRec.reason.slice(0, 580),
    time: fullRec.time,
    ...(fullRec.timeWithSeconds ? { timeWithSeconds: fullRec.timeWithSeconds } : {}),
    date: fullRec.date,
    ...(fullRec.lat !== undefined ? { lat: Number(fullRec.lat) } : {}),
    ...(fullRec.lng !== undefined ? { lng: Number(fullRec.lng) } : {}),
    ...(fullRec.locationLabel ? { locationLabel: fullRec.locationLabel.slice(0, 180) } : {}),
    label: (fullRec.label || 'حضور اداري اون لاين - مطور النظام').slice(0, 150),
    isDeveloperOnline: true,
    visibleToSupervisors: true,
    isExceptional: true,
    ownerId: authRes.uid,
    createdAt: serverTimestamp(),
  });
  incrementSparkWrites(1);
  return fullRec;
}

export async function fetchPrivateExceptionalPunches(
  allowSupervisorRead = false,
  viewerUser?: AttendanceIdentityCandidate
): Promise<ExceptionalAttendanceRecord[]> {
  // Privacy Guard: Supervisors and unauthorized accounts never read online exception records
  void allowSupervisorRead;
  if (!canViewOnlineAttendanceMeta(viewerUser)) {
    return [];
  }
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return [];
  const colRef = collection(db, 'private_exceptional_attendance');
  const q = query(
    colRef,
    where('ownerId', '==', authRes.uid),
    where('isExceptional', '==', true),
    limit(50)
  );
  const snap = await getDocs(q);
  incrementSparkReads(Math.max(1, snap.size));
  const list: ExceptionalAttendanceRecord[] = [];
  snap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    list.push({
      id: String(data.id || d.id),
      staffId: Number(data.staffId) || 3,
      staffName: String(data.staffName || 'اسامه حسن علي الصماد'),
      centerId: 'ABADEYA-005',
      branchTag: 'الأبعادية',
      type: (data.type as 'حضور' | 'انصراف') || 'حضور',
      reason: String(data.reason || ''),
      time: String(data.time || ''),
      timeWithSeconds: data.timeWithSeconds ? String(data.timeWithSeconds) : undefined,
      date: String(data.date || ''),
      lat: data.lat !== undefined ? Number(data.lat) : undefined,
      lng: data.lng !== undefined ? Number(data.lng) : undefined,
      locationLabel: data.locationLabel ? String(data.locationLabel) : undefined,
      label: data.label ? String(data.label) : 'حضور اداري اون لاين - مطور النظام',
      isDeveloperOnline: Boolean(data.isDeveloperOnline ?? true),
      visibleToSupervisors: Boolean(data.visibleToSupervisors ?? true),
      isExceptional: true,
      ownerId: String(data.ownerId || authRes.uid),
      createdAt: String(data.date || ''),
    });
  });
  return list;
}

// ============================================================================
// NEW ADDITION - لا تمسح القديم
// Internal Users Collection (users) + Scoped Theme Persistence Services
// ============================================================================

function mapInternalUserDoc(d: Record<string, unknown>, docId: string): InternalUserRecord {
  const toIso = (val: unknown): string => {
    if (typeof val === 'string') return val;
    if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
      return (val as { toDate: () => Date }).toDate().toISOString();
    }
    return new Date().toISOString();
  };
  return {
    id: String(d.id || docId),
    name: String(d.name || ''),
    username: String(d.username || ''),
    passwordHash: String(d.passwordHash || ''),
    role: (d.role as InternalUserRecord['role']) || 'أخصائي',
    centerId: String(d.centerId || 'ABADEYA-005'),
    phone: d.phone ? String(d.phone) : undefined,
    staffId: typeof d.staffId === 'number' ? d.staffId : undefined,
    boundDeviceId: d.boundDeviceId ? String(d.boundDeviceId) : undefined,
    isActive: d.isActive !== false,
    createdAt: d.clientCreatedAt ? String(d.clientCreatedAt) : toIso(d.createdAt),
    updatedAt: toIso(d.updatedAt),
  };
}

export async function fetchCloudInternalUsers(): Promise<InternalUserRecord[]> {
  try {
    const authRes = await ensureSparkAnonymousAuth();
    if (!authRes.uid) return [];
    const snap = await getDocs(query(collection(db, 'users'), limit(150)));
    incrementSparkReads(Math.max(1, snap.size));
    const list: InternalUserRecord[] = [];
    snap.forEach((docSnap) => {
      markRemoteDocKnown('users', docSnap.id);
      list.push(mapInternalUserDoc(docSnap.data() as Record<string, unknown>, docSnap.id));
    });
    return list;
  } catch {
    return [];
  }
}

export async function saveCloudInternalUser(user: InternalUserRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const safeId = (user.id || `usr_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const docRef = doc(db, 'users', safeId);
  const mutable = {
    id: safeId,
    name: (user.name || '').slice(0, 120),
    username: normalizeInternalUsername(user.username || user.phone || user.name).slice(0, 80),
    passwordHash: (user.passwordHash || '').slice(0, 200),
    role: user.role || 'أخصائي',
    centerId: (user.centerId || 'ABADEYA-005').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
    phone: (user.phone || '').slice(0, 30),
    ...(typeof user.staffId === 'number' ? { staffId: Number(user.staffId) } : {}),
    boundDeviceId: (user.boundDeviceId || '').slice(0, 120),
    isActive: user.isActive !== false,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isRemoteDocKnown('users', safeId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, {
        ...mutable,
        clientCreatedAt: (user.createdAt || new Date().toISOString()).slice(0, 40),
        ownerId: authRes.uid,
        createdAt: serverTimestamp(),
      });
      markRemoteDocKnown('users', safeId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeId}`);
  }
}

export async function verifyInternalUserLoginCloud(params: {
  username: string;
  password: string;
  localUsers?: InternalUserRecord[];
}): Promise<InternalUserRecord | null> {
  const normalizedTarget = normalizeInternalUsername(params.username);
  const digitsTarget = params.username.replace(/\D/g, '');
  if (!normalizedTarget && !digitsTarget) return null;

  const remoteUsers = await fetchCloudInternalUsers();
  const merged = new Map<string, InternalUserRecord>();
  (params.localUsers || []).forEach((u) => merged.set(u.id, u));
  remoteUsers.forEach((u) => merged.set(u.id, u));

  for (const user of merged.values()) {
    if (user.isActive === false) continue;
    const uname = normalizeInternalUsername(user.username);
    const uphone = (user.phone || '').replace(/\D/g, '');
    const matchesUsername =
      (normalizedTarget && uname === normalizedTarget) ||
      (digitsTarget.length >= 6 && uphone === digitsTarget);
    if (!matchesUsername) continue;

    const ok = await verifyInternalPassword(params.password, user.passwordHash);
    if (ok) return user;
  }
  return null;
}

export async function saveScopedThemePrefsCloud(params: {
  userScopeKey: string;
  centerId: string;
  classicTheme: ThemeConfig;
  newDesignConfig: NewDesignConfig;
  flags: AppLayerFlags;
}): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return;
  const keys = getScopedThemeStorageKeys(params.userScopeKey, params.centerId);
  const classicJson = JSON.stringify(params.classicTheme).slice(0, 950);

  try {
    await setDoc(
      doc(db, 'user_preferences', keys.cloudDocId),
      {
        uid: keys.cloudDocId,
        userScopeKey: params.userScopeKey.slice(0, 80),
        centerId: (params.centerId || 'ALL').slice(0, 80),
        classicThemeJson: classicJson,
        enabled: params.flags.designMode === 'new',
        darkMode: Boolean(params.newDesignConfig.darkMode),
        accent: params.newDesignConfig.accent,
        fontScale: params.newDesignConfig.fontScale,
        uiStyle: params.newDesignConfig.uiStyle,
        language: params.newDesignConfig.language,
        notificationsJson: JSON.stringify(params.newDesignConfig.notifications).slice(0, 600),
        designMode: params.flags.designMode,
        structureMode: params.flags.structureMode,
        loginMode: params.flags.loginMode,
        rememberSession30Days: Boolean(params.flags.rememberSession30Days),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await setDoc(
      doc(db, 'center_themes', keys.centerDocId),
      {
        id: keys.centerDocId,
        centerId: (params.centerId || 'ALL').slice(0, 80),
        classicThemeJson: classicJson,
        accent: params.classicTheme.accent,
        mode: params.classicTheme.mode,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    incrementSparkWrites(2);
  } catch {
    // Saved in localStorage scoped keys even when offline
  }
}

export async function loadScopedThemePrefsCloud(params: {
  userScopeKey: string;
  centerId: string;
}): Promise<{
  classicTheme?: Partial<ThemeConfig>;
  newDesignConfig?: Partial<NewDesignConfig>;
} | null> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) return null;
  const keys = getScopedThemeStorageKeys(params.userScopeKey, params.centerId);
  try {
    const snap = await getDoc(doc(db, 'user_preferences', keys.cloudDocId));
    incrementSparkReads(1);
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    let classicTheme: Partial<ThemeConfig> | undefined;
    if (typeof d.classicThemeJson === 'string' && d.classicThemeJson.trim()) {
      try {
        classicTheme = JSON.parse(d.classicThemeJson) as Partial<ThemeConfig>;
      } catch {
        classicTheme = undefined;
      }
    }
    let parsedNotif: Partial<NewDesignConfig['notifications']> | undefined;
    if (typeof d.notificationsJson === 'string' && d.notificationsJson.trim()) {
      try {
        parsedNotif = JSON.parse(d.notificationsJson);
      } catch {
        parsedNotif = undefined;
      }
    }
    return {
      classicTheme,
      newDesignConfig: {
        enabled: typeof d.enabled === 'boolean' ? d.enabled : true,
        darkMode: typeof d.darkMode === 'boolean' ? d.darkMode : false,
        accent: d.accent as NewDesignConfig['accent'],
        fontScale: d.fontScale as NewDesignConfig['fontScale'],
        uiStyle: d.uiStyle as NewDesignConfig['uiStyle'],
        language: d.language as NewDesignConfig['language'],
        ...(parsedNotif ? { notifications: parsedNotif as NewDesignConfig['notifications'] } : {}),
      },
    };
  } catch {
    return null;
  }
}

// ============================================================================
// NEW ADDITION - لا تمسح القديم
// Auto Cloud Activation Persistence (localStorage + Firestore `system_meta/cloud_activation`)
// ============================================================================

export const STORAGE_FIREBASE_ACTIVATED = 'kadroooon_firebase_activated_v1';

export function isFirebaseActivatedLocal(): boolean {
  try {
    return localStorage.getItem(STORAGE_FIREBASE_ACTIVATED) === '1';
  } catch {
    return false;
  }
}

export async function saveCloudActivationState(): Promise<boolean> {
  try {
    localStorage.setItem(STORAGE_FIREBASE_ACTIVATED, '1');
  } catch {
    // Ignore storage quota issues
  }
  try {
    const authRes = await ensureSparkAnonymousAuth();
    if (!authRes.uid) return false;
    await setDoc(
      doc(db, 'system_meta', 'cloud_activation'),
      {
        id: 'cloud_activation',
        activated: true,
        autoConnected: true,
        projectId: 'kadroooon',
        uid: authRes.uid,
        isAnonymous: authRes.isAnonymous,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    incrementSparkWrites(1);
    return true;
  } catch {
    return false;
  }
}

export async function checkCloudActivationMarker(): Promise<boolean> {
  if (isFirebaseActivatedLocal()) return true;
  try {
    const authRes = await ensureSparkAnonymousAuth();
    if (!authRes.uid) return false;
    const snap = await getDoc(doc(db, 'system_meta', 'cloud_activation'));
    incrementSparkReads(1);
    if (snap.exists() && snap.data()?.activated === true) {
      try {
        localStorage.setItem(STORAGE_FIREBASE_ACTIVATED, '1');
      } catch {
        // Ignore storage error
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// ============================================================================
// NEW ADDITION - لا تمسح القديم
// Case Profile Ecosystem Firestore Sync & CRUD Services
// (cases, case_services, case_sessions, case_assessments, case_plans, case_attachments)
// ============================================================================

function sanitizeDocId(rawId: string, prefix: string, maxLen = 100): string {
  const cleaned = (rawId || `${prefix}_${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, maxLen);
  return cleaned.length >= 2 ? cleaned : `${prefix}_${Date.now()}`;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapCaseFileToFirestoreMutable(c: CaseFileRecord) {
  return {
    id: sanitizeDocId(c.id, 'case', 100),
    caseCode: (c.caseCode || '').slice(0, 40),
    name: (c.name || 'حالة جديدة').slice(0, 140),
    birthDate: (c.birthDate || '2018-01-01').slice(0, 20),
    age: typeof c.age === 'number' && Number.isFinite(c.age) ? c.age : 0,
    nationalId: (c.nationalId || '').slice(0, 30),
    nationalIdLast4: (c.nationalIdLast4 || '').slice(0, 8),
    gender: c.gender === 'أنثى' ? 'أنثى' : 'ذكر',
    city: (c.city || 'دمنهور').slice(0, 100),
    governorate: (c.governorate || 'البحيرة').slice(0, 80),
    address: (c.address || 'البحيرة').slice(0, 300),
    phone: (c.phone || '01000000000').slice(0, 30),
    whatsapp: (c.whatsapp || c.phone || '').slice(0, 30),
    guardianName: (c.guardianName || '').slice(0, 120),
    diagnosis: (c.diagnosis || 'تقييم مبدئي').slice(0, 250),
    school: (c.school || '').slice(0, 160),
    status: c.status || 'نشط',
    centerId: sanitizeDocId(c.centerId || 'ABADEYA-005', 'ctr', 64),
    centerName: (c.centerName || '').slice(0, 140),
    managerName: (c.managerName || '').slice(0, 120),
    servicesCount: typeof c.servicesCount === 'number' ? Math.max(0, c.servicesCount) : 0,
    sessionsPerServiceSummary: (c.sessionsPerServiceSummary || '').slice(0, 400),
    draftState: c.draftState === 'draft' ? 'draft' : 'final',
    notes: (c.notes || '').slice(0, 1000),
    createdBy: (c.createdBy || '').slice(0, 120),
    clientUpdatedAt: (c.updatedAt || new Date().toISOString()).slice(0, 40),
    updatedAt: serverTimestamp(),
  };
}

function mapCaseFileDoc(d: Record<string, unknown>, docId: string): CaseFileRecord {
  return {
    id: String(d.id || docId),
    caseCode: d.caseCode ? String(d.caseCode) : undefined,
    name: String(d.name || ''),
    birthDate: String(d.birthDate || ''),
    age: typeof d.age === 'number' ? d.age : undefined,
    nationalId: d.nationalId ? String(d.nationalId) : undefined,
    nationalIdLast4: d.nationalIdLast4 ? String(d.nationalIdLast4) : undefined,
    gender: d.gender === 'أنثى' ? 'أنثى' : d.gender === 'ذكر' ? 'ذكر' : undefined,
    city: String(d.city || ''),
    governorate: String(d.governorate || 'البحيرة'),
    address: String(d.address || ''),
    phone: String(d.phone || ''),
    whatsapp: d.whatsapp ? String(d.whatsapp) : undefined,
    guardianName: d.guardianName ? String(d.guardianName) : undefined,
    diagnosis: String(d.diagnosis || ''),
    school: d.school ? String(d.school) : undefined,
    status: (d.status as CaseFileRecord['status']) || 'نشط',
    centerId: String(d.centerId || 'ABADEYA-005'),
    centerName: d.centerName ? String(d.centerName) : undefined,
    managerName: d.managerName ? String(d.managerName) : undefined,
    servicesCount: typeof d.servicesCount === 'number' ? d.servicesCount : undefined,
    sessionsPerServiceSummary: d.sessionsPerServiceSummary
      ? String(d.sessionsPerServiceSummary)
      : undefined,
    draftState: d.draftState === 'draft' ? 'draft' : 'final',
    notes: d.notes ? String(d.notes) : undefined,
    createdBy: d.createdBy ? String(d.createdBy) : undefined,
    createdAt: String(d.clientCreatedAt || new Date().toISOString()),
    updatedAt: String(d.clientUpdatedAt || new Date().toISOString()),
  };
}

function mapCaseServiceToFirestoreMutable(s: CaseServiceRecord) {
  return {
    id: sanitizeDocId(s.id, 'csrv', 100),
    caseId: sanitizeDocId(s.caseId, 'case', 100),
    centerId: sanitizeDocId(s.centerId || 'ABADEYA-005', 'ctr', 64),
    serviceName: (s.serviceName || 'تخاطب').slice(0, 120),
    sessionsPerWeek: Math.max(1, Number(s.sessionsPerWeek) || 1),
    totalPlannedSessions: Math.max(1, Number(s.totalPlannedSessions) || 1),
    completedSessions: Math.max(0, Number(s.completedSessions) || 0),
    specialistId: Number(s.specialistId) || 0,
    specialistName: (s.specialistName || 'أخصائي').slice(0, 120),
    dayOfWeek: (s.dayOfWeek || 'السبت').slice(0, 30),
    startTime: (s.startTime || '10:00').slice(0, 20),
    endTime: (s.endTime || '10:30').slice(0, 20),
    scheduleSlotsJson: JSON.stringify(s.scheduleSlots || []).slice(0, 4000),
    isActive: s.isActive !== false,
    notes: (s.notes || '').slice(0, 600),
    clientUpdatedAt: (s.updatedAt || new Date().toISOString()).slice(0, 40),
    updatedAt: serverTimestamp(),
  };
}

function mapCaseServiceDoc(d: Record<string, unknown>, docId: string): CaseServiceRecord {
  return {
    id: String(d.id || docId),
    caseId: String(d.caseId || ''),
    centerId: String(d.centerId || 'ABADEYA-005'),
    serviceName: String(d.serviceName || ''),
    sessionsPerWeek: Number(d.sessionsPerWeek) || 1,
    totalPlannedSessions: Number(d.totalPlannedSessions) || 1,
    completedSessions: Number(d.completedSessions) || 0,
    specialistId: Number(d.specialistId) || 0,
    specialistName: String(d.specialistName || ''),
    dayOfWeek: String(d.dayOfWeek || 'السبت'),
    startTime: String(d.startTime || '10:00'),
    endTime: String(d.endTime || '10:30'),
    scheduleSlots: safeJsonParse<CaseScheduleSlot[]>(d.scheduleSlotsJson, []),
    isActive: d.isActive !== false,
    notes: d.notes ? String(d.notes) : undefined,
    createdAt: String(d.clientCreatedAt || new Date().toISOString()),
    updatedAt: String(d.clientUpdatedAt || new Date().toISOString()),
  };
}

function mapCaseSessionToFirestore(cs: CaseSessionRecord, uid: string) {
  return {
    id: sanitizeDocId(cs.id, 'csess', 100),
    caseId: sanitizeDocId(cs.caseId, 'case', 100),
    caseName: (cs.caseName || 'حالة').slice(0, 140),
    serviceId: (cs.serviceId || '').slice(0, 100),
    serviceName: (cs.serviceName || 'تأهيل').slice(0, 120),
    specialistId: typeof cs.specialistId === 'number' ? cs.specialistId : 0,
    specialistName: (cs.specialistName || 'أخصائي').slice(0, 120),
    centerId: sanitizeDocId(cs.centerId || 'ABADEYA-005', 'ctr', 64),
    centerName: (cs.centerName || '').slice(0, 140),
    date: (cs.date || new Date().toISOString().slice(0, 10)).slice(0, 20),
    time: (cs.time || '10:00').slice(0, 30),
    checkInTime: (cs.checkInTime || '').slice(0, 30),
    checkOutTime: (cs.checkOutTime || '').slice(0, 30),
    attendanceStatus: cs.attendanceStatus || 'تم جلسة',
    method: cs.method || 'manual',
    ...(typeof cs.lat === 'number' ? { lat: cs.lat } : {}),
    ...(typeof cs.lng === 'number' ? { lng: cs.lng } : {}),
    ...(typeof cs.distanceMeters === 'number' ? { distanceMeters: cs.distanceMeters } : {}),
    photoDataUrl: (cs.photoDataUrl || '').slice(0, 120000),
    ...(typeof cs.linkedSessionId === 'number' ? { linkedSessionId: cs.linkedSessionId } : {}),
    notes: (cs.notes || '').slice(0, 600),
    recordedBy: (cs.recordedBy || '').slice(0, 120),
    clientCreatedAt: (cs.createdAt || new Date().toISOString()).slice(0, 40),
    ownerId: uid,
    createdAt: serverTimestamp(),
  };
}

function mapCaseSessionDoc(d: Record<string, unknown>, docId: string): CaseSessionRecord {
  return {
    id: String(d.id || docId),
    caseId: String(d.caseId || ''),
    caseName: String(d.caseName || ''),
    serviceId: d.serviceId ? String(d.serviceId) : undefined,
    serviceName: String(d.serviceName || ''),
    specialistId: typeof d.specialistId === 'number' && d.specialistId > 0 ? d.specialistId : undefined,
    specialistName: String(d.specialistName || ''),
    centerId: String(d.centerId || 'ABADEYA-005'),
    centerName: d.centerName ? String(d.centerName) : undefined,
    date: String(d.date || ''),
    time: String(d.time || ''),
    checkInTime: d.checkInTime ? String(d.checkInTime) : undefined,
    checkOutTime: d.checkOutTime ? String(d.checkOutTime) : undefined,
    attendanceStatus: (d.attendanceStatus as CaseSessionRecord['attendanceStatus']) || 'تم جلسة',
    method: (d.method as CaseSessionRecord['method']) || 'manual',
    lat: typeof d.lat === 'number' ? d.lat : undefined,
    lng: typeof d.lng === 'number' ? d.lng : undefined,
    distanceMeters: typeof d.distanceMeters === 'number' ? d.distanceMeters : undefined,
    photoDataUrl: d.photoDataUrl ? String(d.photoDataUrl) : undefined,
    linkedSessionId: typeof d.linkedSessionId === 'number' ? d.linkedSessionId : undefined,
    notes: d.notes ? String(d.notes) : undefined,
    recordedBy: d.recordedBy ? String(d.recordedBy) : undefined,
    createdAt: String(d.clientCreatedAt || new Date().toISOString()),
  };
}

function mapCaseAssessmentToFirestoreMutable(a: CaseAssessmentRecord) {
  return {
    id: sanitizeDocId(a.id, 'cass', 100),
    caseId: sanitizeDocId(a.caseId, 'case', 100),
    centerId: sanitizeDocId(a.centerId || 'ABADEYA-005', 'ctr', 64),
    assessmentDate: (a.assessmentDate || new Date().toISOString().slice(0, 10)).slice(0, 20),
    assessorName: (a.assessorName || 'أخصائي التقييم').slice(0, 120),
    isInitialIntake: Boolean(a.isInitialIntake),
    domainScoresJson: JSON.stringify(a.domainScores || []).slice(0, 12000),
    recommendations: (a.recommendations || '').slice(0, 4000),
    recommendedServicesJson: JSON.stringify(a.recommendedServices || []).slice(0, 2000),
    assignedSpecialistIdsJson: JSON.stringify(a.assignedSpecialistIds || []).slice(0, 1000),
    assignedSpecialistNamesJson: JSON.stringify(a.assignedSpecialistNames || []).slice(0, 2000),
    customFieldsJson: JSON.stringify(a.customFields || []).slice(0, 8000),
    clientUpdatedAt: (a.updatedAt || new Date().toISOString()).slice(0, 40),
    updatedAt: serverTimestamp(),
  };
}

function mapCaseAssessmentDoc(d: Record<string, unknown>, docId: string): CaseAssessmentRecord {
  return {
    id: String(d.id || docId),
    caseId: String(d.caseId || ''),
    centerId: String(d.centerId || 'ABADEYA-005'),
    assessmentDate: String(d.assessmentDate || ''),
    assessorName: String(d.assessorName || ''),
    isInitialIntake: Boolean(d.isInitialIntake),
    domainScores: safeJsonParse<CaseAssessmentDomainScore[]>(d.domainScoresJson, []),
    recommendations: String(d.recommendations || ''),
    recommendedServices: safeJsonParse<string[]>(d.recommendedServicesJson, []),
    assignedSpecialistIds: safeJsonParse<number[]>(d.assignedSpecialistIdsJson, []),
    assignedSpecialistNames: safeJsonParse<string[]>(d.assignedSpecialistNamesJson, []),
    customFields: safeJsonParse<CaseCustomFieldItem[]>(d.customFieldsJson, []),
    createdAt: String(d.clientCreatedAt || new Date().toISOString()),
    updatedAt: String(d.clientUpdatedAt || new Date().toISOString()),
  };
}

function mapCasePlanToFirestoreMutable(p: CasePlanRecord) {
  return {
    id: sanitizeDocId(p.id, 'cpln', 100),
    caseId: sanitizeDocId(p.caseId, 'case', 100),
    centerId: sanitizeDocId(p.centerId || 'ABADEYA-005', 'ctr', 64),
    planTitle: (p.planTitle || 'خطة تأهيلية').slice(0, 200),
    startDate: (p.startDate || new Date().toISOString().slice(0, 10)).slice(0, 20),
    endDate: (p.endDate || '').slice(0, 20),
    objectivesSummary: (p.objectivesSummary || '').slice(0, 4000),
    goalsJson: JSON.stringify(p.goals || []).slice(0, 14000),
    testResultsSummary: (p.testResultsSummary || '').slice(0, 4000),
    smartFieldsJson: JSON.stringify(p.smartFields || []).slice(0, 8000),
    reservedTabFieldsJson: JSON.stringify(p.reservedTabFields || []).slice(0, 8000),
    reservedSuggestions: (p.reservedSuggestions || '').slice(0, 3000),
    clientUpdatedAt: (p.updatedAt || new Date().toISOString()).slice(0, 40),
    updatedAt: serverTimestamp(),
  };
}

function mapCasePlanDoc(d: Record<string, unknown>, docId: string): CasePlanRecord {
  return {
    id: String(d.id || docId),
    caseId: String(d.caseId || ''),
    centerId: String(d.centerId || 'ABADEYA-005'),
    planTitle: String(d.planTitle || ''),
    startDate: String(d.startDate || ''),
    endDate: String(d.endDate || ''),
    objectivesSummary: String(d.objectivesSummary || ''),
    goals: safeJsonParse<CasePlanGoalItem[]>(d.goalsJson, []),
    testResultsSummary: String(d.testResultsSummary || ''),
    smartFields: safeJsonParse<CaseCustomFieldItem[]>(d.smartFieldsJson, []),
    reservedTabFields: safeJsonParse<CaseCustomFieldItem[]>(d.reservedTabFieldsJson, []),
    reservedSuggestions: d.reservedSuggestions ? String(d.reservedSuggestions) : undefined,
    createdAt: String(d.clientCreatedAt || new Date().toISOString()),
    updatedAt: String(d.clientUpdatedAt || new Date().toISOString()),
  };
}

function mapCaseAttachmentDoc(d: Record<string, unknown>, docId: string): CaseAttachmentRecord {
  return {
    id: String(d.id || docId),
    caseId: String(d.caseId || ''),
    centerId: String(d.centerId || 'ABADEYA-005'),
    category: String(d.category || 'أخرى'),
    title: String(d.title || ''),
    fileName: String(d.fileName || ''),
    mimeType: String(d.mimeType || 'application/octet-stream'),
    dataUrl: String(d.dataUrl || ''),
    sizeBytes: Number(d.sizeBytes) || 0,
    uploadedBy: String(d.uploadedBy || ''),
    uploadedAt: String(d.clientUploadedAt || new Date().toISOString()),
  };
}

export async function saveCloudCaseFile(record: CaseFileRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = sanitizeDocId(record.id, 'case', 100);
  const docRef = doc(db, 'cases', docId);
  const mutable = mapCaseFileToFirestoreMutable(record);
  try {
    if (isRemoteDocKnown('cases', docId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, {
        ...mutable,
        clientCreatedAt: (record.createdAt || new Date().toISOString()).slice(0, 40),
        ownerId: authRes.uid,
        createdAt: serverTimestamp(),
      });
      markRemoteDocKnown('cases', docId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cases/${docId}`);
  }
}

export async function saveCloudCaseService(record: CaseServiceRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = sanitizeDocId(record.id, 'csrv', 100);
  const docRef = doc(db, 'case_services', docId);
  const mutable = mapCaseServiceToFirestoreMutable(record);
  try {
    if (isRemoteDocKnown('case_services', docId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, {
        ...mutable,
        clientCreatedAt: (record.createdAt || new Date().toISOString()).slice(0, 40),
        ownerId: authRes.uid,
        createdAt: serverTimestamp(),
      });
      markRemoteDocKnown('case_services', docId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `case_services/${docId}`);
  }
}

export async function saveCloudCaseSession(record: CaseSessionRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = sanitizeDocId(record.id, 'csess', 100);
  const docRef = doc(db, 'case_sessions', docId);
  try {
    await setDoc(docRef, mapCaseSessionToFirestore(record, authRes.uid));
    markRemoteDocKnown('case_sessions', docId);
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `case_sessions/${docId}`);
  }
}

export async function saveCloudCaseAssessment(record: CaseAssessmentRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = sanitizeDocId(record.id, 'cass', 100);
  const docRef = doc(db, 'case_assessments', docId);
  const mutable = mapCaseAssessmentToFirestoreMutable(record);
  try {
    if (isRemoteDocKnown('case_assessments', docId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, {
        ...mutable,
        clientCreatedAt: (record.createdAt || new Date().toISOString()).slice(0, 40),
        ownerId: authRes.uid,
        createdAt: serverTimestamp(),
      });
      markRemoteDocKnown('case_assessments', docId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `case_assessments/${docId}`);
  }
}

export async function saveCloudCasePlan(record: CasePlanRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = sanitizeDocId(record.id, 'cpln', 100);
  const docRef = doc(db, 'case_plans', docId);
  const mutable = mapCasePlanToFirestoreMutable(record);
  try {
    if (isRemoteDocKnown('case_plans', docId)) {
      await updateDoc(docRef, mutable);
    } else {
      await setDoc(docRef, {
        ...mutable,
        clientCreatedAt: (record.createdAt || new Date().toISOString()).slice(0, 40),
        ownerId: authRes.uid,
        createdAt: serverTimestamp(),
      });
      markRemoteDocKnown('case_plans', docId);
    }
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `case_plans/${docId}`);
  }
}

export async function saveCloudCaseAttachment(record: CaseAttachmentRecord): Promise<void> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const docId = sanitizeDocId(record.id, 'catt', 100);
  const docRef = doc(db, 'case_attachments', docId);
  try {
    await setDoc(docRef, {
      id: docId,
      caseId: sanitizeDocId(record.caseId, 'case', 100),
      centerId: sanitizeDocId(record.centerId || 'ABADEYA-005', 'ctr', 64),
      category: (record.category || 'تقرير طبي').slice(0, 80),
      title: (record.title || 'مرفق').slice(0, 150),
      fileName: (record.fileName || 'file').slice(0, 140),
      mimeType: (record.mimeType || 'application/octet-stream').slice(0, 100),
      dataUrl: (record.dataUrl || '').slice(0, 460000),
      sizeBytes: Math.max(0, Number(record.sizeBytes) || 0),
      uploadedBy: (record.uploadedBy || 'المستخدم').slice(0, 120),
      clientUploadedAt: (record.uploadedAt || new Date().toISOString()).slice(0, 40),
      ownerId: authRes.uid,
      createdAt: serverTimestamp(),
    });
    markRemoteDocKnown('case_attachments', docId);
    incrementSparkWrites(1);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `case_attachments/${docId}`);
  }
}

export async function saveCloudCaseBundle(payload: {
  cases: CaseFileRecord[];
  services: CaseServiceRecord[];
  sessions: CaseSessionRecord[];
  assessments: CaseAssessmentRecord[];
  plans: CasePlanRecord[];
}): Promise<number> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) throw new Error('AUTH_CONNECTING');
  const uid = authRes.uid;
  const batch = writeBatch(db);
  const newlyKnown: string[] = [];
  let ops = 0;

  for (const c of payload.cases.slice(0, 120)) {
    if (ops >= 450) break;
    const docId = sanitizeDocId(c.id, 'case', 100);
    const refDoc = doc(db, 'cases', docId);
    const mutable = mapCaseFileToFirestoreMutable(c);
    if (isRemoteDocKnown('cases', docId)) {
      batch.update(refDoc, mutable);
    } else {
      batch.set(refDoc, {
        ...mutable,
        clientCreatedAt: (c.createdAt || new Date().toISOString()).slice(0, 40),
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
      newlyKnown.push(`cases/${docId}`);
    }
    ops++;
  }

  for (const s of payload.services.slice(0, 150)) {
    if (ops >= 465) break;
    const docId = sanitizeDocId(s.id, 'csrv', 100);
    const refDoc = doc(db, 'case_services', docId);
    const mutable = mapCaseServiceToFirestoreMutable(s);
    if (isRemoteDocKnown('case_services', docId)) {
      batch.update(refDoc, mutable);
    } else {
      batch.set(refDoc, {
        ...mutable,
        clientCreatedAt: (s.createdAt || new Date().toISOString()).slice(0, 40),
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
      newlyKnown.push(`case_services/${docId}`);
    }
    ops++;
  }

  for (const cs of payload.sessions.slice(-100)) {
    if (ops >= 480) break;
    const docId = sanitizeDocId(cs.id, 'csess', 100);
    if (isRemoteDocKnown('case_sessions', docId)) continue;
    batch.set(doc(db, 'case_sessions', docId), mapCaseSessionToFirestore(cs, uid));
    newlyKnown.push(`case_sessions/${docId}`);
    ops++;
  }

  for (const a of payload.assessments.slice(0, 80)) {
    if (ops >= 490) break;
    const docId = sanitizeDocId(a.id, 'cass', 100);
    const refDoc = doc(db, 'case_assessments', docId);
    const mutable = mapCaseAssessmentToFirestoreMutable(a);
    if (isRemoteDocKnown('case_assessments', docId)) {
      batch.update(refDoc, mutable);
    } else {
      batch.set(refDoc, {
        ...mutable,
        clientCreatedAt: (a.createdAt || new Date().toISOString()).slice(0, 40),
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
      newlyKnown.push(`case_assessments/${docId}`);
    }
    ops++;
  }

  for (const p of payload.plans.slice(0, 80)) {
    if (ops >= 498) break;
    const docId = sanitizeDocId(p.id, 'cpln', 100);
    const refDoc = doc(db, 'case_plans', docId);
    const mutable = mapCasePlanToFirestoreMutable(p);
    if (isRemoteDocKnown('case_plans', docId)) {
      batch.update(refDoc, mutable);
    } else {
      batch.set(refDoc, {
        ...mutable,
        clientCreatedAt: (p.createdAt || new Date().toISOString()).slice(0, 40),
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
      newlyKnown.push(`case_plans/${docId}`);
    }
    ops++;
  }

  if (ops === 0) return 0;
  try {
    await batch.commit();
    newlyKnown.forEach((p) => knownRemoteDocPaths.add(p));
    incrementSparkWrites(ops);
    return ops;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'case_bundle_sync');
  }
}

export async function fetchCloudCaseBundle(): Promise<{
  cases: CaseFileRecord[];
  services: CaseServiceRecord[];
  sessions: CaseSessionRecord[];
  assessments: CaseAssessmentRecord[];
  plans: CasePlanRecord[];
  attachments: CaseAttachmentRecord[];
}> {
  const authRes = await ensureSparkAnonymousAuth();
  if (!authRes.uid) {
    return { cases: [], services: [], sessions: [], assessments: [], plans: [], attachments: [] };
  }

  const fetchCol = async <T,>(
    colName: string,
    maxDocs: number,
    mapper: (d: Record<string, unknown>, id: string) => T
  ): Promise<T[]> => {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(maxDocs)));
      incrementSparkReads(Math.max(1, snap.size));
      return snap.docs.map((docSnap) => {
        markRemoteDocKnown(colName, docSnap.id);
        return mapper(docSnap.data() as Record<string, unknown>, docSnap.id);
      });
    } catch {
      return [];
    }
  };

  const [cases, services, sessions, assessments, plans, attachments] = await Promise.all([
    fetchCol('cases', 200, mapCaseFileDoc),
    fetchCol('case_services', 300, mapCaseServiceDoc),
    fetchCol('case_sessions', 300, mapCaseSessionDoc),
    fetchCol('case_assessments', 200, mapCaseAssessmentDoc),
    fetchCol('case_plans', 200, mapCasePlanDoc),
    fetchCol('case_attachments', 200, mapCaseAttachmentDoc),
  ]);

  return { cases, services, sessions, assessments, plans, attachments };
}

export async function deleteCloudCaseRecord(
  collectionName:
    | 'cases'
    | 'case_services'
    | 'case_sessions'
    | 'case_assessments'
    | 'case_plans'
    | 'case_attachments',
  docId: string
): Promise<void> {
  return deleteCloudDocument(collectionName, docId);
}




