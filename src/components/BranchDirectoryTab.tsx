import React, { useState } from 'react';
import {
  MapPin,
  Phone,
  MessageCircle,
  Clock,
  Users,
  Navigation,
  Search,
  Building2,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { Center, Staff, UserAccount } from '../types';
import { canRevealStaffPii, maskPhone, recordPiiRevealAudit } from '../utils/privacy';

interface BranchDirectoryTabProps {
  centers: Center[];
  staff: Staff[];
  currentUser?: UserAccount | null;
  onAuditPiiReveal?: () => void;
}

export const BranchDirectoryTab: React.FC<BranchDirectoryTabProps> = ({
  centers,
  staff,
  currentUser,
  onAuditPiiReveal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedCenterIds, setRevealedCenterIds] = useState<Set<string>>(new Set());

  const filteredCenters = centers.filter(
    (c) =>
      c.name.includes(searchQuery) ||
      c.city.includes(searchQuery) ||
      (c.managerName || '').includes(searchQuery)
  );

  const normalizeWaPhone = (phone?: string) => {
    const digits = (phone || '').replace(/\D/g, '');
    if (!digits) return '';
    return digits.startsWith('0') ? `20${digits.slice(1)}` : digits;
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 md:p-6 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-theme-accent-light border border-theme-accent/30 text-theme-accent">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg md:text-xl font-black text-theme-primary">
                دليل الفروع والمراكز — kadroooon - مراكز تأهيل البحيرة
              </h2>
              <p className="text-xs text-theme-secondary mt-0.5">
                متاح لجميع الكوادر: بيانات التواصل مع مديري الفروع، العناوين، مواعيد العمل، ومواقع الخرائط GPS فقط
              </p>
            </div>
          </div>
        </div>

        <div className="w-full md:w-72 relative">
          <Search className="w-4 h-4 text-theme-muted absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ابحث باسم الفرع أو المدير أو الهاتف..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-theme-sub border border-theme-main focus:border-theme-accent rounded-xl pr-9 pl-3 py-2 text-xs text-theme-primary outline-none"
          />
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl px-4 py-3 flex items-center gap-2.5 text-xs text-emerald-300">
        <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
        <span>
          <strong>الخصوصية مفعلة:</strong> يعرض دليل الفروع معلومات الاتصال والموقع الجغرافي ومواعيد العمل فقط دون كشف أي بيانات حضور أو غياب أو تأخير أو تقارير خاصة بأي موظف.
        </span>
      </div>

      {/* Branches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredCenters.map((c) => {
          const branchStaffCount = staff.filter((s) => s.centerId === c.id).length;
          const contactPhone = c.managerPhone || c.phone || '';
          const waNumber = normalizeWaPhone(c.whatsapp || contactPhone);
          const mapsUrl = `https://www.google.com/maps?q=${c.lat},${c.lng}`;

          return (
            <div
              key={c.id}
              className="bg-theme-card border border-theme-main hover:border-theme-accent/60 rounded-3xl p-5 shadow-xl transition flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="font-black text-base text-theme-primary">{c.name}</h3>
                    <p className="text-xs text-theme-secondary mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-theme-accent shrink-0" />
                      <span>{c.address || c.city}</span>
                    </p>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-theme-accent-light text-theme-accent border border-theme-accent/30 shrink-0">
                    {c.isSuspended ? 'معلق مؤقتاً' : 'فرع نشط'}
                  </span>
                </div>

                {/* Manager & Hours Box */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-theme-sub border border-theme-main rounded-2xl p-3.5 text-xs">
                  <div>
                    <span className="text-[10px] text-theme-muted block">مدير الفرع</span>
                    <strong className="text-theme-primary font-extrabold">{c.managerName || 'غير محدد'}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-theme-muted block">رقم الموبايل والواتساب</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-theme-accent font-mono" dir="ltr">
                        {contactPhone
                          ? revealedCenterIds.has(c.id) && canRevealStaffPii(currentUser, c.id)
                            ? contactPhone
                            : maskPhone(contactPhone)
                          : '-'}
                      </strong>
                      {contactPhone &&
                        canRevealStaffPii(currentUser, c.id) &&
                        !revealedCenterIds.has(c.id) &&
                        currentUser && (
                          <button
                            type="button"
                            onClick={() => {
                              setRevealedCenterIds((prev) => new Set(prev).add(c.id));
                              const mgrStaff = staff.find(
                                (s) => s.centerId === c.id && s.hierarchy === 'مدير المركز'
                              );
                              recordPiiRevealAudit({
                                staffId: mgrStaff?.id || 0,
                                staffName: c.managerName || c.name,
                                centerId: c.id,
                                fieldType: 'phone',
                                currentUser,
                              });
                              onAuditPiiReveal?.();
                            }}
                            className="px-1.5 py-0.5 rounded bg-theme-accent-light border border-theme-accent/40 text-theme-accent text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-2.5 h-2.5" />
                            <span>عرض الرقم كاملا</span>
                          </button>
                        )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-theme-accent shrink-0" />
                    <span className="text-theme-secondary">
                      العمل: <strong className="text-theme-primary">{c.workStartTime || '08:00'} - {c.workEndTime || '14:00'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-theme-accent shrink-0" />
                    <span className="text-theme-secondary">
                      عدد العاملين: <strong className="text-theme-primary">{branchStaffCount}</strong> فرد
                    </span>
                  </div>
                </div>
              </div>

              {/* Direct Action Buttons */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-theme-main">
                <a
                  href={contactPhone ? `tel:${contactPhone}` : '#'}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 text-xs font-bold transition"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>اتصال مباشر</span>
                </a>

                <a
                  href={waNumber ? `https://wa.me/${waNumber}` : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>واتساب</span>
                </a>

                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-theme-accent-light hover:opacity-90 border border-theme-accent/40 text-theme-accent text-xs font-bold transition"
                >
                  <Navigation className="w-3.5 h-3.5 shrink-0" />
                  <span>خرائط GPS</span>
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
