// NEW ADDITION - لا تمسح القديم
// First-Time Manager Account Creation Gate (shown ONLY once when Firestore `users` is empty)
import React, { useState } from 'react';
import { Building2, KeyRound, Lock, ShieldCheck, Smartphone, User, UserCheck } from 'lucide-react';
import { Center, InternalUserRecord } from '../types';
import { DECREE_463_CENTERS } from '../layers/decree463Seed';
import { hashInternalPassword, normalizeInternalUsername } from '../utils/internalAuth';

interface InitialManagerSetupModalProps {
  centers: Center[];
  deviceId: string;
  onCompleteManagerSetup: (params: {
    user: InternalUserRecord;
    rawPassword: string;
  }) => Promise<void> | void;
  onSwitchToLogin?: () => void;
}

export const InitialManagerSetupModal: React.FC<InitialManagerSetupModalProps> = ({
  centers,
  deviceId,
  onCompleteManagerSetup,
  onSwitchToLogin,
}) => {
  const approvedBranches = centers.length > 0 ? centers : DECREE_463_CENTERS;

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [centerId, setCenterId] = useState<string>(approvedBranches[0]?.id || 'ABADEYA-005');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    const cleanUsername = normalizeInternalUsername(username || phone);
    const cleanPass = password.trim();
    const cleanPhone = phone.replace(/\D/g, '');

    if (cleanName.length < 3) {
      setError('يرجى إدخال الاسم الكامل للمدير (3 أحرف على الأقل).');
      return;
    }
    if (cleanUsername.length < 3) {
      setError('يرجى إدخال اسم مستخدم صالح (3 أحرف أو أرقام على الأقل).');
      return;
    }
    if (cleanPass.length < 4) {
      setError('يرجى اختيار كلمة مرور من 4 أحرف أو أرقام على الأقل.');
      return;
    }
    if (cleanPass !== confirmPassword.trim()) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    if (cleanPhone.length < 8) {
      setError('يرجى إدخال رقم موبايل صحيح.');
      return;
    }

    setSubmitting(true);
    try {
      const passwordHash = await hashInternalPassword(cleanPass);
      const nowIso = new Date().toISOString();
      const managerRecord: InternalUserRecord = {
        id: `mgr_${Date.now()}`,
        name: cleanName,
        username: cleanUsername,
        passwordHash,
        role: 'مدير',
        centerId: centerId || approvedBranches[0]?.id || 'ABADEYA-005',
        phone: cleanPhone,
        boundDeviceId: deviceId,
        isActive: true,
        createdAt: nowIso,
      };
      await onCompleteManagerSetup({ user: managerRecord, rawPassword: cleanPass });
    } catch (err) {
      setError(
        `تعذر حفظ حساب المدير: ${err instanceof Error ? err.message : 'حاول مرة أخرى'}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-theme-app p-4 font-sans">
      <div className="w-full max-w-lg bg-theme-card border border-theme-accent/50 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5 text-theme-primary">
        <div className="text-center space-y-2 border-b border-theme-main pb-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-theme-accent text-theme-accent-contrast flex items-center justify-center shadow-lg">
            <UserCheck className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-theme-primary">
            إنشاء حساب المدير لأول مرة — kadroooon
          </h1>
          <p className="text-xs text-theme-secondary leading-relaxed">
            أول تشغيل لقاعدة البيانات المركزية: أنشئ حساب المدير الرئيسي لمرة واحدة فقط. بعد ذلك يتم إنشاء جميع حسابات الموظفين من داخل النظام بواسطة المدير فقط.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-xs font-bold text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="font-black text-theme-secondary block mb-1.5">
              الاسم الكامل للمدير *
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-theme-muted absolute right-3 top-3.5" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: اسامه حسن علي الصماد"
                className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-9 pl-3 p-3 rounded-xl focus:outline-none focus:border-theme-accent"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-black text-theme-secondary block mb-1.5">
                اسم المستخدم *
              </label>
              <input
                type="text"
                dir="ltr"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="osama.admin"
                className="w-full bg-theme-sub border border-theme-main text-theme-primary font-mono font-bold p-3 rounded-xl focus:outline-none focus:border-theme-accent text-right"
                required
              />
            </div>

            <div>
              <label className="font-black text-theme-secondary block mb-1.5">
                رقم الموبايل *
              </label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-theme-muted absolute right-3 top-3.5" />
                <input
                  type="tel"
                  dir="ltr"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="01XXXXXXXXX"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary font-mono font-bold pr-9 pl-3 p-3 rounded-xl focus:outline-none focus:border-theme-accent text-right"
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <label className="font-black text-theme-secondary block mb-1.5">
              الفرع التابع له *
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-theme-muted absolute right-3 top-3.5" />
              <select
                value={centerId}
                onChange={(e) => setCenterId(e.target.value)}
                className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-9 pl-3 p-3 rounded-xl focus:outline-none focus:border-theme-accent"
                required
              >
                {approvedBranches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-black text-theme-secondary block mb-1.5">
                كلمة المرور *
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-theme-muted absolute right-3 top-3.5" />
                <input
                  type="password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary font-mono font-bold pr-9 pl-3 p-3 rounded-xl focus:outline-none focus:border-theme-accent text-right"
                  required
                />
              </div>
            </div>

            <div>
              <label className="font-black text-theme-secondary block mb-1.5">
                تأكيد كلمة المرور *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-theme-muted absolute right-3 top-3.5" />
                <input
                  type="password"
                  dir="ltr"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-theme-sub border border-theme-main text-theme-primary font-mono font-bold pr-9 pl-3 p-3 rounded-xl focus:outline-none focus:border-theme-accent text-right"
                  required
                />
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              يتم تشفير كلمة المرور وحفظ الحساب داخل قاعدة بيانات Firestore (جدول users) مع ربط الجهاز الحالي تلقائياً لعدم تكرار شاشة الدخول.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="liquid-btn w-full min-h-[46px] bg-theme-accent text-theme-accent-contrast font-black py-3 rounded-xl text-sm shadow-xl cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'جاري حفظ حساب المدير...' : 'إنشاء حساب المدير وبدء العمل الآن'}
          </button>

          {onSwitchToLogin && (
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="w-full py-2 text-[11px] font-bold text-theme-muted hover:text-theme-primary cursor-pointer"
            >
              لدي حساب مسجل بالفعل — الانتقال لتسجيل الدخول
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
