// NEW ADDITION - لا تمسح القديم
// First-Time Sent Copy Account Creation (ONLY 2 unrestricted optional fields: يوزر اختياري + باسوورد اختياري)
import React, { useState } from 'react';
import { Center, GeneratedAppLink, InternalUserRecord, Staff } from '../types';
import { normalizeInternalUsername, verifyInternalPassword } from '../utils/internalAuth';
import { KeyRound, Lock, ShieldAlert, Sparkles, UserCheck, Building2, User } from 'lucide-react';

interface CopyOnboardingGateProps {
  link: GeneratedAppLink;
  centers: Center[];
  staff?: Staff[];
  internalUsers?: InternalUserRecord[];
  initialCopyCode?: string;
  onCompleteRegistration: (params: {
    link: GeneratedAppLink;
    username: string;
    password: string;
    mode: 'register' | 'login_existing' | 'passwordless_reset';
    existingStaffId?: number;
  }) => Promise<void> | void;
  onCancelToLogin: () => void;
  onOpenComprehensiveHealth?: () => void;
}

export const CopyOnboardingGate: React.FC<CopyOnboardingGateProps> = ({
  link,
  centers,
  staff = [],
  internalUsers = [],
  onCompleteRegistration,
  onCancelToLogin,
  onOpenComprehensiveHealth,
}) => {
  const [username, setUsername] = useState(link.username || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [existingUsernameMismatch, setExistingUsernameMismatch] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const boundBranchName =
    centers.find((c) => c.id === link.centerId)?.name || link.centerId;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setExistingUsernameMismatch(null);

    const rawUser = username.trim();
    const rawPass = password; // Unrestricted: allow any length or blank!
    const normUser = normalizeInternalUsername(rawUser);

    setSubmitting(true);
    try {
      if (normUser) {
        const matchedInternal = internalUsers.find(
          (u) => normalizeInternalUsername(u.username) === normUser
        );
        const matchedStaff = staff.find(
          (s) => s.username && normalizeInternalUsername(s.username) === normUser
        );

        if (matchedInternal || matchedStaff) {
          // Username already exists — log in directly if password matches or no password entered
          if (!rawPass) {
            await onCompleteRegistration({
              link,
              username: rawUser,
              password: '',
              mode: 'login_existing',
              existingStaffId: matchedInternal?.staffId || matchedStaff?.id,
            });
            return;
          }

          const hashOk = matchedInternal?.passwordHash
            ? await verifyInternalPassword(rawPass, matchedInternal.passwordHash)
            : matchedStaff?.passwordHash
            ? await verifyInternalPassword(rawPass, matchedStaff.passwordHash)
            : false;
          const legacyOk =
            Boolean(matchedStaff?.customPassword && matchedStaff.customPassword === rawPass);

          if (hashOk || legacyOk) {
            await onCompleteRegistration({
              link,
              username: rawUser,
              password: rawPass,
              mode: 'login_existing',
              existingStaffId: matchedInternal?.staffId || matchedStaff?.id,
            });
            return;
          }

          // Mismatch -> let user choose direct passwordless entry OR creating a new account without friction
          setExistingUsernameMismatch(rawUser);
          setError('اسم المستخدم مسجل مسبقاً بكلمة مرور مختلفة — يمكنك الدخول بدون باسوورد أو إنشاء حساب جديد فوراً.');
          return;
        }
      }

      await onCompleteRegistration({
        link,
        username: rawUser,
        password: rawPass,
        mode: 'register',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBypassOrCreateNew = async (choice: 'passwordless' | 'new') => {
    setSubmitting(true);
    setError('');
    try {
      await onCompleteRegistration({
        link,
        username:
          choice === 'new'
            ? `${username.trim() || 'user'}_${String(Date.now()).slice(-4)}`
            : username.trim(),
        password: password,
        mode: choice === 'passwordless' ? 'passwordless_reset' : 'register',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-theme-app p-4 font-sans" dir="rtl">
      <div className="w-full max-w-md bg-theme-card border-2 border-theme-accent/60 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5 text-theme-primary">
        <div className="text-center space-y-2 border-b border-theme-main pb-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-theme-accent text-theme-accent-contrast flex items-center justify-center shadow-lg">
            <UserCheck className="w-7 h-7" />
          </div>
          <h1 className="text-xl md:text-2xl font-black text-theme-primary">
            إنشاء حساب
          </h1>
          <p className="text-xs text-theme-secondary leading-relaxed">
            أول فتح للنسخة المرسلة: أدخل يوزر وباسوورد اختياريين (بدون أي قيود) واضغط دخول.
          </p>

          {/* Pre-bound Branch & Role Badge (Read-only from link — zero manual picking needed) */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 text-[11px]">
            <span className="px-2.5 py-1 rounded-xl bg-theme-sub border border-theme-main font-bold text-theme-accent flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" />
              <span>{boundBranchName}</span>
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 font-bold text-emerald-300">
              {link.roleType}
            </span>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-xs font-bold text-amber-300 space-y-2">
            <div className="flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {existingUsernameMismatch && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleBypassOrCreateNew('passwordless')}
                  className="flex-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] cursor-pointer"
                >
                  دخول بدون باسوورد
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleBypassOrCreateNew('new')}
                  className="flex-1 px-3 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast font-black text-[11px] cursor-pointer"
                >
                  إنشاء حساب جديد
                </button>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-black text-theme-secondary block mb-1.5">
              يوزر اختياري:
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-theme-muted absolute right-3 top-3.5" />
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                  setExistingUsernameMismatch(null);
                }}
                placeholder="اكتب اسم مستخدم أو اتركه فارغاً"
                className="w-full bg-theme-sub border border-theme-main text-theme-primary font-bold pr-9 pl-3 p-3 rounded-xl focus:outline-none focus:border-theme-accent"
              />
            </div>
          </div>

          <div>
            <label className="font-black text-theme-secondary block mb-1.5">
              باسوورد اختياري:
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-theme-muted absolute right-3 top-3.5" />
              <input
                type="password"
                dir="ltr"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="اختياري — بدون قيود أو حد أدنى"
                className="w-full bg-theme-sub border border-theme-main text-theme-primary font-mono font-bold pr-9 pl-3 p-3 rounded-xl focus:outline-none focus:border-theme-accent text-right"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              التسجيل داخلي مباشر بدون إيميل أو رقم هاتف — تفتح النسخة تلقائياً في المرات القادمة دون تكرار.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="liquid-btn w-full min-h-[48px] bg-theme-accent text-theme-accent-contrast font-black py-3 rounded-xl text-sm shadow-xl cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'جاري الدخول وحفظ الحساب...' : 'إنشاء حساب ودخول'}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {onOpenComprehensiveHealth && (
              <button
                type="button"
                onClick={onOpenComprehensiveHealth}
                className="px-4 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 font-black text-xs flex items-center gap-1.5 cursor-pointer transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تهيئة شاملة</span>
              </button>
            )}
            <button
              type="button"
              onClick={onCancelToLogin}
              className="flex-1 py-2 text-[11px] font-bold text-theme-muted hover:text-theme-primary cursor-pointer"
            >
              العودة لشاشة الدخول الرئيسية
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
