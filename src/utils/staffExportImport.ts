import ExcelJS from 'exceljs';
import { Staff, Center, AttendanceRecord, CustomField } from '../types';
import { downloadCSV } from './export';
import {
  calculateAgeFromBirthDate,
  formatHijriAndGregorianDate,
  parseEgyptianNationalId,
} from './egyptianId';
import { decryptNationalId, maskNationalId } from './privacy';
import { getRecordSessionsCount, isOfficialAttendanceRecord } from './sessionsHelper';

export interface ReportColumnOption {
  id:
    | 'name'
    | 'nationalId'
    | 'age'
    | 'city'
    | 'qualification'
    | 'jobTitle'
    | 'centerName'
    | 'hireDate'
    | 'attCount'
    | 'absCount'
    | 'delayCount'
    | 'sessionsCount';
  label: string;
  defaultSelected: boolean;
}

export const REPORT_COLUMN_OPTIONS: ReportColumnOption[] = [
  { id: 'name', label: 'الاسم', defaultSelected: true },
  { id: 'nationalId', label: 'الرقم القومي', defaultSelected: true },
  { id: 'age', label: 'السن', defaultSelected: true },
  { id: 'city', label: 'المدينة', defaultSelected: true },
  { id: 'qualification', label: 'المؤهل', defaultSelected: true },
  { id: 'jobTitle', label: 'الوظيفة', defaultSelected: true },
  { id: 'centerName', label: 'الفرع', defaultSelected: true },
  { id: 'hireDate', label: 'تاريخ التعيين', defaultSelected: true },
  { id: 'attCount', label: 'الحضور', defaultSelected: true },
  { id: 'absCount', label: 'الغياب', defaultSelected: true },
  { id: 'delayCount', label: 'التأخير', defaultSelected: true },
  { id: 'sessionsCount', label: 'عدد الجلسات', defaultSelected: true },
];

/**
 * Generates and downloads a genuine native Excel (.xlsx) workbook using ExcelJS
 * with RTL sheet orientation, frozen header row, auto-filter, navy/gold institutional styling,
 * Hijri + Gregorian date banner, and text (@) number format so phones & 14-digit National IDs keep leading zeroes.
 */
export async function downloadGenuineXlsx({
  filename,
  title,
  subtitle = 'مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة - مراكز شباب (الابعادية - ايتاي البارود - بريم بكوم حماده - رشيد)',
  metaRows,
  headers,
  rows,
  fieldTypes,
  summaryRow,
}: {
  filename: string;
  title: string;
  subtitle?: string;
  metaRows: { label: string; value: string }[];
  headers: string[];
  rows: (string | number)[][];
  fieldTypes: ('text' | 'number' | 'currency' | 'phone' | 'badge')[];
  summaryRow?: (string | number)[];
}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'kadroooon - مراكز تأهيل البحيرة';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('تقرير kadroooon - البحيرة', {
    views: [{ state: 'frozen', ySplit: 4 + metaRows.length, rightToLeft: true }],
  });

  const colCount = Math.max(headers.length, 4);
  const { hijri, gregorian } = formatHijriAndGregorianDate();

  // Row 1: Main Title
  const titleRow = sheet.addRow([`kadroooon - مراكز تأهيل البحيرة — ${title}`]);
  sheet.mergeCells(1, 1, 1, colCount);
  titleRow.height = 30;
  const titleCell = titleRow.getCell(1);
  titleCell.font = { name: 'Cairo', size: 15, bold: true, color: { argb: 'FFE9B44C' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0A1020' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };

  // Row 2: Subtitle
  const subRow = sheet.addRow([subtitle]);
  sheet.mergeCells(2, 1, 2, colCount);
  subRow.height = 22;
  const subCell = subRow.getCell(1);
  subCell.font = { name: 'Cairo', size: 10, bold: true, color: { argb: 'FF0F1E3A' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'center' };

  // Row 3: Dual Dates
  const dateRow = sheet.addRow([`التاريخ الهجري: ${hijri}  |  التاريخ الميلادي: ${gregorian}`]);
  sheet.mergeCells(3, 1, 3, colCount);
  dateRow.height = 20;
  const dateCell = dateRow.getCell(1);
  dateCell.font = { name: 'Cairo', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  dateCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F1E3A' } };
  dateCell.alignment = { vertical: 'middle', horizontal: 'center' };

  // Meta rows
  metaRows.forEach((m) => {
    const r = sheet.addRow([`${m.label}: ${m.value}`]);
    sheet.mergeCells(r.number, 1, r.number, colCount);
    r.height = 19;
    const c = r.getCell(1);
    c.font = { name: 'Cairo', size: 10, bold: true, color: { argb: 'FF1E293B' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    c.alignment = { vertical: 'middle', horizontal: 'right' };
  });

  // Header row
  const headerRow = sheet.addRow(headers);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Cairo', size: 11, bold: true, color: { argb: 'FFE9B44C' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F1E3A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE9B44C' } },
      bottom: { style: 'medium', color: { argb: 'FFE9B44C' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });

  sheet.autoFilter = {
    from: { row: headerRow.number, column: 1 },
    to: { row: headerRow.number, column: headers.length },
  };

  // Data rows
  rows.forEach((rowVals, idx) => {
    const isEven = idx % 2 === 0;
    const processedVals = rowVals.map((val, cIdx) => {
      const fType = fieldTypes[cIdx] || 'text';
      if (fType === 'currency' || fType === 'number') {
        const cleaned = Number(String(val ?? 0).replace(/[^\d.-]/g, ''));
        return Number.isNaN(cleaned) ? String(val ?? '') : cleaned;
      }
      return val !== undefined && val !== null ? String(val) : '-';
    });

    const dataRow = sheet.addRow(processedVals);
    dataRow.height = 21;
    dataRow.eachCell((cell, colNum) => {
      const fType = fieldTypes[colNum - 1] || 'text';
      cell.font = { name: 'Cairo', size: 10, color: { argb: 'FF0F172A' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isEven ? 'FFFFFFFF' : 'FFF8FAFC' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };

      if (fType === 'phone' || fType === 'text') {
        cell.numFmt = '@';
      } else if (fType === 'currency') {
        cell.numFmt = '#,##0 "ج.م"';
      } else if (fType === 'number') {
        cell.numFmt = '#,##0';
      }
    });
  });

  if (summaryRow && summaryRow.length > 0) {
    const sumRow = sheet.addRow(summaryRow);
    sumRow.height = 24;
    sumRow.eachCell((cell) => {
      cell.font = { name: 'Cairo', size: 11, bold: true, color: { argb: 'FFE9B44C' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0A1020' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FFE9B44C' } },
        bottom: { style: 'medium', color: { argb: 'FFE9B44C' } },
      };
    });
  }

  // Auto-size columns safely
  sheet.columns.forEach((col, i) => {
    let maxLen = (headers[i] || '').length + 6;
    rows.forEach((r) => {
      const len = String(r[i] ?? '').length + 4;
      if (len > maxLen) maxLen = len;
    });
    col.width = Math.min(Math.max(maxLen, 14), 38);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates an exemplary, styled Excel spreadsheet (.xls with Office HTML/XML schema)
 * Preserved alongside genuine .xlsx export for backward compatibility.
 */
export function downloadSmartExcel(
  filename: string,
  title: string,
  metaRows: { label: string; value: string }[],
  headers: string[],
  rows: (string | number)[][],
  fieldTypes: ('text' | 'number' | 'currency' | 'phone' | 'badge')[],
  summaryRow?: (string | number)[]
) {
  const { hijri, gregorian } = formatHijriAndGregorianDate();
  const enrichedMeta = [
    { label: 'التاريخ الهجري / الميلادي', value: `${hijri} | ${gregorian}` },
    ...metaRows,
  ];

  const metaHtml = enrichedMeta
    .map(
      (m) => `
      <tr>
        <td colspan="2" style="background-color: #0F1E3A; color: #E9B44C; font-weight: bold; padding: 6px 12px; border: 1px solid #1E293B; font-size: 11px;">${m.label}:</td>
        <td colspan="${Math.max(headers.length - 2, 2)}" style="background-color: #F8FAFC; color: #0F172A; font-weight: bold; padding: 6px 12px; border: 1px solid #CBD5E1; font-size: 11px;">${m.value}</td>
      </tr>`
    )
    .join('');

  const headersHtml = headers
    .map(
      (h) => `
      <th style="background-color: #0F1E3A; color: #E9B44C; border: 1px solid #1E293B; font-size: 12px; font-weight: 800; text-align: center; padding: 10px 8px; vertical-align: middle;">
        ${h}
      </th>`
    )
    .join('');

  const rowsHtml = rows
    .map((row, rIdx) => {
      const isEven = rIdx % 2 === 0;
      const bg = isEven ? '#FFFFFF' : '#F8FAFC';
      const cells = row
        .map((cell, cIdx) => {
          const type = fieldTypes[cIdx] || 'text';
          const val = cell !== undefined && cell !== null ? String(cell) : '-';

          let style = `border: 1px solid #CBD5E1; padding: 8px 6px; font-size: 11px; text-align: center; vertical-align: middle; background-color: ${bg};`;

          if (type === 'phone' || type === 'text') {
            style += ` mso-number-format:"\\@";`;
          } else if (type === 'currency') {
            const numVal = Number(String(cell).replace(/[^\d.]/g, '')) || 0;
            style += ` mso-number-format:"\\#\\,\\#\\#0\\ \\0022ج\\.م\\0022"; font-weight: bold; color: #065F46;`;
            return `<td style="${style}">${numVal}</td>`;
          } else if (type === 'number') {
            style += ` mso-number-format:"\\#\\,\\#\\#0"; font-weight: bold;`;
          } else if (type === 'badge') {
            let badgeBg = '#F1F5F9';
            let badgeColor = '#475569';
            if (val.includes('حضور') || val.includes('نشط')) {
              badgeBg = '#DCFCE7';
              badgeColor = '#166534';
            } else if (val.includes('انصراف') || val.includes('إجازة')) {
              badgeBg = '#DBEAFE';
              badgeColor = '#1E40AF';
            } else if (val.includes('لم يسجل') || val.includes('غائب') || val.includes('موقوف')) {
              badgeBg = '#FEE2E2';
              badgeColor = '#991B1B';
            } else if (val.includes('نعم') || val.includes('معتمد')) {
              badgeBg = '#FEF3C7';
              badgeColor = '#92400E';
            }
            return `<td style="${style} background-color: ${badgeBg}; color: ${badgeColor}; font-weight: bold;">${val}</td>`;
          }

          return `<td style="${style}">${val}</td>`;
        })
        .join('');

      return `<tr>${cells}</tr>`;
    })
    .join('');

  let summaryHtml = '';
  if (summaryRow && summaryRow.length > 0) {
    const summaryCells = summaryRow
      .map((s, idx) => {
        const type = fieldTypes[idx] || 'text';
        let style = `background-color: #0A1020; color: #E9B44C; border: 2px solid #E9B44C; padding: 10px 8px; font-size: 12px; font-weight: 900; text-align: center; vertical-align: middle;`;
        if (type === 'currency') {
          const num = Number(String(s).replace(/[^\d.]/g, '')) || 0;
          style += ` mso-number-format:"\\#\\,\\#\\#0\\ \\0022ج\\.م\\0022";`;
          return `<td style="${style}">${num}</td>`;
        }
        return `<td style="${style}">${s}</td>`;
      })
      .join('');
    summaryHtml = `<tr>${summaryCells}</tr>`;
  }

  const excelContent = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta http-equiv="content-type" content="text/html; charset=UTF-8"/>
  <!--[if gte mso 9]>
  <xml>
    <x:ExcelWorkbook>
      <x:ExcelWorksheets>
        <x:ExcelWorksheet>
          <x:Name>كشف العاملين المعتمد</x:Name>
          <x:WorksheetOptions>
            <x:DisplayRightToLeft/>
            <x:DoNotDisplayGridlines/>
          </x:WorksheetOptions>
        </x:ExcelWorksheet>
      </x:ExcelWorksheets>
    </x:ExcelWorkbook>
  </xml>
  <![endif]-->
  <style>
    body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; direction: rtl; }
    table { border-collapse: collapse; width: 100%; direction: rtl; }
  </style>
</head>
<body dir="rtl">
  <table>
    <tr>
      <th colspan="${headers.length}" style="background-color: #0A1020; color: #E9B44C; font-size: 16px; font-weight: 900; text-align: center; padding: 16px; border: 2px solid #E9B44C;">
        kadroooon - مراكز تأهيل البحيرة — ${title}
      </th>
    </tr>
    ${metaHtml}
    <tr><td colspan="${headers.length}" style="height: 12px; border: none;"></td></tr>
    <tr>${headersHtml}</tr>
    ${rowsHtml}
    ${summaryHtml}
  </table>
</body>
</html>
  `;

  const blob = new Blob(['\uFEFF' + excelContent], {
    type: 'application/vnd.ms-excel;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.xls`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ExportFieldOption {
  id: string;
  label: string;
  category: 'basic' | 'personal' | 'security' | 'custom' | 'attendance';
  description?: string;
  type: 'text' | 'number' | 'currency' | 'phone' | 'badge';
  defaultSelected: boolean;
}

export const BASE_EXPORT_FIELDS: ExportFieldOption[] = [
  { id: 'index', label: 'م (رقم المسلسل)', category: 'basic', type: 'number', defaultSelected: true },
  { id: 'code', label: 'كود الموظف الوظيفي', category: 'basic', type: 'text', defaultSelected: true },
  { id: 'name', label: 'الاسم', category: 'basic', type: 'text', defaultSelected: true },
  { id: 'centerName', label: 'الفرع', category: 'basic', type: 'text', defaultSelected: true },
  { id: 'centerId', label: 'كود الفرع الرسمي', category: 'basic', type: 'text', defaultSelected: false },
  { id: 'jobTitle', label: 'الوظيفة', category: 'basic', type: 'text', defaultSelected: true },
  { id: 'hierarchy', label: 'الدرجة الهيكلية', category: 'basic', type: 'text', defaultSelected: false },
  { id: 'spec', label: 'التخصص التأهيلي والمهام', category: 'basic', type: 'text', defaultSelected: true },
  { id: 'status', label: 'الحالة الوظيفية', category: 'basic', type: 'badge', defaultSelected: true },

  { id: 'nationalId', label: 'الرقم القومي (آخر 4 أرقام)', category: 'personal', type: 'phone', defaultSelected: true },
  { id: 'bankAccountNumber', label: 'رقم الحساب البنكي', category: 'personal', type: 'phone', defaultSelected: false },
  { id: 'birthDate', label: 'تاريخ الميلاد', category: 'personal', type: 'text', defaultSelected: true },
  { id: 'age', label: 'السن (تلقائي)', category: 'personal', type: 'number', defaultSelected: true },
  { id: 'city', label: 'المدينة', category: 'personal', type: 'text', defaultSelected: true },
  { id: 'governorate', label: 'المحافظة', category: 'personal', type: 'text', defaultSelected: false },
  { id: 'address', label: 'العنوان التفصيلي', category: 'personal', type: 'text', defaultSelected: false },
  { id: 'qualification', label: 'المؤهل', category: 'personal', type: 'text', defaultSelected: true },
  { id: 'experience', label: 'الخبرة', category: 'personal', type: 'text', defaultSelected: false },
  { id: 'certificates', label: 'الشهادات', category: 'personal', type: 'text', defaultSelected: false },
  { id: 'phone', label: 'رقم الموبايل', category: 'personal', type: 'phone', defaultSelected: true },
  { id: 'salary', label: 'الراتب الشهري (ج.م)', category: 'personal', type: 'currency', defaultSelected: true },
  { id: 'shift', label: 'فترة العمل (الشفت)', category: 'personal', type: 'text', defaultSelected: true },
  { id: 'hireDate', label: 'تاريخ التعيين', category: 'personal', type: 'text', defaultSelected: true },

  { id: 'boundDeviceId', label: 'معرف الجهاز المربوط للبصمة', category: 'security', type: 'text', defaultSelected: false },
  { id: 'permissions', label: 'الصلاحيات الممنوحة بالنظام', category: 'security', type: 'text', defaultSelected: false },

  { id: 'attDate', label: 'تاريخ الحركة', category: 'attendance', type: 'text', defaultSelected: true },
  { id: 'attType', label: 'نوع الحركة (حضور / انصراف)', category: 'attendance', type: 'badge', defaultSelected: true },
  { id: 'attTime', label: 'وقت تسجيل البصمة', category: 'attendance', type: 'text', defaultSelected: true },
  { id: 'attDelay', label: 'دقائق التأخير', category: 'attendance', type: 'number', defaultSelected: true },
  { id: 'attMethod', label: 'طريقة التسجيل (GPS/QR)', category: 'attendance', type: 'text', defaultSelected: true },
  { id: 'attDistance', label: 'مسافة GPS (متر)', category: 'attendance', type: 'text', defaultSelected: false },
  { id: 'attGpsStatus', label: 'داخل نطاق المركز', category: 'attendance', type: 'badge', defaultSelected: false },
  { id: 'attNotes', label: 'ملاحظات وبيان الحركة', category: 'attendance', type: 'text', defaultSelected: false },
];

export interface ExportPreset {
  id: string;
  name: string;
  description: string;
  fieldIds: string[];
  includeAttendance: boolean;
}

export const EXPORT_PRESETS: ExportPreset[] = [
  {
    id: 'full_comprehensive',
    name: 'الكشف النموذجي الشامل (البيانات الكاملة + الحضور)',
    description: 'يصدر كافة البيانات الشخصية المسجلة بالملف (الرقم القومي، السن، المدينة، المؤهل، الوظيفة، تاريخ التعيين) مع حركات الحضور والانصراف',
    fieldIds: [
      'index',
      'code',
      'name',
      'centerName',
      'jobTitle',
      'nationalId',
      'age',
      'city',
      'qualification',
      'phone',
      'hireDate',
      'attDate',
      'attType',
      'attTime',
      'attDelay',
      'attMethod',
    ],
    includeAttendance: true,
  },
  {
    id: 'hr_personal_only',
    name: 'ملف الموارد البشرية والبيانات الشخصية الكاملة (بدون حضور)',
    description: 'كشف مخصص للبيانات الشخصية والتعاقدية: الرقم القومي، السن، المدينة، المؤهل، الوظيفة، الموبايل، الراتب، وتاريخ التعيين',
    fieldIds: [
      'index',
      'code',
      'name',
      'nationalId',
      'age',
      'city',
      'qualification',
      'jobTitle',
      'centerName',
      'phone',
      'salary',
      'hireDate',
      'status',
    ],
    includeAttendance: false,
  },
  {
    id: 'payroll_salaries',
    name: 'كشف الرواتب والتعاقدات المالية',
    description: 'كشف مالي محاسبي يحتوي على أسماء الموظفين، الفروع، الوظيفة، الرواتب، الشفتات، والهواتف والأرقام القومية',
    fieldIds: ['index', 'code', 'name', 'centerName', 'nationalId', 'phone', 'jobTitle', 'salary', 'shift'],
    includeAttendance: false,
  },
  {
    id: 'attendance_logs',
    name: 'كشف سجل الحضور والانصراف والبصمة الحية',
    description: 'يركز على تحركات الحضور والانصراف ومسافات GPS ونطاق الفروع ودقائق التأخير',
    fieldIds: [
      'index',
      'code',
      'name',
      'centerName',
      'jobTitle',
      'attDate',
      'attType',
      'attTime',
      'attDelay',
      'attMethod',
      'attDistance',
      'attGpsStatus',
      'sessionsCount',
      'attNotes',
    ],
    includeAttendance: true,
  },
  {
    id: 'basic_roster',
    name: 'كشف الكادر الإداري الأساسي',
    description: 'كشف مختصر للفروع بالأسماء والأكواد والوظائف وأرقام الهواتف',
    fieldIds: ['index', 'code', 'name', 'centerName', 'jobTitle', 'city', 'phone'],
    includeAttendance: false,
  },
];

/**
 * Builds custom exported rows according to the user's selected fields and filters.
 * Now supports genuine `.xlsx` (`exceljs`) as well as `.xls` and `.csv`.
 */
export function exportCustomStaffRoster({
  staffList,
  centers,
  attendanceList,
  customFields = [],
  selectedFieldIds,
  includeAttendance,
  centerFilter,
  hierarchyFilter,
  format = 'xlsx',
  hideSalaries = false,
}: {
  staffList: Staff[];
  centers: Center[];
  attendanceList: AttendanceRecord[];
  customFields?: CustomField[];
  selectedFieldIds: string[];
  includeAttendance: boolean;
  centerFilter?: string;
  hierarchyFilter?: string;
  format?: 'xlsx' | 'excel' | 'csv';
  hideSalaries?: boolean;
}) {
  const centerMap = new Map(centers.map((c) => [c.id, c.name]));

  const allFieldDefinitions: ExportFieldOption[] = [
    ...BASE_EXPORT_FIELDS,
    { id: 'sessionsCount', label: 'عدد الجلسات', category: 'attendance', type: 'number', defaultSelected: true },
  ];
  customFields.forEach((cf) => {
    allFieldDefinitions.push({
      id: `cf_${cf.name}`,
      label: `${cf.name} (حقل إضافي)`,
      category: 'custom',
      type: 'text',
      defaultSelected: true,
    });
  });

  const activeFields = allFieldDefinitions.filter(
    (f) => selectedFieldIds.includes(f.id) && (!hideSalaries || f.id !== 'salary')
  );
  const headers = activeFields.map((f) => f.label);
  const fieldTypes = activeFields.map((f) => f.type);

  let filteredStaff = centerFilter ? staffList.filter((s) => s.centerId === centerFilter) : staffList;
  if (hierarchyFilter && hierarchyFilter !== 'all') {
    filteredStaff = filteredStaff.filter(
      (s) => s.hierarchy === hierarchyFilter || s.jobTitle === hierarchyFilter
    );
  }

  const staffMap = new Map(filteredStaff.map((s) => [s.name, s]));
  const rows: (string | number)[][] = [];

  let totalSalaries = 0;
  let totalDelays = 0;
  let totalRecordsCount = 0;

  const getAgeValue = (s?: Staff): string | number => {
    if (!s) return '-';
    const ageFromDob = calculateAgeFromBirthDate(s.birthDate);
    if (ageFromDob !== null) return ageFromDob;
    const rawNid = s.nationalIdEncrypted ? decryptNationalId(s.nationalIdEncrypted) : s.nationalId;
    if (rawNid && !rawNid.includes('•')) {
      const parsed = parseEgyptianNationalId(rawNid);
      if (parsed.age !== null) return parsed.age;
    }
    return '-';
  };

  if (!includeAttendance) {
    filteredStaff.forEach((s, idx) => {
      totalRecordsCount++;
      totalSalaries += s.salary || 0;

      const row: (string | number)[] = [];
      activeFields.forEach((f) => {
        switch (f.id) {
          case 'index':
            row.push(idx + 1);
            break;
          case 'code':
            row.push(s.code || `SP-${1000 + s.id}`);
            break;
          case 'name':
            row.push(s.name);
            break;
          case 'centerName':
            row.push(centerMap.get(s.centerId) || s.centerId);
            break;
          case 'centerId':
            row.push(s.centerId);
            break;
          case 'jobTitle':
            row.push(s.jobTitle || s.hierarchy);
            break;
          case 'hierarchy':
            row.push(s.hierarchy);
            break;
          case 'spec':
            row.push(s.spec);
            break;
          case 'status':
            row.push(s.status || 'نشط');
            break;
          case 'nationalId':
            row.push(maskNationalId(s.nationalId, s.nationalIdEncrypted));
            break;
          case 'bankAccountNumber':
            row.push(s.bankAccountNumber || '-');
            break;
          case 'birthDate':
            row.push(s.birthDate || '-');
            break;
          case 'age':
            row.push(getAgeValue(s));
            break;
          case 'city':
            row.push(s.city || '-');
            break;
          case 'governorate':
            row.push(s.governorate || 'البحيرة');
            break;
          case 'address':
            row.push(s.address || '-');
            break;
          case 'qualification':
            row.push(s.qualification || s.customValues?.['المؤهل الدراسي'] || '-');
            break;
          case 'experience':
            row.push(s.experience || '-');
            break;
          case 'certificates':
            row.push(s.certificates || '-');
            break;
          case 'phone':
            row.push(s.phone || '-');
            break;
          case 'salary':
            row.push(s.salary || 0);
            break;
          case 'shift':
            row.push(s.shift || 'دوام كامل (8 ساعات)');
            break;
          case 'hireDate':
            row.push(s.hireDate || '-');
            break;
          case 'boundDeviceId':
            row.push(s.boundDeviceId || 'غير مربوط');
            break;
          case 'permissions': {
            const p = s.permissionsMatrix;
            const perms = [];
            if (p?.canPunch) perms.push('بصمة');
            if (p?.canManageLeaves) perms.push('إجازات');
            if (p?.canExportReports) perms.push('تقارير');
            row.push(perms.join(' + ') || 'أساسية');
            break;
          }
          default:
            if (f.id.startsWith('cf_')) {
              const cfName = f.id.replace('cf_', '');
              row.push(s.customValues?.[cfName] || '-');
            } else {
              row.push('-');
            }
        }
      });
      rows.push(row);
    });
  } else {
    const scopedAttendance = attendanceList.filter((a) => {
      if (!isOfficialAttendanceRecord(a)) return false;
      if (centerFilter && a.centerId !== centerFilter) return false;
      return staffMap.has(a.name) || !centerFilter;
    });

    const staffWithRecords = new Set(scopedAttendance.map((a) => a.name));

    scopedAttendance.forEach((att) => {
      totalRecordsCount++;
      const s = staffMap.get(att.name);
      if (s) totalSalaries += s.salary || 0;
      totalDelays += att.delay || 0;

      const row: (string | number)[] = [];
      activeFields.forEach((f) => {
        switch (f.id) {
          case 'index':
            row.push(totalRecordsCount);
            break;
          case 'code':
            row.push(s?.code || (s ? `SP-${1000 + s.id}` : '-'));
            break;
          case 'name':
            row.push(att.name);
            break;
          case 'centerName':
            row.push(centerMap.get(att.centerId) || att.centerId);
            break;
          case 'centerId':
            row.push(att.centerId);
            break;
          case 'jobTitle':
            row.push(s?.jobTitle || s?.hierarchy || 'أخصائي');
            break;
          case 'hierarchy':
            row.push(s?.hierarchy || 'أخصائي');
            break;
          case 'spec':
            row.push(s?.spec || 'تأهيل ورعاية');
            break;
          case 'status':
            row.push(s?.status || 'نشط');
            break;
          case 'nationalId':
            row.push(maskNationalId(s?.nationalId, s?.nationalIdEncrypted));
            break;
          case 'bankAccountNumber':
            row.push(s?.bankAccountNumber || '-');
            break;
          case 'birthDate':
            row.push(s?.birthDate || '-');
            break;
          case 'age':
            row.push(getAgeValue(s));
            break;
          case 'city':
            row.push(s?.city || '-');
            break;
          case 'governorate':
            row.push(s?.governorate || 'البحيرة');
            break;
          case 'address':
            row.push(s?.address || '-');
            break;
          case 'qualification':
            row.push(s?.qualification || s?.customValues?.['المؤهل الدراسي'] || '-');
            break;
          case 'experience':
            row.push(s?.experience || '-');
            break;
          case 'certificates':
            row.push(s?.certificates || '-');
            break;
          case 'phone':
            row.push(s?.phone || '-');
            break;
          case 'salary':
            row.push(s?.salary || 0);
            break;
          case 'shift':
            row.push(s?.shift || 'دوام كامل (8 ساعات)');
            break;
          case 'hireDate':
            row.push(s?.hireDate || '-');
            break;
          case 'boundDeviceId':
            row.push(s?.boundDeviceId || 'غير مربوط');
            break;
          case 'permissions': {
            const p = s?.permissionsMatrix;
            const perms = [];
            if (p?.canPunch) perms.push('بصمة');
            if (p?.canManageLeaves) perms.push('إجازات');
            if (p?.canExportReports) perms.push('تقارير');
            row.push(perms.join(' + ') || 'أساسية');
            break;
          }
          case 'attDate':
            row.push(att.date);
            break;
          case 'attType':
            row.push(att.type);
            break;
          case 'attTime':
            row.push(att.timeWithSeconds || att.time);
            break;
          case 'attDelay':
            row.push(att.delay || 0);
            break;
          case 'attMethod': {
            const isSanitizedNormal =
              att.distanceMeters === undefined &&
              att.lat === undefined &&
              att.lng === undefined &&
              !att.isApprovedException &&
              !att.isOnline &&
              att.notes === 'حضور طبيعي';
            row.push(
              isSanitizedNormal
                ? 'حضور طبيعي'
                : att.method === 'gps_qr'
                ? 'GPS + QR'
                : att.method === 'gps'
                ? 'بصمة GPS حية'
                : att.method === 'qr'
                ? 'باركود QR موقوت'
                : att.method === 'online'
                ? 'حضور أون لاين'
                : 'يدوي'
            );
            break;
          }
          case 'attDistance':
            row.push(att.distanceMeters !== undefined ? `${att.distanceMeters}م` : '-');
            break;
          case 'attGpsStatus': {
            const isSanitizedNormal =
              att.distanceMeters === undefined &&
              att.lat === undefined &&
              att.lng === undefined &&
              !att.isApprovedException &&
              !att.isOnline &&
              att.notes === 'حضور طبيعي';
            row.push(
              isSanitizedNormal
                ? 'نعم'
                : att.isApprovedException
                ? 'استثناء معتمد من الإدارة المركزية - تسجيل خارج النطاق'
                : att.isWithinGps
                ? 'نعم (داخل النطاق)'
                : 'خارج النطاق'
            );
            break;
          }
          case 'sessionsCount':
            row.push(getRecordSessionsCount(att));
            break;
          case 'attNotes': {
            const isSanitizedNormal =
              att.distanceMeters === undefined &&
              att.lat === undefined &&
              att.lng === undefined &&
              !att.isApprovedException &&
              !att.isOnline &&
              att.notes === 'حضور طبيعي';
            row.push(
              isSanitizedNormal
                ? 'حضور طبيعي'
                : att.isApprovedException
                ? `${att.exceptionLabel || 'استثناء معتمد من الإدارة المركزية - تسجيل خارج النطاق'}${att.notes ? ` | ${att.notes}` : ''}`
                : att.notes || '-'
            );
            break;
          }
          default:
            if (f.id.startsWith('cf_')) {
              const cfName = f.id.replace('cf_', '');
              row.push(s?.customValues?.[cfName] || '-');
            } else {
              row.push('-');
            }
        }
      });
      rows.push(row);
    });

    filteredStaff.forEach((s) => {
      if (!staffWithRecords.has(s.name)) {
        totalRecordsCount++;
        totalSalaries += s.salary || 0;

        const row: (string | number)[] = [];
        activeFields.forEach((f) => {
          switch (f.id) {
            case 'index':
              row.push(totalRecordsCount);
              break;
            case 'code':
              row.push(s.code || `SP-${1000 + s.id}`);
              break;
            case 'name':
              row.push(s.name);
              break;
            case 'centerName':
              row.push(centerMap.get(s.centerId) || s.centerId);
              break;
            case 'centerId':
              row.push(s.centerId);
              break;
            case 'jobTitle':
              row.push(s.jobTitle || s.hierarchy);
              break;
            case 'hierarchy':
              row.push(s.hierarchy);
              break;
            case 'spec':
              row.push(s.spec);
              break;
            case 'status':
              row.push(s.status || 'نشط');
              break;
            case 'nationalId':
              row.push(maskNationalId(s.nationalId, s.nationalIdEncrypted));
              break;
            case 'bankAccountNumber':
              row.push(s.bankAccountNumber || '-');
              break;
            case 'birthDate':
              row.push(s.birthDate || '-');
              break;
            case 'age':
              row.push(getAgeValue(s));
              break;
            case 'city':
              row.push(s.city || '-');
              break;
            case 'governorate':
              row.push(s.governorate || 'البحيرة');
              break;
            case 'address':
              row.push(s.address || '-');
              break;
            case 'qualification':
              row.push(s.qualification || s.customValues?.['المؤهل الدراسي'] || '-');
              break;
            case 'experience':
              row.push(s.experience || '-');
              break;
            case 'certificates':
              row.push(s.certificates || '-');
              break;
            case 'phone':
              row.push(s.phone || '-');
              break;
            case 'salary':
              row.push(s.salary || 0);
              break;
            case 'shift':
              row.push(s.shift || 'دوام كامل (8 ساعات)');
              break;
            case 'hireDate':
              row.push(s.hireDate || '-');
              break;
            case 'boundDeviceId':
              row.push(s.boundDeviceId || 'غير مربوط');
              break;
            case 'permissions':
              row.push('أساسية');
              break;
            case 'attDate':
              row.push('-');
              break;
            case 'attType':
              row.push('لم يسجل اليوم');
              break;
            case 'attTime':
              row.push('-');
              break;
            case 'attDelay':
              row.push(0);
              break;
            case 'attMethod':
              row.push('-');
              break;
            case 'attDistance':
              row.push('-');
              break;
            case 'attGpsStatus':
              row.push('غائب / لم يسجل');
              break;
            case 'sessionsCount':
              row.push(0);
              break;
            case 'attNotes':
              row.push('لم يتم تسجيل بصمة حضور بالفترة المحددة');
              break;
            default:
              if (f.id.startsWith('cf_')) {
                const cfName = f.id.replace('cf_', '');
                row.push(s.customValues?.[cfName] || '-');
              } else {
                row.push('-');
              }
          }
        });
        rows.push(row);
      }
    });
  }

  const summaryRow: (string | number)[] = activeFields.map((f, idx) => {
    if (idx === 0) return 'الإجمالي والملخص';
    if (f.id === 'name') return `العدد: ${totalRecordsCount} سجل`;
    if (f.id === 'salary') return totalSalaries;
    if (f.id === 'attDelay') return `مجموع التأخير: ${totalDelays} د`;
    return '';
  });

  const centerLabel = centerFilter ? centerMap.get(centerFilter) || centerFilter : 'كافة فروع kadroooon - مراكز تأهيل البحيرة';
  const hierarchyLabel = hierarchyFilter && hierarchyFilter !== 'all' ? hierarchyFilter : 'كافة الكوادر';
  const filename = `kadroooon_${centerFilter ? (centerMap.get(centerFilter) || centerFilter).replace(/\s+/g, '_') : 'جميع_الفروع'}_${new Date().toISOString().slice(0, 10)}`;

  const metaRows = [
    { label: 'نطاق الفروع المصدرة', value: centerLabel },
    { label: 'تصفية الكادر الوظيفي', value: hierarchyLabel },
    {
      label: 'نوع البيان المصدر',
      value: includeAttendance
        ? 'كشف تفصيلي يشمل البيانات الشخصية الكاملة + حركات الحضور والانصراف والبصمة'
        : 'كشف بيانات الكادر الشخصية الكاملة (بدون حركات حضور)',
    },
    {
      label: 'تاريخ وساعة التصدير',
      value: `${new Date().toLocaleDateString('ar-EG')} - ${new Date().toLocaleTimeString('ar-EG')}`,
    },
    { label: 'إجمالي السجلات المصدرة', value: `${totalRecordsCount} موظف / أخصائي` },
  ];

  if (format === 'xlsx') {
    void downloadGenuineXlsx({
      filename,
      title: 'كشف بيان العاملين والأخصائيين المعتمد (Excel النموذجي .xlsx)',
      metaRows,
      headers,
      rows,
      fieldTypes,
      summaryRow,
    });
  } else if (format === 'excel') {
    downloadSmartExcel(
      filename,
      'كشف بيان العاملين والأخصائيين المعتمد (تصدير متقدم)',
      metaRows,
      headers,
      rows,
      fieldTypes,
      summaryRow
    );
  } else {
    const { hijri, gregorian } = formatHijriAndGregorianDate();
    const csvRows: string[][] = [
      ['kadroooon - مراكز تأهيل البحيرة — مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة'],
      [`التاريخ الهجري: ${hijri}`, `التاريخ الميلادي: ${gregorian}`],
      [`نطاق الفرع: ${centerLabel}`],
      [],
      headers,
      ...rows.map((r) => r.map((c) => String(c))),
      summaryRow.map((s) => String(s)),
    ];
    downloadCSV(filename, csvRows);
  }
}

export function exportStaffRoster(
  staffList: Staff[],
  centers: Center[],
  attendanceList: AttendanceRecord[],
  includeAttendance: boolean,
  centerFilter?: string,
  hideSalaries = false
) {
  const preset = includeAttendance ? EXPORT_PRESETS[0] : EXPORT_PRESETS[1];
  exportCustomStaffRoster({
    staffList,
    centers,
    attendanceList,
    selectedFieldIds: preset.fieldIds,
    includeAttendance,
    centerFilter,
    format: 'xlsx',
    hideSalaries,
  });
}

export function downloadStaffTemplate(includeAttendance: boolean) {
  if (!includeAttendance) {
    const rows: string[][] = [
      [
        'كود الموظف',
        'الاسم',
        'كود الفرع',
        'الفرع',
        'الوظيفة',
        'الدرجة الهيكلية',
        'التخصص',
        'المؤهل',
        'المدينة',
        'المحافظة',
        'فترة العمل',
        'الراتب الشهري',
        'رقم الموبايل',
        'الرقم القومي',
        'تاريخ التعيين',
        'الحالة',
      ],
      [
        'SP-2005',
        'سارة محمد النجار',
        'ABADEYA-005',
        'فرع م.ش الابعادية بدمنهور',
        'اخصائي تخاطب',
        'أخصائي',
        'علاج تخاطب ونطق',
        'بكالوريوس تربية خاصة',
        'دمنهور',
        'البحيرة',
        'دوام أخصائيين (08:30 ص - 02:00 م)',
        '5500',
        '01012345678',
        '29505051804321',
        '2024-01-15',
        'نشط',
      ],
    ];
    downloadCSV('قالب_استيراد_كشف_العاملين_قرار_463', rows);
  } else {
    const rows: string[][] = [
      [
        'كود الموظف',
        'الاسم',
        'كود الفرع',
        'الفرع',
        'الوظيفة',
        'التخصص',
        'الراتب الشهري',
        'رقم الموبايل',
        'تاريخ الحركة',
        'نوع الحركة',
        'وقت التسجيل',
        'التأخير بالدقائق',
        'طريقة التسجيل',
        'مسافة GPS',
        'ملاحظات',
      ],
      [
        'SP-2005',
        'سارة محمد النجار',
        'ABADEYA-005',
        'فرع م.ش الابعادية بدمنهور',
        'اخصائي تخاطب',
        'علاج تخاطب ونطق',
        '5500',
        '01012345678',
        '2026-10-31',
        'حضور',
        '08:05 ص',
        '0',
        'gps_qr',
        '35',
        'حضور نظامي داخل النطاق',
      ],
    ];
    downloadCSV('قالب_استيراد_كشف_العاملين_مع_الحضور_والانصراف', rows);
  }
}

export interface ParsedImportResult {
  validStaff: Staff[];
  validAttendance: AttendanceRecord[];
  summary: {
    totalRows: number;
    staffCount: number;
    attendanceCount: number;
    hasAttendanceData: boolean;
  };
  errors: string[];
}

export function parseStaffImportText(
  content: string,
  existingCenters: Center[],
  _existingStaff: Staff[]
): ParsedImportResult {
  const errors: string[] = [];
  const validStaff: Staff[] = [];
  const validAttendance: AttendanceRecord[] = [];

  const centerIdSet = new Set(existingCenters.map((c) => c.id));
  const findCenterId = (val: string): string => {
    const clean = val.trim();
    if (centerIdSet.has(clean)) return clean;
    const found = existingCenters.find(
      (c) =>
        c.name.includes(clean) ||
        clean.includes(c.name) ||
        c.city.includes(clean) ||
        (clean.includes('ابعاد') && c.id === 'ABADEYA-005') ||
        (clean.includes('إيتاي') || clean.includes('ايتاي')) && c.id === 'ETAY-004' ||
        (clean.includes('بريم') || clean.includes('كوم حماد')) && c.id === 'BREEM-006' ||
        (clean.includes('رشيد') && c.id === 'ROSETTA-007')
    );
    return found ? found.id : existingCenters[0]?.id || 'ABADEYA-005';
  };

  const mapJobTitleToHierarchy = (jobTitleVal: string, hierarchyVal?: string): string => {
    const t = `${jobTitleVal} ${hierarchyVal || ''}`;
    if (t.includes('مشرف')) return 'المشرف العام';
    if (t.includes('مدير')) return 'مدير المركز';
    if (t.includes('عامل') || t.includes('معاون') || t.includes('مساند')) return 'خدمات معاونة';
    return 'أخصائي';
  };

  const trimmed = content.trim();

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const items = Array.isArray(parsed) ? parsed : [parsed];

      items.forEach((item, index) => {
        if (!item.name && !item['الاسم'] && !item['اسم الأخصائي']) {
          errors.push(`العنصر رقم ${index + 1}: مفقود فيه اسم الموظف.`);
          return;
        }

        const name = String(item.name || item['الاسم'] || item['اسم الأخصائي'] || '').trim();
        const code = String(item.code || item['كود الموظف'] || item['كود'] || `SP-${2000 + index}`);
        const centerRaw = String(item.centerId || item.center || item['الفرع'] || item['المركز'] || item['كود الفرع'] || '');
        const centerId = findCenterId(centerRaw);
        const jobTitle = String(item.jobTitle || item['الوظيفة'] || item.hierarchy || 'اخصائي تخاطب');
        const hierarchy = mapJobTitleToHierarchy(jobTitle, item.hierarchy || item['الدرجة الوظيفية']);
        const spec = String(item.spec || item['التخصص'] || jobTitle);
        const phone = String(item.phone || item['رقم الموبايل'] || item['الهاتف'] || '');
        const salary = Number(item.salary || item['الراتب'] || item['الراتب الشهري'] || 4500);
        const shift = String(item.shift || item['الشفت'] || item['فترة العمل'] || 'دوام كامل (8 ساعات)');
        const nationalId = String(item.nationalId || item['الرقم القومي'] || '');
        const parsedId = parseEgyptianNationalId(nationalId);
        const birthDate = String(item.birthDate || item['تاريخ الميلاد'] || parsedId.birthDate || '');
        const governorate = String(item.governorate || item['المحافظة'] || parsedId.governorate || 'البحيرة');
        const city = String(item.city || item['المدينة'] || '');
        const address = String(item.address || item['العنوان'] || '');
        const qualification = String(item.qualification || item['المؤهل'] || '');
        const experience = String(item.experience || item['الخبرة'] || '');
        const certificates = String(item.certificates || item['الشهادات'] || '');
        const hireDate = String(item.hireDate || item['تاريخ التعيين'] || new Date().toISOString().slice(0, 10));
        const statusRaw = String(item.status || item['الحالة'] || 'نشط');
        const status: Staff['status'] =
          statusRaw === 'إجازة' || statusRaw === 'موقوف' ? statusRaw : 'نشط';

        const staffEntry: Staff = {
          id: Date.now() + index,
          code,
          name,
          phone,
          whatsapp: phone,
          hierarchy,
          jobTitle,
          spec,
          centerId,
          salary,
          shift,
          nationalId,
          birthDate,
          governorate,
          city,
          address,
          qualification,
          experience,
          certificates,
          hireDate,
          status,
          permissionsMatrix: {
            canPunch: true,
            canManageLeaves: hierarchy.includes('مدير') || hierarchy.includes('مشرف'),
            canExportReports: hierarchy.includes('مدير') || hierarchy.includes('مشرف'),
          },
        };

        validStaff.push(staffEntry);

        if (item.attendance && Array.isArray(item.attendance)) {
          item.attendance.forEach((att: any, attIdx: number) => {
            validAttendance.push({
              id: Date.now() + index * 100 + attIdx,
              name,
              staffId: staffEntry.id,
              centerId,
              type: att.type === 'انصراف' || att['نوع الحركة'] === 'انصراف' ? 'انصراف' : 'حضور',
              date: att.date || att['التاريخ'] || att['تاريخ الحركة'] || new Date().toISOString().slice(0, 10),
              time: att.time || att['الوقت'] || att['وقت التسجيل'] || '08:00 ص',
              delay: Number(att.delay || att['التأخير'] || 0),
              method: att.method || 'gps',
              distanceMeters: Number(att.distanceMeters || 35),
              isWithinGps: true,
              notes: att.notes || 'استيراد سجلات',
            });
          });
        }
      });

      return {
        validStaff,
        validAttendance,
        summary: {
          totalRows: items.length,
          staffCount: validStaff.length,
          attendanceCount: validAttendance.length,
          hasAttendanceData: validAttendance.length > 0,
        },
        errors,
      };
    } catch {
      // Fall through to CSV
    }
  }

  const cleanContent = content.replace(/^\uFEFF/, '');
  const rawLines = cleanContent.split(/\r?\n/).filter((l) => l.trim().length > 0);

  if (rawLines.length === 0) {
    return {
      validStaff: [],
      validAttendance: [],
      summary: { totalRows: 0, staffCount: 0, attendanceCount: 0, hasAttendanceData: false },
      errors: ['الملف المرفق فارغ ولا يحتوي على أية بيانات.'],
    };
  }

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  let headerIndex = -1;
  let headers: string[] = [];

  for (let i = 0; i < Math.min(rawLines.length, 10); i++) {
    const parsed = parseCSVLine(rawLines[i]);
    const lineJoined = parsed.join(' ').toLowerCase();
    if (
      lineJoined.includes('اسم') ||
      lineJoined.includes('name') ||
      lineJoined.includes('كود') ||
      lineJoined.includes('الهاتف') ||
      lineJoined.includes('الفرع') ||
      lineJoined.includes('المركز')
    ) {
      headerIndex = i;
      headers = parsed.map((h) => h.replace(/^"|"$/g, '').trim());
      break;
    }
  }

  if (headerIndex === -1) {
    return {
      validStaff: [],
      validAttendance: [],
      summary: { totalRows: rawLines.length, staffCount: 0, attendanceCount: 0, hasAttendanceData: false },
      errors: ['لم يتم العثور على ترويسة الأعمدة (Header) في ملف CSV. تأكد من وجود عمود "الاسم".'],
    };
  }

  const findCol = (aliases: string[]): number => {
    return headers.findIndex((h) =>
      aliases.some((alias) => h.toLowerCase().includes(alias.toLowerCase()))
    );
  };

  const colCode = findCol(['كود الموظف', 'كود', 'code', 'الرقم الوظيفي']);
  const colName = findCol(['الاسم', 'اسم الأخصائي', 'اسم الموظف', 'name', 'الموظف']);
  const colCenter = findCol(['كود الفرع', 'الفرع', 'كود المركز', 'المركز', 'اسم المركز', 'center']);
  const colJobTitle = findCol(['الوظيفة', 'المسمى الوظيفي', 'jobTitle']);
  const colHierarchy = findCol(['الدرجة الهيكلية', 'الدرجة الوظيفية', 'الدرجة', 'hierarchy', 'role']);
  const colSpec = findCol(['التخصص التأهيلي', 'التخصص', 'المهام', 'spec']);
  const colQualification = findCol(['المؤهل', 'qualification']);
  const colCity = findCol(['المدينة', 'city']);
  const colGov = findCol(['المحافظة', 'governorate']);
  const colAddress = findCol(['العنوان', 'address']);
  const colExperience = findCol(['الخبرة', 'experience']);
  const colCertificates = findCol(['الشهادات', 'certificates']);
  const colStatus = findCol(['الحالة', 'status']);
  const colShift = findCol(['فترة العمل', 'الشفت', 'shift', 'الدوام']);
  const colSalary = findCol(['الراتب الشهري', 'الراتب', 'salary', 'الأجر']);
  const colPhone = findCol(['رقم الموبايل', 'رقم الهاتف', 'الهاتف', 'الموبايل', 'phone', 'mobile']);
  const colNationalId = findCol(['الرقم القومي', 'nationalid', 'الهوية']);
  const colBirthDate = findCol(['تاريخ الميلاد', 'birthDate']);
  const colHireDate = findCol(['تاريخ التعيين', 'hiredate', 'تاريخ الانضمام']);

  const colAttDate = findCol(['تاريخ الحركة', 'التاريخ', 'date', 'يوم الحركة']);
  const colAttType = findCol(['نوع الحركة', 'الحركة', 'type', 'النوع']);
  const colAttTime = findCol(['وقت التسجيل', 'الوقت', 'time', 'ساعة التسجيل']);
  const colAttDelay = findCol(['التأخير', 'تأخير', 'delay', 'التأخير بالدقائق']);
  const colAttDistance = findCol(['مسافة gps', 'المسافة', 'distance']);
  const colAttNotes = findCol(['ملاحظات', 'notes', 'بيان']);

  if (colName === -1) {
    errors.push('لا يوجد عمود يحدد اسم الموظف أو الأخصائي في الملف.');
    return {
      validStaff: [],
      validAttendance: [],
      summary: { totalRows: rawLines.length, staffCount: 0, attendanceCount: 0, hasAttendanceData: false },
      errors,
    };
  }

  const staffNameToObject = new Map<string, Staff>();

  for (let i = headerIndex + 1; i < rawLines.length; i++) {
    const rawLine = rawLines[i].trim();
    if (!rawLine || rawLine.startsWith('===') || rawLine.startsWith('---')) continue;

    const row = parseCSVLine(rawLine);
    const rawName = row[colName]?.replace(/^"|"$/g, '').trim();
    if (!rawName || rawName === 'الاسم' || rawName === 'م') continue;

    const cleanCell = (idx: number) => (idx !== -1 && row[idx] ? row[idx].replace(/^"|"$/g, '').trim() : '');

    const centerId = findCenterId(cleanCell(colCenter));
    const jobTitleVal = cleanCell(colJobTitle) || cleanCell(colHierarchy) || 'اخصائي تخاطب';
    const hierarchyVal = mapJobTitleToHierarchy(jobTitleVal, cleanCell(colHierarchy));
    const specVal = cleanCell(colSpec) || jobTitleVal;
    const phoneVal = cleanCell(colPhone) || '';
    const salaryVal = colSalary !== -1 && row[colSalary] ? Number(row[colSalary].replace(/[^\d.]/g, '')) || 4500 : 4500;
    const shiftVal = cleanCell(colShift) || 'دوام كامل (8 ساعات)';
    const codeVal = cleanCell(colCode) || `SP-${2000 + validStaff.length + 1}`;
    const nationalIdVal = cleanCell(colNationalId);
    const parsedId = parseEgyptianNationalId(nationalIdVal);
    const birthDateVal = cleanCell(colBirthDate) || parsedId.birthDate || '';
    const govVal = cleanCell(colGov) || parsedId.governorate || 'البحيرة';
    const cityVal = cleanCell(colCity);
    const addressVal = cleanCell(colAddress);
    const qualVal = cleanCell(colQualification);
    const expVal = cleanCell(colExperience);
    const certVal = cleanCell(colCertificates);
    const rawStatus = cleanCell(colStatus);
    const statusVal: Staff['status'] = rawStatus === 'إجازة' || rawStatus === 'موقوف' ? rawStatus : 'نشط';
    const hireDateVal = cleanCell(colHireDate) || new Date().toISOString().slice(0, 10);

    let staffObj = staffNameToObject.get(rawName);
    if (!staffObj) {
      staffObj = {
        id: Date.now() + validStaff.length + Math.floor(Math.random() * 1000),
        code: codeVal,
        name: rawName,
        phone: phoneVal,
        whatsapp: phoneVal,
        hierarchy: hierarchyVal,
        jobTitle: jobTitleVal,
        spec: specVal,
        centerId,
        shift: shiftVal,
        salary: salaryVal,
        nationalId: nationalIdVal,
        birthDate: birthDateVal,
        city: cityVal,
        governorate: govVal,
        address: addressVal,
        qualification: qualVal,
        experience: expVal,
        certificates: certVal,
        status: statusVal,
        hireDate: hireDateVal,
        permissionsMatrix: {
          canPunch: true,
          canManageLeaves: hierarchyVal.includes('مدير') || hierarchyVal.includes('مشرف'),
          canExportReports: hierarchyVal.includes('مدير') || hierarchyVal.includes('مشرف'),
        },
      };
      staffNameToObject.set(rawName, staffObj);
      validStaff.push(staffObj);
    }

    if (colAttType !== -1 || colAttDate !== -1 || colAttTime !== -1) {
      const typeRaw = cleanCell(colAttType);
      const dateRaw = cleanCell(colAttDate);
      const timeRaw = cleanCell(colAttTime);

      if (
        typeRaw.includes('حضور') ||
        typeRaw.includes('انصراف') ||
        (dateRaw && dateRaw.includes('-')) ||
        (timeRaw && (timeRaw.includes(':') || timeRaw.includes('ص') || timeRaw.includes('م')))
      ) {
        const isDeparture = typeRaw.includes('انصراف');
        const delayVal =
          colAttDelay !== -1 && row[colAttDelay]
            ? Number(row[colAttDelay].replace(/[^\d.]/g, '')) || 0
            : 0;
        const distVal =
          colAttDistance !== -1 && row[colAttDistance]
            ? Number(row[colAttDistance].replace(/[^\d.]/g, '')) || 35
            : 35;
        const notesVal = cleanCell(colAttNotes);

        validAttendance.push({
          id: Date.now() + validAttendance.length + Math.floor(Math.random() * 5000),
          name: rawName,
          staffId: staffObj.id,
          centerId,
          type: isDeparture ? 'انصراف' : 'حضور',
          date: dateRaw || new Date().toISOString().slice(0, 10),
          time: timeRaw || (isDeparture ? '02:00 م' : '08:00 ص'),
          delay: delayVal,
          method: 'gps',
          distanceMeters: distVal,
          isWithinGps: distVal <= 200,
          notes: notesVal || 'مستورد من كشف العاملين',
        });
      }
    }
  }

  return {
    validStaff,
    validAttendance,
    summary: {
      totalRows: rawLines.length - headerIndex - 1,
      staffCount: validStaff.length,
      attendanceCount: validAttendance.length,
      hasAttendanceData: validAttendance.length > 0,
    },
    errors,
  };
}
