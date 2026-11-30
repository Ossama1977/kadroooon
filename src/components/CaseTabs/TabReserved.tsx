import React, { useState } from 'react';
import { CaseCustomFieldItem, CaseFileRecord, CasePlanRecord } from '../../types';
import { Layers, Plus, Sparkles, Trash2 } from 'lucide-react';

interface TabReservedProps {
  caseFile: CaseFileRecord;
  plan?: CasePlanRecord | null;
  readOnly?: boolean;
  onSaveReservedData: (
    reservedFields: CaseCustomFieldItem[],
    reservedSuggestions: string
  ) => void;
}

export const TabReserved: React.FC<TabReservedProps> = ({
  caseFile,
  plan,
  readOnly = false,
  onSaveReservedData,
}) => {
  const [fields, setFields] = useState<CaseCustomFieldItem[]>(
    plan?.reservedTabFields || []
  );
  const [suggestions, setSuggestions] = useState(plan?.reservedSuggestions || '');
  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const [fieldType, setFieldType] = useState<CaseCustomFieldItem['fieldType']>('text');

  const handleAddField = () => {
    if (!label.trim()) return;
    const next = [
      ...fields,
      {
        id: `res_${Date.now()}_${fields.length}`,
        label: label.trim(),
        value: value.trim(),
        fieldType,
      },
    ];
    setFields(next);
    setLabel('');
    setValue('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveReservedData(fields, suggestions.trim());
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 text-xs">
      <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-2">
        <div className="flex items-center gap-2 text-theme-accent font-black text-sm">
          <Layers className="w-4 h-4" />
          <span>تبويب احتياطي مرن — الحقول الذكية والمقترحات المستقبلية ({caseFile.name})</span>
        </div>
        <p className="text-[11px] text-theme-secondary leading-relaxed">
          هذا التبويب مخصص لإضافة أي حقول ذكية مخصصة أو ملاحظات إضافية أو مقترحات تطويرية خاصة
          بالحالة دون المساس ببنية التبويبات الأساسية.
        </p>
      </div>

      {!readOnly && (
        <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-3">
          <h4 className="font-black text-theme-primary flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-theme-accent" />
            <span>إضافة حقل ذكي مخصص جديد</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="اسم الحقل الذكي..."
              className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
            />
            <select
              value={fieldType}
              onChange={(e) =>
                setFieldType(e.target.value as CaseCustomFieldItem['fieldType'])
              }
              className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl font-bold"
            >
              <option value="text">نص حر</option>
              <option value="number">قيمة رقمية</option>
              <option value="date">تاريخ</option>
            </select>
            <input
              type={fieldType === 'number' ? 'number' : fieldType === 'date' ? 'date' : 'text'}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="القيمة..."
              className="bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl"
            />
            <button
              type="button"
              onClick={handleAddField}
              className="px-3 py-2.5 rounded-xl bg-theme-accent text-theme-accent-contrast font-black flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة حقل</span>
            </button>
          </div>
        </div>
      )}

      {/* Custom Fields List */}
      <div className="space-y-2">
        {fields.length === 0 ? (
          <div className="p-5 rounded-2xl bg-theme-sub border border-theme-main text-center text-theme-muted">
            لا توجد حقول إضافية مضافة في التبويب الاحتياطي حالياً.
          </div>
        ) : (
          fields.map((f, idx) => (
            <div
              key={f.id}
              className="p-3 rounded-xl bg-theme-sub border border-theme-main flex items-center justify-between gap-2"
            >
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                <strong className="text-theme-accent">{f.label}</strong>
                <input
                  type={
                    f.fieldType === 'number'
                      ? 'number'
                      : f.fieldType === 'date'
                      ? 'date'
                      : 'text'
                  }
                  disabled={readOnly}
                  value={f.value}
                  onChange={(e) =>
                    setFields((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, value: e.target.value } : item
                      )
                    )
                  }
                  className="bg-theme-card border border-theme-main text-theme-primary p-2 rounded-xl disabled:opacity-60"
                />
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {/* Future Suggestions */}
      <div className="p-4 rounded-2xl bg-theme-sub border border-theme-main space-y-2">
        <label className="font-black text-theme-primary block">
          مقترحات مستقبلية ومتابعات مفتوحة للحالة:
        </label>
        <textarea
          rows={3}
          disabled={readOnly}
          value={suggestions}
          onChange={(e) => setSuggestions(e.target.value)}
          placeholder="أضف أي مقترحات مستقبلية للدمج المدرسي أو تعديل البرامج أو المتابعة المنزلية..."
          className="w-full bg-theme-card border border-theme-main text-theme-primary p-2.5 rounded-xl disabled:opacity-60"
        />
      </div>

      {!readOnly && (
        <button
          type="submit"
          className="liquid-btn w-full sm:w-auto px-5 py-2.5 rounded-xl bg-theme-accent text-theme-accent-contrast font-black cursor-pointer"
        >
          حفظ الحقول الذكية والمقترحات
        </button>
      )}
    </form>
  );
};
