import React, { useState } from 'react';
import { Staff, Center, UserAccount } from '../types';
import { Search, Phone, MessageSquare, Copy, Check, Building, PhoneCall, Eye } from 'lucide-react';
import { canRevealStaffPii, maskPhone, recordPiiRevealAudit } from '../utils/privacy';

interface DirectoryTabProps {
  staff: Staff[];
  centers: Center[];
  currentUser?: UserAccount | null;
  onAuditPiiReveal?: () => void;
  onOpenStaffProfile: (staffId: number) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const DirectoryTab: React.FC<DirectoryTabProps> = ({
  staff,
  centers,
  currentUser,
  onAuditPiiReveal,
  onOpenStaffProfile,
  onShowToast,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCenter, setSelectedCenter] = useState('all');
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Set<number>>(new Set());

  const centerMap = new Map(centers.map((c) => [c.id, c.name]));

  const handleCopyPhone = (s: Staff, isRevealed: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    const canReveal = canRevealStaffPii(currentUser, s.centerId);
    if (!canReveal) {
      onShowToast('الرقم محمي ومخفي — صلاحية العرض والنسخ مقتصرة على مدير الفرع والإدارة المركزية.', 'error');
      return;
    }
    if (!isRevealed && currentUser) {
      setRevealedIds((prev) => new Set(prev).add(s.id));
      recordPiiRevealAudit({
        staffId: s.id,
        staffName: s.name,
        centerId: s.centerId,
        fieldType: 'phone',
        currentUser,
      });
      onAuditPiiReveal?.();
    }
    navigator.clipboard.writeText(s.phone);
    setCopiedPhone(s.phone);
    onShowToast(`تم نسخ رقم (${s.name})`, 'success');
    setTimeout(() => setCopiedPhone(null), 2500);
  };

  const filteredStaff = staff.filter((s) => {
    const matchesCenter = selectedCenter === 'all' || s.centerId === selectedCenter;
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      s.name.toLowerCase().includes(term) ||
      s.hierarchy.toLowerCase().includes(term) ||
      (s.jobTitle || '').toLowerCase().includes(term) ||
      s.spec.toLowerCase().includes(term) ||
      (centerMap.get(s.centerId) || '').toLowerCase().includes(term);
    return matchesCenter && matchesSearch;
  });

  return (
    <div className="space-y-4 font-sans">
      {/* Header */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-4 md:p-6 shadow-lg space-y-3">
        <div className="flex items-center gap-2">
          <PhoneCall className="w-5 h-5 text-theme-accent" />
          <h2 className="text-xl md:text-2xl font-black text-theme-primary">
            دليل أرقام التواصل الموحد — kadroooon - مراكز تأهيل البحيرة
          </h2>
        </div>
        <p className="text-xs text-theme-secondary">
          دليل للتواصل الفوري بين الكوادر والأخصائيين وإدارات مراكز التأهيل الـ 4 (الأرقام مقنّعة افتراضياً لحماية الخصوصية)
        </p>

        <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-theme-muted absolute right-3.5 top-3" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث بالاسم أو الوظيفة أو التخصص أو اسم المركز..."
              className="w-full bg-theme-sub border border-theme-main text-theme-primary pr-10 pl-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-theme-accent font-bold"
            />
          </div>

          <div>
            <select
              value={selectedCenter}
              onChange={(e) => setSelectedCenter(e.target.value)}
              className="w-full bg-theme-sub border border-theme-main text-theme-primary py-2.5 px-3 rounded-xl text-xs font-bold focus:outline-none focus:border-theme-accent"
            >
              <option value="all">كافة المراكز الـ 4</option>
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredStaff.length === 0 ? (
          <div className="col-span-full p-8 text-center text-theme-muted text-xs bg-theme-card rounded-2xl border border-theme-main">
            لا توجد أرقام مسجلة تطابق البحث المحدد.
          </div>
        ) : (
          filteredStaff.map((s) => {
            const centerName = centerMap.get(s.centerId) || s.centerId;
            const canReveal = canRevealStaffPii(currentUser, s.centerId);
            const isRevealed = canReveal && revealedIds.has(s.id);

            return (
              <div
                key={s.id}
                onClick={() => onOpenStaffProfile(s.id)}
                className="bg-theme-card border border-theme-main hover:border-theme-accent rounded-2xl p-4 shadow-sm transition cursor-pointer flex flex-col justify-between space-y-3 group"
              >
                <div>
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-extrabold text-sm text-theme-primary group-hover:text-theme-accent transition">
                        {s.name}
                      </h3>
                      <span className="text-[10px] font-bold text-theme-accent bg-theme-accent-light px-2 py-0.5 rounded-full border border-theme-accent/30 mt-1 inline-block">
                        {s.jobTitle || s.hierarchy}
                      </span>
                    </div>

                    <div className="w-8 h-8 rounded-full bg-theme-sub flex items-center justify-center text-theme-secondary font-black text-xs border border-theme-main">
                      {s.name.replace('أ. ', '').replace('د. ', '').charAt(0)}
                    </div>
                  </div>

                  <p className="text-xs text-theme-secondary mt-2 line-clamp-2">{s.spec}</p>

                  <div className="flex items-center gap-1.5 text-[11px] text-theme-muted mt-2">
                    <Building className="w-3.5 h-3.5 text-theme-accent" />
                    <span>{centerName}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-theme-main space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 font-mono text-xs font-bold text-theme-primary" dir="ltr">
                      <Phone className="w-3.5 h-3.5 text-theme-accent" />
                      <span>{isRevealed ? s.phone : maskPhone(s.phone)}</span>
                    </div>

                    {canReveal && !isRevealed && currentUser && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRevealedIds((prev) => new Set(prev).add(s.id));
                          recordPiiRevealAudit({
                            staffId: s.id,
                            staffName: s.name,
                            centerId: s.centerId,
                            fieldType: 'phone',
                            currentUser,
                          });
                          onAuditPiiReveal?.();
                        }}
                        className="px-2 py-1 rounded-lg bg-theme-accent-light border border-theme-accent/40 text-theme-accent text-[10px] font-bold flex items-center gap-1 cursor-pointer hover:opacity-85"
                      >
                        <Eye className="w-3 h-3" />
                        <span>عرض الرقم كاملا</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-1.5">
                    {canReveal && (
                      <button
                        onClick={(e) => handleCopyPhone(s, isRevealed, e)}
                        className="p-1.5 bg-theme-sub hover:bg-theme-main text-theme-secondary hover:text-theme-primary rounded-lg border border-theme-main transition cursor-pointer"
                        title="نسخ رقم الهاتف"
                      >
                        {copiedPhone === s.phone ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    <a
                      href={`tel:${s.phone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="px-2.5 py-1.5 bg-emerald-600/15 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-lg border border-emerald-500/30 text-[11px] font-bold transition flex items-center gap-1"
                      title="اتصال مباشر"
                    >
                      <span>اتصال</span>
                    </a>

                    <a
                      href={`https://wa.me/2${s.phone.replace(/^0/, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="px-2.5 py-1.5 bg-green-600/15 hover:bg-green-600 text-green-400 hover:text-white rounded-lg border border-green-500/30 text-[11px] font-bold transition flex items-center gap-1"
                      title="محادثة واتساب"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>واتساب</span>
                    </a>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
