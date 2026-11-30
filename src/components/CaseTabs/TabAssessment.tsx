import React, { useState } from 'react';
import {
  CaseAssessmentDomainScore,
  CaseAssessmentRecord,
  CaseCustomFieldItem,
  CaseFileRecord,
  Staff,
  UserAccount,
} from '../../types';
import {
  ASSESSMENT_DOMAINS,
  generateSmartAssessmentRecommendations,
} from '../../utils/caseHelpers';
import { ClipboardCheck, Plus, Sparkles, Trash2, Wand2 } from 'lucide-react';

interface TabAssessmentProps {
  caseFile: CaseFileRecord;
  assessments: CaseAssessmentRecord[];
  staffList: Staff[];
  currentUser: UserAccount;
  readOnly?: boolean;
  onSaveAssessment: (assessment: CaseAssessmentRecord) => void;
  onApplyRecommendedServices?: (
    recommendedServices: string[],
    assignedSpecialists: Staff[]
  ) => void;
}

function getScoreLevelLabel(score: number): string {
  if (score >= 80) return 'جيد / متقدم';
  if (score >= 60) return 'متوسط (يحتاج متابعة)';
  if (score >= 40) return 'دون المتوسط (أولوية تأهيل)';
  return 'ضعيف (تدخل مكثف)';
}

export const TabAssessment: React.FC<TabAssessmentProps> = ({
  caseFile,
  assessments,
  staffList,
  currentUser,
  readOnly = false,
  onSaveAssessment,
  onApplyRecommendedServices,
}) => {
  const latest = assessments[0];

  const [assessmentDate, setAssessmentDate] = useState(
    latest?.assessmentDate || new Date().toISOString().slice(0, 10)
  );
  const [assessorName, setAssessorName] = useState(
    latest?.assessorName || currentUser.name
  );
  const [isInitialIntake, setIsInitialIntake] = useState(
    latest ? latest.isInitialIntake : assessments.length === 0
  );
  const [domainScores, setDomainScores] = useState<CaseAssessmentDomainScore[]>(() =>
    latest?.domainScores && latest.domainScores.length > 0
      ? latest.domainScores
      : ASSESSMENT_DOMAINS.map((domain) => ({
          domain,
          score: 55,
          maxScore: 100,
          level: getScoreLevelLabel(55),
          notes: '',
        }))
  );
  const [recommendations, setRecommendations] = useState(latest?.recommendations || '');
  const [recommendedServices, setRecommendedServices] = useState<string[]>(
    latest?.recommendedServices || []
  );
  const [assignedSpecialistIds, setAssignedSpecialistIds] = useState<number[]>(
    latest?.assignedSpecialistIds || []
  );
  const [assignedSpecialistNames, setAssignedSpecialistNames] = useState<string[]>(
    latest?.assignedSpecialistNames || []
  );
  const [customFields, setCustomFields] = useState<CaseCustomFieldItem[]>(
    latest?.customFields || []
  );
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldValue, setNewFieldValue] = useState('');

  const handleDomainScoreChange = (idx: number, rawScore: number) => {
    const score = Math.max(0, Math.min(100, Number(rawScore) || 0));
    setDomainScores((prev) =>
      prev.map((d, i) =>
        i === idx ? { ...d, score, level: getScoreLevelLabel(score) } : d
      )
    );
  };

  const handleGenerateSmartAnalysis = () => {
    const result = generateSmartAssessmentRecommendations({
      domainScores,
      diagnosis: caseFile.diagnosis,
      staffList,
      centerId: caseFile.centerId,
    });
    setRecommendations(result.recommendationsText);
    setRecommendedServices(result.recommendedServices);
    setAssignedSpecialistIds(result.matchedSpecialists.map((s) => s.id));
    setAssignedSpecialistNames(result.matchedSpecialists.map((s) => s.name));
  };

  const handleAddCustomField = () => {
    if (!newFieldLabel.trim()) return;
    setCustomFields((prev) => [
      ...prev,
      {
        id: `cf_${Date.now()}_${prev.length}`,
        label: newFieldLabel.trim(),
        value: newFieldValue.trim(),
        fieldType: 'text',
      },
    ]);
    setNewFieldLabel('');
    setNewFieldValue('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const record: CaseAssessmentRecord = {
      id: `cass_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      caseId: caseFile.id,
      centerId: caseFile.centerId,
      assessmentDate,
      assessorName: assessorName.trim() || currentUser.name,
      isInitialIntake,
      domainScores,
      recommendations: recommendations.trim(),
      recommendedServices,
      assignedSpecialistIds,
      assignedSpecialistNames,
      customFields,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    onSaveAssessment(record);
  };

  return (
    <div className="space-y-4 text-xs">
      <form onSubmit={handleSave} className="space-y-4">
        <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="font-bold text-theme-secondary block mb-1">تاريخ التقييم:</label>
            <input
              type="date"
              disabled={readOnly}
              value={assessmentDate}
              onChange={(e) => setAssessmentDate(e.target.value)}
              className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono disabled:opacity-60"
            />
          </div>
          <div>
            <label className="font-bold text-theme-secondary block mb-1">اسم أخصائي التقييم:</label>
            <input
              type="text"
              disabled={readOnly}
              value={assessorName}
              onChange={(e) => setAssessorName(e.target.value)}
              className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold disabled:opacity-60"
            />
          </div>
          <div className="flex items-end">
            <label className="w-full flex items-center gap-2 p-2.5 rounded-xl bg-theme-card border border-theme-main cursor-pointer font-bold">
              <input
                type="checkbox"
                disabled={readOnly}
                checked={isInitialIntake}
                onChange={(e) => setIsInitialIntake(e.target.checked)}
                className="accent-[#E9B44C] w-4 h-4"
              />
              <span>استمارة تقييم أول حضور (شامل)</span>
            </label>
          </div>
        </div>

        {/* 5 Core Clinical Domains */}
        <div className="space-y-2.5">
          <h4 className="font-black text-theme-accent flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4" />
            <span>محاور التقييم الشامل (تخاطب / مهارات / تعديل سلوك / تكامل حسي / تواصل)</span>
          </h4>
          {domainScores.map((ds, idx) => (
            <div
              key={ds.domain}
              className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-theme-primary">{ds.domain}</strong>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-theme-accent-light text-theme-accent font-black text-[11px]">
                    {ds.level}
                  </span>
                  <span className="font-mono font-black text-theme-primary tabular-nums">
                    {ds.score}%
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <input
                  type="range"
                  min={0}
                  max={100}
                  disabled={readOnly}
                  value={ds.score}
                  onChange={(e) => handleDomainScoreChange(idx, Number(e.target.value))}
                  className="accent-[#E9B44C] cursor-pointer"
                />
                <input
                  type="text"
                  disabled={readOnly}
                  value={ds.notes}
                  onChange={(e) =>
                    setDomainScores((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, notes: e.target.value } : item
                      )
                    )
                  }
                  placeholder="ملاحظات التقييم ونقاط القوة والضعف..."
                  className="sm:col-span-2 bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl disabled:opacity-60"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Smart Auto-Recommendations */}
        <div className="p-4 rounded-2xl bg-theme-sub border border-theme-accent/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-black text-theme-accent flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>التوصيات الذكية وتحديد الخدمات والأخصائيين</span>
            </h4>
            {!readOnly && (
              <button
                type="button"
                onClick={handleGenerateSmartAnalysis}
                className="px-3.5 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast font-black flex items-center gap-1.5 cursor-pointer shadow"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>توليد التوصيات والأخصائيين تلقائياً</span>
              </button>
            )}
          </div>

          <textarea
            rows={4}
            disabled={readOnly}
            value={recommendations}
            onChange={(e) => setRecommendations(e.target.value)}
            placeholder="اضغط على زر التوليد الذكي أو اكتب التوصيات التأهيلية..."
            className="w-full bg-theme-card border border-theme-main text-theme-primary p-3 rounded-xl leading-relaxed disabled:opacity-60"
          />

          {(recommendedServices.length > 0 || assignedSpecialistNames.length > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-theme-card border border-theme-main">
              <div className="space-y-1">
                <div className="font-bold text-theme-primary">
                  الخدمات المقترحة:{' '}
                  <span className="text-theme-accent">
                    {recommendedServices.join(' • ') || '-'}
                  </span>
                </div>
                <div className="text-[11px] text-theme-secondary">
                  الأخصائيون المرشحون:{' '}
                  <span className="font-bold text-emerald-300">
                    {assignedSpecialistNames.join('، ') || '-'}
                  </span>
                </div>
              </div>
              {!readOnly && onApplyRecommendedServices && recommendedServices.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const matched = staffList.filter((s) =>
                      assignedSpecialistIds.includes(s.id)
                    );
                    onApplyRecommendedServices(recommendedServices, matched);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] cursor-pointer"
                >
                  تطبيق الخدمات المرشحة على الجدول
                </button>
              )}
            </div>
          )}
        </div>

        {/* Dynamic Custom Fields Builder */}
        <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-2.5">
          <h4 className="font-black text-theme-primary">حقول تقييم إضافية (قابلة للإضافة والتخصيص)</h4>
          {!readOnly && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                placeholder="اسم البند (مثال: اختبار جيليام / كارز)"
                className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
              />
              <input
                type="text"
                value={newFieldValue}
                onChange={(e) => setNewFieldValue(e.target.value)}
                placeholder="النتيجة / القيمة..."
                className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
              />
              <button
                type="button"
                onClick={handleAddCustomField}
                className="px-3 py-2 rounded-xl bg-theme-card border border-theme-accent/40 text-theme-accent font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة حقل تقييم</span>
              </button>
            </div>
          )}

          {customFields.length > 0 && (
            <div className="space-y-1.5">
              {customFields.map((cf) => (
                <div
                  key={cf.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-theme-card border border-theme-main"
                >
                  <div>
                    <strong className="text-theme-accent">{cf.label}:</strong>{' '}
                    <span className="text-theme-primary">{cf.value || '-'}</span>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() =>
                        setCustomFields((prev) => prev.filter((item) => item.id !== cf.id))
                      }
                      className="p-1 text-rose-400 hover:bg-rose-500/15 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {!readOnly && (
          <button
            type="submit"
            className="liquid-btn w-full sm:w-auto px-5 py-2.5 rounded-xl bg-theme-accent text-theme-accent-contrast font-black cursor-pointer"
          >
            حفظ استمارة التقييم الشاملة
          </button>
        )}
      </form>

      {/* Assessment History */}
      {assessments.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-main space-y-2">
          <h4 className="font-black text-theme-secondary">
            سجل التقييمات المحفوظة ({assessments.length})
          </h4>
          <div className="space-y-1.5">
            {assessments.map((a) => (
              <div
                key={a.id}
                className="p-2.5 rounded-xl bg-theme-card border border-theme-main flex flex-wrap justify-between gap-2"
              >
                <div>
                  <strong className="text-theme-primary">
                    {a.isInitialIntake ? 'تقييم أولي شامل' : 'تقييم متابعة'} — {a.assessmentDate}
                  </strong>
                  <span className="block text-[11px] text-theme-muted">
                    بواسطة: {a.assessorName} • الخدمات: {a.recommendedServices.join('، ') || '-'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
