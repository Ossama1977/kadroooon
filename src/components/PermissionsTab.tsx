import React, { useState } from 'react';
import { PermissionRequest, Staff, Center, UserAccount, PermissionType } from '../types';
import { Plus, Check, X, Filter, FileText, Calendar, Building, Clock } from 'lucide-react';
import { isObserverUser, isWorkerUser } from '../utils/authCheck';

interface PermissionsTabProps {
  permissions: PermissionRequest[];
  staff: Staff[];
  centers: Center[];
  currentUser: UserAccount;
  onAddPermission: (req: Omit<PermissionRequest, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateStatus: (id: number, status: 'مقبول' | 'مرفوض', reviewedBy: string) => void;
  onOpenPermissionDetail?: (permission: PermissionRequest) => void;
}

export const PermissionsTab: React.FC<PermissionsTabProps> = ({
  permissions,
  staff,
  centers,
  currentUser,
  onAddPermission,
  onUpdateStatus,
  onOpenPermissionDetail,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<number>(staff[0]?.id || 1);
  const [permType, setPermType] = useState<PermissionType>('استئذان ساعات');
  const [fromDate, setFromDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [toDate, setToDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCenter, setFilterCenter] = useState<string>('all');

  const centerMap = new Map(centers.map((c) => [c.id, c.name]));
  const isObserver = isObserverUser(currentUser);
  const isWorker = isWorkerUser(currentUser);
  const canApprove = !isObserver && !isWorker && (currentUser.role === 'admin' || currentUser.role === 'manager');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetStaff = staff.find((s) => s.id === selectedStaffId) || staff[0];
    if (!targetStaff || !reason.trim()) return;

    onAddPermission({
      staffName: targetStaff.name,
      staffId: targetStaff.id,
      centerId: targetStaff.centerId,
      type: permType,
      from: fromDate,
      to: toDate,
      reason: reason.trim(),
    });

    setReason('');
    setShowModal(false);
  };

  const filteredPermissions = permissions.filter((p) => {
    if (filterStatus !== 'all' && p.status !== filterStatus) return false;
    if (filterCenter !== 'all' && p.centerId !== filterCenter) return false;
    return true;
  });

  return (
    <div className="space-y-4 font-sans">
      {/* Top Header Card */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 md:p-6 shadow-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-theme-accent" />
            <h2 className="text-xl md:text-2xl font-black text-theme-primary">
              الاستئذانات والغياب المسبب للأخصائيين
            </h2>
          </div>
          <p className="text-xs text-theme-secondary mt-1">
            تقديم طلبات الإذن الرسمي، الإجازات الطارئة، والاعتماد الإداري من مدير المركز أو المشرف
          </p>
        </div>

        {!isObserver && !isWorker && (
          <button
            onClick={() => {
              // Default to current user's staff profile
              const myStaff = staff.find((s) => s.name === currentUser.name);
              if (myStaff) setSelectedStaffId(myStaff.id);
              setShowModal(true);
            }}
            className="liquid-btn bg-theme-accent hover:opacity-90 text-theme-accent-contrast font-black text-xs md:text-sm px-4 py-2.5 rounded-xl transition shadow-lg flex items-center gap-2 cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>تقديم طلب استئذان جديد</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5 items-center bg-theme-sub p-3 rounded-2xl border border-theme-main text-xs">
        <div className="flex items-center gap-1.5 text-theme-secondary font-bold ml-2">
          <Filter className="w-3.5 h-3.5 text-theme-accent" />
          <span>تصفية:</span>
        </div>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-theme-card text-theme-primary font-bold text-xs px-3 py-1.5 rounded-xl border border-theme-main"
        >
          <option value="all">كل الحالات</option>
          <option value="معلق">معلق (قيد الانتظار)</option>
          <option value="مقبول">مقبول ومعتمد</option>
          <option value="مرفوض">مرفوض</option>
        </select>

        {centers.length > 1 && (
          <select
            value={filterCenter}
            onChange={(e) => setFilterCenter(e.target.value)}
            className="bg-theme-card text-theme-primary font-bold text-xs px-3 py-1.5 rounded-xl border border-theme-main"
          >
            <option value="all">كافة مراكز البحيرة الـ 4</option>
            {centers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        <div className="mr-auto text-[11px] text-theme-secondary font-bold">
          العدد: {filteredPermissions.length} طلب
        </div>
      </div>

      {/* Permissions List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPermissions.length === 0 ? (
          <div className="col-span-full p-10 text-center bg-theme-card rounded-3xl border-2 border-dashed border-theme-main space-y-3">
            <FileText className="w-9 h-9 text-theme-accent mx-auto opacity-80" />
            <p className="text-sm font-black text-theme-primary">
              لا توجد بيانات بعد — لا توجد طلبات إذن أو غياب مسجلة في Firestore
            </p>
            {!isObserver && !isWorker && staff.length > 0 && (
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="liquid-btn bg-theme-accent text-theme-accent-contrast font-black text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>أضف أول طلب استئذان</span>
              </button>
            )}
          </div>
        ) : (
          filteredPermissions.map((p) => {
            const centerName = centerMap.get(p.centerId) || p.centerId;
            return (
              <div
                key={p.id}
                onClick={() => onOpenPermissionDetail?.(p)}
                className={`bg-theme-card border border-theme-main rounded-3xl p-5 shadow-sm space-y-3 relative hover:border-theme-accent/60 transition ${
                  onOpenPermissionDetail ? 'cursor-pointer' : ''
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-extrabold text-theme-primary text-sm">{p.staffName}</h3>
                    <p className="text-[11px] text-theme-secondary mt-0.5">{centerName}</p>
                  </div>
                  <span
                    className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${
                      p.status === 'مقبول'
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : p.status === 'مرفوض'
                        ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                        : 'bg-theme-accent-light text-theme-accent border-theme-accent/30'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>

                <div className="p-3 bg-theme-sub rounded-2xl border border-theme-main space-y-1.5 text-xs">
                  <div className="flex justify-between text-theme-primary">
                    <span className="font-bold text-theme-accent">نوع الطلب:</span>
                    <span>{p.type}</span>
                  </div>
                  <div className="flex justify-between text-theme-secondary">
                    <span className="font-bold">الفترة:</span>
                    <span dir="ltr" className="font-mono text-[11px]">
                      {p.from} ➔ {p.to}
                    </span>
                  </div>
                  <p className="text-theme-primary text-[11px] bg-theme-card p-2 rounded-xl mt-1 border border-theme-main">
                    {p.reason}
                  </p>
                  {p.reviewedBy && (
                    <div className="text-[10px] text-theme-muted pt-1 text-left">
                      المعتمد: {p.reviewedBy}
                    </div>
                  )}
                </div>

                {canApprove && p.status === 'معلق' && (
                  <div className="flex gap-2 pt-2 border-t border-theme-main" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onUpdateStatus(p.id, 'مقبول', currentUser.name)}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>اعتماد وقبول</span>
                    </button>
                    <button
                      onClick={() => onUpdateStatus(p.id, 'مرفوض', currentUser.name)}
                      className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>رفض الطلب</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Permission Modal (نافذة منبثقة لطلب استئذان) */}
      {showModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-theme-card border border-theme-main rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 text-theme-primary">
            <div className="flex justify-between items-center border-b border-theme-main pb-3">
              <h3 className="font-extrabold text-base text-theme-primary">طلب إذن أو غياب جديد</h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-theme-muted hover:text-theme-primary font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-theme-secondary font-bold block mb-1">اسم الأخصائي:</label>
                {staff.length > 1 && canApprove ? (
                  <select
                    value={selectedStaffId}
                    onChange={(e) => setSelectedStaffId(Number(e.target.value))}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold focus:outline-none focus:border-theme-accent"
                  >
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.hierarchy})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    disabled
                    value={currentUser.name}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold opacity-80"
                  />
                )}
              </div>

              <div>
                <label className="text-theme-secondary font-bold block mb-1">نوع الاستئذان:</label>
                <select
                  value={permType}
                  onChange={(e) => setPermType(e.target.value as PermissionType)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold focus:outline-none focus:border-theme-accent"
                >
                  <option value="استئذان ساعات">استئذان ساعات خلال الدوام</option>
                  <option value="غياب ليوم محدد">غياب ليوم محدد بعذر</option>
                  <option value="غياب لفترة (إجازة)">غياب لفترة (إجازة اعتيادية / عارضة)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">من تاريخ / وقت:</label>
                  <input
                    type="text"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    placeholder="2026-11-01 10:00 ص"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl focus:outline-none focus:border-theme-accent"
                    required
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">إلى تاريخ / وقت:</label>
                  <input
                    type="text"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    placeholder="2026-11-01 01:00 م"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl focus:outline-none focus:border-theme-accent"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-theme-secondary font-bold block mb-1">سبب الاستئذان أو الغياب:</label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="اكتب سبب الاستئذان بالتفصيل للاعتماد الإداري..."
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl focus:outline-none focus:border-theme-accent leading-relaxed"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-theme-main">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="bg-theme-sub hover:bg-theme-main text-theme-secondary font-bold px-4 py-2 rounded-xl transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="liquid-btn bg-theme-accent hover:opacity-90 font-black px-5 py-2 rounded-xl transition shadow text-theme-accent-contrast cursor-pointer"
                >
                  إرسال الطلب للاعتماد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
