import React from 'react';
import { ThemeConfig, ThemeMode, AccentColor, TextDensity } from '../types';
import { Palette, Sun, Moon, Sparkles, Check, X, ShieldCheck, Eye } from 'lucide-react';

interface ThemeModalProps {
  themeConfig: ThemeConfig;
  onUpdateTheme: (updated: Partial<ThemeConfig>) => void;
  onClose: () => void;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  themeConfig,
  onUpdateTheme,
  onClose,
}) => {
  const modes: { id: ThemeMode; label: string; icon: React.ReactNode; desc: string }[] = [
    {
      id: 'dark',
      label: 'الداكن الكحلي (SANAD PRO)',
      icon: <Moon className="w-4 h-4 text-[#E9B44C]" />,
      desc: 'النمط المعتمد الليلي بخلفية كحلية راقية وتباين مريح للعين',
    },
    {
      id: 'light',
      label: 'الفاتح الناصع (عالي التباين)',
      icon: <Sun className="w-4 h-4 text-amber-500" />,
      desc: 'خلفية بيضاء نقية مع نصوص داكنة 100% لمنع تداخل ألوان الخطوط مع الخلفية',
    },
    {
      id: 'royal',
      label: 'الكحلي الملكي (Deep Navy)',
      icon: <Sparkles className="w-4 h-4 text-indigo-400" />,
      desc: 'درجة داكنة عميقة فائقة الفخامة',
    },
  ];

  const accents: { id: AccentColor; label: string; hex: string; bgClass: string }[] = [
    { id: 'gold', label: 'الذهبي الملكي (الافتراضي)', hex: '#E9B44C', bgClass: 'bg-[#E9B44C]' },
    { id: 'blue', label: 'الأزرق الإداري الرسمي', hex: '#2563EB', bgClass: 'bg-blue-600' },
    { id: 'emerald', label: 'الأخضر الزمردي المعتمد', hex: '#059669', bgClass: 'bg-emerald-600' },
    { id: 'violet', label: 'البنفسجي الإبداعي', hex: '#7C3AED', bgClass: 'bg-purple-600' },
  ];

  const fonts = [
    { id: 'cairo', label: 'خط كايرو (Cairo)', desc: 'الخط القياسي الإداري المتناسق' },
    { id: 'alexandria', label: 'خط الإسكندرية (Alexandria)', desc: 'تصميم هندسي حديث فائق الوضوح' },
    { id: 'tajawal', label: 'خط تجوال (Tajawal)', desc: 'أناقة ناعمة وانسيابية في القراءة' },
  ];

  const buttonStyles = [
    { id: 'rounded', label: 'عصري مدور (Rounded)' },
    { id: 'pill', label: 'كبسولة دائرية (Pill)' },
    { id: 'sharp', label: 'زوايا كلاسيكية (Sharp)' },
  ];

  const densities: { id: TextDensity; label: string; desc: string }[] = [
    { id: 'normal', label: 'كثافة قياسية (متناسق)', desc: 'أحجام خطوط ومسافات متوازنة' },
    { id: 'large', label: 'كبير وعالي الوضوح (قراءة مريحة)', desc: 'خطوط ونصوص أكبر حجماً وأسهل في القراءة' },
  ];

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-theme-card border border-theme-main rounded-3xl p-5 sm:p-6 w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl space-y-5 text-theme-primary transition-all">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-theme-main pb-3 sticky top-0 bg-theme-card z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-theme-accent-light text-theme-accent flex items-center justify-center font-bold">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base md:text-lg text-theme-primary">
                تخصيص الواجهة والثيم الذكي
              </h3>
              <p className="text-[11px] text-theme-secondary">
                التحكم في الخطوط، الألوان، نمط الإضاءة، وشكل المفاتيح والنوافذ
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-theme-sub hover:opacity-80 text-theme-secondary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contrast Safety Badge */}
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-2.5 text-xs">
          <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
          <div>
            <p className="font-bold text-emerald-500">خاصية منع تداخل ألوان الخطوط نشطة ✓</p>
            <p className="text-[11px] text-theme-secondary mt-0.5">
              تضمن قراءة واضحة تماماً لجميع الجداول والنصوص والأزرار في الثيمين الفاتح والداكن.
            </p>
          </div>
        </div>

        {/* Mode Selector */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-theme-secondary block">
            نمط الإضاءة والخلفية:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {modes.map((m) => {
              const isSelected = themeConfig.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateTheme({ mode: m.id })}
                  className={`p-3 rounded-2xl border text-right transition cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-theme-accent bg-theme-accent-light shadow-md'
                      : 'border-theme-main bg-theme-sub hover:border-theme-accent/50'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    {m.icon}
                    {isSelected && <Check className="w-3.5 h-3.5 text-theme-accent" />}
                  </div>
                  <span className="font-black text-xs text-theme-primary block">{m.label}</span>
                  <span className="text-[10px] text-theme-muted mt-1 leading-tight line-clamp-2">{m.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Font Family Selector */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-theme-secondary block">
            نوع الخط العام (Typography):
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {fonts.map((f) => {
              const isSelected = (themeConfig.fontFamily || 'cairo') === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdateTheme({ fontFamily: f.id as any })}
                  className={`p-2.5 rounded-2xl border text-right transition cursor-pointer ${
                    isSelected
                      ? 'border-theme-accent bg-theme-accent-light'
                      : 'border-theme-main bg-theme-sub hover:border-theme-accent/50'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-black text-xs text-theme-primary">{f.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-theme-accent" />}
                  </div>
                  <span className="text-[10px] text-theme-muted block mt-0.5">{f.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color Selector */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-theme-secondary block">
            لون التمييز والأزرار النشطة (Accent Color):
          </label>
          <div className="grid grid-cols-2 gap-2">
            {accents.map((acc) => {
              const isSelected = themeConfig.accent === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onUpdateTheme({ accent: acc.id })}
                  className={`p-2.5 rounded-2xl border text-right transition cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'border-theme-accent bg-theme-accent-light shadow-md'
                      : 'border-theme-main bg-theme-sub hover:border-theme-accent/50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-4 h-4 rounded-full ${acc.bgClass} shadow-sm border border-white/20`}></span>
                    <span className="font-bold text-xs text-theme-primary">{acc.label}</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-theme-accent" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Button Style Selector */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-theme-secondary block">
            شكل وتنسيق المفاتيح والأزرار:
          </label>
          <div className="grid grid-cols-3 gap-2">
            {buttonStyles.map((btn) => {
              const isSelected = (themeConfig.buttonStyle || 'rounded') === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => onUpdateTheme({ buttonStyle: btn.id as any })}
                  className={`p-2 rounded-xl border text-center transition cursor-pointer text-xs font-bold ${
                    isSelected
                      ? 'border-theme-accent bg-theme-accent-light text-theme-primary'
                      : 'border-theme-main bg-theme-sub text-theme-secondary hover:border-theme-accent/50'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Text Density */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-theme-secondary block">
            حجم الخطوكثافة العرض:
          </label>
          <div className="grid grid-cols-2 gap-2">
            {densities.map((d) => {
              const isSelected = themeConfig.density === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onUpdateTheme({ density: d.id })}
                  className={`p-2.5 rounded-2xl border text-right transition cursor-pointer flex justify-between items-center ${
                    isSelected
                      ? 'border-theme-accent bg-theme-accent-light'
                      : 'border-theme-main bg-theme-sub hover:border-theme-accent/50'
                  }`}
                >
                  <div>
                    <span className="font-bold text-xs text-theme-primary block">{d.label}</span>
                    <span className="text-[10px] text-theme-muted">{d.desc}</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-theme-accent" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-3 border-t border-theme-main sticky bottom-0 bg-theme-card">
          <button
            onClick={() => onUpdateTheme({ mode: 'dark', accent: 'gold', density: 'normal', fontFamily: 'cairo', buttonStyle: 'rounded' })}
            className="flex-1 bg-theme-sub hover:opacity-80 text-theme-secondary border border-theme-main py-2.5 rounded-xl font-bold text-xs transition cursor-pointer"
          >
            استعادة ثيم SANAD PRO الأصلي
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-theme-accent hover:opacity-90 text-black py-2.5 rounded-xl font-black text-xs transition cursor-pointer shadow"
          >
            حفظ وإغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
