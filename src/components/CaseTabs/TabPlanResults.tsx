import React, { useState } from 'react';
import {
  CaseCustomFieldItem,
  CaseFileRecord,
  CasePlanGoalItem,
  CasePlanRecord,
} from '../../types';
import { ASSESSMENT_DOMAINS, SMART_PLAN_TEMPLATES } from '../../utils/caseHelpers';
import { FileSpreadsheet, Plus, Sparkles, Target, Trash2 } from 'lucide-react';

interface TabPlanResultsProps {
  caseFile: CaseFileRecord;
  plan?: CasePlanRecord | null;
  readOnly?: boolean;
  onSavePlan: (plan: CasePlanRecord) => void;
}

export const TabPlanResults: React.FC<TabPlanResultsProps> = ({
  caseFile,
  plan,
  readOnly = false,
  onSavePlan,
}) => {
  const [planTitle, setPlanTitle] = useState(
    plan?.planTitle || `الخطة التأهيلية الفردية - ${caseFile.name}`
  );
  const [startDate, setStartDate] = useState(
    plan?.startDate || new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(plan?.endDate || '');
  const [objectivesSummary, setObjectivesSummary] = useState(plan?.objectivesSummary || '');
  const [goals, setGoals] = useState<CasePlanGoalItem[]>(plan?.goals || []);
  const [testResultsSummary, setTestResultsSummary] = useState(
    plan?.testResultsSummary || ''
  );
  const [smartFields, setSmartFields] = useState<CaseCustomFieldItem[]>(
    plan?.smartFields || []
  );

  // New Goal Draft
  const [goalDomain, setGoalDomain] = useState(ASSESSMENT_DOMAINS[0]);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTargetDate, setGoalTargetDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  // New Smart Helper Field Draft
  const [helperLabel, setHelperLabel] = useState('');
  const [helperValue, setHelperValue] = useState('');

  const handleApplyTemplate = (templateId: string) => {
    const tpl = SMART_PLAN_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setPlanTitle(tpl.planTitle);
    setObjectivesSummary(tpl.objectivesSummary);
    const nextGoals: CasePlanGoalItem[] = tpl.defaultGoals.map((g, idx) => ({
      id: `goal_${Date.now()}_${idx}`,
      domain: g.domain,
      goalTitle: g.goalTitle,
      targetDate: startDate,
      progressPercent: 0,
      resultStatus: 'قيد التنفيذ',
      testResultNote: '',
    }));
    setGoals((prev) => [...prev, ...nextGoals]);
  };

  const handleAddGoal = () => {
    if (!goalTitle.trim()) return;
    setGoals((prev) => [
      ...prev,
      {
        id: `goal_${Date.now()}`,
        domain: goalDomain,
        goalTitle: goalTitle.trim(),
        targetDate: goalTargetDate,
        progressPercent: 0,
        resultStatus: 'قيد التنفيذ',
        testResultNote: '',
      },
    ]);
    setGoalTitle('');
  };

  const handleAddHelperField = () => {
    if (!helperLabel.trim()) return;
    setSmartFields((prev) => [
      ...prev,
      {
        id: `sf_${Date.now()}`,
        label: helperLabel.trim(),
        value: helperValue.trim(),
        fieldType: 'text',
      },
    ]);
    setHelperLabel('');
    setHelperValue('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const nextPlan: CasePlanRecord = {
      id: plan?.id || `cpln_${caseFile.id}`,
      caseId: caseFile.id,
      centerId: caseFile.centerId,
      planTitle: planTitle.trim() || `خطة ${caseFile.name}`,
      startDate,
      endDate,
      objectivesSummary: objectivesSummary.trim(),
      goals,
      testResultsSummary: testResultsSummary.trim(),
      smartFields,
      reservedTabFields: plan?.reservedTabFields || [],
      reservedSuggestions: plan?.reservedSuggestions || '',
      createdAt: plan?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    onSavePlan(nextPlan);
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 text-xs">
      {/* Smart Plan Helper Templates */}
      {!readOnly && (
        <div className="p-3.5 rounded-2xl bg-theme-sub border border-theme-accent/40 space-y-2">
          <div className="font-black text-theme-accent flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            <span>قوالب مساعدة ذكية لكتابة الخطة التأهيلية بسرعة:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SMART_PLAN_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleApplyTemplate(tpl.id)}
                className="px-3 py-1.5 rounded-xl bg-theme-card border border-theme-main hover:border-theme-accent text-theme-primary font-bold cursor-pointer"
              >
                + {tpl.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Plan Header */}
      <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-3">
          <label className="font-bold text-theme-secondary block mb-1">عنوان الخطة التأهيلية:</label>
          <input
            type="text"
            disabled={readOnly}
            value={planTitle}
            onChange={(e) => setPlanTitle(e.target.value)}
            className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold disabled:opacity-60"
          />
        </div>
        <div>
          <label className="font-bold text-theme-secondary block mb-1">تاريخ البدء:</label>
          <input
            type="date"
            disabled={readOnly}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono disabled:opacity-60"
          />
        </div>
        <div>
          <label className="font-bold text-theme-secondary block mb-1">تاريخ المراجعة / الانتهاء:</label>
          <input
            type="date"
            disabled={readOnly}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-mono disabled:opacity-60"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="font-bold text-theme-secondary block mb-1">الأهداف العامة للخطة:</label>
          <textarea
            rows={2}
            disabled={readOnly}
            value={objectivesSummary}
            onChange={(e) => setObjectivesSummary(e.target.value)}
            placeholder="ملخص الأهداف قصيرة وبعيدة المدى..."
            className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl disabled:opacity-60"
          />
        </div>
      </div>

      {/* Plan Goals & Progress */}
      <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-3">
        <h4 className="font-black text-theme-primary flex items-center gap-1.5">
          <Target className="w-4 h-4 text-theme-accent" />
          <span>الأهداف الفردية ونسب التحقق ({goals.length})</span>
        </h4>

        {!readOnly && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <select
              value={goalDomain}
              onChange={(e) => setGoalDomain(e.target.value)}
              className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
            >
              {ASSESSMENT_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="اكتب الهدف التأهيلي..."
              className="sm:col-span-2 bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
            />
            <button
              type="button"
              onClick={handleAddGoal}
              className="px-3 py-2 rounded-xl bg-theme-accent text-theme-accent-contrast font-black flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة هدف</span>
            </button>
          </div>
        )}

        {goals.length > 0 && (
          <div className="space-y-2">
            {goals.map((g, idx) => (
              <div
                key={g.id}
                className="p-3 rounded-xl bg-theme-card border border-theme-main space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold text-theme-accent block">{g.domain}</span>
                    <strong className="text-theme-primary">{g.goalTitle}</strong>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => setGoals((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-rose-400 hover:bg-rose-500/15 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      disabled={readOnly}
                      value={g.progressPercent}
                      onChange={(e) =>
                        setGoals((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, progressPercent: Number(e.target.value) }
                              : item
                          )
                        )
                      }
                      className="flex-1 accent-[#E9B44C]"
                    />
                    <span className="font-mono font-black text-theme-accent tabular-nums">
                      {g.progressPercent}%
                    </span>
                  </div>
                  <select
                    disabled={readOnly}
                    value={g.resultStatus}
                    onChange={(e) =>
                      setGoals((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                resultStatus: e.target.value as CasePlanGoalItem['resultStatus'],
                              }
                            : item
                        )
                      )
                    }
                    className="bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl font-bold"
                  >
                    <option value="لم يبدأ">لم يبدأ</option>
                    <option value="قيد التنفيذ">قيد التنفيذ</option>
                    <option value="محقق جزئياً">محقق جزئياً</option>
                    <option value="محقق بالكامل">محقق بالكامل</option>
                  </select>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={g.testResultNote || ''}
                    onChange={(e) =>
                      setGoals((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, testResultNote: e.target.value } : item
                        )
                      )
                    }
                    placeholder="نتيجة الاختبار أو ملاحظة..."
                    className="bg-theme-sub border border-theme-main text-theme-primary p-2 rounded-xl"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Test Results Summary & Smart Helper Fields */}
      <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-3">
        <h4 className="font-black text-theme-primary flex items-center gap-1.5">
          <FileSpreadsheet className="w-4 h-4 text-theme-accent" />
          <span>نتائج الاختبارات والمقاييس وحقول كتابة الخطة الذكية</span>
        </h4>
        <textarea
          rows={3}
          disabled={readOnly}
          value={testResultsSummary}
          onChange={(e) => setTestResultsSummary(e.target.value)}
          placeholder="ملخص درجات اختبارات الذكاء (ستانفورد بينيه) أو اللغة (أبو حسيبة / PLS) أو فاينلاند..."
          className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl disabled:opacity-60"
        />

        {!readOnly && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={helperLabel}
              onChange={(e) => setHelperLabel(e.target.value)}
              placeholder="بند ذكي (مثال: درجة الذكاء الكلي IQ)"
              className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
            />
            <input
              type="text"
              value={helperValue}
              onChange={(e) => setHelperValue(e.target.value)}
              placeholder="النتيجة / القيمة..."
              className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl"
            />
            <button
              type="button"
              onClick={handleAddHelperField}
              className="px-3 py-2 rounded-xl bg-theme-card border border-theme-accent/40 text-theme-accent font-black cursor-pointer"
            >
              + إضافة حقل نتيجة اختبار
            </button>
          </div>
        )}

        {smartFields.length > 0 && (
          <div className="space-y-1.5">
            {smartFields.map((sf) => (
              <div
                key={sf.id}
                className="flex items-center justify-between p-2 rounded-xl bg-theme-card border border-theme-main"
              >
                <span>
                  <strong className="text-theme-accent">{sf.label}:</strong> {sf.value}
                </span>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() =>
                      setSmartFields((prev) => prev.filter((item) => item.id !== sf.id))
                    }
                    className="p-1 text-rose-400 cursor-pointer"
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
          حفظ الخطة التأهيلية ونتائج الاختبارات
        </button>
      )}
    </form>
  );
};
