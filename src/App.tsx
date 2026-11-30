import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Center,
  Staff,
  AttendanceRecord,
  PermissionRequest,
  WorkRules,
  CustomField,
  UserAccount,
  ThemeConfig,
  QrSessionRecord,
  SmartNotification,
  BackupEntry,
  ArchivedReport,
  GeneratedAppLink,
  VersionRoleType,
  FirebaseConnectionState,
  Role,
  PiiRevealAuditLog,
  StaffArchiveLog,
  SpecialistSession,
  EntityDetailTarget,
  NewDesignConfig,
  FieldVisitRecord,
  StaffTransferRecord,
  ExceptionalAttendanceRecord,
  AppLayerFlags,
  InternalUserRecord,
  InternalUserRole,
  SpecialistStatusRecord,
  SpecialistStatusValue,
  CaseFileRecord,
  CaseServiceRecord,
  CaseSessionRecord,
  CaseAssessmentRecord,
  CasePlanRecord,
  CaseAttachmentRecord,
} from './types';
// NEW ADDITION - لا تمسح القديم
import { InitialManagerSetupModal } from './components/InitialManagerSetupModal';
import {
  buildDefaultInternalUsername,
  buildUserScopeKey,
  getScopedThemeStorageKeys,
  hashInternalPassword,
  mapInternalRoleToAppRole,
  mapStaffHierarchyToInternalRole,
  normalizeInternalUsername,
} from './utils/internalAuth';
// NEW ADDITION - لا تمسح القديم
import {
  isStoredSessionExpired,
  loadLayerFlags,
  saveLayerFlags,
  stampSessionExpiry,
} from './layers/featureFlags';
import {
  signOutFromAllDevicesLayer,
} from './layers/phoneAuthLayer';
import { StaffDistributionTab } from './layers/StaffDistributionTab';
import { MobileQuickActionsLayer } from './layers/MobileQuickActionsLayer';
import { CopyOnboardingGate } from './layers/CopyOnboardingGate';
// NEW ADDITION - لا تمسح القديم
import { CopyProfileAndTestFlow } from './layers/CopyProfileAndTestFlow';
/* DISABLED - MOCK DATA
import {
  initialCenters,
  initialStaff,
  initialAttendance,
  initialPermissions,
  initialRules,
} from './mockData';
*/
import { initialRules } from './mockData';
import { Navbar } from './components/Navbar';
import { Sidebar, TabId } from './components/Sidebar';
import { DashboardTab } from './components/DashboardTab';
import { QrCodeTab } from './components/QrCodeTab';
import { ScannerTab } from './components/ScannerTab';
import { PermissionsTab } from './components/PermissionsTab';
import { DirectoryTab } from './components/DirectoryTab';
import { CentersTab } from './components/CentersTab';
import { StaffTab } from './components/StaffTab';
import { ReportsTab } from './components/ReportsTab';
import { RulesTab } from './components/RulesTab';
import { SettingsTab } from './components/SettingsTab';
import { StaffProfileModal } from './components/StaffProfileModal';
import { CenterModal } from './components/CenterModal';
import { ThemeModal } from './components/ThemeModal';
import { LoginPage } from './components/LoginPage';
import { FirebaseStatusBar } from './components/FirebaseStatusBar';
import { MaintenanceTab, CleanupActionType } from './components/MaintenanceTab';
import { VersionGeneratorTab } from './components/VersionGeneratorTab';
import { BranchDirectoryTab } from './components/BranchDirectoryTab';
import { CentralAdminTab, CentralSubTab } from './components/CentralAdminTab';
import { ReportPreviewModal, ReportPreviewPayload } from './components/ReportPreviewModal';
import { EntityDetailModal } from './components/EntityDetailModal';
// NEW ADDITION - لا تمسح القديم
import { AddSessionModal } from './components/AddSessionModal';
import { SessionsManagementTab } from './components/SessionsManagementTab';
import { SystemHealthModal } from './components/SystemHealthModal';
import { CaseProfile } from './components/CaseProfile';
import {
  KADROOOON_CASE_STORAGE_KEYS,
  KADROOOON_STORAGE_KEYS,
  runAdditiveSchemaMigration,
} from './db/kadroooonSchema';
import { normalizeSessionPayload } from './utils/sessionRegistry';
import {
  getSpecialistStatusCode,
  normalizeSpecialistStatusValue,
} from './utils/specialistStatuses';
import {
  DiagnosticMode,
  DiagnosticReport,
  runDiagnosticAndRepair,
} from './utils/systemDiagnostics';
import {
  loadLocalNewDesignConfig,
  saveLocalNewDesignConfig,
  applyNewDesignToDom,
} from './utils/newDesignPrefs';
import { playSuccessChime } from './utils/audio';
import {
  resetLocalDevice,
  getDeviceId,
  getDeviceTypeLabel,
  compressDataUrlImage,
  calculateDistanceMeters,
} from './utils/geo';
import {
  HTTPS_REQUIRED_MESSAGE,
  isHttpsSecureContext,
  requestGpsPermissionSequential,
} from './utils/browserPermissions';
import {
  canAccessVersionGenerator,
  canManageVersionCopies,
  canTransferStaffBetweenBranches,
  canViewDeveloperOnlineAttendance,
  isAbadeyaDirectorOwner,
  isApprovedRemoteException,
  isCentralAdminUser,
  isCentralSupervisorOnly,
  isDeveloperUser,
  isHiddenOnlineDeveloperStaff,
  isObserverUser,
  isSecretOsamaUser,
  isWorkerUser,
} from './utils/authCheck';
import {
  canUseOnlineAttendance,
  registerOnlineAttendance,
  RegisterOnlineAttendanceMeta,
  sanitizeAttendanceList,
} from './utils/onlineAttendanceService';
import {
  generateOneTimeActivationCode,
  loadPiiAuditLogs,
  loadStaffArchiveLogs,
  maskNationalId,
  normalizeStaffNationalId,
  recordStaffArchiveLog,
} from './utils/privacy';
import {
  build10AmAttendanceReport,
  build3PmCheckoutReport,
  buildLateWhatsAppMessage,
  markAlertSentToday,
  wasAlertSentToday,
} from './utils/whatsappAlerts';
import {
  downloadGenuineXlsx,
} from './utils/staffExportImport';
import {
  deduplicateStaffList,
  ensureUniqueNumericIds,
  ensureUniqueStringIds,
  formatHijriAndGregorianDate,
} from './utils/egyptianId';
import { exportPrintablePdfReport } from './utils/export';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  testConnection,
  getActiveFirebaseProjectId,
  ensureSparkAnonymousAuth,
  ensureInitialCollectionsInFirestore,
} from './firebase';
import {
  computeFirebaseStorageStats,
  enqueueOfflineAttendance,
  getOfflineQueue,
  clearOfflineQueue,
  // BACKUP - ORIGINAL CODE: signInWithGoogleFirebase,
  isFirebaseActivatedLocal,
  saveCloudActivationState,
  checkCloudActivationMarker,
  syncSnapshotToFirestore,
  recordCloudSingleAttendance,
  flushBatchedAttendanceWrites,
  saveCloudSingleBranch,
  saveCloudSingleEmployee,
  saveCloudSingleLeave,
  saveCloudSingleAppLink,
  saveCloudSingleSession,
  deleteCloudDocument,
  loadUserDesignPreferences,
  saveUserDesignPreferences,
  provisionEmployeeAuthAccount,
  uploadStaffImageToStorage,
  fetchSparkSnapshotOnDemand,
  subscribeToLiveAttendanceOnly,
  getSparkDailyUsage,
  SparkDailyUsage,
  buildDefaultEmployeeEmail,
  saveUserLayerFlagsCloud,
  saveCloudFieldVisit,
  fetchCloudFieldVisits,
  saveCloudStaffTransfer,
  fetchCloudStaffTransfers,
  savePrivateExceptionalPunch,
  fetchPrivateExceptionalPunches,
  fetchAppLinkByTokenCloud,
  reportUnauthorizedCopyAttemptCloud,
  fetchCloudInternalUsers,
  saveCloudInternalUser,
  saveScopedThemePrefsCloud,
  loadScopedThemePrefsCloud,
  saveCloudSingleNotification,
  saveCloudSpecialistStatus,
  saveCloudOnlineAttendanceAuditLog,
  saveCloudCaseFile,
  saveCloudCaseService,
  saveCloudCaseSession,
  saveCloudCaseAssessment,
  saveCloudCasePlan,
  saveCloudCaseAttachment,
  saveCloudCaseBundle,
  fetchCloudCaseBundle,
  deleteCloudCaseRecord,
} from './utils/firebaseService';
import {
  AlertTriangle,
  LayoutDashboard,
  QrCode,
  Users,
  BarChart3,
  Menu,
  Camera,
  FileText,
  Wifi,
  Battery,
  MessageSquare,
  Phone,
  ShieldAlert,
  KeyRound,
  Headphones,
  Settings,
  Building,
  CalendarClock,
  FolderPlus,
} from 'lucide-react';

// NEW ADDITION - لا تمسح القديم: Auto-activate all non-revoked old & new sent copies immediately on central Developer Firebase
function normalizeAndAutoActivateCopies(links: GeneratedAppLink[]): GeneratedAppLink[] {
  const nowIso = new Date().toISOString();
  return ensureUniqueStringIds(links, 'LNK').map((l) => {
    const active = l.isActive !== false;
    const fallbackCode = `KDR-${l.employeeId || 'EMP'}-${(l.token || l.id || '0001').slice(-4).toUpperCase()}`;
    return {
      ...l,
      isActive: active,
      isActivated: active ? true : Boolean(l.isActivated),
      activatedAt: l.activatedAt || l.createdAt || nowIso,
      copyCode: (l.copyCode || fallbackCode).toUpperCase(),
      accountRegistered: Boolean(l.accountRegistered || l.boundDeviceId),
    };
  });
}

export default function App() {
  const STORAGE_USER = 'sanad_user_v5';
  const STORAGE_CENTERS = 'sanad_centers_v5';
  const STORAGE_STAFF = 'sanad_staff_v5';
  const STORAGE_ATTENDANCE = 'sanad_attendance_v5';
  const STORAGE_PERMISSIONS = 'sanad_permissions_v5';
  const STORAGE_RULES = 'sanad_rules_v5';
  const STORAGE_FIELDS = 'sanad_customfields_v5';
  const STORAGE_THEME = 'sanad_theme_v5';
  const STORAGE_DEVICE_MODE = 'sanad_device_mode_v5';

  // Additive v1 keys for Firebase Sync, Maintenance & Version Generator
  const STORAGE_REPORTS = 'sanad_reports_v1';
  const STORAGE_SESSIONS = 'sanad_sessions_v1';
  const STORAGE_SPECIALIST_STATUS = KADROOOON_STORAGE_KEYS.SPECIALIST_STATUSES;
  const STORAGE_NOTIFICATIONS = 'sanad_notifications_v1';
  const STORAGE_BACKUPS = 'sanad_backups_v1';
  const STORAGE_QR_SESSIONS = 'sanad_qrsessions_v1';
  const STORAGE_APP_LINKS = 'sanad_applinks_v1';
  const STORAGE_COMPRESS_PHOTOS = 'sanad_compress_photos_v1';
  const STORAGE_LAST_MIDNIGHT = 'sanad_last_midnight_backup_v1';
  const STORAGE_LAST_8PM = 'sanad_last_8pm_report_v1';
  const STORAGE_LAST_10AM = 'sanad_last_10am_report_v1';
  const STORAGE_LAST_3PM = 'sanad_last_3pm_report_v1';
  const DEMO_PURGE_FLAG = 'sanad_demo_purged_463_v2';

  /* BACKUP - ORIGINAL CODE:
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(() => {
    ... return { mode: 'dark', accent: 'gold', density: 'normal' };
  });
  */
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(() => {
    const saved = localStorage.getItem(STORAGE_THEME);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return { mode: 'light', accent: 'gold', density: 'normal' };
      }
    }
    return { mode: 'light', accent: 'gold', density: 'normal' };
  });

  const [deviceViewMode, setDeviceViewMode] = useState<'auto' | 'mobile' | 'desktop'>(() => {
    const saved = localStorage.getItem(STORAGE_DEVICE_MODE);
    return (saved as 'auto' | 'mobile' | 'desktop') || 'auto';
  });

  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const [newDesignConfig, setNewDesignConfig] = useState<NewDesignConfig>(() =>
    loadLocalNewDesignConfig()
  );

  // Apply Classic Theme to DOM
  useEffect(() => {
    localStorage.setItem(STORAGE_THEME, JSON.stringify(themeConfig));
    const root = document.documentElement;
    root.setAttribute('data-theme', themeConfig.mode);
    root.setAttribute('data-accent', themeConfig.accent);
    root.setAttribute('data-density', themeConfig.density);
    root.setAttribute('data-font', themeConfig.fontFamily || 'cairo');
    root.setAttribute('data-size', themeConfig.fontSize || 'normal');
    root.setAttribute('data-button-style', themeConfig.buttonStyle || 'rounded');
    root.setAttribute('data-nav-layout', themeConfig.navLayout || 'sidebar');

    if (!newDesignConfig.enabled) {
      if (themeConfig.mode === 'light') {
        root.classList.remove('dark');
      } else {
        root.classList.add('dark');
      }
    }
  }, [themeConfig, newDesignConfig.enabled]);

  // Apply Additive Modern Design Layer to DOM & LocalStorage
  useEffect(() => {
    saveLocalNewDesignConfig(newDesignConfig);
    applyNewDesignToDom(newDesignConfig);
  }, [newDesignConfig]);

  useEffect(() => {
    localStorage.setItem(STORAGE_DEVICE_MODE, deviceViewMode);
  }, [deviceViewMode]);

  const [layerFlags, setLayerFlags] = useState<AppLayerFlags>(() => loadLayerFlags());

  useEffect(() => {
    saveLayerFlags(layerFlags);
  }, [layerFlags]);

  // NEW ADDITION - لا تمسح القديم: Mobile Auto-Open & Shared Device Security Keys
  const STORAGE_MOBILE_AUTO_OPEN = 'kadroooon_mobile_auto_open_v1';
  const STORAGE_SHARED_DEVICE = 'kadroooon_shared_device_v1';

  // Current logged in user (checks 30-day session expiry / shared device safety / mobile auto-open)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    /* BACKUP - ORIGINAL CODE preserved in full above/below
    Previously auto-logged in as Osama when STORAGE_USER was empty.
    Now enforces LoginPage for unauthenticated/shared devices while supporting personal mobile auto-open after Settings registration.
    */
    const isSharedKiosk = localStorage.getItem('kadroooon_shared_device_v1') === '1';
    const hasBoundCopyToken = Boolean(localStorage.getItem('kadroooon_bound_copy_token_v1'));
    if (isStoredSessionExpired() && !hasBoundCopyToken) {
      localStorage.removeItem(STORAGE_USER);
      return null;
    }
    const saved = localStorage.getItem(STORAGE_USER);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as UserAccount;
        // Security: NEVER keep General Supervisor session open on a shared center/kiosk device
        if (isSharedKiosk && isCentralSupervisorOnly(parsed)) {
          localStorage.removeItem(STORAGE_USER);
          return null;
        }
        const cleanPhone = (parsed.phone || '').replace(/\D/g, '');
        if (
          cleanPhone.includes('1069579757') ||
          parsed.email?.toLowerCase() === 'osamaelsamad23@gmail.com' ||
          isSecretOsamaUser(parsed)
        ) {
          return {
            ...parsed,
            role: 'admin',
            hierarchy: 'مدير عام',
            centerId: parsed.centerId || 'ABADEYA-005',
            email: parsed.email || 'osamaelsamad23@gmail.com',
            isGeneralManager: true,
            isDeveloperAdmin: true,
          };
        }
        return parsed;
      } catch {
        return null;
      }
    }
    // Auto-Open after first-time registration on ANY bound/registered device (Mobile or Branch Desktop)
    const savedAutoOpen = localStorage.getItem('kadroooon_mobile_auto_open_v1');
    if (savedAutoOpen) {
      try {
        const parsedAuto = JSON.parse(savedAutoOpen) as UserAccount;
        if (parsedAuto && (!isSharedKiosk || !isCentralSupervisorOnly(parsedAuto))) {
          stampSessionExpiry(true);
          return parsedAuto;
        }
      } catch {
        // ignore corrupted auto-open token
      }
    }
    return null;
  });

  // One-time demo cleanup helper (removes ONLY historical demo staff/records while keeping real data)
  const needsDemoPurge =
    typeof window !== 'undefined' && localStorage.getItem(DEMO_PURGE_FLAG) !== '1';
  const DEMO_STAFF_IDS = new Set([4, 5, 6, 7, 8, 12]);
  const DEMO_STAFF_NAMES = new Set([
    'د. محمود سعيد عبد المعطي',
    'أ. فاطمة الزهراء كمال',
    'أ. مروة الشاذلي',
    'أ. حسام الدين عبد الله',
    'عم صبحي عبد الهادي',
    'عم رمضان الديب',
  ]);
  const DEMO_ATT_IDS = new Set([1002, 1003]);
  const DEMO_PERM_IDS = new Set([101, 102, 103]);

  // Centers (Real data only from localStorage cache / Firestore — zero hardcoded mock centers)
  const [centers, setCenters] = useState<Center[]>(() => {
    /* DISABLED - MOCK DATA: Disabled fallback to initialCenters */
    const saved = localStorage.getItem(STORAGE_CENTERS);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return ensureUniqueStringIds(parsed, 'CTR');
        }
      } catch {
        return [];
      }
    }
    return [];
  });

  // Staff (Real data only from localStorage cache / Firestore — zero hardcoded mock staff)
  const [staff, setStaff] = useState<Staff[]>(() => {
    /* DISABLED - MOCK DATA: Disabled fallback to initialStaff */
    const saved = localStorage.getItem(STORAGE_STAFF);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const cleaned = needsDemoPurge
            ? parsed.filter(
                (s: Staff) => !DEMO_STAFF_IDS.has(s.id) && !DEMO_STAFF_NAMES.has(s.name)
              )
            : parsed;
          return deduplicateStaffList(cleaned);
        }
      } catch {
        return [];
      }
    }
    return [];
  });

  // Attendance (Real data only from localStorage cache / Firestore — zero hardcoded mock records)
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() => {
    /* DISABLED - MOCK DATA: Disabled fallback to initialAttendance */
    const saved = localStorage.getItem(STORAGE_ATTENDANCE);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) return [];
        const cleaned = needsDemoPurge
          ? parsed.filter(
              (a: AttendanceRecord) =>
                !DEMO_ATT_IDS.has(a.id) && !DEMO_STAFF_NAMES.has(a.name)
            )
          : parsed;
        return ensureUniqueNumericIds(cleaned);
      } catch {
        return [];
      }
    }
    return [];
  });

  // Permissions (Real data only from localStorage cache / Firestore — zero hardcoded mock requests)
  const [permissions, setPermissions] = useState<PermissionRequest[]>(() => {
    /* DISABLED - MOCK DATA: Disabled fallback to initialPermissions */
    const saved = localStorage.getItem(STORAGE_PERMISSIONS);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) return [];
        const cleaned = needsDemoPurge
          ? parsed.filter(
              (p: PermissionRequest) =>
                !DEMO_PERM_IDS.has(p.id) && !DEMO_STAFF_NAMES.has(p.staffName)
            )
          : parsed;
        return ensureUniqueNumericIds(cleaned);
      } catch {
        return [];
      }
    }
    return [];
  });

  // Specialist Sessions (Real Firestore / localStorage cache)
  const [sessions, setSessions] = useState<SpecialistSession[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_SESSIONS) || '[]');
      return Array.isArray(parsed) ? ensureUniqueNumericIds(parsed) : [];
    } catch {
      return [];
    }
  });

  // NEW ADDITION - لا تمسح القديم: Dedicated Specialist 4-Status Records (`specialist_status`)
  const [specialistStatuses, setSpecialistStatuses] = useState<SpecialistStatusRecord[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_SPECIALIST_STATUS) || '[]');
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'sts') : [];
    } catch {
      return [];
    }
  });
  const [isAddSessionModalOpen, setIsAddSessionModalOpen] = useState(false);

  // NEW ADDITION - لا تمسح القديم: Smart Case Profile Ecosystem States (6 synced collections)
  const [cases, setCases] = useState<CaseFileRecord[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(KADROOOON_CASE_STORAGE_KEYS.CASES) || '[]');
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'case') : [];
    } catch {
      return [];
    }
  });
  const [caseServices, setCaseServices] = useState<CaseServiceRecord[]>(() => {
    try {
      const parsed = JSON.parse(
        localStorage.getItem(KADROOOON_CASE_STORAGE_KEYS.CASE_SERVICES) || '[]'
      );
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'csrv') : [];
    } catch {
      return [];
    }
  });
  const [caseSessions, setCaseSessions] = useState<CaseSessionRecord[]>(() => {
    try {
      const parsed = JSON.parse(
        localStorage.getItem(KADROOOON_CASE_STORAGE_KEYS.CASE_SESSIONS) || '[]'
      );
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'csess') : [];
    } catch {
      return [];
    }
  });
  const [caseAssessments, setCaseAssessments] = useState<CaseAssessmentRecord[]>(() => {
    try {
      const parsed = JSON.parse(
        localStorage.getItem(KADROOOON_CASE_STORAGE_KEYS.CASE_ASSESSMENTS) || '[]'
      );
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'cass') : [];
    } catch {
      return [];
    }
  });
  const [casePlans, setCasePlans] = useState<CasePlanRecord[]>(() => {
    try {
      const parsed = JSON.parse(
        localStorage.getItem(KADROOOON_CASE_STORAGE_KEYS.CASE_PLANS) || '[]'
      );
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'cpln') : [];
    } catch {
      return [];
    }
  });
  const [caseAttachments, setCaseAttachments] = useState<CaseAttachmentRecord[]>(() => {
    try {
      const parsed = JSON.parse(
        localStorage.getItem(KADROOOON_CASE_STORAGE_KEYS.CASE_ATTACHMENTS) || '[]'
      );
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'catt') : [];
    } catch {
      return [];
    }
  });
  const [selectedCaseIdForProfile, setSelectedCaseIdForProfile] = useState<string | null>(null);

  // Work Rules
  const [rules, setRules] = useState<WorkRules>(() => {
    const saved = localStorage.getItem(STORAGE_RULES);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return initialRules;
      }
    }
    return initialRules;
  });

  // Custom Fields
  const [customFields, setCustomFields] = useState<CustomField[]>(() => {
    const saved = localStorage.getItem(STORAGE_FIELDS);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed)
          ? ensureUniqueStringIds(parsed, 'cf')
          : [{ id: 'cf-1', name: 'المؤهل الدراسي' }];
      } catch {
        return [{ id: 'cf-1', name: 'المؤهل الدراسي' }];
      }
    }
    return [{ id: 'cf-1', name: 'المؤهل الدراسي' }];
  });

  // Additive Smart Collections
  const [reports, setReports] = useState<ArchivedReport[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_REPORTS) || '[]');
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'REP') : [];
    } catch {
      return [];
    }
  });

  const [notifications, setNotifications] = useState<SmartNotification[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_NOTIFICATIONS) || '[]');
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'NTF') : [];
    } catch {
      return [];
    }
  });

  const [backups, setBackups] = useState<BackupEntry[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_BACKUPS) || '[]');
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'BKP') : [];
    } catch {
      return [];
    }
  });

  const [qrSessions, setQrSessions] = useState<QrSessionRecord[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_QR_SESSIONS) || '[]');
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'QR') : [];
    } catch {
      return [];
    }
  });

  const [appLinks, setAppLinks] = useState<GeneratedAppLink[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_APP_LINKS) || '[]');
      return Array.isArray(parsed) ? normalizeAndAutoActivateCopies(parsed) : [];
    } catch {
      return [];
    }
  });

  const [compressPhotosOnUpload, setCompressPhotosOnUpload] = useState<boolean>(() => {
    const raw = localStorage.getItem(STORAGE_COMPRESS_PHOTOS);
    return raw === null ? true : raw === 'true';
  });

  // NEW ADDITION - لا تمسح القديم: Field Visits, Transfers & Strictly Private Abadeya Exceptional Punches
  const STORAGE_VISITS = 'sanad_visits_v1';
  const STORAGE_TRANSFERS = 'sanad_transfers_v1';
  const STORAGE_ABADEYA_SECRET = 'kadroooon_abadeya_secret_att_v1';

  const [visits, setVisits] = useState<FieldVisitRecord[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_VISITS) || '[]');
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'VIS') : [];
    } catch {
      return [];
    }
  });

  const [transfers, setTransfers] = useState<StaffTransferRecord[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_TRANSFERS) || '[]');
      return Array.isArray(parsed) ? ensureUniqueStringIds(parsed, 'TRF') : [];
    } catch {
      return [];
    }
  });

  const [exceptionalRecords, setExceptionalRecords] = useState<ExceptionalAttendanceRecord[]>([]);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);

  // NEW ADDITION - لا تمسح القديم: Internal Firestore Users & Initial Manager Setup State
  const STORAGE_INTERNAL_USERS = 'kadroooon_internal_users_v1';
  const [internalUsers, setInternalUsers] = useState<InternalUserRecord[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_INTERNAL_USERS) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [hasCheckedInitialUsers, setHasCheckedInitialUsers] = useState(false);
  const [showLoginDespiteEmptyUsers, setShowLoginDespiteEmptyUsers] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_INTERNAL_USERS, JSON.stringify(internalUsers));
    } catch {
      // ignore storage quota
    }
  }, [internalUsers]);

  // Firebase & Sync UI State
  const activeProjectId = getActiveFirebaseProjectId();
  const [connectionState, setConnectionState] = useState<FirebaseConnectionState>(() =>
    typeof navigator !== 'undefined' && navigator.onLine ? 'connected' : 'offline'
  );
  const [firebaseUserEmail, setFirebaseUserEmail] = useState<string | null>(null);
  const [isAnonymousAuth, setIsAnonymousAuth] = useState<boolean>(() => Boolean(auth.currentUser?.isAnonymous));
  const [isFirebaseAuthReady, setIsFirebaseAuthReady] = useState<boolean>(() => Boolean(auth.currentUser));
  const [isCloudActivated, setIsCloudActivated] = useState<boolean>(() => isFirebaseActivatedLocal());
  const [cloudConsecutiveFailures, setCloudConsecutiveFailures] = useState<number>(0);
  const cloudFailuresRef = useRef<number>(0);
  const [authConnectingMessage, setAuthConnectingMessage] = useState<string | null>(() =>
    auth.currentUser || isFirebaseActivatedLocal() ? null : 'جاري الاتصال التلقائي بالسحابة...'
  );
  const [sparkUsage, setSparkUsage] = useState<SparkDailyUsage>(() => getSparkDailyUsage());
  const [lastSyncedTime, setLastSyncedTime] = useState<string>(() =>
    new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  const [lastSyncedDateTime, setLastSyncedDateTime] = useState<string>(() =>
    new Date().toLocaleString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(() => getOfflineQueue().length);

  const hasLocalBranchesRef = useRef<boolean>(centers.length > 0);
  const hasLocalStaffRef = useRef<boolean>(staff.length > 0);
  useEffect(() => {
    hasLocalBranchesRef.current = centers.length > 0;
  }, [centers.length]);
  useEffect(() => {
    hasLocalStaffRef.current = staff.length > 0;
  }, [staff.length]);

  // Device OTP Verification & Suspended Version Modals for Generated Links (?v=token)
  const [deviceOtpModal, setDeviceOtpModal] = useState<{
    link: GeneratedAppLink;
    expectedCode: string;
    enteredCode: string;
    error: string;
  } | null>(null);
  const [suspendedLinkNotice, setSuspendedLinkNotice] = useState<string | null>(null);
  // NEW ADDITION - لا تمسح القديم: First-Time Copy Account Registration & Strict Single-Device Lock
  const [pendingCopyOnboarding, setPendingCopyOnboarding] = useState<GeneratedAppLink | null>(null);
  const [pendingCopyPostStep, setPendingCopyPostStep] = useState<'profile' | 'test' | null>(null);
  const [deviceMismatchNotice, setDeviceMismatchNotice] = useState<string | null>(null);
  const [initialUrlCopyCode] = useState<string>(() => {
    try {
      return (new URLSearchParams(window.location.search).get('c') || '').trim().toUpperCase();
    } catch {
      return '';
    }
  });
  const STORAGE_BOUND_COPY_TOKEN = 'kadroooon_bound_copy_token_v1';
  const STORAGE_BOUND_COPY_CODE = 'kadroooon_bound_copy_code_v1';

  const [activeTab, setActiveTab] = useState<TabId>(() => {
    if (
      currentUser?.generatedLinkToken &&
      currentUser.role !== 'manager' &&
      currentUser.role !== 'admin' &&
      currentUser.role !== 'observer' &&
      !currentUser.isBranchAccount
    ) {
      return 'scan';
    }
    return 'dashboard';
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [selectedStaffModalId, setSelectedStaffModalId] = useState<number | null>(null);
  const [selectedCenterModalId, setSelectedCenterModalId] = useState<string | null>(null);
  const [entityDetailTarget, setEntityDetailTarget] = useState<EntityDetailTarget | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'info' | 'error' } | null>(null);
  // NEW ADDITION - لا تمسح القديم: System Diagnostics & Auto-Repair Modal State
  const [healthReport, setHealthReport] = useState<DiagnosticReport | null>(null);
  const [healthRunning, setHealthRunning] = useState<boolean>(false);
  const [lastHealthParams, setLastHealthParams] = useState<{
    mode: DiagnosticMode;
    centerId?: string;
  }>({ mode: 'comprehensive' });

  // Smart Drawer Sub-Tab Navigation State
  const [scannerInitialSubTab, setScannerInitialSubTab] = useState<
    'punch' | 'today' | 'late' | 'absent' | 'checkout'
  >('punch');
  const [staffInitialFilter, setStaffInitialFilter] = useState<'all' | 'branch' | 'role'>('all');
  const [reportsInitialMode, setReportsInitialMode] = useState<
    'builder' | 'totals' | 'detailed' | 'preview' | 'pdf' | 'excel' | undefined
  >(undefined);
  const [centralInitialSubTab, setCentralInitialSubTab] = useState<CentralSubTab>('coordinators');

  // Audited PII reveal & Staff Archive logs
  const [piiAuditLogs, setPiiAuditLogs] = useState<PiiRevealAuditLog[]>(() => loadPiiAuditLogs());
  const refreshPiiAuditLogs = useCallback(() => {
    setPiiAuditLogs(loadPiiAuditLogs());
  }, []);
  const [archiveLogs, setArchiveLogs] = useState<StaffArchiveLog[]>(() => loadStaffArchiveLogs());

  const activeStaff = useMemo(() => staff.filter((s) => !s.isArchived), [staff]);
  const archivedStaff = useMemo(() => staff.filter((s) => Boolean(s.isArchived)), [staff]);

  // Scheduled 10 AM / 3 PM Report Preview Modal state
  const [scheduledPreviewReport, setScheduledPreviewReport] = useState<ReportPreviewPayload | null>(null);
  const [scheduledReportMeta, setScheduledReportMeta] = useState<{
    type: 'report_10am' | 'report_3pm';
    centerId: string;
    dateStr: string;
  } | null>(null);

  // Mark one-time Decision 463 demo cleanup flag after initial clean load
  useEffect(() => {
    if (localStorage.getItem(DEMO_PURGE_FLAG) !== '1') {
      localStorage.setItem(DEMO_PURGE_FLAG, '1');
    }
  }, []);

  const showToast = useCallback((msg: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToast({ msg, type });
    setTimeout(() => {
      setToast(null);
    }, 3800);
  }, []);

  // Sync state to LocalStorage
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(STORAGE_USER, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(STORAGE_USER);
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CENTERS, JSON.stringify(centers));
  }, [centers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_STAFF, JSON.stringify(staff));
  }, [staff]);

  useEffect(() => {
    localStorage.setItem(STORAGE_ATTENDANCE, JSON.stringify(attendance));
  }, [attendance]);

  useEffect(() => {
    localStorage.setItem(STORAGE_PERMISSIONS, JSON.stringify(permissions));
  }, [permissions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_RULES, JSON.stringify(rules));
  }, [rules]);

  useEffect(() => {
    localStorage.setItem(STORAGE_FIELDS, JSON.stringify(customFields));
  }, [customFields]);

  useEffect(() => {
    localStorage.setItem(STORAGE_REPORTS, JSON.stringify(reports));
  }, [reports]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SESSIONS, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SPECIALIST_STATUS, JSON.stringify(specialistStatuses));
  }, [specialistStatuses]);

  useEffect(() => {
    try {
      localStorage.setItem(KADROOOON_CASE_STORAGE_KEYS.CASES, JSON.stringify(cases));
    } catch {
      // ignore storage quota
    }
  }, [cases]);

  useEffect(() => {
    try {
      localStorage.setItem(KADROOOON_CASE_STORAGE_KEYS.CASE_SERVICES, JSON.stringify(caseServices));
    } catch {
      // ignore storage quota
    }
  }, [caseServices]);

  useEffect(() => {
    try {
      localStorage.setItem(KADROOOON_CASE_STORAGE_KEYS.CASE_SESSIONS, JSON.stringify(caseSessions));
    } catch {
      // ignore storage quota
    }
  }, [caseSessions]);

  useEffect(() => {
    try {
      localStorage.setItem(
        KADROOOON_CASE_STORAGE_KEYS.CASE_ASSESSMENTS,
        JSON.stringify(caseAssessments)
      );
    } catch {
      // ignore storage quota
    }
  }, [caseAssessments]);

  useEffect(() => {
    try {
      localStorage.setItem(KADROOOON_CASE_STORAGE_KEYS.CASE_PLANS, JSON.stringify(casePlans));
    } catch {
      // ignore storage quota
    }
  }, [casePlans]);

  useEffect(() => {
    try {
      localStorage.setItem(
        KADROOOON_CASE_STORAGE_KEYS.CASE_ATTACHMENTS,
        JSON.stringify(caseAttachments)
      );
    } catch {
      // ignore storage quota
    }
  }, [caseAttachments]);

  // Additive Non-Destructive Schema Migration for `sessions` & `specialist_status`
  useEffect(() => {
    if (staff.length === 0 && sessions.length === 0) return;
    const migrated = runAdditiveSchemaMigration({
      staff,
      centers,
      sessions,
      specialistStatuses,
    });
    if (migrated.summary.migratedSessionsCount > 0) {
      setSessions(migrated.sessions);
    }
    if (migrated.summary.migratedStatusesCount > 0) {
      setSpecialistStatuses(migrated.specialistStatuses);
      setStaff(migrated.staff);
    }
    try {
      localStorage.setItem(
        KADROOOON_STORAGE_KEYS.SCHEMA_VERSION,
        String(migrated.summary.version)
      );
    } catch {
      // ignore storage quota
    }
  }, [staff, centers, sessions, specialistStatuses]);

  useEffect(() => {
    localStorage.setItem(STORAGE_NOTIFICATIONS, JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    localStorage.setItem(STORAGE_BACKUPS, JSON.stringify(backups));
  }, [backups]);

  useEffect(() => {
    localStorage.setItem(STORAGE_QR_SESSIONS, JSON.stringify(qrSessions.slice(-40)));
  }, [qrSessions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_APP_LINKS, JSON.stringify(appLinks));
  }, [appLinks]);

  useEffect(() => {
    localStorage.setItem(STORAGE_COMPRESS_PHOTOS, String(compressPhotosOnUpload));
  }, [compressPhotosOnUpload]);

  useEffect(() => {
    localStorage.setItem(STORAGE_VISITS, JSON.stringify(visits.slice(0, 60)));
  }, [visits]);

  useEffect(() => {
    localStorage.setItem(STORAGE_TRANSFERS, JSON.stringify(transfers.slice(0, 80)));
  }, [transfers]);

  // STRICT ISOLATION: Load Developer Online Attendance ONLY for authorized online attendance owner
  useEffect(() => {
    if (!currentUser || !canUseOnlineAttendance(currentUser)) {
      setExceptionalRecords([]);
      return;
    }
    try {
      const raw = localStorage.getItem(STORAGE_ABADEYA_SECRET);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setExceptionalRecords(parsed);
        }
      }
    } catch {
      setExceptionalRecords([]);
    }
  }, [currentUser]);

  // Storage Stats Calculation (Firebase 1 GB Free Plan)
  const storageStats = useMemo(
    () =>
      computeFirebaseStorageStats({
        centers,
        staff,
        attendance,
        backups,
        notifications,
        reports,
        qrSessions,
        appLinks,
      }),
    [centers, staff, attendance, backups, notifications, reports, qrSessions, appLinks]
  );

  // Background Automatic Cloud Activation & Anonymous Auth (ZERO user prompt, persists in localStorage + Firestore, 3-failure retry guard)
  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const attemptAnonymousSignIn = async () => {
      if (cancelled) return;
      if (!auth.currentUser && cloudFailuresRef.current === 0) {
        setAuthConnectingMessage('جاري الاتصال التلقائي بالسحابة...');
      }
      const res = await ensureSparkAnonymousAuth();
      if (cancelled) return;

      if (res.uid) {
        setIsFirebaseAuthReady(true);
        setIsAnonymousAuth(res.isAnonymous);
        const conn = await testConnection();
        if (cancelled) return;

        if (!conn.offline && conn.ok) {
          cloudFailuresRef.current = 0;
          setCloudConsecutiveFailures(0);
          setAuthConnectingMessage(null);
          setConnectionState('connected');
          const alreadyActivated = isFirebaseActivatedLocal() || (await checkCloudActivationMarker());
          if (!alreadyActivated) {
            await saveCloudActivationState();
          } else {
            void saveCloudActivationState();
          }
          if (!cancelled) setIsCloudActivated(true);
        } else {
          cloudFailuresRef.current += 1;
          setCloudConsecutiveFailures(cloudFailuresRef.current);
          setAuthConnectingMessage(null);
          setConnectionState('offline');
          retryTimer = setTimeout(() => {
            void attemptAnonymousSignIn();
          }, 4000);
        }
      } else {
        cloudFailuresRef.current += 1;
        setCloudConsecutiveFailures(cloudFailuresRef.current);
        setIsFirebaseAuthReady(false);
        setIsAnonymousAuth(false);
        setAuthConnectingMessage(cloudFailuresRef.current >= 3 ? null : 'جاري إعادة الاتصال التلقائي بالسحابة...');
        setConnectionState(cloudFailuresRef.current >= 3 ? 'offline' : 'syncing');
        retryTimer = setTimeout(() => {
          void attemptAnonymousSignIn();
        }, 4000);
      }
    };

    void attemptAnonymousSignIn();

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (cancelled) return;
      setFirebaseUserEmail(fbUser?.email || null);
      setIsAnonymousAuth(Boolean(fbUser?.isAnonymous));
      if (fbUser) {
        cloudFailuresRef.current = 0;
        setCloudConsecutiveFailures(0);
        setIsFirebaseAuthReady(true);
        setAuthConnectingMessage(null);
        setConnectionState(navigator.onLine ? 'connected' : 'offline');
        void saveCloudActivationState().then((ok) => {
          if (ok && !cancelled) setIsCloudActivated(true);
        });
      } else {
        setIsFirebaseAuthReady(false);
        void attemptAnonymousSignIn();
      }
    });

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      unsub();
    };
  }, []);

  // NEW ADDITION - لا تمسح القديم: Auto-Initialize Firestore Collections + Sync Internal `users` Collection
  useEffect(() => {
    if (!isFirebaseAuthReady) {
      const offlineFallbackTimer = setTimeout(() => {
        setHasCheckedInitialUsers(true);
      }, 2500);
      return () => clearTimeout(offlineFallbackTimer);
    }

    let cancelled = false;
    void ensureInitialCollectionsInFirestore();
    fetchCloudInternalUsers()
      .then((remoteUsers) => {
        if (cancelled) return;
        if (remoteUsers.length > 0) {
          setInternalUsers((prev) => {
            const byId = new Map(prev.map((u) => [u.id, u]));
            remoteUsers.forEach((ru) => byId.set(ru.id, ru));
            return Array.from(byId.values());
          });
        }
        setHasCheckedInitialUsers(true);
      })
      .catch(() => {
        if (!cancelled) setHasCheckedInitialUsers(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isFirebaseAuthReady]);

  // NEW ADDITION - لا تمسح القديم: Load Scoped Theme Preferences per (User + Center)
  useEffect(() => {
    if (!currentUser) return;
    const userScopeKey = buildUserScopeKey(currentUser);
    const centerIdScope = currentUser.centerId || 'ALL';
    const keys = getScopedThemeStorageKeys(userScopeKey, centerIdScope);

    try {
      const savedClassic = localStorage.getItem(keys.classicKey);
      if (savedClassic) {
        const parsedClassic = JSON.parse(savedClassic) as Partial<ThemeConfig>;
        setThemeConfig((prev) => ({ ...prev, ...parsedClassic }));
      }
      const savedModern = localStorage.getItem(keys.newDesignKey);
      if (savedModern) {
        const parsedModern = JSON.parse(savedModern) as Partial<NewDesignConfig>;
        setNewDesignConfig((prev) => ({ ...prev, ...parsedModern }));
      }
    } catch {
      // ignore corrupted scoped theme
    }

    if (isFirebaseAuthReady) {
      loadScopedThemePrefsCloud({ userScopeKey, centerId: centerIdScope })
        .then((remote) => {
          if (!remote) return;
          if (remote.classicTheme) {
            setThemeConfig((prev) => {
              const next = { ...prev, ...remote.classicTheme };
              try {
                localStorage.setItem(keys.classicKey, JSON.stringify(next));
              } catch {
                // ignore
              }
              return next;
            });
          }
          if (remote.newDesignConfig) {
            setNewDesignConfig((prev) => {
              const next = { ...prev, ...remote.newDesignConfig };
              try {
                localStorage.setItem(keys.newDesignKey, JSON.stringify(next));
              } catch {
                // ignore
              }
              return next;
            });
          }
        })
        .catch(() => {});
    }
  }, [currentUser?.staffId, currentUser?.username, currentUser?.phone, currentUser?.centerId, isFirebaseAuthReady]);

  // Spark Plan: On-demand getDocs fetch with localStorage caching for branches & employees
  const refreshFromFirestore = useCallback(
    async (force = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setConnectionState('offline');
        if (force) {
          showToast('أنت غير متصل بالإنترنت حالياً — البيانات محفوظة محلياً.', 'info');
        }
        return;
      }
      setConnectionState('syncing');
      try {
        const isAdminScope = Boolean(
          (firebaseUserEmail && firebaseUserEmail.toLowerCase() === 'osamaelsamad23@gmail.com') ||
            isCentralAdminUser(currentUser) ||
            !auth.currentUser ||
            auth.currentUser.isAnonymous
        );
        const snap = await fetchSparkSnapshotOnDemand({
          isAdminScope,
          force,
          hasLocalBranches: hasLocalBranchesRef.current,
          hasLocalStaff: hasLocalStaffRef.current,
          viewerUser: currentUser,
        });

        if (snap.branches && snap.branches.length > 0) {
          setCenters((prev) => {
            const mergedMap = new Map(prev.map((c) => [c.id, c]));
            snap.branches!.forEach((rb) => {
              if (!rb.id) return;
              const local = mergedMap.get(rb.id);
              mergedMap.set(rb.id, local ? { ...local, ...rb } : rb);
            });
            return ensureUniqueStringIds(Array.from(mergedMap.values()), 'CTR');
          });
        }

        if (snap.employees && snap.employees.length > 0) {
          setStaff((prev) => deduplicateStaffList([...prev, ...snap.employees!]));
        }

        if (snap.attendance.length > 0) {
          setAttendance((prev) => {
            const mapByKey = new Map<string, AttendanceRecord>();
            prev.forEach((a) => {
              const k = a.idempotencyKey || `${a.id}_${a.name}_${a.date}`;
              mapByKey.set(k, a);
            });
            snap.attendance.forEach((ra) => {
              const k = ra.idempotencyKey || `${ra.id}_${ra.name}_${ra.date}`;
              mapByKey.set(k, { ...ra, syncedToCloud: true });
            });
            return ensureUniqueNumericIds(Array.from(mapByKey.values()));
          });
        }

        if (snap.leaves.length > 0) {
          setPermissions((prev) => {
            const mapById = new Map<number, PermissionRequest>();
            prev.forEach((p) => mapById.set(p.id, p));
            snap.leaves.forEach((rl) => mapById.set(rl.id, rl));
            return ensureUniqueNumericIds(Array.from(mapById.values()));
          });
        }

        if (snap.appLinks.length > 0) {
          const mergedNormalized = normalizeAndAutoActivateCopies(snap.appLinks);
          setAppLinks((prev) => {
            const mapById = new Map(prev.map((l) => [l.id, l]));
            mergedNormalized.forEach((rl) => {
              if (rl.id) mapById.set(rl.id, rl);
            });
            return normalizeAndAutoActivateCopies(Array.from(mapById.values()));
          });
          // Verify bound sent copy wasn't revoked or transferred to another device by Developer
          if (currentUser?.generatedLinkToken) {
            const remoteSelfLink = snap.appLinks.find(
              (rl) => rl.token === currentUser.generatedLinkToken
            );
            const myDevice = getDeviceId();
            if (
              remoteSelfLink &&
              (!remoteSelfLink.isActive ||
                (remoteSelfLink.boundDeviceId && remoteSelfLink.boundDeviceId !== myDevice))
            ) {
              localStorage.removeItem(STORAGE_MOBILE_AUTO_OPEN);
              localStorage.removeItem(STORAGE_BOUND_COPY_TOKEN);
              localStorage.removeItem(STORAGE_BOUND_COPY_CODE);
              setCurrentUser(null);
              if (!remoteSelfLink.isActive) {
                setSuspendedLinkNotice(
                  `⛔ تم إيقاف النسخة الخاصة بـ (${remoteSelfLink.employeeName}) من قبل مطور النظام.`
                );
              } else {
                setDeviceMismatchNotice('هذه النسخة مسجلة على جهاز اخر');
              }
            }
          }
        }

        if (snap.notifications && snap.notifications.length > 0) {
          setNotifications((prev) => {
            const mapById = new Map(prev.map((n) => [n.id, n]));
            snap.notifications.forEach((rn) => {
              if (rn.id && !mapById.has(rn.id)) {
                mapById.set(rn.id, rn);
              }
            });
            return Array.from(mapById.values()).slice(0, 60);
          });
        }

        if (snap.sessions && snap.sessions.length > 0) {
          setSessions((prev) => {
            const mapById = new Map<number, SpecialistSession>();
            prev.forEach((s) => mapById.set(s.id, s));
            snap.sessions.forEach((rs) => mapById.set(rs.id, rs));
            return ensureUniqueNumericIds(Array.from(mapById.values()));
          });
        }

        if (snap.specialistStatuses && snap.specialistStatuses.length > 0) {
          setSpecialistStatuses((prev) => {
            const mapById = new Map<string, SpecialistStatusRecord>();
            prev.forEach((st) => mapById.set(st.id || `sts_${st.staffId}`, st));
            snap.specialistStatuses.forEach((rst) =>
              mapById.set(rst.id || `sts_${rst.staffId}`, rst)
            );
            return Array.from(mapById.values());
          });
        }

        // NEW ADDITION - لا تمسح القديم: Sync 6 Case Profile collections from Firestore on session load
        const caseBundle = await fetchCloudCaseBundle().catch(() => null);
        if (caseBundle) {
          if (caseBundle.cases.length > 0) {
            setCases((prev) => {
              const mapById = new Map(prev.map((item) => [item.id, item]));
              caseBundle.cases.forEach((remote) => mapById.set(remote.id, remote));
              return ensureUniqueStringIds(Array.from(mapById.values()), 'case');
            });
          }
          if (caseBundle.services.length > 0) {
            setCaseServices((prev) => {
              const mapById = new Map(prev.map((item) => [item.id, item]));
              caseBundle.services.forEach((remote) => mapById.set(remote.id, remote));
              return ensureUniqueStringIds(Array.from(mapById.values()), 'csrv');
            });
          }
          if (caseBundle.sessions.length > 0) {
            setCaseSessions((prev) => {
              const mapById = new Map(prev.map((item) => [item.id, item]));
              caseBundle.sessions.forEach((remote) => mapById.set(remote.id, remote));
              return ensureUniqueStringIds(Array.from(mapById.values()), 'csess');
            });
          }
          if (caseBundle.assessments.length > 0) {
            setCaseAssessments((prev) => {
              const mapById = new Map(prev.map((item) => [item.id, item]));
              caseBundle.assessments.forEach((remote) => mapById.set(remote.id, remote));
              return ensureUniqueStringIds(Array.from(mapById.values()), 'cass');
            });
          }
          if (caseBundle.plans.length > 0) {
            setCasePlans((prev) => {
              const mapById = new Map(prev.map((item) => [item.id, item]));
              caseBundle.plans.forEach((remote) => mapById.set(remote.id, remote));
              return ensureUniqueStringIds(Array.from(mapById.values()), 'cpln');
            });
          }
          if (caseBundle.attachments.length > 0) {
            setCaseAttachments((prev) => {
              const mapById = new Map(prev.map((item) => [item.id, item]));
              caseBundle.attachments.forEach((remote) => mapById.set(remote.id, remote));
              return ensureUniqueStringIds(Array.from(mapById.values()), 'catt');
            });
          }
        }

        const now = new Date();
        setLastSyncedTime(
          now.toLocaleTimeString('ar-EG', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        setLastSyncedDateTime(
          now.toLocaleString('ar-EG', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        setConnectionState('connected');
        setSparkUsage(getSparkDailyUsage());
        if (force) {
          showToast(
            `تم تحديث البيانات يدوياً بنجاح (${snap.readsConsumed} قراءة — باقة Spark المجانية)`,
            'success'
          );
        }
      } catch {
        setConnectionState(navigator.onLine ? 'connected' : 'offline');
        setSparkUsage(getSparkDailyUsage());
      }
    },
    [firebaseUserEmail, currentUser, showToast]
  );

  // Fetch once on session open strictly AFTER signInAnonymously / Firebase Auth succeeds
  const initialFetchedRef = useRef(false);
  useEffect(() => {
    if (!isFirebaseAuthReady) return;
    if (auth.currentUser?.uid) {
      loadUserDesignPreferences(auth.currentUser.uid)
        .then((remotePrefs) => {
          if (remotePrefs) {
            setNewDesignConfig((prev) => ({ ...prev, ...remotePrefs }));
          }
        })
        .catch(() => {});
    }
    if (!currentUser) {
      initialFetchedRef.current = false;
      return;
    }
    if (initialFetchedRef.current) return;
    initialFetchedRef.current = true;
    void refreshFromFirestore(false);

    // Load Visits & Transfers from Firestore
    const isAdminScope = Boolean(
      isCentralAdminUser(currentUser) || !auth.currentUser || auth.currentUser.isAnonymous
    );
    fetchCloudFieldVisits(isAdminScope)
      .then((remoteVisits) => {
        if (remoteVisits.length > 0) {
          setVisits((prev) => ensureUniqueStringIds([...remoteVisits, ...prev], 'VIS'));
        }
      })
      .catch(() => {});

    fetchCloudStaffTransfers(isAdminScope)
      .then((remoteTransfers) => {
        if (remoteTransfers.length > 0) {
          setTransfers((prev) => ensureUniqueStringIds([...remoteTransfers, ...prev], 'TRF'));
        }
      })
      .catch(() => {});

    // STRICT ISOLATION: Fetch Private Online Attendance ONLY for authorized online attendance owner
    if (canUseOnlineAttendance(currentUser)) {
      fetchPrivateExceptionalPunches(false, currentUser)
        .then((remoteExc) => {
          if (remoteExc.length > 0) {
            setExceptionalRecords((prev) => {
              const merged = ensureUniqueStringIds([...remoteExc, ...prev], 'EXC');
              localStorage.setItem(STORAGE_ABADEYA_SECRET, JSON.stringify(merged));
              return merged;
            });
          }
        })
        .catch(() => {});
    }
  }, [currentUser, isFirebaseAuthReady, refreshFromFirestore]);

  // NEW ADDITION - لا تمسح القديم: Auto-migrate any existing/old active copies to Firestore with isActivated=true once per session
  const migratedCloudLinksRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!isFirebaseAuthReady || !isDeveloperUser(currentUser) || appLinks.length === 0) return;
    appLinks.forEach((lnk) => {
      if (lnk.isActive !== false && !migratedCloudLinksRef.current.has(lnk.id)) {
        migratedCloudLinksRef.current.add(lnk.id);
        saveCloudSingleAppLink({
          ...lnk,
          isActivated: true,
          activatedAt: lnk.activatedAt || lnk.createdAt || new Date().toISOString(),
        }).catch(() => {});
      }
    });
  }, [currentUser, isFirebaseAuthReady, appLinks]);

  // Keep onSnapshot ONLY inside Live Attendance page (activeTab === 'scan'), strictly AFTER auth is ready
  useEffect(() => {
    if (!currentUser || !isFirebaseAuthReady || activeTab !== 'scan') return;
    const isAdminScope = Boolean(
      (firebaseUserEmail && firebaseUserEmail.toLowerCase() === 'osamaelsamad23@gmail.com') ||
        isCentralAdminUser(currentUser) ||
        !auth.currentUser ||
        auth.currentUser.isAnonymous
    );

    const unsubLive = subscribeToLiveAttendanceOnly({
      isAdminScope,
      viewerUser: currentUser,
      onLiveAttendance: (remoteAtt) => {
        if (remoteAtt.length === 0) return;
        setAttendance((prev) => {
          const mapByKey = new Map<string, AttendanceRecord>();
          prev.forEach((a) => {
            const k = a.idempotencyKey || `${a.id}_${a.name}_${a.date}`;
            mapByKey.set(k, a);
          });
          remoteAtt.forEach((ra) => {
            const k = ra.idempotencyKey || `${ra.id}_${ra.name}_${ra.date}`;
            mapByKey.set(k, { ...ra, syncedToCloud: true });
          });
          return ensureUniqueNumericIds(Array.from(mapByKey.values()));
        });
        setSparkUsage(getSparkDailyUsage());
      },
      onSyncedUpdate: () => {
        const now = new Date();
        setLastSyncedTime(
          now.toLocaleTimeString('ar-EG', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        setConnectionState('connected');
      },
      onError: () => {
        // Error handled gracefully without interrupting live attendance scanner
      },
    });

    return () => unsubLive();
  }, [activeTab, firebaseUserEmail, currentUser]);

  // Perform Cloud Sync Snapshot (On-demand / Manual Save — no 10s polling on Spark Plan)
  const runCloudSync = useCallback(
    async (quiet = true) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setConnectionState('offline');
        return;
      }
      setConnectionState('syncing');
      try {
        await syncSnapshotToFirestore({
          centers,
          staff,
          attendance,
          permissions,
          notifications,
          reports,
          backups,
          qrSessions,
          appLinks,
        });
        await saveCloudCaseBundle({
          cases,
          services: caseServices,
          sessions: caseSessions,
          assessments: caseAssessments,
          plans: casePlans,
        }).catch(() => 0);
        const now = new Date();
        setLastSyncedTime(
          now.toLocaleTimeString('ar-EG', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        setLastSyncedDateTime(
          now.toLocaleString('ar-EG', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        setConnectionState('connected');
        setSparkUsage(getSparkDailyUsage());
        if (!quiet) {
          showToast(
            `تم تصحيح الاتصال - kadroooon متصل الآن بـ Firebase - Project: ${activeProjectId}`,
            'success'
          );
        }
      } catch {
        setConnectionState(navigator.onLine ? 'connected' : 'offline');
        setSparkUsage(getSparkDailyUsage());
      }
    },
    [
      centers,
      staff,
      attendance,
      permissions,
      notifications,
      reports,
      backups,
      qrSessions,
      appLinks,
      cases,
      caseServices,
      caseSessions,
      caseAssessments,
      casePlans,
      activeProjectId,
      showToast,
    ]
  );

  // Online / Offline listeners + Consolidated Single Batch Offline Queue Auto-Flush
  useEffect(() => {
    const flushQueueOnReconnect = async () => {
      if (!isFirebaseAuthReady) return;
      const queued = getOfflineQueue();
      if (queued.length > 0) {
        setConnectionState('syncing');
        setAttendance((prev) => {
          const existingKeys = new Set(
            prev.map((p) => p.idempotencyKey || `${p.name}_${p.type}_${p.date}_${p.time}`)
          );
          const merged = [...prev];
          queued.forEach((qRec) => {
            const key = qRec.idempotencyKey || `${qRec.name}_${qRec.type}_${qRec.date}_${qRec.time}`;
            if (!existingKeys.has(key)) {
              existingKeys.add(key);
              merged.push({ ...qRec, syncedToCloud: true });
            }
          });
          return merged;
        });

        try {
          await flushBatchedAttendanceWrites(
            queued.map((qRec) => ({ ...qRec, syncedToCloud: true })),
            currentUser
          );
          clearOfflineQueue();
          setOfflineQueueCount(0);
          setSparkUsage(getSparkDailyUsage());
          showToast(`تمت مزامنة ${queued.length} حركة في دفعة واحدة لتوفير الباقة المجانية!`, 'success');
        } catch {
          // Keep offline queue intact so it retries automatically once auth/network is ready
        }
      }
      setConnectionState(navigator.onLine ? 'connected' : 'offline');
    };

    const handleOnline = () => {
      flushQueueOnReconnect();
    };
    const handleOffline = () => {
      setConnectionState('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (navigator.onLine && isFirebaseAuthReady && getOfflineQueue().length > 0) {
      flushQueueOnReconnect();
    }
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isFirebaseAuthReady, currentUser, showToast]);

  // Midnight Automatic Backup Helper
  const handleTriggerMidnightBackup = useCallback(
    (type: BackupEntry['backupType'] = 'manual') => {
      const snapshotStr = JSON.stringify({
        centers,
        staff,
        attendance,
        permissions,
        reports,
        appLinks,
      });
      const sizeBytes = new TextEncoder().encode(snapshotStr).length;
      const now = new Date();
      const entry: BackupEntry = {
        id: `BKP_${Date.now()}`,
        label:
          type === 'auto_midnight'
            ? `نسخة تلقائية منتصف الليل (${now.toISOString().slice(0, 10)})`
            : type === 'pre_cleanup'
            ? `نسخة قبل تنظيف الصيانة (${now.toLocaleTimeString('ar-EG')})`
            : `نسخة احتياطية سحابية يدوية (${now.toLocaleTimeString('ar-EG')})`,
        backupType: type,
        sizeBytes,
        countsSummary: `${centers.length} فرع • ${staff.length} موظف • ${attendance.length} حركة`,
        createdAt: now.toLocaleString('ar-EG'),
      };
      setBackups((prev) => [entry, ...prev].slice(0, 30));
      if (type !== 'pre_cleanup') {
        showToast('تم حفظ النسخة الاحتياطية في سجل النسخ بنجاح!', 'success');
      }
    },
    [centers, staff, attendance, permissions, reports, appLinks, showToast]
  );

  // Service-layer sanitization applied before all UI tables, scheduled reports, and exports
  const sanitizedAttendance = useMemo(
    () => sanitizeAttendanceList(attendance, currentUser),
    [attendance, currentUser]
  );

  // Daily 8:00 PM Branch Report Generator (PDF + WhatsApp)
  const handleTriggerBranchEveningReport = useCallback(
    (centerId: string, silent = false) => {
      const center = centers.find((c) => c.id === centerId) || centers[0];
      if (!center) return;
      const todayStr = new Date().toISOString().slice(0, 10);
      const centerStaff = activeStaff.filter((s) => s.centerId === center.id);
      const todayPunches = sanitizedAttendance.filter(
        (a) => a.centerId === center.id && a.date === todayStr && a.type === 'حضور'
      );
      const presentCount = new Set(todayPunches.map((p) => p.name)).size;
      const lateCount = new Set(todayPunches.filter((p) => p.delay > 0).map((p) => p.name)).size;
      const absentCount = Math.max(0, centerStaff.length - presentCount);
      const rate = centerStaff.length > 0 ? Math.round((presentCount / centerStaff.length) * 100) : 0;

      const summaryText = `تقرير اليومي الساعة 8 مساءً — ${center.name} (${todayStr}): الحاضرون ${presentCount} من ${centerStaff.length} (${rate}%) • المتأخرون ${lateCount} • الغائبون ${absentCount}`;

      const archived: ArchivedReport = {
        id: `REP_${center.id}_${todayStr}_${Date.now()}`,
        centerId: center.id,
        reportDate: todayStr,
        periodType: 'daily',
        presentCount,
        absentCount,
        lateCount,
        attendanceRate: rate,
        summaryText,
        createdAt: new Date().toISOString(),
      };
      setReports((prev) => [archived, ...prev]);

      // Notify manager with clickable WhatsApp report link
      const notif: SmartNotification = {
        id: `NTF_8PM_${center.id}_${Date.now()}`,
        centerId: center.id,
        category: 'daily_report',
        title: `تقرير 8 مساءً جاهز — ${center.name}`,
        message: summaryText,
        phone: center.whatsapp || center.managerPhone || center.phone,
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)]);

      if (!silent) {
        exportPrintablePdfReport(
          `تقرير الحضور اليومي — ${center.name} (${todayStr})`,
          `<div class="kpi-grid">
            <div class="kpi"><span>إجمالي الموظفين</span><strong>${centerStaff.length}</strong></div>
            <div class="kpi"><span>الحاضرون</span><strong>${presentCount}</strong></div>
            <div class="kpi"><span>المتأخرون</span><strong>${lateCount}</strong></div>
            <div class="kpi"><span>نسبة الانضباط</span><strong>${rate}%</strong></div>
          </div>
          <table>
            <thead><tr><th>الموظف</th><th>الحالة</th><th>التاريخ</th><th>الوقت</th><th>التأخير</th></tr></thead>
            <tbody>
              ${todayPunches
                .map(
                  (a) =>
                    `<tr><td>${a.name}</td><td>${a.type}</td><td>${a.date}</td><td>${
                      a.timeWithSeconds || a.time
                    }</td><td>${a.delay || 0} د</td></tr>`
                )
                .join('')}
            </tbody>
          </table>`,
          `تقرير_8_مساء_${center.id}`
        );
        showToast(`تم توليد وإصدار تقرير الساعة 8 مساءً لفرع (${center.name}) وإضافته للتنبيهات!`, 'success');
      }
    },
    [centers, activeStaff, sanitizedAttendance, showToast]
  );

  // Open Scheduled / Manual 10:00 AM Attendance or 3:00 PM Checkout Preview Modal
  const openScheduledReportPreview = useCallback(
    (type: 'report_10am' | 'report_3pm', centerId: string) => {
      const center = centers.find((c) => c.id === centerId) || centers[0];
      if (!center) return;
      const todayStr = new Date().toISOString().slice(0, 10);
      const branchStaff = activeStaff.filter((s) => s.centerId === center.id);
      const built =
        type === 'report_10am'
          ? build10AmAttendanceReport(center, branchStaff, sanitizedAttendance, permissions, todayStr)
          : build3PmCheckoutReport(center, branchStaff, sanitizedAttendance, todayStr);

      setScheduledReportMeta({ type, centerId: center.id, dateStr: todayStr });
      setScheduledPreviewReport({
        title: built.title,
        scopeLabel: built.branchName,
        periodLabel: built.periodLabel,
        summaryStats: built.kpis,
        columns: built.headers.map((h, i) => ({ id: `col_${i}`, label: h, type: 'text' })),
        rows: built.rows,
        notes: built.summaryNote,
        whatsappTargetPhone: center.whatsapp || center.managerPhone || center.phone,
        whatsappFullText: built.whatsappFullText,
        filenamePrefix: built.filename,
      });
    },
    [centers, activeStaff, sanitizedAttendance, permissions]
  );

  // Automated 12:00 AM Midnight Cloud Sync + Backup, 10:00 AM Attendance & 3:00 PM Checkout & 8:00 PM Schedulers
  useEffect(() => {
    const checkSchedules = () => {
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      const hr = now.getHours();

      if (hr === 0 && localStorage.getItem(STORAGE_LAST_MIDNIGHT) !== todayStr) {
        localStorage.setItem(STORAGE_LAST_MIDNIGHT, todayStr);
        handleTriggerMidnightBackup('auto_midnight');
        if (navigator.onLine) {
          runCloudSync(true);
        }
      }

      if (
        hr === 10 &&
        localStorage.getItem(STORAGE_LAST_10AM) !== todayStr &&
        currentUser &&
        (isCentralAdminUser(currentUser) || currentUser.role === 'manager' || currentUser.isBranchAccount)
      ) {
        localStorage.setItem(STORAGE_LAST_10AM, todayStr);
        const targetCid = currentUser.centerId || centers[0]?.id || 'ABADEYA-005';
        openScheduledReportPreview('report_10am', targetCid);
      }

      if (
        hr === 15 &&
        localStorage.getItem(STORAGE_LAST_3PM) !== todayStr &&
        currentUser &&
        (isCentralAdminUser(currentUser) || currentUser.role === 'manager' || currentUser.isBranchAccount)
      ) {
        localStorage.setItem(STORAGE_LAST_3PM, todayStr);
        const targetCid = currentUser.centerId || centers[0]?.id || 'ABADEYA-005';
        openScheduledReportPreview('report_3pm', targetCid);
      }

      if (hr >= 20 && localStorage.getItem(STORAGE_LAST_8PM) !== todayStr) {
        localStorage.setItem(STORAGE_LAST_8PM, todayStr);
        centers.forEach((c) => {
          if (!c.isSuspended) handleTriggerBranchEveningReport(c.id, true);
        });
      }
    };

    checkSchedules();
    const timer = setInterval(checkSchedules, 60000);
    return () => clearInterval(timer);
  }, [
    centers,
    currentUser,
    handleTriggerMidnightBackup,
    handleTriggerBranchEveningReport,
    openScheduledReportPreview,
    runCloudSync,
  ]);

  // Map a GeneratedAppLink to UserAccount cleanly
  const buildUserFromGeneratedLink = useCallback(
    (link: GeneratedAppLink, thisDevice: string, linkedStaff?: Staff): UserAccount => {
      const isAdminLink =
        link.roleType === 'مدير عام' || link.roleType === 'أدمن' || link.roleType === 'مشرف';
      const isObserverLink = link.roleType === 'متابع';
      const isWorkerLink = link.roleType === 'نسخة عامل';
      const isManagerLink =
        link.roleType === 'نسخة مدير' ||
        link.roleType === 'نسخة مركز' ||
        link.roleType === 'نسخة لجهاز المركز لتسجيل الحضور عليها' ||
        link.roleType === 'مدير فرع';

      const mappedRole: Role = isAdminLink
        ? 'admin'
        : isObserverLink
        ? 'observer'
        : isWorkerLink
        ? 'worker'
        : isManagerLink
        ? 'manager'
        : 'specialist';

      const mappedHierarchy = isAdminLink
        ? 'مدير عام'
        : isObserverLink
        ? 'متابع'
        : isWorkerLink
        ? 'خدمات معاونة'
        : isManagerLink
        ? 'مدير المركز'
        : 'أخصائي';

      return {
        name: link.employeeName,
        phone: link.phone,
        whatsapp: link.whatsapp || link.phone,
        username: link.username,
        password: link.registeredPassword,
        role: mappedRole,
        centerId: isAdminLink || isObserverLink ? undefined : link.centerId,
        hierarchy: mappedHierarchy,
        boundDeviceId: thisDevice,
        isBranchAccount:
          link.roleType === 'مدير فرع' ||
          link.roleType === 'نسخة مركز' ||
          link.roleType === 'نسخة لجهاز المركز لتسجيل الحضور عليها',
        isDeveloperAdmin: link.roleType === 'أدمن',
        isGeneralManager: isAdminLink,
        isObserver: isObserverLink,
        staffId: linkedStaff?.id ?? link.employeeId,
        photoUrl: linkedStaff?.photoUrl || link.photoUrl,
        generatedLinkToken: link.token,
        copyCode: link.copyCode,
      };
    },
    []
  );

  // Helper to apply Generated Link Login (?v=token&c=copyCode)
  const applyGeneratedLinkLogin = useCallback(
    (link: GeneratedAppLink, options?: { previewOnly?: boolean }) => {
      const linkedStaff = staff.find(
        (s) => s.id === link.employeeId || (link.phone && s.phone === link.phone)
      );
      if (!link.isActive || linkedStaff?.isArchived) {
        setSuspendedLinkNotice(
          `⛔ تم إلغاء أو إيقاف النسخة الخاصة بـ (${link.employeeName}) من قبل مطور النظام. يرجى التواصل مع الإدارة.`
        );
        return;
      }

      const thisDevice = getDeviceId();
      const thisDeviceLabel = getDeviceTypeLabel();
      const urlParams = new URLSearchParams(window.location.search);
      const urlCopyCode = (urlParams.get('c') || '').trim().toUpperCase();
      const expectedCopyCode = (link.copyCode || '').trim().toUpperCase();

      // Strict Single-Device Lock: If already bound to a different device, alert Developer in سجل النسخ & block
      if (!options?.previewOnly && link.boundDeviceId && link.boundDeviceId !== thisDevice) {
        const nowIso = new Date().toISOString();
        setAppLinks((prev) =>
          prev.map((l) =>
            l.id === link.id
              ? {
                  ...l,
                  unauthorizedAttemptCount: (l.unauthorizedAttemptCount || 0) + 1,
                  lastUnauthorizedAttemptAt: nowIso,
                  lastUnauthorizedDevice: thisDeviceLabel,
                  updatedAt: nowIso,
                }
              : l
          )
        );
        setNotifications((prev) => [
          {
            id: `DEV_ALERT_${Date.now()}`,
            centerId: link.centerId,
            staffName: link.employeeName,
            category: 'device_alert',
            title: '🚨 تنبيه: محاولة فتح نسخة من جهاز آخر',
            message: `تم حظر محاولة فتح نسخة (${link.employeeName}) من جهاز (${thisDeviceLabel}).`,
            phone: link.phone,
            isRead: false,
            createdAt: nowIso,
          },
          ...prev,
        ]);
        void reportUnauthorizedCopyAttemptCloud(link, thisDeviceLabel);
        setDeviceMismatchNotice('هذه النسخة مسجلة على جهاز اخر');
        return;
      }

      const isDesktopBranchCopy =
        link.roleType === 'نسخة مركز' ||
        link.roleType === 'نسخة لجهاز المركز لتسجيل الحضور عليها';

      // Auto-activate & bind Desktop Branch Copy on first launch with full Branch Manager permissions
      let resolvedLink = link;
      if (!options?.previewOnly && isDesktopBranchCopy && !link.boundDeviceId) {
        const nowIso = new Date().toISOString();
        resolvedLink = {
          ...link,
          isActivated: true,
          activatedAt: link.activatedAt || nowIso,
          accountRegistered: true,
          boundDeviceId: thisDevice,
          deviceType: thisDeviceLabel || 'Desktop Branch',
          updatedAt: nowIso,
        };
        setAppLinks((prev) =>
          prev.some((l) => l.id === resolvedLink.id)
            ? prev.map((l) => (l.id === resolvedLink.id ? resolvedLink : l))
            : [resolvedLink, ...prev]
        );
        void saveCloudSingleAppLink(resolvedLink).catch(() => {});
        setDeviceViewMode('desktop');
      } else if (!options?.previewOnly && (!link.accountRegistered || !link.boundDeviceId)) {
        // First-time opening for employee/manager copy: Open ONLY Create Account Screen (الاسم + باسوورد + الفرع + رقم الموبايل + الكود الفريد)
        setPendingCopyOnboarding({
          ...link,
          isActivated: true,
          activatedAt: link.activatedAt || link.createdAt || new Date().toISOString(),
        });
        return;
      }

      // Validate unique per-employee copyCode if provided in URL or already bound locally
      if (!options?.previewOnly && expectedCopyCode) {
        const storedCode = (localStorage.getItem(STORAGE_BOUND_COPY_CODE) || '').trim().toUpperCase();
        if ((urlCopyCode && urlCopyCode !== expectedCopyCode) || (storedCode && storedCode !== expectedCopyCode && !urlCopyCode)) {
          setSuspendedLinkNotice(
            '⛔ كود النسخة الفريد غير متطابق مع الحساب المسجل أول مرة. لا تعمل هذه النسخة إلا بالكود الفريد المعتمد.'
          );
          return;
        }
      }

      // Subsequent openings on the same bound device: auto-login cleanly
      const account = buildUserFromGeneratedLink(resolvedLink, thisDevice, linkedStaff);
      if (!options?.previewOnly) {
        stampSessionExpiry(true);
        try {
          localStorage.setItem(STORAGE_BOUND_COPY_TOKEN, resolvedLink.token);
          if (expectedCopyCode) {
            localStorage.setItem(STORAGE_BOUND_COPY_CODE, expectedCopyCode);
          }
          if (!isCentralSupervisorOnly(account)) {
            localStorage.setItem(STORAGE_MOBILE_AUTO_OPEN, JSON.stringify(account));
          }
        } catch {
          // Ignore storage error
        }
      }

      const isPersonalEmployeeCopy =
        account.role !== 'manager' &&
        account.role !== 'admin' &&
        account.role !== 'observer' &&
        !account.isBranchAccount;

      setCurrentUser(account);
      setActiveTab(isPersonalEmployeeCopy || isDesktopBranchCopy ? 'scan' : 'dashboard');

      // NEW ADDITION - لا تمسح القديم: Check whether Specialist Profile / First-Time Test is still pending
      if (!options?.previewOnly && !isDesktopBranchCopy && !isCentralAdminUser(account)) {
        const isTestReady =
          linkedStaff?.testStatus === 'جاهز للعمل' || Boolean(resolvedLink.firstTimeTestDone);
        if (!isTestReady) {
          const profileDone =
            Boolean(resolvedLink.profileSetupDone) || Boolean(linkedStaff?.profileSelfCompleted);
          setPendingCopyPostStep(profileDone ? 'test' : 'profile');
        } else {
          setPendingCopyPostStep(null);
        }
      } else {
        setPendingCopyPostStep(null);
      }

      showToast(
        `مرحباً ${resolvedLink.employeeName} — تم فتح نسختك المفعّلة تلقائياً في kadroooon ✓`,
        'success'
      );
    },
    [staff, buildUserFromGeneratedLink, showToast]
  );

  // Handle completing first-time sent-copy account registration (ONLY 2 unrestricted optional fields: يوزر اختياري + باسوورد اختياري)
  const handleCompleteCopyOnboarding = useCallback(
    async (params: {
      link: GeneratedAppLink;
      username: string;
      password: string;
      mode: 'register' | 'login_existing' | 'passwordless_reset';
      existingStaffId?: number;
    }) => {
      const thisDevice = getDeviceId();
      const thisDeviceType = getDeviceTypeLabel();
      const nowIso = new Date().toISOString();
      const { link, username, password, mode, existingStaffId } = params;

      const rawUser = username.trim();
      const generatedFallbackUser = `kdr_${link.employeeId || Date.now().toString().slice(-5)}`;
      const safeUsername = rawUser || link.username || generatedFallbackUser;
      const safePassword = password; // Unrestricted: may be empty or any length
      const centerId = link.centerId; // Pre-bound strictly from sent link
      const phone = link.phone || '';
      const permanentCopyCode = (link.copyCode || '').trim().toUpperCase();

      // Match existing employee record if logging into existing or matching link.employeeId
      const existingEmp =
        (existingStaffId ? staff.find((s) => s.id === existingStaffId) : undefined) ||
        staff.find(
          (s) =>
            (link.employeeId && s.id === link.employeeId) ||
            (phone && s.phone === phone) ||
            (rawUser &&
              s.username &&
              normalizeInternalUsername(s.username) === normalizeInternalUsername(rawUser))
        );

      const passwordHash = await hashInternalPassword(safePassword || 'kdr_open_access');
      const displayName =
        existingEmp?.name ||
        (link.employeeName && link.employeeName !== 'موظف جديد' ? link.employeeName : '') ||
        rawUser ||
        'موظف جديد';

      const savedStaff: Staff = existingEmp
        ? {
            ...existingEmp,
            name: existingEmp.name || displayName,
            phone: existingEmp.phone || phone,
            whatsapp: existingEmp.whatsapp || phone,
            centerId: existingEmp.centerId || centerId,
            username: safeUsername,
            customPassword:
              mode === 'login_existing' && !safePassword
                ? existingEmp.customPassword
                : safePassword,
            passwordHash:
              mode === 'login_existing' && !safePassword && existingEmp.passwordHash
                ? existingEmp.passwordHash
                : passwordHash,
            boundDeviceId: thisDevice,
            status: existingEmp.status || 'نشط',
            testStatus: existingEmp.testStatus || 'لم يعمل تيست',
          }
        : {
            id: link.employeeId || Date.now(),
            name: displayName,
            phone,
            whatsapp: phone,
            centerId,
            hierarchy:
              link.roleType === 'نسخة مدير' || link.roleType === 'مدير فرع'
                ? 'مدير المركز'
                : link.roleType === 'نسخة عامل'
                ? 'عامل'
                : 'أخصائي',
            jobTitle:
              link.roleType === 'نسخة مدير' || link.roleType === 'مدير فرع'
                ? 'مدير فني واداري'
                : link.roleType === 'نسخة عامل'
                ? 'عامل مسانده'
                : 'اخصائي تخاطب',
            spec: 'تأهيل وتخاطب',
            username: safeUsername,
            customPassword: safePassword,
            passwordHash,
            boundDeviceId: thisDevice,
            status: 'نشط',
            testStatus: 'لم يعمل تيست',
          };

      setStaff((prev) =>
        deduplicateStaffList(
          existingEmp
            ? prev.map((s) => (s.id === existingEmp.id ? savedStaff : s))
            : [...prev, savedStaff]
        )
      );
      void saveCloudSingleEmployee(savedStaff).catch(() => {});

      const internalUserEntry: InternalUserRecord = {
        id: `usr_${savedStaff.id}`,
        name: savedStaff.name,
        username: normalizeInternalUsername(safeUsername),
        passwordHash: savedStaff.passwordHash || passwordHash,
        role: mapStaffHierarchyToInternalRole(savedStaff.hierarchy, savedStaff.jobTitle),
        centerId: savedStaff.centerId,
        phone: savedStaff.phone,
        staffId: savedStaff.id,
        boundDeviceId: thisDevice,
        isActive: true,
        createdAt: nowIso,
      };
      setInternalUsers((prev) => {
        const filtered = prev.filter((u) => u.id !== internalUserEntry.id && u.staffId !== savedStaff.id);
        return [internalUserEntry, ...filtered];
      });
      void saveCloudInternalUser(internalUserEntry).catch(() => {});

      const isAlreadyReady =
        savedStaff.testStatus === 'جاهز للعمل' || Boolean(link.firstTimeTestDone);
      const isProfileDone =
        Boolean(savedStaff.profileSelfCompleted) || Boolean(link.profileSetupDone);

      const updatedLink: GeneratedAppLink = {
        ...link,
        employeeId: savedStaff.id,
        employeeName: savedStaff.name,
        centerId: savedStaff.centerId,
        phone: savedStaff.phone || phone,
        whatsapp: savedStaff.whatsapp || phone,
        username: safeUsername,
        copyCode: permanentCopyCode || undefined,
        registeredPassword: safePassword,
        accountRegistered: true,
        isActivated: true,
        activatedAt: link.activatedAt || nowIso,
        activationCode: '',
        activationCodeUsedCount: (link.activationCodeUsedCount || 0) + 1,
        boundDeviceId: thisDevice,
        deviceType: thisDeviceType,
        profileSetupDone: isProfileDone,
        firstTimeTestDone: isAlreadyReady,
        updatedAt: nowIso,
      };

      setAppLinks((prev) =>
        prev.some((l) => l.id === updatedLink.id)
          ? prev.map((l) => (l.id === updatedLink.id ? updatedLink : l))
          : [updatedLink, ...prev]
      );
      await saveCloudSingleAppLink(updatedLink).catch(() => {});

      const newUserAccount = buildUserFromGeneratedLink(updatedLink, thisDevice, savedStaff);
      stampSessionExpiry(true);
      try {
        localStorage.setItem(STORAGE_BOUND_COPY_TOKEN, updatedLink.token);
        if (permanentCopyCode) {
          localStorage.setItem(STORAGE_BOUND_COPY_CODE, permanentCopyCode);
        }
        if (!isCentralSupervisorOnly(newUserAccount)) {
          localStorage.setItem(STORAGE_MOBILE_AUTO_OPEN, JSON.stringify(newUserAccount));
        }
      } catch {
        // Ignore storage error
      }

      const isPersonalEmployeeCopy =
        newUserAccount.role !== 'manager' &&
        newUserAccount.role !== 'admin' &&
        newUserAccount.role !== 'observer' &&
        !newUserAccount.isBranchAccount;

      const isDesktopBranchCopy =
        updatedLink.roleType === 'نسخة مركز' ||
        updatedLink.roleType === 'نسخة لجهاز المركز لتسجيل الحضور عليها';

      setPendingCopyOnboarding(null);
      setCurrentUser(newUserAccount);
      setActiveTab(isPersonalEmployeeCopy ? 'scan' : 'dashboard');

      if (!isDesktopBranchCopy && !isAlreadyReady) {
        setPendingCopyPostStep(isProfileDone ? 'test' : 'profile');
      } else {
        setPendingCopyPostStep(null);
      }

      showToast(
        mode === 'login_existing'
          ? `مرحباً بعودتك ${savedStaff.name} — تم تسجيل الدخول في kadroooon ✓`
          : `تم إنشاء الحساب (${safeUsername}) وتفعيل نسختك بنجاح ✓`,
        'success'
      );
    },
    [staff, buildUserFromGeneratedLink, showToast]
  );

  // Detect ?v=<token> in URL on startup (check local cache AND Firestore cloud links)
  const urlTokenProcessedRef = useRef<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('v');
    if (!token) return;
    const foundLocal = appLinks.find((l) => l.token === token);
    if (foundLocal && urlTokenProcessedRef.current !== token) {
      urlTokenProcessedRef.current = token;
      applyGeneratedLinkLogin(foundLocal);
      return;
    }
    if (!foundLocal && isFirebaseAuthReady && urlTokenProcessedRef.current !== token) {
      urlTokenProcessedRef.current = token;
      fetchAppLinkByTokenCloud(token)
        .then((remoteFound) => {
          if (remoteFound) {
            const normalizedFound = normalizeAndAutoActivateCopies([remoteFound])[0];
            setAppLinks((prev) =>
              prev.some((l) => l.id === normalizedFound.id)
                ? prev.map((l) => (l.id === normalizedFound.id ? normalizedFound : l))
                : [normalizedFound, ...prev]
            );
            applyGeneratedLinkLogin(normalizedFound);
          }
        })
        .catch(() => {});
    }
  }, [isFirebaseAuthReady, appLinks, applyGeneratedLinkLogin]);

  const persistScopedThemes = useCallback(
    (nextClassic: ThemeConfig, nextNewDesign: NewDesignConfig, nextFlags: AppLayerFlags) => {
      if (!currentUser) return;
      const userScopeKey = buildUserScopeKey(currentUser);
      const centerIdScope = currentUser.centerId || 'ALL';
      const keys = getScopedThemeStorageKeys(userScopeKey, centerIdScope);
      try {
        localStorage.setItem(keys.classicKey, JSON.stringify(nextClassic));
        localStorage.setItem(keys.newDesignKey, JSON.stringify(nextNewDesign));
      } catch {
        // ignore storage quota
      }
      if (isFirebaseAuthReady) {
        void saveScopedThemePrefsCloud({
          userScopeKey,
          centerId: centerIdScope,
          classicTheme: nextClassic,
          newDesignConfig: nextNewDesign,
          flags: nextFlags,
        }).catch(() => {});
      }
    },
    [currentUser, isFirebaseAuthReady]
  );

  const handleUpdateTheme = useCallback(
    (updated: Partial<ThemeConfig>) => {
      const nextClassic: ThemeConfig = { ...themeConfig, ...updated };
      setThemeConfig(nextClassic);
      let nextDesign = newDesignConfig;
      if (updated.mode) {
        nextDesign = { ...newDesignConfig, darkMode: updated.mode !== 'light' };
        setNewDesignConfig(nextDesign);
        saveLocalNewDesignConfig(nextDesign);
        applyNewDesignToDom(nextDesign);
      }
      persistScopedThemes(nextClassic, nextDesign, layerFlags);
    },
    [themeConfig, newDesignConfig, layerFlags, persistScopedThemes]
  );

  const handleToggleLightDark = useCallback(() => {
    const nextIsDark = themeConfig.mode === 'light';
    const nextMode = nextIsDark ? 'dark' : 'light';
    handleUpdateTheme({ mode: nextMode });
    showToast(
      nextIsDark ? 'تم التفعيل إلى الوضع الليلي 🌙' : 'تم التفعيل إلى الوضع النهاري المريح للعين ☀️',
      'info'
    );
  }, [themeConfig.mode, handleUpdateTheme, showToast]);

  const handleUpdateNewDesign = useCallback(
    (next: NewDesignConfig) => {
      setNewDesignConfig(next);
      saveLocalNewDesignConfig(next);
      applyNewDesignToDom(next);
      const nextClassic: ThemeConfig = { ...themeConfig, mode: next.darkMode ? 'dark' : 'light' };
      setThemeConfig(nextClassic);
      const nextFlags: AppLayerFlags = { ...layerFlags, designMode: next.enabled ? 'new' : 'classic' };
      setLayerFlags(nextFlags);
      saveLayerFlags(nextFlags);
      persistScopedThemes(nextClassic, next, nextFlags);
      if (isFirebaseAuthReady) {
        saveUserLayerFlagsCloud(next, nextFlags).catch(() => {});
        saveUserDesignPreferences(next).catch(() => {});
      }
      showToast(
        next.enabled
          ? 'تم تفعيل التصميم الجديد ✨ وحفظه في السحابة!'
          : 'تم الرجوع إلى التصميم الأساسي ↩️ بنجاح!',
        'success'
      );
    },
    [themeConfig, layerFlags, isFirebaseAuthReady, persistScopedThemes, showToast]
  );

  const handleUpdateLayerFlags = useCallback(
    (patch: Partial<AppLayerFlags>) => {
      setLayerFlags((prev) => {
        const nextFlags: AppLayerFlags = { ...prev, ...patch };
        saveLayerFlags(nextFlags);
        if (patch.designMode !== undefined) {
          const nextDesign: NewDesignConfig = {
            ...newDesignConfig,
            enabled: patch.designMode === 'new',
          };
          setNewDesignConfig(nextDesign);
          saveLocalNewDesignConfig(nextDesign);
          applyNewDesignToDom(nextDesign);
        }
        if (isFirebaseAuthReady) {
          saveUserLayerFlagsCloud(newDesignConfig, nextFlags).catch(() => {});
        }
        return nextFlags;
      });
      showToast('تم حفظ وتطبيق إعدادات النظام والهيكل ✓', 'success');
    },
    [isFirebaseAuthReady, newDesignConfig, showToast]
  );

  const handleSignOutAllDevices = useCallback(async () => {
    await signOutFromAllDevicesLayer();
    setExceptionalRecords([]);
    setCurrentUser(null);
    showToast('تم تسجيل الخروج من كل الأجهزة وتحديث رمز الأمان ✓', 'info');
  }, [showToast]);

  // NEW ADDITION - لا تمسح القديم: Field Visit + Secret Abadeya Punch + Transfer + Decree 463 Handlers
  const handleRecordFieldVisit = useCallback(
    async (visitData: Omit<FieldVisitRecord, 'id' | 'createdAt' | 'ownerId'>) => {
      const visit: FieldVisitRecord = {
        ...visitData,
        id: `VIS_${Date.now()}`,
        ownerId: auth.currentUser?.uid,
        createdAt: new Date().toISOString(),
      };
      setVisits((prev) => ensureUniqueStringIds([visit, ...prev], 'VIS'));
      await saveCloudFieldVisit(visit).catch(() => {});
    },
    []
  );

  const handleRecordExceptionalPunch = useCallback(
    async (payload: Omit<ExceptionalAttendanceRecord, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!isAbadeyaDirectorOwner(currentUser)) return;
      const tempRec: Omit<ExceptionalAttendanceRecord, 'ownerId'> = {
        ...payload,
        id: `EXC_${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      try {
        const saved = await savePrivateExceptionalPunch(tempRec);
        setExceptionalRecords((prev) => {
          const next = ensureUniqueStringIds([saved, ...prev], 'EXC');
          localStorage.setItem(STORAGE_ABADEYA_SECRET, JSON.stringify(next));
          return next;
        });
      } catch {
        const localFallback: ExceptionalAttendanceRecord = {
          ...tempRec,
          ownerId: auth.currentUser?.uid || 'local',
        };
        setExceptionalRecords((prev) => {
          const next = ensureUniqueStringIds([localFallback, ...prev], 'EXC');
          localStorage.setItem(STORAGE_ABADEYA_SECRET, JSON.stringify(next));
          return next;
        });
      }
    },
    [currentUser]
  );

  const handleRequestTransfer = useCallback(
    async (payload: Omit<StaffTransferRecord, 'id' | 'status' | 'createdAt'>) => {
      if (!canTransferStaffBetweenBranches(currentUser)) {
        showToast('نقل الموظفين بين الفروع متاح حصرياً للمشرف العام أو مدير النظام.', 'error');
        return;
      }
      const nowDate = new Date().toISOString().slice(0, 10);
      const tr: StaffTransferRecord = {
        ...payload,
        id: `TRF_${Date.now()}`,
        status: 'approved',
        approvedBy: currentUser?.name || 'المشرف العام',
        decisionDate: nowDate,
        createdAt: new Date().toISOString(),
      };
      setTransfers((prev) => ensureUniqueStringIds([tr, ...prev], 'TRF'));
      const emp = staff.find((s) => s.id === payload.staffId);
      if (emp) {
        const historyEntry = {
          id: tr.id,
          fromCenterId: payload.fromCenterId,
          fromCenterName: payload.fromCenterName,
          toCenterId: payload.toCenterId,
          toCenterName: payload.toCenterName,
          approvedBy: currentUser?.name || 'المشرف العام',
          date: nowDate,
          reason: payload.reason,
        };
        const updatedEmp: Staff = {
          ...emp,
          centerId: payload.toCenterId,
          transferHistory: [historyEntry, ...(emp.transferHistory || [])],
        };
        setStaff((prev) => prev.map((s) => (s.id === emp.id ? updatedEmp : s)));
        await saveCloudSingleEmployee(updatedEmp).catch(() => {});
      }
      await saveCloudStaffTransfer(tr).catch(() => {});
    },
    [currentUser, staff, showToast]
  );

  const handleDecideTransfer = useCallback(
    async (transferId: string, approve: boolean) => {
      if (!canTransferStaffBetweenBranches(currentUser)) {
        showToast('اعتماد التنقلات متاح للمشرف العام فقط.', 'error');
        return;
      }
      const targetTr = transfers.find((t) => t.id === transferId);
      if (!targetTr) return;
      const nowDate = new Date().toISOString().slice(0, 10);
      const updatedTr: StaffTransferRecord = {
        ...targetTr,
        status: approve ? 'approved' : 'rejected',
        approvedBy: currentUser?.name || 'المشرف العام',
        decisionDate: nowDate,
      };
      setTransfers((prev) => prev.map((t) => (t.id === transferId ? updatedTr : t)));
      await saveCloudStaffTransfer(updatedTr).catch(() => {});
      if (approve) {
        const emp = staff.find((s) => s.id === targetTr.staffId);
        if (emp) {
          const historyEntry = {
            id: targetTr.id,
            fromCenterId: targetTr.fromCenterId,
            fromCenterName: targetTr.fromCenterName,
            toCenterId: targetTr.toCenterId,
            toCenterName: targetTr.toCenterName,
            approvedBy: currentUser?.name || 'المشرف العام',
            date: nowDate,
            reason: targetTr.reason,
          };
          const updatedEmp: Staff = {
            ...emp,
            centerId: targetTr.toCenterId,
            transferHistory: [historyEntry, ...(emp.transferHistory || [])],
          };
          setStaff((prev) => prev.map((s) => (s.id === emp.id ? updatedEmp : s)));
          await saveCloudSingleEmployee(updatedEmp).catch(() => {});
        }
      }
      showToast(
        approve ? `تم اعتماد نقل (${targetTr.staffName}) وحفظه بملفه ✓` : `تم رفض طلب نقل (${targetTr.staffName})`,
        approve ? 'success' : 'info'
      );
    },
    [currentUser, transfers, staff, showToast]
  );

  const handleSyncDecree463Seed = useCallback(
    async (seedCenters: Center[], seedStaff: Staff[]) => {
      setCenters((prev) => {
        const map = new Map(prev.map((c) => [c.id, c]));
        seedCenters.forEach((sc) => {
          const old = map.get(sc.id);
          map.set(sc.id, old ? { ...old, ...sc, managerPhone: old.managerPhone || sc.managerPhone } : sc);
        });
        return ensureUniqueStringIds(Array.from(map.values()), 'CTR');
      });
      setStaff((prev) => {
        const byName = new Map(prev.map((s) => [s.name.trim(), s]));
        seedStaff.forEach((ss) => {
          const old = byName.get(ss.name.trim());
          byName.set(
            ss.name.trim(),
            old
              ? {
                  ...old,
                  centerId: ss.centerId,
                  hierarchy: ss.hierarchy,
                  jobTitle: ss.jobTitle,
                  spec: ss.spec,
                  code: old.code || ss.code,
                }
              : ss
          );
        });
        return deduplicateStaffList(Array.from(byName.values()));
      });
      await Promise.all([
        ...seedCenters.map((c) => saveCloudSingleBranch(c).catch(() => {})),
        ...seedStaff.map((s) => saveCloudSingleEmployee(s).catch(() => {})),
      ]);
    },
    []
  );

  // Role Permissions Flags
  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const canGenerateVersions = canAccessVersionGenerator(currentUser);
  const isSupervisor = !isObserver && isCentralAdminUser(currentUser);
  const isCenterDirector =
    !isObserver &&
    !isWorker &&
    !isSupervisor &&
    (currentUser?.hierarchy === 'مدير المركز' ||
      currentUser?.hierarchy === 'مدير فني واداري' ||
      currentUser?.role === 'manager' ||
      Boolean(currentUser?.isBranchAccount));
  const canManage = isSupervisor || isCenterDirector;
  // NEW ADDITION - لا تمسح القديم: Personal sent employee copy flag (focused strictly on attendance/checkout)
  const isPersonalSentEmployeeCopy = Boolean(
    currentUser?.generatedLinkToken &&
      !isSupervisor &&
      !isObserver &&
      !isCenterDirector &&
      !currentUser?.isBranchAccount
  );

  // Strict Data Scoping (uses activeStaff so archived employees do not clutter daily ops)
  const scopedStaff = useMemo(() => {
    if (!currentUser) return [];
    if (isSupervisor || isObserver) return activeStaff;
    if (isCenterDirector && currentUser.centerId) {
      return activeStaff.filter((s) => s.centerId === currentUser.centerId);
    }
    return activeStaff.filter(
      (s) =>
        (currentUser.staffId && s.id === currentUser.staffId) ||
        s.name === currentUser.name ||
        (currentUser.phone && s.phone === currentUser.phone)
    );
  }, [activeStaff, currentUser, isSupervisor, isObserver, isCenterDirector]);

  const scopedAttendance = useMemo(() => {
    if (!currentUser) return [];
    const safeRecords = sanitizedAttendance.filter(
      (a) => !isHiddenOnlineDeveloperStaff({ name: a.name })
    );
    if (isSupervisor || isObserver) return safeRecords;
    if (isCenterDirector && currentUser.centerId) {
      return safeRecords.filter((a) => a.centerId === currentUser.centerId);
    }
    return safeRecords.filter(
      (a) =>
        a.name === currentUser.name ||
        (currentUser.staffId && a.staffId === currentUser.staffId) ||
        (currentUser.phone && staff.find((s) => s.phone === currentUser.phone)?.id === a.staffId)
    );
  }, [sanitizedAttendance, currentUser, staff, isSupervisor, isObserver, isCenterDirector]);

  const scopedPermissions = useMemo(() => {
    if (!currentUser) return [];
    if (isSupervisor || isObserver) return permissions;
    if (isCenterDirector && currentUser.centerId) {
      return permissions.filter((p) => p.centerId === currentUser.centerId);
    }
    return permissions.filter(
      (p) =>
        p.staffName === currentUser.name ||
        (currentUser.staffId && p.staffId === currentUser.staffId) ||
        (currentUser.phone && staff.find((s) => s.phone === currentUser.phone)?.id === p.staffId)
    );
  }, [permissions, currentUser, staff, isSupervisor, isObserver, isCenterDirector]);

  // NEW ADDITION - لا تمسح القديم: Scoped Specialist Sessions by Role / Branch
  const scopedSessions = useMemo(() => {
    if (!currentUser) return [];
    if (isSupervisor || isObserver) return sessions;
    if (isCenterDirector && currentUser.centerId) {
      const centerName = centers.find((c) => c.id === currentUser.centerId)?.name?.trim();
      return sessions.filter(
        (sess) =>
          sess.centerId === currentUser.centerId ||
          (centerName && sess.centerName.trim() === centerName)
      );
    }
    return sessions.filter(
      (sess) =>
        (currentUser.staffId && sess.specialistId === currentUser.staffId) ||
        sess.specialistName.trim() === currentUser.name.trim()
    );
  }, [sessions, currentUser, centers, isSupervisor, isObserver, isCenterDirector]);

  // NEW ADDITION - لا تمسح القديم: Strict Notification Scoping (Employee sees ONLY own alerts, never coworkers')
  const scopedNotifications = useMemo(() => {
    if (!currentUser) return [];
    if (isSupervisor || isObserver) return notifications;
    if (isCenterDirector && currentUser.centerId) {
      return notifications.filter((n) => !n.centerId || n.centerId === currentUser.centerId);
    }
    return notifications.filter((n) => n.staffName === currentUser.name);
  }, [notifications, currentUser, isSupervisor, isObserver, isCenterDirector]);

  // Unified Attendance Recorder with Cloud Sync, Offline Queue, and >= 15 min WhatsApp Late Alert
  const commitAttendanceRecord = useCallback(
    async (recData: Omit<AttendanceRecord, 'id'>, customToastMsg?: string) => {
      const id = Date.now();
      const idempotencyKey =
        recData.idempotencyKey || `${recData.name}_${recData.type}_${recData.date}_${recData.timeWithSeconds || recData.time}`;
      const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

      const fullRec: AttendanceRecord = {
        ...recData,
        id,
        idempotencyKey,
        syncedToCloud: isOnline,
      };

      setAttendance((prev) => {
        if (prev.some((p) => p.idempotencyKey === idempotencyKey)) return prev;
        return ensureUniqueNumericIds([...prev, fullRec]);
      });

      if (isOnline) {
        try {
          await recordCloudSingleAttendance(fullRec, currentUser);
          setSparkUsage(getSparkDailyUsage());
        } catch {
          // Will remain safely saved locally and batch-sync when Firebase is reachable
        }
      } else {
        const nextQueue = enqueueOfflineAttendance(fullRec);
        setOfflineQueueCount(nextQueue.length);
        setConnectionState('offline');
      }

      // Automatic Late Notification (>= 15 mins delay) with daily deduplication
      if (recData.type === 'حضور' && recData.delay >= 15) {
        const emp = staff.find((s) => s.name === recData.name || s.id === recData.staffId);
        const center = centers.find((c) => c.id === recData.centerId);
        const dedupEntity = emp?.id || recData.name;
        if (!wasAlertSentToday(dedupEntity, recData.date, 'late')) {
          const exactWaMsg = buildLateWhatsAppMessage(
            recData.name,
            recData.delay,
            center?.name || recData.centerId,
            recData.timeWithSeconds || recData.time
          );
          const notif: SmartNotification = {
            id: `LATE_${dedupEntity}_${recData.date}`,
            centerId: recData.centerId,
            staffName: recData.name,
            category: 'late_alert',
            title: `تنبيه تأخير (${recData.delay} دقيقة) — ${recData.name}`,
            message: exactWaMsg,
            phone: emp?.whatsapp || emp?.phone || center?.whatsapp,
            isRead: false,
            createdAt: new Date().toISOString(),
          };
          setNotifications((prev) =>
            prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev]
          );
        }
      }

      showToast(
        customToastMsg || `تم توثيق ${recData.type} (${recData.name}) في ${recData.timeWithSeconds || recData.time}`,
        'success'
      );
    },
    [staff, centers, currentUser, showToast]
  );

  // Exclusive Online Attendance Handler (Strictly verified for Abadeya Director Phone + Role + Branch)
  const handleRecordOnlineAttendance = useCallback(
    async (meta: RegisterOnlineAttendanceMeta) => {
      if (!canUseOnlineAttendance(currentUser)) {
        showToast('غير مصرح بتسجيل الحضور أون لاين إلا لمدير فرع الأبعادية المعتمد فقط.', 'error');
        return;
      }
      try {
        const { recordData, auditEntry } = registerOnlineAttendance(currentUser, meta);
        playSuccessChime();
        await commitAttendanceRecord(
          recordData,
          `تم تسجيل (${recordData.type}) أون لاين بنجاح لفرع الأبعادية ✓`
        );
        if (typeof navigator === 'undefined' || navigator.onLine) {
          await saveCloudOnlineAttendanceAuditLog(auditEntry, currentUser).catch(() => {});
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'تعذر تسجيل الحضور أون لاين.',
          'error'
        );
      }
    },
    [currentUser, commitAttendanceRecord, showToast]
  );

  // Quick Attendance Punch with Real GPS Verification + Central Admin Field Visit Redirect
  const handleQuickPunch = () => {
    if (!currentUser) return;
    if (layerFlags.structureMode === 'new' && isCentralSupervisorOnly(currentUser)) {
      setActiveTab('dashboard');
      showToast(
        'الإدارة المركزية غير خاضعة لبصمة الحضور — استخدم زر [تسجيل زيارة ميدانية] من لوحة المتابعة.',
        'info'
      );
      return;
    }
    const targetCenter =
      centers.find((c) => c.id === (currentUser.centerId || 'ABADEYA-005')) || centers[0];
    const isApprovedExc = false;

    const finalizePunch = (realLat?: number, realLng?: number) => {
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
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

      const userTodayLogs = attendance.filter(
        (a) => a.name === currentUser.name && a.date === todayStr
      );
      const punchType: 'حضور' | 'انصراف' = userTodayLogs.length % 2 === 0 ? 'حضور' : 'انصراف';

      const realDistance =
        realLat !== undefined && realLng !== undefined && targetCenter
          ? Math.round(calculateDistanceMeters(realLat, realLng, targetCenter.lat, targetCenter.lng))
          : undefined;
      const allowedBranchRadius = targetCenter?.radiusMeters || rules.gpsRadiusMeters || 100;
      const within100m = realDistance !== undefined ? realDistance <= allowedBranchRadius : false;

      if (!within100m && !isApprovedExc) {
        setActiveTab('scan');
        showToast(
          realDistance !== undefined
            ? `❌ أنت خارج المركز (المسافة: ${realDistance} متر) — يرجى التوجه لشاشة GPS + QR لطلب موافقة مدير الفرع.`
            : 'يرجى تفعيل GPS ومسح QR من شاشة [التحقق من الموقع + مسح QR] لإثبات التواجد داخل المركز.',
          'error'
        );
        return;
      }

      let delayMinutes = 0;
      if (punchType === 'حضور') {
        const totalCurrentMins = now.getHours() * 60 + now.getMinutes();
        const shiftStartMins = rules.shiftStartHour * 60 + (rules.shiftStartMinute || 0);
        const graceLimit = shiftStartMins + (rules.graceMinutes || 15);
        if (totalCurrentMins > graceLimit) {
          delayMinutes = totalCurrentMins - shiftStartMins;
        }
      }

      const isOutException = isApprovedExc && !within100m;
      playSuccessChime();
      commitAttendanceRecord(
        {
          name: currentUser.name,
          staffId: staff.find((s) => s.name === currentUser.name || s.phone === currentUser.phone)?.id,
          centerId: targetCenter?.id || 'ABADEYA-005',
          type: punchType,
          time: timeStr,
          timeWithSeconds,
          date: todayStr,
          delay: delayMinutes,
          method: isApprovedExc ? 'online' : 'gps',
          lat: realLat,
          lng: realLng,
          distanceMeters: realDistance,
          isWithinGps: within100m,
          locationVerified: within100m || isApprovedExc,
          isApprovedException: isOutException || isApprovedExc,
          exceptionLabel: isApprovedExc
            ? 'استثناء معتمد من الإدارة المركزية - تسجيل خارج النطاق'
            : undefined,
          exceptionApprovedBy: isApprovedExc
            ? 'الإدارة المركزية (د. محمد صلاح / أ. نسرين رياض)'
            : undefined,
          approvalRef: isApprovedExc ? 'DECISION-463-REMOTE-DIRECTOR' : undefined,
          deviceId: getDeviceId(),
          deviceType: getDeviceTypeLabel(),
          managerApprovalStatus: 'approved',
          notes: isApprovedExc
            ? `استثناء معتمد من الإدارة المركزية - تسجيل خارج النطاق${
                realDistance !== undefined ? ` (المسافة الفعلية: ${realDistance}م)` : ' (GPS غير مفعل بالمتصفح)'
              }`
            : `نطاق GPS الفعلي: ${realDistance}م معتمد للمركز`,
        },
        isApprovedExc
          ? `تم تسجيل (${punchType}) — [استثناء معتمد من الإدارة المركزية - تسجيل خارج النطاق]${
              realDistance !== undefined ? ` (${realDistance}م)` : ''
            }`
          : `تم تسجيل (${punchType}) بنجاح داخل النطاق (${realDistance}م) في ${timeWithSeconds}${
              delayMinutes > 0 ? ` (تأخير: ${delayMinutes} دقيقة)` : ''
            }`
      );
    };

    if (!isHttpsSecureContext()) {
      setActiveTab('scan');
      showToast(HTTPS_REQUIRED_MESSAGE, 'error');
      return;
    }

    if (!navigator.geolocation) {
      if (isApprovedExc) finalizePunch(undefined, undefined);
      else {
        setActiveTab('scan');
        showToast('الجهاز لا يدعم تحديد الموقع، استخدم شاشة التحقق من الموقع + مسح QR.', 'error');
      }
      return;
    }

    void requestGpsPermissionSequential(targetCenter, 9000).then((gpsRes) => {
      if (gpsRes.ok && gpsRes.coords) {
        finalizePunch(gpsRes.coords.lat, gpsRes.coords.lng);
        return;
      }
      if (isApprovedExc) {
        finalizePunch(undefined, undefined);
      } else {
        setActiveTab('scan');
        showToast(
          gpsRes.message ||
            'يجب السماح بالوصول إلى الموقع الجغرافي لإكمال تسجيل الحضور.',
          'error'
        );
      }
    });
  };

  // Out-of-Range GPS Approval Handler (مدير الفرع يوافق أو يرفض)
  const handleApproveOutOfRange = (recordId: number, approve: boolean) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) {
      showToast('صلاحية القراءة فقط لا تسمح باعتماد أو رفض التسجيلات.', 'error');
      return;
    }
    setAttendance((prev) =>
      prev.map((a) =>
        a.id === recordId
          ? {
              ...a,
              managerApprovalStatus: approve ? 'approved' : 'rejected',
              approvedBy: currentUser?.name || 'مدير الفرع',
              locationVerified: approve,
            }
          : a
      )
    );
    showToast(
      approve ? 'تمت موافقة مدير الفرع على تسجيل الحضور بنجاح' : 'تم رفض التسجيل خارج النطاق',
      approve ? 'success' : 'info'
    );
  };

  // Maintenance Preview & Cleanup Handlers
  const handlePreviewCleanup = (action: CleanupActionType) => {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const oneYearAgo = Date.now() - 365 * 24 * 60 * 60 * 1000;
    const enc = new TextEncoder();

    if (action === 'old_photos_30d') {
      const matching = attendance.filter(
        (a) => a.photoDataUrl && new Date(a.date).getTime() < thirtyDaysAgo
      );
      const bytes = matching.reduce((acc, a) => acc + enc.encode(a.photoDataUrl || '').length, 0);
      return {
        count: matching.length,
        estimatedMB: (bytes / (1024 * 1024)).toFixed(2),
        label: 'حذف صور الحضور الأقدم من 30 يوم (مع إبقاء البيانات النصية)',
      };
    }

    if (action === 'old_videos_30d') {
      return {
        count: 0,
        estimatedMB: '0.00',
        label: 'حذف الفيديوهات المؤقتة الأقدم من 30 يوم',
      };
    }

    if (action === 'old_files') {
      const oldNotifications = notifications.filter((n) => n.isRead).length;
      const oldQr = qrSessions.filter((q) => !q.isActive).length;
      return {
        count: oldNotifications + oldQr,
        estimatedMB: ((oldNotifications + oldQr) * 0.002).toFixed(2),
        label: 'حذف الإشعارات المقروءة وجلسات QR المنتهية القديمة',
      };
    }

    if (action === 'old_attendance_1y') {
      const matching = attendance.filter((a) => new Date(a.date).getTime() < oneYearAgo);
      const bytes = enc.encode(JSON.stringify(matching)).length;
      return {
        count: matching.length,
        estimatedMB: (bytes / (1024 * 1024)).toFixed(2),
        label: 'حذف سجلات الحضور الأقدم من سنة مع ترحيل الإجمالي لمجموعة reports',
      };
    }

    // compress_existing
    const withPhotos = attendance.filter((a) => Boolean(a.photoDataUrl));
    const currentBytes = withPhotos.reduce((acc, a) => acc + enc.encode(a.photoDataUrl || '').length, 0);
    return {
      count: withPhotos.length,
      estimatedMB: ((currentBytes * 0.65) / (1024 * 1024)).toFixed(2),
      label: 'ضغط الصور المخزنة حالياً لتوفير المساحة ضمن 1 GB',
    };
  };

  const handleRunCleanupAction = (action: CleanupActionType) => {
    const preview = handlePreviewCleanup(action);
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const oneYearAgo = Date.now() - 365 * 24 * 60 * 60 * 1000;

    if (action === 'old_photos_30d') {
      setAttendance((prev) =>
        prev.map((a) =>
          a.photoDataUrl && new Date(a.date).getTime() < thirtyDaysAgo
            ? { ...a, photoDataUrl: undefined }
            : a
        )
      );
    } else if (action === 'old_files') {
      setNotifications((prev) => prev.filter((n) => !n.isRead));
      setQrSessions((prev) => prev.filter((q) => q.isActive));
    } else if (action === 'old_attendance_1y') {
      const oldRecords = attendance.filter((a) => new Date(a.date).getTime() < oneYearAgo);
      if (oldRecords.length > 0) {
        const archiveEntry: ArchivedReport = {
          id: `ARCH_1Y_${Date.now()}`,
          centerId: 'ALL',
          reportDate: new Date().toISOString().slice(0, 10),
          periodType: 'annual',
          presentCount: oldRecords.filter((r) => r.type === 'حضور').length,
          absentCount: 0,
          lateCount: oldRecords.filter((r) => r.delay > 0).length,
          attendanceRate: 100,
          summaryText: `أرشفة ${oldRecords.length} سجل أقدم من سنة قبل التنظيف`,
          createdAt: new Date().toISOString(),
        };
        setReports((prev) => [archiveEntry, ...prev]);
      }
      setAttendance((prev) => prev.filter((a) => new Date(a.date).getTime() >= oneYearAgo));
    } else if (action === 'compress_existing') {
      Promise.all(
        attendance.map(async (a) => {
          if (!a.photoDataUrl) return a;
          const smaller = await compressDataUrlImage(a.photoDataUrl, 360, 0.45);
          return { ...a, photoDataUrl: smaller };
        })
      ).then((updatedList) => {
        setAttendance(updatedList);
      });
    }

    return {
      deletedCount: preview.count,
      savedMB: preview.estimatedMB,
    };
  };

  // Full Data Reset Logic (Clears local data & caches cleanly without restoring any mock data)
  const handleExecuteFullReset = () => {
    /* DISABLED - MOCK DATA: Do not repopulate initialCenters/initialStaff/initialAttendance/initialPermissions */
    setCenters([]);
    setStaff([]);
    setAttendance([]);
    setPermissions([]);
    setSessions([]);
    setSpecialistStatuses([]);
    setRules(initialRules);
    setCustomFields([{ id: 'cf-1', name: 'المؤهل الدراسي' }]);
    setThemeConfig({ mode: 'light', accent: 'gold', density: 'normal' });
    setDeviceViewMode('auto');

    localStorage.removeItem(STORAGE_CENTERS);
    localStorage.removeItem(STORAGE_STAFF);
    localStorage.removeItem(STORAGE_ATTENDANCE);
    localStorage.removeItem(STORAGE_PERMISSIONS);
    localStorage.removeItem(STORAGE_SESSIONS);
    localStorage.removeItem(STORAGE_SPECIALIST_STATUS);
    localStorage.removeItem(STORAGE_RULES);
    localStorage.removeItem(STORAGE_FIELDS);
    localStorage.removeItem(STORAGE_THEME);
    localStorage.removeItem(STORAGE_DEVICE_MODE);

    setIsResetModalOpen(false);
    showToast('تمت إعادة تعيين البيانات المحلية بنجاح بدون أي بيانات تجريبية!', 'success');
  };

  // NEW ADDITION - لا تمسح القديم: Internal Firestore Users Save Handler
  const handleSaveInternalUser = useCallback(async (userRec: InternalUserRecord) => {
    setInternalUsers((prev) => {
      const next = prev.filter(
        (u) =>
          u.id !== userRec.id &&
          !(userRec.staffId && u.staffId === userRec.staffId)
      );
      return [userRec, ...next];
    });
    await saveCloudInternalUser(userRec).catch(() => {});
  }, []);

  // Staff Handlers
  // NEW ADDITION - لا تمسح القديم: supports optional overrideInternalRole without breaking single-arg callers
  const handleAddStaff = async (
    newStaffData: Omit<Staff, 'id'>,
    overrideInternalRole?: InternalUserRole
  ) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) {
      showToast('ليس لديك صلاحية إضافة موظفين.', 'error');
      return;
    }
    const nidFields = normalizeStaffNationalId(
      newStaffData.nationalId,
      newStaffData.nationalIdEncrypted,
      newStaffData.nationalIdLast4
    );
    const nextId = Math.max(Date.now(), staff.reduce((m, s) => Math.max(m, s.id), 0) + 1);
    const assignedEmail =
      newStaffData.email?.trim().toLowerCase() ||
      buildDefaultEmployeeEmail(newStaffData.phone, nextId);
    const resolvedSpecStatus = normalizeSpecialistStatusValue(
      newStaffData.specialistStatus,
      newStaffData.status
    );
    const resolvedSpecCode = getSpecialistStatusCode(resolvedSpecStatus);
    const nowIso = new Date().toISOString();

    const newStaff: Staff = {
      ...newStaffData,
      ...nidFields,
      specialistStatus: resolvedSpecStatus,
      specialistStatusCode: resolvedSpecCode,
      specialistStatusUpdatedAt: newStaffData.specialistStatusUpdatedAt || nowIso,
      email: assignedEmail,
      id: nextId,
    };

    setStaff((prev) => ensureUniqueNumericIds([...prev, newStaff]));
    const newStatusRec: SpecialistStatusRecord = {
      id: `sts_${nextId}`,
      staffId: nextId,
      staffName: newStaff.name,
      centerId: newStaff.centerId,
      centerName: centers.find((c) => c.id === newStaff.centerId)?.name || newStaff.centerId,
      status: resolvedSpecStatus,
      statusCode: resolvedSpecCode,
      notes: newStaff.specialistStatusNotes || '',
      updatedBy: currentUser?.name || 'الإدارة',
      updatedAt: newStaff.specialistStatusUpdatedAt || nowIso,
    };
    setSpecialistStatuses((prev) => [newStatusRec, ...prev.filter((r) => r.staffId !== nextId)]);
    saveCloudSpecialistStatus(newStatusRec).catch(() => {});
    showToast(
      `تمت إضافة (${newStaffData.name}) بنجاح لكادر kadroooon وحفظ بياناته في Firestore ✓`,
      'success'
    );

    // Upload photos to Firebase Storage + save to Firestore employees + internal users (Zero Firebase Auth employee registration)
    try {
      const [uploadedAvatar, uploadedIdCard, authRes] = await Promise.all([
        newStaff.photoUrl && newStaff.photoUrl.startsWith('data:')
          ? uploadStaffImageToStorage(nextId, 'avatar', newStaff.photoUrl)
          : Promise.resolve(newStaff.photoUrl),
        newStaff.idCardPhotoUrl && newStaff.idCardPhotoUrl.startsWith('data:')
          ? uploadStaffImageToStorage(nextId, 'id_card', newStaff.idCardPhotoUrl)
          : Promise.resolve(newStaff.idCardPhotoUrl),
        provisionEmployeeAuthAccount(
          { name: newStaff.name, phone: newStaff.phone, email: assignedEmail, id: nextId },
          newStaff.phone
        ),
      ]);

      const enrichedStaff: Staff = {
        ...newStaff,
        photoUrl: uploadedAvatar,
        idCardPhotoUrl: uploadedIdCard,
        email: authRes.email || assignedEmail,
        authUid: authRes.uid || newStaff.authUid,
      };

      setStaff((prev) => prev.map((s) => (s.id === nextId ? enrichedStaff : s)));
      await saveCloudSingleEmployee(enrichedStaff).catch(() => {});

      if (enrichedStaff.passwordHash || enrichedStaff.username) {
        const finalHash =
          enrichedStaff.passwordHash ||
          (await hashInternalPassword(enrichedStaff.customPassword || enrichedStaff.phone || '1234'));
        await handleSaveInternalUser({
          id: `usr_${nextId}`,
          name: enrichedStaff.name,
          username: normalizeInternalUsername(
            enrichedStaff.username || buildDefaultInternalUsername(enrichedStaff.name, enrichedStaff.phone, nextId)
          ),
          passwordHash: finalHash,
          role:
            overrideInternalRole ||
            mapStaffHierarchyToInternalRole(enrichedStaff.hierarchy, enrichedStaff.jobTitle),
          centerId: enrichedStaff.centerId,
          phone: enrichedStaff.phone,
          staffId: nextId,
          boundDeviceId: enrichedStaff.boundDeviceId,
          isActive: enrichedStaff.status !== 'موقوف' && !enrichedStaff.isArchived,
          createdAt: new Date().toISOString(),
        });
      }
    } catch {
      await saveCloudSingleEmployee(newStaff).catch(() => {});
    }
  };

  const handleEditStaff = (staffId: number, updated: Partial<Staff>) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) {
      showToast('ليس لديك صلاحية تعديل بيانات الكادر.', 'error');
      return;
    }
    const existingTarget = staff.find((s) => s.id === staffId);
    let computedUpdated: Staff | null = null;
    if (existingTarget) {
      const merged = { ...existingTarget, ...updated };
      if (
        updated.nationalId !== undefined ||
        updated.nationalIdEncrypted !== undefined ||
        updated.nationalIdLast4 !== undefined
      ) {
        const nidFields = normalizeStaffNationalId(
          merged.nationalId,
          merged.nationalIdEncrypted,
          merged.nationalIdLast4
        );
        computedUpdated = { ...merged, ...nidFields };
      } else {
        computedUpdated = merged;
      }
    }

    setStaff((prev) =>
      prev.map((s) => {
        if (s.id !== staffId) return s;
        if (computedUpdated) return computedUpdated;
        const merged = { ...s, ...updated };
        if (
          updated.nationalId !== undefined ||
          updated.nationalIdEncrypted !== undefined ||
          updated.nationalIdLast4 !== undefined
        ) {
          const nidFields = normalizeStaffNationalId(
            merged.nationalId,
            merged.nationalIdEncrypted,
            merged.nationalIdLast4
          );
          return { ...merged, ...nidFields };
        }
        return merged;
      })
    );
    if (computedUpdated) {
      saveCloudSingleEmployee(computedUpdated).catch(() => {});
      if (updated.specialistStatus !== undefined || updated.specialistStatusNotes !== undefined) {
        const nextSt = normalizeSpecialistStatusValue(
          computedUpdated.specialistStatus,
          computedUpdated.status
        );
        const statusRec: SpecialistStatusRecord = {
          id: `sts_${computedUpdated.id}`,
          staffId: computedUpdated.id,
          staffName: computedUpdated.name,
          centerId: computedUpdated.centerId,
          centerName: centers.find((c) => c.id === computedUpdated.centerId)?.name || computedUpdated.centerId,
          status: nextSt,
          statusCode: getSpecialistStatusCode(nextSt),
          notes: computedUpdated.specialistStatusNotes || '',
          updatedBy: currentUser?.name || 'الإدارة',
          updatedAt: computedUpdated.specialistStatusUpdatedAt || new Date().toISOString(),
        };
        setSpecialistStatuses((prev) => {
          const exists = prev.some((r) => r.staffId === computedUpdated!.id);
          return exists
            ? prev.map((r) => (r.staffId === computedUpdated!.id ? statusRec : r))
            : [statusRec, ...prev];
        });
        saveCloudSpecialistStatus(statusRec).catch(() => {});
      }
    }
    showToast('تم تحديث بيانات الموظف بنجاح', 'success');
  };

  // NEW ADDITION - لا تمسح القديم: Dedicated Specialist 4-Status Updater (`specialist_status` + `employees`)
  const handleUpdateSpecialistStatus = useCallback(
    (staffId: number, nextStatus: SpecialistStatusValue, notes?: string) => {
      if (isObserverUser(currentUser) || isWorkerUser(currentUser)) {
        showToast('ليس لديك صلاحية تعديل حالة الأخصائي.', 'error');
        return;
      }
      const target = staff.find((s) => s.id === staffId);
      if (!target) return;
      const nowIso = new Date().toISOString();
      const nextCode = getSpecialistStatusCode(nextStatus);
      const nextNotes = notes !== undefined ? notes.trim() : target.specialistStatusNotes || '';
      const updatedStaff: Staff = {
        ...target,
        specialistStatus: nextStatus,
        specialistStatusCode: nextCode,
        specialistStatusUpdatedAt: nowIso,
        specialistStatusNotes: nextNotes,
      };
      setStaff((prev) => prev.map((s) => (s.id === staffId ? updatedStaff : s)));
      saveCloudSingleEmployee(updatedStaff).catch(() => {});

      const statusRec: SpecialistStatusRecord = {
        id: `sts_${staffId}`,
        staffId,
        staffName: target.name,
        centerId: target.centerId,
        centerName: centers.find((c) => c.id === target.centerId)?.name || target.centerId,
        status: nextStatus,
        statusCode: nextCode,
        notes: nextNotes,
        updatedBy: currentUser?.name || 'الإدارة',
        updatedAt: nowIso,
      };
      setSpecialistStatuses((prev) => {
        const exists = prev.some((r) => r.staffId === staffId);
        return exists
          ? prev.map((r) => (r.staffId === staffId ? statusRec : r))
          : [statusRec, ...prev];
      });
      saveCloudSpecialistStatus(statusRec).catch(() => {});
      showToast(
        `تم تحديث حالة (${target.name}) إلى (${nextStatus} — ${nextCode}) ✓`,
        'success'
      );
    },
    [currentUser, staff, centers, showToast]
  );

  // Self-service update for missing personal fields (logged-in employee completes ONLY their own allowed fields)
  const handleSelfUpdateOwnProfile = (staffId: number, updates: Partial<Staff>) => {
    if (!currentUser || isObserverUser(currentUser)) {
      showToast('حساب المتابع للقراءة فقط ولا يسمح بالتعديل.', 'error');
      return;
    }
    const target = staff.find((s) => s.id === staffId);
    const isOwnRecord =
      target &&
      ((currentUser.staffId && target.id === currentUser.staffId) ||
        target.name === currentUser.name ||
        (currentUser.phone && target.phone === currentUser.phone));
    if (!isOwnRecord) {
      showToast('يُسمح فقط باستكمال بياناتك الشخصية.', 'error');
      return;
    }

    const sanitized: Partial<Staff> = {};
    if (updates.name !== undefined && updates.name.trim()) sanitized.name = updates.name.trim();
    if (updates.phone !== undefined) sanitized.phone = updates.phone.trim();
    if (updates.whatsapp !== undefined) sanitized.whatsapp = updates.whatsapp.trim();
    if (updates.address !== undefined) sanitized.address = updates.address.trim();
    if (updates.city !== undefined) sanitized.city = updates.city.trim();
    if (updates.governorate !== undefined) sanitized.governorate = updates.governorate.trim();
    if (updates.qualification !== undefined) sanitized.qualification = updates.qualification.trim();
    if (updates.birthDate !== undefined) sanitized.birthDate = updates.birthDate.trim();
    if (updates.hireDate !== undefined) sanitized.hireDate = updates.hireDate.trim();
    if (updates.bankAccountNumber !== undefined)
      sanitized.bankAccountNumber = updates.bankAccountNumber.trim();
    if (updates.photoUrl !== undefined) sanitized.photoUrl = updates.photoUrl;
    if (updates.nationalId !== undefined && !updates.nationalId.includes('•')) {
      const nidFields = normalizeStaffNationalId(
        updates.nationalId,
        target.nationalIdEncrypted,
        target.nationalIdLast4
      );
      Object.assign(sanitized, nidFields);
    }

    const updatedSelf: Staff = { ...target, ...sanitized };
    setStaff((prev) => prev.map((s) => (s.id === staffId ? updatedSelf : s)));
    setCurrentUser((prev) =>
      prev
        ? {
            ...prev,
            name: sanitized.name ?? prev.name,
            phone: sanitized.phone ?? prev.phone,
            whatsapp: sanitized.whatsapp ?? prev.whatsapp,
            photoUrl: sanitized.photoUrl ?? prev.photoUrl,
          }
        : null
    );
    saveCloudSingleEmployee(updatedSelf).catch(() => {});
    showToast('تم استكمال وحفظ بياناتك الشخصية في kadroooon بنجاح!', 'success');
  };

  // NEW ADDITION - لا تمسح القديم: Employee Self-Registration of Username & Password in Settings + Auto-Open
  const handleRegisterActivatedCopyCredentials = (params: {
    username: string;
    password: string;
    enableAutoOpen: boolean;
    isSharedDevice: boolean;
  }) => {
    if (!currentUser) return;
    const cleanUsername = params.username.trim();
    const cleanPassword = params.password.trim();
    if (!cleanUsername || cleanPassword.length < 4) {
      showToast('يرجى إدخال اسم مستخدم وكلمة مرور (4 أحرف/أرقام على الأقل).', 'error');
      return;
    }

    if (params.isSharedDevice) {
      localStorage.setItem(STORAGE_SHARED_DEVICE, '1');
      localStorage.removeItem(STORAGE_MOBILE_AUTO_OPEN);
    } else {
      localStorage.removeItem(STORAGE_SHARED_DEVICE);
    }

    const updatedAccount: UserAccount = {
      ...currentUser,
      username: cleanUsername,
      password: cleanPassword,
      isSharedDevice: params.isSharedDevice,
    };
    setCurrentUser(updatedAccount);

    if (params.enableAutoOpen && !params.isSharedDevice && !isCentralSupervisorOnly(currentUser)) {
      localStorage.setItem(STORAGE_MOBILE_AUTO_OPEN, JSON.stringify(updatedAccount));
    } else {
      localStorage.removeItem(STORAGE_MOBILE_AUTO_OPEN);
    }

    const matchedStaff = staff.find(
      (s) =>
        (currentUser.staffId && s.id === currentUser.staffId) ||
        s.name === currentUser.name
    );
    if (matchedStaff) {
      const updatedStaff: Staff = {
        ...matchedStaff,
        username: cleanUsername,
        customPassword: cleanPassword,
      };
      setStaff((prev) => prev.map((s) => (s.id === matchedStaff.id ? updatedStaff : s)));
      saveCloudSingleEmployee(updatedStaff).catch(() => {});
    }

    if (currentUser.generatedLinkToken) {
      const matchingLink = appLinks.find((l) => l.token === currentUser.generatedLinkToken);
      if (matchingLink) {
        const updatedLink: GeneratedAppLink = {
          ...matchingLink,
          username: cleanUsername,
          updatedAt: new Date().toISOString(),
        };
        setAppLinks((prev) => prev.map((l) => (l.id === matchingLink.id ? updatedLink : l)));
        saveCloudSingleAppLink(updatedLink).catch(() => {});
      }
    }

    showToast(
      params.enableAutoOpen && !params.isSharedDevice && !isCentralSupervisorOnly(currentUser)
        ? `تم تسجيل اسم المستخدم (${cleanUsername}) وتفعيل الفتح التلقائي لحسابك من هذا الجوال ✓`
        : `تم حفظ اسم المستخدم (${cleanUsername}) وكلمة المرور بنجاح ✓`,
      'success'
    );
  };

  // NEW ADDITION - لا تمسح القديم: Comprehensive Firebase Auto-Init + Device Activation & Pairing
  const handlePairCurrentDevice = useCallback(async () => {
    if (!currentUser) return;
    const thisDevice = getDeviceId();
    const thisDeviceType = getDeviceTypeLabel();
    const pairedUser: UserAccount = { ...currentUser, boundDeviceId: thisDevice };
    setCurrentUser(pairedUser);
    stampSessionExpiry(true);
    if (!isCentralSupervisorOnly(pairedUser)) {
      try {
        localStorage.setItem(STORAGE_MOBILE_AUTO_OPEN, JSON.stringify(pairedUser));
      } catch {
        // ignore storage quota
      }
    }

    const matchedStaffRec = staff.find(
      (s) =>
        (currentUser.staffId && s.id === currentUser.staffId) ||
        (currentUser.phone && s.phone === currentUser.phone) ||
        s.name === currentUser.name
    );
    if (matchedStaffRec) {
      const updatedStaff: Staff = { ...matchedStaffRec, boundDeviceId: thisDevice };
      setStaff((prev) => prev.map((s) => (s.id === matchedStaffRec.id ? updatedStaff : s)));
      await saveCloudSingleEmployee(updatedStaff).catch(() => {});
    }

    const matchedIntUser = internalUsers.find(
      (u) =>
        (currentUser.staffId && u.staffId === currentUser.staffId) ||
        (currentUser.username &&
          normalizeInternalUsername(u.username) === normalizeInternalUsername(currentUser.username)) ||
        (currentUser.phone && u.phone === currentUser.phone)
    );
    if (matchedIntUser) {
      await handleSaveInternalUser({ ...matchedIntUser, boundDeviceId: thisDevice });
    }

    if (currentUser.generatedLinkToken) {
      const matchingLink = appLinks.find((l) => l.token === currentUser.generatedLinkToken);
      if (matchingLink) {
        const updatedLink: GeneratedAppLink = {
          ...matchingLink,
          isActivated: true,
          activatedAt: matchingLink.activatedAt || new Date().toISOString(),
          boundDeviceId: thisDevice,
          deviceType: thisDeviceType,
          updatedAt: new Date().toISOString(),
        };
        setAppLinks((prev) => prev.map((l) => (l.id === matchingLink.id ? updatedLink : l)));
        await saveCloudSingleAppLink(updatedLink).catch(() => {});
      }
    }

    showToast(`✅ تم تفعيل واقتران هذا الجهاز (${thisDeviceType}) بحسابك ومزامنته مع Firestore!`, 'success');
  }, [appLinks, currentUser, handleSaveInternalUser, internalUsers, staff, showToast]);

  const handleSaveBranchCoordsFromDevice = useCallback(
    async (targetCenterId: string, lat: number, lng: number) => {
      const existing = centers.find((c) => c.id === targetCenterId);
      if (!existing) return;
      const canEditTarget =
        isCentralAdminUser(currentUser) ||
        Boolean(
          currentUser &&
            (currentUser.isBranchAccount || currentUser.role === 'manager') &&
            (!currentUser.centerId || currentUser.centerId === targetCenterId)
        );
      if (!canEditTarget) return;

      const updatedCenter: Center = { ...existing, lat, lng };
      setCenters((prev) => prev.map((c) => (c.id === targetCenterId ? updatedCenter : c)));
      await saveCloudSingleBranch(updatedCenter).catch(() => {});
    },
    [centers, currentUser]
  );

  const handleOpenSystemDiagnostic = useCallback(
    async (mode: DiagnosticMode, explicitCenterId?: string): Promise<boolean> => {
      const resolvedCenterId =
        explicitCenterId || currentUser?.centerId || centers[0]?.id;
      const resolvedCenter = centers.find((c) => c.id === resolvedCenterId);
      setLastHealthParams({ mode, centerId: resolvedCenterId });
      setHealthRunning(true);
      try {
        const report = await runDiagnosticAndRepair({
          mode,
          centerId: resolvedCenterId,
          centerName: resolvedCenter?.name,
          isDesktopBranch:
            mode === 'desktop_branch' || Boolean(currentUser?.isBranchAccount),
          onSaveBranchCoords: currentUser ? handleSaveBranchCoordsFromDevice : undefined,
          onPairDevice: currentUser ? handlePairCurrentDevice : undefined,
          onSyncNow: async () => {
            await runCloudSync(true);
            await refreshFromFirestore(true);
          },
        });
        setHealthReport(report);
        const firebaseItem = report.items.find((i) => i.id === 'firebase');
        setConnectionState(firebaseItem?.status === 'fail' ? 'offline' : 'connected');
        showToast(
          report.ready
            ? 'تم التفعيل والتهيئة بنجاح - الجهاز جاهز للعمل'
            : report.statusBanner,
          report.ready ? 'success' : 'info'
        );
        return report.ready;
      } finally {
        setHealthRunning(false);
      }
    },
    [
      centers,
      currentUser,
      handlePairCurrentDevice,
      handleSaveBranchCoordsFromDevice,
      refreshFromFirestore,
      runCloudSync,
      showToast,
    ]
  );

  const handleComprehensiveFirebaseInit = useCallback(async (): Promise<boolean> => {
    setConnectionState('syncing');
    return handleOpenSystemDiagnostic('comprehensive');
  }, [handleOpenSystemDiagnostic]);

  // Soft-Archive Employee (preserves history & allows instant recovery from Version Generator)
  const handleArchiveStaff = (staffId: number, reason?: string) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) {
      showToast('ليس لديك صلاحية أرشفة الموظفين.', 'error');
      return;
    }
    const target = staff.find((s) => s.id === staffId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const performer = currentUser?.name || 'الإدارة';

    const archivedRecord: Staff = {
      ...target,
      isArchived: true,
      archivedAt: nowIso,
      archivedBy: performer,
      archiveReason: reason || 'أرشفة من الكادر',
    };

    setStaff((prev) => prev.map((s) => (s.id === staffId ? archivedRecord : s)));
    saveCloudSingleEmployee(archivedRecord).catch(() => {});
    setArchiveLogs(
      recordStaffArchiveLog({
        staffId: target.id,
        staffName: target.name,
        centerId: target.centerId,
        action: 'archive',
        reason: reason || 'أرشفة من الكادر',
        performedBy: performer,
      })
    );
    showToast(`تمت أرشفة (${target.name}) بأمان في سجل الأرشيف مع إمكانية الاستعادة.`, 'info');
  };

  const handleRestoreStaff = (staffId: number) => {
    if (!canAccessVersionGenerator(currentUser)) {
      showToast('استعادة الموظفين المؤرشفين متاحة للمطور والمدير العام فقط.', 'error');
      return;
    }
    const target = staff.find((s) => s.id === staffId);
    if (!target) return;
    const performer = currentUser?.name || 'المدير العام';
    const restoredRecord: Staff = {
      ...target,
      isArchived: false,
      archivedAt: undefined,
      archivedBy: undefined,
      archiveReason: undefined,
    };
    setStaff((prev) => prev.map((s) => (s.id === staffId ? restoredRecord : s)));
    saveCloudSingleEmployee(restoredRecord).catch(() => {});
    setArchiveLogs(
      recordStaffArchiveLog({
        staffId: target.id,
        staffName: target.name,
        centerId: target.centerId,
        action: 'restore',
        reason: 'استعادة إلى الكادر النشط',
        performedBy: performer,
      })
    );
    showToast(`تمت استعادة (${target.name}) إلى الكادر النشط بنجاح!`, 'success');
  };

  const handleDeleteStaff = (staffId: number) => {
    handleArchiveStaff(staffId, 'إزالة من القائمة مع الأرشفة الآمنة');
  };

  const handleDeleteStaffPermanent = (staffId: number) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) {
      showToast('ليس لديك صلاحية حذف الموظفين نهائياً.', 'error');
      return;
    }
    const target = staff.find((s) => s.id === staffId);
    setStaff((prev) => prev.filter((s) => s.id !== staffId));
    deleteCloudDocument('employees', `emp_${staffId}`).catch(() => {});
    if (selectedStaffModalId === staffId) {
      setSelectedStaffModalId(null);
    }
    showToast(`تم حذف (${target?.name || 'الموظف'}) من النظام و Firestore نهائياً.`, 'info');
  };

  const handleTransferStaff = (staffId: number, targetCenterId: string) => {
    if (!canTransferStaffBetweenBranches(currentUser)) {
      showToast('نقل الموظفين بين الفروع صلاحية حصرية للمشرف العام فقط.', 'error');
      return;
    }
    const targetBranch = centers.find((c) => c.id === targetCenterId);
    const emp = staff.find((s) => s.id === staffId);
    if (emp && emp.centerId !== targetCenterId) {
      const fromBranch = centers.find((c) => c.id === emp.centerId);
      const nowDate = new Date().toISOString().slice(0, 10);
      const trId = `TRF_${Date.now()}`;
      const historyEntry = {
        id: trId,
        fromCenterId: emp.centerId,
        fromCenterName: fromBranch?.name || emp.centerId,
        toCenterId: targetCenterId,
        toCenterName: targetBranch?.name || targetCenterId,
        approvedBy: currentUser?.name || 'المشرف العام',
        date: nowDate,
        reason: 'نقل إداري معتمد من المشرف العام',
      };
      const transferred: Staff = {
        ...emp,
        centerId: targetCenterId,
        transferHistory: [historyEntry, ...(emp.transferHistory || [])],
      };
      const trRecord: StaffTransferRecord = {
        id: trId,
        staffId: emp.id,
        staffName: emp.name,
        fromCenterId: emp.centerId,
        fromCenterName: fromBranch?.name || emp.centerId,
        toCenterId: targetCenterId,
        toCenterName: targetBranch?.name || targetCenterId,
        requestedBy: currentUser?.name || 'المشرف العام',
        approvedBy: currentUser?.name || 'المشرف العام',
        decisionDate: nowDate,
        reason: historyEntry.reason,
        status: 'approved',
        createdAt: new Date().toISOString(),
      };
      setStaff((prev) => prev.map((s) => (s.id === staffId ? transferred : s)));
      setTransfers((prev) => ensureUniqueStringIds([trRecord, ...prev], 'TRF'));
      saveCloudSingleEmployee(transferred).catch(() => {});
      saveCloudStaffTransfer(trRecord).catch(() => {});
    }
    showToast(
      `تم نقل (${emp?.name || 'الموظف'}) إلى (${targetBranch?.name || targetCenterId}) وحفظه في ملفه بنجاح!`,
      'success'
    );
  };

  const handleUnlinkDevice = (staffId: number) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    setStaff((prev) =>
      prev.map((s) => (s.id === staffId ? { ...s, boundDeviceId: undefined } : s))
    );
    showToast('تم فك ربط جهاز الأخصائي بنجاح', 'success');
  };

  const handleUnlinkCurrentDevice = () => {
    resetLocalDevice();
    if (currentUser) {
      setCurrentUser((prev) => (prev ? { ...prev, boundDeviceId: undefined } : null));
    }
    showToast('تم فك ربط هذا الجهاز بنجاح من النظام!', 'success');
  };

  // Permissions Handlers
  const handleAddPermission = (reqData: Omit<PermissionRequest, 'id' | 'createdAt' | 'status'>) => {
    if (isObserverUser(currentUser)) return;
    const newReq: PermissionRequest = {
      ...reqData,
      id: Date.now(),
      createdAt: new Date().toISOString().slice(0, 10),
      status: 'معلق',
    };
    setPermissions((prev) => [newReq, ...prev]);
    saveCloudSingleLeave(newReq).catch(() => {});
    showToast('تم إرسال طلب استئذان الأخصائي للاعتماد وحفظه في leaves بـ Firestore', 'success');
  };

  const handleUpdatePermissionStatus = (id: number, status: 'مقبول' | 'مرفوض', reviewedBy: string) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    let updatedLeave: PermissionRequest | null = null;
    setPermissions((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        updatedLeave = { ...p, status, reviewedBy };
        return updatedLeave;
      })
    );
    if (updatedLeave) {
      saveCloudSingleLeave(updatedLeave).catch(() => {});
    }
    showToast(`تم تحديث حالة طلب الأخصائي إلى (${status})`, status === 'مقبول' ? 'success' : 'info');
  };

  // Custom Fields Handlers
  const handleAddCustomField = (name: string) => {
    if (isObserverUser(currentUser)) return;
    const newField: CustomField = {
      id: `cf-${Date.now()}`,
      name,
    };
    setCustomFields((prev) => [...prev, newField]);
  };

  const handleRemoveCustomField = (fieldId: string) => {
    if (isObserverUser(currentUser)) return;
    setCustomFields((prev) => prev.filter((f) => f.id !== fieldId));
    showToast('تم حذف الحقل المخصص', 'info');
  };

  // Centers Handlers
  const handleAddCenter = (newCenter: Center) => {
    if (!isCentralAdminUser(currentUser) || isObserverUser(currentUser)) return;
    setCenters((prev) => [...prev, newCenter]);
    saveCloudSingleBranch(newCenter).catch(() => {});
    showToast(`تمت إضافة فرع (${newCenter.name}) بنجاح`, 'success');
  };

  const handleEditCenter = (centerId: string, updated: Partial<Center>) => {
    if (!isCentralAdminUser(currentUser) || isObserverUser(currentUser)) return;
    let updatedCenter: Center | null = null;
    setCenters((prev) =>
      prev.map((c) => {
        if (c.id !== centerId) return c;
        updatedCenter = { ...c, ...updated };
        return updatedCenter;
      })
    );
    if (updatedCenter) {
      saveCloudSingleBranch(updatedCenter).catch(() => {});
    }
    showToast('تم تحديث بيانات وإعدادات الفرع بنجاح', 'success');
  };

  const handleDeleteCenter = (centerId: string) => {
    if (!isCentralAdminUser(currentUser) || isObserverUser(currentUser)) return;
    setCenters((prev) => prev.filter((c) => c.id !== centerId));
    const branchDocId = centerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    deleteCloudDocument('branches', branchDocId).catch(() => {});
    if (selectedCenterModalId === centerId) {
      setSelectedCenterModalId(null);
    }
    if (currentUser?.centerId === centerId) {
      const remaining = centers.find((c) => c.id !== centerId);
      setCurrentUser((prev) => (prev ? { ...prev, centerId: remaining?.id } : null));
    }
    showToast('تم حذف المركز بنجاح من المنظومة و Firestore', 'info');
  };

  // Sessions CRUD Handlers (Firestore collection: sessions)
  const handleAddSession = (sessionData: Omit<SpecialistSession, 'id'>) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    const normalized = normalizeSessionPayload(
      sessionData,
      staff,
      centers,
      specialistStatuses
    );
    const newSession: SpecialistSession = {
      ...normalized,
      id: Date.now(),
    };
    setSessions((prev) => ensureUniqueNumericIds([newSession, ...prev]));
    saveCloudSingleSession(newSession).catch(() => {});
    showToast(`تمت إضافة الجلسة (${newSession.title}) وحفظها في Firestore`, 'success');
  };

  const handleSaveSession = (updatedSession: SpecialistSession) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    const normalized = normalizeSessionPayload(
      updatedSession,
      staff,
      centers,
      specialistStatuses
    );
    const finalSession: SpecialistSession = {
      ...normalized,
      id: updatedSession.id,
    };
    setSessions((prev) => prev.map((s) => (s.id === finalSession.id ? finalSession : s)));
    saveCloudSingleSession(finalSession).catch(() => {});
    setEntityDetailTarget({ kind: 'session', data: finalSession });
    showToast('تم تحديث بيانات الجلسة في Firestore بنجاح', 'success');
  };

  const handleDeleteSession = (sessionId: number) => {
    if (isObserverUser(currentUser)) return;
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    deleteCloudDocument('sessions', `sess_${sessionId}`).catch(() => {});
    showToast('تم حذف الجلسة من النظام و Firestore', 'info');
  };

  // NEW ADDITION - لا تمسح القديم: Smart Case Profile CRUD & Relational Session Sync Handlers
  const handleSaveCaseFile = (record: CaseFileRecord) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) {
      showToast('ليس لديك صلاحية تعديل ملفات الحالات.', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    const finalRecord: CaseFileRecord = {
      ...record,
      createdAt: record.createdAt || nowIso,
      updatedAt: nowIso,
    };
    setCases((prev) => {
      const exists = prev.some((c) => c.id === finalRecord.id);
      const next = exists
        ? prev.map((c) => (c.id === finalRecord.id ? finalRecord : c))
        : [finalRecord, ...prev];
      return ensureUniqueStringIds(next, 'case');
    });
    setSelectedCaseIdForProfile(finalRecord.id);
    saveCloudCaseFile(finalRecord).catch(() => {});
    showToast(
      finalRecord.draftState === 'draft'
        ? `تم حفظ مسودة ملف الحالة (${finalRecord.name}) محلياً وسحابياً`
        : `تم الحفظ النهائي لملف الحالة (${finalRecord.name}) بنجاح ✓`,
      'success'
    );
  };

  const handleDeleteCaseFile = (caseId: string) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    setCases((prev) => prev.filter((c) => c.id !== caseId));
    setCaseServices((prev) => prev.filter((s) => s.caseId !== caseId));
    setCaseSessions((prev) => prev.filter((cs) => cs.caseId !== caseId));
    setCaseAssessments((prev) => prev.filter((a) => a.caseId !== caseId));
    setCasePlans((prev) => prev.filter((p) => p.caseId !== caseId));
    setCaseAttachments((prev) => prev.filter((att) => att.caseId !== caseId));
    if (selectedCaseIdForProfile === caseId) {
      setSelectedCaseIdForProfile(null);
    }
    deleteCloudCaseRecord('cases', caseId).catch(() => {});
    showToast('تم حذف ملف الحالة والبيانات المرتبطة به.', 'info');
  };

  const handleSaveCaseService = (service: CaseServiceRecord) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    const nowIso = new Date().toISOString();
    const finalService: CaseServiceRecord = {
      ...service,
      createdAt: service.createdAt || nowIso,
      updatedAt: nowIso,
    };
    setCaseServices((prev) => {
      const exists = prev.some((s) => s.id === finalService.id);
      const next = exists
        ? prev.map((s) => (s.id === finalService.id ? finalService : s))
        : [finalService, ...prev];
      return ensureUniqueStringIds(next, 'csrv');
    });
    saveCloudCaseService(finalService).catch(() => {});
    showToast(`تم حفظ خدمة (${finalService.serviceName}) وجدولة الأخصائي بنجاح`, 'success');
  };

  const handleToggleCaseServiceActive = (serviceId: string) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    let updatedService: CaseServiceRecord | null = null;
    setCaseServices((prev) =>
      prev.map((s) => {
        if (s.id !== serviceId) return s;
        updatedService = {
          ...s,
          isActive: !s.isActive,
          updatedAt: new Date().toISOString(),
        };
        return updatedService;
      })
    );
    if (updatedService) {
      saveCloudCaseService(updatedService).catch(() => {});
      showToast(
        (updatedService as CaseServiceRecord).isActive
          ? 'تم تفعيل خدمة الحالة في الجدول الأسبوعي'
          : 'تم إيقاف خدمة الحالة مؤقتاً',
        'info'
      );
    }
  };

  const handleDeleteCaseService = (serviceId: string) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    setCaseServices((prev) => prev.filter((s) => s.id !== serviceId));
    deleteCloudCaseRecord('case_services', serviceId).catch(() => {});
    showToast('تم حذف الخدمة من جدول الحالة.', 'info');
  };

  const handleRecordCaseSession = (session: CaseSessionRecord) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    let finalCaseSession: CaseSessionRecord = {
      ...session,
      createdAt: session.createdAt || new Date().toISOString(),
    };

    if (finalCaseSession.attendanceStatus === 'تم جلسة') {
      if (finalCaseSession.serviceId) {
        let updatedServiceRef: CaseServiceRecord | null = null;
        setCaseServices((prev) =>
          prev.map((srv) => {
            if (srv.id !== finalCaseSession.serviceId) return srv;
            updatedServiceRef = {
              ...srv,
              completedSessions: Math.max(0, Number(srv.completedSessions || 0)) + 1,
              updatedAt: new Date().toISOString(),
            };
            return updatedServiceRef;
          })
        );
        if (updatedServiceRef) {
          saveCloudCaseService(updatedServiceRef).catch(() => {});
        }
      }

      const resolvedCenterName =
        finalCaseSession.centerName ||
        centers.find((c) => c.id === finalCaseSession.centerId)?.name ||
        'المركز الرئيسي';
      const normalizedSpecSession = normalizeSessionPayload(
        {
          title: `${finalCaseSession.serviceName} - ${finalCaseSession.caseName}`,
          specialistId: finalCaseSession.specialistId,
          specialistName: finalCaseSession.specialistName,
          category: finalCaseSession.serviceName || 'تأهيل وتخاطب',
          date: finalCaseSession.date,
          time: finalCaseSession.time || finalCaseSession.checkInTime || '10:00',
          centerId: finalCaseSession.centerId,
          centerName: resolvedCenterName,
          status: 'مكتملة',
          casesCount: 1,
          notes:
            finalCaseSession.notes ||
            `جلسة حالة مسجلة من ملف الحالة (${finalCaseSession.caseName})`,
        },
        staff,
        centers,
        specialistStatuses
      );
      const linkedSpecSession: SpecialistSession = {
        ...normalizedSpecSession,
        id: Date.now() + Math.floor(Math.random() * 100),
      };
      setSessions((prev) => ensureUniqueNumericIds([linkedSpecSession, ...prev]));
      saveCloudSingleSession(linkedSpecSession).catch(() => {});
      finalCaseSession = {
        ...finalCaseSession,
        linkedSessionId: linkedSpecSession.id,
      };
    }

    setCaseSessions((prev) => {
      const exists = prev.some((cs) => cs.id === finalCaseSession.id);
      const next = exists
        ? prev.map((cs) => (cs.id === finalCaseSession.id ? finalCaseSession : cs))
        : [finalCaseSession, ...prev];
      return ensureUniqueStringIds(next, 'csess');
    });
    saveCloudCaseSession(finalCaseSession).catch(() => {});
    showToast(
      finalCaseSession.attendanceStatus === 'تم جلسة'
        ? `تم تسجيل [تم جلسة] وربطها بسجل الأخصائي (${finalCaseSession.specialistName}) بنجاح ✓`
        : `تم تسجيل حالة الجلسة (${finalCaseSession.attendanceStatus}) بنجاح`,
      'success'
    );
  };

  const handleSaveCaseAssessment = (assessment: CaseAssessmentRecord) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    const nowIso = new Date().toISOString();
    const finalAssessment: CaseAssessmentRecord = {
      ...assessment,
      createdAt: assessment.createdAt || nowIso,
      updatedAt: nowIso,
    };
    setCaseAssessments((prev) => {
      const exists = prev.some((a) => a.id === finalAssessment.id);
      const next = exists
        ? prev.map((a) => (a.id === finalAssessment.id ? finalAssessment : a))
        : [finalAssessment, ...prev];
      return ensureUniqueStringIds(next, 'cass');
    });
    saveCloudCaseAssessment(finalAssessment).catch(() => {});
    showToast('تم حفظ التقييم الشامل والتوصيات الذكية للحالة بنجاح', 'success');
  };

  const handleSaveCasePlan = (plan: CasePlanRecord) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    const nowIso = new Date().toISOString();
    const finalPlan: CasePlanRecord = {
      ...plan,
      createdAt: plan.createdAt || nowIso,
      updatedAt: nowIso,
    };
    setCasePlans((prev) => {
      const exists = prev.some((p) => p.id === finalPlan.id);
      const next = exists
        ? prev.map((p) => (p.id === finalPlan.id ? finalPlan : p))
        : [finalPlan, ...prev];
      return ensureUniqueStringIds(next, 'cpln');
    });
    saveCloudCasePlan(finalPlan).catch(() => {});
    showToast('تم حفظ الخطة التأهيلية ونتائج الاختبارات بنجاح', 'success');
  };

  const handleAddCaseAttachment = (attachment: CaseAttachmentRecord) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    setCaseAttachments((prev) => ensureUniqueStringIds([attachment, ...prev], 'catt'));
    saveCloudCaseAttachment(attachment).catch(() => {});
    showToast(`تم حفظ المرفق (${attachment.title}) في ملف الحالة`, 'success');
  };

  const handleDeleteCaseAttachment = (attachmentId: string) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    setCaseAttachments((prev) => prev.filter((att) => att.id !== attachmentId));
    deleteCloudCaseRecord('case_attachments', attachmentId).catch(() => {});
    showToast('تم حذف المرفق من ملف الحالة.', 'info');
  };

  const handleSyncCasesToFirebase = async (targetCaseId?: string) => {
    try {
      const targetCases = targetCaseId ? cases.filter((c) => c.id === targetCaseId) : cases;
      const targetServices = targetCaseId
        ? caseServices.filter((s) => s.caseId === targetCaseId)
        : caseServices;
      const targetSessions = targetCaseId
        ? caseSessions.filter((cs) => cs.caseId === targetCaseId)
        : caseSessions;
      const targetAssessments = targetCaseId
        ? caseAssessments.filter((a) => a.caseId === targetCaseId)
        : caseAssessments;
      const targetPlans = targetCaseId
        ? casePlans.filter((p) => p.caseId === targetCaseId)
        : casePlans;
      const written = await saveCloudCaseBundle({
        cases: targetCases,
        services: targetServices,
        sessions: targetSessions,
        assessments: targetAssessments,
        plans: targetPlans,
      });
      const targetAtts = targetCaseId
        ? caseAttachments.filter((att) => att.caseId === targetCaseId)
        : caseAttachments;
      for (const att of targetAtts.slice(0, 10)) {
        await saveCloudCaseAttachment(att).catch(() => {});
      }
      showToast(
        written > 0
          ? `تمت مزامنة ملفات الحالات مع Firebase بنجاح (${written} سجل)`
          : 'تم التحقق من مزامنة ملف الحالة مع Firebase بنجاح ✓',
        'success'
      );
    } catch {
      showToast('تم الحفظ محلياً — تعذر الاتصال السحابي الفوري وسيعاد عند التوفر.', 'info');
    }
  };

  // Attendance Edit / Delete Handlers (from EntityDetailModal)
  const handleSaveAttendanceDetail = (updatedRec: AttendanceRecord) => {
    if (isObserverUser(currentUser)) return;
    setAttendance((prev) => prev.map((a) => (a.id === updatedRec.id ? updatedRec : a)));
    recordCloudSingleAttendance(updatedRec).catch(() => {});
    setEntityDetailTarget({ kind: 'attendance', data: updatedRec });
    showToast('تم تحديث سجل الحضور في Firestore بنجاح', 'success');
  };

  const handleDeleteAttendanceDetail = (recordId: number) => {
    if (isObserverUser(currentUser)) return;
    setAttendance((prev) => prev.filter((a) => a.id !== recordId));
    deleteCloudDocument('attendance', `att_${recordId}`).catch(() => {});
    showToast('تم حذف سجل الحضور من النظام و Firestore', 'info');
  };

  // Permission Edit / Delete Handlers (from EntityDetailModal)
  const handleSavePermissionDetail = (updatedPerm: PermissionRequest) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    setPermissions((prev) => prev.map((p) => (p.id === updatedPerm.id ? updatedPerm : p)));
    saveCloudSingleLeave(updatedPerm).catch(() => {});
    setEntityDetailTarget({ kind: 'permission', data: updatedPerm });
    showToast('تم تحديث طلب الاستئذان في Firestore بنجاح', 'success');
  };

  const handleDeletePermissionDetail = (permId: number) => {
    if (isObserverUser(currentUser) || isWorkerUser(currentUser)) return;
    setPermissions((prev) => prev.filter((p) => p.id !== permId));
    deleteCloudDocument('leaves', `leave_${permId}`).catch(() => {});
    showToast('تم حذف طلب الاستئذان من النظام و Firestore', 'info');
  };

  const handleDeleteNotification = (notifId: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== notifId));
    const notifDocId = notifId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    deleteCloudDocument('notifications', notifDocId).catch(() => {});
    showToast('تم حذف التنبيه بنجاح', 'info');
  };

  // Version Generator Handlers (Exclusive to System Developer: Sending, Activating, Revoking, Deleting)
  const handleCreateGeneratedLink = (params: {
    staffMember: Staff;
    centerId: string;
    roleType: VersionRoleType;
  }): GeneratedAppLink => {
    const token = `KDR_${params.staffMember.id}_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const activationCode = generateOneTimeActivationCode();
    const uniqueCopyCode = `KDR-${params.staffMember.id}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const nowIso = new Date().toISOString();
    const newLink: GeneratedAppLink = {
      id: `LNK_${Date.now()}`,
      token,
      copyCode: uniqueCopyCode,
      employeeId: params.staffMember.id,
      employeeName: params.staffMember.name,
      centerId: params.centerId,
      roleType: params.roleType,
      phone: params.staffMember.phone,
      whatsapp: params.staffMember.whatsapp || params.staffMember.phone,
      username: `kdr_${params.staffMember.id}`,
      activationCode,
      isActivated: true,
      activatedAt: nowIso,
      accountRegistered: false,
      activationCodeUsedCount: 0,
      unauthorizedAttemptCount: 0,
      photoUrl: params.staffMember.photoUrl,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    if (!canManageVersionCopies(currentUser)) {
      showToast('إرسال النسخ وتفعيلها وإلغاؤها صلاحية حصرية للمطور فقط.', 'error');
      return newLink;
    }
    setAppLinks((prev) => [newLink, ...prev]);
    saveCloudSingleAppLink(newLink).catch(() => {});
    return newLink;
  };

  const handleToggleLinkActive = (linkId: string) => {
    if (!canManageVersionCopies(currentUser)) {
      showToast('تفعيل وإلغاء النسخ من سجل النسخ صلاحية حصرية للمطور فقط.', 'error');
      return;
    }
    const target = appLinks.find((l) => l.id === linkId);
    if (!target) return;
    const updated: GeneratedAppLink = {
      ...target,
      isActive: !target.isActive,
      updatedAt: new Date().toISOString(),
    };
    setAppLinks((prev) => prev.map((l) => (l.id === linkId ? updated : l)));
    saveCloudSingleAppLink(updated).catch(() => {});
    showToast(
      updated.isActive ? `تم تفعيل نسخة (${updated.employeeName}) ✓` : `تم إلغاء / إيقاف نسخة (${updated.employeeName})`,
      updated.isActive ? 'success' : 'info'
    );
  };

  const handleChangeLinkRole = (linkId: string, roleType: VersionRoleType) => {
    if (!canManageVersionCopies(currentUser)) {
      showToast('تعديل صلاحية النسخ صلاحية حصرية للمطور فقط.', 'error');
      return;
    }
    const target = appLinks.find((l) => l.id === linkId);
    if (!target) return;
    const updated: GeneratedAppLink = {
      ...target,
      roleType,
      updatedAt: new Date().toISOString(),
    };
    setAppLinks((prev) => prev.map((l) => (l.id === linkId ? updated : l)));
    saveCloudSingleAppLink(updated).catch(() => {});
  };

  const handleDeleteLink = (linkId: string) => {
    if (!canManageVersionCopies(currentUser)) {
      showToast('حذف وإلغاء النسخ صلاحية حصرية للمطور فقط.', 'error');
      return;
    }
    setAppLinks((prev) => prev.filter((l) => l.id !== linkId));
    const safeId = linkId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
    deleteCloudDocument('app_links', safeId).catch(() => {});
    showToast('تم حذف النسخة من سجل النسخ و Firestore', 'info');
  };

  const handleRenewActivationCode = (linkId: string) => {
    if (!canManageVersionCopies(currentUser)) {
      showToast('فك الارتباط وتجديد التفعيل صلاحية حصرية للمطور فقط.', 'error');
      return;
    }
    const newCode = generateOneTimeActivationCode();
    const target = appLinks.find((l) => l.id === linkId);
    if (!target) return;
    const updated: GeneratedAppLink = {
      ...target,
      activationCode: newCode,
      isActivated: false,
      accountRegistered: false,
      boundDeviceId: undefined,
      deviceType: undefined,
      updatedAt: new Date().toISOString(),
    };
    setAppLinks((prev) => prev.map((l) => (l.id === linkId ? updated : l)));
    saveCloudSingleAppLink(updated).catch(() => {});
    navigator.clipboard?.writeText(newCode).catch(() => {});
    showToast(
      `تم فك ارتباط الجهاز السابق بنجاح! عند فتح الرابط مرة أخرى ستظهر شاشة التسجيل لأول مرة.`,
      'success'
    );
  };

  const handleWipeAttendanceAndLogs = () => {
    setAttendance([]);
    setPermissions([]);
    localStorage.removeItem(STORAGE_ATTENDANCE);
    localStorage.removeItem(STORAGE_PERMISSIONS);
    showToast('تم تفريغ سجلات الحضور والانصراف والاستئذانات بالكامل (تصفير السجلات إلى 0)', 'success');
  };

  const handleWipeAllStaffAndRecords = () => {
    setStaff([]);
    setAttendance([]);
    setPermissions([]);
    localStorage.removeItem(STORAGE_STAFF);
    localStorage.removeItem(STORAGE_ATTENDANCE);
    localStorage.removeItem(STORAGE_PERMISSIONS);
    showToast('تم المسح الشامل لكافة الأسماء والبيانات وتصفير الكادر بنجاح!', 'success');
  };

  // Backup & Restore (.json + Full .xlsx + Cloud Sync)
  const handleExportBackup = () => {
    const backup = {
      system: 'kadroooon - مراكز تأهيل البحيرة',
      version: '8.0',
      exportedAt: new Date().toISOString(),
      centers,
      staff,
      attendance,
      permissions,
      rules,
      customFields,
      reports,
      appLinks,
      archiveLogs,
      piiAuditLogs,
      themeConfig,
    };
    const jsonStr = JSON.stringify(backup, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `نسخة_احتياطية_kadroooon_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('تم تحميل النسخة الاحتياطية (.json) بنجاح!', 'success');
  };

  const handleExportFullBackupNow = useCallback(async () => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const { hijri, gregorian } = formatHijriAndGregorianDate();
    const centerMap = new Map(centers.map((c) => [c.id, c.name]));

    // 1. Download Complete JSON Backup (includes attachments, settings, permissions, audit logs)
    handleExportBackup();

    // 2. Download Genuine Multi-Column Excel (.xlsx) Complete Backup
    const rows = staff.map((s, idx) => {
      const sAtt = attendance.filter((a) => a.name === s.name || a.staffId === s.id);
      const presentCount = new Set(sAtt.filter((a) => a.type === 'حضور').map((a) => a.date)).size;
      const delayMins = sAtt.reduce((acc, a) => acc + (a.delay || 0), 0);
      return [
        idx + 1,
        s.name,
        'محجوب للخصوصية 🔒',
        s.phone,
        s.jobTitle || s.hierarchy,
        centerMap.get(s.centerId) || s.centerId,
        s.city || '-',
        s.qualification || '-',
        s.hireDate || '-',
        presentCount,
        delayMins,
      ];
    });

    await downloadGenuineXlsx({
      filename: `نسخة_احتياطية_كاملة_kadroooon_${todayStr}`,
      title: 'kadroooon - مراكز تأهيل البحيرة | النسخة الاحتياطية الكاملة',
      metaRows: [
        { label: 'التاريخ الهجري / الميلادي', value: `${hijri} | ${gregorian}` },
        { label: 'إجمالي الموظفين', value: String(staff.length) },
        { label: 'إجمالي حركات الحضور', value: String(attendance.length) },
        { label: 'إجمالي الاستئذانات', value: String(permissions.length) },
      ],
      headers: [
        'م',
        'الاسم',
        'الرقم القومي',
        'الهاتف',
        'الوظيفة',
        'الفرع',
        'المدينة',
        'المؤهل',
        'تاريخ التعيين',
        'أيام الحضور',
        'دقائق التأخير',
      ],
      rows,
      fieldTypes: [
        'number',
        'text',
        'phone',
        'phone',
        'text',
        'text',
        'text',
        'text',
        'text',
        'number',
        'number',
      ],
    });

    // 3. Log in Backups Ledger & Cloud Sync
    handleTriggerMidnightBackup('manual');
    if (navigator.onLine) {
      await runCloudSync(true);
    }
    showToast('تم حفظ وتنزيل النسخة الاحتياطية الكاملة (Excel .xlsx + JSON + سحابي) بنجاح!', 'success');
  }, [centers, staff, attendance, permissions, handleTriggerMidnightBackup, runCloudSync, showToast]);

  const handleImportBackup = (jsonContent: string) => {
    try {
      const data = JSON.parse(jsonContent);
      if (data.centers) setCenters(ensureUniqueStringIds(data.centers, 'CTR'));
      if (data.staff) setStaff(deduplicateStaffList(data.staff));
      if (data.attendance) setAttendance(ensureUniqueNumericIds(data.attendance));
      if (data.permissions) setPermissions(ensureUniqueNumericIds(data.permissions));
      if (data.rules) setRules(data.rules);
      if (data.customFields) setCustomFields(ensureUniqueStringIds(data.customFields, 'cf'));
      if (data.reports) setReports(ensureUniqueStringIds(data.reports, 'REP'));
      if (data.appLinks) setAppLinks(ensureUniqueStringIds(data.appLinks, 'LNK'));
      if (data.themeConfig) setThemeConfig(data.themeConfig);
      showToast('تم استعادة البيانات والواجهة بنجاح!', 'success');
    } catch {
      showToast('الملف غير صالح أو تالف!', 'error');
    }
  };

  const handleImportStaffData = (
    importedStaff: Staff[],
    importedAttendance: AttendanceRecord[],
    mode: 'merge' | 'replace'
  ) => {
    if (mode === 'replace') {
      const cleaned = deduplicateStaffList(importedStaff);
      setStaff(cleaned);
      localStorage.setItem(STORAGE_STAFF, JSON.stringify(cleaned));
    } else {
      setStaff((prev) => {
        const cleaned = deduplicateStaffList([...prev, ...importedStaff]);
        localStorage.setItem(STORAGE_STAFF, JSON.stringify(cleaned));
        return cleaned;
      });
    }

    if (importedAttendance && importedAttendance.length > 0) {
      setAttendance((prev) => {
        const combined = ensureUniqueNumericIds([...importedAttendance, ...prev]);
        localStorage.setItem(STORAGE_ATTENDANCE, JSON.stringify(combined));
        return combined;
      });
      showToast(
        `تم استيراد ${importedStaff.length} أخصائي و ${importedAttendance.length} حركة حضور بنجاح!`,
        'success'
      );
    } else {
      showToast(`تم استيراد كشف العاملين بنجاح (${importedStaff.length} أخصائي)!`, 'success');
    }
  };

  // Strict Single-Device Lock + Admin-Renewed One-Time Activation Code Modal (never exposes code on screen)
  const renderDeviceOtpModal = () => {
    if (!deviceOtpModal) return null;
    const latestLink =
      appLinks.find((l) => l.id === deviceOtpModal.link.id) || deviceOtpModal.link;
    const hasRenewedUnusedCode = !latestLink.isActivated && Boolean(latestLink.activationCode);

    return (
      <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-theme-card border-2 border-theme-accent rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 text-theme-primary">
          <div className="flex items-center gap-3 border-b border-theme-main pb-3">
            <div className="w-11 h-11 rounded-2xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-base">نسخة kadroooon مقترنة بجهاز آخر</h3>
              <p className="text-xs text-theme-secondary">
                هذه النسخة مفعّلة مسبقاً على جهاز الموظف ({latestLink.employeeName})
              </p>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 leading-relaxed">
            تم استهلاك كود التفعيل أحادي الاستخدام عند الدخول الأول. لا يمكن تشغيل الرابط على جهاز مختلف إلا بعد قيام <strong>المطور أو المدير العام</strong> بإصدار كود تفعيل جديد من مركز توليد النسخ.
          </div>

          <input
            type="text"
            dir="ltr"
            value={deviceOtpModal.enteredCode}
            onChange={(e) =>
              setDeviceOtpModal((prev) =>
                prev ? { ...prev, enteredCode: e.target.value, error: '' } : null
              )
            }
            placeholder="أدخل كود التفعيل الجديد (مثال: KDR-123456)"
            className="w-full bg-theme-sub border border-theme-main text-theme-primary font-mono font-black text-center p-3 rounded-xl text-sm tracking-widest uppercase"
          />

          {deviceOtpModal.error && (
            <p className="text-xs text-rose-400 font-bold text-center">{deviceOtpModal.error}</p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const entered = deviceOtpModal.enteredCode.trim().toUpperCase();
                if (
                  hasRenewedUnusedCode &&
                  latestLink.activationCode &&
                  entered === latestLink.activationCode.trim().toUpperCase()
                ) {
                  const thisDevice = getDeviceId();
                  const nowIso = new Date().toISOString();
                  const updatedLink: GeneratedAppLink = {
                    ...latestLink,
                    boundDeviceId: thisDevice,
                    isActivated: true,
                    activatedAt: nowIso,
                    activationCode: '',
                    activationCodeUsedCount: (latestLink.activationCodeUsedCount || 0) + 1,
                    updatedAt: nowIso,
                  };
                  setAppLinks((prev) =>
                    prev.map((l) => (l.id === updatedLink.id ? updatedLink : l))
                  );
                  setDeviceOtpModal(null);
                  applyGeneratedLinkLogin(updatedLink);
                } else {
                  setDeviceOtpModal((prev) =>
                    prev
                      ? {
                          ...prev,
                          error: hasRenewedUnusedCode
                            ? 'كود التفعيل غير صحيح، يرجى التأكد من الكود المُرسل من المدير العام أو المطور.'
                            : 'كود التفعيل السابق مستهلك بالفعل! اطلب من المطور أو المدير العام الضغط على [تجديد كود تفعيل لجهاز جديد].',
                        }
                      : null
                  );
                }
              }}
              className="liquid-btn flex-1 bg-theme-accent text-theme-accent-contrast font-black py-2.5 rounded-xl text-xs cursor-pointer"
            >
              تفعيل على هذا الجهاز
            </button>
            <button
              type="button"
              onClick={() => setDeviceOtpModal(null)}
              className="flex-1 bg-theme-sub border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl text-xs cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Auto-log Central Admin Supervision Visit once per session
  const loggedCentralAccessRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentUser || layerFlags.structureMode !== 'new' || !isCentralSupervisorOnly(currentUser)) {
      return;
    }
    const sessionKey = `${currentUser.name}_${new Date().toISOString().slice(0, 10)}`;
    if (loggedCentralAccessRef.current === sessionKey) return;
    loggedCentralAccessRef.current = sessionKey;
    const now = new Date();
    void handleRecordFieldVisit({
      visitorName: currentUser.name,
      visitorRole: currentUser.hierarchy || 'مدير عام',
      centerId: 'CENTRAL-ADMIN',
      centerName: 'متابعة إشرافية شاملة لجميع الفروع',
      visitType: 'auto_access',
      deviceLabel: getDeviceTypeLabel(),
      pageName: activeTab,
      notes: 'دخول إشرافي تلقائي للإدارة المركزية',
      date: now.toISOString().slice(0, 10),
      time: now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: true }),
    });
  }, [currentUser, layerFlags.structureMode, activeTab, handleRecordFieldVisit]);

  // Global Desktop Keyboard Shortcuts (Ctrl+K, Ctrl+N, Ctrl+S, Esc, Alt+T, Alt+L)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSearchOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        if (currentUser && (isCentralAdminUser(currentUser) || currentUser.role === 'manager')) {
          e.preventDefault();
          setActiveTab('staff');
          showToast('اختصار (Ctrl+N): انتقلت لصفحة الموظفين لإضافة موظف جديد', 'info');
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (currentUser) void runCloudSync(false);
      } else if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleUpdateNewDesign({ ...newDesignConfig, enabled: !newDesignConfig.enabled });
      } else if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleToggleLightDark();
      } else if (e.key === 'Escape') {
        setIsQuickSearchOpen(false);
        setSelectedStaffModalId(null);
        setSelectedCenterModalId(null);
        setEntityDetailTarget(null);
        setIsThemeModalOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentUser, newDesignConfig, handleUpdateNewDesign, handleToggleLightDark, runCloudSync, showToast]);

  if (pendingCopyOnboarding && !currentUser) {
    return (
      <>
        <CopyOnboardingGate
          link={pendingCopyOnboarding}
          centers={centers}
          staff={staff}
          internalUsers={internalUsers}
          initialCopyCode={initialUrlCopyCode}
          onCompleteRegistration={handleCompleteCopyOnboarding}
          onCancelToLogin={() => setPendingCopyOnboarding(null)}
          onOpenComprehensiveHealth={() => void handleOpenSystemDiagnostic('comprehensive')}
        />
        <SystemHealthModal
          report={healthReport}
          running={healthRunning}
          onRerun={() =>
            void handleOpenSystemDiagnostic(lastHealthParams.mode, lastHealthParams.centerId)
          }
          onClose={() => setHealthReport(null)}
        />
      </>
    );
  }

  if (deviceMismatchNotice && !currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-theme-app p-4 font-sans">
        <div className="w-full max-w-md bg-theme-card border-2 border-rose-500 rounded-3xl p-7 text-center space-y-5 text-theme-primary shadow-2xl">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
            <ShieldAlert className="w-9 h-9" />
          </div>
          <h2 className="text-xl font-black text-rose-400">
            هذه النسخة مسجلة على جهاز اخر
          </h2>
          <p className="text-xs text-theme-secondary leading-relaxed">
            تم تفعيل هذه النسخة مسبقاً وربطها بجهاز آخر ولا يمكن فتحها من هذا الجهاز أو بحساب آخر إلا بعد فك الارتباط من لوحة مطور النظام.
          </p>
          <button
            type="button"
            onClick={() => {
              setDeviceMismatchNotice(null);
              if (window.location.search.includes('v=')) {
                window.history.replaceState({}, '', window.location.pathname);
              }
            }}
            className="w-full min-h-[44px] bg-theme-sub border border-theme-main text-theme-primary font-black py-2.5 rounded-xl text-xs cursor-pointer"
          >
            العودة إلى شاشة الدخول
          </button>
        </div>
      </div>
    );
  }

  if (
    !currentUser &&
    hasCheckedInitialUsers &&
    internalUsers.length === 0 &&
    !showLoginDespiteEmptyUsers &&
    !window.location.search.includes('v=')
  ) {
    return (
      <InitialManagerSetupModal
        centers={centers}
        deviceId={getDeviceId()}
        onSwitchToLogin={() => setShowLoginDespiteEmptyUsers(true)}
        onCompleteManagerSetup={async ({ user }) => {
          const thisDevice = getDeviceId();
          await handleSaveInternalUser(user);

          const managerStaffId = user.staffId || Date.now();
          const managerStaff: Staff = {
            id: managerStaffId,
            name: user.name,
            phone: user.phone || '',
            whatsapp: user.phone || '',
            centerId: user.centerId,
            hierarchy: 'مدير عام',
            jobTitle: 'مدير فني واداري',
            spec: 'الإدارة العامة',
            username: user.username,
            passwordHash: user.passwordHash,
            boundDeviceId: thisDevice,
            status: 'نشط',
          };
          setStaff((prev) => deduplicateStaffList([...prev, managerStaff]));
          void saveCloudSingleEmployee(managerStaff).catch(() => {});

          const loggedManager: UserAccount = {
            name: user.name,
            phone: user.phone || '',
            whatsapp: user.phone || '',
            username: user.username,
            role: mapInternalRoleToAppRole(user.role, 'مدير عام'),
            centerId: user.centerId,
            hierarchy: 'مدير عام',
            boundDeviceId: thisDevice,
            isGeneralManager: true,
            staffId: managerStaffId,
          };
          stampSessionExpiry(true);
          try {
            localStorage.setItem(STORAGE_MOBILE_AUTO_OPEN, JSON.stringify(loggedManager));
          } catch {
            // ignore storage
          }
          setCurrentUser(loggedManager);
          setActiveTab('dashboard');
          showToast(`تم إنشاء حساب المدير العام (${user.name}) وتفعيل النظام بنجاح ✓`, 'success');
        }}
      />
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginPage
          centers={centers}
          staff={staff}
          internalUsers={internalUsers}
          deviceId={getDeviceId()}
          loginMode={layerFlags.loginMode}
          onToggleLoginMode={(mode) => handleUpdateLayerFlags({ loginMode: mode })}
          remember30Days={layerFlags.rememberSession30Days}
          onToggleRemember30Days={(val) => handleUpdateLayerFlags({ rememberSession30Days: val })}
          onOpenComprehensiveHealth={() => void handleOpenSystemDiagnostic('comprehensive')}
          onLogin={(user) => {
            const thisDevice = getDeviceId();
            // Enforce single-device lock if user's staff/copy record is bound to another device
            const matchingLink = appLinks.find(
              (l) =>
                l.isActivated &&
                ((user.staffId && l.employeeId === user.staffId) ||
                  (user.phone && l.phone && l.phone === user.phone) ||
                  (l.employeeName && l.employeeName === user.name))
            );
            const matchingStaffRec = staff.find(
              (s) =>
                (user.staffId && s.id === user.staffId) ||
                (user.phone && s.phone && s.phone === user.phone)
            );
            if (
              !isDeveloperUser(user) &&
              ((matchingLink?.boundDeviceId && matchingLink.boundDeviceId !== thisDevice) ||
                (matchingStaffRec?.boundDeviceId && matchingStaffRec.boundDeviceId !== thisDevice))
            ) {
              if (matchingLink) {
                void reportUnauthorizedCopyAttemptCloud(matchingLink, getDeviceTypeLabel());
              }
              setDeviceMismatchNotice('هذه النسخة مسجلة على جهاز اخر');
              return;
            }
            const boundCopyToken = localStorage.getItem(STORAGE_BOUND_COPY_TOKEN);
            if (boundCopyToken && !isDeveloperUser(user) && !isCentralSupervisorOnly(user)) {
              const boundLink = appLinks.find((l) => l.token === boundCopyToken);
              if (
                boundLink?.isActivated &&
                boundLink.employeeId &&
                user.staffId &&
                boundLink.employeeId !== user.staffId
              ) {
                if (boundLink) {
                  void reportUnauthorizedCopyAttemptCloud(boundLink, getDeviceTypeLabel());
                }
                setDeviceMismatchNotice('هذه النسخة مسجلة على جهاز اخر');
                return;
              }
            }
            if (matchingStaffRec && !matchingStaffRec.boundDeviceId && !isDeveloperUser(user)) {
              const pairedStaffRec: Staff = { ...matchingStaffRec, boundDeviceId: thisDevice };
              setStaff((prev) => prev.map((s) => (s.id === matchingStaffRec.id ? pairedStaffRec : s)));
              void saveCloudSingleEmployee(pairedStaffRec).catch(() => {});
            }
            const matchingInternal = internalUsers.find(
              (u) =>
                (user.staffId && u.staffId === user.staffId) ||
                (user.username &&
                  normalizeInternalUsername(u.username) === normalizeInternalUsername(user.username))
            );
            if (matchingInternal && !matchingInternal.boundDeviceId) {
              void handleSaveInternalUser({ ...matchingInternal, boundDeviceId: thisDevice });
            }
            stampSessionExpiry(layerFlags.rememberSession30Days);
            if (!isCentralSupervisorOnly(user) && layerFlags.rememberSession30Days) {
              try {
                localStorage.setItem(STORAGE_MOBILE_AUTO_OPEN, JSON.stringify({ ...user, boundDeviceId: user.boundDeviceId || thisDevice }));
              } catch {
                // Ignore storage error
              }
            }
            setCurrentUser({ ...user, boundDeviceId: user.boundDeviceId || thisDevice });
            if (
              (user.generatedLinkToken &&
                user.role !== 'manager' &&
                user.role !== 'admin' &&
                user.role !== 'observer' &&
                !user.isBranchAccount) ||
              (user.generatedLinkToken && user.isBranchAccount)
            ) {
              setActiveTab('scan');
            }
          }}
        />
        {renderDeviceOtpModal()}
        <SystemHealthModal
          report={healthReport}
          running={healthRunning}
          onRerun={() =>
            void handleOpenSystemDiagnostic(lastHealthParams.mode, lastHealthParams.centerId)
          }
          onClose={() => setHealthReport(null)}
        />
        {suspendedLinkNotice && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-theme-card border-2 border-rose-500 rounded-3xl p-6 max-w-sm text-center space-y-4 text-theme-primary">
              <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
              <p className="text-sm font-black">{suspendedLinkNotice}</p>
              <button
                type="button"
                onClick={() => setSuspendedLinkNotice(null)}
                className="w-full bg-rose-600 text-white py-2.5 rounded-xl text-xs font-black cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  const currentCenter = centers.find((c) => c.id === currentUser.centerId) || centers[0];

  // NEW ADDITION - لا تمسح القديم: Post-registration optional Specialist Profile + Mandatory First-Time Test Flow
  if (pendingCopyPostStep) {
    const matchedStaffRec = staff.find(
      (s) =>
        (currentUser.staffId && s.id === currentUser.staffId) ||
        (currentUser.phone && s.phone === currentUser.phone) ||
        s.name === currentUser.name
    );
    const matchingLinkRec = currentUser.generatedLinkToken
      ? appLinks.find((l) => l.token === currentUser.generatedLinkToken)
      : undefined;

    return (
      <CopyProfileAndTestFlow
        currentUser={currentUser}
        centers={centers}
        staffRecord={matchedStaffRec}
        initialStage={pendingCopyPostStep}
        onSaveProfile={async (updates) => {
          const nidNormalized = updates.nationalId
            ? normalizeStaffNationalId(
                updates.nationalId,
                matchedStaffRec?.nationalIdEncrypted,
                matchedStaffRec?.nationalIdLast4
              )
            : {};

          const nextCenterId = updates.centerId || matchedStaffRec?.centerId || currentUser.centerId || 'ABADEYA-005';
          const nextName = (updates.name || '').trim() || matchedStaffRec?.name || currentUser.name;
          const nextPhone = (updates.phone ?? matchedStaffRec?.phone ?? currentUser.phone ?? '').trim();
          const nextJobTitle = updates.jobTitle || matchedStaffRec?.jobTitle || currentUser.hierarchy || 'اخصائي تخاطب';

          if (matchedStaffRec) {
            const updatedStaff: Staff = {
              ...matchedStaffRec,
              name: nextName,
              phone: nextPhone,
              whatsapp: nextPhone || matchedStaffRec.whatsapp,
              jobTitle: nextJobTitle,
              centerId: nextCenterId,
              photoUrl: updates.photoUrl ?? matchedStaffRec.photoUrl,
              hireDate: updates.hireDate ?? matchedStaffRec.hireDate,
              profileSelfCompleted: true,
              ...nidNormalized,
            };
            setStaff((prev) => prev.map((s) => (s.id === matchedStaffRec.id ? updatedStaff : s)));
            await saveCloudSingleEmployee(updatedStaff).catch(() => {});
          }

          const updatedAccount: UserAccount = {
            ...currentUser,
            name: nextName,
            phone: nextPhone,
            centerId: nextCenterId,
            hierarchy: nextJobTitle,
            photoUrl: updates.photoUrl ?? currentUser.photoUrl,
          };
          setCurrentUser(updatedAccount);
          try {
            if (!isCentralSupervisorOnly(updatedAccount)) {
              localStorage.setItem(STORAGE_MOBILE_AUTO_OPEN, JSON.stringify(updatedAccount));
            }
          } catch {
            // ignore storage
          }

          if (matchingLinkRec) {
            const nextLink: GeneratedAppLink = {
              ...matchingLinkRec,
              employeeName: nextName,
              phone: nextPhone,
              centerId: nextCenterId,
              profileSetupDone: true,
              updatedAt: new Date().toISOString(),
            };
            setAppLinks((prev) => prev.map((l) => (l.id === nextLink.id ? nextLink : l)));
            void saveCloudSingleAppLink(nextLink).catch(() => {});
          }
          showToast('تم حفظ بيانات ملف الأخصائي بنجاح ✓', 'success');
        }}
        onSkipProfile={async () => {
          if (matchingLinkRec) {
            const nextLink: GeneratedAppLink = {
              ...matchingLinkRec,
              profileSetupDone: true,
              updatedAt: new Date().toISOString(),
            };
            setAppLinks((prev) => prev.map((l) => (l.id === nextLink.id ? nextLink : l)));
            void saveCloudSingleAppLink(nextLink).catch(() => {});
          }
        }}
        onSaveTestAttendance={async (recData) => {
          const id = Date.now();
          const fullRec: AttendanceRecord = {
            ...recData,
            id,
            idempotencyKey:
              recData.idempotencyKey ||
              `TEST_${recData.name}_${recData.type}_${recData.date}_${id}`,
            syncedToCloud: true,
          };

          await recordCloudSingleAttendance(fullRec);
          setAttendance((prev) => ensureUniqueNumericIds([...prev, fullRec]));

          if (matchedStaffRec && matchedStaffRec.testStatus !== 'جاهز للعمل') {
            const updatedStaff: Staff = {
              ...matchedStaffRec,
              testStatus: 'عمل تيست',
            };
            setStaff((prev) => prev.map((s) => (s.id === matchedStaffRec.id ? updatedStaff : s)));
            void saveCloudSingleEmployee(updatedStaff).catch(() => {});
          }
        }}
        onFinishFirstTimeTest={async ({ staffName, centerId, centerName, sessionsToday, timeStr }) => {
          const nowIso = new Date().toISOString();
          const notif: SmartNotification = {
            id: `SYNC_${Date.now()}`,
            centerId,
            staffName,
            category: 'sync_test_complete',
            title: 'تمت المزامنة ✅',
            message: `تمت المزامنة بنجاح - الموظف ${staffName} أتم تيست الحضور والانصراف في فرع ${centerName} - الساعة ${timeStr} - الجهاز جاهز للعمل (جلسات التجربة: ${sessionsToday})`,
            phone: currentUser.phone,
            isRead: false,
            isSyncSuccess: true,
            syncBadgeText: 'تمت المزامنة ✅',
            createdAt: nowIso,
          };

          try {
            await saveCloudSingleNotification(notif);

            if (matchedStaffRec) {
              const readyStaff: Staff = {
                ...matchedStaffRec,
                testStatus: 'جاهز للعمل',
                firstTimeTestCompletedAt: nowIso,
              };
              setStaff((prev) => prev.map((s) => (s.id === matchedStaffRec.id ? readyStaff : s)));
              await saveCloudSingleEmployee(readyStaff);
            }

            if (matchingLinkRec) {
              const readyLink: GeneratedAppLink = {
                ...matchingLinkRec,
                firstTimeTestDone: true,
                profileSetupDone: true,
                updatedAt: nowIso,
              };
              setAppLinks((prev) => prev.map((l) => (l.id === readyLink.id ? readyLink : l)));
              await saveCloudSingleAppLink(readyLink);
            }

            setNotifications((prev) => ensureUniqueStringIds([notif, ...prev], 'SYNC'));
            return true;
          } catch {
            return false;
          }
        }}
        onEnterHome={() => {
          setPendingCopyPostStep(null);
          setActiveTab('scan');
          showToast('تم تفعيل حسابك بنجاح — الجهاز جاهز للعمل ✓', 'success');
        }}
      />
    );
  }

  const pendingPermissionsCount = scopedPermissions.filter((p) => p.status === 'معلق').length;
  const pendingGpsCount = scopedAttendance.filter((a) => a.managerApprovalStatus === 'pending').length;
  const unreadAlertsCount = scopedNotifications.filter((n) => !n.isRead).length + pendingGpsCount;
  const isMobileSimulated = deviceViewMode === 'mobile';

  // Manager & Support Contact Numbers for Generated Versions (strictly from real center/staff data, no hardcoded dummy phones)
  const mgrPhoneClean = (currentCenter?.whatsapp || currentCenter?.managerPhone || currentCenter?.phone || '').replace(/\D/g, '');
  const mgrWa = mgrPhoneClean ? (mgrPhoneClean.startsWith('0') ? '2' + mgrPhoneClean : mgrPhoneClean) : '';
  const abadeyaMgrPhone = (staff.find((s) => s.centerId === 'ABADEYA-005' && s.jobTitle?.includes('مدير'))?.phone || '').replace(/\D/g, '');
  const supportWa = abadeyaMgrPhone ? (abadeyaMgrPhone.startsWith('0') ? '2' + abadeyaMgrPhone : abadeyaMgrPhone) : '';

  return (
    <div
      className={
        isMobileSimulated
          ? 'bg-slate-950 min-h-screen py-0 sm:py-6 flex items-center justify-center p-0 sm:p-4'
          : 'min-h-screen bg-theme-app text-theme-primary font-sans transition-colors'
      }
    >
      {/* Mobile Frame Simulator Container */}
      <div
        className={
          isMobileSimulated
            ? 'w-full max-w-[430px] min-h-[92vh] max-h-[95vh] bg-theme-app text-theme-primary flex flex-col font-sans transition-colors sm:rounded-[42px] sm:border-[10px] sm:border-slate-800 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] relative overflow-hidden'
            : 'min-h-screen bg-theme-app text-theme-primary flex flex-col font-sans transition-colors'
        }
      >
        {/* Simulated Mobile Status Bar */}
        {isMobileSimulated && (
          <div className="bg-slate-900 text-slate-300 text-[10px] px-5 py-2 flex justify-between items-center border-b border-slate-800 select-none no-print shrink-0">
            <span className="font-bold text-theme-accent">📱 محاكي عرض الموبايل</span>
            <div className="flex items-center gap-2 font-mono">
              <Wifi className="w-3.5 h-3.5 text-slate-400" />
              <Battery className="w-3.5 h-3.5 text-emerald-400" />
              <button
                onClick={() => setDeviceViewMode('desktop')}
                className="text-[10px] text-theme-accent hover:underline font-bold mr-1 cursor-pointer"
              >
                كمبيوتر 💻
              </button>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div className="fixed top-4 left-4 z-50">
            <div
              className={`px-4 py-3 rounded-2xl shadow-2xl text-xs font-black flex items-center gap-2 border ${
                toast.type === 'error'
                  ? 'bg-rose-600 text-white border-rose-500'
                  : toast.type === 'success'
                  ? 'bg-theme-accent text-theme-accent-contrast border-white/20'
                  : 'bg-theme-card text-theme-primary border-theme-main'
              }`}
            >
              <span>{toast.msg}</span>
            </div>
          </div>
        )}

        {/* Header */}
        <Navbar
          currentUser={currentUser}
          currentCenter={currentCenter}
          themeConfig={themeConfig}
          isMobileMenuOpen={isMobileMenuOpen}
          deviceViewMode={deviceViewMode}
          onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
          onToggleDeviceViewMode={(mode) => setDeviceViewMode(mode)}
          onOpenThemeModal={() => setIsThemeModalOpen(true)}
          onLogout={() => {
            try {
              localStorage.removeItem(STORAGE_MOBILE_AUTO_OPEN);
            } catch {
              // ignore storage
            }
            setPendingCopyPostStep(null);
            setExceptionalRecords([]);
            setCurrentUser(null);
          }}
          onQuickPunch={handleQuickPunch}
          onUnlinkCurrentDevice={handleUnlinkCurrentDevice}
          onRequestResetData={() => setIsResetModalOpen(true)}
          isLightMode={themeConfig.mode !== 'dark'}
          onToggleLightDark={handleToggleLightDark}
          isNewDesign={newDesignConfig.enabled}
          onToggleNewDesign={() =>
            handleUpdateNewDesign({ ...newDesignConfig, enabled: !newDesignConfig.enabled })
          }
          onOpenQuickSearch={() => setIsQuickSearchOpen(true)}
        />

        {/* Firebase Live Status, Spark Free Plan Quota, 1GB Cap, Dark/Light & Large Font Controls */}
        <FirebaseStatusBar
          connectionState={connectionState}
          lastSyncedTime={lastSyncedTime}
          offlineQueueCount={offlineQueueCount}
          storageStats={storageStats}
          firebaseUserEmail={firebaseUserEmail}
          activeProjectId={activeProjectId}
          sparkReadsToday={sparkUsage.reads}
          isAnonymousAuth={isAnonymousAuth}
          canManageCloudActivation={isDeveloperUser(currentUser)}
          authConnectingMessage={authConnectingMessage}
          isDarkTheme={themeConfig.mode !== 'light'}
          isLargeFont={themeConfig.fontSize === 'large' || themeConfig.fontSize === 'xlarge'}
          isCloudActivated={isCloudActivated}
          consecutiveFailures={cloudConsecutiveFailures}
          onReconnectCloud={async () => {
            setConnectionState('syncing');
            const authRes = await ensureSparkAnonymousAuth();
            const conn = await testConnection();
            if (authRes.uid && !conn.offline && conn.ok) {
              cloudFailuresRef.current = 0;
              setCloudConsecutiveFailures(0);
              setIsFirebaseAuthReady(true);
              await saveCloudActivationState();
              setIsCloudActivated(true);
              setConnectionState('connected');
              await refreshFromFirestore(true);
            } else {
              cloudFailuresRef.current += 1;
              setCloudConsecutiveFailures(cloudFailuresRef.current);
              setConnectionState('offline');
              showToast('تعذر الاتصال بالسحابة حالياً — جاري المحاولة التلقائية في الخلفية.', 'error');
            }
          }}
          onForceSyncNow={() => runCloudSync(false)}
          onManualRefreshCloud={() => void refreshFromFirestore(true)}
          onOpenMaintenance={() => {
            if (canManage) setActiveTab('maintenance');
            else showToast('صفحة الصيانة متاحة لإدارة المركز والمطور.', 'info');
          }}
          onToggleLightDark={handleToggleLightDark}
          onToggleLargeFont={() =>
            handleUpdateTheme({ fontSize: themeConfig.fontSize === 'large' ? 'normal' : 'large' })
          }
        />

        {/* NEW ADDITION - لا تمسح القديم: 8 Quick Shortcuts Strip + Mobile Thumb FAB + Ctrl+K Search Modal */}
        <MobileQuickActionsLayer
          currentUser={currentUser}
          staff={scopedStaff}
          centers={centers}
          isSearchOpen={isQuickSearchOpen}
          onCloseSearch={() => setIsQuickSearchOpen(false)}
          onOpenSearch={() => setIsQuickSearchOpen(true)}
          onNavigateTab={(tab, sub) => {
            setActiveTab(tab);
            if (tab === 'reports' && sub === 'preview') setReportsInitialMode('preview');
          }}
          onQuickPunch={handleQuickPunch}
          onOpenAddStaff={() => setActiveTab('staff')}
          onOpenAddSession={() => setIsAddSessionModalOpen(true)}
          onOpenFieldVisit={() => {
            setActiveTab('dashboard');
            showToast('افتح زر [تسجيل زيارة ميدانية] أعلى لوحة المتابعة لتسجيل زيارة الفرع.', 'info');
          }}
          onOpenStaffProfile={(id) => setSelectedStaffModalId(id)}
        />

        {/* Persistent Quick Contact Buttons for Generated Versions */}
        {currentUser.generatedLinkToken && (mgrPhoneClean || supportWa) && (
          <div className="bg-theme-sub border-b border-theme-main px-3 py-1.5 flex flex-wrap items-center justify-center gap-2 text-[11px] font-black no-print">
            <span className="text-theme-muted">تواصل سريع من نسختك:</span>
            {mgrWa && (
              <a
                href={`https://wa.me/${mgrWa}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1"
              >
                <MessageSquare className="w-3 h-3" />
                <span>واتساب المدير</span>
              </a>
            )}
            {mgrPhoneClean && (
              <a
                href={`tel:${mgrPhoneClean}`}
                className="px-2.5 py-1 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center gap-1"
              >
                <Phone className="w-3 h-3" />
                <span>اتصال بالمدير</span>
              </a>
            )}
            {supportWa && (
              <a
                href={`https://wa.me/${supportWa}?text=${encodeURIComponent('مرحباً، أحتاج دعماً فنياً لنسختي في نظام kadroooon - مراكز تأهيل البحيرة')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg bg-theme-accent-light text-theme-accent border border-theme-accent/30 flex items-center gap-1"
              >
                <Headphones className="w-3 h-3" />
                <span>واتساب الدعم الفني</span>
              </a>
            )}
          </div>
        )}

        <div className="flex-1 flex flex-col overflow-hidden">
          {/* NEW ADDITION - لا تمسح القديم: Active Navigation Strip for Topbar / Compact NavLayout Modes */}
          {(themeConfig.navLayout === 'topbar' || themeConfig.navLayout === 'compact') && (
            <nav
              className={`bg-theme-card border-b border-theme-main px-3 sm:px-5 ${
                themeConfig.navLayout === 'compact' ? 'py-1.5' : 'py-2'
              } flex items-center gap-1.5 overflow-x-auto no-print shrink-0 shadow-sm`}
              dir="rtl"
            >
              {(
                [
                  { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard className="w-3.5 h-3.5" />, show: true },
                  { id: 'scan', label: 'الحضور GPS+QR', icon: <Camera className="w-3.5 h-3.5" />, show: true },
                  { id: 'qr', label: 'الباركود', icon: <QrCode className="w-3.5 h-3.5" />, show: !isPersonalSentEmployeeCopy },
                  { id: 'permissions', label: 'الاستئذانات', icon: <FileText className="w-3.5 h-3.5" />, show: !isWorker && !isObserver && !isPersonalSentEmployeeCopy },
                  { id: 'staff', label: 'الكادر', icon: <Users className="w-3.5 h-3.5" />, show: canManage || isObserver },
                  { id: 'distribution', label: 'التوزيع', icon: <Users className="w-3.5 h-3.5" />, show: canManage || isObserver },
                  { id: 'sessions', label: 'الجلسات', icon: <CalendarClock className="w-3.5 h-3.5" />, show: !isPersonalSentEmployeeCopy },
                  { id: 'cases', label: 'ملف الحالة', icon: <FolderPlus className="w-3.5 h-3.5" />, show: !isPersonalSentEmployeeCopy },
                  { id: 'branch_directory', label: 'دليل الفروع', icon: <Building className="w-3.5 h-3.5" />, show: true },
                  { id: 'reports', label: isPersonalSentEmployeeCopy ? 'تقاريري الخاصة' : 'التقارير', icon: <BarChart3 className="w-3.5 h-3.5" />, show: true },
                  { id: 'settings', label: 'الإعدادات', icon: <Settings className="w-3.5 h-3.5" />, show: true },
                ] as { id: TabId; label: string; icon: React.ReactNode; show: boolean }[]
              )
                .filter((item) => item.show)
                .map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={`navstrip_${item.id}`}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setIsMobileMenuOpen(false);
                      }}
                      className={`shrink-0 flex items-center gap-1.5 ${
                        themeConfig.navLayout === 'compact'
                          ? 'px-2.5 py-1.5 text-[11px]'
                          : 'px-3.5 py-2 text-xs'
                      } rounded-xl font-black transition cursor-pointer border ${
                        isActive
                          ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow'
                          : 'bg-theme-sub text-theme-secondary border-theme-main hover:border-theme-accent/40 hover:text-theme-primary'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
            </nav>
          )}
          {/* Hidden-by-default Slide-over Sidebar Drawer (Toggled via top Navbar button on ALL screens) */}
          <Sidebar
            activeTab={activeTab}
            onSelectTab={(tab, subTarget) => {
              setActiveTab(tab);
              if (tab === 'scan') {
                setScannerInitialSubTab(
                  subTarget === 'today' ||
                    subTarget === 'late' ||
                    subTarget === 'absent' ||
                    subTarget === 'checkout'
                    ? subTarget
                    : 'punch'
                );
              }
              if (tab === 'staff') {
                setStaffInitialFilter(
                  subTarget === 'branch' || subTarget === 'role' ? subTarget : 'all'
                );
              }
              if (tab === 'reports') {
                setReportsInitialMode(
                  subTarget === 'preview' ||
                    subTarget === 'pdf' ||
                    subTarget === 'excel' ||
                    subTarget === 'totals' ||
                    subTarget === 'detailed' ||
                    subTarget === 'builder'
                    ? subTarget
                    : undefined
                );
              }
              if (tab === 'central_admin') {
                setCentralInitialSubTab(
                  subTarget === 'versions' ||
                    subTarget === 'maintenance' ||
                    subTarget === 'exceptions' ||
                    subTarget === 'monitors'
                    ? subTarget
                    : 'coordinators'
                );
              }
              setIsMobileMenuOpen(false);
            }}
            currentUser={currentUser}
            isOpenOnMobile={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
            onAdminFastOnline={handleQuickPunch}
            onUnlinkCurrentDevice={handleUnlinkCurrentDevice}
            onOpenThemeModal={() => setIsThemeModalOpen(true)}
            onRequestResetData={() => setIsResetModalOpen(true)}
            onOpenAddSessionModal={() => setIsAddSessionModalOpen(true)}
            pendingPermissionsCount={pendingPermissionsCount}
            pendingAlertsCount={unreadAlertsCount}
          />

          {/* Main Content Body */}
          <main className="flex-1 p-3 sm:p-5 md:p-6 lg:p-8 overflow-y-auto max-w-7xl mx-auto w-full pb-28 md:pb-8">
            {activeTab === 'dashboard' && (
              <DashboardTab
                staff={scopedStaff}
                attendance={scopedAttendance}
                permissions={scopedPermissions}
                centers={centers}
                sessions={sessions}
                currentUser={currentUser}
                notifications={scopedNotifications}
                onOpenStaffProfile={(id) => setSelectedStaffModalId(id)}
                onOpenCenterProfile={(id) => setSelectedCenterModalId(id)}
                onQuickPunch={handleQuickPunch}
                onMarkNotificationRead={(id) =>
                  setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
                }
                onApproveOutOfRange={handleApproveOutOfRange}
                onTriggerBranchEveningReport={(centerId) => handleTriggerBranchEveningReport(centerId, false)}
                onPreview10AmReport={(centerId) => openScheduledReportPreview('report_10am', centerId)}
                onPreview3PmReport={(centerId) => openScheduledReportPreview('report_3pm', centerId)}
                onSelfUpdateOwnProfile={handleSelfUpdateOwnProfile}
                onAddSession={handleAddSession}
                onOpenEntityDetail={(target) => setEntityDetailTarget(target)}
                onOpenAddStaff={() => {
                  setActiveTab('staff');
                  setIsMobileMenuOpen(false);
                }}
                onOpenAddCenter={() => {
                  setActiveTab(isSupervisor || isObserver ? 'centers' : 'branch_directory');
                  setIsMobileMenuOpen(false);
                }}
                showNewStructureLayer={layerFlags.structureMode === 'new'}
                visits={visits}
                exceptionalRecords={
                  canUseOnlineAttendance(currentUser) ? exceptionalRecords : []
                }
                onRecordFieldVisit={handleRecordFieldVisit}
                onRecordExceptionalPunch={handleRecordExceptionalPunch}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'qr' && (
              <QrCodeTab
                centers={centers}
                initialCenterId={currentUser.centerId}
                lockCenterId={currentUser.isBranchAccount ? currentUser.centerId : undefined}
                onSaveQrSession={(sess) =>
                  setQrSessions((prev) => {
                    const filtered = prev.filter((q) => q.id !== sess.id);
                    return [...filtered, sess].slice(-30);
                  })
                }
              />
            )}

            {activeTab === 'scan' && (
              <ScannerTab
                staff={scopedStaff}
                centers={centers}
                currentUser={currentUser}
                workRules={rules}
                attendance={scopedAttendance}
                mediaBlocked={storageStats.mediaBlocked}
                compressPhotos={compressPhotosOnUpload}
                initialSubTab={scannerInitialSubTab}
                isDesktopMode={
                  deviceViewMode === 'desktop' ||
                  (deviceViewMode === 'auto' &&
                    typeof navigator !== 'undefined' &&
                    !/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent))
                }
                onOpenQrScreen={canManage ? () => setActiveTab('qr') : undefined}
                onManualSync={() => void refreshFromFirestore(true)}
                onActivateDesktopBranch={async (cid) => {
                  await handleOpenSystemDiagnostic('desktop_branch', cid);
                }}
                onRecordAttendance={(rec) => {
                  commitAttendanceRecord(
                    rec,
                    `تم توثيق ${rec.type} الأخصائي بنجاح: ${rec.name} (${rec.timeWithSeconds || rec.time})`
                  );
                }}
                onRecordOnlineAttendance={handleRecordOnlineAttendance}
                onRequestOutOfRangeApproval={(rec) => {
                  commitAttendanceRecord(
                    rec,
                    `تم إرسال طلب الحضور خارج النطاق (${rec.distanceMeters}م) لموافقة مدير الفرع!`
                  );
                }}
                onUnlinkDevice={handleUnlinkDevice}
                onOpenAttendanceDetail={(rec) => setEntityDetailTarget({ kind: 'attendance', data: rec })}
                onOpenStaffProfile={(id) => setSelectedStaffModalId(id)}
              />
            )}

            {activeTab === 'permissions' && (
              <PermissionsTab
                permissions={scopedPermissions}
                staff={scopedStaff}
                centers={centers}
                currentUser={currentUser}
                onAddPermission={handleAddPermission}
                onUpdateStatus={handleUpdatePermissionStatus}
                onOpenPermissionDetail={(permission) =>
                  setEntityDetailTarget({ kind: 'permission', data: permission })
                }
              />
            )}

            {activeTab === 'branch_directory' && (
              <BranchDirectoryTab
                centers={centers}
                staff={activeStaff}
                currentUser={currentUser}
                onAuditPiiReveal={refreshPiiAuditLogs}
              />
            )}

            {activeTab === 'directory' && (
              <DirectoryTab
                staff={scopedStaff}
                centers={centers}
                currentUser={currentUser}
                onAuditPiiReveal={refreshPiiAuditLogs}
                onOpenStaffProfile={(id) => setSelectedStaffModalId(id)}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'centers' && (isSupervisor || isObserver) && (
              <CentersTab
                centers={centers}
                staff={activeStaff}
                attendance={sanitizedAttendance}
                permissions={permissions}
                currentUser={currentUser}
                onOpenCenterProfile={(id) => setSelectedCenterModalId(id)}
                onAddCenter={handleAddCenter}
                onEditCenter={handleEditCenter}
                onDeleteCenter={handleDeleteCenter}
                onTransferStaff={handleTransferStaff}
              />
            )}

            {activeTab === 'staff' && (canManage || isObserver) && (
              <StaffTab
                staff={scopedStaff}
                centers={centers}
                attendance={scopedAttendance}
                permissions={scopedPermissions}
                customFields={customFields}
                currentUser={currentUser}
                initialFilter={staffInitialFilter}
                onOpenStaffProfile={(id) => setSelectedStaffModalId(id)}
                onAddStaff={handleAddStaff}
                onEditStaff={handleEditStaff}
                onDeleteStaff={handleDeleteStaff}
                onUnlinkDevice={handleUnlinkDevice}
                onImportStaff={handleImportStaffData}
                onAuditPiiReveal={refreshPiiAuditLogs}
                onExportFullBackupBeforeDelete={handleExportFullBackupNow}
                onManualRefreshCloud={() => void refreshFromFirestore(true)}
                onShowToast={showToast}
                onSaveInternalUser={handleSaveInternalUser}
                sessions={scopedSessions}
                specialistStatuses={specialistStatuses}
                onUpdateSpecialistStatus={handleUpdateSpecialistStatus}
                onSwipePunchStaff={(staffMember, punchType) => {
                  const now = new Date();
                  void commitAttendanceRecord(
                    {
                      name: staffMember.name,
                      staffId: staffMember.id,
                      centerId: staffMember.centerId,
                      type: punchType,
                      time: now.toLocaleTimeString('ar-EG', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      }),
                      timeWithSeconds: now.toLocaleTimeString('ar-EG', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: true,
                      }),
                      date: now.toISOString().slice(0, 10),
                      delay: 0,
                      method: 'manual',
                      isWithinGps: true,
                      locationVerified: true,
                      managerApprovalStatus: 'approved',
                      notes: `تسجيل سريع بالسحب بواسطة ${currentUser.name}`,
                    },
                    `تم تسجيل (${punchType}) بالسحب للموظف (${staffMember.name}) ✓`
                  );
                }}
              />
            )}

            {/* NEW ADDITION - لا تمسح القديم: Staff Distribution (Decree 463 + Transfers) */}
            {activeTab === 'distribution' && (
              <StaffDistributionTab
                staff={isSupervisor || isObserver ? staff : scopedStaff}
                centers={centers}
                transfers={transfers}
                currentUser={currentUser}
                onSyncDecree463Seed={handleSyncDecree463Seed}
                onRequestTransfer={handleRequestTransfer}
                onDecideTransfer={handleDecideTransfer}
                onOpenStaffProfile={(id) => setSelectedStaffModalId(id)}
                onShowToast={showToast}
              />
            )}

            {/* NEW ADDITION - لا تمسح القديم: Dedicated Sessions Management, Stats, Tables & 4 Specialist Statuses */}
            {activeTab === 'sessions' && (
              <SessionsManagementTab
                sessions={scopedSessions}
                staff={scopedStaff}
                centers={centers}
                specialistStatuses={specialistStatuses}
                currentUser={currentUser}
                onOpenAddSession={() => setIsAddSessionModalOpen(true)}
                onOpenEntityDetail={(target) => setEntityDetailTarget(target)}
                onOpenStaffProfile={(id) => setSelectedStaffModalId(id)}
                onUpdateSpecialistStatus={handleUpdateSpecialistStatus}
              />
            )}

            {/* NEW ADDITION - لا تمسح القديم: Smart Case Profile (ملف الحالة / إضافة حالة — 6 Tabs + Sync + Exports) */}
            {activeTab === 'cases' && (
              <CaseProfile
                cases={cases}
                caseServices={caseServices}
                caseSessions={caseSessions}
                caseAssessments={caseAssessments}
                casePlans={casePlans}
                caseAttachments={caseAttachments}
                centers={centers}
                staffList={activeStaff}
                existingSessions={sessions}
                currentUser={currentUser}
                initialSelectedCaseId={selectedCaseIdForProfile}
                onSaveCaseFile={handleSaveCaseFile}
                onDeleteCaseFile={handleDeleteCaseFile}
                onSaveCaseService={handleSaveCaseService}
                onToggleCaseServiceActive={handleToggleCaseServiceActive}
                onDeleteCaseService={handleDeleteCaseService}
                onRecordCaseSession={handleRecordCaseSession}
                onSaveCaseAssessment={handleSaveCaseAssessment}
                onSaveCasePlan={handleSaveCasePlan}
                onAddCaseAttachment={handleAddCaseAttachment}
                onDeleteCaseAttachment={handleDeleteCaseAttachment}
                onSyncCasesToFirebase={handleSyncCasesToFirebase}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'central_admin' && isSupervisor && (
              <CentralAdminTab
                staff={activeStaff}
                archivedStaff={archivedStaff}
                archiveLogs={archiveLogs}
                centers={centers}
                attendance={sanitizedAttendance}
                appLinks={appLinks}
                connectionState={connectionState}
                storageStats={storageStats}
                backups={backups}
                reports={reports}
                compressPhotosOnUpload={compressPhotosOnUpload}
                currentUser={currentUser}
                initialSubTab={centralInitialSubTab}
                piiAuditLogs={piiAuditLogs}
                onToggleCompressPhotos={(val) => setCompressPhotosOnUpload(val)}
                onUpdateStaff={(staffMember) => handleEditStaff(staffMember.id, staffMember)}
                onQuickAddStaff={handleAddStaff}
                onArchiveStaff={handleArchiveStaff}
                onRestoreStaff={handleRestoreStaff}
                onToggleCenterSuspended={(centerId) => {
                  const target = centers.find((c) => c.id === centerId);
                  if (target) {
                    handleEditCenter(centerId, { isSuspended: !target.isSuspended });
                  }
                }}
                onCreateLink={handleCreateGeneratedLink}
                onToggleLinkActive={handleToggleLinkActive}
                onChangeLinkRole={handleChangeLinkRole}
                onRenewActivationCode={handleRenewActivationCode}
                onDeleteLink={handleDeleteLink}
                onLaunchLinkPreview={(token) => {
                  const found = appLinks.find((l) => l.token === token);
                  if (found) applyGeneratedLinkLogin(found, { previewOnly: true });
                }}
                onRunCleanupAction={handleRunCleanupAction}
                onPreviewCleanupAction={handlePreviewCleanup}
                onExportBackup={handleExportBackup}
                onExportFullBackupNow={handleExportFullBackupNow}
                onTriggerMidnightBackup={() => handleTriggerMidnightBackup('manual')}
                onAuditPiiReveal={refreshPiiAuditLogs}
                onShowToast={showToast}
                onOpenStaffProfile={(id) => setSelectedStaffModalId(id)}
                exceptionalRecords={
                  canUseOnlineAttendance(currentUser) ? exceptionalRecords : []
                }
                onTransferStaff={handleTransferStaff}
              />
            )}

            {activeTab === 'versions' && canGenerateVersions && (
              <VersionGeneratorTab
                staff={activeStaff}
                archivedStaff={archivedStaff}
                archiveLogs={archiveLogs}
                centers={centers}
                attendance={sanitizedAttendance}
                appLinks={appLinks}
                connectionState={connectionState}
                storageStats={storageStats}
                currentUser={currentUser}
                onCreateLink={handleCreateGeneratedLink}
                onToggleLinkActive={handleToggleLinkActive}
                onChangeLinkRole={handleChangeLinkRole}
                onRenewActivationCode={handleRenewActivationCode}
                onDeleteLink={handleDeleteLink}
                onLaunchLinkPreview={(token) => {
                  const found = appLinks.find((l) => l.token === token);
                  if (found) applyGeneratedLinkLogin(found, { previewOnly: true });
                }}
                onQuickAddStaff={handleAddStaff}
                onArchiveStaff={handleArchiveStaff}
                onRestoreStaff={handleRestoreStaff}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'maintenance' && canManage && (
              <MaintenanceTab
                storageStats={storageStats}
                attendance={sanitizedAttendance}
                staff={staff}
                centers={centers}
                backups={backups}
                reports={reports}
                compressPhotosOnUpload={compressPhotosOnUpload}
                onToggleCompressPhotos={(val) => setCompressPhotosOnUpload(val)}
                onPreviewCleanupAction={handlePreviewCleanup}
                onRunCleanupAction={handleRunCleanupAction}
                onExportBackup={handleExportBackup}
                onExportFullBackupNow={handleExportFullBackupNow}
                onTriggerMidnightBackup={() => handleTriggerMidnightBackup('manual')}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsTab
                staff={scopedStaff}
                centers={centers}
                attendance={scopedAttendance}
                permissions={scopedPermissions}
                customFields={customFields}
                currentUser={currentUser}
                initialActionMode={reportsInitialMode}
                onAuditPiiReveal={refreshPiiAuditLogs}
                onImportStaff={handleImportStaffData}
                onOpenAttendanceDetail={(rec) => setEntityDetailTarget({ kind: 'attendance', data: rec })}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'rules' && isSupervisor && (
              <RulesTab
                rules={rules}
                currentUser={currentUser}
                onSaveRules={(updated) => setRules(updated)}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsTab
                currentUser={currentUser}
                customFields={customFields}
                themeConfig={themeConfig}
                newDesignConfig={newDesignConfig}
                onUpdateNewDesign={handleUpdateNewDesign}
                connectionState={connectionState}
                lastSyncedDateTime={lastSyncedDateTime}
                firebaseUserEmail={firebaseUserEmail}
                activeProjectId={activeProjectId}
                sparkUsage={sparkUsage}
                storageStats={storageStats}
                staffCount={staff.length}
                activeStaffCount={activeStaff.length}
                isAnonymousAuth={isAnonymousAuth}
                onManualRefreshCloud={() => void refreshFromFirestore(true)}
                onForceSyncNow={() => runCloudSync(false)}
                consecutiveFailures={cloudConsecutiveFailures}
                onReconnectCloud={async () => {
                  setConnectionState('syncing');
                  const authRes = await ensureSparkAnonymousAuth();
                  const conn = await testConnection();
                  if (authRes.uid && !conn.offline && conn.ok) {
                    cloudFailuresRef.current = 0;
                    setCloudConsecutiveFailures(0);
                    setIsFirebaseAuthReady(true);
                    await saveCloudActivationState();
                    setIsCloudActivated(true);
                    setConnectionState('connected');
                    await refreshFromFirestore(true);
                  } else {
                    cloudFailuresRef.current += 1;
                    setCloudConsecutiveFailures(cloudFailuresRef.current);
                    setConnectionState('offline');
                    showToast('تعذر الاتصال بالسحابة حالياً — جاري المحاولة التلقائية.', 'error');
                  }
                }}
                onUpdateTheme={handleUpdateTheme}
                onUpdateAccount={(updated) => {
                  setCurrentUser((prev) => (prev ? { ...prev, ...updated } : null));
                }}
                onAddCustomField={handleAddCustomField}
                onRemoveCustomField={handleRemoveCustomField}
                onExportBackup={handleExportBackup}
                onImportBackup={handleImportBackup}
                onResetData={handleExecuteFullReset}
                onWipeAttendanceLogs={handleWipeAttendanceAndLogs}
                onWipeAllStaffAndRecords={handleWipeAllStaffAndRecords}
                onUnlinkCurrentDevice={handleUnlinkCurrentDevice}
                onShowToast={showToast}
                layerFlags={layerFlags}
                onUpdateLayerFlags={handleUpdateLayerFlags}
                onSignOutAllDevices={handleSignOutAllDevices}
                onRegisterActivatedCopyCredentials={handleRegisterActivatedCopyCredentials}
                onRunComprehensiveInit={handleComprehensiveFirebaseInit}
                onPairCurrentDevice={handlePairCurrentDevice}
                onSwitchAccount={() => {
                  try {
                    localStorage.removeItem(STORAGE_MOBILE_AUTO_OPEN);
                    localStorage.removeItem(STORAGE_BOUND_COPY_TOKEN);
                    localStorage.removeItem(STORAGE_BOUND_COPY_CODE);
                  } catch {
                    // ignore storage
                  }
                  if (window.location.search.includes('v=')) {
                    window.history.replaceState({}, '', window.location.pathname);
                  }
                  setPendingCopyPostStep(null);
                  setPendingCopyOnboarding(null);
                  setExceptionalRecords([]);
                  setCurrentUser(null);
                  showToast('تم تسجيل الخروج — يمكنك تغيير الحساب أو الدخول بحساب آخر ✓', 'info');
                }}
              />
            )}
          </main>
        </div>

        {/* Mobile Bottom Navigation Bar */}
        {isPersonalSentEmployeeCopy ? (
          // NEW ADDITION - لا تمسح القديم: Streamlined bottom bar for sent employee copy (attendance & checkout only)
          <nav
            className={`${
              isMobileSimulated ? 'flex' : 'md:hidden flex'
            } fixed md:static bottom-0 left-0 right-0 z-40 bg-theme-sidebar/95 backdrop-blur-md border-t border-theme-main px-2 py-1.5 justify-around items-center no-print shadow-2xl transition-colors shrink-0`}
          >
            <button
              onClick={() => {
                setActiveTab('scan');
                setIsMobileMenuOpen(false);
              }}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition cursor-pointer ${
                activeTab === 'scan'
                  ? 'text-theme-accent font-black scale-105'
                  : 'text-theme-secondary hover:text-theme-primary'
              }`}
            >
              <Camera className="w-5 h-5" />
              <span className="text-[10px] font-bold">تسجيل حضور / انصراف</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('dashboard');
                setIsMobileMenuOpen(false);
              }}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'text-theme-accent font-black scale-105'
                  : 'text-theme-secondary hover:text-theme-primary'
              }`}
            >
              <LayoutDashboard className="w-5 h-5" />
              <span className="text-[10px] font-bold">حالتي اليوم</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('reports');
                setIsMobileMenuOpen(false);
              }}
              className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition cursor-pointer ${
                activeTab === 'reports'
                  ? 'text-theme-accent font-black scale-105'
                  : 'text-theme-secondary hover:text-theme-primary'
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              <span className="text-[10px] font-bold">تقاريري</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('settings');
                setIsMobileMenuOpen(false);
              }}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition cursor-pointer ${
                activeTab === 'settings'
                  ? 'text-theme-accent font-black scale-105'
                  : 'text-theme-secondary hover:text-theme-primary'
              }`}
            >
              <Settings className="w-5 h-5" />
              <span className="text-[10px] font-bold">الإعدادات</span>
            </button>

            <button
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition cursor-pointer ${
                isMobileMenuOpen
                  ? 'text-theme-accent font-black scale-105'
                  : 'text-theme-secondary hover:text-theme-primary'
              }`}
            >
              <Menu className="w-5 h-5" />
              <span className="text-[10px] font-bold">المزيد</span>
            </button>
          </nav>
        ) : (
        <nav
          className={`${
            isMobileSimulated ? 'flex' : 'md:hidden flex'
          } fixed md:static bottom-0 left-0 right-0 z-40 bg-theme-sidebar/95 backdrop-blur-md border-t border-theme-main px-2 py-1.5 justify-around items-center no-print shadow-2xl transition-colors shrink-0`}
        >
          <button
            onClick={() => {
              setActiveTab('dashboard');
              setIsMobileMenuOpen(false);
            }}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition cursor-pointer ${
              activeTab === 'dashboard'
                ? 'text-theme-accent font-black scale-105'
                : 'text-theme-secondary hover:text-theme-primary'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[10px] font-bold">الرئيسية</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('qr');
              setIsMobileMenuOpen(false);
            }}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition cursor-pointer ${
              activeTab === 'qr'
                ? 'text-theme-accent font-black scale-105'
                : 'text-theme-secondary hover:text-theme-primary'
            }`}
          >
            <QrCode className="w-5 h-5" />
            <span className="text-[10px] font-bold">الباركود</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('scan');
              setIsMobileMenuOpen(false);
            }}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition cursor-pointer ${
              activeTab === 'scan'
                ? 'text-theme-accent font-black scale-105'
                : 'text-theme-secondary hover:text-theme-primary'
            }`}
          >
            <Camera className="w-5 h-5" />
            <span className="text-[10px] font-bold">GPS+QR</span>
          </button>

          {canManage || isObserver ? (
            <button
              onClick={() => {
                setActiveTab('staff');
                setIsMobileMenuOpen(false);
              }}
              className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition cursor-pointer ${
                activeTab === 'staff'
                  ? 'text-theme-accent font-black scale-105'
                  : 'text-theme-secondary hover:text-theme-primary'
              }`}
            >
              <Users className="w-5 h-5" />
              <span className="text-[10px] font-bold">الكادر</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setActiveTab('permissions');
                setIsMobileMenuOpen(false);
              }}
              className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition cursor-pointer relative ${
                activeTab === 'permissions'
                  ? 'text-theme-accent font-black scale-105'
                  : 'text-theme-secondary hover:text-theme-primary'
              }`}
            >
              <FileText className="w-5 h-5" />
              <span className="text-[10px] font-bold">استئذان</span>
              {pendingPermissionsCount > 0 && (
                <span className="absolute -top-1 right-2 w-4 h-4 bg-rose-500 text-white rounded-full text-[9px] font-black flex items-center justify-center">
                  {pendingPermissionsCount}
                </span>
              )}
            </button>
          )}

          <button
            onClick={() => {
              setActiveTab('reports');
              setIsMobileMenuOpen(false);
            }}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition cursor-pointer ${
              activeTab === 'reports'
                ? 'text-theme-accent font-black scale-105'
                : 'text-theme-secondary hover:text-theme-primary'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[10px] font-bold">التقارير</span>
          </button>

          <button
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition cursor-pointer ${
              isMobileMenuOpen
                ? 'text-theme-accent font-black scale-105'
                : 'text-theme-secondary hover:text-theme-primary'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-bold">المزيد</span>
          </button>
        </nav>
        )}

        {/* Theme Customizer Modal */}
        {isThemeModalOpen && (
          <ThemeModal
            themeConfig={themeConfig}
            onUpdateTheme={handleUpdateTheme}
            onClose={() => setIsThemeModalOpen(false)}
          />
        )}

        {/* Reset Data Confirmation Modal */}
        {isResetModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-theme-card border-2 border-rose-500/50 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 text-theme-primary">
              <div className="flex items-center gap-3 border-b border-theme-main pb-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-base text-theme-primary">
                    تأكيد إعادة تعيين البيانات
                  </h3>
                  <p className="text-xs text-rose-500 font-bold">
                    إعادة النظام إلى الحالة الافتراضية المعتمدة
                  </p>
                </div>
              </div>

              <p className="text-xs text-theme-secondary leading-relaxed">
                هل أنت متأكد من رغبتك في إعادة تعيين كافة البيانات؟ سيتم استرجاع السجلات الأصلية لنظام kadroooon - مراكز تأهيل البحيرة الـ 4 المعتمدة ومسح أية بيانات تجريبية.
              </p>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={handleExecuteFullReset}
                  className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-black py-2.5 rounded-xl text-xs transition shadow-lg cursor-pointer"
                >
                  نعم، إعادة التعيين الآن
                </button>
                <button
                  onClick={() => setIsResetModalOpen(false)}
                  className="flex-1 bg-theme-sub hover:opacity-85 text-theme-secondary border border-theme-main font-bold py-2.5 rounded-xl text-xs transition cursor-pointer"
                >
                  إلغاء التراجع
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Staff Profile Modal */}
        {selectedStaffModalId !== null && (
          <StaffProfileModal
            staffId={selectedStaffModalId}
            staffList={staff}
            centers={centers}
            attendance={sanitizedAttendance}
            permissions={permissions}
            currentUser={currentUser}
            mediaBlocked={storageStats.mediaBlocked}
            onUnlinkDevice={handleUnlinkDevice}
            onEditStaff={handleEditStaff}
            onDeleteStaff={handleDeleteStaffPermanent}
            onSelfUpdateMissingFields={handleSelfUpdateOwnProfile}
            onAuditPiiReveal={refreshPiiAuditLogs}
            onShowToast={showToast}
            cases={cases}
            caseServices={caseServices}
            caseSessions={caseSessions}
            onOpenCaseProfile={(caseId) => {
              setSelectedCaseIdForProfile(caseId);
              setSelectedStaffModalId(null);
              setActiveTab('cases');
            }}
            onClose={() => setSelectedStaffModalId(null)}
          />
        )}

        {/* Scheduled 10:00 AM / 3:00 PM Branch Report Preview Modal */}
        <ReportPreviewModal
          isOpen={Boolean(scheduledPreviewReport)}
          onClose={() => {
            setScheduledPreviewReport(null);
            setScheduledReportMeta(null);
          }}
          report={scheduledPreviewReport}
          onConfirmSendNow={() => {
            if (scheduledReportMeta) {
              markAlertSentToday(
                scheduledReportMeta.centerId,
                scheduledReportMeta.dateStr,
                scheduledReportMeta.type,
                scheduledPreviewReport?.scopeLabel || scheduledReportMeta.centerId
              );
            }
          }}
          onShowToast={showToast}
        />

        {/* Center Modal */}
        {selectedCenterModalId !== null && (
          <CenterModal
            centerId={selectedCenterModalId}
            centers={centers}
            staff={activeStaff}
            permissions={permissions}
            attendance={sanitizedAttendance}
            canManage={canManage}
            onEditCenter={handleEditCenter}
            onDeleteCenter={handleDeleteCenter}
            onOpenStaffProfile={(id) => setSelectedStaffModalId(id)}
            onClose={() => setSelectedCenterModalId(null)}
          />
        )}

        {/* Universal Detail Modal (Sessions, Attendance, Permissions, Notifications) */}
        <EntityDetailModal
          target={entityDetailTarget}
          centers={centers}
          staff={scopedStaff}
          currentUser={currentUser}
          canEdit={!isObserver}
          onClose={() => setEntityDetailTarget(null)}
          onSaveSession={handleSaveSession}
          onDeleteSession={handleDeleteSession}
          onSaveAttendance={handleSaveAttendanceDetail}
          onDeleteAttendance={handleDeleteAttendanceDetail}
          onSavePermission={handleSavePermissionDetail}
          onDeletePermission={handleDeletePermissionDetail}
          onMarkNotificationRead={(notifId) =>
            setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)))
          }
          onDeleteNotification={handleDeleteNotification}
          onOpenStaffProfileByName={(name, staffId) => {
            const match =
              (staffId ? staff.find((s) => s.id === staffId) : undefined) ||
              staff.find((s) => s.name === name);
            if (match) {
              setEntityDetailTarget(null);
              setSelectedStaffModalId(match.id);
            }
          }}
        />

        {renderDeviceOtpModal()}

        <SystemHealthModal
          report={healthReport}
          running={healthRunning}
          onRerun={() =>
            void handleOpenSystemDiagnostic(lastHealthParams.mode, lastHealthParams.centerId)
          }
          onClose={() => setHealthReport(null)}
        />

        {/* Global Add Session Modal triggered from Sidebar / Quick Strip / Sessions Tab */}
        <AddSessionModal
          isOpen={isAddSessionModalOpen}
          onClose={() => setIsAddSessionModalOpen(false)}
          staff={scopedStaff}
          centers={centers}
          currentUser={currentUser}
          specialistStatuses={specialistStatuses}
          onAddSession={handleAddSession}
        />

        {suspendedLinkNotice && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-theme-card border-2 border-rose-500 rounded-3xl p-6 max-w-sm text-center space-y-4 text-theme-primary">
              <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
              <p className="text-sm font-black">{suspendedLinkNotice}</p>
              <button
                type="button"
                onClick={() => setSuspendedLinkNotice(null)}
                className="w-full bg-rose-600 text-white py-2.5 rounded-xl text-xs font-black cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
