import {
  NewDesignAccent,
  NewDesignConfig,
  NewDesignFontScale,
  NewDesignLanguage,
  NewDesignUiStyle,
} from '../types';

export const NEW_DESIGN_STORAGE_KEY = 'kadroooon_new_design_prefs_v1';

export const DEFAULT_NEW_DESIGN_CONFIG: NewDesignConfig = {
  enabled: true,
  darkMode: false,
  accent: 'rose',
  fontScale: 'md',
  uiStyle: 'rounded',
  language: 'ar',
  privacyMode: 'branch_only',
  securityLevel: 'standard',
  notifications: {
    push: true,
    messages: true,
    reportsPromos: true,
    sound: true,
    vibration: true,
  },
};

export function loadLocalNewDesignConfig(): NewDesignConfig {
  try {
    const raw = localStorage.getItem(NEW_DESIGN_STORAGE_KEY);
    if (!raw) return DEFAULT_NEW_DESIGN_CONFIG;
    const parsed = JSON.parse(raw) as Partial<NewDesignConfig>;
    return {
      ...DEFAULT_NEW_DESIGN_CONFIG,
      ...parsed,
      notifications: {
        ...DEFAULT_NEW_DESIGN_CONFIG.notifications,
        ...(parsed.notifications || {}),
      },
    };
  } catch {
    return DEFAULT_NEW_DESIGN_CONFIG;
  }
}

export function saveLocalNewDesignConfig(config: NewDesignConfig): void {
  try {
    localStorage.setItem(NEW_DESIGN_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}

export function applyNewDesignToDom(config: NewDesignConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (config.enabled) {
    root.classList.add('theme-new');
    root.classList.remove('theme-classic');
    root.setAttribute('data-design', 'modern');
    root.setAttribute('data-new-dark', config.darkMode ? 'true' : 'false');
    root.setAttribute('data-new-accent', config.accent);
    root.setAttribute('data-new-scale', config.fontScale);
    root.setAttribute('data-new-style', config.uiStyle);
    root.setAttribute('data-theme', config.darkMode ? 'dark' : 'light');
    if (config.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  } else {
    root.classList.add('theme-classic');
    root.classList.remove('theme-new');
    root.setAttribute('data-design', 'classic');
    root.removeAttribute('data-new-dark');
    root.removeAttribute('data-new-accent');
    root.removeAttribute('data-new-scale');
    root.removeAttribute('data-new-style');
  }
}

export const NEW_DESIGN_ACCENTS: {
  id: NewDesignAccent;
  labelAr: string;
  labelEn: string;
  hex: string;
}[] = [
  { id: 'rose', labelAr: 'وردي متوهج', labelEn: 'Rose', hex: '#F43F5E' },
  { id: 'purple', labelAr: 'بنفسجي', labelEn: 'Purple', hex: '#9333EA' },
  { id: 'blue', labelAr: 'أزرق سماوي', labelEn: 'Blue', hex: '#3B82F6' },
  { id: 'emerald', labelAr: 'أخضر زمردي', labelEn: 'Emerald', hex: '#10B981' },
  { id: 'yellow', labelAr: 'أصفر ساطع', labelEn: 'Yellow', hex: '#FACC15' },
  { id: 'orange', labelAr: 'برتقالي', labelEn: 'Orange', hex: '#F97316' },
  { id: 'gold', labelAr: 'ذهبي ملكي', labelEn: 'Gold', hex: '#E9B44C' },
];

export const NEW_DESIGN_LANGUAGES: {
  id: NewDesignLanguage;
  flag: string;
  nativeName: string;
  subtitleAr: string;
}[] = [
  { id: 'ar', flag: '🇪🇬', nativeName: 'العربية (مصر)', subtitleAr: 'اللغة الرسمية المعتمدة' },
  { id: 'en', flag: '🇺🇸', nativeName: 'English (US)', subtitleAr: 'إنجليزية عالمية' },
  { id: 'es', flag: '🇪🇸', nativeName: 'Español', subtitleAr: 'الإسبانية' },
  { id: 'fr', flag: '🇫🇷', nativeName: 'Français', subtitleAr: 'الفرنسية' },
  { id: 'de', flag: '🇩🇪', nativeName: 'Deutsch', subtitleAr: 'الألمانية' },
];

export const NEW_DESIGN_FONT_SCALES: {
  id: NewDesignFontScale;
  labelAr: string;
  samplePx: string;
}[] = [
  { id: 'sm', labelAr: 'صغير', samplePx: '13px' },
  { id: 'md', labelAr: 'متوسط', samplePx: '14px' },
  { id: 'lg', labelAr: 'كبير', samplePx: '15.5px' },
  { id: 'xl', labelAr: 'كبير جداً', samplePx: '17px' },
];

export const NEW_DESIGN_UI_STYLES: {
  id: NewDesignUiStyle;
  labelAr: string;
  descAr: string;
}[] = [
  { id: 'rounded', labelAr: 'دائري كبسولي (Rounded)', descAr: 'أزرار زجاجية مستديرة بالكامل' },
  { id: 'soft', labelAr: 'ناعم متوازن (Soft)', descAr: 'حواف لطيفة مرنة للكروت والأزرار' },
  { id: 'crisp', labelAr: 'حاد احترافي (Crisp)', descAr: 'خطوط هندسية دقيقة عالية الوضوح' },
];

const LABELS: Record<NewDesignLanguage, Record<string, string>> = {
  ar: {
    title: 'الإعدادات والتصميم الذكي (Ajustes)',
    subtitle: 'خصّص تجربة kadroooon بالكامل مع الحفاظ على كافة خصائصك الكلاسيكية',
    darkMode: 'الوضع الداكن (Dark Mode)',
    darkModeDesc: 'اضغط للتبديل الفوري بين المظهر الداكن والفاتح',
    appearance: 'المظهر (Appearance)',
    language: 'اللغة (Language)',
    notifications: 'الإشعارات (Notifications)',
    privacy: 'الخصوصية (Privacy)',
    security: 'الأمان (Security)',
    push: 'إشعارات فورية (Push)',
    messages: 'رسائل المتابعة والحضور',
    reportsPromos: 'ملخصات التقارير والتنبيهات',
    sound: 'صوت التنبيه (Sound)',
    vibration: 'الاهتزاز (Vibration)',
    discard: 'تجاهل',
    review: 'مراجعة وحفظ',
    changesPending: 'تغييرات معلقة',
  },
  en: {
    title: 'Settings & Smart UI (Ajustes)',
    subtitle: 'Customize kadroooon look & feel or switch back to Classic anytime',
    darkMode: 'Dark Mode',
    darkModeDesc: 'Tap to switch between dark obsidian and crisp light mode',
    appearance: 'Appearance',
    language: 'Language',
    notifications: 'Notifications',
    privacy: 'Privacy',
    security: 'Security',
    push: 'Push Notifications',
    messages: 'Messages & Attendance Alerts',
    reportsPromos: 'Daily Reports & Summaries',
    sound: 'Notification Sound',
    vibration: 'Haptic Vibration',
    discard: 'Discard',
    review: 'Review & Save',
    changesPending: 'pending changes',
  },
  es: {
    title: 'Ajustes Inteligentes',
    subtitle: 'Haz que kadroooon sea tuya — cambia entre diseño nuevo y clásico',
    darkMode: 'Modo oscuro',
    darkModeDesc: 'Toca para cambiar el ambiente visual',
    appearance: 'Apariencia',
    language: 'Idioma',
    notifications: 'Notificaciones',
    privacy: 'Privacidad',
    security: 'Seguridad',
    push: 'Notificaciones Push',
    messages: 'Mensajes y alertas',
    reportsPromos: 'Resúmenes y reportes',
    sound: 'Sonido',
    vibration: 'Vibración',
    discard: 'Descartar',
    review: 'Revisar y guardar',
    changesPending: 'cambios pendientes',
  },
  fr: {
    title: 'Paramètres intelligents (Ajustes)',
    subtitle: 'Personnalisez kadroooon ou revenez au style classique à tout moment',
    darkMode: 'Mode sombre',
    darkModeDesc: 'Appuyez pour changer l’ambiance',
    appearance: 'Apparence',
    language: 'Langue',
    notifications: 'Notifications',
    privacy: 'Confidentialité',
    security: 'Sécurité',
    push: 'Notifications Push',
    messages: 'Messages & Alertes',
    reportsPromos: 'Rapports et résumés',
    sound: 'Son',
    vibration: 'Vibration',
    discard: 'Ignorer',
    review: 'Valider',
    changesPending: 'modifications en attente',
  },
  de: {
    title: 'Intelligente Einstellungen',
    subtitle: 'Passen Sie kadroooon an oder wechseln Sie zurück zum klassischen Design',
    darkMode: 'Dunkelmodus',
    darkModeDesc: 'Tippen zum Wechseln des Designs',
    appearance: 'Erscheinungsbild',
    language: 'Sprache',
    notifications: 'Benachrichtigungen',
    privacy: 'Datenschutz',
    security: 'Sicherheit',
    push: 'Push-Mitteilungen',
    messages: 'Nachrichten & Hinweise',
    reportsPromos: 'Berichte & Zusammenfassungen',
    sound: 'Ton',
    vibration: 'Vibration',
    discard: 'Verwerfen',
    review: 'Prüfen & Speichern',
    changesPending: 'ausstehende Änderungen',
  },
};

export function tDesign(lang: NewDesignLanguage, key: string): string {
  return LABELS[lang]?.[key] || LABELS.ar[key] || key;
}
