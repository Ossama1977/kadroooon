import React, { useState } from 'react';
import { WorkRules, UserAccount } from '../types';
import { Sliders, Save, Compass } from 'lucide-react';

interface RulesTabProps {
  rules: WorkRules;
  currentUser: UserAccount;
  onSaveRules: (updated: WorkRules) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const RulesTab: React.FC<RulesTabProps> = ({
  rules,
  currentUser,
  onSaveRules,
  onShowToast,
}) => {
  const [shiftStartHour, setShiftStartHour] = useState(rules.shiftStartHour || 9);
  const [shiftStartMinute, setShiftStartMinute] = useState(rules.shiftStartMinute || 0);
  const [shiftEndHour, setShiftEndHour] = useState(rules.shiftEndHour || 15);
  const [monthStartDay, setMonthStartDay] = useState(rules.monthStartDay || 1);
  const [graceMinutes, setGraceMinutes] = useState(rules.graceMinutes || 15);
  const [gpsRadiusMeters, setGpsRadiusMeters] = useState(rules.gpsRadiusMeters || 200);
  const [penalties, setPenalties] = useState(rules.penalties || '');

  const canEdit = currentUser.role === 'admin' || currentUser.role === 'manager';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveRules({
      shiftStartHour: Number(shiftStartHour),
      shiftStartMinute: Number(shiftStartMinute),
      shiftEndHour: Number(shiftEndHour),
      monthStartDay: Number(monthStartDay),
      graceMinutes: Number(graceMinutes),
      gpsRadiusMeters: Number(gpsRadiusMeters) || 200,
      penalties: penalties.trim(),
    });
    onShowToast('تم حفظ قواعد الدوام والـ GPS والجزاءات بنجاح!', 'success');
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="bg-[#0F1E3A] border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E9B44C]/15 text-[#E9B44C] text-xs font-bold mb-2 border border-[#E9B44C]/30">
            <Sliders className="w-3.5 h-3.5" />
            <span>لوائح العمل وإعدادات الـ GPS</span>
          </div>
          <h2 className="text-xl md:text-2xl font-black text-white">
            قواعد بداية الشهر، مواعيد الدوام ونطاق الـ 200م
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            يتم التحقق من الحضور وتطبيق الخصومات وفق الإعدادات المعتمدة هنا
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-slate-300 font-bold block mb-1">
                بداية شهر العمل (اليوم من الشهر):
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={monthStartDay}
                onChange={(e) => setMonthStartDay(Number(e.target.value))}
                disabled={!canEdit}
                className="w-full bg-[#0A1020] border border-slate-700 text-white p-2.5 rounded-xl font-bold"
              />
            </div>

            <div>
              <label className="text-slate-300 font-bold block mb-1">
                مهلة السماح للتأخير (دقائق):
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={graceMinutes}
                onChange={(e) => setGraceMinutes(Number(e.target.value))}
                disabled={!canEdit}
                className="w-full bg-[#0A1020] border border-slate-700 text-white p-2.5 rounded-xl font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-slate-300 font-bold block mb-1">
                ساعة بداية الدوام الرسمي:
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={shiftStartHour}
                  onChange={(e) => setShiftStartHour(Number(e.target.value))}
                  disabled={!canEdit}
                  className="w-full bg-[#0A1020] border border-slate-700 text-white p-2.5 rounded-xl font-bold"
                />
                <span className="self-center font-bold text-slate-400">:</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={shiftStartMinute}
                  onChange={(e) => setShiftStartMinute(Number(e.target.value))}
                  disabled={!canEdit}
                  className="w-full bg-[#0A1020] border border-slate-700 text-white p-2.5 rounded-xl font-bold"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-300 font-bold block mb-1">
                نطاق مسافة GPS المعتمد (متر):
              </label>
              <input
                type="number"
                value={gpsRadiusMeters}
                onChange={(e) => setGpsRadiusMeters(Number(e.target.value))}
                disabled={!canEdit}
                className="w-full bg-[#0A1020] border border-slate-700 text-white p-2.5 rounded-xl font-bold"
              />
              <span className="text-[10px] text-slate-400 block mt-1">
                محدد افتراضياً بـ 200 متر لمراكز البحيرة الـ 5
              </span>
            </div>
          </div>

          <div>
            <label className="text-slate-300 font-bold block mb-1">
              قاعدة الخصومات والجزاءات المعتمدة:
            </label>
            <textarea
              rows={4}
              value={penalties}
              onChange={(e) => setPenalties(e.target.value)}
              disabled={!canEdit}
              className="w-full bg-[#0A1020] border border-slate-700 text-white p-3 rounded-xl font-mono text-xs leading-relaxed"
            />
          </div>

          {canEdit && (
            <button
              type="submit"
              className="w-full bg-[#E9B44C] hover:bg-[#d89f35] text-[#0A1020] font-black py-3 px-4 rounded-xl transition shadow-lg shadow-[#E9B44C]/25 flex items-center justify-center gap-2 cursor-pointer active:scale-95"
            >
              <Save className="w-4 h-4" />
              <span>حفظ وتطبيق القواعد فوراً</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
