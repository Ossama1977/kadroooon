export type Role = 'admin' | 'manager' | 'specialist' | 'worker' | 'observer';

export interface Center {
  id: string;
  name: string;
  city: string;
  managerName?: string;
  managerPhone?: string;
  whatsapp?: string;
  address?: string;
  phone?: string;
  lat: number;
  lng: number;
  radiusMeters: number; // Default 200m (and 100m strict GPS+QR check)
  workStartTime?: string; // e.g., "08:00"
  workEndTime?: string;   // e.g., "14:00"
  logoUrl?: string;
  isSuspended?: boolean;
  branchAccountCode?: string;
}

export interface CustomField {
  id: string;
  name: string;
}

export const FIXED_JOB_TITLES = [
  'مدير فني واداري',
  'اخصائي تنمية مهارات',
  'اخصائي تخاطب',
  'تكامل حسي',
  'اخصائي نفسي',
  'عامل مسانده',
] as const;

export type FixedJobTitle = (typeof FIXED_JOB_TITLES)[number] | 'مشرف عام' | 'مدير عام';

export type StaffAttachmentCategory =
  | 'صورة شخصية'
  | 'صورة البطاقة وش وظهر'
  | 'المؤهل'
  | 'الشهادات'
  | 'خبرات سابقة'
  | 'أخرى (PDF / صورة)';

export interface StaffAttachment {
  id: string;
  category: StaffAttachmentCategory;
  title: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
}

export interface PiiRevealAuditLog {
  id: string;
  staffId: number;
  staffName: string;
  centerId: string;
  fieldType: 'nationalId' | 'phone' | 'attachments';
  revealedBy: string;
  revealedAt: string;
  message: string;
}

export interface Staff {
  id: number;
  code?: string;
  name: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  authUid?: string;
  hierarchy: string; // 'مدير عام' | 'المشرف العام' | 'مدير المركز' | 'أخصائي' | 'خدمات معاونة'
  spec: string;      // التخصص التأهيلي
  jobTitle?: string; // الوظيفة المعتمدة من القائمة الثابتة
  centerId: string;
  shift?: string;
  salary?: number;
  nationalId?: string;
  nationalIdEncrypted?: string; // الرقم القومي مشفر (لا يعرض كاملاً في الواجهة)
  nationalIdLast4?: string;     // آخر 4 أرقام فقط للعرض المقنع
  bankAccountNumber?: string;   // رقم الحساب البنكي
  birthDate?: string;        // تاريخ الميلاد YYYY-MM-DD (مستخرج تلقائياً من الرقم القومي)
  city?: string;             // المدينة / المركز
  governorate?: string;      // المحافظة
  address?: string;          // العنوان التفصيلي
  qualification?: string;    // المؤهل الدراسي
  experience?: string;       // الخبرات السابقة
  certificates?: string;     // الشهادات والدورات التدريبية
  hireDate?: string;
  boundDeviceId?: string; // Device lock ID
  photoUrl?: string;
  idCardPhotoUrl?: string;   // صورة البطاقة الشخصية
  attachments?: StaffAttachment[]; // مرفقات ملف الموظف (مضغوطة)
  status?: 'نشط' | 'إجازة' | 'موقوف'; // حالة الموظف
  isArchived?: boolean;      // أرشفة ناعمة بدون حذف نهائي
  archivedAt?: string;
  archivedBy?: string;
  archiveReason?: string;
  managerNotes?: string;
  customValues?: Record<string, string>;
  permissionsMatrix?: {
    canPunch: boolean;
    canManageLeaves: boolean;
    canExportReports: boolean;
    canUnlinkDevice?: boolean;
  };
  // NEW ADDITION - لا تمسح القديم
  username?: string;
  customPassword?: string;
  passwordHash?: string;
  warnings?: StaffWarningEntry[];
  sharedDeviceBlocked?: boolean;
  transferHistory?: StaffTransferHistoryEntry[];
  // NEW ADDITION - لا تمسح القديم: First-time test tracking & optional profile state
  testStatus?: 'لم يعمل تيست' | 'عمل تيست' | 'جاهز للعمل';
  firstTimeTestCompletedAt?: string;
  profileSelfCompleted?: boolean;
  // NEW ADDITION - لا تمسح القديم: Specialist 4 program statuses
  specialistStatus?: SpecialistStatusValue;
  specialistStatusCode?: SpecialistStatusCode;
  specialistStatusUpdatedAt?: string;
  specialistStatusNotes?: string;
}

export interface StaffWarningEntry {
  id: string;
  date: string;
  reason: string;
  severity: 'تنبيه' | 'إنذار أول' | 'إنذار نهائي';
  issuedBy: string;
  createdAt: string;
}

export type InternalUserRole = 'مدير' | 'أخصائي' | 'إداري';

export interface InternalUserRecord {
  id: string;
  name: string;
  username: string;
  passwordHash: string;
  role: InternalUserRole;
  centerId: string;
  phone?: string;
  staffId?: number;
  boundDeviceId?: string;
  isActive?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface StaffTransferHistoryEntry {
  id: string;
  fromCenterId: string;
  fromCenterName: string;
  toCenterId: string;
  toCenterName: string;
  approvedBy: string;
  date: string;
  reason?: string;
}

export interface StaffArchiveLog {
  id: string;
  staffId: number;
  staffName: string;
  centerId: string;
  action: 'archive' | 'restore';
  reason?: string;
  performedBy: string;
  performedAt: string;
}

export interface AttendanceRecord {
  id: number;
  name: string;
  staffId?: number;
  centerId: string;
  type: 'حضور' | 'انصراف';
  time: string;
  timeWithSeconds?: string;
  date: string;
  delay: number; // minutes
  method: 'qr' | 'online' | 'manual' | 'gps' | 'gps_qr';
  distanceMeters?: number;
  isWithinGps?: boolean;
  locationVerified?: boolean;
  isApprovedException?: boolean;
  exceptionLabel?: string;
  exceptionApprovedBy?: string;
  approvalRef?: string;
  lat?: number;
  lng?: number;
  deviceId?: string;
  deviceType?: string;
  photoDataUrl?: string;
  faceVerified?: boolean;
  managerApprovalStatus?: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  qrToken?: string;
  idempotencyKey?: string;
  syncedToCloud?: boolean;
  notes?: string;
  // NEW ADDITION - لا تمسح القديم: Daily sessions & first-time test metadata
  employeeId?: number;
  branchId?: string;
  checkIn?: string;
  checkOut?: string;
  sessionsToday?: number;
  isFirstTimeTest?: boolean;
  testLabel?: string;
  testApprovedByManager?: boolean;
  testApprovedBy?: string;
  isOnline?: boolean;
  attendanceType?: 'normal' | 'online';
  exceptionFlag?: boolean;
  source?: string;
}

export interface OnlineAttendanceAuditLog {
  id: string;
  action: 'ONLINE_ATTENDANCE_REGISTERED';
  userId: string;
  userName: string;
  userPhone: string;
  branchId: string;
  branchName: string;
  role: string;
  punchType: 'حضور' | 'انصراف';
  date: string;
  time: string;
  timestamp: string;
  lat?: number;
  lng?: number;
  distanceMeters?: number;
  deviceId?: string;
  deviceType?: string;
}

export type PermissionType = 'استئذان ساعات' | 'غياب ليوم محدد' | 'غياب لفترة (إجازة)';
export type PermissionStatus = 'معلق' | 'مقبول' | 'مرفوض';

export interface PermissionRequest {
  id: number;
  staffName: string;
  staffId?: number;
  centerId: string;
  type: PermissionType;
  from: string;
  to: string;
  reason: string;
  status: PermissionStatus;
  createdAt: string;
  reviewedBy?: string;
}

export interface WorkRules {
  shiftStartHour: number;
  shiftStartMinute: number;
  shiftEndHour: number;
  monthStartDay: number;
  graceMinutes: number;
  penalties: string;
  gpsRadiusMeters: number; // 200m
}

export interface UserAccount {
  name: string;
  phone: string;
  email?: string;
  authUid?: string;
  password?: string;
  role: Role;
  centerId?: string;
  hierarchy: string;
  boundDeviceId?: string;
  isBranchAccount?: boolean;
  isDeveloperAdmin?: boolean;
  isGeneralManager?: boolean;
  isObserver?: boolean;
  staffId?: number;
  photoUrl?: string;
  whatsapp?: string;
  generatedLinkToken?: string;
  rememberToken?: string;
  // NEW ADDITION - لا تمسح القديم
  copyCode?: string;
  username?: string;
  personalPin?: string;
  isSharedDevice?: boolean;
}

export interface SpecialistSession {
  id: number;
  title: string;
  specialistId?: number;
  specialistName: string;
  category: string;
  date: string;
  time: string;
  centerId?: string;
  centerName: string;
  status: 'قادمة' | 'جارية' | 'مكتملة';
  casesCount: number;
  specialistStatus?: SpecialistStatusValue;
  notes?: string;
}

export interface MonthlyAttendanceStat {
  month: string;
  rate: number;
}

export type NewDesignAccent =
  | 'rose'
  | 'purple'
  | 'blue'
  | 'emerald'
  | 'yellow'
  | 'orange'
  | 'gold';

export type NewDesignLanguage = 'ar' | 'en' | 'es' | 'fr' | 'de';
export type NewDesignFontScale = 'sm' | 'md' | 'lg' | 'xl';
export type NewDesignUiStyle = 'rounded' | 'soft' | 'crisp';

export interface NewDesignNotificationSettings {
  push: boolean;
  messages: boolean;
  reportsPromos: boolean;
  sound: boolean;
  vibration: boolean;
}

export interface NewDesignConfig {
  enabled: boolean;
  darkMode: boolean;
  accent: NewDesignAccent;
  fontScale: NewDesignFontScale;
  uiStyle: NewDesignUiStyle;
  language: NewDesignLanguage;
  privacyMode: 'branch_only' | 'everyone' | 'managers_only';
  securityLevel: 'standard' | 'strict_device_lock';
  notifications: NewDesignNotificationSettings;
}

export type EntityDetailTarget =
  | { kind: 'session'; data: SpecialistSession }
  | { kind: 'attendance'; data: AttendanceRecord }
  | { kind: 'permission'; data: PermissionRequest }
  | { kind: 'notification'; data: SmartNotification };

export type ThemeMode = 'dark' | 'light' | 'royal';
export type AccentColor = 'gold' | 'blue' | 'emerald' | 'violet';
export type TextDensity = 'compact' | 'normal' | 'large';
export type FontFamily = 'cairo' | 'alexandria' | 'tajawal';
export type FontSize = 'normal' | 'large' | 'xlarge';
export type NavLayout = 'sidebar' | 'topbar' | 'compact';
export type ButtonStyle = 'rounded' | 'pill' | 'sharp';

export interface ThemeConfig {
  mode: ThemeMode;
  accent: AccentColor;
  density: TextDensity;
  fontFamily?: FontFamily;
  fontSize?: FontSize;
  navLayout?: NavLayout;
  buttonStyle?: ButtonStyle;
}

export type QrShiftType = 'morning' | 'evening' | 'emergency';

export interface QrSessionRecord {
  id: string;
  centerId: string;
  shiftType: QrShiftType;
  token: string;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  createdAt: string;
}

export type NotificationCategory =
  | 'late_alert'
  | 'absence_alert'
  | 'gps_approval'
  | 'daily_report'
  | 'storage_alert'
  | 'device_alert'
  | 'sync_test_complete';

export interface SmartNotification {
  id: string;
  centerId?: string;
  staffName?: string;
  category: NotificationCategory;
  title: string;
  message: string;
  phone?: string;
  isRead: boolean;
  createdAt: string;
  // NEW ADDITION - لا تمسح القديم
  isSyncSuccess?: boolean;
  syncBadgeText?: string;
}

export interface BackupEntry {
  id: string;
  label: string;
  backupType: 'auto_midnight' | 'manual' | 'pre_cleanup';
  sizeBytes: number;
  countsSummary?: string;
  createdAt: string;
}

export interface ArchivedReport {
  id: string;
  centerId: string;
  reportDate: string;
  periodType: 'daily' | 'monthly' | 'annual';
  presentCount: number;
  absentCount: number;
  lateCount: number;
  attendanceRate: number;
  summaryText: string;
  createdAt: string;
}

export type VersionRoleType =
  | 'نسخة مدير'
  | 'نسخة أخصائي'
  | 'نسخة عامل'
  | 'نسخة مركز'
  | 'نسخة لجهاز المركز لتسجيل الحضور عليها'
  | 'متابع'
  | 'مدير عام'
  | 'موظف'
  | 'مشرف'
  | 'مدير فرع'
  | 'أدمن';

export interface GeneratedAppLink {
  id: string;
  token: string;
  employeeId?: number;
  employeeName: string;
  centerId: string;
  roleType: VersionRoleType;
  phone: string;
  whatsapp: string;
  username?: string;
  activationCode?: string;
  isActivated?: boolean;
  activatedAt?: string;
  activationCodeUsedCount?: number;
  photoUrl?: string;
  boundDeviceId?: string;
  // NEW ADDITION - لا تمسح القديم
  copyCode?: string;
  deviceType?: string;
  registeredPassword?: string;
  accountRegistered?: boolean;
  unauthorizedAttemptCount?: number;
  lastUnauthorizedAttemptAt?: string;
  lastUnauthorizedDevice?: string;
  // NEW ADDITION - لا تمسح القديم: Profile completion & First-time test completion flags
  profileSetupDone?: boolean;
  firstTimeTestDone?: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type FirebaseConnectionState = 'connected' | 'syncing' | 'offline';

export interface FirebaseStorageStats {
  usedBytes: number;
  quotaBytes: number; // 1 GB Free Plan
  usedGB: number;
  percent: number;
  isWarning80: boolean;
  isCritical95: boolean;
  mediaBlocked: boolean;
  breakdown: {
    photosBytes: number;
    recordsBytes: number;
    backupsBytes: number;
    otherBytes: number;
  };
}

// ============================================================================
// NEW ADDITION - لا تمسح القديم
// Additive Layer Types (Visits, Transfers, Secret Abadeya Exceptions, Flags)
// ============================================================================
export interface FieldVisitRecord {
  id: string;
  visitorName: string;
  visitorRole: string;
  centerId: string;
  centerName: string;
  visitType: 'auto_access' | 'field_visit';
  deviceLabel: string;
  pageName?: string;
  notes?: string;
  date: string;
  time: string;
  ownerId?: string;
  createdAt: string;
}

export interface StaffTransferRecord {
  id: string;
  staffId: number;
  staffName: string;
  fromCenterId: string;
  fromCenterName: string;
  toCenterId: string;
  toCenterName: string;
  requestedBy: string;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  decisionDate?: string;
  createdAt: string;
}

export interface ExceptionalAttendanceRecord {
  id: string;
  staffId: number;
  staffName: string;
  centerId: 'ABADEYA-005';
  branchTag: 'الأبعادية';
  type: 'حضور' | 'انصراف';
  reason: string;
  time: string;
  timeWithSeconds?: string;
  date: string;
  lat?: number;
  lng?: number;
  locationLabel?: string;
  isExceptional: true;
  ownerId: string;
  createdAt: string;
  // NEW ADDITION - لا تمسح القديم
  label?: string;
  isDeveloperOnline?: boolean;
  visibleToSupervisors?: boolean;
}

export interface AppLayerFlags {
  designMode: 'new' | 'classic';
  structureMode: 'new' | 'old';
  loginMode: 'internal_auth' | 'mobile_otp' | 'legacy';
  rememberSession30Days: boolean;
  sessionExpiresAt?: number;
  globalSessionEpoch?: number;
}

// NEW ADDITION - لا تمسح القديم: Specialist Statuses (حالي نشط | منقطع | انتظار | أنهى برامجه)
export type SpecialistStatusValue = 'حالي نشط' | 'منقطع' | 'انتظار' | 'أنهى برامجه';

export type SpecialistStatusCode =
  | 'STS-ACTIVE'
  | 'STS-DISCONTINUED'
  | 'STS-WAITING'
  | 'STS-COMPLETED';

export interface SpecialistStatusDefinition {
  value: SpecialistStatusValue;
  code: SpecialistStatusCode;
  title: string;
  shortLabel: string;
  description: string;
  operationalRules: string[];
  badgeClasses: string;
  cardBorderClasses: string;
  dotColorClass: string;
  sortOrder: number;
}

export interface SpecialistStatusRecord {
  id: string;
  staffId: number;
  staffName: string;
  centerId: string;
  centerName?: string;
  status: SpecialistStatusValue;
  statusCode: SpecialistStatusCode;
  notes?: string;
  updatedBy?: string;
  updatedAt: string;
}

// ============================================================================
// NEW ADDITION - لا تمسح القديم
// Smart Case Profile Ecosystem Types:
// cases, case_services, case_sessions, case_assessments, case_plans, case_attachments
// ============================================================================

export type CaseStatusValue = 'نشط' | 'انتظار' | 'متوقف' | 'أكمل برامجه' | 'متابعة';

export interface CaseFileRecord {
  id: string;
  caseCode?: string;
  name: string;
  birthDate: string;
  age?: number;
  nationalId?: string;
  nationalIdLast4?: string;
  gender?: 'ذكر' | 'أنثى';
  city: string;
  governorate: string;
  address: string;
  phone: string;
  whatsapp?: string;
  guardianName?: string;
  diagnosis: string;
  school?: string;
  status: CaseStatusValue;
  centerId: string;
  centerName?: string;
  managerName?: string;
  servicesCount?: number;
  sessionsPerServiceSummary?: string;
  draftState: 'draft' | 'final';
  notes?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CaseScheduleSlot {
  id: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room?: string;
}

export interface CaseServiceRecord {
  id: string;
  caseId: string;
  centerId: string;
  serviceName: string;
  sessionsPerWeek: number;
  totalPlannedSessions: number;
  completedSessions: number;
  specialistId: number;
  specialistName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  scheduleSlots?: CaseScheduleSlot[];
  isActive: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type CaseSessionAttendanceStatus = 'تم جلسة' | 'حضور' | 'انصراف' | 'منقطع' | 'غياب';

export interface CaseSessionRecord {
  id: string;
  caseId: string;
  caseName: string;
  serviceId?: string;
  serviceName: string;
  specialistId?: number;
  specialistName: string;
  centerId: string;
  centerName?: string;
  date: string;
  time: string;
  checkInTime?: string;
  checkOutTime?: string;
  attendanceStatus: CaseSessionAttendanceStatus;
  method: 'manual' | 'gps' | 'camera_qr' | 'gps_qr';
  lat?: number;
  lng?: number;
  distanceMeters?: number;
  photoDataUrl?: string;
  linkedSessionId?: number;
  notes?: string;
  recordedBy?: string;
  createdAt: string;
}

export interface CaseAssessmentDomainScore {
  domain: string;
  score: number;
  maxScore: number;
  level: string;
  notes: string;
}

export interface CaseCustomFieldItem {
  id: string;
  label: string;
  value: string;
  fieldType?: 'text' | 'number' | 'select' | 'date';
}

export interface CaseAssessmentRecord {
  id: string;
  caseId: string;
  centerId: string;
  assessmentDate: string;
  assessorName: string;
  isInitialIntake: boolean;
  domainScores: CaseAssessmentDomainScore[];
  recommendations: string;
  recommendedServices: string[];
  assignedSpecialistIds: number[];
  assignedSpecialistNames: string[];
  customFields: CaseCustomFieldItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CasePlanGoalItem {
  id: string;
  domain: string;
  goalTitle: string;
  targetDate: string;
  progressPercent: number;
  resultStatus: 'لم يبدأ' | 'قيد التنفيذ' | 'محقق جزئياً' | 'محقق بالكامل';
  testResultNote?: string;
}

export interface CasePlanRecord {
  id: string;
  caseId: string;
  centerId: string;
  planTitle: string;
  startDate: string;
  endDate: string;
  objectivesSummary: string;
  goals: CasePlanGoalItem[];
  testResultsSummary: string;
  smartFields: CaseCustomFieldItem[];
  reservedTabFields: CaseCustomFieldItem[];
  reservedSuggestions?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CaseAttachmentRecord {
  id: string;
  caseId: string;
  centerId: string;
  category: string;
  title: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
}
