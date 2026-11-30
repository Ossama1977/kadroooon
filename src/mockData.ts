import { Center, Staff, AttendanceRecord, PermissionRequest, WorkRules, SpecialistSession, MonthlyAttendanceStat } from './types';
// DISABLED - MOCK DATA
// import { normalizeStaffNationalId } from './utils/privacy';

export const CENTRAL_ADMIN_BRANCH_ID = 'CENTRAL-ADMIN';

// DISABLED - MOCK DATA: Disabled legacy hardcoded mock arrays; all runtime records come exclusively from Firestore
export const initialCenters: Center[] = [];
export const initialStaff: Staff[] = [];
export const initialSpecialistSessions: SpecialistSession[] = [];
export const initialMonthlyAttendance: MonthlyAttendanceStat[] = [];
export const initialPermissions: PermissionRequest[] = [];
export const initialAttendance: AttendanceRecord[] = [];

/* DISABLED - MOCK DATA
export const _disabledMockCenters: Center[] = [
  {
    id: 'ABADEYA-005',
    name: 'م. ش. الابعادية بدمنهور',
    city: 'دمنهور - البحيرة',
    managerName: 'اسامه حسن الصماد',
    managerPhone: '01069579757',
    whatsapp: '01069579757',
    address: 'مركز شباب الأبعادية - مركز دمنهور - محافظة البحيرة',
    phone: '01069579757',
    lat: 31.036297,
    lng: 30.423582,
    radiusMeters: 100,
    workStartTime: '08:00',
    workEndTime: '14:00',
    isSuspended: false,
    branchAccountCode: 'BR-ABADEYA',
  },
  ...
];
export const _disabledMockMonthlyAttendance: MonthlyAttendanceStat[] = [
  { month: 'مايو', rate: 88 },
  { month: 'يونيو', rate: 91 },
  { month: 'يوليو', rate: 89 },
  { month: 'أغسطس', rate: 93 },
  { month: 'سبتمبر', rate: 92 },
  { month: 'أكتوبر', rate: 94 },
];
*/

export const initialRules: WorkRules = {
  shiftStartHour: 9,
  shiftStartMinute: 0,
  shiftEndHour: 15,
  monthStartDay: 1,
  graceMinutes: 15,
  gpsRadiusMeters: 100,
  penalties:
    '1. التأخير حتى 15 دقيقة: ضمن فترة السماح القانونية بدون خصم للأخصائي.\n2. التأخير من 16 إلى 30 دقيقة: إنذار بالخصم.\n3. التأخير من 31 إلى 60 دقيقة: خصم نصف يوم عمل للأخصائي.\n4. التأخير أكثر من 60 دقيقة: خصم يوم كامل.\n5. غياب الأخصائي بدون إذن مسبق ومقبول: خصم يومين عن كل يوم غياب.',
};
