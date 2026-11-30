import React, { useState, useMemo } from 'react';
import {
  Staff,
  Center,
  GeneratedAppLink,
  VersionRoleType,
  FirebaseConnectionState,
  FirebaseStorageStats,
  AttendanceRecord,
  UserAccount,
  StaffArchiveLog,
  FIXED_JOB_TITLES,
} from '../types';
import {
  Link2,
  Send,
  Copy,
  Phone,
  MessageSquare,
  Power,
  Trash2,
  UserCheck,
  Building2,
  HardDrive,
  Cloud,
  Sparkles,
  ExternalLink,
  Search,
  ShieldAlert,
  KeyRound,
  RefreshCw,
  UserPlus,
  Archive,
  RotateCcw,
  Lock,
} from 'lucide-react';
import { canAccessVersionGenerator, canManageVersionCopies } from '../utils/authCheck';
import { maskNationalId, normalizeStaffNationalId } from '../utils/privacy';
import { parseEgyptianNationalId } from '../utils/egyptianId';

interface VersionGeneratorTabProps {
  staff: Staff[];
  archivedStaff?: Staff[];
  archiveLogs?: StaffArchiveLog[];
  centers: Center[];
  attendance: AttendanceRecord[];
  appLinks: GeneratedAppLink[];
  connectionState: FirebaseConnectionState;
  storageStats: FirebaseStorageStats;
  currentUser?: UserAccount | null;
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
  onQuickAddStaff?: (newStaff: Omit<Staff, 'id'>) => void;
  onArchiveStaff?: (staffId: number, reason?: string) => void;
  onRestoreStaff?: (staffId: number) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const ROLE_OPTIONS: Array<{ value: VersionRoleType; label: string; shortLabel: string }> = [
  { value: 'نسخة أخصائي', label: 'نسخة أخصائي (تسجيل وحسابه + استكمال بياناته)', shortLabel: 'نسخة أخصائي' },
  { value: 'نسخة مدير', label: 'نسخة مدير (إدارة فرعه فقط)', shortLabel: 'نسخة مدير' },
  { value: 'نسخة عامل', label: 'نسخة عامل (قراءة الحضور والملف بدون مرتبات)', shortLabel: 'نسخة عامل' },
  {
    value: 'نسخة لجهاز المركز لتسجيل الحضور عليها',
    label: 'نسخة لجهاز المركز لتسجيل الحضور عليها (كشك الفرع)',
    shortLabel: 'جهاز المركز للحضور',
  },
  { value: 'نسخة مركز', label: 'نسخة مركز (حساب فرع كامل)', shortLabel: 'نسخة مركز' },
  { value: 'متابع', label: 'متابع (مشاهدة الفروع الـ 4 قراءة فقط بدون تعديل أو مرتبات)', shortLabel: 'متابع (قراءة فقط)' },
  { value: 'مدير عام', label: 'مدير عام (إشراف مركزي كامل على كل الفروع)', shortLabel: 'مدير عام' },
];

const LEGACY_ROLE_OPTIONS: Array<{ value: VersionRoleType; label: string }> = [
  { value: 'موظف', label: 'موظف (توافق سابق)' },
  { value: 'مدير فرع', label: 'مدير فرع (توافق سابق)' },
  { value: 'مشرف', label: 'مشرف (توافق سابق)' },
  { value: 'أدمن', label: 'أدمن (مطور)' },
];

export const VersionGeneratorTab: React.FC<VersionGeneratorTabProps> = ({
  staff,
  archivedStaff = [],
  archiveLogs = [],
  centers,
  attendance,
  appLinks,
  connectionState,
  storageStats,
  currentUser,
  onCreateLink,
  onToggleLinkActive,
  onChangeLinkRole,
  onRenewActivationCode,
  onDeleteLink,
  onLaunchLinkPreview,
  onQuickAddStaff,
  onArchiveStaff,
  onRestoreStaff,
  onShowToast,
}) => {
  const hasExclusiveAccess = canAccessVersionGenerator(currentUser);
  const isDeveloperOnly = canManageVersionCopies(currentUser);
  const [selectedStaffId, setSelectedStaffId] = useState<number>(staff[0]?.id || 1);
  const [selectedCenterId, setSelectedCenterId] = useState<string>(
    centers[0]?.id || 'ABADEYA-005'
  );
  const [selectedRoleType, setSelectedRoleType] = useState<VersionRoleType>('نسخة أخصائي');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'activated' | 'pending'>('all');

  // Quick Add Staff inline state
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [qaName, setQaName] = useState('');
  const [qaPhone, setQaPhone] = useState('');
  const [qaWhatsapp, setQaWhatsapp] = useState('');
  const [qaCenterId, setQaCenterId] = useState<string>(centers[0]?.id || 'ABADEYA-005');
  const [qaJobTitle, setQaJobTitle] = useState<string>(FIXED_JOB_TITLES[1]);
  const [qaNationalId, setQaNationalId] = useState('');
  const [qaBankAccount, setQaBankAccount] = useState('');
  const [qaSalary, setQaSalary] = useState('');

  // Soft Archive state
  const [archiveTargetId, setArchiveTargetId] = useState<number>(staff[0]?.id || 0);
  const [archiveReason, setArchiveReason] = useState('');

  const centerMap = useMemo(() => new Map(centers.map((c) => [c.id, c])), [centers]);
  const todayStr = new Date().toISOString().slice(0, 10);

  // Quick Control Stats
  const todayPresentCount = useMemo(
    () =>
      new Set(
        attendance
          .filter((a) => a.date === todayStr && a.type === 'حضور')
          .map((a) => a.name)
      ).size,
    [attendance, todayStr]
  );
  const overallRate =
    staff.length > 0 ? Math.round((todayPresentCount / staff.length) * 100) : 0;

  if (!hasExclusiveAccess) {
    return (
      <div className="max-w-xl mx-auto bg-theme-card border-2 border-rose-500/40 rounded-3xl p-6 text-center space-y-3 shadow-2xl">
        <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
        <h2 className="text-lg font-black text-theme-primary">
          صلاحية مقيدة — مركز توليد النسخ (kadroooon)
        </h2>
        <p className="text-xs text-theme-secondary leading-relaxed">
          مركز توليد النسخ وتجديد أكواد التفعيل وإدارة الأرشفة متاح حصرياً للمطور (أسامة حسن الصماد) والمدير العام (د. محمد صلاح / أ. نسرين رياض) فقط.
        </p>
      </div>
    );
  }

  const selectedEmployee = staff.find((s) => s.id === selectedStaffId) || staff[0];

  const buildShareUrl = (token: string, copyCode?: string) => {
    const codePart = copyCode ? `&c=${encodeURIComponent(copyCode)}` : '';
    return `https://kadroooon.ai.studio/?v=${encodeURIComponent(token)}${codePart}`;
  };

  const formatLedgerDate = (iso?: string) => {
    if (!iso) return 'لم يُفعّل بعد';
    try {
      return new Date(iso).toLocaleString('ar-EG', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso.slice(0, 16);
    }
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDeveloperOnly) {
      onShowToast('إرسال النسخ وتفعيلها وإلغاؤها صلاحية حصرية للمطور فقط.', 'error');
      return;
    }
    if (!selectedEmployee) {
      onShowToast('يرجى إضافة موظفين أولاً لتوليد نسخة لهم.', 'error');
      return;
    }
    const created = onCreateLink({
      staffMember: selectedEmployee,
      centerId: selectedCenterId || selectedEmployee.centerId,
      roleType: selectedRoleType,
    });
    const url = buildShareUrl(created.token, created.copyCode);
    navigator.clipboard?.writeText(url).catch(() => {});
    onShowToast(
      `تم توليد نسخة (${created.roleType}) لـ (${created.employeeName}) بكود (${created.copyCode || created.activationCode}) — رابط الدخول جاهز وتم نسخه!`,
      'success'
    );
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQuickAddStaff) return;
    if (!qaName.trim() || !qaPhone.trim()) {
      onShowToast('يرجى إدخال الاسم ورقم الموبايل على الأقل.', 'error');
      return;
    }

    const parsedNid = parseEgyptianNationalId(qaNationalId.trim());
    const nidFields = normalizeStaffNationalId(qaNationalId.trim());
    const hierarchy =
      qaJobTitle === 'مدير عام'
        ? 'مدير عام'
        : qaJobTitle === 'مدير فني واداري'
        ? 'مدير المركز'
        : qaJobTitle.includes('عامل')
        ? 'خدمات معاونة'
        : 'أخصائي';

    onQuickAddStaff({
      name: qaName.trim(),
      phone: qaPhone.trim(),
      whatsapp: (qaWhatsapp || qaPhone).trim(),
      centerId: qaJobTitle === 'مدير عام' ? 'CENTRAL-ADMIN' : qaCenterId,
      hierarchy,
      jobTitle: qaJobTitle,
      spec: qaJobTitle,
      salary: qaSalary ? Number(qaSalary) : undefined,
      bankAccountNumber: qaBankAccount.trim() || undefined,
      birthDate: parsedNid?.birthDate || undefined,
      governorate: parsedNid?.governorate || 'البحيرة',
      status: 'نشط',
      ...nidFields,
    });

    setQaName('');
    setQaPhone('');
    setQaWhatsapp('');
    setQaNationalId('');
    setQaBankAccount('');
    setQaSalary('');
    setShowQuickAdd(false);
  };

  const formatWaNumber = (phone: string) => {
    const clean = (phone || '').replace(/\D/g, '');
    if (clean.startsWith('0')) return '2' + clean;
    if (clean.startsWith('2')) return clean;
    return '20' + clean;
  };

  const filteredLinks = appLinks.filter((l) => {
    const isLinkActive = l.isActive !== false;
    if (statusFilter === 'activated' && !isLinkActive) return false;
    if (statusFilter === 'pending' && isLinkActive) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      l.employeeName.toLowerCase().includes(q) ||
      l.phone.includes(q) ||
      l.roleType.toLowerCase().includes(q) ||
      (l.username || '').toLowerCase().includes(q) ||
      (l.deviceType || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Developer & General Manager Quick Control Panel */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
        <div className="bg-theme-card border border-theme-main rounded-2xl p-4 shadow">
          <span className="text-theme-muted block">عدد الفروع</span>
          <strong className="text-2xl font-black text-theme-primary flex items-center gap-1.5 mt-1">
            <Building2 className="w-5 h-5 text-theme-accent" />
            <span>{centers.length}</span>
          </strong>
        </div>

        <div className="bg-theme-card border border-theme-main rounded-2xl p-4 shadow">
          <span className="text-theme-muted block">عدد الموظفين النشطين</span>
          <strong className="text-2xl font-black text-theme-primary flex items-center gap-1.5 mt-1">
            <UserCheck className="w-5 h-5 text-emerald-400" />
            <span>{staff.length}</span>
          </strong>
        </div>

        <div className="bg-theme-card border border-theme-main rounded-2xl p-4 shadow">
          <span className="text-theme-muted block">نسبة الحضور الكلية</span>
          <strong className="text-2xl font-black text-emerald-400 mt-1 block">
            {overallRate}%
          </strong>
        </div>

        <div className="bg-theme-card border border-theme-main rounded-2xl p-4 shadow">
          <span className="text-theme-muted block">حالة Firebase</span>
          <strong className="text-sm font-black mt-2 flex items-center gap-1.5 text-theme-primary">
            <Cloud className="w-4 h-4 text-theme-accent" />
            <span>
              {connectionState === 'connected'
                ? '🟢 متصل'
                : connectionState === 'syncing'
                ? '🟡 جاري المزامنة'
                : '🔴 أوفلاين'}
            </span>
          </strong>
        </div>

        <div className="bg-theme-card border border-theme-main rounded-2xl p-4 shadow col-span-2 sm:col-span-1">
          <span className="text-theme-muted block">حالة المساحة (1 GB)</span>
          <strong
            className={`text-sm font-black mt-2 flex items-center gap-1.5 ${
              storageStats.isCritical95
                ? 'text-rose-400'
                : storageStats.isWarning80
                ? 'text-amber-400'
                : 'text-emerald-400'
            }`}
          >
            <HardDrive className="w-4 h-4" />
            <span>{storageStats.percent}% مستخدم</span>
          </strong>
        </div>
      </div>

      {/* Main Generator Card */}
      <div className="bg-theme-card border-2 border-theme-accent/40 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-theme-main pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-theme-accent text-[#0A1020] flex items-center justify-center font-black shadow-lg shrink-0">
              <Link2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-black text-theme-primary">
                مركز توليد النسخ — kadroooon
              </h2>
              <p className="text-xs text-theme-secondary mt-0.5">
                إصدار رابط مخصص (<span dir="ltr" className="font-mono">kadroooon.ai.studio/?v=...</span>) + اسم مستخدم + كود تفعيل لمرة واحدة يقترن بجهاز واحد فقط
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isDeveloperOnly && onQuickAddStaff && (
              <button
                type="button"
                onClick={() => setShowQuickAdd((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ إضافة موظف سريع</span>
              </button>
            )}
            <span className="text-[11px] bg-theme-accent-light text-theme-accent border border-theme-accent/30 px-3 py-1 rounded-full font-black">
              إرسال وتفعيل وإلغاء النسخ: حصري لمطور النظام فقط
            </span>
          </div>
        </div>

        {!isDeveloperOnly && (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 font-bold flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              وضع عرض فقط: مطور برنامج kadroooon (اسامه حسن علي الصماد) فقط هو من يرسل النسخ ويفعّلها ويلغيها من سجل النسخ.
            </span>
          </div>
        )}

        {/* Inline Quick Add Employee Panel */}
        {showQuickAdd && onQuickAddStaff && (
          <form
            onSubmit={handleQuickAddSubmit}
            className="bg-theme-sub border border-emerald-500/30 rounded-2xl p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <strong className="text-emerald-300 font-black flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" />
                <span>إضافة موظف سريع إلى kadroooon (تشفير تلقائي للرقم القومي)</span>
              </strong>
              <button
                type="button"
                onClick={() => setShowQuickAdd(false)}
                className="text-theme-muted hover:text-theme-primary font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                type="text"
                placeholder="الاسم رباعي *"
                value={qaName}
                onChange={(e) => setQaName(e.target.value)}
                className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                required
              />
              <input
                type="tel"
                dir="ltr"
                placeholder="رقم الموبايل *"
                value={qaPhone}
                onChange={(e) => setQaPhone(e.target.value)}
                className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
                required
              />
              <select
                value={qaCenterId}
                onChange={(e) => setQaCenterId(e.target.value)}
                className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
              >
                {centers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={qaJobTitle}
                onChange={(e) => setQaJobTitle(e.target.value)}
                className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
              >
                {FIXED_JOB_TITLES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value="مدير عام">مدير عام</option>
              </select>
              <input
                type="text"
                dir="ltr"
                placeholder="الرقم القومي (14 رقم - يُشفر تلقائياً)"
                value={qaNationalId}
                onChange={(e) => setQaNationalId(e.target.value)}
                className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
              />
              <input
                type="text"
                dir="ltr"
                placeholder="رقم الحساب البنكي (اختياري)"
                value={qaBankAccount}
                onChange={(e) => setQaBankAccount(e.target.value)}
                className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
              />
              <input
                type="number"
                placeholder="المرتب الشهري (اختياري)"
                value={qaSalary}
                onChange={(e) => setQaSalary(e.target.value)}
                className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
              />
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black p-2.5 rounded-xl cursor-pointer"
              >
                حفظ الموظف في الكادر
              </button>
            </div>
          </form>
        )}

        {isDeveloperOnly && (
        <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
          <div>
            <label className="text-theme-secondary font-bold block mb-1.5">
              1. اختر الموظف:
            </label>
            <select
              value={selectedStaffId}
              onChange={(e) => {
                const id = Number(e.target.value);
                setSelectedStaffId(id);
                const emp = staff.find((s) => s.id === id);
                if (emp) setSelectedCenterId(emp.centerId);
              }}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-3 rounded-xl"
            >
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.phone ? `(${s.phone})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-theme-secondary font-bold block mb-1.5">
              2. اختر الفرع:
            </label>
            <select
              value={selectedCenterId}
              onChange={(e) => setSelectedCenterId(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-3 rounded-xl"
            >
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-theme-secondary font-bold block mb-1.5">
              3. نوع النسخة والصلاحية:
            </label>
            <select
              value={selectedRoleType}
              onChange={(e) => setSelectedRoleType(e.target.value as VersionRoleType)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-3 rounded-xl"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="bg-theme-accent hover:opacity-90 text-[#0A1020] font-black py-3 px-4 rounded-xl text-xs sm:text-sm transition shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95"
          >
            <Sparkles className="w-4 h-4" />
            <span>إصدار وإرسال نسخة</span>
          </button>
        </form>
        )}

        <div className="bg-theme-sub/80 border border-theme-main rounded-2xl p-3 text-[11px] text-theme-secondary flex flex-wrap items-center justify-between gap-2">
          <span>
            ✅ كل النسخ القديمة والجديدة مفعّلة تلقائياً بالفاير باس والمزامنة على حساب المطور؛ وعند أول فتح تظهر شاشة إنشاء الحساب (الاسم + الباسوورد + الفرع + الموبايل) وتقترن بالجهاز الأول فقط.
          </span>
          <span className="text-theme-muted font-bold">
            حصرية الإرسال والتفعيل والإلغاء: المطور فقط
          </span>
        </div>
      </div>

      {/* Generated Versions Ledger (سجل النسخ) */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-theme-main pb-3">
          <div>
            <h3 className="font-black text-base text-theme-primary">
              سجل النسخ المرسلة والتفعيل ({filteredLinks.length})
            </h3>
            <p className="text-xs text-theme-muted">
              متابعة: اسم الموظف، الفرع، رقم الموبايل، تاريخ الإرسال، تاريخ التفعيل، نوع الجهاز، وحالة النسخة (مفعلة تلقائياً على حساب المطور)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1 bg-theme-sub p-1 rounded-xl border border-theme-main text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                  statusFilter === 'all' ? 'bg-theme-accent text-theme-accent-contrast font-black' : 'text-theme-secondary'
                }`}
              >
                الكل
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('activated')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                  statusFilter === 'activated' ? 'bg-emerald-600 text-white font-black' : 'text-theme-secondary'
                }`}
              >
                مفعلة
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('pending')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                  statusFilter === 'pending' ? 'bg-rose-600 text-white font-black' : 'text-theme-secondary'
                }`}
              >
                ملغاة
              </button>
            </div>

            <div className="relative flex-1 sm:w-60">
              <Search className="w-4 h-4 text-theme-muted absolute right-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم أو الفرع أو الموبايل..."
                className="w-full bg-theme-sub border border-theme-main text-theme-primary pr-9 pl-3 py-2 rounded-xl text-xs"
              />
            </div>
          </div>
        </div>

        {filteredLinks.length === 0 ? (
          <div className="text-center py-10 text-theme-muted text-xs">
            لا توجد نسخ مطابقة في سجل النسخ حتى الآن.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredLinks.map((link) => {
              const center = centerMap.get(link.centerId);
              const shareUrl = buildShareUrl(link.token, link.copyCode);
              const displayCopyCode = link.copyCode || link.activationCode || '';
              const waNum = formatWaNumber(link.whatsapp || link.phone);
              const isCopyActivated = link.isActive !== false;
              const hasUnauthorizedAlert = Number(link.unauthorizedAttemptCount || 0) > 0;
              const statusLabel = isCopyActivated ? 'مفعلة' : 'ملغاة / موقوفة';
              const waMessage = encodeURIComponent(
                `مرحباً ${link.employeeName}\n` +
                  `تم إصدار نسختك الخاصة في نظام kadroooon - مراكز تأهيل البحيرة\n` +
                  `الفرع: ${center?.name || link.centerId}\n` +
                  `الصلاحية: ${link.roleType}\n` +
                  (displayCopyCode ? `كود النسخة الفريد: ${displayCopyCode}\n` : '') +
                  `رابط الدخول (يعمل تلقائياً بدون إيميل):\n${shareUrl}`
              );
              const smsBody = encodeURIComponent(
                `kadroooon - (${link.roleType}) ${displayCopyCode ? `كود: ${displayCopyCode} ` : ''}الرابط: ${shareUrl}`
              );

              return (
                <div
                  key={link.id}
                  className={`p-4 rounded-2xl border transition space-y-3 ${
                    link.isActive
                      ? 'bg-theme-sub border-theme-main'
                      : 'bg-rose-500/5 border-rose-500/40 opacity-80'
                  }`}
                >
                  {/* Top Info Row */}
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center gap-3">
                      {link.photoUrl ? (
                        <img
                          src={link.photoUrl}
                          alt={link.employeeName}
                          className="w-11 h-11 rounded-2xl object-cover border border-theme-accent/40 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl bg-theme-accent-light text-theme-accent font-black text-base flex items-center justify-center border border-theme-accent/30 shrink-0">
                          {link.employeeName.slice(0, 2)}
                        </div>
                      )}
                      <div>
                        <h4 className="font-black text-sm text-theme-primary">
                          {link.employeeName}
                        </h4>
                        <p className="text-[11px] text-theme-secondary">
                          {center?.name || link.centerId} •{' '}
                          <span className="font-mono" dir="ltr">
                            {link.phone || 'لم يُسجل بعد'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-black px-2.5 py-1 rounded-full border shrink-0 ${
                        isCopyActivated
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : !link.isActive
                          ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {isCopyActivated ? '🟢 مفعلة' : '🔴 ملغاة'}
                    </span>
                  </div>

                  {/* Full 7-Field Sent Copy Ledger Metadata */}
                  <div className="bg-theme-card border border-theme-main rounded-xl p-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                    <div>
                      <span className="text-theme-muted block text-[10px]">اسم الموظف</span>
                      <strong className="text-theme-primary font-black">{link.employeeName}</strong>
                    </div>
                    <div>
                      <span className="text-theme-muted block text-[10px]">الفرع</span>
                      <strong className="text-theme-primary font-bold">{center?.name || link.centerId}</strong>
                    </div>
                    <div>
                      <span className="text-theme-muted block text-[10px]">رقم الموبايل</span>
                      <strong className="font-mono text-theme-primary" dir="ltr">{link.phone || 'غير مسجل'}</strong>
                    </div>
                    <div>
                      <span className="text-theme-muted block text-[10px]">حالة النسخة</span>
                      <strong className={isCopyActivated ? 'text-emerald-400 font-black' : 'text-rose-400 font-black'}>
                        {statusLabel}
                      </strong>
                    </div>
                    <div>
                      <span className="text-theme-muted block text-[10px]">تاريخ الإرسال</span>
                      <strong className="text-theme-secondary font-mono text-[10px]">{formatLedgerDate(link.createdAt)}</strong>
                    </div>
                    <div>
                      <span className="text-theme-muted block text-[10px]">تاريخ التفعيل</span>
                      <strong className="text-theme-secondary font-mono text-[10px]">
                        {formatLedgerDate(link.activatedAt || link.createdAt)}
                      </strong>
                    </div>
                    <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-theme-main/60">
                      <span className="text-theme-muted">
                        نوع الجهاز:{' '}
                        <strong className="text-theme-primary font-bold">
                          {link.deviceType || (link.boundDeviceId ? `جهاز مقترن (${link.boundDeviceId.slice(0, 10)})` : 'مفعلة — بانتظار تسجيل الجهاز الأول')}
                        </strong>
                      </span>
                      {displayCopyCode && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(displayCopyCode);
                            onShowToast(`تم نسخ الكود الفريد (${displayCopyCode}) بنجاح!`, 'success');
                          }}
                          className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono font-black flex items-center gap-1 cursor-pointer hover:bg-emerald-500/25"
                          title="اضغط لنسخ كود النسخة الفريد"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>كود فريد: {displayCopyCode}</span>
                        </button>
                      )}
                      {isDeveloperOnly && onRenewActivationCode && link.boundDeviceId && (
                        <button
                          type="button"
                          onClick={() => onRenewActivationCode(link.id)}
                          className="text-theme-accent hover:underline font-black flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>فك الارتباط / تجديد</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Security Alert if someone tried to open this copy on another device */}
                  {hasUnauthorizedAlert && (
                    <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-[11px] text-rose-300 font-bold flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-rose-200 block">
                          🚨 تنبيه محاولة فتح من جهاز آخر ({link.unauthorizedAttemptCount} مرة)
                        </strong>
                        <span>
                          الجهاز المحظور: {link.lastUnauthorizedDevice || 'جهاز غير معروف'} • آخر محاولة: {formatLedgerDate(link.lastUnauthorizedAttemptAt)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Role Switcher & Share URL */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-theme-muted font-bold">الصلاحية:</span>
                    {isDeveloperOnly ? (
                      <select
                        value={link.roleType}
                        onChange={(e) =>
                          onChangeLinkRole(link.id, e.target.value as VersionRoleType)
                        }
                        className="bg-theme-card border border-theme-main text-theme-primary font-bold px-2.5 py-1 rounded-lg max-w-[200px]"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.shortLabel}
                          </option>
                        ))}
                        <optgroup label="صلاحيات سابقة">
                          {LEGACY_ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    ) : (
                      <strong className="text-theme-primary">{link.roleType}</strong>
                    )}
                    <span className="text-theme-muted font-mono text-[10px] truncate max-w-[190px]" dir="ltr">
                      {shareUrl}
                    </span>
                  </div>

                  {/* Send Actions Row (Developer Only) */}
                  {isDeveloperOnly && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-bold">
                      <a
                        href={`https://wa.me/${waNum}?text=${waMessage}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 py-2 px-2 rounded-xl flex items-center justify-center gap-1 transition"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>إرسال واتساب</span>
                      </a>

                      <a
                        href={`sms:${link.phone}?body=${smsBody}`}
                        className="bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 py-2 px-2 rounded-xl flex items-center justify-center gap-1 transition"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>إرسال SMS</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(shareUrl);
                          onShowToast('تم نسخ رابط النسخة المخصصة (kadroooon.ai.studio) بنجاح!', 'success');
                        }}
                        className="bg-theme-card hover:border-theme-accent text-theme-primary border border-theme-main py-2 px-2 rounded-xl flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 text-theme-accent" />
                        <span>نسخ اللينك</span>
                      </button>

                      <a
                        href={`tel:${link.phone}`}
                        className="bg-theme-accent-light hover:bg-theme-accent text-theme-accent hover:text-[#0A1020] border border-theme-accent/30 py-2 px-2 rounded-xl flex items-center justify-center gap-1 transition"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>اتصال بالموظف</span>
                      </a>
                    </div>
                  )}

                  {/* Developer Controls: Preview / Activate-Revoke / Delete */}
                  {isDeveloperOnly && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-theme-main text-[11px]">
                      <button
                        type="button"
                        onClick={() => onLaunchLinkPreview(link.token)}
                        className="text-theme-accent hover:underline font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>معاينة فتح هذه النسخة</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleLinkActive(link.id)}
                          className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer border ${
                            link.isActive
                              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30 hover:bg-amber-500 hover:text-black'
                              : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500 hover:text-white'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{link.isActive ? 'إلغاء / إيقاف' : 'تفعيل النسخة'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteLink(link.id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Staff Soft-Archive & Recovery Log Section */}
      {(onArchiveStaff || onRestoreStaff || archivedStaff.length > 0 || archiveLogs.length > 0) && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-theme-main pb-3">
            <div className="flex items-center gap-2.5">
              <Archive className="w-5 h-5 text-amber-400" />
              <div>
                <h3 className="font-black text-base text-theme-primary">
                  سجل أرشفة واستعادة الموظفين (أرشفة آمنة بدون حذف نهائي)
                </h3>
                <p className="text-xs text-theme-muted">
                  أي موظف يتم إزالته من الكادر ينتقل إلى الأرشيف مع إمكانية الاستعادة الفورية وسجل كامل للعمليات
                </p>
              </div>
            </div>
            <span className="text-[11px] font-black px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              المؤرشفون حالياً: {archivedStaff.length}
            </span>
          </div>

          {onArchiveStaff && staff.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-theme-sub p-3.5 rounded-2xl border border-theme-main">
              <select
                value={archiveTargetId || staff[0]?.id || 0}
                onChange={(e) => setArchiveTargetId(Number(e.target.value))}
                className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {centerMap.get(s.centerId)?.name || s.centerId}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={archiveReason}
                onChange={(e) => setArchiveReason(e.target.value)}
                placeholder="سبب الأرشفة (مثال: انتهاء ندب / إجازة طويلة)..."
                className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl"
              />
              <button
                type="button"
                onClick={() => {
                  const target = archiveTargetId || staff[0]?.id;
                  if (!target) return;
                  onArchiveStaff(target, archiveReason.trim() || 'أرشفة من مركز التحكم');
                  setArchiveReason('');
                }}
                className="bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black border border-amber-500/40 font-black p-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Archive className="w-4 h-4" />
                <span>أرشفة الموظف مؤقتاً</span>
              </button>
            </div>
          )}

          {archivedStaff.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {archivedStaff.map((emp) => (
                <div
                  key={emp.id}
                  className="p-3.5 rounded-2xl bg-theme-sub border border-amber-500/30 flex items-center justify-between gap-3"
                >
                  <div>
                    <strong className="text-theme-primary font-black block">{emp.name}</strong>
                    <span className="text-[11px] text-theme-secondary block">
                      {centerMap.get(emp.centerId)?.name || emp.centerId} •{' '}
                      <span dir="ltr" className="font-mono">
                        {maskNationalId(emp.nationalId, emp.nationalIdEncrypted)}
                      </span>
                    </span>
                    <span className="text-[10px] text-amber-300 block mt-0.5">
                      السبب: {emp.archiveReason || 'أرشفة مؤقتة'} • بواسطة: {emp.archivedBy || 'الإدارة'}
                    </span>
                  </div>
                  {onRestoreStaff && (
                    <button
                      type="button"
                      onClick={() => onRestoreStaff(emp.id)}
                      className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 font-black flex items-center gap-1 shrink-0 cursor-pointer transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة الموظف</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {archiveLogs.length > 0 && (
            <div className="space-y-1.5 max-h-44 overflow-y-auto text-[11px]">
              {archiveLogs.slice(0, 20).map((log) => (
                <div
                  key={log.id}
                  className="px-3 py-2 rounded-xl bg-theme-sub border border-theme-main flex items-center justify-between gap-2"
                >
                  <span>
                    <strong className={log.action === 'archive' ? 'text-amber-300' : 'text-emerald-300'}>
                      {log.action === 'archive' ? '📦 أرشفة' : '♻️ استعادة'}:
                    </strong>{' '}
                    <span className="font-bold text-theme-primary">{log.staffName}</span>{' '}
                    {log.reason ? `(${log.reason})` : ''} — بواسطة {log.performedBy}
                  </span>
                  <span className="font-mono text-[10px] text-theme-muted shrink-0">
                    {new Date(log.performedAt).toLocaleString('ar-EG')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
