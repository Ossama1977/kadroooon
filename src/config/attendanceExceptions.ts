// NEW ADDITION - لا تمسح القديم
// Central Configuration for Exclusive Online Attendance Exception (Abadeya Branch Director ONLY)

export interface OnlineAttendanceExceptionConfig {
  readonly name: string;
  readonly phone: string;
  readonly branch: string;
  readonly branchId: string;
  readonly role: 'branch_manager';
  readonly allow_online: boolean;
}

export const ONLINE_ATTENDANCE_EXCEPTION: OnlineAttendanceExceptionConfig = {
  name: 'أسامة حسن علي الصماد',
  phone: '01069579757',
  branch: 'الأبعادية',
  branchId: 'ABADEYA-005',
  role: 'branch_manager',
  allow_online: true,
} as const;

export const ONLINE_ATTENDANCE_AUDIT_COLLECTION = 'online_attendance_audit_logs' as const;
export const ONLINE_ATTENDANCE_AUDIT_STORAGE_KEY = 'kadroooon_online_att_audit_v1' as const;
