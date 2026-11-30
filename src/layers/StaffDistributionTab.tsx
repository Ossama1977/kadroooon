// NEW ADDITION - لا تمسح القديم
// Dedicated "توزيع الموظفين" (Staff Distribution) Page + Official Decree 463 Sync + Central Admin Transfer Approval Workflow

import React, { useMemo, useState } from 'react';
import {
  Center,
  Staff,
  StaffTransferRecord,
  UserAccount,
} from '../types';
import {
  DECREE_463_CENTERS,
  DECREE_463_META,
  DECREE_463_STAFF,
  getBranchLabelForDistribution,
  getDirectManagerForStaff,
} from './decree463Seed';
import {
  canTransferStaffBetweenBranches,
  isCentralAdminUser,
  isCentralSupervisorOnly,
  isObserverUser,
} from '../utils/authCheck';
import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';

interface StaffDistributionTabProps {
  staff: Staff[];
  centers: Center[];
  transfers: StaffTransferRecord[];
  currentUser: UserAccount;
  onSyncDecree463Seed?: (seedCenters: Center[], seedStaff: Staff[]) => Promise<void> | void;
  onRequestTransfer: (payload: Omit<StaffTransferRecord, 'id' | 'status' | 'createdAt'>) => Promise<void> | void;
  onDecideTransfer: (transferId: string, approve: boolean) => Promise<void> | void;
  onOpenStaffProfile: (staffId: number) => void;
  onShowToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const StaffDistributionTab: React.FC<StaffDistributionTabProps> = ({
  staff,
  centers,
  transfers,
  currentUser,
  onSyncDecree463Seed,
  onRequestTransfer,
  onDecideTransfer,
  onOpenStaffProfile,
  onShowToast,
}) => {
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [syncingDecree, setSyncingDecree] = useState(false);

  // Transfer Request Modal
  const [transferTargetStaff, setTransferTargetStaff] = useState<Staff | null>(null);
  const [transferToCenterId, setTransferToCenterId] = useState(centers[0]?.id || 'ABADEYA-005');
  const [transferReason, setTransferReason] = useState('');

  const isObserver = isObserverUser(currentUser);
  const isCentralAdmin = !isObserver && (isCentralSupervisorOnly(currentUser) || isCentralAdminUser(currentUser));
  const canTransferBetweenBranches = canTransferStaffBetweenBranches(currentUser);
  const isBranchManager = !isObserver && !isCentralAdmin && (currentUser.role === 'manager' || currentUser.isBranchAccount);

  const branchSummary = useMemo(() => {
    const groups = [
      { id: 'CENTRAL-ADMIN', label: 'الإدارة المركزية (مشرف عام)', target: 2 },
      { id: 'ABADEYA-005', label: 'م. ش. الابعادية بدمنهور', target: 8 },
      { id: 'ITAY-001', label: 'م. ش. ايتاي البارود', target: 8 },
      { id: 'BEREEM-003', label: 'م. ش. بريم بكوم حماده', target: 6 },
      { id: 'RASHID-004', label: 'م. ش. رشيد', target: 1 },
    ];
    return groups.map((g) => ({
      ...g,
      count: staff.filter((s) => s.centerId === g.id && !s.isArchived).length,
    }));
  }, [staff]);

  const filteredStaff = useMemo(() => {
    return staff
      .filter((s) => !s.isArchived)
      .filter((s) => {
        if (!isCentralAdmin && !isObserver && currentUser.centerId) {
          if (s.centerId !== currentUser.centerId) return false;
        }
        if (branchFilter !== 'all' && s.centerId !== branchFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            (s.jobTitle || '').toLowerCase().includes(q) ||
            (s.hierarchy || '').toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [staff, branchFilter, search, isCentralAdmin, isObserver, currentUser.centerId]);

  const handleSyncOfficialDecree = async () => {
    if (!onSyncDecree463Seed) return;
    setSyncingDecree(true);
    try {
      await onSyncDecree463Seed(DECREE_463_CENTERS, DECREE_463_STAFF);
      onShowToast?.(
        'تم استيراد ومزامنة توزيع قرار رقم 463 لسنة 2026 (25 فرداً على 4 فروع + الإدارة المركزية) ✓',
        'success'
      );
    } finally {
      setSyncingDecree(false);
    }
  };

  const handleOpenTransferModal = (s: Staff) => {
    if (!canTransferBetweenBranches) {
      onShowToast?.('نقل الموظفين بين الفروع صلاحية حصرية للمشرف العام فقط.', 'error');
      return;
    }
    setTransferTargetStaff(s);
    const otherBranch = centers.find((c) => c.id !== s.centerId);
    setTransferToCenterId(otherBranch?.id || s.centerId);
    setTransferReason('');
  };

  const handleSubmitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canTransferBetweenBranches) {
      onShowToast?.('نقل الموظفين بين الفروع صلاحية حصرية للمشرف العام فقط.', 'error');
      return;
    }
    if (!transferTargetStaff || transferToCenterId === transferTargetStaff.centerId) {
      onShowToast?.('يرجى اختيار فرع مختلف لنقل الموظف إليه', 'error');
      return;
    }
    await onRequestTransfer({
      staffId: transferTargetStaff.id,
      staffName: transferTargetStaff.name,
      fromCenterId: transferTargetStaff.centerId,
      fromCenterName: getBranchLabelForDistribution(transferTargetStaff.centerId, centers),
      toCenterId: transferToCenterId,
      toCenterName: getBranchLabelForDistribution(transferToCenterId, centers),
      requestedBy: currentUser.name,
      reason: transferReason.trim() || 'احتياج العمل بالفرع',
    });
    setTransferTargetStaff(null);
    onShowToast?.('تم تنفيذ النقل وحفظه في سجل التنقلات بملف الموظف ✓', 'success');
  };

  const pendingTransfers = transfers.filter((t) => t.status === 'pending');

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-theme-accent-light border border-theme-accent/40 text-theme-accent flex items-center justify-center shrink-0">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-theme-primary">
              توزيع الموظفين والهيكل التنظيمي المعتمد
            </h2>
            <p className="text-xs sm:text-sm text-theme-secondary mt-0.5">
              {DECREE_463_META.decreeNumber} ({DECREE_463_META.periodStart} إلى {DECREE_463_META.periodEnd}) • إجمالي القوة: {staff.filter((s) => !s.isArchived).length} فرد
            </p>
          </div>
        </div>

        {isCentralAdmin && onSyncDecree463Seed && (
          <button
            type="button"
            disabled={syncingDecree}
            onClick={handleSyncOfficialDecree}
            className="liquid-btn min-h-[48px] px-4 py-2.5 rounded-2xl bg-theme-accent text-theme-accent-contrast font-black text-xs sm:text-sm flex items-center gap-2 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${syncingDecree ? 'animate-spin' : ''}`} />
            <span>{syncingDecree ? 'جاري المزامنة...' : 'مزامنة كشف قرار 463 (25 موظف)'}</span>
          </button>
        )}
      </div>

      {/* Branch Breakdown Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {branchSummary.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setBranchFilter(branchFilter === b.id ? 'all' : b.id)}
            className={`text-right p-4 rounded-2xl border transition cursor-pointer min-h-[72px] ${
              branchFilter === b.id
                ? 'bg-theme-accent-light border-theme-accent shadow-md'
                : 'bg-theme-card border-theme-main hover:border-theme-accent/50'
            }`}
          >
            <span className="text-xs font-bold text-theme-secondary block truncate">{b.label}</span>
            <div className="flex items-baseline justify-between mt-1.5">
              <strong className="text-xl font-black text-theme-primary">{b.count}</strong>
              <span className="text-[11px] font-bold text-theme-accent">المقرر: {b.target}</span>
            </div>
          </button>
        ))}
      </div>

      {/* Transfer Requests Queue (Central Admin Approval + Audit History) */}
      {(pendingTransfers.length > 0 || transfers.length > 0) && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-4 sm:p-5 shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm sm:text-base text-theme-primary flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-theme-accent" />
              <span>سجل وطلبات نقل الموظفين بين الفروع ({transfers.length})</span>
            </h3>
            {pendingTransfers.length > 0 && (
              <span className="px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30 text-xs font-black">
                {pendingTransfers.length} بانتظار موافقة الإدارة المركزية
              </span>
            )}
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {transfers.map((tr) => (
              <div
                key={tr.id}
                className="p-3 rounded-2xl bg-theme-sub border border-theme-main flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="text-sm text-theme-primary">{tr.staffName}</strong>
                    <span
                      className={`px-2 py-0.5 rounded-lg font-black text-[11px] ${
                        tr.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                          : tr.status === 'rejected'
                          ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                          : 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                      }`}
                    >
                      {tr.status === 'approved'
                        ? 'معتمد ✓'
                        : tr.status === 'rejected'
                        ? 'مرفوض'
                        : 'معلق (موافقة المركزية)'}
                    </span>
                  </div>
                  <p className="text-theme-secondary font-bold">
                    من: {tr.fromCenterName} ← إلى: {tr.toCenterName}
                  </p>
                  <p className="text-[11px] text-theme-muted">
                    طلب بواسطة: {tr.requestedBy}
                    {tr.approvedBy ? ` • قرار: ${tr.approvedBy} (${tr.decisionDate || ''})` : ''}
                    {tr.reason ? ` • السبب: ${tr.reason}` : ''}
                  </p>
                </div>

                {tr.status === 'pending' && isCentralAdmin && (
                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => void onDecideTransfer(tr.id, true)}
                      className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>اعتماد النقل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDecideTransfer(tr.id, false)}
                      className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-xl bg-rose-600/20 text-rose-500 border border-rose-500/30 font-black flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>رفض</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 shadow-md flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-theme-muted absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو الوظيفة..."
            className="w-full min-h-[48px] bg-theme-sub border border-theme-main rounded-2xl pr-10 pl-4 text-sm text-theme-primary"
          />
        </div>
        {(isCentralAdmin || isObserver) && (
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="min-h-[48px] bg-theme-sub border border-theme-main rounded-2xl px-4 text-sm font-bold text-theme-primary"
          >
            <option value="all">كل الفروع والإدارة المركزية</option>
            <option value="CENTRAL-ADMIN">الإدارة المركزية</option>
            {centers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {isBranchManager && !canTransferBetweenBranches && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 text-xs font-bold text-amber-400">
          تنويه: صلاحية نقل الموظفين بين الفروع حصرية للمشرف العام فقط — يتم حفظ كل عملية نقل في سجل التنقلات بملف الموظف.
        </div>
      )}

      {/* Distribution View: Desktop Table + Mobile Touch Cards */}
      {filteredStaff.length === 0 ? (
        <div className="bg-theme-card border border-dashed border-theme-main rounded-3xl p-8 text-center space-y-3">
          <Users className="w-10 h-10 text-theme-muted mx-auto" />
          <p className="text-base font-black text-theme-primary">
            لا توجد بيانات بعد — أضف أول موظف / فرع أو قم بمزامنة كشف قرار 463
          </p>
          {isCentralAdmin && onSyncDecree463Seed && (
            <button
              type="button"
              onClick={handleSyncOfficialDecree}
              className="liquid-btn min-h-[48px] px-5 py-2.5 rounded-2xl bg-theme-accent text-theme-accent-contrast font-black text-sm cursor-pointer"
            >
              استيراد الكشف الرسمي (قرار 463/2026)
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table (No National IDs displayed!) */}
          <div className="hidden md:block bg-theme-card border border-theme-main rounded-3xl overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm border-collapse">
                <thead>
                  <tr className="bg-theme-sub border-b border-theme-main text-theme-secondary font-black">
                    <th className="p-3.5 text-center w-12">م</th>
                    <th className="p-3.5">الاسم</th>
                    <th className="p-3.5">الوظيفة</th>
                    <th className="p-3.5">الفرع الأساسي</th>
                    <th className="p-3.5">المدير المباشر</th>
                    <th className="p-3.5 text-center">الحالة</th>
                    {canTransferBetweenBranches && (
                      <th className="p-3.5 text-center">نقل بين الفروع</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-main">
                  {filteredStaff.map((s, idx) => {
                    const directMgr = getDirectManagerForStaff(s, staff, centers);
                    const branchLabel = getBranchLabelForDistribution(s.centerId, centers);
                    return (
                      <tr
                        key={s.id}
                        onClick={() => onOpenStaffProfile(s.id)}
                        className="hover:bg-theme-sub/60 transition cursor-pointer"
                      >
                        <td className="p-3.5 text-center font-mono font-bold text-theme-muted">{idx + 1}</td>
                        <td className="p-3.5 font-extrabold text-theme-primary">{s.name}</td>
                        <td className="p-3.5 font-bold text-theme-secondary">
                          {s.jobTitle || s.hierarchy}
                        </td>
                        <td className="p-3.5">
                          <span className="inline-flex items-center gap-1.5 font-bold text-theme-primary">
                            <Building2 className="w-4 h-4 text-theme-accent shrink-0" />
                            <span>{branchLabel}</span>
                          </span>
                        </td>
                        <td className="p-3.5 text-theme-secondary font-bold">
                          <span className="inline-flex items-center gap-1">
                            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                            <span>{directMgr}</span>
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`px-2.5 py-1 rounded-xl text-xs font-black border ${
                              s.status === 'موقوف'
                                ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                                : s.status === 'إجازة'
                                ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                                : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                            }`}
                          >
                            {s.status || 'نشط'}
                          </span>
                        </td>
                        {canTransferBetweenBranches && (
                          <td className="p-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleOpenTransferModal(s)}
                              className="min-h-[40px] px-3 rounded-xl bg-theme-sub hover:bg-theme-accent hover:text-theme-accent-contrast border border-theme-main text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              <span>نقل</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Vertical Touch Cards (md:hidden — zero horizontal scroll) */}
          <div className="md:hidden space-y-3">
            {filteredStaff.map((s) => {
              const directMgr = getDirectManagerForStaff(s, staff, centers);
              const branchLabel = getBranchLabelForDistribution(s.centerId, centers);
              return (
                <div
                  key={s.id}
                  onClick={() => onOpenStaffProfile(s.id)}
                  className="bg-theme-card border border-theme-main rounded-2xl p-4 shadow-md space-y-2.5 active:scale-[0.99] transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-base font-black text-theme-primary">{s.name}</h4>
                      <p className="text-sm font-bold text-theme-secondary">
                        {s.jobTitle || s.hierarchy}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-xl text-xs font-black shrink-0 ${
                        s.status === 'موقوف'
                          ? 'bg-rose-500/15 text-rose-500'
                          : s.status === 'إجازة'
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-emerald-500/15 text-emerald-500'
                      }`}
                    >
                      {s.status || 'نشط'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-theme-sub border border-theme-main space-y-1 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-theme-muted">الفرع الأساسي:</span>
                      <strong className="text-theme-primary">{branchLabel}</strong>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-theme-muted">المدير المباشر:</span>
                      <strong className="text-theme-accent">{directMgr}</strong>
                    </div>
                  </div>

                  {canTransferBetweenBranches && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenTransferModal(s);
                      }}
                      className="w-full min-h-[48px] rounded-xl bg-theme-sub border border-theme-main text-theme-primary font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-4 h-4 text-theme-accent" />
                      <span>نقل لفرع آخر (صلاحية المشرف العام)</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modal: Request / Execute Transfer */}
      {transferTargetStaff && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setTransferTargetStaff(null)}
        >
          <form
            onSubmit={handleSubmitTransfer}
            onClick={(e) => e.stopPropagation()}
            className="bg-theme-card border border-theme-main rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-md shadow-2xl space-y-4 text-theme-primary"
          >
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-theme-muted/40 mx-auto" />
            <div className="flex justify-between items-center border-b border-theme-main pb-3">
              <h3 className="font-black text-base">نقل الموظف: {transferTargetStaff.name}</h3>
              <button
                type="button"
                onClick={() => setTransferTargetStaff(null)}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-theme-sub text-theme-muted cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-3 rounded-xl bg-theme-sub border border-theme-main">
                <span className="text-xs text-theme-muted block">الفرع الحالي:</span>
                <strong className="text-theme-primary">
                  {getBranchLabelForDistribution(transferTargetStaff.centerId, centers)}
                </strong>
              </div>

              <div>
                <label className="block text-xs font-bold text-theme-secondary mb-1">
                  نقل إلى الفرع:
                </label>
                <select
                  value={transferToCenterId}
                  onChange={(e) => setTransferToCenterId(e.target.value)}
                  className="w-full min-h-[48px] bg-theme-sub border border-theme-main rounded-xl px-3 font-bold text-theme-primary"
                >
                  {centers
                    .filter((c) => c.id !== transferTargetStaff.centerId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-theme-secondary mb-1">
                  سبب النقل:
                </label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="مثال: سد العجز أو انتداب مؤقت"
                  className="w-full min-h-[48px] bg-theme-sub border border-theme-main rounded-xl px-3 text-theme-primary"
                />
              </div>

              {!isCentralAdmin && (
                <p className="text-xs font-bold text-amber-500">
                  * ملاحظة: لا يتم النقل الفعلي إلا بعد موافقة الإدارة المركزية.
                </p>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferTargetStaff(null)}
                className="flex-1 min-h-[48px] rounded-xl bg-theme-sub border border-theme-main font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-theme-accent text-theme-accent-contrast font-black cursor-pointer"
              >
                {isCentralAdmin ? 'تطبيق وحفظ النقل' : 'إرسال طلب النقل'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
