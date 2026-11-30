import { AttendanceRecord, Staff, Center, PermissionRequest } from '../types';
import { formatHijriAndGregorianDate } from './egyptianId';
import { maskNationalId } from './privacy';

/**
 * Generates and downloads a clean, Excel-compatible CSV file with UTF-8 BOM for Arabic text.
 */
export function downloadCSV(filename: string, rows: string[][]) {
  const processRow = (row: string[]) => {
    return row
      .map((val) => {
        const text = String(val ?? '').replace(/"/g, '""');
        return `"${text}"`;
      })
      .join(',');
  };

  const csvContent = '\uFEFF' + rows.map(processRow).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Downloads a styled standalone printable HTML report (convertible to PDF via browser print / save as PDF)
 * with 100% Arabic RTL layout and dual Hijri + Gregorian date header.
 */
export function exportPrintablePdfReport(title: string, sectionsHtml: string, filenamePrefix = 'تقرير_kadroooon_البحيرة') {
  const { hijri, gregorian, time } = formatHijriAndGregorianDate();
  const fullHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${title} - kadroooon - مراكز تأهيل البحيرة</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
    body { font-family: 'Cairo', 'Tahoma', Arial, sans-serif; direction: rtl; padding: 24px; color: #0f172a; background: #fff; }
    .header { border-bottom: 3px solid #E9B44C; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .header h1 { margin: 0; font-size: 20px; color: #0F1E3A; font-weight: 900; }
    .header h2 { margin: 4px 0 0; font-size: 12px; color: #334155; font-weight: 700; }
    .meta { font-size: 11px; color: #475569; text-align: left; line-height: 1.7; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 6px; text-align: right; }
    th { background: #0F1E3A; color: #E9B44C; font-weight: 800; }
    tr:nth-child(even) { background: #f8fafc; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; text-align: center; background: #f8fafc; }
    .kpi strong { display: block; font-size: 18px; color: #0F1E3A; }
    .footer { margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 11px; color: #64748b; text-align: center; }
    @media print { body { padding: 8px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>kadroooon - مراكز تأهيل البحيرة — ${title}</h1>
      <h2>مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة - مراكز شباب (الابعادية - ايتاي البارود - بريم بكوم حماده - رشيد)</h2>
    </div>
    <div class="meta">
      <div><strong>التاريخ الهجري:</strong> ${hijri}</div>
      <div><strong>التاريخ الميلادي:</strong> ${gregorian}</div>
      <div><strong>وقت الإصدار:</strong> ${time}</div>
    </div>
  </div>
  ${sectionsHtml}
  <div class="footer">تقرير رسمي صادر من منظومة kadroooon - مراكز تأهيل البحيرة • اضغط Ctrl+P للحفظ بصيغة PDF</div>
</body>
</html>`;

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Triggers in-browser print cleanly using a hidden iframe (no window.open needed).
 */
export function printFormattedHtmlReport(title: string, sectionsHtml: string) {
  const { hijri, gregorian, time } = formatHijriAndGregorianDate();
  const fullHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${title} - kadroooon - مراكز تأهيل البحيرة</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
    body { font-family: 'Cairo', 'Tahoma', Arial, sans-serif; direction: rtl; padding: 20px; color: #0f172a; background: #fff; }
    .header { border-bottom: 3px solid #E9B44C; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .header h1 { margin: 0; font-size: 19px; color: #0F1E3A; font-weight: 900; }
    .header h2 { margin: 4px 0 0; font-size: 11px; color: #334155; font-weight: 700; }
    .meta { font-size: 11px; color: #475569; text-align: left; line-height: 1.6; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: right; }
    th { background: #0F1E3A; color: #E9B44C; font-weight: 800; }
    tr:nth-child(even) { background: #f8fafc; }
    .footer { margin-top: 20px; border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 10px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>kadroooon - مراكز تأهيل البحيرة — ${title}</h1>
      <h2>مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة - مراكز شباب (الابعادية - ايتاي البارود - بريم بكوم حماده - رشيد)</h2>
    </div>
    <div class="meta">
      <div><strong>الهجري:</strong> ${hijri}</div>
      <div><strong>الميلادي:</strong> ${gregorian}</div>
      <div><strong>الساعة:</strong> ${time}</div>
    </div>
  </div>
  ${sectionsHtml}
  <div class="footer">kadroooon - مراكز تأهيل البحيرة • وثيقة رسمية معتمدة</div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(fullHtml);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1500);
    }, 350);
  } else {
    window.print();
  }
}

export function exportFullReport(
  centers: Center[],
  staffList: Staff[],
  attendanceList: AttendanceRecord[],
  permissionsList: PermissionRequest[],
  centerFilter?: string
) {
  const filteredStaff = centerFilter ? staffList.filter((s) => s.centerId === centerFilter) : staffList;
  const filteredAttendance = centerFilter ? attendanceList.filter((a) => a.centerId === centerFilter) : attendanceList;
  const filteredPermissions = centerFilter ? permissionsList.filter((p) => p.centerId === centerFilter) : permissionsList;

  const centerMap = new Map(centers.map((c) => [c.id, c.name]));
  const { hijri, gregorian, time } = formatHijriAndGregorianDate();

  const rows: string[][] = [
    ['kadroooon - مراكز تأهيل البحيرة — مشروع التأهيل والتخاطب لذوي الاحتياجات الخاصة'],
    [`التاريخ الهجري: ${hijri}`, `التاريخ الميلادي: ${gregorian}`, `الوقت: ${time}`],
    [`نطاق الفرع: ${centerFilter ? centerMap.get(centerFilter) || centerFilter : 'جميع الفروع المعتمدة بالبحيرة'}`],
    [],
    ['=== أولاً: سجلات الحضور والانصراف التفصيلية ==='],
    ['م', 'الاسم', 'الفرع', 'الحركة', 'التاريخ', 'الوقت', 'التأخير (دقيقة)', 'طريقة التسجيل', 'تحقق GPS', 'الجهاز', 'ملاحظات'],
  ];

  filteredAttendance.forEach((rec, idx) => {
    const isSanitizedNormal =
      rec.distanceMeters === undefined &&
      rec.lat === undefined &&
      rec.lng === undefined &&
      !rec.isApprovedException &&
      !rec.isOnline &&
      rec.notes === 'حضور طبيعي';
    rows.push([
      String(idx + 1),
      rec.name,
      centerMap.get(rec.centerId) || rec.centerId,
      rec.type,
      rec.date,
      rec.timeWithSeconds || rec.time,
      String(rec.delay || 0),
      isSanitizedNormal
        ? 'حضور طبيعي'
        : rec.method === 'gps_qr'
        ? 'GPS + QR'
        : rec.method === 'qr'
        ? 'باركود QR'
        : rec.method === 'online'
        ? 'حضور أون لاين'
        : 'GPS / يدوي',
      isSanitizedNormal ? 'نعم' : rec.locationVerified === false ? 'لا' : 'نعم',
      isSanitizedNormal ? '-' : rec.deviceType || rec.deviceId || '-',
      isSanitizedNormal ? 'حضور طبيعي' : rec.notes || '',
    ]);
  });

  rows.push([]);
  rows.push(['=== ثانياً: كشف فريق العمل والكادر الوظيفي ===']);
  rows.push(['م', 'الاسم', 'الهاتف', 'الوظيفة', 'المدينة', 'المؤهل', 'الفرع', 'الرقم القومي', 'تاريخ التعيين']);

  filteredStaff.forEach((s, idx) => {
    rows.push([
      String(idx + 1),
      s.name,
      s.phone,
      s.jobTitle || s.hierarchy,
      s.city || '-',
      s.qualification || '-',
      centerMap.get(s.centerId) || s.centerId,
      maskNationalId(s.nationalId, s.nationalIdEncrypted),
      s.hireDate || '-',
    ]);
  });

  rows.push([]);
  rows.push(['=== ثالثاً: سجل الاستئذانات والغياب المعتمد ===']);
  rows.push(['م', 'الموظف', 'الفرع', 'نوع الطلب', 'الفترة من', 'الفترة إلى', 'السبب والمبرر', 'حالة الاعتماد']);

  filteredPermissions.forEach((p, idx) => {
    rows.push([
      String(idx + 1),
      p.staffName,
      centerMap.get(p.centerId) || p.centerId,
      p.type,
      p.from,
      p.to,
      p.reason,
      p.status,
    ]);
  });

  const centerNameStr = centerFilter ? centerMap.get(centerFilter)?.replace(/\s+/g, '_') : 'كافة_الفروع';
  downloadCSV(`تقرير_kadroooon_البحيرة_${centerNameStr}_${new Date().toISOString().slice(0, 10)}`, rows);
}
