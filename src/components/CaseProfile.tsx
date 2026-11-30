import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CaseAssessmentRecord,
  CaseAttachmentRecord,
  CaseCustomFieldItem,
  CaseFileRecord,
  CasePlanRecord,
  CaseServiceRecord,
  CaseSessionRecord,
  Center,
  SpecialistSession,
  Staff,
  UserAccount,
} from '../types';
import {
  CASE_ATTACHMENT_CATEGORIES,
  CASE_SERVICE_CATALOG,
  CASE_STATUS_OPTIONS,
  TIME_SLOTS_SMART,
  WEEK_DAYS_AR,
  autofillBranchMetadata,
  calculateDetailedCaseAge,
  detectSpecialistScheduleConflict,
} from '../utils/caseHelpers';
import {
  CaseExportSectionsSelection,
  DEFAULT_CASE_EXPORT_SECTIONS,
  exportCaseToExcelXlsx,
  exportCaseToImagePng,
  exportCaseToWordDoc,
  parseImportedCaseJson,
  prepareCaseAttachmentFromFile,
  printCaseSmartReport,
} from '../utils/caseExport';
import { isObserverUser, isWorkerUser } from '../utils/authCheck';
import { TabBasicData } from './CaseTabs/TabBasicData';
import { TabServicesScheduling } from './CaseTabs/TabServicesScheduling';
import { TabAttendance } from './CaseTabs/TabAttendance';
import { TabAssessment } from './CaseTabs/TabAssessment';
import { TabPlanResults } from './CaseTabs/TabPlanResults';
import { TabReserved } from './CaseTabs/TabReserved';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CloudUpload,
  Download,
  FileCheck,
  FileDown,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Paperclip,
  Plus,
  Printer,
  Save,
  Search,
  Target,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';

type CaseSubTabId =
  | 'basic'
  | 'services'
  | 'attendance'
  | 'assessment'
  | 'plan'
  | 'reserved';

interface CaseProfileProps {
  cases: CaseFileRecord[];
  caseServices: CaseServiceRecord[];
  caseSessions: CaseSessionRecord[];
  caseAssessments: CaseAssessmentRecord[];
  casePlans: CasePlanRecord[];
  caseAttachments: CaseAttachmentRecord[];
  centers: Center[];
  staffList: Staff[];
  existingSessions: SpecialistSession[];
  currentUser: UserAccount;
  initialSelectedCaseId?: string | null;
  onSaveCaseFile: (record: CaseFileRecord) => void;
  onDeleteCaseFile: (caseId: string) => void;
  onSaveCaseService: (service: CaseServiceRecord) => void;
  onToggleCaseServiceActive: (serviceId: string) => void;
  onDeleteCaseService: (serviceId: string) => void;
  onRecordCaseSession: (session: CaseSessionRecord) => void;
  onSaveCaseAssessment: (assessment: CaseAssessmentRecord) => void;
  onSaveCasePlan: (plan: CasePlanRecord) => void;
  onAddCaseAttachment: (attachment: CaseAttachmentRecord) => void;
  onDeleteCaseAttachment: (attachmentId: string) => void;
  onSyncCasesToFirebase: (targetCaseId?: string) => Promise<void>;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

function buildBlankCase(currentUser: UserAccount, centers: Center[]): CaseFileRecord {
  const defaultCenterId =
    currentUser.centerId && centers.some((c) => c.id === currentUser.centerId)
      ? currentUser.centerId
      : centers[0]?.id || 'ABADEYA-005';
  const branchMeta = autofillBranchMetadata(defaultCenterId, centers);
  const nowIso = new Date().toISOString();
  return {
    id: `case_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    caseCode: `KDR-${String(Date.now()).slice(-5)}`,
    name: '',
    birthDate: '2018-01-01',
    age: 8,
    nationalId: '',
    nationalIdLast4: '',
    gender: 'ذكر',
    city: branchMeta.city || 'دمنهور (الأبعادية)',
    governorate: 'البحيرة',
    address: '',
    phone: '',
    whatsapp: '',
    guardianName: '',
    diagnosis: 'تأخر نمو لغوي',
    school: '',
    status: 'نشط',
    centerId: defaultCenterId,
    centerName: branchMeta.centerName,
    managerName: branchMeta.managerName,
    servicesCount: 0,
    sessionsPerServiceSummary: '',
    draftState: 'draft',
    notes: '',
    createdBy: currentUser.name,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export const CaseProfile: React.FC<CaseProfileProps> = ({
  cases,
  caseServices,
  caseSessions,
  caseAssessments,
  casePlans,
  caseAttachments,
  centers,
  staffList,
  existingSessions,
  currentUser,
  initialSelectedCaseId,
  onSaveCaseFile,
  onDeleteCaseFile,
  onSaveCaseService,
  onToggleCaseServiceActive,
  onDeleteCaseService,
  onRecordCaseSession,
  onSaveCaseAssessment,
  onSaveCasePlan,
  onAddCaseAttachment,
  onDeleteCaseAttachment,
  onSyncCasesToFirebase,
  onShowToast,
}) => {
  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const readOnly = isObserver || isWorker;

  const isGlobalScope =
    currentUser.hierarchy === 'مدير عام' ||
    currentUser.hierarchy === 'متابع' ||
    currentUser.role === 'admin';

  const visibleCases = useMemo(() => {
    if (isGlobalScope) return cases;
    return cases.filter((c) => c.centerId === currentUser.centerId);
  }, [cases, isGlobalScope, currentUser.centerId]);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterCenterId, setFilterCenterId] = useState<string>(
    isGlobalScope ? 'ALL' : (currentUser.centerId || 'ALL')
  );
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(
    initialSelectedCaseId || visibleCases[0]?.id || null
  );
  const [draftCase, setDraftCase] = useState<CaseFileRecord>(() => {
    const target =
      (initialSelectedCaseId && cases.find((c) => c.id === initialSelectedCaseId)) ||
      visibleCases[0];
    return target || buildBlankCase(currentUser, centers);
  });

  const [activeSubTab, setActiveSubTab] = useState<CaseSubTabId>('basic');
  const [exportSections, setExportSections] = useState<CaseExportSectionsSelection>(
    DEFAULT_CASE_EXPORT_SECTIONS
  );
  const [showExportDrawer, setShowExportDrawer] = useState(false);
  const [showAttachmentsModal, setShowAttachmentsModal] = useState(false);
  const [attCategory, setAttCategory] = useState(CASE_ATTACHMENT_CATEGORIES[0]);
  const [attTitle, setAttTitle] = useState('');
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [confirmDeleteCaseId, setConfirmDeleteCaseId] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialSelectedCaseId) {
      const found = cases.find((c) => c.id === initialSelectedCaseId);
      if (found) {
        setSelectedCaseId(found.id);
        setDraftCase(found);
      }
    }
  }, [initialSelectedCaseId, cases]);

  const filteredCases = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return visibleCases.filter((c) => {
      if (filterCenterId !== 'ALL' && c.centerId !== filterCenterId) return false;
      if (filterStatus !== 'ALL' && c.status !== filterStatus) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone || '').includes(q) ||
        (c.diagnosis || '').toLowerCase().includes(q) ||
        (c.caseCode || '').toLowerCase().includes(q)
      );
    });
  }, [visibleCases, filterCenterId, filterStatus, searchTerm]);

  const activeCaseServices = useMemo(
    () => caseServices.filter((s) => s.caseId === draftCase.id),
    [caseServices, draftCase.id]
  );

  const activeCaseSessions = useMemo(
    () =>
      [...caseSessions]
        .filter((s) => s.caseId === draftCase.id)
        .sort((a, b) => `${b.date}_${b.time}`.localeCompare(`${a.date}_${a.time}`)),
    [caseSessions, draftCase.id]
  );

  const activeCaseAssessments = useMemo(
    () =>
      [...caseAssessments]
        .filter((a) => a.caseId === draftCase.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [caseAssessments, draftCase.id]
  );

  const activeCasePlan = useMemo(
    () => casePlans.find((p) => p.caseId === draftCase.id) || null,
    [casePlans, draftCase.id]
  );

  const activeCaseAttachments = useMemo(
    () => caseAttachments.filter((a) => a.caseId === draftCase.id),
    [caseAttachments, draftCase.id]
  );

  const handleSelectCase = (c: CaseFileRecord) => {
    setSelectedCaseId(c.id);
    setDraftCase(c);
    setConfirmDeleteCaseId(null);
  };

  const handleStartNewCase = () => {
    const blank = buildBlankCase(currentUser, centers);
    setSelectedCaseId(blank.id);
    setDraftCase(blank);
    setActiveSubTab('basic');
    onShowToast?.('تم فتح نموذج حالة جديدة — أكمل البيانات واختر نوع الحفظ ✓', 'info');
  };

  const buildNormalizedCaseToSave = (stateMode: 'draft' | 'final'): CaseFileRecord | null => {
    if (!draftCase.name.trim()) {
      onShowToast?.('يرجى كتابة الاسم الكامل للحالة قبل الحفظ.', 'error');
      setActiveSubTab('basic');
      return null;
    }
    const branchMeta = autofillBranchMetadata(draftCase.centerId, centers);
    const ageObj = calculateDetailedCaseAge(draftCase.birthDate);
    const nowIso = new Date().toISOString();
    return {
      ...draftCase,
      name: draftCase.name.trim(),
      centerName: branchMeta.centerName || draftCase.centerName,
      managerName: branchMeta.managerName || draftCase.managerName,
      age: ageObj ? ageObj.years : draftCase.age,
      servicesCount: activeCaseServices.length,
      sessionsPerServiceSummary: activeCaseServices
        .map((s) => `${s.serviceName}(${s.sessionsPerWeek}/أسبوع)`)
        .join('، '),
      draftState: stateMode,
      updatedAt: nowIso,
    };
  };

  const handleMultiSmartSave = async (mode: 'draft' | 'final' | 'firebase') => {
    if (readOnly) return;
    const targetMode: 'draft' | 'final' = mode === 'draft' ? 'draft' : 'final';
    const record = buildNormalizedCaseToSave(targetMode);
    if (!record) return;

    setDraftCase(record);
    setSelectedCaseId(record.id);
    onSaveCaseFile(record);

    if (mode === 'draft') {
      onShowToast?.(`تم حفظ الحالة (${record.name}) كمسودة محلية ✓`, 'info');
      return;
    }

    if (mode === 'final') {
      onShowToast?.(`تم الحفظ النهائي المعتمد لملف الحالة (${record.name}) ✓`, 'success');
      return;
    }

    setIsSyncingCloud(true);
    try {
      await onSyncCasesToFirebase(record.id);
      onShowToast?.(`تمت مزامنة ملف الحالة (${record.name}) مع Firebase بنجاح ☁️✓`, 'success');
    } catch (err) {
      onShowToast?.(
        `تم الحفظ محلياً وتعذرت المزامنة الفورية: ${err instanceof Error ? err.message : 'خطأ اتصال'}`,
        'error'
      );
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleApplyRecommendedServices = (
    recommendedServices: string[],
    assignedSpecialists: Staff[]
  ) => {
    const branchSpecs = staffList.filter(
      (s) =>
        !s.isArchived &&
        s.status !== 'موقوف' &&
        s.centerId === draftCase.centerId &&
        (s.hierarchy === 'أخصائي' || (s.jobTitle || '').includes('أخصائي'))
    );
    const fallbackSpec = assignedSpecialists[0] || branchSpecs[0] || staffList[0];
    if (!fallbackSpec) {
      onShowToast?.('لا يوجد أخصائي متاح لتسكين الخدمات.', 'error');
      return;
    }

    let added = 0;
    let skippedConflicts = 0;
    const nowIso = new Date().toISOString();

    recommendedServices.forEach((srvName, idx) => {
      const alreadyHas = activeCaseServices.some((s) => s.serviceName === srvName);
      if (alreadyHas) return;

      const cat = CASE_SERVICE_CATALOG.find((c) => c.name === srvName);
      const spec = assignedSpecialists[idx] || fallbackSpec;
      // Pick first non-conflicting slot cleanly
      let chosenSlot: { dayOfWeek: string; startTime: string; endTime: string } | null = null;
      for (const day of WEEK_DAYS_AR) {
        for (let t = 0; t < TIME_SLOTS_SMART.length - 1; t++) {
          const start = TIME_SLOTS_SMART[t].value;
          const end = TIME_SLOTS_SMART[t + 1].value;
          const check = detectSpecialistScheduleConflict(
            {
              caseId: draftCase.id,
              specialistId: spec.id,
              specialistName: spec.name,
              dayOfWeek: day,
              startTime: start,
              endTime: end,
            },
            caseServices,
            cases,
            existingSessions
          );
          if (!check.hasConflict) {
            chosenSlot = { dayOfWeek: day, startTime: start, endTime: end };
            break;
          }
        }
        if (chosenSlot) break;
      }

      if (!chosenSlot) {
        skippedConflicts++;
        return;
      }

      onSaveCaseService({
        id: `csrv_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        caseId: draftCase.id,
        centerId: draftCase.centerId,
        serviceName: srvName,
        sessionsPerWeek: cat?.defaultSessionsPerWeek || 2,
        totalPlannedSessions: cat?.defaultTotalPlanned || 24,
        completedSessions: 0,
        specialistId: spec.id,
        specialistName: spec.name,
        dayOfWeek: chosenSlot.dayOfWeek,
        startTime: chosenSlot.startTime,
        endTime: chosenSlot.endTime,
        scheduleSlots: [
          {
            id: `slot_auto_${idx}`,
            dayOfWeek: chosenSlot.dayOfWeek,
            startTime: chosenSlot.startTime,
            endTime: chosenSlot.endTime,
          },
        ],
        isActive: true,
        notes: 'مضاف تلقائياً من التقييم الشامل',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      added++;
    });

    if (added > 0) {
      onShowToast?.(
        `تمت إضافة ${added} خدمة في جدول الحالة بدون أي تعارض مواعيد ✓`,
        'success'
      );
      setActiveSubTab('services');
    } else if (skippedConflicts > 0) {
      onShowToast?.('تعذر إيجاد موعد متاح بدون تعارض للأخصائي المرشح.', 'error');
    } else {
      onShowToast?.('جميع الخدمات المقترحة مضافة بالفعل في جدول الحالة.', 'info');
    }
  };

  const handleSaveReservedFields = (
    reservedFields: CaseCustomFieldItem[],
    reservedSuggestions: string
  ) => {
    const nowIso = new Date().toISOString();
    const nextPlan: CasePlanRecord = {
      id: activeCasePlan?.id || `cpln_${draftCase.id}`,
      caseId: draftCase.id,
      centerId: draftCase.centerId,
      planTitle: activeCasePlan?.planTitle || `الخطة التأهيلية - ${draftCase.name || 'حالة'}`,
      startDate: activeCasePlan?.startDate || nowIso.slice(0, 10),
      endDate: activeCasePlan?.endDate || '',
      objectivesSummary: activeCasePlan?.objectivesSummary || '',
      goals: activeCasePlan?.goals || [],
      testResultsSummary: activeCasePlan?.testResultsSummary || '',
      smartFields: activeCasePlan?.smartFields || [],
      reservedTabFields: reservedFields,
      reservedSuggestions,
      createdAt: activeCasePlan?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    onSaveCasePlan(nextPlan);
  };

  const handleExportFormat = async (format: 'word' | 'excel' | 'png' | 'print' | 'json') => {
    const bundle = {
      caseFile: draftCase,
      services: activeCaseServices,
      sessions: activeCaseSessions,
      assessments: activeCaseAssessments,
      plan: activeCasePlan,
    };

    if (format === 'word') {
      exportCaseToWordDoc(bundle, exportSections, centers);
      onShowToast?.('تم تصدير ملف الحالة بصيغة Word (.doc) ✓', 'success');
      return;
    }
    if (format === 'excel') {
      await exportCaseToExcelXlsx(bundle, exportSections, centers);
      onShowToast?.('تم تصدير ملف الحالة بصيغة Excel (.xlsx) ✓', 'success');
      return;
    }
    if (format === 'png') {
      await exportCaseToImagePng(bundle, exportSections, centers);
      onShowToast?.('تم تصدير بطاقة الحالة كصورة PNG ✓', 'success');
      return;
    }
    if (format === 'print') {
      printCaseSmartReport(bundle, exportSections, centers);
      return;
    }
    const jsonBlob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(jsonBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kadroooon_case_${draftCase.name || draftCase.id}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast?.('تم تصدير نسخة JSON الاحتياطية للحالة ✓', 'info');
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedCaseJson(text);
      const nowIso = new Date().toISOString();
      const importedCase: CaseFileRecord = {
        ...buildBlankCase(currentUser, centers),
        ...parsed.caseFile,
        id: parsed.caseFile?.id || `case_${Date.now()}`,
        name: parsed.caseFile?.name || 'حالة مستوردة',
        updatedAt: nowIso,
      };
      onSaveCaseFile(importedCase);
      setSelectedCaseId(importedCase.id);
      setDraftCase(importedCase);

      parsed.services?.forEach((srv, idx) => {
        if (!srv.serviceName) return;
        onSaveCaseService({
          id: srv.id || `csrv_imp_${Date.now()}_${idx}`,
          caseId: importedCase.id,
          centerId: srv.centerId || importedCase.centerId,
          serviceName: srv.serviceName,
          sessionsPerWeek: Number(srv.sessionsPerWeek) || 2,
          totalPlannedSessions: Number(srv.totalPlannedSessions) || 24,
          completedSessions: Number(srv.completedSessions) || 0,
          specialistId: Number(srv.specialistId) || 0,
          specialistName: srv.specialistName || 'أخصائي',
          dayOfWeek: srv.dayOfWeek || 'السبت',
          startTime: srv.startTime || '10:00',
          endTime: srv.endTime || '10:30',
          scheduleSlots: srv.scheduleSlots || [],
          isActive: srv.isActive !== false,
          createdAt: srv.createdAt || nowIso,
          updatedAt: nowIso,
        });
      });

      if (parsed.plan && parsed.plan.planTitle) {
        onSaveCasePlan({
          id: parsed.plan.id || `cpln_${importedCase.id}`,
          caseId: importedCase.id,
          centerId: importedCase.centerId,
          planTitle: parsed.plan.planTitle,
          startDate: parsed.plan.startDate || nowIso.slice(0, 10),
          endDate: parsed.plan.endDate || '',
          objectivesSummary: parsed.plan.objectivesSummary || '',
          goals: parsed.plan.goals || [],
          testResultsSummary: parsed.plan.testResultsSummary || '',
          smartFields: parsed.plan.smartFields || [],
          reservedTabFields: parsed.plan.reservedTabFields || [],
          reservedSuggestions: parsed.plan.reservedSuggestions || '',
          createdAt: parsed.plan.createdAt || nowIso,
          updatedAt: nowIso,
        });
      }

      onShowToast?.(`تم استيراد ملف الحالة (${importedCase.name}) بنجاح ✓`, 'success');
    } catch (err) {
      onShowToast?.(
        err instanceof Error ? err.message : 'تعذر استيراد الملف.',
        'error'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const att = await prepareCaseAttachmentFromFile({
        file,
        caseId: draftCase.id,
        centerId: draftCase.centerId,
        category: attCategory,
        title: attTitle || file.name,
        uploadedBy: currentUser.name,
      });
      onAddCaseAttachment(att);
      setAttTitle('');
      onShowToast?.(`تم إرفاق (${att.title}) بملف الحالة ✓`, 'success');
    } catch (err) {
      onShowToast?.(
        err instanceof Error ? err.message : 'تعذر إرفاق الملف.',
        'error'
      );
    } finally {
      e.target.value = '';
    }
  };

  const subTabs: { id: CaseSubTabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'basic', label: '1. البيانات الأساسية', icon: <User className="w-3.5 h-3.5" /> },
    {
      id: 'services',
      label: '2. الخدمات والجدول',
      icon: <CalendarClock className="w-3.5 h-3.5" />,
      badge: activeCaseServices.length,
    },
    {
      id: 'attendance',
      label: '3. الحضور والانصراف',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      badge: activeCaseSessions.length,
    },
    {
      id: 'assessment',
      label: '4. التقييم الشامل',
      icon: <ClipboardCheck className="w-3.5 h-3.5" />,
      badge: activeCaseAssessments.length,
    },
    { id: 'plan', label: '5. الخطة والنتائج', icon: <Target className="w-3.5 h-3.5" /> },
    { id: 'reserved', label: '6. احتياطي (حقول ذكية)', icon: <Layers className="w-3.5 h-3.5" /> },
  ];

  const statsSummary = useMemo(() => {
    const active = visibleCases.filter((c) => c.status === 'نشط').length;
    const waiting = visibleCases.filter((c) => c.status === 'انتظار').length;
    const drafts = visibleCases.filter((c) => c.draftState === 'draft').length;
    return { total: visibleCases.length, active, waiting, drafts };
  }, [visibleCases]);

  return (
    <div className="space-y-4 text-theme-primary" dir="rtl">
      {/* Header & Smart Global Controls */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-theme-accent flex items-center gap-2">
              <FolderPlus className="w-5 h-5" />
              <span>ملف الحالة الذكي — إدارة وتأهيل الحالات الشاملة</span>
            </h2>
            <p className="text-xs text-theme-secondary mt-0.5">
              مرتبط تلقائياً بالأخصائيين والفرع ومدير المركز وجدول الجلسات والتصدير المتعدد
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={handleStartNewCase}
                  className="liquid-btn px-3.5 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast font-black text-xs flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة حالة جديدة</span>
                </button>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-theme-sub border border-theme-main text-theme-primary hover:border-theme-accent font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-theme-accent" />
                  <span>استيراد ملف JSON</span>
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleImportJsonFile}
                />
              </>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
            <span className="text-[11px] text-theme-muted block">إجمالي الحالات</span>
            <strong className="text-lg font-black text-theme-primary tabular-nums">
              {statsSummary.total}
            </strong>
          </div>
          <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
            <span className="text-[11px] text-theme-muted block">حالات نشطة</span>
            <strong className="text-lg font-black text-emerald-400 tabular-nums">
              {statsSummary.active}
            </strong>
          </div>
          <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
            <span className="text-[11px] text-theme-muted block">قائمة الانتظار</span>
            <strong className="text-lg font-black text-amber-400 tabular-nums">
              {statsSummary.waiting}
            </strong>
          </div>
          <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
            <span className="text-[11px] text-theme-muted block">مسودات غير منتهية</span>
            <strong className="text-lg font-black text-theme-accent tabular-nums">
              {statsSummary.drafts}
            </strong>
          </div>
        </div>
      </div>

      {/* Main Layout: Case Selector + Active 6-Tab Dossier */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left / Top Case Registry List */}
        <div className="xl:col-span-4 bg-theme-card border border-theme-main rounded-3xl p-4 space-y-3 shadow-lg">
          <div className="relative">
            <Search className="w-4 h-4 text-theme-muted absolute right-3 top-3" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالاسم / الكود / الهاتف / التشخيص..."
              className="w-full bg-theme-sub border border-theme-main text-theme-primary pr-9 pl-3 py-2.5 rounded-xl text-xs font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {isGlobalScope && (
              <select
                value={filterCenterId}
                onChange={(e) => setFilterCenterId(e.target.value)}
                className="bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
              >
                <option value="ALL">كل الفروع (4)</option>
                {centers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className={`bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl font-bold ${
                !isGlobalScope ? 'col-span-2' : ''
              }`}
            >
              <option value="ALL">كل الحالات</option>
              {CASE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-0.5">
            {filteredCases.length === 0 ? (
              <div className="p-6 text-center text-xs text-theme-muted bg-theme-sub rounded-2xl border border-theme-main">
                لا توجد حالات مطابقة حالياً — اضغط «إضافة حالة جديدة» للبدء.
              </div>
            ) : (
              filteredCases.map((c) => {
                const isSelected = c.id === draftCase.id && selectedCaseId === c.id;
                const statusMeta =
                  CASE_STATUS_OPTIONS.find((s) => s.value === c.status) ||
                  CASE_STATUS_OPTIONS[0];
                const srvCount = caseServices.filter((s) => s.caseId === c.id).length;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCase(c)}
                    className={`w-full text-right p-3 rounded-2xl border transition cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-theme-accent-light border-theme-accent shadow-md'
                        : 'bg-theme-sub border-theme-main hover:border-theme-accent/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-xs font-black text-theme-primary truncate">
                        {c.name}
                      </strong>
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 ${statusMeta.badgeClass}`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-theme-muted">
                      <span className="truncate">{c.diagnosis || 'بدون تشخيص'}</span>
                      <span className="font-bold text-theme-accent shrink-0">
                        {srvCount} خدمات • {c.draftState === 'draft' ? 'مسودة' : 'نهائي'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right / Main Active Case Dossier */}
        <div className="xl:col-span-8 bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
          {/* Active Case Action Bar: Multi-Save, Attachments, Multi-Export */}
          <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-theme-primary">
                  {draftCase.name.trim() ? draftCase.name : 'حالة جديدة قيد التسجيل'}
                </h3>
                <span className="text-[11px] text-theme-muted font-mono">
                  {draftCase.caseCode || draftCase.id} • {draftCase.centerName || draftCase.centerId}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowAttachmentsModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/40 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>المرفقات ({activeCaseAttachments.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowExportDrawer((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>تصدير وطباعة متعددة</span>
                </button>
                {!readOnly && cases.some((c) => c.id === draftCase.id) && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteCaseId(draftCase.id)}
                    className="p-2 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25 cursor-pointer"
                    title="حذف ملف الحالة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {confirmDeleteCaseId === draftCase.id && !readOnly && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <strong className="text-rose-300">
                  تأكيد حذف ملف الحالة ({draftCase.name}) وكل بياناتها؟
                </strong>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteCaseFile(draftCase.id);
                      setConfirmDeleteCaseId(null);
                      handleStartNewCase();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-black cursor-pointer"
                  >
                    نعم، حذف
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteCaseId(null)}
                    className="px-3 py-1.5 rounded-lg bg-theme-card border border-theme-main text-theme-primary font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}

            {/* Multi-Smart Save Bar (حفظ ذكي متعدد) */}
            {!readOnly && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-theme-main">
                <span className="text-[11px] font-black text-theme-accent ml-1">
                  حفظ ذكي متعدد:
                </span>
                <button
                  type="button"
                  onClick={() => handleMultiSmartSave('draft')}
                  className="px-3 py-2 rounded-xl bg-theme-card border border-amber-500/40 text-amber-300 hover:bg-amber-500/15 font-black text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ كمسودة</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleMultiSmartSave('final')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>حفظ نهائي</span>
                </button>
                <button
                  type="button"
                  disabled={isSyncingCloud}
                  onClick={() => handleMultiSmartSave('firebase')}
                  className="liquid-btn px-3.5 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast font-black text-xs flex items-center gap-1.5 cursor-pointer shadow disabled:opacity-60"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{isSyncingCloud ? 'جاري الرفع...' : 'حفظ في Firebase'}</span>
                </button>
              </div>
            )}

            {/* Selective Multi-Format Export Drawer */}
            {showExportDrawer && (
              <div className="p-3.5 rounded-2xl bg-theme-card border border-theme-accent/40 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <strong className="text-theme-accent">
                    تحديد المحتويات المطلوب تصديرها وطباعتها:
                  </strong>
                  <button
                    type="button"
                    onClick={() => setShowExportDrawer(false)}
                    className="p-1 text-theme-muted hover:text-theme-primary cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { key: 'basicData', label: '1. البيانات الأساسية' },
                    { key: 'services', label: '2. الخدمات والجدول' },
                    { key: 'attendance', label: '3. الحضور والانصراف' },
                    { key: 'assessment', label: '4. التقييم الشامل' },
                    { key: 'plan', label: '5. الخطة والنتائج' },
                    { key: 'reserved', label: '6. التبويب الاحتياطي' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2 p-2 rounded-xl bg-theme-sub border border-theme-main cursor-pointer font-bold"
                    >
                      <input
                        type="checkbox"
                        checked={
                          exportSections[item.key as keyof CaseExportSectionsSelection]
                        }
                        onChange={(e) =>
                          setExportSections((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        className="accent-[#E9B44C]"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportFormat('word')}
                    className="px-3 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/40 font-black flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Word (.doc)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportFormat('excel')}
                    className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 font-black flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportFormat('png')}
                    className="px-3 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white border border-purple-500/40 font-black flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>صورة (PNG)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportFormat('print')}
                    className="px-3 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportFormat('json')}
                    className="px-3 py-2 rounded-xl bg-theme-sub border border-theme-main text-theme-secondary font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ملف JSON</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 6 Interactive Case Profile Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-theme-sub border border-theme-main">
            {subTabs.map((t) => {
              const isActive = activeSubTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveSubTab(t.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                    isActive
                      ? 'bg-theme-accent text-theme-accent-contrast shadow'
                      : 'text-theme-secondary hover:bg-theme-card hover:text-theme-primary'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.badge !== undefined && t.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                        isActive ? 'bg-black/20 text-inherit' : 'bg-theme-card text-theme-accent'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Tab Content */}
          <div className="pt-1">
            {activeSubTab === 'basic' && (
              <TabBasicData
                caseFile={draftCase}
                services={activeCaseServices}
                centers={centers}
                readOnly={readOnly}
                onChange={(updates) =>
                  setDraftCase((prev) => ({
                    ...prev,
                    ...updates,
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            )}

            {activeSubTab === 'services' && (
              <TabServicesScheduling
                caseFile={draftCase}
                caseServices={activeCaseServices}
                allServices={caseServices}
                allCases={cases}
                staffList={staffList}
                existingSessions={existingSessions}
                readOnly={readOnly}
                onAddService={(srv) => {
                  // Auto-persist case file if brand new so foreign key links cleanly
                  if (!cases.some((c) => c.id === draftCase.id) && draftCase.name.trim()) {
                    onSaveCaseFile(draftCase);
                  }
                  onSaveCaseService(srv);
                }}
                onToggleServiceActive={onToggleCaseServiceActive}
                onDeleteService={onDeleteCaseService}
              />
            )}

            {activeSubTab === 'attendance' && (
              <TabAttendance
                caseFile={draftCase}
                caseServices={activeCaseServices}
                caseSessions={activeCaseSessions}
                centers={centers}
                staffList={staffList}
                currentUser={currentUser}
                readOnly={readOnly}
                onRecordCaseSession={(sess) => {
                  if (!cases.some((c) => c.id === draftCase.id) && draftCase.name.trim()) {
                    onSaveCaseFile(draftCase);
                  }
                  onRecordCaseSession(sess);
                }}
                onShowToast={onShowToast}
              />
            )}

            {activeSubTab === 'assessment' && (
              <TabAssessment
                caseFile={draftCase}
                assessments={activeCaseAssessments}
                staffList={staffList}
                currentUser={currentUser}
                readOnly={readOnly}
                onSaveAssessment={(ass) => {
                  if (!cases.some((c) => c.id === draftCase.id) && draftCase.name.trim()) {
                    onSaveCaseFile(draftCase);
                  }
                  onSaveCaseAssessment(ass);
                }}
                onApplyRecommendedServices={handleApplyRecommendedServices}
              />
            )}

            {activeSubTab === 'plan' && (
              <TabPlanResults
                key={`plan_${draftCase.id}_${activeCasePlan?.updatedAt || 'new'}`}
                caseFile={draftCase}
                plan={activeCasePlan}
                readOnly={readOnly}
                onSavePlan={(pln) => {
                  if (!cases.some((c) => c.id === draftCase.id) && draftCase.name.trim()) {
                    onSaveCaseFile(draftCase);
                  }
                  onSaveCasePlan(pln);
                }}
              />
            )}

            {activeSubTab === 'reserved' && (
              <TabReserved
                key={`res_${draftCase.id}_${activeCasePlan?.updatedAt || 'new'}`}
                caseFile={draftCase}
                plan={activeCasePlan}
                readOnly={readOnly}
                onSaveReservedData={handleSaveReservedFields}
              />
            )}
          </div>
        </div>
      </div>

      {/* Case Attachments Modal */}
      {showAttachmentsModal && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[85] flex items-center justify-center p-4"
          onClick={() => setShowAttachmentsModal(false)}
        >
          <div
            className="bg-theme-card border border-theme-main rounded-3xl p-5 w-full max-w-2xl max-h-[88vh] overflow-y-auto space-y-4 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-theme-main pb-3">
              <h3 className="font-black text-sm text-theme-accent flex items-center gap-1.5">
                <Paperclip className="w-4 h-4" />
                <span>مرفقات ومستندات الحالة ({draftCase.name || 'حالة جديدة'})</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAttachmentsModal(false)}
                className="p-1.5 rounded-xl bg-theme-sub border border-theme-main text-theme-secondary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!readOnly && (
              <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={attCategory}
                    onChange={(e) => setAttCategory(e.target.value)}
                    className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  >
                    {CASE_ATTACHMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={attTitle}
                    onChange={(e) => setAttTitle(e.target.value)}
                    placeholder="عنوان المرفق (مثال: تقرير مخ وأعصاب)"
                    className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => attachmentInputRef.current?.click()}
                  className="liquid-btn w-full py-2.5 rounded-xl bg-theme-accent text-theme-accent-contrast font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>اختيار ورفع ملف / صورة (يُضغط تلقائياً)</span>
                </button>
                <input
                  ref={attachmentInputRef}
                  type="file"
                  accept="image/*,.pdf,.doc,.docx,.txt"
                  className="hidden"
                  onChange={handleUploadAttachment}
                />
              </div>
            )}

            <div className="space-y-2">
              {activeCaseAttachments.length === 0 ? (
                <p className="text-center text-theme-muted py-6">لا توجد مرفقات مرفوعة لهذه الحالة.</p>
              ) : (
                activeCaseAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="p-3 rounded-2xl bg-theme-sub border border-theme-main flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {att.mimeType.startsWith('image/') && att.dataUrl ? (
                        <img
                          src={att.dataUrl}
                          alt={att.title}
                          className="w-11 h-11 rounded-xl object-cover border border-theme-accent/40 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-theme-card border border-theme-main flex items-center justify-center text-theme-accent shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <strong className="text-theme-primary block truncate">{att.title}</strong>
                        <span className="text-[10px] text-theme-muted block">
                          {att.category} • {Math.round(att.sizeBytes / 1024)} KB • {att.uploadedAt.slice(0, 10)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={att.dataUrl}
                        download={att.fileName}
                        className="px-2.5 py-1.5 rounded-xl bg-theme-card border border-theme-main text-theme-accent font-bold"
                      >
                        تنزيل
                      </a>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => onDeleteCaseAttachment(att.id)}
                          className="p-1.5 rounded-xl bg-rose-500/15 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
