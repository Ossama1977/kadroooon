import { Staff } from '../types';

export const EGYPTIAN_GOV_CODES: Record<string, string> = {
  '01': 'القاهرة',
  '02': 'الإسكندرية',
  '03': 'بورسعيد',
  '04': 'السويس',
  '11': 'دمياط',
  '12': 'الدقهلية',
  '13': 'الشرقية',
  '14': 'القليوبية',
  '15': 'كفر الشيخ',
  '16': 'الغربية',
  '17': 'المنوفية',
  '18': 'البحيرة',
  '19': 'الإسماعيلية',
  '21': 'الجيزة',
  '22': 'بني سويف',
  '23': 'الفيوم',
  '24': 'المنيا',
  '25': 'أسيوط',
  '26': 'سوهاج',
  '27': 'قنا',
  '28': 'أسوان',
  '29': 'الأقصر',
  '31': 'البحر الأحمر',
  '32': 'الوادي الجديد',
  '33': 'مطروح',
  '34': 'شمال سيناء',
  '35': 'جنوب سيناء',
  '88': 'خارج الجمهورية',
};

export interface ParsedEgyptianId {
  isValidPrefix: boolean;
  isComplete: boolean;
  birthDate: string;
  age: number | null;
  governorate: string;
  gender?: 'ذكر' | 'أنثى';
}

export function calculateAgeFromBirthDate(birthDate?: string, referenceDate: Date = new Date()): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [y, m, d] = birthDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dob = new Date(y, m - 1, d);
  if (Number.isNaN(dob.getTime())) return null;
  let age = referenceDate.getFullYear() - y;
  const monthDiff = referenceDate.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < d)) {
    age--;
  }
  return age >= 0 && age < 120 ? age : null;
}

export function parseEgyptianNationalId(rawNid: string): ParsedEgyptianId {
  const digits = (rawNid || '').replace(/\D/g, '');
  if (digits.length < 7) {
    return {
      isValidPrefix: false,
      isComplete: false,
      birthDate: '',
      age: null,
      governorate: digits.length > 0 ? 'البحيرة' : '',
    };
  }

  const centuryDigit = digits[0];
  const century = centuryDigit === '2' ? 1900 : centuryDigit === '3' ? 2000 : null;
  const yy = Number(digits.slice(1, 3));
  const mm = Number(digits.slice(3, 5));
  const dd = Number(digits.slice(5, 7));

  if (!century || mm < 1 || mm > 12 || dd < 1 || dd > 31) {
    return {
      isValidPrefix: false,
      isComplete: false,
      birthDate: '',
      age: null,
      governorate: digits.length >= 9 ? EGYPTIAN_GOV_CODES[digits.slice(7, 9)] || 'البحيرة' : 'البحيرة',
    };
  }

  const fullYear = century + yy;
  const birthDate = `${fullYear}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  const age = calculateAgeFromBirthDate(birthDate);

  let governorate = 'البحيرة';
  if (digits.length >= 9) {
    const govCode = digits.slice(7, 9);
    governorate = EGYPTIAN_GOV_CODES[govCode] || 'البحيرة';
  }

  let gender: 'ذكر' | 'أنثى' | undefined;
  if (digits.length >= 13) {
    const seqDigit = Number(digits[12]);
    if (!Number.isNaN(seqDigit)) {
      gender = seqDigit % 2 === 1 ? 'ذكر' : 'أنثى';
    }
  }

  return {
    isValidPrefix: true,
    isComplete: digits.length === 14,
    birthDate,
    age,
    governorate,
    gender,
  };
}

export function formatHijriAndGregorianDate(date: Date = new Date()): {
  hijri: string;
  gregorian: string;
  time: string;
  fullHeader: string;
} {
  let hijri = '';
  try {
    hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    try {
      hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(date);
    } catch {
      hijri = date.toISOString().split('T')[0];
    }
  }

  const gregorian = new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);

  const time = new Intl.DateTimeFormat('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);

  return {
    hijri,
    gregorian,
    time,
    fullHeader: `التاريخ الهجري: ${hijri} | التاريخ الميلادي: ${gregorian}`,
  };
}

export function normalizeArabicName(name: string): string {
  return (name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .toLowerCase();
}

const LEGACY_NAME_ALIASES: Record<string, string> = {
  [normalizeArabicName('أ. أسامة حسن علي الصماد')]: normalizeArabicName('اسامه حسن الصماد'),
  [normalizeArabicName('اسامة حسن علي الصماد')]: normalizeArabicName('اسامه حسن الصماد'),
  [normalizeArabicName('د. محمد صلاح')]: normalizeArabicName('محمد صلاح متولي بكر'),
  [normalizeArabicName('أ. نسرين رياض')]: normalizeArabicName('نسرين محمد رياض'),
  [normalizeArabicName('نسرين رياض')]: normalizeArabicName('نسرين محمد رياض'),
};

function getCanonicalNameKey(name: string): string {
  const norm = normalizeArabicName(name);
  return LEGACY_NAME_ALIASES[norm] || norm;
}

function normalizePhoneDigits(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.length >= 9 ? digits.slice(-10) : '';
}

export function ensureUniqueNumericIds<T extends { id: number }>(list: T[]): T[] {
  const used = new Set<number>();
  let maxId = list.reduce((max, item) => {
    const n = Number(item?.id);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);

  return list.map((item) => {
    const rawId = Number(item?.id);
    if (Number.isFinite(rawId) && rawId > 0 && !used.has(rawId)) {
      used.add(rawId);
      return item;
    }
    maxId += 1;
    used.add(maxId);
    return { ...item, id: maxId };
  });
}

export function ensureUniqueStringIds<T extends { id: string }>(list: T[], prefix = 'item'): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  list.forEach((item, idx) => {
    const rawId = String(item?.id || '').trim();
    if (rawId && !seen.has(rawId)) {
      seen.add(rawId);
      result.push(item);
    } else if (!rawId) {
      let fallback = `${prefix}_${idx + 1}`;
      while (seen.has(fallback)) fallback = `${prefix}_${idx + 1}_${seen.size}`;
      seen.add(fallback);
      result.push({ ...item, id: fallback });
    }
    // Duplicate non-empty string ID entries are merged/dropped so React keys stay strictly unique
  });
  return result;
}

export function deduplicateStaffList(list: Staff[]): Staff[] {
  const records: Staff[] = [];
  const nameIndex = new Map<string, number>();
  const phoneIndex = new Map<string, number>();

  for (const item of list) {
    if (!item) continue;
    const rawNorm = normalizeArabicName(item.name);
    const canonicalName = getCanonicalNameKey(item.name);
    const isLegacyAlias = Boolean(LEGACY_NAME_ALIASES[rawNorm]);
    const phoneKey = normalizePhoneDigits(item.phone);

    let existingIdx: number | undefined;
    if (canonicalName && nameIndex.has(canonicalName)) {
      existingIdx = nameIndex.get(canonicalName);
    } else if (phoneKey && phoneIndex.has(phoneKey)) {
      existingIdx = phoneIndex.get(phoneKey);
    }

    if (existingIdx === undefined) {
      const idx = records.length;
      records.push(item);
      if (canonicalName) nameIndex.set(canonicalName, idx);
      if (phoneKey) phoneIndex.set(phoneKey, idx);
    } else {
      const existing = records[existingIdx];
      const mergedName =
        isLegacyAlias && existing.name && !LEGACY_NAME_ALIASES[normalizeArabicName(existing.name)]
          ? existing.name
          : item.name || existing.name;

      records[existingIdx] = {
        ...existing,
        ...item,
        id: existing.id || item.id,
        name: mergedName,
        birthDate: item.birthDate || existing.birthDate,
        nationalId: item.nationalId || existing.nationalId,
        city: item.city || existing.city,
        governorate: item.governorate || existing.governorate,
        address: item.address || existing.address,
        qualification: item.qualification || existing.qualification,
        jobTitle: item.jobTitle || existing.jobTitle,
        experience: item.experience || existing.experience,
        certificates: item.certificates || existing.certificates,
        photoUrl: item.photoUrl || existing.photoUrl,
        idCardPhotoUrl: item.idCardPhotoUrl || existing.idCardPhotoUrl,
        phone: item.phone || existing.phone,
        whatsapp: item.whatsapp || existing.whatsapp,
        status: item.status || existing.status || 'نشط',
      };

      const nextCanonical = getCanonicalNameKey(mergedName);
      if (nextCanonical) nameIndex.set(nextCanonical, existingIdx);
      const nextPhone = normalizePhoneDigits(records[existingIdx].phone);
      if (nextPhone) phoneIndex.set(nextPhone, existingIdx);
    }
  }

  return ensureUniqueNumericIds(records);
}
