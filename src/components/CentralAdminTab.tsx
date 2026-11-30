import React, { useState } from 'react';
import {
  ShieldCheck,
  Users,
  Eye,
  Building2,
  ArrowLeftRight,
  Ban,
  CheckCircle2,
  Link2,
  Wrench,
  Phone,
  MessageCircle,
  Search,
  ShieldAlert,
  MapPin,
} from 'lucide-react';
import {
  Staff,
  Center,
  AttendanceRecord,
  GeneratedAppLink,
  VersionRoleType,
  FirebaseConnectionState,
  FirebaseStorageStats,
  BackupEntry,
  ArchivedReport,
  UserAccount,
  PiiRevealAuditLog,
  StaffArchiveLog,
} from '../types';
import { VersionGeneratorTab } from './VersionGeneratorTab';
import { MaintenanceTab, CleanupActionType } from './MaintenanceTab';
import {
  canAccessVersionGenerator,
  canTransferStaffBetweenBranches,
  canViewDeveloperOnlineAttendance,
  isApprovedRemoteException,
  isSecretOsamaStaff,
} from '../utils/authCheck';
import { maskPhone, recordPiiRevealAudit } from '../utils/privacy';
import { ExceptionalAttendanceRecord } from '../types';

export type CentralSubTab = 'coordinators' | 'monitors' | 'versions' | 'maintenance' | 'exceptions';

interface CentralAdminTabProps {
  staff: Staff[];
  archivedStaff?: Staff[];
  archiveLogs?: StaffArchiveLog[];
  centers: Center[];
  attendance: AttendanceRecord[];
  exceptionalRecords?: ExceptionalAttendanceRecord[];
  appLinks: GeneratedAppLink[];
  connectionState: FirebaseConnectionState;
  storageStats: FirebaseStorageStats;
  backups: BackupEntry[];
  reports: ArchivedReport[];
  compressPhotosOnUpload: boolean;
  currentUser?: UserAccount | null;
  initialSubTab?: CentralSubTab;
  piiAuditLogs?: PiiRevealAuditLog[];
  onToggleCompressPhotos: (val: boolean) => void;
  onUpdateStaff: (staffMember: Staff) => void;
  onTransferStaff?: (staffId: number, targetCenterId: string) => void;
  onQuickAddStaff?: (newStaff: Omit<Staff, 'id'>) => void;
  onArchiveStaff?: (staffId: number, reason?: string) => void;
  onRestoreStaff?: (staffId: number) => void;
  onToggleCenterSuspended: (centerId: string) => void;
  onCreateLink: (params: {
    staffMember: Staff;
    centerId: string;
    roleType: VersionRoleType;
  }) => GeneratedAppLink;
  onToggleLinkActive: (linkId: string) => void;
  onChangeLinkRole: (linkId: string, roleType: VersionRoleType) => void;
  onRenewActivationCode?: (linkId: string) => void;
  onDeleteLink: (linkId: string) => void;
  onLaunchLinkPreview: (token: string) => void;
  onRunCleanupAction: (action: CleanupActionType) => {
    deletedCount: number;
    savedMB: string;
  };
  onPreviewCleanupAction: (action: CleanupActionType) => {
    count: number;
    estimatedMB: string;
    label: string;
  };
  onExportBackup: () => void;
  onExportFullBackupNow?: () => void;
  onTriggerMidnightBackup: () => void;
  onAuditPiiReveal?: () => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onOpenStaffProfile: (staffId: number) => void;
}

export const CentralAdminTab: React.FC<CentralAdminTabProps> = ({
  staff,
  archivedStaff = [],
  archiveLogs = [],
  centers,
  attendance,
  exceptionalRecords = [],
  appLinks,
  connectionState,
  storageStats,
  backups,
  reports,
  compressPhotosOnUpload,
  currentUser,
  initialSubTab = 'coordinators',
  piiAuditLogs = [],
  onToggleCompressPhotos,
  onUpdateStaff,
  onTransferStaff,
  onQuickAddStaff,
  onArchiveStaff,
  onRestoreStaff,
  onToggleCenterSuspended,
  onCreateLink,
  onToggleLinkActive,
  onChangeLinkRole,
  onRenewActivationCode,
  onDeleteLink,
  onLaunchLinkPreview,
  onRunCleanupAction,
  onPreviewCleanupAction,
  onExportBackup,
  onExportFullBackupNow,
  onTriggerMidnightBackup,
  onAuditPiiReveal,
  onShowToast,
  onOpenStaffProfile,
}) => {
  const canGenerateVersions = canAccessVersionGenerator(currentUser);
  const canTransfer = canTransferStaffBetweenBranches(currentUser);
  const canSeeDeveloperOnline = canViewDeveloperOnlineAttendance(currentUser);
  const [subTab, setSubTab] = useState<CentralSubTab>(
    initialSubTab === 'versions' && !canGenerateVersions ? 'coordinators' : initialSubTab
  );
  React.useEffect(() => {
    setSubTab(initialSubTab === 'versions' && !canGenerateVersions ? 'coordinators' : initialSubTab);
  }, [initialSubTab, canGenerateVersions]);

  const [searchQuery, setSearchQuery] = useState('');
  const [auditSearchQuery, setAuditSearchQuery] = useState('');
  const [revealedPhones, setRevealedPhones] = useState<Record<number, boolean>>({});
  const [transferTargetCenter, setTransferTargetCenter] = useState<Record<number, string>>({});

  const centralAdmins = staff.filter(
    (s) =>
      s.hierarchy === 'مدير عام' ||
      s.hierarchy === 'المشرف العام' ||
      s.jobTitle === 'مدير عام' ||
      s.jobTitle === 'مشرف عام' ||
      s.name.includes('محمد صلاح') ||
      s.name.includes('نسرين')
  );

  const developerAdminMember = canSeeDeveloperOnline ? staff.find((s) => isSecretOsamaStaff(s)) : undefined;
  const exceptionStaff = canSeeDeveloperOnline ? staff.filter((s) => isApprovedRemoteException(s)) : [];
  const exceptionAttendanceLogs = canSeeDeveloperOnline
    ? attendance
        .filter(
          (a) =>
            a.isApprovedException ||
            a.isOnline ||
            a.method === 'online' ||
            a.notes?.includes('استثناء معتمد') ||
            exceptionStaff.some((es) => es.name === a.name)
        )
        .slice()
        .reverse()
    : [];

  const handleRevealAdminPhone = (person: Staff) => {
    if (currentUser) {
      recordPiiRevealAudit({
        staffId: person.id,
        staffName: person.name,
        centerId: person.centerId,
        fieldType: 'phone',
        currentUser,
      });
      onAuditPiiReveal?.();
    }
    setRevealedPhones((prev) => ({ ...prev, [person.id]: true }));
  };

  const centerMap = new Map(centers.map((c) => [c.id, c.name]));
  const todayStr = new Date().toISOString().slice(0, 10);

  const filteredStaff = staff.filter(
    (s) =>
      s.name.includes(searchQuery) ||
      (s.jobTitle || '').includes(searchQuery) ||
      (centerMap.get(s.centerId) || '').includes(searchQuery)
  );

  const handleTransferStaff = (member: Staff) => {
    if (!canTransfer) {
      onShowToast('صلاحية نقل الموظفين بين الفروع حصرية للمشرف العام فقط.', 'error');
      return;
    }
    const newCenterId = transferTargetCenter[member.id] || member.centerId;
    if (newCenterId === member.centerId) {
      onShowToast('اختر فرعاً مختلفاً أولاً لنقل الموظف.', 'info');
      return;
    }
    // BACKUP - ORIGINAL CODE:
    // onUpdateStaff({ ...member, centerId: newCenterId });
    // NEW ADDITION - لا تمسح القديم
    if (onTransferStaff) {
      onTransferStaff(member.id, newCenterId);
    } else {
      onUpdateStaff({ ...member, centerId: newCenterId });
      onShowToast(
        `تم نقل "${member.name}" إلى (${centerMap.get(newCenterId) || newCenterId}) بنجاح.`,
        'success'
      );
    }
  };

  const handleToggleStaffStatus = (member: Staff) => {
    const nextStatus = member.status === 'موقوف' ? 'نشط' : 'موقوف';
    onUpdateStaff({ ...member, status: nextStatus });
    onShowToast(
      nextStatus === 'موقوف'
        ? `تم إيقاف حساب "${member.name}" مؤقتاً.`
        : `تم إعادة تفعيل "${member.name}" كموظف نشط.`,
      'info'
    );
  };

  const availableTabs = [
    { id: 'coordinators', label: 'الإدارة العامة والمنسقين', icon: Users },
    { id: 'monitors', label: 'المراقبين', icon: Eye },
    { id: 'exceptions', label: 'الاستثناءات المعتمدة وسجل الكشف', icon: ShieldAlert },
    ...(canGenerateVersions ? [{ id: 'versions', label: 'مركز توليد النسخ', icon: Link2 }] : []),
    { id: 'maintenance', label: 'الصيانة', icon: Wrench },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-theme-card border border-theme-accent/40 rounded-3xl p-5 md:p-6 shadow-2xl space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-theme-accent text-theme-accent-contrast shadow-lg">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg md:text-xl font-black text-theme-primary">
                الإدارة المركزية — المدير العام والمنسقين (kadroooon - مراكز تأهيل البحيرة)
              </h2>
              <p className="text-xs text-theme-secondary mt-0.5">
                إشراف مركزي كامل على فروع مراكز تأهيل البحيرة، الموظفين، التقارير، نقل وإيقاف الموظفين والفروع، وتوليد النسخ والصيانة
              </p>
            </div>
          </div>

          {/* Instant Smart In-Page Tabs */}
          <div className="flex flex-wrap gap-2">
            {availableTabs.map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSubTab(t.id as CentralSubTab)}
                  className={`liquid-btn px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition cursor-pointer ${
                    active
                      ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow'
                      : 'bg-theme-sub text-theme-secondary hover:text-theme-primary border-theme-main'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* SubTab 1: Coordinators (General Managers + Branch Controls) */}
      {subTab === 'coordinators' && (
        <div className="space-y-6">
          {/* General Managers Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {centralAdmins.map((admin) => (
              <div
                key={admin.id}
                className="bg-theme-card border border-theme-accent/40 rounded-3xl p-5 shadow-xl flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-theme-accent text-theme-accent-contrast font-black text-xl flex items-center justify-center shrink-0">
                      {admin.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-black text-base text-theme-primary">{admin.name}</h3>
                      <p className="text-xs font-bold text-theme-accent">
                        مدير عام — الإدارة المركزية (kadroooon)
                      </p>
                      <p className="text-[11px] text-theme-secondary mt-0.5">{admin.spec}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    صلاحية كاملة ✓
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-theme-sub p-3 rounded-2xl border border-theme-main">
                  <div>
                    <span className="text-theme-muted block text-[10px]">الموبايل المسجل</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <strong className="font-mono text-theme-primary" dir="ltr">
                        {revealedPhones[admin.id] ? admin.phone : maskPhone(admin.phone)}
                      </strong>
                      {!revealedPhones[admin.id] && (
                        <button
                          type="button"
                          onClick={() => handleRevealAdminPhone(admin)}
                          className="text-[10px] text-theme-accent underline font-bold cursor-pointer"
                        >
                          👁️ عرض الرقم كاملا
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-theme-muted block text-[10px]">نطاق الإشراف</span>
                    <strong className="text-theme-accent">جميع الفروع ({centers.length})</strong>
                  </div>
                </div>

                <div className="flex gap-2">
                  <a
                    href={`tel:${admin.phone}`}
                    className="flex-1 py-2 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>اتصال</span>
                  </a>
                  <a
                    href={`https://wa.me/20${admin.phone.replace(/\D/g, '').replace(/^0/, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>واتساب</span>
                  </a>
                  <button
                    onClick={() => onOpenStaffProfile(admin.id)}
                    className="flex-1 py-2 rounded-xl bg-theme-sub hover:border-theme-accent border border-theme-main text-theme-primary text-xs font-bold cursor-pointer"
                  >
                    فتح الملف
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* NEW ADDITION - لا تمسح القديم: Visible Developer & System Admin Card in General Supervisor Panel */}
          <div className="bg-theme-card border-2 border-indigo-500/40 rounded-3xl p-5 shadow-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-black text-indigo-400 block mb-0.5">
                  مطور النظام ومدير الفرع (مرئي للمشرف العام)
                </span>
                <h3 className="text-base sm:text-lg font-black text-theme-primary">
                  {developerAdminMember?.name || 'اسامه حسن علي الصماد'}
                </h3>
                <p className="text-xs font-bold text-theme-secondary mt-0.5">
                  مطور برنامج kadroooon ومدير نظام • المدير الفني والإداري لفرع الأبعادية
                </p>
              </div>
              {developerAdminMember && (
                <button
                  type="button"
                  onClick={() => onOpenStaffProfile(developerAdminMember.id)}
                  className="px-4 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/40 text-xs font-black cursor-pointer shrink-0"
                >
                  فتح ملف مطور النظام
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
              {[
                'إدارة النظام',
                'إدارة الفروع',
                'إدارة المستخدمين',
                'إدارة الإعدادات',
                'عرض كل التقارير',
                'تعديل الصلاحيات',
                'حضور اداري اون لاين - مطور النظام',
              ].map((perm) => (
                <span
                  key={perm}
                  className="px-2.5 py-1 rounded-lg bg-theme-sub border border-theme-main text-theme-primary"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>

          {/* Branches Control Panel (Suspend / Reactivate) */}
          <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2 border-b border-theme-main pb-3">
              <Building2 className="w-5 h-5 text-theme-accent" />
              <h3 className="font-black text-base text-theme-primary">
                حالة الفروع والمراكز التابعة للإدارة المركزية
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {centers.map((c) => {
                const count = staff.filter((s) => s.centerId === c.id).length;
                const presentToday = attendance.filter(
                  (a) => a.centerId === c.id && a.date === todayStr && a.type === 'حضور'
                ).length;
                return (
                  <div
                    key={c.id}
                    className="bg-theme-sub border border-theme-main rounded-2xl p-4 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <h4 className="font-extrabold text-xs text-theme-primary">{c.name}</h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            c.isSuspended
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {c.isSuspended ? 'موقوف' : 'نشط'}
                        </span>
                      </div>
                      <p className="text-[11px] text-theme-secondary mt-1">المدير: {c.managerName}</p>
                      <p className="text-[11px] text-theme-muted mt-0.5">
                        الكادر: {count} | حضور اليوم: {presentToday}
                      </p>
                    </div>
                    <button
                      onClick={() => onToggleCenterSuspended(c.id)}
                      className={`w-full py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                        c.isSuspended
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      }`}
                    >
                      {c.isSuspended ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>إعادة تفعيل الفرع</span>
                        </>
                      ) : (
                        <>
                          <Ban className="w-3.5 h-3.5" />
                          <span>إيقاف الفرع مؤقتاً</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 2: Monitors (Transfer Staff Across Branches & Suspend/Activate Staff) */}
      {subTab === 'monitors' && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-theme-main pb-3">
            <div>
              <h3 className="font-black text-base text-theme-primary">
                المراقبة المركزية ونقل وإيقاف العاملين بين الفروع
              </h3>
              <p className="text-xs text-theme-secondary">
                متابعة شاملة لحالة كل موظف مع إمكانية النقل بين الفروع أو الإيقاف/التفعيل الفوري
              </p>
            </div>
            <div className="w-full sm:w-72 relative">
              <Search className="w-4 h-4 text-theme-muted absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="بحث بالاسم أو الفرع أو الوظيفة..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-theme-sub border border-theme-main rounded-xl pr-9 pl-3 py-2 text-xs text-theme-primary outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-theme-main">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-theme-sub text-theme-secondary border-b border-theme-main">
                  <th className="p-3">الموظف</th>
                  <th className="p-3">الوظيفة</th>
                  <th className="p-3">الفرع الحالي</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">نقل لفرع آخر</th>
                  <th className="p-3 text-center">إيقاف / تفعيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-main">
                {filteredStaff.map((m) => (
                  <tr key={m.id} className="hover:bg-theme-sub/60">
                    <td className="p-3 font-extrabold text-theme-primary">{m.name}</td>
                    <td className="p-3 text-theme-secondary">{m.jobTitle || m.hierarchy}</td>
                    <td className="p-3 font-bold text-theme-accent">
                      {centerMap.get(m.centerId) || m.centerId}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          m.status === 'موقوف'
                            ? 'bg-rose-500/20 text-rose-300'
                            : m.status === 'إجازة'
                            ? 'bg-blue-500/20 text-blue-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {m.status || 'نشط'}
                      </span>
                    </td>
                    <td className="p-3">
                      {canTransfer ? (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={transferTargetCenter[m.id] || m.centerId}
                            onChange={(e) =>
                              setTransferTargetCenter((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            className="bg-theme-sub border border-theme-main rounded-lg px-2 py-1 text-[11px] text-theme-primary"
                          >
                            {centers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleTransferStaff(m)}
                            className="liquid-btn px-2.5 py-1 rounded-lg bg-theme-accent text-theme-accent-contrast text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            <span>نقل</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-theme-muted">صلاحية المشرف العام فقط</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => handleToggleStaffStatus(m)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          m.status === 'موقوف'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}
                      >
                        {m.status === 'موقوف' ? 'تفعيل' : 'إيقاف'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SubTab 3: PII Reveal Audit Logs & Authorized Owner-Only Online Attendance Records */}
      {subTab === 'exceptions' && (
        <div className="space-y-5">
          {canSeeDeveloperOnline && (
            <>
              {/* Single Approved Exception Card */}
              <div className="bg-theme-card border-2 border-amber-500/40 rounded-3xl p-5 shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-theme-main pb-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-amber-400" />
                    <div>
                      <h3 className="font-black text-base text-theme-primary">
                        الاستثناءات المعتمدة — صلاحية الحضور الأون لاين
                      </h3>
                      <p className="text-xs text-theme-secondary">
                        مرئي لصاحب الصلاحية فقط — يظهر للبقية كحضور طبيعي بدون أي وسم أو ملاحظة.
                      </p>
                    </div>
                  </div>
                </div>

                {exceptionStaff.map((es) => (
                  <div
                    key={es.id}
                    className="p-4 rounded-2xl bg-theme-sub border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <strong className="text-sm font-black text-theme-primary block">{es.name}</strong>
                      <span className="text-theme-accent font-bold block">
                        {es.jobTitle || es.hierarchy} • {centerMap.get(es.centerId) || es.centerId}
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-theme-muted font-mono" dir="ltr">
                          {revealedPhones[es.id] ? es.phone : maskPhone(es.phone)}
                        </span>
                        {!revealedPhones[es.id] && (
                          <button
                            type="button"
                            onClick={() => handleRevealAdminPhone(es)}
                            className="text-[10px] text-theme-accent underline font-bold cursor-pointer"
                          >
                            👁️ عرض الرقم كاملا
                          </button>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenStaffProfile(es.id)}
                      className="px-4 py-2 rounded-xl bg-theme-accent text-[#0A1020] font-black text-xs cursor-pointer shrink-0"
                    >
                      فتح الملف الشخصي
                    </button>
                  </div>
                ))}
              </div>

              {/* Personal Online Attendance Audit View (Owner Only) */}
              <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-xl space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <h4 className="font-black text-sm text-theme-primary flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-theme-accent" />
                    <span>سجل حركات الحضور الأون لاين الشخصي ({exceptionAttendanceLogs.length})</span>
                  </h4>
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-theme-muted absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={auditSearchQuery}
                      onChange={(e) => setAuditSearchQuery(e.target.value)}
                      placeholder="بحث في السجل الشخصي وكشف الأرقام..."
                      className="w-full bg-theme-sub border border-theme-main rounded-xl pr-9 pl-3 py-2 text-xs text-theme-primary"
                    />
                  </div>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {exceptionAttendanceLogs
                    .filter(
                      (a) =>
                        !auditSearchQuery.trim() ||
                        a.name.includes(auditSearchQuery) ||
                        a.date.includes(auditSearchQuery) ||
                        (a.notes || '').includes(auditSearchQuery)
                    )
                    .map((rec) => (
                      <div
                        key={rec.id}
                        className="p-3 rounded-2xl bg-theme-sub border border-theme-main flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <strong className="text-theme-primary">
                            {rec.name} — {rec.type} ({rec.date} • {rec.timeWithSeconds || rec.time})
                          </strong>
                          <span className="block text-[11px] text-amber-300 font-bold mt-0.5">
                            {rec.exceptionLabel || 'حضور أون لاين'}
                          </span>
                          <span className="block text-[10px] text-theme-muted font-mono mt-0.5" dir="ltr">
                            GPS: {rec.lat !== undefined ? rec.lat.toFixed(5) : '—'},{' '}
                            {rec.lng !== undefined ? rec.lng.toFixed(5) : '—'} | المسافة الفعلية:{' '}
                            {rec.distanceMeters ?? 0}م
                          </span>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-black shrink-0">
                          أون لاين شخصي
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </>
          )}

          {/* NEW ADDITION - لا تمسح القديم: Developer Online Administrative Attendance Log (Visible to General Supervisors & Developer ONLY) */}
          {canSeeDeveloperOnline && (
            <div className="bg-theme-card border-2 border-indigo-500/40 rounded-3xl p-5 shadow-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-theme-main pb-2.5">
                <div>
                  <h4 className="font-black text-sm text-theme-primary">
                    سجل الحضور الأون لاين لمطور النظام — حضور اداري اون لاين - مطور النظام ({exceptionalRecords.length})
                  </h4>
                  <p className="text-[11px] text-theme-secondary mt-0.5">
                    يظهر للمشرف العام ومطور النظام فقط ولا يظهر للموظفين العاديين أو مديري الفروع.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-black">
                  اسامه حسن علي الصماد • مطور برنامج kadroooon ومدير نظام
                </span>
              </div>
              {exceptionalRecords.length === 0 ? (
                <p className="text-center text-theme-muted py-4 text-xs font-bold">
                  لا توجد سجلات حضور أون لاين لمطور النظام بعد.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {exceptionalRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-3 rounded-2xl bg-theme-sub border border-indigo-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <strong className="text-theme-primary block">
                          {rec.staffName} — {rec.type} ({rec.label || 'حضور اداري اون لاين - مطور النظام'})
                        </strong>
                        <span className="text-[11px] text-theme-secondary block mt-0.5">
                          {rec.reason}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-theme-muted text-left tabular-nums">
                        <span className="block">{rec.date} • {rec.timeWithSeconds || rec.time}</span>
                        <span>{rec.locationLabel || 'Online'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Searchable PII Reveal Audit Log */}
          <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-xl space-y-3">
            <h4 className="font-black text-sm text-theme-primary flex items-center gap-2 border-b border-theme-main pb-2.5">
              <Eye className="w-4 h-4 text-blue-400" />
              <span>سجل رقابة عرض الموبايل والمرفقات ({piiAuditLogs.length})</span>
            </h4>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
              {piiAuditLogs.filter(
                (log) =>
                  !auditSearchQuery.trim() ||
                  log.message.includes(auditSearchQuery) ||
                  log.staffName.includes(auditSearchQuery) ||
                  log.revealedBy.includes(auditSearchQuery)
              ).length === 0 ? (
                <p className="text-center text-theme-muted py-4 font-bold">
                  لم يتم تسجيل أي عمليات كشف للموبايل أو المرفقات بعد.
                </p>
              ) : (
                piiAuditLogs
                  .filter(
                    (log) =>
                      !auditSearchQuery.trim() ||
                      log.message.includes(auditSearchQuery) ||
                      log.staffName.includes(auditSearchQuery) ||
                      log.revealedBy.includes(auditSearchQuery)
                  )
                  .map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl bg-theme-sub border border-theme-main flex items-center justify-between gap-2"
                    >
                      <span className="text-theme-primary font-bold">{log.message}</span>
                      <span className="text-[10px] font-mono text-theme-muted shrink-0">
                        {new Date(log.revealedAt).toLocaleTimeString('ar-EG')}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 4: Version Generator Center (Developer & General Manager Exclusive) */}
      {subTab === 'versions' && canGenerateVersions && (
        <VersionGeneratorTab
          staff={staff}
          archivedStaff={archivedStaff}
          archiveLogs={archiveLogs}
          centers={centers}
          attendance={attendance}
          appLinks={appLinks}
          connectionState={connectionState}
          storageStats={storageStats}
          currentUser={currentUser}
          onCreateLink={onCreateLink}
          onToggleLinkActive={onToggleLinkActive}
          onChangeLinkRole={onChangeLinkRole}
          onRenewActivationCode={onRenewActivationCode}
          onDeleteLink={onDeleteLink}
          onLaunchLinkPreview={onLaunchLinkPreview}
          onQuickAddStaff={onQuickAddStaff}
          onArchiveStaff={onArchiveStaff}
          onRestoreStaff={onRestoreStaff}
          onShowToast={onShowToast}
        />
      )}

      {/* SubTab 5: Maintenance */}
      {subTab === 'maintenance' && (
        <MaintenanceTab
          storageStats={storageStats}
          attendance={attendance}
          staff={staff}
          centers={centers}
          backups={backups}
          reports={reports}
          compressPhotosOnUpload={compressPhotosOnUpload}
          onToggleCompressPhotos={onToggleCompressPhotos}
          onRunCleanupAction={onRunCleanupAction}
          onPreviewCleanupAction={onPreviewCleanupAction}
          onExportBackup={onExportBackup}
          onExportFullBackupNow={onExportFullBackupNow}
          onTriggerMidnightBackup={onTriggerMidnightBackup}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
