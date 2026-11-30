import ExcelJS from 'exceljs';
import {
  CaseAssessmentRecord,
  CaseAttachmentRecord,
  CaseFileRecord,
  CasePlanRecord,
  CaseServiceRecord,
  CaseSessionRecord,
  Center,
} from '../types';
import { formatHijriAndGregorianDate } from './egyptianId';
import { printFormattedHtmlReport } from './export';
import { compressDataUrlImage } from './geo';
import { autofillBranchMetadata, calculateDetailedCaseAge } from './caseHelpers';

export interface CaseExportSectionsSelection {
  basicData: boolean;
  services: boolean;
  attendance: boolean;
  assessment: boolean;
  plan: boolean;
  reserved: boolean;
}

export const DEFAULT_CASE_EXPORT_SECTIONS: CaseExportSectionsSelection = {
  basicData: true,
  services: true,
  attendance: true,
  assessment: true,
  plan: true,
  reserved: false,
};

export interface CaseBundleExportPayload {
  caseFile: CaseFileRecord;
  services: CaseServiceRecord[];
  sessions: CaseSessionRecord[];
  assessments: CaseAssessmentRecord[];
  plan?: CasePlanRecord | null;
}

export function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function safeFileSlug(name: string): string {
  return (name || 'حالة').trim().replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '_');
}

export function buildCaseSectionsHtml(
  bundle: CaseBundleExportPayload,
  sections: CaseExportSectionsSelection,
  centers: Center[]
): string {
  const { caseFile, services, sessions, assessments, plan } = bundle;
  const branchMeta = autofillBranchMetadata(caseFile.centerId, centers);
  const ageObj = calculateDetailedCaseAge(caseFile.birthDate);
  const chunks: string[] = [];

  if (sections.basicData) {
    chunks.push(`
      <h3 style="color:#0F1E3A;border-right:4px solid #E9B44C;padding-right:8px;margin-top:16px;">أولاً: البيانات الأساسية للحالة</h3>
      <table>
        <tbody>
          <tr>
            <th>اسم الحالة</th><td>${escapeHtml(caseFile.name)}</td>
            <th>كود الملف / الحالة</th><td>${escapeHtml(caseFile.caseCode || caseFile.id)} (${escapeHtml(caseFile.status)})</td>
          </tr>
          <tr>
            <th>تاريخ الميلاد والسن</th><td>${escapeHtml(caseFile.birthDate || '-')} ${ageObj ? `(${escapeHtml(ageObj.label)})` : ''}</td>
            <th>الرقم القومي</th><td>${escapeHtml(caseFile.nationalId || (caseFile.nationalIdLast4 ? `••••••${caseFile.nationalIdLast4}` : 'غير مسجل'))}</td>
          </tr>
          <tr>
            <th>الفرع ومدير المركز</th><td>${escapeHtml(branchMeta.centerName || caseFile.centerId)} ${branchMeta.managerName ? `• مدير: ${escapeHtml(branchMeta.managerName)}` : ''}</td>
            <th>التشخيص المبدئي</th><td>${escapeHtml(caseFile.diagnosis || '-')}</td>
          </tr>
          <tr>
            <th>المدينة / المحافظة / العنوان</th><td colspan="3">${escapeHtml(caseFile.city || '-')} — ${escapeHtml(caseFile.governorate || 'البحيرة')} — ${escapeHtml(caseFile.address || '-')}</td>
          </tr>
          <tr>
            <th>الموبايل والواتساب</th><td>${escapeHtml(caseFile.phone || '-')} / ${escapeHtml(caseFile.whatsapp || caseFile.phone || '-')}</td>
            <th>المدرسة / الحضانة</th><td>${escapeHtml(caseFile.school || 'غير مسجل')}</td>
          </tr>
          <tr>
            <th>ولي الأمر</th><td>${escapeHtml(caseFile.guardianName || '-')}</td>
            <th>حالة الحفظ والخدمات</th><td>${caseFile.draftState === 'draft' ? 'مسودة' : 'ملف نهائي معتمد'} • ${services.length} خدمات</td>
          </tr>
        </tbody>
      </table>
    `);
  }

  if (sections.services) {
    chunks.push(`
      <h3 style="color:#0F1E3A;border-right:4px solid #E9B44C;padding-right:8px;margin-top:16px;">ثانياً: الخدمات والتخصصات وجدول المواعيد (${services.length})</h3>
      <table>
        <thead>
          <tr><th>م</th><th>الخدمة / التخصص</th><th>الأخصائي المسئول</th><th>الجلسات أسبوعياً</th><th>المخطط / المنجز</th><th>اليوم والمواعيد</th><th>الحالة</th></tr>
        </thead>
        <tbody>
          ${
            services.length === 0
              ? '<tr><td colspan="7">لا توجد خدمات مضافة بعد</td></tr>'
              : services
                  .map(
                    (srv, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td>${escapeHtml(srv.serviceName)}</td>
                    <td>${escapeHtml(srv.specialistName)}</td>
                    <td>${srv.sessionsPerWeek}</td>
                    <td>${srv.completedSessions} / ${srv.totalPlannedSessions}</td>
                    <td>${escapeHtml(srv.dayOfWeek)} (${escapeHtml(srv.startTime)} - ${escapeHtml(srv.endTime)})</td>
                    <td>${srv.isActive ? 'نشط' : 'موقوف'}</td>
                  </tr>`
                  )
                  .join('')
          }
        </tbody>
      </table>
    `);
  }

  if (sections.attendance) {
    chunks.push(`
      <h3 style="color:#0F1E3A;border-right:4px solid #E9B44C;padding-right:8px;margin-top:16px;">ثالثاً: سجل حضور وانصراف الجلسات (${sessions.length})</h3>
      <table>
        <thead>
          <tr><th>م</th><th>التاريخ</th><th>الوقت</th><th>الخدمة</th><th>الأخصائي</th><th>الحالة</th><th>الطريقة</th><th>ملاحظات</th></tr>
        </thead>
        <tbody>
          ${
            sessions.length === 0
              ? '<tr><td colspan="8">لا توجد جلسات مسجلة حتى الآن</td></tr>'
              : sessions
                  .map(
                    (cs, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td>${escapeHtml(cs.date)}</td>
                    <td>${escapeHtml(cs.time)}</td>
                    <td>${escapeHtml(cs.serviceName)}</td>
                    <td>${escapeHtml(cs.specialistName)}</td>
                    <td>${escapeHtml(cs.attendanceStatus)}</td>
                    <td>${escapeHtml(cs.method)}</td>
                    <td>${escapeHtml(cs.notes || '-')}</td>
                  </tr>`
                  )
                  .join('')
          }
        </tbody>
      </table>
    `);
  }

  if (sections.assessment) {
    const latest = assessments[0];
    chunks.push(`
      <h3 style="color:#0F1E3A;border-right:4px solid #E9B44C;padding-right:8px;margin-top:16px;">رابعاً: استمارة التقييم الشاملة الذكية (${assessments.length})</h3>
      ${
        !latest
          ? '<p>لم يتم تسجيل استمارة تقييم حتى الآن.</p>'
          : `
          <p><strong>تاريخ التقييم:</strong> ${escapeHtml(latest.assessmentDate)} | <strong>المُقيِّم:</strong> ${escapeHtml(latest.assessorName)} | <strong>نوع التقييم:</strong> ${latest.isInitialIntake ? 'تقييم مبدئي أولي' : 'متابعة'}</p>
          <table>
            <thead><tr><th>المجال</th><th>الدرجة</th><th>المستوى</th><th>ملاحظات الأخصائي</th></tr></thead>
            <tbody>
              ${latest.domainScores
                .map(
                  (d) =>
                    `<tr><td>${escapeHtml(d.domain)}</td><td>${d.score} / ${d.maxScore}</td><td>${escapeHtml(d.level)}</td><td>${escapeHtml(d.notes || '-')}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>
          <p><strong>التوصيات الذكية:</strong><br/>${escapeHtml(latest.recommendations).replace(/\n/g, '<br/>')}</p>
          <p><strong>الخدمات الموصى بها:</strong> ${escapeHtml(latest.recommendedServices.join(' • ') || '-')}</p>
          <p><strong>الأخصائيون المرشحون:</strong> ${escapeHtml(latest.assignedSpecialistNames.join('، ') || '-')}</p>
          ${
            latest.customFields.length > 0
              ? `<table><thead><tr><th>الحقل الإضافي</th><th>القيمة</th></tr></thead><tbody>${latest.customFields
                  .map((cf) => `<tr><td>${escapeHtml(cf.label)}</td><td>${escapeHtml(cf.value)}</td></tr>`)
                  .join('')}</tbody></table>`
              : ''
          }
        `
      }
    `);
  }

  if (sections.plan) {
    chunks.push(`
      <h3 style="color:#0F1E3A;border-right:4px solid #E9B44C;padding-right:8px;margin-top:16px;">خامساً: خطة التأهيل ونتائج الاختبارات</h3>
      ${
        !plan
          ? '<p>لم يتم إضافة خطة تأهيلية حتى الآن.</p>'
          : `
          <p><strong>عنوان الخطة:</strong> ${escapeHtml(plan.planTitle)} (${escapeHtml(plan.startDate)} إلى ${escapeHtml(plan.endDate || 'مفتوحة')})</p>
          <p><strong>ملخص الأهداف:</strong> ${escapeHtml(plan.objectivesSummary || '-')}</p>
          <table>
            <thead><tr><th>المجال</th><th>الهدف</th><th>تاريخ مستهدف</th><th>الإنجاز</th><th>الحالة</th><th>ملاحظة الاختبار</th></tr></thead>
            <tbody>
              ${
                plan.goals.length === 0
                  ? '<tr><td colspan="6">لا توجد أهداف مضافة</td></tr>'
                  : plan.goals
                      .map(
                        (g) =>
                          `<tr><td>${escapeHtml(g.domain)}</td><td>${escapeHtml(g.goalTitle)}</td><td>${escapeHtml(g.targetDate)}</td><td>${g.progressPercent}%</td><td>${escapeHtml(g.resultStatus)}</td><td>${escapeHtml(g.testResultNote || '-')}</td></tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
          <p><strong>ملخص نتائج الاختبارات والمقاييس:</strong> ${escapeHtml(plan.testResultsSummary || '-')}</p>
        `
      }
    `);
  }

  if (sections.reserved) {
    const reservedFields = plan?.reservedTabFields || [];
    chunks.push(`
      <h3 style="color:#0F1E3A;border-right:4px solid #E9B44C;padding-right:8px;margin-top:16px;">سادساً: الحقول الذكية الإضافية والمقترحات المستقبلية</h3>
      <p><strong>المقترحات:</strong> ${escapeHtml(plan?.reservedSuggestions || 'لا توجد مقترحات مضافة')}</p>
      ${
        reservedFields.length > 0
          ? `<table><thead><tr><th>اسم الحقل الذكي</th><th>القيمة</th></tr></thead><tbody>${reservedFields
              .map((f) => `<tr><td>${escapeHtml(f.label)}</td><td>${escapeHtml(f.value)}</td></tr>`)
              .join('')}</tbody></table>`
          : ''
      }
    `);
  }

  return chunks.join('\n');
}

export function exportCaseToWordDoc(
  bundle: CaseBundleExportPayload,
  sections: CaseExportSectionsSelection,
  centers: Center[]
): void {
  const { hijri, gregorian, time } = formatHijriAndGregorianDate();
  const bodyHtml = buildCaseSectionsHtml(bundle, sections, centers);
  const docHtml = `\uFEFF<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>ملف الحالة - ${escapeHtml(bundle.caseFile.name)}</title>
  <style>
    body { font-family: 'Cairo', 'Tahoma', Arial, sans-serif; direction: rtl; color: #0f172a; padding: 18px; }
    h1 { color: #0F1E3A; font-size: 20px; margin: 0 0 4px; }
    h2 { color: #475569; font-size: 12px; margin: 0 0 12px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: right; }
    th { background: #0F1E3A; color: #E9B44C; font-weight: bold; }
  </style>
</head>
<body>
  <h1>kadroooon - مراكز تأهيل البحيرة | ملف الحالة الشامل</h1>
  <h2>الحالة: ${escapeHtml(bundle.caseFile.name)} • التاريخ الهجري: ${escapeHtml(hijri)} • الميلادي: ${escapeHtml(gregorian)} (${escapeHtml(time)})</h2>
  ${bodyHtml}
</body>
</html>`;

  const blob = new Blob([docHtml], { type: 'application/msword;charset=utf-8' });
  const slug = safeFileSlug(bundle.caseFile.name);
  triggerBlobDownload(blob, `ملف_حالة_${slug}_${new Date().toISOString().slice(0, 10)}.doc`);
}

export async function exportCaseToExcelXlsx(
  bundle: CaseBundleExportPayload,
  sections: CaseExportSectionsSelection,
  centers: Center[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'kadroooon - مراكز تأهيل البحيرة';
  workbook.created = new Date();

  const styleHeader = (row: ExcelJS.Row) => {
    row.font = { bold: true, color: { argb: 'FFE9B44C' }, size: 11 };
    row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F1E3A' } };
    row.alignment = { vertical: 'middle', horizontal: 'right' };
  };

  const { caseFile, services, sessions, assessments, plan } = bundle;
  const branchMeta = autofillBranchMetadata(caseFile.centerId, centers);
  const ageObj = calculateDetailedCaseAge(caseFile.birthDate);

  if (sections.basicData) {
    const ws = workbook.addWorksheet('البيانات الأساسية', {
      views: [{ rightToLeft: true }],
    });
    ws.columns = [
      { header: 'البند', key: 'field', width: 26 },
      { header: 'البيان', key: 'value', width: 48 },
    ];
    styleHeader(ws.getRow(1));
    ws.addRows([
      { field: 'اسم الحالة', value: caseFile.name },
      { field: 'كود الحالة', value: caseFile.caseCode || caseFile.id },
      { field: 'حالة الملف', value: `${caseFile.status} (${caseFile.draftState === 'draft' ? 'مسودة' : 'نهائي'})` },
      { field: 'تاريخ الميلاد', value: caseFile.birthDate || '-' },
      { field: 'السن المحسوب تلقائياً', value: ageObj ? ageObj.label : '-' },
      { field: 'الرقم القومي', value: caseFile.nationalId || '-' },
      { field: 'الفرع / المركز', value: branchMeta.centerName || caseFile.centerId },
      { field: 'مدير المركز', value: branchMeta.managerName || caseFile.managerName || '-' },
      { field: 'التشخيص', value: caseFile.diagnosis || '-' },
      { field: 'المدينة والمحافظة', value: `${caseFile.city || '-'} / ${caseFile.governorate || 'البحيرة'}` },
      { field: 'العنوان', value: caseFile.address || '-' },
      { field: 'الهاتف / واتساب', value: `${caseFile.phone || '-'} / ${caseFile.whatsapp || '-'}` },
      { field: 'المدرسة / الحضانة', value: caseFile.school || '-' },
      { field: 'ولي الأمر', value: caseFile.guardianName || '-' },
    ]);
  }

  if (sections.services) {
    const ws = workbook.addWorksheet('الخدمات والجدول', {
      views: [{ rightToLeft: true }],
    });
    ws.columns = [
      { header: 'م', key: 'idx', width: 6 },
      { header: 'الخدمة / التخصص', key: 'serviceName', width: 26 },
      { header: 'الأخصائي', key: 'specialistName', width: 26 },
      { header: 'أسبوعياً', key: 'perWeek', width: 12 },
      { header: 'المنجز / المخطط', key: 'progress', width: 16 },
      { header: 'اليوم', key: 'day', width: 14 },
      { header: 'من', key: 'start', width: 12 },
      { header: 'إلى', key: 'end', width: 12 },
    ];
    styleHeader(ws.getRow(1));
    services.forEach((srv, idx) => {
      ws.addRow({
        idx: idx + 1,
        serviceName: srv.serviceName,
        specialistName: srv.specialistName,
        perWeek: srv.sessionsPerWeek,
        progress: `${srv.completedSessions} / ${srv.totalPlannedSessions}`,
        day: srv.dayOfWeek,
        start: srv.startTime,
        end: srv.endTime,
      });
    });
  }

  if (sections.attendance) {
    const ws = workbook.addWorksheet('حضور الجلسات', {
      views: [{ rightToLeft: true }],
    });
    ws.columns = [
      { header: 'م', key: 'idx', width: 6 },
      { header: 'التاريخ', key: 'date', width: 14 },
      { header: 'الوقت', key: 'time', width: 14 },
      { header: 'الخدمة', key: 'service', width: 22 },
      { header: 'الأخصائي', key: 'spec', width: 24 },
      { header: 'الحالة', key: 'status', width: 14 },
      { header: 'الطريقة', key: 'method', width: 14 },
      { header: 'ملاحظات', key: 'notes', width: 30 },
    ];
    styleHeader(ws.getRow(1));
    sessions.forEach((cs, idx) => {
      ws.addRow({
        idx: idx + 1,
        date: cs.date,
        time: cs.time,
        service: cs.serviceName,
        spec: cs.specialistName,
        status: cs.attendanceStatus,
        method: cs.method,
        notes: cs.notes || '',
      });
    });
  }

  if (sections.assessment && assessments.length > 0) {
    const ws = workbook.addWorksheet('التقييم الشامل', {
      views: [{ rightToLeft: true }],
    });
    ws.columns = [
      { header: 'تاريخ التقييم', key: 'date', width: 14 },
      { header: 'المجال', key: 'domain', width: 32 },
      { header: 'الدرجة', key: 'score', width: 14 },
      { header: 'المستوى', key: 'level', width: 16 },
      { header: 'ملاحظات', key: 'notes', width: 34 },
    ];
    styleHeader(ws.getRow(1));
    const latest = assessments[0];
    latest.domainScores.forEach((ds) => {
      ws.addRow({
        date: latest.assessmentDate,
        domain: ds.domain,
        score: `${ds.score}/${ds.maxScore}`,
        level: ds.level,
        notes: ds.notes,
      });
    });
  }

  if (sections.plan && plan) {
    const ws = workbook.addWorksheet('الخطة والنتائج', {
      views: [{ rightToLeft: true }],
    });
    ws.columns = [
      { header: 'المجال', key: 'domain', width: 26 },
      { header: 'الهدف التأهيلي', key: 'goal', width: 36 },
      { header: 'تاريخ مستهدف', key: 'target', width: 14 },
      { header: 'النسبة %', key: 'pct', width: 12 },
      { header: 'الحالة', key: 'status', width: 18 },
      { header: 'نتيجة الاختبار', key: 'note', width: 28 },
    ];
    styleHeader(ws.getRow(1));
    plan.goals.forEach((g) => {
      ws.addRow({
        domain: g.domain,
        goal: g.goalTitle,
        target: g.targetDate,
        pct: g.progressPercent,
        status: g.resultStatus,
        note: g.testResultNote || '',
      });
    });
  }

  if (sections.reserved && plan) {
    const ws = workbook.addWorksheet('الاحتياطي والمقترحات', {
      views: [{ rightToLeft: true }],
    });
    ws.columns = [
      { header: 'اسم الحقل', key: 'label', width: 28 },
      { header: 'القيمة', key: 'value', width: 42 },
    ];
    styleHeader(ws.getRow(1));
    plan.reservedTabFields.forEach((f) => {
      ws.addRow({ label: f.label, value: f.value });
    });
    if (plan.reservedSuggestions) {
      ws.addRow({ label: 'مقترحات مستقبلية', value: plan.reservedSuggestions });
    }
  }

  if (workbook.worksheets.length === 0) {
    const ws = workbook.addWorksheet('ملخص', { views: [{ rightToLeft: true }] });
    ws.addRow(['الحالة', caseFile.name]);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const slug = safeFileSlug(caseFile.name);
  triggerBlobDownload(blob, `ملف_حالة_${slug}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportCaseToImagePng(
  bundle: CaseBundleExportPayload,
  sections: CaseExportSectionsSelection,
  centers: Center[]
): Promise<void> {
  const { caseFile, services, sessions, assessments, plan } = bundle;
  const branchMeta = autofillBranchMetadata(caseFile.centerId, centers);
  const ageObj = calculateDetailedCaseAge(caseFile.birthDate);

  const lines: { heading?: boolean; text: string }[] = [];
  if (sections.basicData) {
    lines.push({ heading: true, text: '1. البيانات الأساسية للحالة' });
    lines.push({ text: `الاسم: ${caseFile.name} | الحالة: ${caseFile.status} | الكود: ${caseFile.caseCode || caseFile.id}` });
    lines.push({ text: `تاريخ الميلاد: ${caseFile.birthDate || '-'} (${ageObj?.label || '-'}) | التشخيص: ${caseFile.diagnosis || '-'}` });
    lines.push({ text: `الفرع: ${branchMeta.centerName || caseFile.centerId} | الهاتف: ${caseFile.phone || '-'} | المدرسة: ${caseFile.school || '-'}` });
  }
  if (sections.services) {
    lines.push({ heading: true, text: `2. الخدمات والجدول (${services.length} خدمات)` });
    services.slice(0, 6).forEach((s) => {
      lines.push({
        text: `• ${s.serviceName} — أ/ ${s.specialistName} (${s.dayOfWeek} ${s.startTime}-${s.endTime}) [${s.completedSessions}/${s.totalPlannedSessions}]`,
      });
    });
  }
  if (sections.attendance) {
    const doneCount = sessions.filter((x) => x.attendanceStatus === 'تم جلسة').length;
    lines.push({ heading: true, text: `3. الحضور والانصراف (${sessions.length} سجل / ${doneCount} تم جلسة)` });
    sessions.slice(0, 5).forEach((cs) => {
      lines.push({ text: `• ${cs.date} (${cs.time}) — ${cs.serviceName} [${cs.attendanceStatus}]` });
    });
  }
  if (sections.assessment && assessments.length > 0) {
    const latest = assessments[0];
    lines.push({ heading: true, text: `4. ملخص التقييم (${latest.assessmentDate})` });
    lines.push({ text: `الخدمات الموصى بها: ${latest.recommendedServices.join('، ') || '-'}` });
  }
  if (sections.plan && plan) {
    lines.push({ heading: true, text: `5. الخطة والنتائج: ${plan.planTitle}` });
    plan.goals.slice(0, 4).forEach((g) => {
      lines.push({ text: `• ${g.goalTitle} — ${g.progressPercent}% (${g.resultStatus})` });
    });
  }
  if (sections.reserved && plan?.reservedSuggestions) {
    lines.push({ heading: true, text: '6. ملاحظات ومقترحات إضافية' });
    lines.push({ text: plan.reservedSuggestions.slice(0, 120) });
  }

  const width = 1200;
  const lineHeight = 36;
  const height = Math.max(460, 190 + lines.length * lineHeight + 60);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0F1E3A';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#18294A';
  ctx.fillRect(28, 28, width - 56, height - 56);
  ctx.strokeStyle = '#E9B44C';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#E9B44C';
  ctx.font = 'bold 28px Cairo, Arial, sans-serif';
  ctx.fillText(`kadroooon - مراكز تأهيل البحيرة | بطاقة ملف الحالة`, width - 56, 82);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '18px Cairo, Arial, sans-serif';
  ctx.fillText(`تاريخ الإصدار: ${new Date().toISOString().slice(0, 10)}`, width - 56, 118);

  let y = 168;
  for (const item of lines) {
    if (item.heading) {
      ctx.fillStyle = '#E9B44C';
      ctx.font = 'bold 21px Cairo, Arial, sans-serif';
      y += 6;
    } else {
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '17px Cairo, Arial, sans-serif';
    }
    ctx.fillText(item.text.slice(0, 105), width - 56, y);
    y += lineHeight;
  }

  const dataUrl = canvas.toDataURL('image/png');
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const slug = safeFileSlug(caseFile.name);
  triggerBlobDownload(blob, `بطاقة_حالة_${slug}_${new Date().toISOString().slice(0, 10)}.png`);
}

export function printCaseSmartReport(
  bundle: CaseBundleExportPayload,
  sections: CaseExportSectionsSelection,
  centers: Center[]
): void {
  const html = buildCaseSectionsHtml(bundle, sections, centers);
  printFormattedHtmlReport(`ملف الحالة الذكي: ${escapeHtml(bundle.caseFile.name)}`, html);
}

export function parseImportedCaseJson(jsonText: string): {
  caseFile?: Partial<CaseFileRecord>;
  services?: Partial<CaseServiceRecord>[];
  sessions?: Partial<CaseSessionRecord>[];
  assessments?: Partial<CaseAssessmentRecord>[];
  plan?: Partial<CasePlanRecord>;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('فشل استيراد ملف الحالة: تنسيق ملف JSON غير صالح.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('تنسيق ملف JSON غير صالح.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.caseFile && typeof obj.caseFile === 'object') {
    return {
      caseFile: obj.caseFile as Partial<CaseFileRecord>,
      services: Array.isArray(obj.services) ? (obj.services as Partial<CaseServiceRecord>[]) : [],
      sessions: Array.isArray(obj.sessions) ? (obj.sessions as Partial<CaseSessionRecord>[]) : [],
      assessments: Array.isArray(obj.assessments) ? (obj.assessments as Partial<CaseAssessmentRecord>[]) : [],
      plan: obj.plan && typeof obj.plan === 'object' ? (obj.plan as Partial<CasePlanRecord>) : undefined,
    };
  }
  // Support flat single case object import
  if (typeof obj.name === 'string') {
    return { caseFile: obj as Partial<CaseFileRecord> };
  }
  throw new Error('لم يتم العثور على بيانات حالة صالحة داخل الملف.');
}

export async function prepareCaseAttachmentFromFile(params: {
  file: File;
  caseId: string;
  centerId: string;
  category: string;
  title: string;
  uploadedBy: string;
}): Promise<CaseAttachmentRecord> {
  const { file, caseId, centerId, category, title, uploadedBy } = params;

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المرفق.'));
    reader.readAsDataURL(file);
  });

  let finalDataUrl = rawDataUrl;
  if (file.type.startsWith('image/')) {
    finalDataUrl = await compressDataUrlImage(rawDataUrl, 500, 0.7);
  }

  const encSize = new TextEncoder().encode(finalDataUrl).length;
  if (encSize > 350 * 1024) {
    throw new Error(
      'حجم الملف كبير جداً للحفظ المباشر (الحد الأقصى 350 كيلوبايت للمستندات والصور المضغوطة).'
    );
  }

  return {
    id: `catt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    caseId,
    centerId,
    category: category || 'تقرير طبي',
    title: title.trim() || file.name,
    fileName: file.name.slice(0, 120),
    mimeType: file.type || 'application/octet-stream',
    dataUrl: finalDataUrl,
    sizeBytes: encSize,
    uploadedBy: uploadedBy || 'المستخدم',
    uploadedAt: new Date().toISOString(),
  };
}
