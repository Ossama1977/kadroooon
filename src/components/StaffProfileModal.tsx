import React, { useState, useMemo, useEffect } from 'react';
import {
  Staff,
  Center,
  AttendanceRecord,
  PermissionRequest,
  UserAccount,
  StaffAttachment,
  StaffWarningEntry,
  FIXED_JOB_TITLES,
  SpecialistStatusValue,
  CaseFileRecord,
  CaseServiceRecord,
  CaseSessionRecord,
} from '../types';
import { buildCaseAttendanceTotalsForSpecialist } from '../utils/caseHelpers';
import {
  SPECIALIST_STATUS_VALUES,
  getSpecialistStatusCode,
  getSpecialistStatusMeta,
  resolveStaffSpecialistStatus,
} from '../utils/specialistStatuses';
import {
  Phone,
  MessageSquare,
  Building2,
  Clock,
  X,
  Printer,
  Edit3,
  Save,
  Upload,
  Eye,
  Paperclip,
  Trash2,
  AlertTriangle,
  FileDown,
  FileText,
  Plus,
} from 'lucide-react';
import { exportPrintablePdfReport } from '../utils/export';
import {
  calculateAgeFromBirthDate,
  parseEgyptianNationalId,
} from '../utils/egyptianId';
import { compressDataUrlImage } from '../utils/geo';
import { uploadStaffImageToStorage } from '../utils/firebaseService';
import { ReportPreviewModal, ReportPreviewPayload } from './ReportPreviewModal';
import { StaffAttachmentsModal } from './StaffAttachmentsModal';
import {
  canRevealStaffPii,
  decryptNationalId,
  maskNationalId,
  maskPhone,
  normalizeStaffNationalId,
  recordPiiRevealAudit,
} from '../utils/privacy';
import { isObserverUser, isWorkerUser } from '../utils/authCheck';
import {
  canViewOnlineAttendanceMeta,
  isSanitizedNormalAttendanceDisplay,
  sanitizeAttendanceList,
} from '../utils/onlineAttendanceService';
import {
  getBranchLabelForDistribution,
  getDirectManagerForStaff,
} from '../layers/decree463Seed';

interface StaffProfileModalProps {
  staffId: number;
  staffList: Staff[];
  centers: Center[];
  attendance: AttendanceRecord[];
  permissions: PermissionRequest[];
  currentUser?: UserAccount | null;
  mediaBlocked?: boolean;
  onUnlinkDevice: (staffId: number) => void;
  onEditStaff?: (staffId: number, updated: Partial<Staff>) => void;
  onDeleteStaff?: (staffId: number) => void;
  onSelfUpdateMissingFields?: (staffId: number, updates: Partial<Staff>) => void;
  onAuditPiiReveal?: () => void;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
  cases?: CaseFileRecord[];
  caseServices?: CaseServiceRecord[];
  caseSessions?: CaseSessionRecord[];
  onOpenCaseProfile?: (caseId: string) => void;
  onClose: () => void;
}

export const StaffProfileModal: React.FC<StaffProfileModalProps> = ({
  staffId,
  staffList,
  centers,
  attendance,
  permissions,
  currentUser,
  mediaBlocked = false,
  onUnlinkDevice,
  onEditStaff,
  onDeleteStaff,
  onSelfUpdateMissingFields,
  onAuditPiiReveal,
  onShowToast,
  cases = [],
  caseServices = [],
  caseSessions = [],
  onOpenCaseProfile,
  onClose,
}) => {
  const staff = staffList.find((s) => s.id === staffId);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isSelfCompleting, setIsSelfCompleting] = useState(false);
  const [showFullPhone, setShowFullPhone] = useState(false);
  const [showAttachmentsModal, setShowAttachmentsModal] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  const [editName, setEditName] = useState(staff?.name || '');
  const [editPhone, setEditPhone] = useState(staff?.phone || '');
  const [editWhatsapp, setEditWhatsapp] = useState(staff?.whatsapp || staff?.phone || '');
  const [editCenterId, setEditCenterId] = useState(staff?.centerId || '');
  const [editJobTitle, setEditJobTitle] = useState(
    staff?.jobTitle || staff?.hierarchy || FIXED_JOB_TITLES[1]
  );
  const [editSpec, setEditSpec] = useState(staff?.spec || '');
  const [editNationalId, setEditNationalId] = useState(
    maskNationalId(staff?.nationalId, staff?.nationalIdEncrypted)
  );
  const [editBankAccountNumber, setEditBankAccountNumber] = useState(staff?.bankAccountNumber || '');
  const [editBirthDate, setEditBirthDate] = useState(staff?.birthDate || '');
  const [editGovernorate, setEditGovernorate] = useState(staff?.governorate || 'البحيرة');
  const [editCity, setEditCity] = useState(staff?.city || '');
  const [editAddress, setEditAddress] = useState(staff?.address || '');
  const [editQualification, setEditQualification] = useState(staff?.qualification || '');
  const [editExperience, setEditExperience] = useState(staff?.experience || '');
  const [editCertificates, setEditCertificates] = useState(staff?.certificates || '');
  const [editHireDate, setEditHireDate] = useState(staff?.hireDate || '');
  const [editStatus, setEditStatus] = useState<'نشط' | 'إجازة' | 'موقوف'>(
    staff?.status || 'نشط'
  );
  const [editSpecialistStatus, setEditSpecialistStatus] = useState<SpecialistStatusValue>(() =>
    staff ? resolveStaffSpecialistStatus(staff).status : 'حالي نشط'
  );
  const [editSpecialistStatusNotes, setEditSpecialistStatusNotes] = useState<string>(
    staff?.specialistStatusNotes || ''
  );
  const [editPhotoUrl, setEditPhotoUrl] = useState(staff?.photoUrl || '');
  const [editIdCardPhotoUrl, setEditIdCardPhotoUrl] = useState(staff?.idCardPhotoUrl || '');
  const [managerNotes, setManagerNotes] = useState(staff?.managerNotes || '');
  const [waCustomMsg, setWaCustomMsg] = useState('');
  const [previewPayload, setPreviewPayload] = useState<ReportPreviewPayload | null>(null);
  // NEW ADDITION - لا تمسح القديم
  const [showAllMovements, setShowAllMovements] = useState(true);
  const [showAddWarningForm, setShowAddWarningForm] = useState(false);
  const [warningSeverity, setWarningSeverity] = useState<StaffWarningEntry['severity']>('تنبيه');
  const [warningDate, setWarningDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [warningReason, setWarningReason] = useState('');

  const center = centers.find((c) => c.id === staff?.centerId);
  const directManagerName = staff ? getDirectManagerForStaff(staff, staffList, centers) : '-';
  const branchLabelText = staff ? getBranchLabelForDistribution(staff.centerId, centers) : '';
  const userAttendance = useMemo(
    () =>
      staff
        ? sanitizeAttendanceList(
            attendance.filter((a) => a.name === staff.name || a.staffId === staff.id),
            currentUser
          )
        : [],
    [attendance, staff, currentUser]
  );
  const userPermissions = useMemo(
    () => (staff ? permissions.filter((p) => p.staffName === staff.name || p.staffId === staff.id) : []),
    [permissions, staff]
  );

  const specialistCaseTotals = useMemo(
    () =>
      staff
        ? buildCaseAttendanceTotalsForSpecialist(staff, cases, caseServices, caseSessions)
        : { linkedCases: [], linkedServices: [], completedCaseSessions: [], totalCompletedCount: 0 },
    [staff, cases, caseServices, caseSessions]
  );

  if (!staff) return null;

  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const canRevealPii = canRevealStaffPii(currentUser, staff.centerId);
  const isOwnProfile = Boolean(
    currentUser &&
      (currentUser.staffId === staff.id ||
        currentUser.name === staff.name ||
        (currentUser.phone && staff.phone === currentUser.phone))
  );
  const canSelfComplete = Boolean(
    isOwnProfile && !isObserver && !isWorker && onSelfUpdateMissingFields
  );

  const handleRevealField = (fieldType: 'phone') => {
    if (!canRevealPii || !currentUser) return;
    recordPiiRevealAudit({
      staffId: staff.id,
      staffName: staff.name,
      centerId: staff.centerId,
      fieldType,
      currentUser,
    });
    onAuditPiiReveal?.();
    if (fieldType === 'phone') setShowFullPhone(true);
  };

  const handleOpenAttachments = () => {
    if (!canRevealPii || !currentUser) return;
    recordPiiRevealAudit({
      staffId: staff.id,
      staffName: staff.name,
      centerId: staff.centerId,
      fieldType: 'attachments',
      currentUser,
    });
    onAuditPiiReveal?.();
    setShowAttachmentsModal(true);
  };

  const handleSaveAttachments = (targetStaffId: number, attachments: StaffAttachment[]) => {
    onEditStaff?.(targetStaffId, { attachments });
  };

  const checkIns = userAttendance.filter((a) => a.type === 'حضور');
  const presentDays = new Set(checkIns.map((a) => a.date)).size;
  const lateDays = new Set(checkIns.filter((a) => a.delay > 0).map((a) => a.date)).size;
  const totalDelayMins = checkIns.reduce((acc, a) => acc + (a.delay || 0), 0);
  const absenceDays = userPermissions.filter(
    (p) => p.status === 'مقبول' && (p.type === 'غياب ليوم محدد' || p.type === 'غياب لفترة (إجازة)')
  ).length;
  const totalWorkHours = Math.max(0, Number((presentDays * 6 - totalDelayMins / 60).toFixed(1)));
  const last10Movements = userAttendance.slice(-10).reverse();
  const fullMovements = [...userAttendance].reverse();
  const displayedMovements = showAllMovements ? fullMovements : last10Movements;
  const latestPhoto =
    staff.photoUrl || [...userAttendance].reverse().find((a) => a.photoDataUrl)?.photoDataUrl;

  // NEW ADDITION - لا تمسح القديم: Structured Delay / Absence / Permission Hours / Warnings Analytics
  const delayRecords = [...checkIns]
    .filter((a) => (a.delay || 0) > 0)
    .reverse();

  const absencePermissions = [...userPermissions]
    .filter((p) => p.type === 'غياب ليوم محدد' || p.type === 'غياب لفترة (إجازة)')
    .reverse();

  const hourPermissions = [...userPermissions]
    .filter((p) => p.type === 'استئذان ساعات')
    .reverse();

  const parsePermissionHours = (fromVal: string, toVal: string): number => {
    const normalizeDigits = (s: string) =>
      (s || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const matchTime = (val: string) => {
      const m = normalizeDigits(val).match(/(\d{1,2}):(\d{2})/);
      if (!m) return null;
      return Number(m[1]) * 60 + Number(m[2]);
    };
    const fromMins = matchTime(fromVal);
    const toMins = matchTime(toVal);
    if (fromMins !== null && toMins !== null && toMins > fromMins) {
      return Number(((toMins - fromMins) / 60).toFixed(1));
    }
    const numericFrom = Number(normalizeDigits(fromVal).replace(/[^0-9.]/g, ''));
    if (!Number.isNaN(numericFrom) && numericFrom > 0 && numericFrom <= 12) {
      return Number(numericFrom.toFixed(1));
    }
    return 1;
  };

  const totalPermissionHours = Number(
    hourPermissions
      .reduce((acc, p) => acc + parsePermissionHours(p.from, p.to), 0)
      .toFixed(1)
  );
  const staffWarnings: StaffWarningEntry[] = staff.warnings || [];

  const decryptedNid = staff.nationalIdEncrypted
    ? decryptNationalId(staff.nationalIdEncrypted)
    : staff.nationalId;
  const parsedNid =
    decryptedNid && !decryptedNid.includes('•') ? parseEgyptianNationalId(decryptedNid) : null;
  const effectiveBirthDate = staff.birthDate || parsedNid?.birthDate || '';
  const liveAge = calculateAgeFromBirthDate(effectiveBirthDate);
  const editLiveAge = calculateAgeFromBirthDate(editBirthDate);

  const cleanPhone = (staff.phone || '').replace(/\D/g, '');
  const waNumber = cleanPhone.startsWith('0')
    ? '2' + cleanPhone
    : cleanPhone.startsWith('2')
    ? cleanPhone
    : '20' + cleanPhone;

  const handleEditNationalIdChange = (val: string) => {
    setEditNationalId(val);
    const parsed = parseEgyptianNationalId(val);
    if (parsed.isValidPrefix) {
      setEditBirthDate(parsed.birthDate);
    }
    if (parsed.governorate) {
      setEditGovernorate(parsed.governorate);
    }
  };

  const mapJobTitleToHierarchy = (jobTitleVal: string): string => {
    if (jobTitleVal.includes('مدير عام') || jobTitleVal.includes('مشرف')) return 'مدير عام';
    if (jobTitleVal.includes('مدير')) return 'مدير المركز';
    if (jobTitleVal.includes('عامل')) return 'خدمات معاونة';
    return 'أخصائي';
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void,
    kind: 'avatar' | 'id_card' = 'avatar'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previousUrl = kind === 'avatar' ? editPhotoUrl : editIdCardPhotoUrl;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressDataUrlImage(reader.result, 500, 0.72);
        const uploadedUrl = await uploadStaffImageToStorage(
          staff.id,
          kind,
          compressed,
          previousUrl
        );
        setter(uploadedUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveNotesAndEdit = () => {
    if (onEditStaff) {
      const normalizedNid = normalizeStaffNationalId(
        editNationalId.trim(),
        staff.nationalIdEncrypted,
        staff.nationalIdLast4
      );
      onEditStaff(staff.id, {
        name: editName.trim() || staff.name,
        phone: editPhone.trim() || staff.phone,
        whatsapp: editWhatsapp.trim() || editPhone.trim() || staff.phone,
        centerId: editCenterId || staff.centerId,
        jobTitle: editJobTitle,
        hierarchy: mapJobTitleToHierarchy(editJobTitle),
        spec: editSpec.trim() || editJobTitle,
        ...normalizedNid,
        bankAccountNumber: editBankAccountNumber.trim() || undefined,
        birthDate: editBirthDate,
        governorate: editGovernorate.trim() || 'البحيرة',
        city: editCity.trim(),
        address: editAddress.trim(),
        qualification: editQualification.trim(),
        experience: editExperience.trim(),
        certificates: editCertificates.trim(),
        hireDate: editHireDate,
        status: editStatus,
        specialistStatus: editSpecialistStatus,
        specialistStatusCode: getSpecialistStatusCode(editSpecialistStatus),
        specialistStatusUpdatedAt: new Date().toISOString(),
        specialistStatusNotes: editSpecialistStatusNotes.trim(),
        photoUrl: editPhotoUrl || undefined,
        idCardPhotoUrl: editIdCardPhotoUrl || undefined,
        managerNotes: managerNotes.trim(),
      });
    }
    setIsEditing(false);
  };

  const handleSaveSelfMissingFields = () => {
    if (!onSelfUpdateMissingFields) return;
    // BACKUP - ORIGINAL CODE:
    // onSelfUpdateMissingFields(staff.id, { phone, whatsapp, address, qualification, birthDate, hireDate, bankAccountNumber, photoUrl });
    // NEW ADDITION - لا تمسح القديم
    const normalizedNid =
      editNationalId.trim() && !editNationalId.includes('•')
        ? normalizeStaffNationalId(
            editNationalId.trim(),
            staff.nationalIdEncrypted,
            staff.nationalIdLast4
          )
        : {};
    onSelfUpdateMissingFields(staff.id, {
      name: editName.trim() || staff.name,
      ...normalizedNid,
      phone: editPhone.trim() || staff.phone,
      whatsapp: editWhatsapp.trim() || editPhone.trim() || staff.phone,
      city: editCity.trim(),
      governorate: editGovernorate.trim() || staff.governorate || 'البحيرة',
      address: editAddress.trim(),
      qualification: editQualification.trim(),
      birthDate: editBirthDate,
      hireDate: editHireDate,
      bankAccountNumber: editBankAccountNumber.trim() || undefined,
      photoUrl: editPhotoUrl || staff.photoUrl,
    });
    setIsSelfCompleting(false);
  };

  const handleSaveNotesOnly = () => {
    if (onEditStaff) {
      onEditStaff(staff.id, { managerNotes: managerNotes.trim() });
    }
  };

  // NEW ADDITION - لا تمسح القديم: Manager Add Warning + Dedicated Employee Dossier PDF Export
  const handleAddStaffWarning = () => {
    if (!onEditStaff || !canRevealPii || isObserver || isWorker) return;
    const cleanReason = warningReason.trim();
    if (cleanReason.length < 3) {
      onShowToast?.('يرجى كتابة سبب التنبيه أو الإنذار بوضوح.', 'error');
      return;
    }
    const newEntry: StaffWarningEntry = {
      id: `WRN_${Date.now()}`,
      date: warningDate || new Date().toISOString().slice(0, 10),
      severity: warningSeverity,
      reason: cleanReason,
      issuedBy: currentUser?.name || 'الإدارة',
      createdAt: new Date().toISOString(),
    };
    const nextWarnings = [newEntry, ...staffWarnings];
    onEditStaff(staff.id, { warnings: nextWarnings });
    setWarningReason('');
    setShowAddWarningForm(false);
    onShowToast?.(`تم تسجيل (${warningSeverity}) في ملف الموظف وحفظه سحابياً ✓`, 'success');
  };

  const handlePrintEmployeePdf = () => {
    const safeHtml = (val: unknown) =>
      String(val ?? '-')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const sectionsHtml = `
      <div class="kpi-grid">
        <div class="kpi"><span>أيام الحضور</span><strong>${presentDays}</strong></div>
        <div class="kpi"><span>التأخير (${lateDays} أيام)</span><strong>${totalDelayMins} د</strong></div>
        <div class="kpi"><span>أيام الغياب</span><strong>${absenceDays}</strong></div>
        <div class="kpi"><span>الاستئذانات والإنذارات</span><strong>${hourPermissions.length} (${totalPermissionHours} س) / ${staffWarnings.length} إنذار</strong></div>
      </div>
      <h3>أولاً: البيانات الوظيفية والشخصية</h3>
      <table>
        <tbody>
          <tr><th>الاسم</th><td>${safeHtml(staff.name)}</td><th>الصفة / الوظيفة</th><td>${safeHtml(staff.jobTitle || staff.hierarchy)}</td></tr>
          <tr><th>المركز / الفرع</th><td>${safeHtml(center?.name || branchLabelText || staff.centerId)}</td><th>المدير المباشر</th><td>${safeHtml(directManagerName)}</td></tr>
          <tr><th>الرقم القومي</th><td>محفوظ ومشفر (محجوب للخصوصية)</td><th>تاريخ التعيين / الحالة</th><td>${safeHtml(staff.hireDate || 'غير مسجل')} (${safeHtml(staff.status || 'نشط')})</td></tr>
          <tr><th>تاريخ الميلاد / السن</th><td>${safeHtml(effectiveBirthDate || '-')} ${liveAge !== null ? `(${liveAge} سنة)` : ''}</td><th>الهاتف</th><td>${safeHtml(showFullPhone || isOwnProfile ? staff.phone : maskPhone(staff.phone))}</td></tr>
          <tr><th>المؤهل والخبرة</th><td colspan="3">${safeHtml(staff.qualification || '-')} • ${safeHtml(staff.experience || '-')}</td></tr>
        </tbody>
      </table>
      <h3>ثانياً: سجل التأخيرات (${delayRecords.length} حركة • إجمالي ${totalDelayMins} دقيقة)</h3>
      <table>
        <thead><tr><th>م</th><th>التاريخ</th><th>وقت الحضور</th><th>دقائق التأخير</th><th>الطريقة</th></tr></thead>
        <tbody>
          ${
            delayRecords.length === 0
              ? '<tr><td colspan="5">لا توجد تأخيرات مسجلة</td></tr>'
              : delayRecords
                  .map(
                    (d, idx) =>
                      `<tr><td>${idx + 1}</td><td>${safeHtml(d.date)}</td><td>${safeHtml(d.timeWithSeconds || d.time)}</td><td>+${d.delay} دقيقة</td><td>${safeHtml(
                        !canViewOnlineAttendanceMeta(currentUser, d) &&
                          isSanitizedNormalAttendanceDisplay(d, currentUser)
                          ? 'حضور طبيعي'
                          : canViewOnlineAttendanceMeta(currentUser, d) &&
                            (d.method === 'online' || d.isOnline || d.isApprovedException)
                          ? 'حضور أون لاين'
                          : d.method
                      )}</td></tr>`
                  )
                  .join('')
          }
        </tbody>
      </table>
      <h3>ثالثاً: سجل الغياب والاستئذانات (${absencePermissions.length} غياب • ${hourPermissions.length} استئذان / ${totalPermissionHours} ساعة)</h3>
      <table>
        <thead><tr><th>م</th><th>النوع</th><th>من</th><th>إلى</th><th>الحالة</th><th>السبب</th></tr></thead>
        <tbody>
          ${
            userPermissions.length === 0
              ? '<tr><td colspan="6">لا توجد غيابات أو استئذانات مسجلة</td></tr>'
              : userPermissions
                  .map(
                    (p, idx) =>
                      `<tr><td>${idx + 1}</td><td>${safeHtml(p.type)}</td><td>${safeHtml(p.from)}</td><td>${safeHtml(p.to)}</td><td>${safeHtml(p.status)}</td><td>${safeHtml(p.reason)}</td></tr>`
                  )
                  .join('')
          }
        </tbody>
      </table>
      <h3>رابعاً: الإنذارات والتنبيهات السابقة (${staffWarnings.length})</h3>
      <table>
        <thead><tr><th>م</th><th>المستوى</th><th>التاريخ</th><th>السبب</th><th>بواسطة</th></tr></thead>
        <tbody>
          ${
            staffWarnings.length === 0
              ? '<tr><td colspan="5">سجل نظيف — لا توجد إنذارات سابقة</td></tr>'
              : staffWarnings
                  .map(
                    (w, idx) =>
                      `<tr><td>${idx + 1}</td><td>${safeHtml(w.severity)}</td><td>${safeHtml(w.date)}</td><td>${safeHtml(w.reason)}</td><td>${safeHtml(w.issuedBy)}</td></tr>`
                  )
                  .join('')
          }
        </tbody>
      </table>
      <h3>خامساً: سجل الحضور والانصراف الكامل (${fullMovements.length} حركة)</h3>
      <table>
        <thead><tr><th>م</th><th>التاريخ</th><th>الوقت</th><th>النوع</th><th>التأخير</th><th>التحقق</th></tr></thead>
        <tbody>
          ${
            fullMovements.length === 0
              ? '<tr><td colspan="6">لا توجد حركات مسجلة</td></tr>'
              : fullMovements
                  .map(
                    (m, idx) =>
                      `<tr><td>${idx + 1}</td><td>${safeHtml(m.date)}</td><td>${safeHtml(m.timeWithSeconds || m.time)}</td><td>${safeHtml(m.type)}</td><td>${m.delay > 0 ? `+${m.delay} د` : 'منضبط'}</td><td>${m.locationVerified === false ? 'خارج النطاق' : 'متحقق'}</td></tr>`
                  )
                  .join('')
          }
        </tbody>
      </table>
    `;
    exportPrintablePdfReport(
      `ملف الموظف الشامل: ${staff.name}`,
      sectionsHtml,
      `ملف_${staff.name.replace(/\s+/g, '_')}`
    );
    onShowToast?.(`تم تجهيز وتنزيل ملف الموظف PDF (${staff.name}) ✓`, 'success');
  };

  const handleOpenFullPreviewReport = () => {
    setPreviewPayload({
      title: `تقرير بيانات وسجل الموظف: ${staff.name}`,
      scopeLabel: `${center?.name || staff.centerId} — ملف فردي شامل`,
      periodLabel: `حتى تاريخ ${new Date().toISOString().slice(0, 10)}`,
      whatsappTargetPhone: staff.whatsapp || staff.phone,
      filenamePrefix: `ملف_${staff.name.replace(/\s+/g, '_')}`,
      summaryStats: [
        { label: 'أيام الحضور', value: presentDays },
        { label: 'أيام الغياب', value: absenceDays },
        { label: 'التأخير', value: `${lateDays} (${totalDelayMins}د)` },
        { label: 'ساعات العمل التقديرية', value: `${totalWorkHours} س` },
      ],
      columns: [
        { id: 'name', label: 'الاسم', type: 'text' },
        { id: 'nationalId', label: 'الرقم القومي', type: 'phone' },
        { id: 'age', label: 'السن', type: 'number' },
        { id: 'city', label: 'المدينة', type: 'text' },
        { id: 'qualification', label: 'المؤهل', type: 'text' },
        { id: 'jobTitle', label: 'الوظيفة', type: 'text' },
        { id: 'centerName', label: 'الفرع', type: 'text' },
        { id: 'hireDate', label: 'تاريخ التعيين', type: 'text' },
        { id: 'attCount', label: 'الحضور', type: 'number' },
        { id: 'absCount', label: 'الغياب', type: 'number' },
        { id: 'delayCount', label: 'التأخير', type: 'text' },
      ],
      rows: [
        [
          staff.name,
          // PRIVACY: National IDs are strictly hidden from UI & report previews
          'محجوب للخصوصية',
          liveAge !== null ? liveAge : '-',
          staff.city || '-',
          staff.qualification || '-',
          staff.jobTitle || staff.hierarchy,
          center?.name || staff.centerId,
          staff.hireDate || '-',
          presentDays,
          absenceDays,
          `${totalDelayMins} د`,
        ],
      ],
      notes: `رقم الموبايل: ${showFullPhone ? staff.phone : 'محجوب'} | رقم الحساب البنكي: ${staff.bankAccountNumber || 'غير مسجل'} | المحافظة: ${staff.governorate || 'البحيرة'} | العنوان: ${staff.address || '-'} | الخبرة: ${staff.experience || '-'} | الشهادات: ${staff.certificates || '-'} | ملاحظات المدير: ${managerNotes || 'لا توجد'}`,
    });
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={onClose}
      >
        <div
          className="mobile-bottom-sheet bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 text-theme-primary"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto mb-1" />
          {/* Modal Header */}
          <div className="flex flex-wrap justify-between items-start gap-3 border-b border-theme-main pb-4">
            <div className="flex items-center gap-3">
              {latestPhoto ? (
                <img
                  src={latestPhoto}
                  alt={staff.name}
                  className="w-14 h-14 rounded-2xl object-cover border-2 border-[#E9B44C] shadow-lg shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#E9B44C] to-[#fae5b8] text-[#0A1020] font-black text-xl flex items-center justify-center shadow-lg shrink-0">
                  {staff.name.slice(0, 2)}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg md:text-xl font-black text-theme-primary">{staff.name}</h3>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                      staff.status === 'موقوف'
                        ? 'bg-rose-500/20 text-rose-300'
                        : staff.status === 'إجازة'
                        ? 'bg-blue-500/20 text-blue-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {staff.status || 'نشط'}
                  </span>
                  {(() => {
                    const resolvedSpec = resolveStaffSpecialistStatus(staff);
                    return (
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-lg border ${resolvedSpec.meta.badgeClasses}`}
                        title={resolvedSpec.meta.description}
                      >
                        {resolvedSpec.status} ({resolvedSpec.code})
                      </span>
                    );
                  })()}
                </div>
                <p className="text-xs text-theme-accent font-bold">
                  {staff.jobTitle || staff.hierarchy} • {staff.spec}
                </p>
                <p className="text-[11px] text-theme-secondary flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3.5 h-3.5 text-theme-accent" />
                  <span>{center ? center.name : staff.centerId}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 no-print flex-wrap">
              {canRevealPii && (
                <button
                  type="button"
                  onClick={handleOpenAttachments}
                  className="px-3 py-2 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/40 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  title="مرفقات ومستندات الموظف"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>📎 مرفقات ({staff.attachments?.length || 0})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handlePrintEmployeePdf}
                className="px-3 py-2 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
                title="تصدير وطباعة ملف الموظف الكامل PDF"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>طباعة ملف الموظف PDF</span>
              </button>
              <button
                type="button"
                onClick={handleOpenFullPreviewReport}
                className="liquid-btn px-3 py-2 bg-theme-accent text-theme-accent-contrast rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
                title="معاينة وتعديل وطباعة التقرير الكامل"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة تقرير كامل بالبيانات</span>
              </button>
              {canSelfComplete && !isEditing && (
                <button
                  type="button"
                  onClick={() => setIsSelfCompleting((v) => !v)}
                  className="px-3 py-2 bg-emerald-500/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>استكمال بياناتي الناقصة</span>
                </button>
              )}
              {onEditStaff && canRevealPii && !isObserver && !isWorker && (
                <button
                  type="button"
                  onClick={() => setIsEditing((v) => !v)}
                  className="p-2 bg-theme-accent-light text-theme-accent border border-theme-accent/40 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                  title="تعديل بيانات الموظف"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">تعديل</span>
                </button>
              )}
              {onDeleteStaff && canRevealPii && !isObserver && !isWorker && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="p-2 bg-rose-500/15 text-rose-400 border border-rose-500/40 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                  title="حذف الموظف"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-2 text-theme-secondary hover:text-theme-primary rounded-xl bg-theme-sub border border-theme-main cursor-pointer"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {confirmDelete && onDeleteStaff && (
            <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 rounded-2xl space-y-2 text-xs">
              <p className="font-black text-rose-400">تأكيد حذف الموظف ({staff.name}) من Firestore؟</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteStaff(staff.id);
                    onClose();
                  }}
                  className="flex-1 bg-rose-600 text-white font-black py-2 rounded-xl cursor-pointer"
                >
                  نعم، حذف نهائياً
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 bg-theme-card border border-theme-main text-theme-primary font-bold py-2 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          {/* Complete Inline Edit Form */}
          {isEditing && onEditStaff && (
            <div className="p-4 bg-theme-sub border-2 border-theme-accent/50 rounded-2xl space-y-3 text-xs">
              <h4 className="font-black text-theme-accent">تحديث الملف الكامل للموظف:</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الاسم بالكامل:</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    الرقم القومي (يستخرج تاريخ الميلاد والسن تلقائياً):
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={14}
                    value={editNationalId}
                    onChange={(e) => handleEditNationalIdChange(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    تاريخ الميلاد {editLiveAge !== null ? `(السن: ${editLiveAge} سنة)` : ''}:
                  </label>
                  <input
                    type="date"
                    value={editBirthDate}
                    onChange={(e) => setEditBirthDate(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">تاريخ التعيين:</label>
                  <input
                    type="date"
                    value={editHireDate}
                    onChange={(e) => setEditHireDate(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الموبايل:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">واتساب:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editWhatsapp}
                    onChange={(e) => setEditWhatsapp(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الفرع:</label>
                  <select
                    value={editCenterId}
                    onChange={(e) => setEditCenterId(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
                  >
                    {centers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الوظيفة (قائمة ثابتة):</label>
                  <select
                    value={editJobTitle}
                    onChange={(e) => setEditJobTitle(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
                  >
                    <option value="مدير عام">مدير عام</option>
                    {FIXED_JOB_TITLES.map((jt) => (
                      <option key={jt} value={jt}>
                        {jt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">رقم الحساب البنكي:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editBankAccountNumber}
                    onChange={(e) => setEditBankAccountNumber(e.target.value)}
                    placeholder="رقم الحساب البنكي أو IBAN"
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">المحافظة:</label>
                  <input
                    type="text"
                    value={editGovernorate}
                    onChange={(e) => setEditGovernorate(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">المدينة:</label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">المؤهل الدراسي:</label>
                  <input
                    type="text"
                    value={editQualification}
                    onChange={(e) => setEditQualification(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الحالة:</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as 'نشط' | 'إجازة' | 'موقوف')}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
                  >
                    <option value="نشط">نشط</option>
                    <option value="إجازة">إجازة</option>
                    <option value="موقوف">موقوف</option>
                  </select>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    حالة الأخصائي / البرنامج (الـ 4 حالات):
                  </label>
                  <select
                    value={editSpecialistStatus}
                    onChange={(e) =>
                      setEditSpecialistStatus(e.target.value as SpecialistStatusValue)
                    }
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
                  >
                    {SPECIALIST_STATUS_VALUES.map((val) => {
                      const m = getSpecialistStatusMeta(val);
                      return (
                        <option key={val} value={val}>
                          {val} ({m.code})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    ملاحظات حالة الأخصائي:
                  </label>
                  <input
                    type="text"
                    value={editSpecialistStatusNotes}
                    onChange={(e) => setEditSpecialistStatusNotes(e.target.value)}
                    placeholder="سبب الحالة أو تاريخ الانتظار / الإتمام..."
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-theme-secondary font-bold block mb-1">العنوان:</label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-theme-secondary font-bold block mb-1">التخصص التأهيلي:</label>
                  <input
                    type="text"
                    value={editSpec}
                    onChange={(e) => setEditSpec(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الخبرة:</label>
                  <input
                    type="text"
                    value={editExperience}
                    onChange={(e) => setEditExperience(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الشهادات والدورات:</label>
                  <input
                    type="text"
                    value={editCertificates}
                    onChange={(e) => setEditCertificates(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">صورة شخصية (رفع سحابي):</label>
                  <label className="flex items-center gap-2 bg-theme-card border border-theme-main p-2 rounded-xl cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-theme-accent" />
                    <span>{editPhotoUrl ? 'تم إرفاق الصورة ✓' : 'اختر صورة'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, setEditPhotoUrl, 'avatar')}
                    />
                  </label>
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">صورة البطاقة (رفع سحابي):</label>
                  <label className="flex items-center gap-2 bg-theme-card border border-theme-main p-2 rounded-xl cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-theme-accent" />
                    <span>{editIdCardPhotoUrl ? 'تم إرفاق البطاقة ✓' : 'اختر صورة البطاقة'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, setEditIdCardPhotoUrl, 'id_card')}
                    />
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveNotesAndEdit}
                  className="liquid-btn flex-1 bg-theme-accent text-theme-accent-contrast font-black py-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ كافة التعديلات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex-1 bg-theme-card border border-theme-main text-theme-secondary font-bold py-2 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          {/* Self-Service Missing Profile Completion Form (Specialist / Director own record only — never salary/branch/jobTitle) */}
          {isSelfCompleting && canSelfComplete && !isEditing && (
            <div className="p-4 bg-emerald-500/10 border-2 border-emerald-500/40 rounded-2xl space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-black text-emerald-300">
                  استكمال بياناتي الشخصية الناقصة (لا يشمل الراتب أو المسمى الوظيفي أو الفرع)
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الاسم بالكامل:</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    الرقم القومي (يُشفّر تلقائياً ويستخرج تاريخ الميلاد):
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={14}
                    placeholder="أدخل 14 رقم للرقم القومي"
                    value={editNationalId}
                    onChange={(e) => handleEditNationalIdChange(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">رقم الهاتف:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">واتساب:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editWhatsapp}
                    onChange={(e) => setEditWhatsapp(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">رقم الحساب البنكي:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editBankAccountNumber}
                    onChange={(e) => setEditBankAccountNumber(e.target.value)}
                    placeholder="أدخل رقم الحساب البنكي"
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-mono text-right"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">المؤهل الدراسي:</label>
                  <input
                    type="text"
                    value={editQualification}
                    onChange={(e) => setEditQualification(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">تاريخ الميلاد:</label>
                  <input
                    type="date"
                    value={editBirthDate}
                    onChange={(e) => setEditBirthDate(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">تاريخ التعيين:</label>
                  <input
                    type="date"
                    value={editHireDate}
                    onChange={(e) => setEditHireDate(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">المدينة:</label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">العنوان التفصيلي:</label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveSelfMissingFields}
                  className="flex-1 bg-emerald-600 text-white font-black py-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ بياناتي الناقصة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSelfCompleting(false)}
                  className="flex-1 bg-theme-card border border-theme-main text-theme-secondary font-bold py-2 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          {/* Stats Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
            <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
              <span className="text-emerald-400 text-[10px] font-bold block">أيام الحضور</span>
              <strong className="text-lg font-black text-theme-primary">{presentDays}</strong>
            </div>
            <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
              <span className="text-rose-400 text-[10px] font-bold block">أيام الغياب</span>
              <strong className="text-lg font-black text-rose-400">{absenceDays}</strong>
            </div>
            <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
              <span className="text-amber-400 text-[10px] font-bold block">أيام التأخير</span>
              <strong className="text-lg font-black text-amber-400">
                {lateDays} <span className="text-[10px]">({totalDelayMins}د)</span>
              </strong>
            </div>
            <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
              <span className="text-blue-400 text-[10px] font-bold block">إجمالي ساعات العمل</span>
              <strong className="text-lg font-black text-blue-400">{totalWorkHours} س</strong>
            </div>
          </div>

          {/* Complete Personal Profile Info Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-theme-sub rounded-2xl border border-theme-main text-xs">
            <div>
              <span className="text-theme-muted block mb-0.5">الصفة / المسمى الوظيفي:</span>
              <strong className="text-theme-primary">{staff.jobTitle || staff.hierarchy}</strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">المركز التابع له / الفرع:</span>
              <strong className="text-theme-primary">{center?.name || branchLabelText || staff.centerId}</strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">المدير التابع له:</span>
              <strong className="text-theme-accent">{directManagerName}</strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">الرقم القومي (سياسة الخصوصية):</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <strong className="text-theme-muted font-bold">
                  {staff.nationalIdEncrypted || staff.nationalIdLast4
                    ? 'محفوظ ومشفر 🔒'
                    : 'غير مستكمل بعد'}
                </strong>
              </div>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">تاريخ الميلاد:</span>
              <strong className="text-theme-primary font-mono">{effectiveBirthDate || 'غير مسجل'}</strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">السن (تحديث سنوي تلقائي):</span>
              <strong className="text-theme-accent font-black">
                {liveAge !== null ? `${liveAge} سنة` : 'غير محسوب'}
              </strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">المدينة / المحافظة:</span>
              <strong className="text-theme-primary">
                {staff.city || '-'} — {staff.governorate || 'البحيرة'}
              </strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">المؤهل الدراسي:</span>
              <strong className="text-theme-primary">
                {staff.qualification || staff.customValues?.['المؤهل الدراسي'] || 'غير مسجل'}
              </strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">تاريخ التعيين والحالة:</span>
              <strong className="text-theme-primary font-mono">
                {staff.hireDate || 'غير مسجل'} ({staff.status || 'نشط'})
              </strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">حالة البرنامج / الأخصائي:</span>
              {(() => {
                const resolvedSpec = resolveStaffSpecialistStatus(staff);
                return (
                  <span
                    className={`inline-block text-[11px] font-black px-2 py-0.5 rounded-lg border ${resolvedSpec.meta.badgeClasses}`}
                  >
                    {resolvedSpec.status} ({resolvedSpec.code})
                  </span>
                );
              })()}
            </div>
            <div className="col-span-2 sm:col-span-3">
              <span className="text-theme-muted block mb-0.5">العنوان التفصيلي:</span>
              <strong className="text-theme-primary">{staff.address || 'غير مسجل'}</strong>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">رقم الهاتف / واتساب:</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <strong className="text-theme-primary font-mono" dir="ltr">
                  {showFullPhone || isOwnProfile ? staff.phone || 'غير مسجل' : maskPhone(staff.phone)}
                </strong>
                {canRevealPii && !showFullPhone && !isOwnProfile && staff.phone && (
                  <button
                    type="button"
                    onClick={() => handleRevealField('phone')}
                    className="px-2 py-0.5 rounded-lg bg-theme-accent-light text-theme-accent border border-theme-accent/40 text-[10px] font-black cursor-pointer inline-flex items-center gap-1"
                  >
                    <Eye className="w-3 h-3" />
                    <span>👁️ عرض الرقم كاملا</span>
                  </button>
                )}
              </div>
            </div>
            <div>
              <span className="text-theme-muted block mb-0.5">رقم الحساب البنكي:</span>
              <strong className="text-theme-primary font-mono" dir="ltr">
                {staff.bankAccountNumber || 'غير مسجل'}
              </strong>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <span className="text-theme-muted block mb-0.5">الخبرة:</span>
              <strong className="text-theme-primary">{staff.experience || 'غير مسجل'}</strong>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <span className="text-theme-muted block mb-0.5">الشهادات والدورات:</span>
              <strong className="text-theme-primary">{staff.certificates || 'غير مسجل'}</strong>
            </div>

            {staff.idCardPhotoUrl && (
              <div className="col-span-2 sm:col-span-3 pt-2 border-t border-theme-main">
                <span className="text-theme-muted block mb-1">صورة البطاقة الشخصية:</span>
                <img
                  src={staff.idCardPhotoUrl}
                  alt="صورة البطاقة"
                  className="max-h-36 rounded-xl border border-theme-main object-contain"
                />
              </div>
            )}

            <div className="col-span-2 sm:col-span-3 pt-2 border-t border-theme-main flex justify-between items-center">
              <div>
                <span className="text-theme-muted block text-[10px]">الجهاز المقترن (Device Lock):</span>
                <span className="text-theme-accent font-mono font-bold" dir="ltr">
                  {staff.boundDeviceId || 'لا يوجد جهاز مقيد'}
                </span>
              </div>
              {staff.boundDeviceId && canRevealPii && !isObserver && !isWorker && (
                <button
                  onClick={() => onUnlinkDevice(staff.id)}
                  className="bg-rose-500/20 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  فك ربط الجهاز
                </button>
              )}
            </div>
          </div>

          {/* NEW ADDITION - لا تمسح القديم: Branch Transfer History Saved on Staff Profile */}
          <div className="p-3.5 bg-theme-sub rounded-2xl border border-theme-main space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <h4 className="font-black text-theme-primary">
                سجل التنقلات بين الفروع (معتمد من المشرف العام)
              </h4>
              <span className="text-[11px] font-bold text-theme-muted tabular-nums">
                {staff.transferHistory?.length || 0} عملية نقل
              </span>
            </div>
            {!staff.transferHistory || staff.transferHistory.length === 0 ? (
              <p className="text-[11px] text-theme-muted">
                لم يتم نقل الموظف بين الفروع حتى الآن.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {staff.transferHistory.map((tr) => (
                  <div
                    key={tr.id}
                    className="p-2.5 rounded-xl bg-theme-card border border-theme-main flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]"
                  >
                    <div>
                      <strong className="text-theme-primary block">
                        من: {tr.fromCenterName} ← إلى: {tr.toCenterName}
                      </strong>
                      <span className="text-theme-muted">
                        معتمد بواسطة: {tr.approvedBy} {tr.reason ? `• السبب: ${tr.reason}` : ''}
                      </span>
                    </div>
                    <span className="font-mono text-theme-accent shrink-0 tabular-nums">{tr.date}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Manager Notes */}
          <div className="p-3.5 bg-theme-sub rounded-2xl border border-theme-main space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <label className="font-black text-theme-primary">ملاحظات المدير:</label>
              {onEditStaff && canRevealPii && !isObserver && !isWorker && (
                <button
                  type="button"
                  onClick={handleSaveNotesOnly}
                  className="text-[11px] text-theme-accent hover:underline font-bold cursor-pointer flex items-center gap-1"
                >
                  <Save className="w-3 h-3" />
                  <span>حفظ الملاحظات</span>
                </button>
              )}
            </div>
            <textarea
              value={managerNotes}
              onChange={(e) => setManagerNotes(e.target.value)}
              readOnly={!canRevealPii || isObserver || isWorker}
              rows={2}
              placeholder="ملاحظات المدير أو التقييم الإداري..."
              className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl text-xs"
            />
          </div>

          {/* Quick Communication (Hidden peer phones for non-managers) */}
          {(canRevealPii || isOwnProfile) && (
          <div className="space-y-2 no-print">
            <div className="flex gap-2">
              <input
                type="text"
                value={waCustomMsg}
                onChange={(e) => setWaCustomMsg(e.target.value)}
                placeholder="اكتب رسالة واتساب مخصصة للموظف (اختياري)..."
                className="flex-1 bg-theme-sub border border-theme-main text-theme-primary px-3 py-2 rounded-xl text-xs"
              />
            </div>
            <div className="flex gap-2">
              <a
                href={`tel:${staff.phone}`}
                className="liquid-btn min-h-[48px] flex-1 bg-theme-accent hover:opacity-90 text-theme-accent-contrast font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>اتصال مباشر</span>
              </a>

              <a
                href={`https://wa.me/${waNumber}${
                  waCustomMsg.trim() ? `?text=${encodeURIComponent(waCustomMsg.trim())}` : ''
                }`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>إرسال رسالة واتساب</span>
              </a>
            </div>
          </div>
          )}

          {/* NEW ADDITION - لا تمسح القديم: Delays, Absences, Permissions/Hours & Previous Warnings Sections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* Delays Log */}
            <div className="p-3.5 bg-theme-sub rounded-2xl border border-theme-main space-y-2">
              <div className="flex justify-between items-center">
                <h4 className="font-black text-amber-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>سجل التأخيرات</span>
                </h4>
                <span className="text-[11px] font-bold text-theme-muted tabular-nums">
                  {delayRecords.length} مرة ({totalDelayMins} د)
                </span>
              </div>
              {delayRecords.length === 0 ? (
                <p className="text-[11px] text-theme-muted py-2">لا توجد تأخيرات مسجلة — التزام كامل ✓</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {delayRecords.map((rec) => (
                    <div
                      key={`delay_${rec.id}`}
                      className="flex items-center justify-between p-2 rounded-xl bg-theme-card border border-theme-main text-[11px]"
                    >
                      <span className="font-mono font-bold text-theme-primary">
                        {rec.date} • {rec.timeWithSeconds || rec.time}
                      </span>
                      <span className="font-black text-amber-400 tabular-nums">+{rec.delay} دقيقة</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Absences & Permission Hours Log */}
            <div className="p-3.5 bg-theme-sub rounded-2xl border border-theme-main space-y-2">
              <div className="flex justify-between items-center flex-wrap gap-1">
                <h4 className="font-black text-rose-400 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>الغيابات والاستئذانات</span>
                </h4>
                <span className="text-[11px] font-bold text-theme-muted tabular-nums">
                  غياب: {absencePermissions.length} • استئذان: {hourPermissions.length} ({totalPermissionHours} س)
                </span>
              </div>
              {absencePermissions.length === 0 && hourPermissions.length === 0 ? (
                <p className="text-[11px] text-theme-muted py-2">لا توجد طلبات غياب أو استئذان مسجلة.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {[...absencePermissions, ...hourPermissions].map((p) => (
                    <div
                      key={`perm_${p.id}`}
                      className="p-2 rounded-xl bg-theme-card border border-theme-main text-[11px] space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-theme-primary">{p.type}</strong>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            p.status === 'مقبول'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : p.status === 'مرفوض'
                              ? 'bg-rose-500/20 text-rose-400'
                              : 'bg-amber-500/20 text-amber-400'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                      <p className="text-[10px] text-theme-muted font-mono">
                        من {p.from} إلى {p.to} {p.reason ? `• ${p.reason}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Previous Warnings Section (الإنذارات السابقة) */}
          <div className="p-3.5 bg-theme-sub rounded-2xl border border-theme-main space-y-2.5 text-xs">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <h4 className="font-black text-theme-primary">الإنذارات السابقة والتنبيهات الإدارية</h4>
                <span className="text-[11px] font-bold text-theme-muted tabular-nums">
                  ({staffWarnings.length})
                </span>
              </div>
              {onEditStaff && canRevealPii && !isObserver && !isWorker && (
                <button
                  type="button"
                  onClick={() => setShowAddWarningForm((v) => !v)}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 font-black text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showAddWarningForm ? 'إلغاء' : 'إضافة إنذار / تنبيه'}</span>
                </button>
              )}
            </div>

            {showAddWarningForm && onEditStaff && canRevealPii && !isObserver && !isWorker && (
              <div className="p-3 rounded-xl bg-theme-card border border-rose-500/40 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-theme-secondary block mb-1">مستوى الإنذار:</label>
                    <select
                      value={warningSeverity}
                      onChange={(e) => setWarningSeverity(e.target.value as StaffWarningEntry['severity'])}
                      className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl text-xs font-bold"
                    >
                      <option value="تنبيه">تنبيه</option>
                      <option value="إنذار أول">إنذار أول</option>
                      <option value="إنذار نهائي">إنذار نهائي</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-theme-secondary block mb-1">التاريخ:</label>
                    <input
                      type="date"
                      value={warningDate}
                      onChange={(e) => setWarningDate(e.target.value)}
                      className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl text-xs font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-theme-secondary block mb-1">السبب والتفاصيل:</label>
                  <input
                    type="text"
                    value={warningReason}
                    onChange={(e) => setWarningReason(e.target.value)}
                    placeholder="اكتب سبب التنبيه أو الإنذار..."
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddStaffWarning}
                  className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-2 rounded-xl text-xs cursor-pointer"
                >
                  حفظ في ملف الموظف وسجل الإنذارات
                </button>
              </div>
            )}

            {staffWarnings.length === 0 ? (
              <p className="text-[11px] text-theme-muted">سجل نظيف — لا توجد إنذارات أو تنبيهات مسجلة.</p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {staffWarnings.map((w) => (
                  <div
                    key={w.id}
                    className="p-2.5 rounded-xl bg-theme-card border border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]"
                  >
                    <div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded font-black text-[10px] ml-2 ${
                          w.severity === 'إنذار نهائي'
                            ? 'bg-rose-600 text-white'
                            : w.severity === 'إنذار أول'
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-blue-500/20 text-blue-400'
                        }`}
                      >
                        {w.severity}
                      </span>
                      <strong className="text-theme-primary">{w.reason}</strong>
                      <span className="text-theme-muted block mt-0.5 text-[10px]">
                        بواسطة: {w.issuedBy}
                      </span>
                    </div>
                    <span className="font-mono text-theme-accent shrink-0 tabular-nums">{w.date}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Linked Rehabilitation Cases & Case Sessions Summary */}
          <div className="p-3.5 bg-theme-sub rounded-2xl border border-theme-main space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-black text-theme-accent flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                <span>الحالات المرتبطة بالأخصائي وجلساتها</span>
              </h4>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span className="px-2 py-0.5 rounded-lg bg-theme-card border border-theme-main text-theme-primary tabular-nums">
                  {specialistCaseTotals.linkedCases.length} حالة
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 tabular-nums">
                  {specialistCaseTotals.totalCompletedCount} تم جلسة
                </span>
              </div>
            </div>
            {specialistCaseTotals.linkedCases.length === 0 ? (
              <p className="text-[11px] text-theme-muted">
                لا توجد حالات مسكنة لهذا الأخصائي حتى الآن.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {specialistCaseTotals.linkedCases.map((c) => {
                  const srvs = specialistCaseTotals.linkedServices.filter(
                    (s) => s.caseId === c.id
                  );
                  const doneCount = specialistCaseTotals.completedCaseSessions.filter(
                    (cs) => cs.caseId === c.id && cs.attendanceStatus === 'تم جلسة'
                  ).length;
                  return (
                    <div
                      key={`linked_case_${c.id}`}
                      className="p-2.5 rounded-xl bg-theme-card border border-theme-main flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <strong className="text-theme-primary block truncate">{c.name}</strong>
                        <span className="text-[10px] text-theme-muted block truncate">
                          {srvs.map((s) => `${s.serviceName} (${s.dayOfWeek} ${s.startTime})`).join(' • ') || c.diagnosis} • {doneCount} جلسة مكتملة
                        </span>
                      </div>
                      {onOpenCaseProfile && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenCaseProfile(c.id);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-theme-accent text-theme-accent-contrast font-black text-[10px] shrink-0 cursor-pointer"
                        >
                          فتح ملف الحالة
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full Attendance Movements Log (toggleable with Last 10 Movements) */}
          <div className="space-y-2">
            <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
              <h4 className="font-bold text-theme-primary flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-theme-accent" />
                <span>
                  {showAllMovements
                    ? 'سجل الحضور والانصراف الكامل:'
                    : 'آخر 10 حركات وسجل الحضور والانصراف:'}
                </span>
              </h4>
              <div className="flex items-center gap-2">
                <span className="text-theme-muted">إجمالي الحركات: {userAttendance.length}</span>
                {userAttendance.length > 10 && (
                  <button
                    type="button"
                    onClick={() => setShowAllMovements((v) => !v)}
                    className="px-2.5 py-1 rounded-lg bg-theme-accent-light text-theme-accent border border-theme-accent/30 text-[10px] font-black cursor-pointer"
                  >
                    {showAllMovements ? 'عرض آخر 10 فقط' : `عرض الكل (${userAttendance.length})`}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5 max-h-[240px] overflow-y-auto p-2 bg-theme-sub rounded-2xl border border-theme-main text-xs">
              {displayedMovements.length === 0 ? (
                <p className="text-center text-theme-muted py-4">لا توجد حركات مسجلة حتى الآن</p>
              ) : (
                displayedMovements.map((a) => {
                  const canViewOnline = canViewOnlineAttendanceMeta(currentUser, a);
                  const isOwnOnline =
                    canViewOnline && (a.method === 'online' || a.isOnline || a.isApprovedException);
                  const isNormalSanitized =
                    !canViewOnline && isSanitizedNormalAttendanceDisplay(a, currentUser);

                  return (
                    <div
                      key={a.id}
                      className="flex justify-between items-center p-2.5 rounded-xl bg-theme-card border border-theme-main text-[11px] gap-2"
                    >
                      <div className="flex items-center gap-2">
                        {a.photoDataUrl && (
                          <img
                            src={a.photoDataUrl}
                            alt="لقطة"
                            className="w-7 h-7 rounded-lg object-cover border border-theme-accent/40 shrink-0"
                          />
                        )}
                        <div>
                          <span className="text-theme-primary font-mono font-bold block">
                            {a.date} • {a.timeWithSeconds || a.time}
                          </span>
                          <span className="text-[10px] text-theme-muted">
                            {isNormalSanitized ? (
                              'حضور طبيعي • تم التحقق ✓'
                            ) : isOwnOnline ? (
                              'أون لاين • تم التوثيق ✓'
                            ) : (
                              <>
                                {a.deviceType || a.method} •{' '}
                                {a.isApprovedException
                                  ? 'استثناء معتمد من الإدارة المركزية - تسجيل خارج النطاق'
                                  : a.locationVerified === false
                                  ? 'خارج النطاق ❌'
                                  : 'تم التحقق ✓'}
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {a.delay > 0 && (
                          <span className="text-[10px] font-bold text-rose-400">+{a.delay}د</span>
                        )}
                        <span
                          className={`font-bold px-2 py-0.5 rounded ${
                            a.type === 'حضور'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-blue-500/20 text-blue-400'
                          }`}
                        >
                          {a.type}
                        </span>
                        <span className="text-theme-accent font-mono text-[10px]">
                          {isNormalSanitized
                            ? 'حضور طبيعي'
                            : isOwnOnline
                            ? a.distanceMeters !== undefined
                              ? `أون لاين (${a.distanceMeters}م)`
                              : 'أون لاين'
                            : a.distanceMeters !== undefined
                            ? `${a.distanceMeters}م`
                            : a.method}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 no-print">
            <button
              type="button"
              onClick={handlePrintEmployeePdf}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <FileDown className="w-4 h-4" />
              <span>طباعة ملف الموظف PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-theme-sub hover:opacity-85 border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl text-xs transition cursor-pointer"
            >
              إغلاق الملف
            </button>
          </div>
        </div>
      </div>

      {/* Categorized Attachments Manager Modal */}
      {currentUser && canRevealPii && (
        <StaffAttachmentsModal
          isOpen={showAttachmentsModal}
          onClose={() => setShowAttachmentsModal(false)}
          staff={staff}
          currentUser={currentUser}
          mediaBlocked={mediaBlocked}
          onSaveAttachments={handleSaveAttachments}
          onShowToast={onShowToast}
        />
      )}

      {/* Mandatory Report Preview Modal before Print / PDF / Excel / WhatsApp */}
      <ReportPreviewModal
        isOpen={Boolean(previewPayload)}
        onClose={() => setPreviewPayload(null)}
        report={previewPayload}
      />
    </>
  );
};
