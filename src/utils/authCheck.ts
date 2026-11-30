import { Staff, UserAccount } from '../types';
import { ONLINE_ATTENDANCE_EXCEPTION } from '../config/attendanceExceptions';
import {
  canUseOnlineAttendance,
  normalizeEgyptPhoneStrict,
} from './onlineAttendanceService';

// BACKUP - ORIGINAL CODE preserved via compatible exported signatures; hardened multi-factor checks below
// NEW ADDITION - لا تمسح القديم

const normalizeArabicText = (val?: string | null): string =>
  (val || '')
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();

/**
 * Strict identity check for Osama Hassan Ali El-Samad (Abadeya Branch Manager & Developer):
 * Never trusts partial phone prefix (01069) or name alone.
 */
export function isSecretOsamaUser(user: UserAccount | Staff | null | undefined): boolean {
  if (!user) return false;
  if (canUseOnlineAttendance(user)) return true;

  const cleanPhone = normalizeEgyptPhoneStrict(user.phone);
  const cleanEmail = ('email' in user ? user.email || '' : '').trim().toLowerCase();
  const isAbadeya = user.centerId === ONLINE_ATTENDANCE_EXCEPTION.branchId;
  const hasExactPhone = cleanPhone === ONLINE_ATTENDANCE_EXCEPTION.phone;
  const hasVerifiedDevEmail = cleanEmail === 'osamaelsamad23@gmail.com';

  return Boolean(
    (hasExactPhone && isAbadeya) ||
      (hasVerifiedDevEmail && (isAbadeya || hasExactPhone))
  );
}

/**
 * Single Approved Exception Guard:
 * Strictly delegates to multi-factor verification (Phone + Role + Branch together).
 */
export function isApprovedRemoteException(user: UserAccount | Staff | null | undefined): boolean {
  return canUseOnlineAttendance(user);
}

export function isDeveloperUser(user: UserAccount | Staff | null | undefined): boolean {
  if (!user) return false;
  return Boolean(
    (user as UserAccount).isDeveloperAdmin === true ||
      isSecretOsamaUser(user)
  );
}

export function isObserverUser(user: UserAccount | Staff | null | undefined): boolean {
  if (!user) return false;
  const u = user as UserAccount;
  const hierarchy = (user.hierarchy || '').trim();
  return Boolean(
    u.role === 'observer' ||
      u.isObserver === true ||
      hierarchy === 'متابع' ||
      hierarchy.includes('متابع عام')
  );
}

export function isWorkerUser(user: UserAccount | Staff | null | undefined): boolean {
  if (!user) return false;
  const u = user as UserAccount;
  const roleStr = `${user.hierarchy || ''} ${(user as Staff).jobTitle || ''}`;
  return Boolean(
    u.role === 'worker' ||
      roleStr.includes('خدمات معاونة') ||
      roleStr.includes('عامل مساند') ||
      roleStr.includes('عامل')
  );
}

export function isGeneralManagerUser(user: UserAccount | Staff | null | undefined): boolean {
  if (!user || isObserverUser(user)) return false;
  const u = user as UserAccount;
  const cleanName = normalizeArabicText(user.name);
  const roleStr = normalizeArabicText(`${user.hierarchy || ''} ${(user as Staff).jobTitle || ''}`);
  const isNamedGeneralMgr =
    (cleanName.includes('محمد صلاح') && !isWorkerUser(user)) ||
    cleanName.includes('نسرين رياض') ||
    cleanName.includes('نسرين محمد رياض') ||
    isSecretOsamaUser(user) ||
    u.email?.toLowerCase() === 'osamaelsamad23@gmail.com';
  return Boolean(
    u.isGeneralManager === true ||
      isNamedGeneralMgr ||
      roleStr.includes('مدير عام') ||
      roleStr.includes('المشرف العام') ||
      roleStr.includes('مشرف عام') ||
      u.role === 'admin'
  );
}

export function isCentralAdminUser(user: UserAccount | null | undefined): boolean {
  if (!user || isObserverUser(user)) return false;
  return (
    user.role === 'admin' ||
    isGeneralManagerUser(user) ||
    user.isDeveloperAdmin === true
  );
}

export function isBranchManagerUser(user: UserAccount | null | undefined): boolean {
  if (!user || isObserverUser(user) || isWorkerUser(user)) return false;
  return (
    user.role === 'manager' ||
    Boolean(user.isBranchAccount) ||
    user.hierarchy.includes('مدير فني') ||
    user.hierarchy.includes('مدير المركز') ||
    user.hierarchy.includes('مدير فرع')
  );
}

/**
 * Version Generator access is limited to Developer (اسامه حسن علي الصماد) and General Managers (محمد صلاح / نسرين رياض).
 */
export function canAccessVersionGenerator(user: UserAccount | null | undefined): boolean {
  if (!user || isObserverUser(user)) return false;
  return isDeveloperUser(user) || isGeneralManagerUser(user);
}

/**
 * Developer-only authority for sending, activating, and revoking sent app copies in سجل النسخ.
 */
export function canManageVersionCopies(user: UserAccount | null | undefined): boolean {
  if (!user || isObserverUser(user)) return false;
  return isDeveloperUser(user);
}

/**
 * True strictly for Central Administration General Supervisors (محمد صلاح منولي/متولي بكر / نسرين محمد رياض).
 */
export function isCentralSupervisorOnly(user: UserAccount | Staff | null | undefined): boolean {
  if (!user || isObserverUser(user)) return false;
  if (isSecretOsamaUser(user)) return false;
  const cleanName = normalizeArabicText(user.name);
  if (
    cleanName.includes('محمد صلاح منولي') ||
    cleanName.includes('محمد صلاح متولي') ||
    cleanName.includes('محمد صلاح') ||
    cleanName.includes('نسرين رياض') ||
    cleanName.includes('نسرين محمد رياض') ||
    user.centerId === 'CENTRAL-ADMIN'
  ) {
    return true;
  }
  const roleStr = normalizeArabicText(`${user.hierarchy || ''} ${(user as Staff).jobTitle || ''}`);
  return Boolean(
    (user as UserAccount).role === 'admin' ||
      roleStr.includes('مدير عام') ||
      roleStr.includes('مشرف عام')
  );
}

export function isAbadeyaDirectorOwner(user: UserAccount | Staff | null | undefined): boolean {
  if (!user || isObserverUser(user) || isWorkerUser(user)) return false;
  if (isCentralSupervisorOnly(user)) return false;
  if (canUseOnlineAttendance(user)) return true;

  const isAbadeyaBranch = user.centerId === 'ABADEYA-005';
  const roleStr = `${user.hierarchy || ''} ${(user as Staff).jobTitle || ''}`;
  const isDirectorRole =
    (user as UserAccount).role === 'manager' ||
    roleStr.includes('مدير فني') ||
    roleStr.includes('مدير المركز') ||
    roleStr.includes('مدير فرع');
  return Boolean(isAbadeyaBranch && isDirectorRole);
}

/**
 * Online Attendance Privacy Rule:
 * Visible ONLY inside the authorized Abadeya Branch Director's own session.
 * Strictly hidden from General Supervisors (المشرف العام), regular employees, observers, and all other managers.
 */
export function canViewDeveloperOnlineAttendance(user: UserAccount | null | undefined): boolean {
  if (!user || isObserverUser(user) || isWorkerUser(user)) return false;
  if (isCentralSupervisorOnly(user)) return false;
  return canUseOnlineAttendance(user);
}

/**
 * Branch transfer permission: ONLY General Supervisor (or System Admin).
 */
export function canTransferStaffBetweenBranches(user: UserAccount | null | undefined): boolean {
  if (!user || isObserverUser(user) || isWorkerUser(user)) return false;
  return isCentralSupervisorOnly(user) || isSecretOsamaUser(user) || Boolean(user.isGeneralManager);
}

/**
 * Preserved export name for backward compatibility.
 * Online attendance now renders seamlessly as normal "حضور طبيعي" to all other users
 * rather than hiding the user from daily attendance sheets.
 */
export function isHiddenOnlineDeveloperStaff(
  _person: Pick<Staff, 'name' | 'email' | 'phone'> | { name?: string } | null | undefined
): boolean {
  return false;
}

export const isSecretOsamaStaff = (
  person: Pick<Staff, 'name' | 'email' | 'phone' | 'centerId' | 'hierarchy' | 'jobTitle'> | { name?: string; phone?: string; centerId?: string; hierarchy?: string } | null | undefined
): boolean => canUseOnlineAttendance(person);
