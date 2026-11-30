import React, { useState, useMemo } from 'react';
import {
  Staff,
  Center,
  UserAccount,
  CustomField,
  AttendanceRecord,
  PermissionRequest,
  FIXED_JOB_TITLES,
  SpecialistSession,
  SpecialistStatusRecord,
  SpecialistStatusValue,
} from '../types';
import {
  SPECIALIST_STATUS_VALUES,
  getSpecialistStatusCode,
  getSpecialistStatusMeta,
  resolveStaffSpecialistStatus,
} from '../utils/specialistStatuses';
import { SpecialistStatusFilterPanel } from './SpecialistStatusFilterPanel';
import {
  Users,
  Plus,
  Search,
  Edit3,
  Trash2,
  ArrowUpRight,
  Smartphone,
  Check,
  Download,
  UploadCloud,
  FileSpreadsheet,
  ChevronDown,
  Sparkles,
  Building,
  Briefcase,
  CheckSquare,
  Square,
  X,
  Printer,
  Upload,
  AlertTriangle,
  Eye,
  Save,
} from 'lucide-react';
import { exportStaffRoster } from '../utils/staffExportImport';
import { StaffImportModal } from './StaffImportModal';
import { AdvancedExportModal } from './AdvancedExportModal';
import { HierarchyBadge } from './HierarchyBadge';
import {
  parseEgyptianNationalId,
  calculateAgeFromBirthDate,
} from '../utils/egyptianId';
import { compressDataUrlImage } from '../utils/geo';
import {
  buildDefaultEmployeeEmail,
  uploadStaffImageToStorage,
} from '../utils/firebaseService';
import {
  isBranchManagerUser,
  isCentralAdminUser,
  isObserverUser,
  isWorkerUser,
} from '../utils/authCheck';
import {
  canRevealStaffPii,
  decryptNationalId,
  maskNationalId,
  maskPhone,
  normalizeStaffNationalId,
  recordPiiRevealAudit,
} from '../utils/privacy';
import { ReportPreviewModal, ReportPreviewPayload } from './ReportPreviewModal';
import { InternalUserRecord, InternalUserRole } from '../types';
import {
  buildDefaultInternalUsername,
  hashInternalPassword,
  mapStaffHierarchyToInternalRole,
  normalizeInternalUsername,
} from '../utils/internalAuth';

interface StaffTabProps {
  staff: Staff[];
  centers: Center[];
  attendance?: AttendanceRecord[];
  permissions?: PermissionRequest[];
  customFields: CustomField[];
  currentUser: UserAccount;
  initialFilter?: 'all' | 'branch' | 'role';
  onOpenStaffProfile: (staffId: number) => void;
  onAddStaff: (newStaff: Omit<Staff, 'id'>, overrideInternalRole?: InternalUserRole) => Promise<void> | void;
  onEditStaff: (staffId: number, updated: Partial<Staff>) => void;
  onDeleteStaff: (staffId: number) => void;
  onUnlinkDevice: (staffId: number) => void;
  onImportStaff?: (
    importedStaff: Staff[],
    importedAttendance: AttendanceRecord[],
    mode: 'merge' | 'replace'
  ) => void;
  onAuditPiiReveal?: () => void;
  onExportFullBackupBeforeDelete?: () => void;
  onManualRefreshCloud?: () => void;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
  // NEW ADDITION - لا تمسح القديم (Swipe attendance & quick call/whatsapp guards)
  onSwipePunchStaff?: (staffMember: Staff, punchType: 'حضور' | 'انصراف') => void;
  // NEW ADDITION - لا تمسح القديم (Manager-only internal user account provisioning in Firestore users)
  onSaveInternalUser?: (user: InternalUserRecord) => Promise<void> | void;
  // NEW ADDITION - لا تمسح القديم: Specialist 4 Program Statuses & Sessions
  sessions?: SpecialistSession[];
  specialistStatuses?: SpecialistStatusRecord[];
  onUpdateSpecialistStatus?: (
    staffId: number,
    nextStatus: SpecialistStatusValue,
    notes?: string
  ) => void;
}

type SmartStaffFilter = 'all' | 'branch' | 'role' | 'active' | 'leave';

export const StaffTab: React.FC<StaffTabProps> = ({
  staff,
  centers,
  attendance = [],
  permissions = [],
  customFields,
  currentUser,
  initialFilter = 'all',
  onOpenStaffProfile,
  onAddStaff,
  onEditStaff,
  onDeleteStaff,
  onUnlinkDevice,
  onImportStaff,
  onAuditPiiReveal,
  onExportFullBackupBeforeDelete,
  onManualRefreshCloud,
  onShowToast,
  onSwipePunchStaff,
  onSaveInternalUser,
  sessions = [],
  specialistStatuses = [],
  onUpdateSpecialistStatus,
}) => {
  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const hideSalaries = isObserver || isWorker;
  const isSupervisor = isCentralAdminUser(currentUser);
  const isDirector =
    !isSupervisor && !isObserver && !isWorker && isBranchManagerUser(currentUser);
  const isSpecialistOrWorker = !isSupervisor && !isDirector && !isObserver;
  const canManage = (isSupervisor || isDirector) && !isObserver;

  const [smartFilter, setSmartFilter] = useState<SmartStaffFilter>(initialFilter);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCenter, setFilterCenter] = useState(
    isDirector && currentUser.centerId ? currentUser.centerId : 'all'
  );
  const [filterRole, setFilterRole] = useState('all');
  const [filterSpecialistStatus, setFilterSpecialistStatus] = useState<'all' | SpecialistStatusValue>('all');
  const [revealedPhoneIds, setRevealedPhoneIds] = useState<Set<number>>(new Set());
  const STAFF_PAGE_SIZE = 20;
  const [currentPage, setCurrentPage] = useState(1);

  React.useEffect(() => {
    setSmartFilter(initialFilter);
    if (initialFilter === 'all') {
      if (isSupervisor) setFilterCenter('all');
      setFilterRole('all');
    }
  }, [initialFilter, isSupervisor]);

  // Multi-Selection State for Smart Batch Actions
  const [selectedStaffIds, setSelectedStaffIds] = useState<Set<number>>(new Set());

  // Modals
  const [isBatchReassignOpen, setIsBatchReassignOpen] = useState(false);
  const [isBatchRoleOpen, setIsBatchRoleOpen] = useState(false);
  const [targetBatchCenterId, setTargetBatchCenterId] = useState(centers[0]?.id || 'ABADEYA-005');
  const [targetBatchJobTitle, setTargetBatchJobTitle] = useState<string>(FIXED_JOB_TITLES[1]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isAdvancedExportOpen, setIsAdvancedExportOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<number | null>(null);
  const [previewPayload, setPreviewPayload] = useState<ReportPreviewPayload | null>(null);

  // Clean in-app Confirm Modal (never browser confirm())
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // NEW ADDITION - لا تمسح القديم: Mobile Long-Press Context Sheet & Horizontal Swipe Gesture
  const [longPressStaff, setLongPressStaff] = useState<Staff | null>(null);
  const longPressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const [swipeFeedback, setSwipeFeedback] = useState<{ id: number; dir: 'right' | 'left' } | null>(
    null
  );

  const handleCardTouchStart = (s: Staff, e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      setLongPressStaff(s);
    }, 520);
  };

  const handleCardTouchMove = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch || !touchStartRef.current) return;
    const dx = Math.abs(touch.clientX - touchStartRef.current.x);
    const dy = Math.abs(touch.clientY - touchStartRef.current.y);
    if (dx > 14 || dy > 14) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  };

  const handleCardTouchEnd = (s: Staff, e: React.TouchEvent) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    const touch = e.changedTouches[0];
    if (!touch || !touchStartRef.current) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = Math.abs(touch.clientY - touchStartRef.current.y);
    touchStartRef.current = null;

    if (canManage && onSwipePunchStaff && Math.abs(dx) > 75 && dy < 45) {
      if (dx > 0) {
        setSwipeFeedback({ id: s.id, dir: 'right' });
        onSwipePunchStaff(s, 'حضور');
      } else {
        setSwipeFeedback({ id: s.id, dir: 'left' });
        onSwipePunchStaff(s, 'انصراف');
      }
      setTimeout(() => setSwipeFeedback(null), 1200);
    }
  };

  // Full Employee Profile Form Fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [jobTitle, setJobTitle] = useState<string>(FIXED_JOB_TITLES[2]);
  const [spec, setSpec] = useState('');
  const [centerId, setCenterId] = useState(currentUser.centerId || centers[0]?.id || 'ABADEYA-005');
  const [nationalId, setNationalId] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [governorate, setGovernorate] = useState('البحيرة');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [certificates, setCertificates] = useState('');
  const [hireDate, setHireDate] = useState('');
  const [status, setStatus] = useState<'نشط' | 'إجازة' | 'موقوف'>('نشط');
  const [specialistStatus, setSpecialistStatus] = useState<SpecialistStatusValue>('حالي نشط');
  const [specialistStatusNotes, setSpecialistStatusNotes] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [idCardPhotoUrl, setIdCardPhotoUrl] = useState('');
  const [email, setEmail] = useState('');
  const [boundDeviceId, setBoundDeviceId] = useState('');
  const [accountUsername, setAccountUsername] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountRole, setAccountRole] = useState<InternalUserRole>('أخصائي');
  const [customValues, setCustomValues] = useState<Record<string, string>>({});

  const centerMap = useMemo(() => new Map(centers.map((c) => [c.id, c.name])), [centers]);

  // Strict Branch/Privacy Scoping (Observer reads all 4 branches read-only)
  const scopedStaff = useMemo(() => {
    if (isObserver || isSupervisor) return staff;
    if (isDirector && currentUser.centerId) {
      return staff.filter((s) => s.centerId === currentUser.centerId);
    }
    return staff.filter(
      (s) =>
        s.name === currentUser.name ||
        (currentUser.phone && s.phone === currentUser.phone)
    );
  }, [staff, isObserver, isSupervisor, isDirector, currentUser]);

  const filteredStaff = useMemo(() => {
    return scopedStaff.filter((s) => {
      if (filterCenter !== 'all' && s.centerId !== filterCenter) return false;
      if (filterRole !== 'all' && s.hierarchy !== filterRole && s.jobTitle !== filterRole)
        return false;
      if (smartFilter === 'active' && (s.status || 'نشط') !== 'نشط') return false;
      if (smartFilter === 'leave' && s.status !== 'إجازة') return false;
      if (
        filterSpecialistStatus !== 'all' &&
        resolveStaffSpecialistStatus(s, specialistStatuses).status !== filterSpecialistStatus
      ) {
        return false;
      }

      const term = searchTerm.trim().toLowerCase();
      if (!term) return true;
      return (
        s.name.toLowerCase().includes(term) ||
        s.phone.includes(term) ||
        (s.nationalId || '').includes(term) ||
        (s.city || '').toLowerCase().includes(term) ||
        (s.jobTitle || '').toLowerCase().includes(term) ||
        s.spec.toLowerCase().includes(term) ||
        s.hierarchy.toLowerCase().includes(term)
      );
    });
  }, [scopedStaff, filterCenter, filterRole, filterSpecialistStatus, specialistStatuses, smartFilter, searchTerm]);

  const mapJobTitleToHierarchy = (jt: string): string => {
    if (jt.includes('مدير عام') || jt.includes('مشرف')) return 'مدير عام';
    if (jt.includes('مدير')) return 'مدير المركز';
    if (jt.includes('عامل')) return 'خدمات معاونة';
    return 'أخصائي';
  };

  // Dynamic National ID Auto-Parser
  const handleNationalIdChange = (rawVal: string) => {
    setNationalId(rawVal);
    const parsed = parseEgyptianNationalId(rawVal);
    if (parsed.isValidPrefix) {
      setBirthDate(parsed.birthDate);
    }
    if (parsed.governorate) {
      setGovernorate(parsed.governorate);
    }
  };

  const formLiveAge = calculateAgeFromBirthDate(birthDate);

  const handleUploadImage = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void,
    kind: 'avatar' | 'id_card' = 'avatar'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previousUrl = kind === 'avatar' ? photoUrl : idCardPhotoUrl;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressDataUrlImage(reader.result, 500, 0.72);
        const uploadedUrl = await uploadStaffImageToStorage(
          editingStaffId || Date.now(),
          kind,
          compressed,
          previousUrl
        );
        setter(uploadedUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  // Multi-Select Handlers
  const toggleSelectOne = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedStaffIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedStaffIds.size === filteredStaff.length && filteredStaff.length > 0) {
      setSelectedStaffIds(new Set());
    } else {
      setSelectedStaffIds(new Set(filteredStaff.map((s) => s.id)));
    }
  };

  const clearSelection = () => setSelectedStaffIds(new Set());

  const handleBatchDelete = () => {
    if (selectedStaffIds.size === 0) return;
    const idsToDelete = Array.from(selectedStaffIds);
    setConfirmDialog({
      title: 'تأكيد أرشفة الموظفين المحددين',
      message: `سيتم أرشفة (${idsToDelete.length}) موظف محدد وإخفاؤهم من القوائم النشطة مع حفظ سجل الأرشفة وإمكانية الاستعادة من مركز النسخ.`,
      onConfirm: () => {
        idsToDelete.forEach((id) => onDeleteStaff(id));
        clearSelection();
        onShowToast?.(`تمت أرشفة ${idsToDelete.length} موظف بنجاح`, 'info');
        setConfirmDialog(null);
      },
    });
  };

  const handleExecuteBatchReassign = () => {
    if (selectedStaffIds.size === 0) return;
    const centerName = centerMap.get(targetBatchCenterId) || targetBatchCenterId;
    selectedStaffIds.forEach((id) => {
      onEditStaff(id, { centerId: targetBatchCenterId });
    });
    setIsBatchReassignOpen(false);
    clearSelection();
    onShowToast?.(
      `تم نقل (${selectedStaffIds.size}) موظف إلى (${centerName}) بنجاح!`,
      'success'
    );
  };

  const handleExecuteBatchRole = () => {
    if (selectedStaffIds.size === 0) return;
    const mappedHierarchy = mapJobTitleToHierarchy(targetBatchJobTitle);
    selectedStaffIds.forEach((id) => {
      onEditStaff(id, { jobTitle: targetBatchJobTitle, hierarchy: mappedHierarchy });
    });
    setIsBatchRoleOpen(false);
    clearSelection();
    onShowToast?.(
      `تم تحديث الوظيفة لـ (${selectedStaffIds.size}) موظف إلى (${targetBatchJobTitle}) بنجاح!`,
      'success'
    );
  };

  const handleExportSelected = () => {
    const selectedList = staff.filter((s) => selectedStaffIds.has(s.id));
    if (selectedList.length === 0) return;
    exportStaffRoster(selectedList, centers, attendance, true, undefined, hideSalaries);
    onShowToast?.(`تم تصدير كشف Excel (.xlsx) لـ (${selectedList.length}) موظف محدد`, 'success');
  };

  // Full Report Preview Modal Trigger [طباعة تقرير كامل بالبيانات]
  const handleOpenFullDataReportPreview = (customList?: Staff[]) => {
    const listToReport =
      customList ||
      (selectedStaffIds.size > 0
        ? filteredStaff.filter((s) => selectedStaffIds.has(s.id))
        : filteredStaff);

    const rows = listToReport.map((s) => {
      const sAtt = attendance.filter((a) => a.name === s.name || a.staffId === s.id);
      const presentCount = new Set(sAtt.filter((a) => a.type === 'حضور').map((a) => a.date)).size;
      const delayMins = sAtt.reduce((acc, a) => acc + (a.delay || 0), 0);
      const absCount = permissions.filter(
        (p) =>
          (p.staffName === s.name || p.staffId === s.id) &&
          p.status === 'مقبول' &&
          p.type !== 'استئذان ساعات'
      ).length;
      const rawNid = s.nationalIdEncrypted ? decryptNationalId(s.nationalIdEncrypted) : s.nationalId;
      const dob =
        s.birthDate ||
        (rawNid && !rawNid.includes('•') ? parseEgyptianNationalId(rawNid).birthDate : '');
      const age = calculateAgeFromBirthDate(dob);

      return [
        s.name,
        'محجوب للخصوصية 🔒',
        age !== null ? age : '-',
        s.city || '-',
        s.qualification || s.customValues?.['المؤهل الدراسي'] || '-',
        s.jobTitle || s.hierarchy,
        centerMap.get(s.centerId) || s.centerId,
        s.hireDate || '-',
        presentCount,
        absCount,
        `${delayMins} د`,
      ];
    });

    const scopeText =
      selectedStaffIds.size > 0
        ? `تحديد مخصص (${listToReport.length} موظف)`
        : filterCenter !== 'all'
        ? centerMap.get(filterCenter) || filterCenter
        : isDirector
        ? centerMap.get(currentUser.centerId || '') || 'الفرع الحالي'
        : 'جميع فروع kadroooon - مراكز تأهيل البحيرة';

    setPreviewPayload({
      title: 'تقرير كامل ببيانات وسجلات العاملين — kadroooon',
      scopeLabel: scopeText,
      periodLabel: `حتى تاريخ ${new Date().toISOString().slice(0, 10)}`,
      filenamePrefix: 'تقرير_kadroooon_العاملين',
      summaryStats: [
        { label: 'عدد الموظفين بالتقرير', value: listToReport.length },
        {
          label: 'النشطين',
          value: listToReport.filter((s) => (s.status || 'نشط') === 'نشط').length,
        },
        {
          label: 'في إجازة',
          value: listToReport.filter((s) => s.status === 'إجازة').length,
        },
        { label: 'الفروع المشمولة', value: new Set(listToReport.map((s) => s.centerId)).size },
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
      rows,
    });
  };

  const openCreateModal = () => {
    setEditingStaffId(null);
    setName('');
    setPhone('');
    setWhatsapp('');
    setJobTitle(FIXED_JOB_TITLES[2]);
    setSpec('أخصائي تخاطب وتأهيل لغوي');
    setCenterId(currentUser.centerId || centers[0]?.id || 'ABADEYA-005');
    setNationalId('');
    setBankAccountNumber('');
    setBirthDate('');
    setGovernorate('البحيرة');
    setCity('');
    setAddress('');
    setQualification('');
    setExperience('');
    setCertificates('');
    setHireDate(new Date().toISOString().slice(0, 10));
    setStatus('نشط');
    setSpecialistStatus('حالي نشط');
    setSpecialistStatusNotes('');
    setPhotoUrl('');
    setIdCardPhotoUrl('');
    setEmail('');
    setBoundDeviceId('');
    setAccountUsername('');
    setAccountPassword('');
    setAccountRole('أخصائي');
    setCustomValues({});
    setIsModalOpen(true);
  };

  const openEditModal = (s: Staff, e: React.MouseEvent) => {
    e.stopPropagation();
    const rawNid = s.nationalIdEncrypted ? decryptNationalId(s.nationalIdEncrypted) : s.nationalId;
    const parsedNid =
      rawNid && !rawNid.includes('•') ? parseEgyptianNationalId(rawNid) : null;
    setEditingStaffId(s.id);
    setName(s.name);
    setPhone(s.phone);
    setWhatsapp(s.whatsapp || s.phone);
    setEmail(s.email || buildDefaultEmployeeEmail(s.phone, s.id));
    setJobTitle(s.jobTitle || FIXED_JOB_TITLES[2]);
    setSpec(s.spec);
    setCenterId(s.centerId);
    setNationalId(maskNationalId(s.nationalId, s.nationalIdEncrypted));
    setBankAccountNumber(s.bankAccountNumber || '');
    setBirthDate(s.birthDate || parsedNid?.birthDate || '');
    setGovernorate(s.governorate || parsedNid?.governorate || 'البحيرة');
    setCity(s.city || '');
    setAddress(s.address || '');
    setQualification(s.qualification || s.customValues?.['المؤهل الدراسي'] || '');
    setExperience(s.experience || '');
    setCertificates(s.certificates || '');
    setHireDate(s.hireDate || '');
    setStatus(s.status || 'نشط');
    const resolvedSpec = resolveStaffSpecialistStatus(s, specialistStatuses);
    setSpecialistStatus(resolvedSpec.status);
    setSpecialistStatusNotes(resolvedSpec.notes || '');
    setPhotoUrl(s.photoUrl || '');
    setIdCardPhotoUrl(s.idCardPhotoUrl || '');
    setBoundDeviceId(s.boundDeviceId || '');
    setAccountUsername(s.username || buildDefaultInternalUsername(s.name, s.phone, s.id));
    setAccountPassword('');
    setAccountRole(mapStaffHierarchyToInternalRole(s.hierarchy, s.jobTitle));
    setCustomValues(s.customValues || {});
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const existingStaff =
      editingStaffId !== null ? staff.find((st) => st.id === editingStaffId) : undefined;
    const normalizedNid = normalizeStaffNationalId(
      nationalId.trim(),
      existingStaff?.nationalIdEncrypted,
      existingStaff?.nationalIdLast4
    );

    const mappedHierarchy = mapJobTitleToHierarchy(jobTitle);
    const resolvedEmail = email.trim().toLowerCase() || buildDefaultEmployeeEmail(phone.trim(), existingStaff?.id);
    const resolvedUsername = normalizeInternalUsername(
      accountUsername.trim() || existingStaff?.username || buildDefaultInternalUsername(name.trim(), phone.trim(), existingStaff?.id)
    );
    const rawPassToHash =
      accountPassword.trim() ||
      (!existingStaff?.passwordHash ? (phone.trim() || '123456') : '');
    const passwordHash = rawPassToHash
      ? await hashInternalPassword(rawPassToHash)
      : existingStaff?.passwordHash;

    const payload: Omit<Staff, 'id'> = {
      name: name.trim(),
      phone: phone.trim(),
      whatsapp: (whatsapp || phone).trim(),
      email: resolvedEmail,
      username: resolvedUsername,
      ...(passwordHash ? { passwordHash } : {}),
      ...(existingStaff?.warnings ? { warnings: existingStaff.warnings } : {}),
      hierarchy: mappedHierarchy,
      jobTitle,
      spec: spec.trim() || jobTitle,
      centerId,
      ...normalizedNid,
      bankAccountNumber: bankAccountNumber.trim() || undefined,
      birthDate: birthDate.trim(),
      governorate: governorate.trim() || 'البحيرة',
      city: city.trim(),
      address: address.trim(),
      qualification: qualification.trim(),
      experience: experience.trim(),
      certificates: certificates.trim(),
      hireDate,
      status,
      specialistStatus,
      specialistStatusCode: getSpecialistStatusCode(specialistStatus),
      specialistStatusUpdatedAt: new Date().toISOString(),
      specialistStatusNotes: specialistStatusNotes.trim(),
      photoUrl: photoUrl || undefined,
      idCardPhotoUrl: idCardPhotoUrl || undefined,
      boundDeviceId: boundDeviceId.trim() || undefined,
      customValues,
    };

    if (editingStaffId !== null) {
      onEditStaff(editingStaffId, payload);
      if (onSaveInternalUser && passwordHash && existingStaff) {
        const targetRole = accountRole || mapStaffHierarchyToInternalRole(mappedHierarchy, jobTitle);
        await Promise.resolve(
          onSaveInternalUser({
            id: `usr_${existingStaff.id}`,
            name: name.trim(),
            username: resolvedUsername,
            passwordHash,
            role: targetRole,
            centerId,
            phone: phone.trim(),
            staffId: existingStaff.id,
            ...(boundDeviceId.trim() ? { boundDeviceId: boundDeviceId.trim() } : {}),
            isActive: status !== 'موقوف' && !existingStaff.isArchived,
            createdAt: new Date().toISOString(),
          })
        ).catch(() => {});
      }
    } else {
      await Promise.resolve(onAddStaff(payload, accountRole));
    }

    setIsModalOpen(false);
  };

  const handleExportWithAttendance = () => {
    exportStaffRoster(
      scopedStaff,
      centers,
      attendance,
      true,
      filterCenter !== 'all' ? filterCenter : undefined,
      hideSalaries
    );
    setIsExportMenuOpen(false);
    onShowToast?.('تم تصدير بيان العاملين شاملاً الحضور والانصراف بصيغة Excel (.xlsx)!', 'success');
  };

  const handleExportRosterOnly = () => {
    exportStaffRoster(
      scopedStaff,
      centers,
      attendance,
      false,
      filterCenter !== 'all' ? filterCenter : undefined,
      hideSalaries
    );
    setIsExportMenuOpen(false);
    onShowToast?.('تم تصدير كشف الكادر التأهيلي الأساسي بصيغة Excel (.xlsx)!', 'success');
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Top Header Card */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 md:p-6 shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-theme-accent" />
            <h2 className="text-xl md:text-2xl font-black text-theme-primary">
              {isObserver
                ? 'عرض كادر الفروع الـ 4 (متابعة وقراءة فقط) — kadroooon'
                : isSpecialistOrWorker
                ? 'ملفي التأهيلي الشخصي — kadroooon - مراكز تأهيل البحيرة'
                : isDirector
                ? `كادر ${centerMap.get(currentUser.centerId || '') || 'الفرع'}`
                : 'إدارة الكادر التأهيلي الشامل — kadroooon - مراكز تأهيل البحيرة'}
            </h2>
          </div>
          <p className="text-xs text-theme-secondary mt-1">
            {isSpecialistOrWorker
              ? 'بياناتك الشخصية وسجلات حضورك محمية ومقتصرة عليك تماماً'
              : 'الملف الكامل للموظف، استخراج تاريخ الميلاد والسن تلقائياً من الرقم القومي، والتصدير والطباعة'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-stretch md:self-auto">
          {/* Mandatory Full Data Report Print Preview Button */}
          <button
            onClick={() => handleOpenFullDataReportPreview()}
            className="bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/40 text-xs font-black px-3.5 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer shadow"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة تقرير كامل بالبيانات</span>
          </button>

          {canManage && (
            <>
              <div className="relative">
                <button
                  onClick={() => setIsExportMenuOpen((prev) => !prev)}
                  className="bg-emerald-600/15 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 text-xs font-black px-3.5 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer shadow"
                >
                  <Download className="w-4 h-4" />
                  <span>تصدير إكسيل</span>
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>

                {isExportMenuOpen && (
                  <div className="absolute left-0 mt-2 w-64 bg-theme-card border border-theme-main rounded-2xl shadow-2xl p-2 z-30 space-y-1 text-xs text-right">
                    <button
                      onClick={() => {
                        setIsExportMenuOpen(false);
                        setIsAdvancedExportOpen(true);
                      }}
                      className="w-full text-right px-3 py-2 rounded-xl bg-theme-accent-light text-theme-accent font-black hover:opacity-90 flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-theme-accent" />
                        <span>تصدير متقدم (اختيار الأعمدة)</span>
                      </div>
                    </button>
                    <button
                      onClick={handleExportWithAttendance}
                      className="w-full text-right px-3 py-2 rounded-xl hover:bg-theme-sub text-theme-primary font-bold flex items-center justify-between cursor-pointer"
                    >
                      <span>كشف شامل (حضور + بيانات)</span>
                      <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    </button>
                    <button
                      onClick={handleExportRosterOnly}
                      className="w-full text-right px-3 py-2 rounded-xl hover:bg-theme-sub text-theme-secondary font-bold flex items-center justify-between cursor-pointer"
                    >
                      <span>كشف الكادر فقط (بدون حركات)</span>
                      <Download className="w-4 h-4 text-theme-muted" />
                    </button>
                  </div>
                )}
              </div>

              {onImportStaff && isSupervisor && (
                <button
                  onClick={() => setIsImportModalOpen(true)}
                  className="bg-theme-sub hover:bg-theme-main text-theme-primary border border-theme-main text-xs font-black px-3.5 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer"
                  title="استيراد كادر من إكسيل / CSV"
                >
                  <UploadCloud className="w-4 h-4 text-theme-accent" />
                  <span className="hidden sm:inline">استيراد</span>
                </button>
              )}

              <button
                onClick={openCreateModal}
                className="liquid-btn bg-theme-accent hover:opacity-90 text-theme-accent-contrast font-black text-xs px-4 py-2.5 rounded-xl transition shadow-lg flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>+ إضافة موظف</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Instant Smart In-Page Filter Pills: الكل · حسب الفرع · حسب الوظيفة · النشط · الإجازة */}
      {canManage && (
        <div className="bg-theme-card border border-theme-main rounded-2xl p-2.5 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: 'الكل' },
                { id: 'branch', label: 'حسب الفرع' },
                { id: 'role', label: 'حسب الوظيفة' },
                { id: 'active', label: 'النشط' },
                { id: 'leave', label: 'الإجازة' },
              ].map((pill) => {
                const active = smartFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    onClick={() => {
                      setSmartFilter(pill.id as SmartStaffFilter);
                      if (pill.id === 'all') {
                        if (isSupervisor) setFilterCenter('all');
                        setFilterRole('all');
                        setFilterSpecialistStatus('all');
                      }
                    }}
                    className={`liquid-btn px-3.5 py-1.5 rounded-xl font-black transition border cursor-pointer ${
                      active
                        ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow'
                        : 'bg-theme-sub text-theme-secondary hover:text-theme-primary border-theme-main'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {smartFilter === 'branch' && (isSupervisor || isObserver) && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-theme-main">
              <button
                type="button"
                onClick={() => setFilterCenter('all')}
                className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                  filterCenter === 'all'
                    ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent'
                    : 'bg-theme-sub text-theme-secondary border-theme-main'
                }`}
              >
                كل الفروع
              </button>
              {centers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFilterCenter(c.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                    filterCenter === c.id
                      ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent'
                      : 'bg-theme-sub text-theme-secondary border-theme-main'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}

          {smartFilter === 'role' && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-theme-main">
              <button
                type="button"
                onClick={() => setFilterRole('all')}
                className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                  filterRole === 'all'
                    ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent'
                    : 'bg-theme-sub text-theme-secondary border-theme-main'
                }`}
              >
                كل الوظائف
              </button>
              {FIXED_JOB_TITLES.map((jt) => (
                <button
                  key={jt}
                  type="button"
                  onClick={() => setFilterRole(jt)}
                  className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                    filterRole === jt
                      ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent'
                      : 'bg-theme-sub text-theme-secondary border-theme-main'
                  }`}
                >
                  {jt}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Specialist 4 Program Statuses Panel (حالي نشط | منقطع | انتظار | أنهى برامجه) */}
      {(canManage || isObserver) && (
        <div className="bg-theme-card border border-theme-main rounded-2xl p-3.5 shadow-sm">
          <SpecialistStatusFilterPanel
            staff={scopedStaff}
            centers={centers}
            sessions={sessions}
            specialistStatuses={specialistStatuses}
            selectedStatusFilter={filterSpecialistStatus}
            onSelectStatusFilter={setFilterSpecialistStatus}
            canEdit={canManage}
            onUpdateSpecialistStatus={onUpdateSpecialistStatus}
            onOpenStaffProfile={onOpenStaffProfile}
          />
        </div>
      )}

      {/* Smart Batch Toolbar */}
      {canManage && selectedStaffIds.size > 0 && (
        <div className="bg-theme-accent-light border border-theme-accent/40 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-md transition-all">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-theme-accent text-[#0A1020] font-black text-xs flex items-center justify-center">
              {selectedStaffIds.size}
            </span>
            <span className="text-xs font-black text-theme-accent">
              تم تحديد ({selectedStaffIds.size}) موظف:
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleOpenFullDataReportPreview()}
              className="bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/40 px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>معاينة وتقرير المحدد</span>
            </button>

            {isSupervisor && (
              <button
                onClick={() => setIsBatchReassignOpen(true)}
                className="bg-theme-card hover:bg-theme-sub text-theme-primary border border-theme-main px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <Building className="w-3.5 h-3.5 text-theme-accent" />
                <span>نقل لفرع آخر</span>
              </button>
            )}

            <button
              onClick={() => setIsBatchRoleOpen(true)}
              className="bg-theme-card hover:bg-theme-sub text-theme-primary border border-theme-main px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Briefcase className="w-3.5 h-3.5 text-theme-accent" />
              <span>تغيير الوظيفة</span>
            </button>

            <button
              onClick={handleExportSelected}
              className="bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/40 px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير Excel المحدد</span>
            </button>

            <button
              onClick={handleBatchDelete}
              className="bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/40 px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف المحدد</span>
            </button>

            <button
              onClick={clearSelection}
              className="p-1.5 text-theme-muted hover:text-theme-primary transition cursor-pointer"
              title="إلغاء التحديد"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      {canManage && (
        <div className="flex flex-wrap gap-2.5 items-center bg-theme-sub p-3 rounded-2xl border border-theme-main text-xs">
          <button
            onClick={toggleSelectAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-theme-card border border-theme-main font-bold text-xs text-theme-primary cursor-pointer hover:border-theme-accent/40"
          >
            {selectedStaffIds.size === filteredStaff.length && filteredStaff.length > 0 ? (
              <CheckSquare className="w-4 h-4 text-theme-accent" />
            ) : (
              <Square className="w-4 h-4 text-theme-muted" />
            )}
            <span className="hidden sm:inline">تحديد الكل</span>
          </button>

          <div className="flex-1 min-w-[180px] relative">
            <Search className="w-4 h-4 text-theme-muted absolute right-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالاسم، الرقم القومي، المدينة، الوظيفة، أو الهاتف..."
              className="w-full bg-theme-card text-theme-primary pr-9 pl-3 py-2 rounded-xl border border-theme-main text-xs focus:outline-none focus:border-theme-accent"
            />
          </div>

          {(isSupervisor || isObserver) && (
            <select
              value={filterCenter}
              onChange={(e) => setFilterCenter(e.target.value)}
              className="bg-theme-card text-theme-primary font-bold text-xs px-3 py-2 rounded-xl border border-theme-main"
            >
              <option value="all">كل الفروع الـ 4</option>
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="bg-theme-card text-theme-primary font-bold text-xs px-3 py-2 rounded-xl border border-theme-main"
          >
            <option value="all">كل الوظائف</option>
            <option value="مدير عام">مدير عام</option>
            {FIXED_JOB_TITLES.map((jt) => (
              <option key={jt} value={jt}>
                {jt}
              </option>
            ))}
          </select>

          <select
            value={filterSpecialistStatus}
            onChange={(e) =>
              setFilterSpecialistStatus(e.target.value as 'all' | SpecialistStatusValue)
            }
            className="bg-theme-card text-theme-primary font-bold text-xs px-3 py-2 rounded-xl border border-theme-main"
          >
            <option value="all">كل حالات الأخصائي (الـ 4)</option>
            {SPECIALIST_STATUS_VALUES.map((val) => {
              const m = getSpecialistStatusMeta(val);
              return (
                <option key={val} value={val}>
                  {val} ({m.code})
                </option>
              );
            })}
          </select>

          <span className="text-[11px] text-theme-secondary font-bold mr-auto">
            العدد: {filteredStaff.length} فرد (صفحة {Math.min(currentPage, Math.max(1, Math.ceil(filteredStaff.length / STAFF_PAGE_SIZE)))} / {Math.max(1, Math.ceil(filteredStaff.length / STAFF_PAGE_SIZE))})
          </span>
          {onManualRefreshCloud && (
            <button
              type="button"
              onClick={onManualRefreshCloud}
              className="px-3 py-1.5 rounded-xl bg-theme-card border border-theme-main text-theme-accent font-black text-[11px] hover:border-theme-accent cursor-pointer"
            >
              تحديث يدوي ↻
            </button>
          )}
        </div>
      )}

      {/* Staff Cards (Paginated 20 per page for Spark Plan Efficiency) */}
      <div className="space-y-3">
        {filteredStaff.length === 0 ? (
          <div className="bg-theme-card border-2 border-dashed border-theme-main rounded-3xl p-10 text-center space-y-3">
            <Users className="w-10 h-10 text-theme-accent mx-auto opacity-80" />
            {staff.length === 0 ? (
              <>
                <h3 className="text-base font-black text-theme-primary">لا توجد بيانات بعد — أضف أول موظف</h3>
                <p className="text-xs text-theme-secondary max-w-md mx-auto">
                  لا يوجد موظفون مسجلون في Firestore حتى الآن. أضف أول موظف أو استورد الكشف الرسمي لحفظهم سحابياً.
                </p>
                {canManage && (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="liquid-btn bg-theme-accent text-theme-accent-contrast font-black text-xs px-5 py-2.5 rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-lg"
                  >
                    <Plus className="w-4 h-4" />
                    <span>أضف أول موظف</span>
                  </button>
                )}
              </>
            ) : (
              <p className="text-xs text-theme-muted font-bold">لا توجد سجلات تطابق البحث أو الفلتر المحدد.</p>
            )}
          </div>
        ) : (
          filteredStaff
            .slice(
              (Math.min(currentPage, Math.max(1, Math.ceil(filteredStaff.length / STAFF_PAGE_SIZE))) - 1) * STAFF_PAGE_SIZE,
              Math.min(currentPage, Math.max(1, Math.ceil(filteredStaff.length / STAFF_PAGE_SIZE))) * STAFF_PAGE_SIZE
            )
            .map((s) => {
            const centerName = centerMap.get(s.centerId) || s.centerId;
            const isSelected = selectedStaffIds.has(s.id);
            const rawNid = s.nationalIdEncrypted
              ? decryptNationalId(s.nationalIdEncrypted)
              : s.nationalId;
            const dob =
              s.birthDate ||
              (rawNid && !rawNid.includes('•') ? parseEgyptianNationalId(rawNid).birthDate : '');
            const liveAge = calculateAgeFromBirthDate(dob);

            return (
              <div
                key={s.id}
                onClick={() => onOpenStaffProfile(s.id)}
                onTouchStart={(e) => handleCardTouchStart(s, e)}
                onTouchMove={handleCardTouchMove}
                onTouchEnd={(e) => handleCardTouchEnd(s, e)}
                className={`bg-theme-card border rounded-2xl p-4 shadow-sm transition cursor-pointer flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 group relative overflow-hidden ${
                  swipeFeedback?.id === s.id
                    ? swipeFeedback.dir === 'right'
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-blue-500 bg-blue-500/10'
                    : isSelected
                    ? 'border-theme-accent bg-theme-accent-light/30 shadow-md'
                    : 'border-theme-main hover:border-theme-accent/60'
                }`}
              >
                <div className="flex items-start gap-3 w-full sm:w-auto">
                  {canManage && (
                    <button
                      onClick={(e) => toggleSelectOne(s.id, e)}
                      className="mt-1 text-theme-muted hover:text-theme-accent cursor-pointer shrink-0"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-theme-accent" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  )}

                  {s.photoUrl && (
                    <img
                      src={s.photoUrl}
                      alt={s.name}
                      className="w-11 h-11 rounded-xl object-cover border border-theme-accent/40 shrink-0"
                    />
                  )}

                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black text-theme-accent bg-theme-accent-light px-2 py-0.5 rounded-lg border border-theme-accent/30">
                        {s.code || `#${2000 + s.id}`}
                      </span>
                      <span className="font-extrabold text-theme-primary text-sm group-hover:text-theme-accent transition">
                        {s.name}
                      </span>
                      <HierarchyBadge hierarchy={s.jobTitle || s.hierarchy} />
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          s.status === 'موقوف'
                            ? 'bg-rose-500/20 text-rose-300'
                            : s.status === 'إجازة'
                            ? 'bg-blue-500/20 text-blue-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {s.status || 'نشط'}
                      </span>
                      {liveAge !== null && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-theme-sub text-theme-secondary border border-theme-main">
                          السن: {liveAge} سنة
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-theme-secondary mt-1">{s.spec}</p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-theme-muted mt-1.5">
                      <span>🏢 {centerName}</span>
                      {s.city && (
                        <span>
                          📍 {s.city} ({s.governorate || 'البحيرة'})
                        </span>
                      )}
                      {s.qualification && <span>🎓 {s.qualification}</span>}
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-mono" dir="ltr">
                          📞 {revealedPhoneIds.has(s.id) ? s.phone : maskPhone(s.phone)}
                        </span>
                        {canRevealStaffPii(currentUser, s.centerId) && !revealedPhoneIds.has(s.id) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRevealedPhoneIds((prev) => new Set(prev).add(s.id));
                              recordPiiRevealAudit({
                                staffId: s.id,
                                staffName: s.name,
                                centerId: s.centerId,
                                fieldType: 'phone',
                                currentUser,
                              });
                              onAuditPiiReveal?.();
                            }}
                            className="px-1.5 py-0.5 rounded bg-theme-accent-light border border-theme-accent/40 text-theme-accent text-[10px] font-bold hover:opacity-85 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-2.5 h-2.5" />
                            <span>عرض الرقم كاملا</span>
                          </button>
                        )}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded bg-teal-500/15 text-teal-400 border border-teal-500/30 flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" />
                        <span>GPS + QR</span>
                      </span>
                      {(() => {
                        const statusVal = s.testStatus || 'لم يعمل تيست';
                        const badgeClass =
                          statusVal === 'جاهز للعمل'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            : statusVal === 'عمل تيست'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/35';
                        return (
                          <span className={`px-2 py-0.5 rounded border ${badgeClass}`}>
                            {statusVal === 'جاهز للعمل' ? 'جاهز للعمل ✅' : statusVal}
                          </span>
                        );
                      })()}
                      {(() => {
                        const resolvedSpec = resolveStaffSpecialistStatus(s, specialistStatuses);
                        return (
                          <span
                            className={`px-2 py-0.5 rounded border flex items-center gap-1 ${resolvedSpec.meta.badgeClasses}`}
                            title={resolvedSpec.meta.description}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${resolvedSpec.meta.dotColorClass}`}
                            />
                            <span>
                              {resolvedSpec.status} ({resolvedSpec.code})
                            </span>
                          </span>
                        );
                      })()}
                      {s.hireDate && (
                        <span className="px-2 py-0.5 rounded bg-theme-sub text-theme-secondary border border-theme-main">
                          تعيين: {s.hireDate}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-center gap-2 self-end sm:self-auto shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {canManage && s.boundDeviceId && (
                    <button
                      onClick={() => onUnlinkDevice(s.id)}
                      className="p-2 bg-theme-sub hover:bg-rose-500/20 text-rose-500 hover:text-rose-400 border border-theme-main rounded-xl transition text-xs font-bold flex items-center gap-1 cursor-pointer"
                      title="فك ربط الجهاز"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    onClick={() => handleOpenFullDataReportPreview([s])}
                    className="p-2 bg-indigo-500/15 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl transition text-xs font-bold flex items-center gap-1 cursor-pointer"
                    title="طباعة تقرير كامل للموظف"
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onOpenStaffProfile(s.id)}
                    className="p-2 bg-theme-accent-light text-theme-accent hover:bg-theme-accent hover:text-white rounded-xl transition text-xs font-bold flex items-center gap-1 border border-theme-accent/30 cursor-pointer"
                    title="عرض الملف الكامل"
                  >
                    <span>الملف</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>

                  {canManage && (
                    <>
                      <button
                        onClick={(e) => openEditModal(s, e)}
                        className="p-2 bg-theme-sub hover:opacity-85 text-theme-primary border border-theme-main rounded-xl transition cursor-pointer"
                        title="تعديل بيانات الموظف"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDialog({
                            title: 'تأكيد أرشفة الموظف',
                            message: `سيتم أرشفة (${s.name}) وإخفاؤه من القوائم النشطة مع حفظ سجل الأرشفة وإمكانية استعادته من مركز توليد النسخ.`,
                            onConfirm: () => {
                              onDeleteStaff(s.id);
                              onShowToast?.(`تمت أرشفة "${s.name}" بنجاح.`, 'info');
                              setConfirmDialog(null);
                            },
                          });
                        }}
                        className="p-2 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white border border-rose-500/30 rounded-xl transition cursor-pointer"
                        title="أرشفة الموظف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 20-per-page Staff Pagination Controls */}
      {filteredStaff.length > STAFF_PAGE_SIZE && (() => {
        const totalPages = Math.max(1, Math.ceil(filteredStaff.length / STAFF_PAGE_SIZE));
        const safePage = Math.min(currentPage, totalPages);
        const startNum = (safePage - 1) * STAFF_PAGE_SIZE + 1;
        const endNum = Math.min(filteredStaff.length, safePage * STAFF_PAGE_SIZE);
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-theme-card border border-theme-main rounded-2xl p-3 text-xs">
            <span className="text-theme-secondary font-bold">
              عرض {startNum} - {endNum} من أصل {filteredStaff.length} موظف (20 لكل صفحة)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-xl bg-theme-sub border border-theme-main text-theme-primary font-bold disabled:opacity-40 cursor-pointer"
              >
                السابق
              </button>
              <span className="px-3 py-1.5 rounded-xl bg-theme-accent-light text-theme-accent font-black">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-xl bg-theme-sub border border-theme-main text-theme-primary font-bold disabled:opacity-40 cursor-pointer"
              >
                التالي
              </button>
            </div>
          </div>
        );
      })()}

      {/* In-App Confirmation Modal (Replaces window.confirm cleanly) */}
      {confirmDialog && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
          <div className="bg-theme-card border border-rose-500/50 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="font-black text-base text-theme-primary">{confirmDialog.title}</h3>
            </div>
            <p className="text-xs text-theme-secondary leading-relaxed">{confirmDialog.message}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {onExportFullBackupBeforeDelete && (
                <button
                  type="button"
                  onClick={onExportFullBackupBeforeDelete}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ نسخة قبل الحذف</span>
                </button>
              )}
              <div className="flex items-center gap-2 mr-auto">
                <button
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 py-2 rounded-xl bg-theme-sub text-theme-secondary text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  onClick={confirmDialog.onConfirm}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
                >
                  تأكيد الحذف
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Batch Reassign Center Modal */}
      {isBatchReassignOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-theme-card border border-theme-main rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 text-theme-primary">
            <div className="flex justify-between items-center border-b border-theme-main pb-3">
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5 text-theme-accent" />
                <h3 className="font-extrabold text-base text-theme-primary">
                  نقل الموظفين المحددين لفرع آخر
                </h3>
              </div>
              <button
                onClick={() => setIsBatchReassignOpen(false)}
                className="text-theme-muted hover:text-theme-primary font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-theme-secondary">
              سيتم نقل <strong className="text-theme-accent">{selectedStaffIds.size} موظف</strong> إلى الفرع المختار:
            </p>

            <select
              value={targetBatchCenterId}
              onChange={(e) => setTargetBatchCenterId(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-3 rounded-xl text-xs"
            >
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsBatchReassignOpen(false)}
                className="px-4 py-2 rounded-xl bg-theme-sub text-theme-secondary font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleExecuteBatchReassign}
                className="px-5 py-2 rounded-xl bg-theme-accent text-[#0A1020] font-black text-xs cursor-pointer"
              >
                تطبيق النقل الآن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Change Job Title Modal */}
      {isBatchRoleOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-theme-card border border-theme-main rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 text-theme-primary">
            <div className="flex justify-between items-center border-b border-theme-main pb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-theme-accent" />
                <h3 className="font-extrabold text-base text-theme-primary">
                  تحديث الوظيفة من القائمة المعتمدة
                </h3>
              </div>
              <button
                onClick={() => setIsBatchRoleOpen(false)}
                className="text-theme-muted hover:text-theme-primary font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <select
              value={targetBatchJobTitle}
              onChange={(e) => setTargetBatchJobTitle(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-3 rounded-xl text-xs"
            >
              {FIXED_JOB_TITLES.map((jt) => (
                <option key={jt} value={jt}>
                  {jt}
                </option>
              ))}
              {isSupervisor && <option value="مشرف عام">مشرف عام</option>}
            </select>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsBatchRoleOpen(false)}
                className="px-4 py-2 rounded-xl bg-theme-sub text-theme-secondary font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleExecuteBatchRole}
                className="px-5 py-2 rounded-xl bg-theme-accent text-[#0A1020] font-black text-xs cursor-pointer"
              >
                تطبيق الوظيفة الآن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Complete Add / Edit Employee Modal (90vh Swipeable Bottom Sheet on Mobile) */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mobile-bottom-sheet bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 text-theme-primary"
          >
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto" />
            <div className="flex justify-between items-center border-b border-theme-main pb-3">
              <h3 className="font-extrabold text-base text-theme-primary">
                {editingStaffId !== null ? 'تعديل الملف الكامل للموظف' : 'إضافة موظف جديد (الملف الكامل)'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-theme-muted hover:text-theme-primary font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الاسم بالكامل:</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="الاسم رباعي"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                    required
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    الرقم القومي (14 رقم — يستخرج السن والتاريخ تلقائياً):
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={14}
                    value={nationalId}
                    onChange={(e) => handleNationalIdChange(e.target.value)}
                    placeholder="290XXXXXXXXXXX"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl text-right font-mono"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    تاريخ الميلاد {formLiveAge !== null ? `(السن التلقائي: ${formLiveAge} سنة)` : ''}:
                  </label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">السن المحسوب تلقائياً:</label>
                  <div className="w-full bg-theme-sub/60 border border-theme-main text-theme-accent font-black p-2.5 rounded-xl">
                    {formLiveAge !== null ? `${formLiveAge} سنة (يتجدد تلقائياً سنوياً)` : 'أدخل الرقم القومي أو تاريخ الميلاد'}
                  </div>
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">المحافظة:</label>
                  <input
                    type="text"
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">المدينة / المركز:</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="مثال: دمنهور / إيتاي البارود / كوم حمادة / رشيد"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-theme-secondary font-bold block mb-1">العنوان التفصيلي:</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="القرية / الشارع / المركز"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">المؤهل الدراسي:</label>
                  <input
                    type="text"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="بكالوريوس / ليسانس / ماجستير..."
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    الوظيفة (اختيار من القائمة المعتمدة):
                  </label>
                  <select
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  >
                    {isSupervisor && <option value="مدير عام">مدير عام</option>}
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
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    placeholder="رقم الحساب البنكي أو IBAN"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl text-right font-mono"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الفرع:</label>
                  <select
                    value={centerId}
                    onChange={(e) => setCenterId(e.target.value)}
                    disabled={isDirector}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  >
                    {centers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">تاريخ التعيين:</label>
                  <input
                    type="date"
                    value={hireDate}
                    onChange={(e) => setHireDate(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الموبايل (كلمة المرور):</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010XXXXXXXX"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl text-right font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">واتساب:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="010XXXXXXXX"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl text-right font-mono"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الخبرة:</label>
                  <input
                    type="text"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    placeholder="عدد سنوات ومجال الخبرة"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">حالة الموظف:</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'نشط' | 'إجازة' | 'موقوف')}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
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
                    value={specialistStatus}
                    onChange={(e) =>
                      setSpecialistStatus(e.target.value as SpecialistStatusValue)
                    }
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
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
                    value={specialistStatusNotes}
                    onChange={(e) => setSpecialistStatusNotes(e.target.value)}
                    placeholder="تفاصيل الحالة أو سبب الانقطاع / الانتظار..."
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-theme-secondary font-bold block mb-1">الشهادات والدورات التدريبية:</label>
                  <input
                    type="text"
                    value={certificates}
                    onChange={(e) => setCertificates(e.target.value)}
                    placeholder="شهادات التخصص والدورات المعتمدة"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-theme-secondary font-bold block mb-1">التخصص التأهيلي / الوصف:</label>
                  <input
                    type="text"
                    value={spec}
                    onChange={(e) => setSpec(e.target.value)}
                    placeholder="الوصف الدقيق للعمل التأهيلي"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">
                    البريد الإلكتروني (بيانات ملف فقط — اختياري):
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={phone ? buildDefaultEmployeeEmail(phone) : 'name@kadroooon.app'}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl text-right font-mono"
                  />
                </div>

                {canManage && (
                  <>
                    <div>
                      <label className="text-theme-secondary font-bold block mb-1">
                        اسم المستخدم للدخول الداخلي (بواسطة المدير):
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={accountUsername}
                        onChange={(e) => setAccountUsername(e.target.value)}
                        placeholder={phone || 'username'}
                        className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl text-right font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-theme-secondary font-bold block mb-1">
                        كلمة مرور الحساب الداخلي (تُشفّر تلقائياً):
                      </label>
                      <input
                        type="password"
                        dir="ltr"
                        value={accountPassword}
                        onChange={(e) => setAccountPassword(e.target.value)}
                        placeholder={
                          editingStaffId !== null
                            ? 'اتركه فارغاً للإبقاء على كلمة المرور الحالية'
                            : 'كلمة المرور (افتراضياً رقم الموبايل)'
                        }
                        className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl text-right font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-theme-secondary font-bold block mb-1">
                        صلاحية الحساب في النظام:
                      </label>
                      <select
                        value={accountRole}
                        onChange={(e) => setAccountRole(e.target.value as InternalUserRole)}
                        className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                      >
                        <option value="مدير">مدير</option>
                        <option value="أخصائي">أخصائي</option>
                        <option value="إداري">إداري</option>
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">الصورة الشخصية (Firebase Storage):</label>
                  <label className="flex items-center gap-2 bg-theme-sub border border-theme-main p-2.5 rounded-xl cursor-pointer">
                    <Upload className="w-4 h-4 text-theme-accent shrink-0" />
                    <span>{photoUrl ? 'تم رفع الصورة ✓' : 'اختر صورة شخصية'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadImage(e, setPhotoUrl, 'avatar')}
                    />
                  </label>
                </div>

                <div>
                  <label className="text-theme-secondary font-bold block mb-1">صورة البطاقة الشخصية (Firebase Storage):</label>
                  <label className="flex items-center gap-2 bg-theme-sub border border-theme-main p-2.5 rounded-xl cursor-pointer">
                    <Upload className="w-4 h-4 text-theme-accent shrink-0" />
                    <span>{idCardPhotoUrl ? 'تم رفع البطاقة ✓' : 'اختر صورة البطاقة'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadImage(e, setIdCardPhotoUrl, 'id_card')}
                    />
                  </label>
                </div>
              </div>

              {customFields.map((cf) => (
                <div key={cf.id}>
                  <label className="text-theme-secondary font-bold block mb-1">{cf.name}:</label>
                  <input
                    type="text"
                    value={customValues[cf.name] || ''}
                    onChange={(e) =>
                      setCustomValues({ ...customValues, [cf.name]: e.target.value })
                    }
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
              ))}

              <div className="flex justify-end gap-2 pt-3 border-t border-theme-main">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="bg-theme-sub hover:bg-theme-main text-theme-secondary font-bold px-4 py-2 rounded-xl transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="liquid-btn bg-theme-accent hover:opacity-90 font-black px-5 py-2 rounded-xl transition shadow text-theme-accent-contrast cursor-pointer"
                >
                  {editingStaffId !== null ? 'حفظ التعديلات' : 'إضافة الموظف'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Advanced Export Modal */}
      {isAdvancedExportOpen && (
        <AdvancedExportModal
          isOpen={isAdvancedExportOpen}
          onClose={() => setIsAdvancedExportOpen(false)}
          staff={scopedStaff}
          centers={centers}
          attendance={attendance}
          customFields={customFields}
          hideSalaries={hideSalaries}
          onShowToast={onShowToast || (() => {})}
        />
      )}

      {/* Staff Import Modal */}
      {isImportModalOpen && onImportStaff && (
        <StaffImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          centers={centers}
          existingStaff={staff}
          onCommitImport={(importedStaff, importedAttendance, mode) => {
            onImportStaff(importedStaff, importedAttendance, mode);
            setIsImportModalOpen(false);
          }}
        />
      )}

      {/* Full Data Report Preview Modal */}
      <ReportPreviewModal
        isOpen={Boolean(previewPayload)}
        onClose={() => setPreviewPayload(null)}
        report={previewPayload}
        onShowToast={onShowToast}
      />

      {/* NEW ADDITION - لا تمسح القديم: Mobile Long-Press Context Quick-Action Bottom Sheet */}
      {longPressStaff && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setLongPressStaff(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mobile-bottom-sheet bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 w-full max-w-md shadow-2xl space-y-3 text-theme-primary"
          >
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto" />
            <div className="flex items-center justify-between border-b border-theme-main pb-3">
              <div>
                <h4 className="font-black text-base text-theme-primary">{longPressStaff.name}</h4>
                <p className="text-xs text-theme-secondary">
                  {longPressStaff.jobTitle || longPressStaff.hierarchy}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLongPressStaff(null)}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-theme-sub text-theme-muted cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  const id = longPressStaff.id;
                  setLongPressStaff(null);
                  onOpenStaffProfile(id);
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-theme-sub border border-theme-main font-black text-sm text-right cursor-pointer"
              >
                عرض الملف الكامل
              </button>

              {canManage && (
                <button
                  type="button"
                  onClick={(e) => {
                    const target = longPressStaff;
                    setLongPressStaff(null);
                    openEditModal(target, e);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-theme-sub border border-theme-main font-black text-sm text-right cursor-pointer"
                >
                  تعديل بيانات الموظف
                </button>
              )}

              {canManage && onSwipePunchStaff && (
                <button
                  type="button"
                  onClick={() => {
                    const target = longPressStaff;
                    setLongPressStaff(null);
                    onSwipePunchStaff(target, 'حضور');
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-emerald-600/15 border border-emerald-500/30 text-emerald-500 font-black text-sm text-right cursor-pointer"
                >
                  تسجيل حضور سريع الآن
                </button>
              )}

              {(canRevealStaffPii(currentUser, longPressStaff.centerId) ||
                longPressStaff.phone === currentUser.phone) &&
                longPressStaff.phone && (
                  <>
                    <a
                      href={`tel:${longPressStaff.phone}`}
                      onClick={() => setLongPressStaff(null)}
                      className="w-full min-h-[48px] px-4 rounded-2xl bg-blue-600/15 border border-blue-500/30 text-blue-500 font-black text-sm flex items-center"
                    >
                      اتصال مباشر
                    </a>
                    <a
                      href={`https://wa.me/${
                        longPressStaff.phone.replace(/\D/g, '').startsWith('0')
                          ? `2${longPressStaff.phone.replace(/\D/g, '')}`
                          : longPressStaff.phone.replace(/\D/g, '')
                      }`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setLongPressStaff(null)}
                      className="w-full min-h-[48px] px-4 rounded-2xl bg-emerald-600/15 border border-emerald-500/30 text-emerald-500 font-black text-sm flex items-center"
                    >
                      مراسلة واتساب
                    </a>
                  </>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
