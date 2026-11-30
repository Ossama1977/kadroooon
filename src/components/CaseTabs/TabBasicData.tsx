import React, { useMemo } from 'react';
import {
  CaseFileRecord,
  CaseServiceRecord,
  CaseStatusValue,
  Center,
} from '../../types';
import {
  BEHEIRA_CITIES,
  CASE_STATUS_OPTIONS,
  COMMON_DIAGNOSES_SMART_LIST,
  autofillBranchMetadata,
  autofillFromEgyptianNationalId,
  calculateDetailedCaseAge,
} from '../../utils/caseHelpers';
import {
  Building2,
  Calendar,
  Copy,
  IdCard,
  MapPin,
  Phone,
  Sparkles,
  Stethoscope,
  User,
} from 'lucide-react';

interface TabBasicDataProps {
  caseFile: CaseFileRecord;
  services: CaseServiceRecord[];
  centers: Center[];
  readOnly?: boolean;
  onChange: (updates: Partial<CaseFileRecord>) => void;
}

export const TabBasicData: React.FC<TabBasicDataProps> = ({
  caseFile,
  services,
  centers,
  readOnly = false,
  onChange,
}) => {
  const ageDetails = useMemo(
    () => calculateDetailedCaseAge(caseFile.birthDate),
    [caseFile.birthDate]
  );

  const branchMeta = useMemo(
    () => autofillBranchMetadata(caseFile.centerId, centers),
    [caseFile.centerId, centers]
  );

  const totalPlannedSessions = useMemo(
    () => services.reduce((acc, s) => acc + (s.totalPlannedSessions || 0), 0),
    [services]
  );
  const totalCompletedSessions = useMemo(
    () => services.reduce((acc, s) => acc + (s.completedSessions || 0), 0),
    [services]
  );

  const handleNationalIdChange = (rawVal: string) => {
    const cleanDigits = rawVal.replace(/\D/g, '').slice(0, 14);
    const parsed = autofillFromEgyptianNationalId(cleanDigits);
    const updates: Partial<CaseFileRecord> = {
      nationalId: cleanDigits,
      nationalIdLast4: parsed.nationalIdLast4,
    };
    if (parsed.isValidPrefix && parsed.birthDate) {
      updates.birthDate = parsed.birthDate;
      if (parsed.age !== null) updates.age = parsed.age;
    }
    if (parsed.governorate) {
      updates.governorate = parsed.governorate;
    }
    if (parsed.gender) {
      updates.gender = parsed.gender;
    }
    onChange(updates);
  };

  const handleBirthDateChange = (val: string) => {
    const detailed = calculateDetailedCaseAge(val);
    onChange({
      birthDate: val,
      age: detailed ? detailed.years : undefined,
    });
  };

  const handleCenterChange = (newCenterId: string) => {
    const meta = autofillBranchMetadata(newCenterId, centers);
    onChange({
      centerId: newCenterId,
      centerName: meta.centerName,
      managerName: meta.managerName,
      city: caseFile.city?.trim() ? caseFile.city : meta.city || caseFile.city,
    });
  };

  return (
    <div className="space-y-4">
      {/* Live Relational Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
          <span className="text-[11px] text-theme-muted block">السن المحسوب تلقائياً</span>
          <strong className="text-sm font-black text-theme-accent mt-0.5 block">
            {ageDetails ? ageDetails.label : 'أدخل تاريخ الميلاد'}
          </strong>
        </div>
        <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
          <span className="text-[11px] text-theme-muted block">عدد الخدمات / الجلسات</span>
          <strong className="text-sm font-black text-theme-primary mt-0.5 block tabular-nums">
            {services.length} خدمات • {totalCompletedSessions}/{totalPlannedSessions} جلسة
          </strong>
        </div>
        <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
          <span className="text-[11px] text-theme-muted block">الفرع ومدير المركز</span>
          <strong className="text-sm font-black text-theme-primary mt-0.5 block truncate">
            {branchMeta.centerName || caseFile.centerId}
          </strong>
          {branchMeta.managerName && (
            <span className="text-[10px] text-theme-accent font-bold">
              مدير المركز: {branchMeta.managerName}
            </span>
          )}
        </div>
        <div className="p-3 rounded-2xl bg-theme-sub border border-theme-main">
          <span className="text-[11px] text-theme-muted block">الحالة الحالية ووضع الحفظ</span>
          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
            <span className="px-2 py-0.5 rounded-lg bg-theme-accent-light text-theme-accent font-black text-[11px]">
              {caseFile.status}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-theme-card border border-theme-main text-theme-secondary font-bold text-[10px]">
              {caseFile.draftState === 'draft' ? 'مسودة' : 'نهائي معتمد'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Basic Info Form Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        <div>
          <label className="font-bold text-theme-secondary flex items-center gap-1 mb-1">
            <User className="w-3.5 h-3.5 text-theme-accent" />
            <span>الاسم الكامل للحالة *</span>
          </label>
          <input
            type="text"
            disabled={readOnly}
            value={caseFile.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="مثال: يوسف أحمد محمد علي"
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold disabled:opacity-60"
          />
        </div>

        <div>
          <label className="font-bold text-theme-secondary flex items-center gap-1 mb-1">
            <IdCard className="w-3.5 h-3.5 text-theme-accent" />
            <span>الرقم القومي (يملأ الميلاد والنوع تلقائياً)</span>
          </label>
          <input
            type="text"
            dir="ltr"
            maxLength={14}
            disabled={readOnly}
            value={caseFile.nationalId || ''}
            onChange={(e) => handleNationalIdChange(e.target.value)}
            placeholder="14 رقم اختياري للطفل"
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono text-right disabled:opacity-60"
          />
        </div>

        <div>
          <label className="font-bold text-theme-secondary flex items-center gap-1 mb-1">
            <Calendar className="w-3.5 h-3.5 text-theme-accent" />
            <span>تاريخ الميلاد * {ageDetails ? `(${ageDetails.label})` : ''}</span>
          </label>
          <input
            type="date"
            disabled={readOnly}
            value={caseFile.birthDate}
            onChange={(e) => handleBirthDateChange(e.target.value)}
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono disabled:opacity-60"
          />
        </div>

        <div>
          <label className="font-bold text-theme-secondary block mb-1">النوع:</label>
          <select
            disabled={readOnly}
            value={caseFile.gender || 'ذكر'}
            onChange={(e) => onChange({ gender: e.target.value as 'ذكر' | 'أنثى' })}
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold disabled:opacity-60"
          >
            <option value="ذكر">ذكر</option>
            <option value="أنثى">أنثى</option>
          </select>
        </div>

        <div>
          <label className="font-bold text-theme-secondary flex items-center gap-1 mb-1">
            <Building2 className="w-3.5 h-3.5 text-theme-accent" />
            <span>الفرع / المركز التابع له *</span>
          </label>
          <select
            disabled={readOnly}
            value={caseFile.centerId}
            onChange={(e) => handleCenterChange(e.target.value)}
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold disabled:opacity-60"
          >
            {centers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="font-bold text-theme-secondary block mb-1">حالة الملف:</label>
          <select
            disabled={readOnly}
            value={caseFile.status}
            onChange={(e) => onChange({ status: e.target.value as CaseStatusValue })}
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold disabled:opacity-60"
          >
            {CASE_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="font-bold text-theme-secondary flex items-center gap-1 mb-1">
            <MapPin className="w-3.5 h-3.5 text-theme-accent" />
            <span>المدينة / المركز (قائمة ذكية):</span>
          </label>
          <input
            type="text"
            list="beheira-cities-smart"
            disabled={readOnly}
            value={caseFile.city}
            onChange={(e) => onChange({ city: e.target.value })}
            placeholder="اختر أو اكتب المدينة..."
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold disabled:opacity-60"
          />
          <datalist id="beheira-cities-smart">
            {BEHEIRA_CITIES.map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="font-bold text-theme-secondary block mb-1">المحافظة:</label>
          <input
            type="text"
            disabled={readOnly}
            value={caseFile.governorate}
            onChange={(e) => onChange({ governorate: e.target.value })}
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl disabled:opacity-60"
          />
        </div>

        <div>
          <label className="font-bold text-theme-secondary block mb-1">اسم المدرسة / الحضانة:</label>
          <input
            type="text"
            disabled={readOnly}
            value={caseFile.school || ''}
            onChange={(e) => onChange({ school: e.target.value })}
            placeholder="إن وجدت..."
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl disabled:opacity-60"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="font-bold text-theme-secondary block mb-1">العنوان التفصيلي:</label>
          <input
            type="text"
            disabled={readOnly}
            value={caseFile.address}
            onChange={(e) => onChange({ address: e.target.value })}
            placeholder="الشارع / القرية / أقرب علامة مميزة..."
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl disabled:opacity-60"
          />
        </div>

        <div>
          <label className="font-bold text-theme-secondary block mb-1">اسم ولي الأمر:</label>
          <input
            type="text"
            disabled={readOnly}
            value={caseFile.guardianName || ''}
            onChange={(e) => onChange({ guardianName: e.target.value })}
            placeholder="اسم الأب أو الأم"
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl disabled:opacity-60"
          />
        </div>

        <div>
          <label className="font-bold text-theme-secondary flex items-center gap-1 mb-1">
            <Phone className="w-3.5 h-3.5 text-theme-accent" />
            <span>رقم الهاتف *</span>
          </label>
          <input
            type="tel"
            dir="ltr"
            disabled={readOnly}
            value={caseFile.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
            placeholder="010xxxxxxxx"
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono text-right disabled:opacity-60"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-bold text-theme-secondary">رقم الواتساب:</label>
            {!readOnly && caseFile.phone && (
              <button
                type="button"
                onClick={() => onChange({ whatsapp: caseFile.phone })}
                className="text-[10px] font-black text-theme-accent flex items-center gap-1 cursor-pointer hover:underline"
              >
                <Copy className="w-3 h-3" />
                <span>نسخ الهاتف</span>
              </button>
            )}
          </div>
          <input
            type="tel"
            dir="ltr"
            disabled={readOnly}
            value={caseFile.whatsapp || ''}
            onChange={(e) => onChange({ whatsapp: e.target.value })}
            placeholder="010xxxxxxxx"
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono text-right disabled:opacity-60"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="font-bold text-theme-secondary flex items-center gap-1 mb-1">
            <Stethoscope className="w-3.5 h-3.5 text-theme-accent" />
            <span>التشخيص المبدئي / الرئيسي (اختر من القائمة الذكية أو اكتب):</span>
          </label>
          <input
            type="text"
            list="diagnoses-smart-list"
            disabled={readOnly}
            value={caseFile.diagnosis}
            onChange={(e) => onChange({ diagnosis: e.target.value })}
            placeholder="اختر التشخيص..."
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold disabled:opacity-60"
          />
          <datalist id="diagnoses-smart-list">
            {COMMON_DIAGNOSES_SMART_LIST.map((diag) => (
              <option key={diag} value={diag} />
            ))}
          </datalist>
          {!readOnly && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {COMMON_DIAGNOSES_SMART_LIST.slice(0, 6).map((diag) => (
                <button
                  key={diag}
                  type="button"
                  onClick={() => onChange({ diagnosis: diag })}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                    caseFile.diagnosis === diag
                      ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent'
                      : 'bg-theme-sub text-theme-secondary border-theme-main hover:border-theme-accent/50'
                  }`}
                >
                  {diag}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="font-bold text-theme-secondary flex items-center gap-1 mb-1">
            <Sparkles className="w-3.5 h-3.5 text-theme-accent" />
            <span>ملاحظات إدارية وطبية عامة:</span>
          </label>
          <textarea
            rows={2}
            disabled={readOnly}
            value={caseFile.notes || ''}
            onChange={(e) => onChange({ notes: e.target.value })}
            placeholder="أي ملاحظات عن الحالة الصحية أو المواعيد المفضلة أو التوصيات الأولية..."
            className="w-full bg-theme-sub border border-theme-main text-theme-primary p-2.5 rounded-xl disabled:opacity-60"
          />
        </div>
      </div>

      {/* Quick Schedule Summary Table inside Tab 1 */}
      {services.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-2 text-xs">
          <h4 className="font-black text-theme-accent">ملخص الجدول الأسبوعي والخدمات المرتبطة</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {services.map((srv) => (
              <div
                key={srv.id}
                className="p-2.5 rounded-xl bg-theme-card border border-theme-main flex items-center justify-between gap-2"
              >
                <div>
                  <strong className="text-theme-primary block">{srv.serviceName}</strong>
                  <span className="text-[11px] text-theme-muted">
                    أ/ {srv.specialistName} • {srv.dayOfWeek} ({srv.startTime} - {srv.endTime})
                  </span>
                </div>
                <span className="px-2 py-1 rounded-lg bg-theme-accent-light text-theme-accent font-black text-[11px] tabular-nums shrink-0">
                  {srv.completedSessions}/{srv.totalPlannedSessions}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
