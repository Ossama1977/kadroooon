import React, { useState, useEffect } from 'react';
import {
  NewDesignConfig,
  NewDesignLanguage,
} from '../types';
import {
  NEW_DESIGN_ACCENTS,
  NEW_DESIGN_FONT_SCALES,
  NEW_DESIGN_LANGUAGES,
  NEW_DESIGN_UI_STYLES,
  tDesign,
} from '../utils/newDesignPrefs';
import { playSuccessChime } from '../utils/audio';
import {
  Moon,
  Palette,
  Globe,
  Bell,
  Lock,
  Shield,
  ChevronLeft,
  Check,
  Sparkles,
  Volume2,
  Vibrate,
  MessageSquare,
  Tag,
  Cloud,
} from 'lucide-react';

interface NewDesignSettingsLayerProps {
  config: NewDesignConfig;
  onUpdateConfig: (next: NewDesignConfig, syncToCloud?: boolean) => Promise<void> | void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

type SubScreen = 'hub' | 'appearance' | 'language' | 'notifications' | 'privacy' | 'security';

export const NewDesignSettingsLayer: React.FC<NewDesignSettingsLayerProps> = ({
  config,
  onUpdateConfig,
  onShowToast,
}) => {
  const [draft, setDraft] = useState<NewDesignConfig>(config);
  const [subScreen, setSubScreen] = useState<SubScreen>('hub');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const countChanges = (): number => {
    let n = 0;
    if (draft.enabled !== config.enabled) n++;
    if (draft.darkMode !== config.darkMode) n++;
    if (draft.accent !== config.accent) n++;
    if (draft.fontScale !== config.fontScale) n++;
    if (draft.uiStyle !== config.uiStyle) n++;
    if (draft.language !== config.language) n++;
    if (draft.privacyMode !== config.privacyMode) n++;
    if (draft.securityLevel !== config.securityLevel) n++;
    if (draft.notifications.push !== config.notifications.push) n++;
    if (draft.notifications.messages !== config.notifications.messages) n++;
    if (draft.notifications.reportsPromos !== config.notifications.reportsPromos) n++;
    if (draft.notifications.sound !== config.notifications.sound) n++;
    if (draft.notifications.vibration !== config.notifications.vibration) n++;
    return n;
  };

  const pendingCount = countChanges();
  const lang = draft.language;

  const handleImmediateToggleDesignMode = async () => {
    const next: NewDesignConfig = { ...draft, enabled: !draft.enabled };
    setDraft(next);
    await onUpdateConfig(next, true);
    onShowToast(
      next.enabled
        ? 'تم تفعيل التصميم الجديد (New Design) وحفظه في المتصفح و Firestore ✅'
        : 'تم الرجوع إلى التصميم الكلاسيكي (Classic) وحفظ التفضيل ✅',
      'success'
    );
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await onUpdateConfig(draft, true);
      onShowToast('تم حفظ تفضيلات التصميم الجديد ومزامنتها سحابياً مع Firestore ✓', 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = () => {
    setDraft(config);
    onShowToast('تم تجاهل التعديلات غير المحفوظة', 'info');
  };

  const toggleNotificationField = (field: keyof NewDesignConfig['notifications']) => {
    const nextVal = !draft.notifications[field];
    if (field === 'sound' && nextVal) {
      playSuccessChime();
    }
    if (field === 'vibration' && nextVal && typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(45);
    }
    setDraft((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [field]: nextVal,
      },
    }));
  };

  const activeAccentObj = NEW_DESIGN_ACCENTS.find((a) => a.id === draft.accent) || NEW_DESIGN_ACCENTS[0];
  const activeScaleObj = NEW_DESIGN_FONT_SCALES.find((s) => s.id === draft.fontScale) || NEW_DESIGN_FONT_SCALES[1];
  const activeStyleObj = NEW_DESIGN_UI_STYLES.find((s) => s.id === draft.uiStyle) || NEW_DESIGN_UI_STYLES[0];
  const activeLangObj = NEW_DESIGN_LANGUAGES.find((l) => l.id === draft.language) || NEW_DESIGN_LANGUAGES[0];

  return (
    <div className="bg-theme-card border-2 border-theme-accent/40 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5 relative overflow-hidden">
      {/* Top Toggle Switch: New Design vs Classic Design */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-theme-main pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl liquid-btn-active-glow flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base md:text-lg font-black text-theme-primary">
              {tDesign(lang, 'title')}
            </h2>
            <p className="text-xs text-theme-secondary mt-0.5">
              {tDesign(lang, 'subtitle')}
            </p>
          </div>
        </div>

        {/* Toggle Switch */}
        <button
          type="button"
          onClick={handleImmediateToggleDesignMode}
          className={`liquid-btn px-4 py-2.5 rounded-full text-xs font-black flex items-center gap-3 cursor-pointer shrink-0 transition ${
            draft.enabled
              ? 'liquid-btn-active-glow'
              : 'liquid-btn-obsidian'
          }`}
        >
          <span
            className={`w-9 h-5 rounded-full relative transition-colors flex items-center px-0.5 ${
              draft.enabled ? 'bg-black/30' : 'bg-white/20'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                draft.enabled ? '-translate-x-4' : 'translate-x-0'
              }`}
            />
          </span>
          <span>
            {draft.enabled
              ? 'التصميم الجديد مفعّل (New Design)'
              : 'التصميم الكلاسيكي (Classic)'}
          </span>
        </button>
      </div>

      {/* Interactive Liquid Button Showcase (inspired by attached 333.jpg) */}
      <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-black text-theme-accent block">
            معاينة الأزرار السائلة (Liquid Glass Capsule)
          </span>
          <span className="text-[11px] text-theme-secondary">
            يتفعل التصميم الزجاجي المتوهج على جميع الأزرار الأساسية عند تفعيل التصميم الجديد
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                darkMode: !prev.darkMode,
              }))
            }
            className="liquid-btn-obsidian px-4 py-2 rounded-full text-xs font-black flex items-center gap-2 cursor-pointer"
          >
            <Moon className="w-3.5 h-3.5 text-rose-400" />
            <span>{draft.darkMode ? 'داكن' : 'فاتح'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubScreen('appearance')}
            className="liquid-btn-active-glow px-4 py-2 rounded-full text-xs font-black flex items-center gap-2 cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{activeAccentObj.labelAr}</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation breadcrumb when inside a sub-screen */}
      {subScreen !== 'hub' && (
        <div className="flex items-center justify-between bg-theme-sub px-3.5 py-2 rounded-2xl border border-theme-main">
          <button
            type="button"
            onClick={() => setSubScreen('hub')}
            className="text-xs font-black text-theme-accent flex items-center gap-1 cursor-pointer hover:underline"
          >
            <span>➔ العودة إلى قائمة Ajustes</span>
          </button>
          <span className="text-xs font-black text-theme-primary">
            {subScreen === 'appearance' && tDesign(lang, 'appearance')}
            {subScreen === 'language' && tDesign(lang, 'language')}
            {subScreen === 'notifications' && tDesign(lang, 'notifications')}
            {subScreen === 'privacy' && tDesign(lang, 'privacy')}
            {subScreen === 'security' && tDesign(lang, 'security')}
          </span>
        </div>
      )}

      {/* HUB: Grouped Ajustes Rows (inspired by 3333.jpg) */}
      {subScreen === 'hub' && (
        <div className="space-y-4 text-xs">
          {/* Dark Mode Row */}
          <div
            onClick={() => setDraft((p) => ({ ...p, darkMode: !p.darkMode }))}
            className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main hover:border-theme-accent/50 flex items-center justify-between gap-3 cursor-pointer transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
                <Moon className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-sm font-black text-theme-primary block">
                  {tDesign(lang, 'darkMode')}
                </strong>
                <span className="text-[11px] text-theme-secondary">
                  {tDesign(lang, 'darkModeDesc')}
                </span>
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition flex items-center ${
                draft.darkMode ? 'bg-theme-accent justify-end' : 'bg-slate-400/40 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow" />
            </div>
          </div>

          {/* PERSONALIZATION GROUP */}
          <div className="space-y-2">
            <span className="text-[10px] font-black tracking-wider text-theme-muted px-1 block">
              التخصيص • PERSONALIZATION
            </span>
            <div className="rounded-2xl bg-theme-sub border border-theme-main divide-y divide-theme-main overflow-hidden">
              <button
                type="button"
                onClick={() => setSubScreen('appearance')}
                className="w-full p-3.5 flex items-center justify-between gap-3 hover:bg-theme-card/60 transition cursor-pointer text-right"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
                    <Palette className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-sm font-black text-theme-primary block">
                      {tDesign(lang, 'appearance')}
                    </strong>
                    <span className="text-[11px] text-theme-secondary">
                      {activeAccentObj.labelAr} • {activeScaleObj.labelAr} • {activeStyleObj.labelAr.split(' ')[0]}
                    </span>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-theme-muted" />
              </button>

              <button
                type="button"
                onClick={() => setSubScreen('language')}
                className="w-full p-3.5 flex items-center justify-between gap-3 hover:bg-theme-card/60 transition cursor-pointer text-right"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-sm font-black text-theme-primary block">
                      {tDesign(lang, 'language')}
                    </strong>
                    <span className="text-[11px] text-theme-secondary">
                      {activeLangObj.flag} {activeLangObj.nativeName}
                    </span>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-theme-muted" />
              </button>
            </div>
          </div>

          {/* ALERTS GROUP */}
          <div className="space-y-2">
            <span className="text-[10px] font-black tracking-wider text-theme-muted px-1 block">
              التنبيهات • ALERTS
            </span>
            <div className="rounded-2xl bg-theme-sub border border-theme-main overflow-hidden">
              <button
                type="button"
                onClick={() => setSubScreen('notifications')}
                className="w-full p-3.5 flex items-center justify-between gap-3 hover:bg-theme-card/60 transition cursor-pointer text-right"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-sm font-black text-theme-primary block">
                      {tDesign(lang, 'notifications')}
                    </strong>
                    <span className="text-[11px] text-theme-secondary">
                      Push: {draft.notifications.push ? 'مفعّل' : 'متوقف'} • الصوت: {draft.notifications.sound ? 'نعم' : 'لا'} • الاهتزاز: {draft.notifications.vibration ? 'نعم' : 'لا'}
                    </span>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-theme-muted" />
              </button>
            </div>
          </div>

          {/* PRIVACY & SECURITY GROUP */}
          <div className="space-y-2">
            <span className="text-[10px] font-black tracking-wider text-theme-muted px-1 block">
              الخصوصية والأمان • PRIVACY &amp; SECURITY
            </span>
            <div className="rounded-2xl bg-theme-sub border border-theme-main divide-y divide-theme-main overflow-hidden">
              <button
                type="button"
                onClick={() => setSubScreen('privacy')}
                className="w-full p-3.5 flex items-center justify-between gap-3 hover:bg-theme-card/60 transition cursor-pointer text-right"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-sm font-black text-theme-primary block">
                      {tDesign(lang, 'privacy')}
                    </strong>
                    <span className="text-[11px] text-theme-secondary">
                      {draft.privacyMode === 'branch_only'
                        ? 'ظاهر لمديري الفرع والإدارة فقط'
                        : draft.privacyMode === 'managers_only'
                        ? 'مقيّد للمدير العام فقط'
                        : 'مرئي لكل الأعضاء المصرح لهم'}
                    </span>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-theme-muted" />
              </button>

              <button
                type="button"
                onClick={() => setSubScreen('security')}
                className="w-full p-3.5 flex items-center justify-between gap-3 hover:bg-theme-card/60 transition cursor-pointer text-right"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-sm font-black text-theme-primary block">
                      {tDesign(lang, 'security')}
                    </strong>
                    <span className="text-[11px] text-theme-secondary">
                      {draft.securityLevel === 'strict_device_lock'
                        ? 'حماية قصوى (قفل الجهاز + تشفير القومي)'
                        : 'حماية أساسية (Anonymous Auth + تشفير القومي)'}
                    </span>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-theme-muted" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-SCREEN: APPEARANCE (7 Swatches + Aa Font Scale + UI Style) */}
      {subScreen === 'appearance' && (
        <div className="space-y-5 text-xs">
          {/* 7 Swatches */}
          <div className="space-y-2">
            <label className="font-black text-theme-primary block">
              اختر لون التمييز الأساسي (7 درجات عالية التباين):
            </label>
            <div className="flex flex-wrap gap-2.5">
              {NEW_DESIGN_ACCENTS.map((sw) => {
                const selected = draft.accent === sw.id;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, accent: sw.id }))}
                    className={`flex items-center gap-2 px-3 py-2 rounded-2xl border transition cursor-pointer ${
                      selected
                        ? 'border-theme-accent bg-theme-accent-light shadow-md font-black'
                        : 'border-theme-main bg-theme-sub hover:border-theme-accent/40 font-bold'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-lg border border-white/30 shadow-inner flex items-center justify-center text-[10px]"
                      style={{ backgroundColor: sw.hex }}
                    >
                      {selected && <Check className="w-3 h-3 text-white drop-shadow" />}
                    </span>
                    <span className="text-theme-primary">{sw.labelAr}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aa Font Scale */}
          <div className="space-y-2">
            <label className="font-black text-theme-primary block">
              حجم الخط (Aa):
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {NEW_DESIGN_FONT_SCALES.map((sc) => {
                const selected = draft.fontScale === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, fontScale: sc.id }))}
                    className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                      selected
                        ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent font-black shadow'
                        : 'bg-theme-sub border-theme-main text-theme-primary font-bold'
                    }`}
                  >
                    <span className="block text-sm font-black">Aa</span>
                    <span className="text-[11px] opacity-90">
                      {sc.labelAr} ({sc.samplePx})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* UI Style */}
          <div className="space-y-2">
            <label className="font-black text-theme-primary block">
              شكل الحواف والأزرار (UI Style):
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {NEW_DESIGN_UI_STYLES.map((st) => {
                const selected = draft.uiStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, uiStyle: st.id }))}
                    className={`p-3 rounded-2xl border text-right transition cursor-pointer ${
                      selected
                        ? 'border-theme-accent bg-theme-accent-light font-black'
                        : 'border-theme-main bg-theme-sub font-bold'
                    }`}
                  >
                    <span className="block text-theme-primary">{st.labelAr}</span>
                    <span className="text-[10px] text-theme-secondary block mt-0.5">{st.descAr}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-SCREEN: LANGUAGE PICKER WITH FLAGS */}
      {subScreen === 'language' && (
        <div className="space-y-2 text-xs">
          <p className="text-theme-secondary font-bold mb-2">
            اختر لغة عرض شاشة الإعدادات الذكية (مع الحفاظ على التقارير الرسمية RTL):
          </p>
          <div className="rounded-2xl bg-theme-sub border border-theme-main divide-y divide-theme-main overflow-hidden">
            {NEW_DESIGN_LANGUAGES.map((l) => {
              const selected = draft.language === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, language: l.id as NewDesignLanguage }))}
                  className="w-full p-3.5 flex items-center justify-between hover:bg-theme-card/60 transition cursor-pointer text-right"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl leading-none">{l.flag}</span>
                    <div>
                      <strong className="text-sm font-black text-theme-primary block">
                        {l.nativeName}
                      </strong>
                      <span className="text-[11px] text-theme-muted">{l.subtitleAr}</span>
                    </div>
                  </div>
                  {selected && (
                    <span className="w-7 h-7 rounded-full bg-theme-accent text-theme-accent-contrast flex items-center justify-center">
                      <Check className="w-4 h-4" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-SCREEN: NOTIFICATIONS */}
      {subScreen === 'notifications' && (
        <div className="space-y-4 text-xs">
          <div className="rounded-2xl bg-theme-sub border border-theme-main divide-y divide-theme-main overflow-hidden">
            {(
              [
                { key: 'push', label: tDesign(lang, 'push'), icon: Bell, desc: 'تنبيهات لحظية عند تسجيل الحضور وخارج النطاق' },
                { key: 'messages', label: tDesign(lang, 'messages'), icon: MessageSquare, desc: 'إشعارات التأخير وطلبات الاستئذان' },
                { key: 'reportsPromos', label: tDesign(lang, 'reportsPromos'), icon: Tag, desc: 'تذكير التقارير المجدولة (10 ص / 3 م / 8 م)' },
                { key: 'sound', label: tDesign(lang, 'sound'), icon: Volume2, desc: 'تشغيل نغمة صوتية خفيفة عند كل عملية ناجحة' },
                { key: 'vibration', label: tDesign(lang, 'vibration'), icon: Vibrate, desc: 'اهتزاز خفيف على الموبايل عند مسح QR' },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isOn = draft.notifications[item.key];
              return (
                <div
                  key={item.key}
                  onClick={() => toggleNotificationField(item.key)}
                  className="p-3.5 flex items-center justify-between gap-3 hover:bg-theme-card/60 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-theme-accent-light text-theme-accent flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="text-sm font-black text-theme-primary block">{item.label}</strong>
                      <span className="text-[11px] text-theme-secondary">{item.desc}</span>
                    </div>
                  </div>
                  <div
                    className={`w-11 h-6 rounded-full p-0.5 transition flex items-center shrink-0 ${
                      isOn ? 'bg-theme-accent justify-end' : 'bg-slate-400/40 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-SCREEN: PRIVACY */}
      {subScreen === 'privacy' && (
        <div className="space-y-2 text-xs">
          {[
            { id: 'branch_only', title: 'إظهار بيانات الكادر لمديري الفرع والإدارة فقط', desc: 'إخفاء أرقام الهواتف والرقم القومي عن المستخدمين غير المصرح لهم' },
            { id: 'managers_only', title: 'صلاحية المدير العام فقط لعرض PII', desc: 'قصر كشف الأرقام والملفات الحساسة على الإدارة المركزية' },
            { id: 'everyone', title: 'عرض دليل التواصل للفرع بالكامل', desc: 'تسهيل تواصل الأخصائيين داخل نفس المركز مع بقاء الرقم القومي مشفراً' },
          ].map((opt) => {
            const selected = draft.privacyMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    privacyMode: opt.id as NewDesignConfig['privacyMode'],
                  }))
                }
                className={`w-full p-3.5 rounded-2xl border text-right flex items-center justify-between gap-3 cursor-pointer transition ${
                  selected ? 'border-theme-accent bg-theme-accent-light' : 'border-theme-main bg-theme-sub'
                }`}
              >
                <div>
                  <strong className="text-theme-primary block font-black">{opt.title}</strong>
                  <span className="text-[11px] text-theme-secondary">{opt.desc}</span>
                </div>
                {selected && <Check className="w-4 h-4 text-theme-accent shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {/* SUB-SCREEN: SECURITY */}
      {subScreen === 'security' && (
        <div className="space-y-2 text-xs">
          {[
            { id: 'standard', title: 'الحماية القياسية (Firebase Anonymous + تشفير محلي)', desc: 'مناسب للتشغيل السريع عبر الأجهزة مع قفل قواعد Firestore' },
            { id: 'strict_device_lock', title: 'الحماية المشددة (ربط الجهاز الإلزامي + تدقيق PII)', desc: 'يلزم التحقق من Device Lock لكل بصمة حضور وتسجيل كافة عمليات العرض' },
          ].map((opt) => {
            const selected = draft.securityLevel === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    securityLevel: opt.id as NewDesignConfig['securityLevel'],
                  }))
                }
                className={`w-full p-3.5 rounded-2xl border text-right flex items-center justify-between gap-3 cursor-pointer transition ${
                  selected ? 'border-theme-accent bg-theme-accent-light' : 'border-theme-main bg-theme-sub'
                }`}
              >
                <div>
                  <strong className="text-theme-primary block font-black">{opt.title}</strong>
                  <span className="text-[11px] text-theme-secondary">{opt.desc}</span>
                </div>
                {selected && <Check className="w-4 h-4 text-theme-accent shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom Floating Review Bar (inspired by 3333.jpg: X cambios • Descartar • Revisar) */}
      <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-accent/40 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              pendingCount > 0 ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'
            }`}
          />
          <strong className="font-black text-theme-primary">
            {pendingCount > 0
              ? `${pendingCount} ${tDesign(lang, 'changesPending')}`
              : 'كافة التغييرات محفوظة في السحابة ✓'}
          </strong>
        </div>

        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="px-3.5 py-2 rounded-xl bg-theme-card border border-theme-main text-theme-secondary hover:text-theme-primary font-bold text-xs cursor-pointer"
            >
              {tDesign(lang, 'discard')}
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className="liquid-btn liquid-btn-active-glow px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{saving ? 'جاري الحفظ...' : tDesign(lang, 'review')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
