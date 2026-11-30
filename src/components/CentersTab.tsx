import React, { useState } from 'react';
import { Center, Staff, AttendanceRecord, PermissionRequest, UserAccount } from '../types';
import {
  Building2,
  Plus,
  MapPin,
  Compass,
  Edit3,
  Trash2,
  Power,
  ArrowLeftRight,
  Clock,
  AlertTriangle,
  FileText,
  Printer,
} from 'lucide-react';
import { BranchDirectoryTab } from './BranchDirectoryTab';
import { ReportPreviewModal, ReportPreviewPayload } from './ReportPreviewModal';
import { isObserverUser, isCentralAdminUser } from '../utils/authCheck';

interface CentersTabProps {
  centers: Center[];
  staff: Staff[];
  attendance: AttendanceRecord[];
  permissions: PermissionRequest[];
  currentUser: UserAccount;
  onOpenCenterProfile: (centerId: string) => void;
  onAddCenter: (newCenter: Center) => void;
  onEditCenter: (centerId: string, updated: Partial<Center>) => void;
  onDeleteCenter: (centerId: string) => void;
  onTransferStaff?: (staffId: number, targetCenterId: string) => void;
}

export const CentersTab: React.FC<CentersTabProps> = ({
  centers,
  staff,
  attendance,
  permissions,
  currentUser,
  onOpenCenterProfile,
  onAddCenter,
  onEditCenter,
  onDeleteCenter,
  onTransferStaff,
}) => {
  const [centersSubTab, setCentersSubTab] = useState<'manage' | 'directory' | 'reports'>('manage');
  const [previewPayload, setPreviewPayload] = useState<ReportPreviewPayload | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCenterId, setEditingCenterId] = useState<string | null>(null);
  const [deleteTargetCenter, setDeleteTargetCenter] = useState<Center | null>(null);

  // Employee transfer state (Developer / Supervisor tool)
  const [transferStaffId, setTransferStaffId] = useState<number>(staff[0]?.id || 1);
  const [transferTargetCenterId, setTransferTargetCenterId] = useState<string>(
    centers[1]?.id || centers[0]?.id || 'ABADEYA-005'
  );

  // Form Fields
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [managerName, setManagerName] = useState('');
  const [managerPhone, setManagerPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [lat, setLat] = useState('31.036297');
  const [lng, setLng] = useState('30.423582');
  const [radiusMeters, setRadiusMeters] = useState('100');
  const [workStartTime, setWorkStartTime] = useState('08:00');
  const [workEndTime, setWorkEndTime] = useState('14:00');
  const [logoUrl, setLogoUrl] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);
  const isObserver = isObserverUser(currentUser);
  const canManage = !isObserver && (currentUser.role === 'admin' || currentUser.role === 'manager' || Boolean(currentUser.isDeveloperAdmin));
  const canTransfer = !isObserver && isCentralAdminUser(currentUser);

  const openCreateModal = () => {
    setEditingCenterId(null);
    setName('');
    setCity('البحيرة');
    setManagerName('');
    setManagerPhone('');
    setWhatsapp('');
    setAddress('');
    setPhone('');
    setLat('31.036297');
    setLng('30.423582');
    setRadiusMeters('100');
    setWorkStartTime('08:00');
    setWorkEndTime('14:00');
    setLogoUrl('');
    setShowAddModal(true);
  };

  const openEditModal = (c: Center, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCenterId(c.id);
    setName(c.name);
    setCity(c.city);
    setManagerName(c.managerName || '');
    setManagerPhone(c.managerPhone || c.phone || '');
    setWhatsapp(c.whatsapp || c.phone || '');
    setAddress(c.address || '');
    setPhone(c.phone || '');
    setLat(String(c.lat));
    setLng(String(c.lng));
    setRadiusMeters(String(c.radiusMeters || 100));
    setWorkStartTime(c.workStartTime || '08:00');
    setWorkEndTime(c.workEndTime || '14:00');
    setLogoUrl(c.logoUrl || '');
    setShowAddModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingCenterId) {
      onEditCenter(editingCenterId, {
        name: name.trim(),
        city: city.trim(),
        managerName: managerName.trim(),
        managerPhone: managerPhone.trim(),
        whatsapp: whatsapp.trim() || managerPhone.trim(),
        address: address.trim(),
        phone: phone.trim() || managerPhone.trim(),
        lat: Number(lat),
        lng: Number(lng),
        radiusMeters: Number(radiusMeters) || 100,
        workStartTime,
        workEndTime,
        logoUrl: logoUrl.trim() || undefined,
      });
    } else {
      const id = `CENTER-${Date.now().toString().slice(-4)}`;
      onAddCenter({
        id,
        name: name.trim(),
        city: city.trim() || 'البحيرة',
        managerName: managerName.trim() || 'غير مسجل',
        managerPhone: managerPhone.trim() || phone.trim() || '',
        whatsapp: whatsapp.trim() || managerPhone.trim() || phone.trim(),
        address: address.trim() || 'محافظة البحيرة',
        phone: phone.trim() || managerPhone.trim() || '',
        lat: Number(lat) || 31.036297,
        lng: Number(lng) || 30.423582,
        radiusMeters: Number(radiusMeters) || 100,
        workStartTime,
        workEndTime,
        logoUrl: logoUrl.trim() || undefined,
        isSuspended: false,
        branchAccountCode: `BR-${id.slice(-4)}`,
      });
    }

    setShowAddModal(false);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onTransferStaff || !transferStaffId || !transferTargetCenterId) return;
    onTransferStaff(transferStaffId, transferTargetCenterId);
  };

  const openBranchSummaryPreview = () => {
    const rows = centers.map((c, idx) => {
      const cStaff = staff.filter((s) => s.centerId === c.id);
      const cPresent = new Set(
        attendance.filter((a) => a.centerId === c.id && a.date === todayStr && a.type === 'حضور').map((a) => a.name)
      ).size;
      const cLate = new Set(
        attendance.filter((a) => a.centerId === c.id && a.date === todayStr && a.delay > 0).map((a) => a.name)
      ).size;
      const cAbsent = Math.max(0, cStaff.length - cPresent);
      return [
        idx + 1,
        c.name,
        c.managerName || '-',
        c.managerPhone || c.phone || '-',
        cStaff.length,
        cPresent,
        cAbsent,
        cLate,
        `${c.workStartTime || '08:00'} - ${c.workEndTime || '14:00'}`,
        c.isSuspended ? 'موقوف' : 'نشط',
      ];
    });
    setPreviewPayload({
      title: 'تقرير أداء ومؤشرات فروع مراكز تأهيل البحيرة',
      subtitle: 'كشف تجميعي لحالة الفروع، المديرين، إجمالي الموظفين، والحضور اليومي',
      scopeLabel: 'كل الفروع الـ 4',
      periodLabel: `اليوم (${todayStr})`,
      columns: [
        { id: 'num', label: 'م', type: 'number' },
        { id: 'name', label: 'اسم الفرع' },
        { id: 'mgr', label: 'مدير الفرع' },
        { id: 'phone', label: 'الموبايل', type: 'phone' },
        { id: 'staffCount', label: 'إجمالي الموظفين', type: 'number' },
        { id: 'present', label: 'حضور اليوم', type: 'number' },
        { id: 'absent', label: 'غياب اليوم', type: 'number' },
        { id: 'late', label: 'تأخير اليوم', type: 'number' },
        { id: 'hours', label: 'مواعيد العمل' },
        { id: 'status', label: 'الحالة' },
      ],
      rows,
      summaryStats: [
        { label: 'عدد الفروع', value: centers.length },
        { label: 'إجمالي الموظفين', value: staff.length },
      ],
      filenamePrefix: 'تقرير_فروع_مراكز_تأهيل_البحيرة',
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner + Instant Sub-Tabs */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-theme-accent" />
              <h2 className="text-xl md:text-2xl font-black text-theme-primary">
                إدارة الفروع والمراكز — kadroooon - مراكز تأهيل البحيرة
              </h2>
            </div>
            <p className="text-xs text-theme-secondary mt-1">
              حسابات الفروع المستقلة، إحداثيات GPS ونطاق الحضور بالمتر، مواعيد العمل، ونقل الموظفين بين الفروع
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManage && (
              <button
                onClick={openCreateModal}
                className="liquid-btn bg-theme-accent hover:opacity-90 text-theme-accent-contrast font-black text-xs md:text-sm px-4 py-2.5 rounded-xl transition shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ إضافة فرع جديد</span>
              </button>
            )}
          </div>
        </div>

        {/* Instant Smart Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-theme-main text-xs font-bold">
          <button
            type="button"
            onClick={() => setCentersSubTab('manage')}
            className={`liquid-btn px-3.5 py-2 rounded-xl transition cursor-pointer ${
              centersSubTab === 'manage'
                ? 'bg-theme-accent text-theme-accent-contrast font-black shadow'
                : 'bg-theme-sub text-theme-secondary hover:text-theme-primary border border-theme-main'
            }`}
          >
            إدارة الفروع والنقل ({centers.length})
          </button>
          <button
            type="button"
            onClick={() => setCentersSubTab('directory')}
            className={`liquid-btn px-3.5 py-2 rounded-xl transition cursor-pointer ${
              centersSubTab === 'directory'
                ? 'bg-theme-accent text-theme-accent-contrast font-black shadow'
                : 'bg-theme-sub text-theme-secondary hover:text-theme-primary border border-theme-main'
            }`}
          >
            دليل الفروع العام
          </button>
          <button
            type="button"
            onClick={() => {
              setCentersSubTab('reports');
              openBranchSummaryPreview();
            }}
            className={`liquid-btn px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              centersSubTab === 'reports'
                ? 'bg-theme-accent text-theme-accent-contrast font-black shadow'
                : 'bg-theme-sub text-theme-secondary hover:text-theme-primary border border-theme-main'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>تقارير الفروع</span>
          </button>
        </div>
      </div>

      {centersSubTab === 'directory' && (
        <BranchDirectoryTab centers={centers} staff={staff} currentUser={currentUser} />
      )}

      {centersSubTab === 'reports' && (
        <div className="bg-theme-card border border-theme-main rounded-3xl p-6 shadow-xl space-y-4 text-center">
          <FileText className="w-10 h-10 text-theme-accent mx-auto" />
          <h3 className="font-black text-lg text-theme-primary">تقارير أداء ومؤشرات الفروع الـ 4</h3>
          <p className="text-xs text-theme-secondary max-w-md mx-auto">
            يمكنك معاينة وتعديل وطباعة وتصدير تقرير الفروع الشامل (PDF / Excel / واتساب) مباشرة بالتاريخ الهجري والميلادي.
          </p>
          <button
            type="button"
            onClick={openBranchSummaryPreview}
            className="liquid-btn bg-theme-accent text-theme-accent-contrast font-black text-xs px-5 py-3 rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-lg"
          >
            <Printer className="w-4 h-4" />
            <span>معاينة وطباعة تقرير الفروع الشامل</span>
          </button>
        </div>
      )}

      {/* Employee Transfer Between Branches (General Manager / Developer only — strictly hidden from Observer) */}
      {centersSubTab === 'manage' && canTransfer && onTransferStaff && staff.length > 0 && (
        <form
          onSubmit={handleTransferSubmit}
          className="bg-theme-card border border-theme-accent/30 rounded-3xl p-5 shadow-lg grid grid-cols-1 md:grid-cols-4 gap-3 items-end text-xs"
        >
          <div className="md:col-span-4 flex items-center gap-2 border-b border-theme-main pb-2">
            <ArrowLeftRight className="w-4 h-4 text-theme-accent" />
            <h3 className="font-black text-sm text-theme-primary">نقل موظف من فرع إلى فرع</h3>
          </div>

          <div className="md:col-span-2">
            <label className="text-theme-secondary font-bold block mb-1">اختر الموظف / الأخصائي:</label>
            <select
              value={transferStaffId}
              onChange={(e) => setTransferStaffId(Number(e.target.value))}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-2.5 rounded-xl"
            >
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (حالياً: {centers.find((c) => c.id === s.centerId)?.name || s.centerId})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-theme-secondary font-bold block mb-1">الفرع المنقول إليه:</label>
            <select
              value={transferTargetCenterId}
              onChange={(e) => setTransferTargetCenterId(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold p-2.5 rounded-xl"
            >
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="liquid-btn bg-theme-accent hover:opacity-90 text-theme-accent-contrast font-black py-2.5 px-4 rounded-xl shadow flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>تنفيذ النقل الآن</span>
          </button>
        </form>
      )}

      {/* Centers Cards Grid */}
      {centersSubTab === 'manage' && (
      centers.length === 0 ? (
        <div className="bg-theme-card border-2 border-dashed border-theme-main rounded-3xl p-10 text-center space-y-3">
          <Building2 className="w-10 h-10 text-theme-accent mx-auto opacity-80" />
          <h3 className="text-base font-black text-theme-primary">لا توجد بيانات بعد — أضف أول فرع</h3>
          <p className="text-xs text-theme-secondary max-w-md mx-auto">
            لم يتم العثور على أي فروع مسجلة في Firestore حتى الآن. أضف أول فرع حقيقي لتفعيل إحداثيات GPS ورموز QR الخاصة بالمركز.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="liquid-btn bg-theme-accent text-theme-accent-contrast font-black text-xs px-5 py-2.5 rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>أضف أول فرع</span>
            </button>
          )}
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {centers.map((c) => {
          const centerStaff = staff.filter((s) => s.centerId === c.id);
          const centerTodayPresent = attendance.filter(
            (a) => a.centerId === c.id && a.date === todayStr && a.type === 'حضور'
          ).length;
          const centerAbsences = permissions.filter((p) => p.centerId === c.id).length;

          return (
            <div
              key={c.id}
              onClick={() => onOpenCenterProfile(c.id)}
              className={`bg-theme-card border rounded-3xl p-5 shadow-sm transition cursor-pointer group flex flex-col justify-between space-y-4 ${
                c.isSuspended
                  ? 'border-rose-500/50 opacity-85'
                  : 'border-theme-main hover:border-theme-accent'
              }`}
            >
              <div>
                <div className="flex justify-between items-start gap-2">
                  <div className="flex items-center gap-2.5">
                    {c.logoUrl ? (
                      <img
                        src={c.logoUrl}
                        alt={c.name}
                        className="w-10 h-10 rounded-2xl object-cover border border-theme-accent/40 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-2xl bg-theme-accent-light border border-theme-accent/40 text-theme-accent flex items-center justify-center font-bold shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                    )}
                    <div>
                      <h3 className="font-extrabold text-base text-theme-primary group-hover:text-theme-accent transition">
                        {c.name}
                      </h3>
                      <p className="text-xs text-theme-secondary flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-theme-accent" />
                        <span>{c.city}</span>
                        {c.isSuspended && (
                          <span className="text-[10px] bg-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded font-black">
                            موقوف
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Actions: Suspend, Edit, Delete Center */}
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    {canManage && (
                      <>
                        <button
                          onClick={() => onEditCenter(c.id, { isSuspended: !c.isSuspended })}
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${
                            c.isSuspended
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                          }`}
                          title={c.isSuspended ? 'تفعيل الفرع' : 'إيقاف الفرع مؤقتاً'}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => openEditModal(c, e)}
                          className="p-1.5 rounded-lg bg-theme-sub text-theme-secondary hover:text-theme-accent border border-theme-main transition cursor-pointer"
                          title="تعديل بيانات وإحداثيات الفرع"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTargetCenter(c);
                          }}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white border border-rose-500/30 transition cursor-pointer"
                          title="حذف هذا المركز نهائياً"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* GPS and Branch Account Details */}
                <div className="text-xs text-theme-primary bg-theme-sub p-3 rounded-2xl border border-theme-main space-y-1.5 mt-3">
                  <div className="flex justify-between">
                    <span className="text-theme-secondary">مدير الفرع:</span>
                    <span className="font-bold text-theme-primary">{c.managerName || 'إدارة المركز'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-theme-secondary">موبايل / واتساب:</span>
                    <span className="font-mono text-theme-accent" dir="ltr">
                      {c.whatsapp || c.managerPhone || c.phone || '-'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-theme-secondary">مواعيد العمل:</span>
                    <span className="font-mono flex items-center gap-1 text-theme-primary">
                      <Clock className="w-3 h-3 text-theme-accent" />
                      {c.workStartTime || '08:00'} - {c.workEndTime || '14:00'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-theme-secondary">إحداثيات GPS ونطاقه:</span>
                    <span className="font-mono text-theme-accent text-[11px]" dir="ltr">
                      {c.lat.toFixed(4)}, {c.lng.toFixed(4)} ({c.radiusMeters || 100}m)
                    </span>
                  </div>
                </div>
              </div>

              {/* Stats Footer */}
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="p-2 rounded-xl bg-theme-sub border border-theme-main">
                  <span className="text-[10px] text-theme-muted block">الأخصائيون</span>
                  <strong className="text-sm font-black text-theme-primary">{centerStaff.length}</strong>
                </div>

                <div className="p-2 rounded-xl bg-theme-sub border border-theme-main">
                  <span className="text-[10px] text-emerald-500 block">حاضر اليوم</span>
                  <strong className="text-sm font-black text-emerald-500">{centerTodayPresent}</strong>
                </div>

                <div className="p-2 rounded-xl bg-theme-sub border border-theme-main">
                  <span className="text-[10px] text-rose-500 block">الغيابات</span>
                  <strong className="text-sm font-black text-rose-500">{centerAbsences}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )
      )}

      {/* Add / Edit Center Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="bg-theme-card border border-theme-main rounded-3xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 text-theme-primary"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b border-theme-main pb-3">
              <h3 className="font-extrabold text-base text-theme-primary">
                {editingCenterId ? 'تعديل بيانات حساب الفرع وإحداثياته' : 'إضافة فرع / مركز تأهيل معتمد جديد'}
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-theme-muted hover:text-theme-primary font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-theme-secondary font-bold block mb-1">اسم الفرع / المركز:</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: فرع م.ش الابعادية بدمنهور"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">المدينة / المركز:</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="دمنهور - البحيرة"
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">نطاق الحضور GPS (متر):</label>
                  <input
                    type="number"
                    value={radiusMeters}
                    onChange={(e) => setRadiusMeters(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-theme-secondary font-bold">إحداثيات موقع الفرع (GPS):</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!navigator.geolocation) return;
                      navigator.geolocation.getCurrentPosition(
                        (pos) => {
                          setLat(pos.coords.latitude.toFixed(6));
                          setLng(pos.coords.longitude.toFixed(6));
                        },
                        () => {},
                        { enableHighAccuracy: true, timeout: 8000 }
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-black text-[11px] hover:bg-emerald-500/25 cursor-pointer flex items-center gap-1"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>التقاط إحداثياتي الحالية تلقائياً</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-theme-secondary font-bold block mb-1">خط العرض (Latitude):</label>
                    <input
                      type="text"
                      value={lat}
                      onChange={(e) => setLat(e.target.value)}
                      className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-theme-secondary font-bold block mb-1">خط الطول (Longitude):</label>
                    <input
                      type="text"
                      value={lng}
                      onChange={(e) => setLng(e.target.value)}
                      className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">بداية العمل:</label>
                  <input
                    type="time"
                    value={workStartTime}
                    onChange={(e) => setWorkStartTime(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">نهاية العمل:</label>
                  <input
                    type="time"
                    value={workEndTime}
                    onChange={(e) => setWorkEndTime(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-theme-secondary font-bold block mb-1">اسم مدير الفرع:</label>
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">موبايل المدير:</label>
                  <input
                    type="text"
                    value={managerPhone}
                    onChange={(e) => setManagerPhone(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="text-theme-secondary font-bold block mb-1">رقم واتساب الفرع:</label>
                  <input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-theme-secondary font-bold block mb-1">رابط لوجو الفرع (اختياري):</label>
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="liquid-btn flex-1 bg-theme-accent hover:opacity-90 text-theme-accent-contrast font-black py-2.5 rounded-xl transition cursor-pointer"
                >
                  {editingCenterId ? 'حفظ التعديلات' : 'إضافة الفرع الآن'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 bg-theme-sub hover:opacity-85 text-theme-secondary border border-theme-main font-bold py-2.5 rounded-xl transition cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Delete Confirmation Modal (No browser confirm/alert) */}
      {deleteTargetCenter && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setDeleteTargetCenter(null)}
        >
          <div
            className="bg-theme-card border-2 border-rose-500/60 rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4 text-theme-primary"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-theme-main pb-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-sm">تأكيد حذف الفرع</h4>
                <p className="text-xs text-rose-400 font-bold">{deleteTargetCenter.name}</p>
              </div>
            </div>
            <p className="text-xs text-theme-secondary">
              هل أنت متأكد من حذف هذا المركز من المنظومة؟ يمكنك بدلاً من ذلك الضغط على زر الإيقاف لإيقافه مؤقتاً مع حفظ البيانات.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onDeleteCenter(deleteTargetCenter.id);
                  setDeleteTargetCenter(null);
                }}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-black py-2.5 rounded-xl text-xs cursor-pointer"
              >
                نعم، حذف نهائياً
              </button>
              <button
                type="button"
                onClick={() => setDeleteTargetCenter(null)}
                className="flex-1 bg-theme-sub border border-theme-main text-theme-secondary font-bold py-2.5 rounded-xl text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Preview Modal */}
      <ReportPreviewModal
        isOpen={Boolean(previewPayload)}
        onClose={() => setPreviewPayload(null)}
        report={previewPayload}
      />
    </div>
  );
};
