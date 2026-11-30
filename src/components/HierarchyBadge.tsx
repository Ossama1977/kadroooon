import React from 'react';
import { Crown, Briefcase, Stethoscope, Wrench, Shield } from 'lucide-react';

interface HierarchyBadgeProps {
  hierarchy: string;
  compact?: boolean;
}

export const HierarchyBadge: React.FC<HierarchyBadgeProps> = ({ hierarchy, compact = false }) => {
  const clean = hierarchy.trim();

  if (clean.includes('مشرف')) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-500/15 text-purple-400 border border-purple-500/30 whitespace-nowrap"
        title="الإدارة المركزية - مشرف عام"
      >
        <Crown className="w-3 h-3 text-purple-400 shrink-0" />
        <span>{compact ? 'مشرف' : 'مشرف عام'}</span>
      </span>
    );
  }

  if (clean.includes('مدير') || clean.includes('إدارة')) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30 whitespace-nowrap"
        title="مدير فني واداري بالمركز"
      >
        <Briefcase className="w-3 h-3 text-amber-400 shrink-0" />
        <span>{compact ? 'مدير' : clean || 'مدير المركز'}</span>
      </span>
    );
  }

  if (clean.includes('معاونة') || clean.includes('عامل') || clean.includes('مساند') || clean.includes('خدمات')) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-slate-500/15 text-slate-400 border border-slate-500/30 whitespace-nowrap"
        title="عامل مسانده / خدمات معاونة"
      >
        <Wrench className="w-3 h-3 text-slate-400 shrink-0" />
        <span>{compact ? 'مسانده' : clean || 'عامل مسانده'}</span>
      </span>
    );
  }

  // Specialist titles (اخصائي تخاطب, اخصائي تنمية مهارات, تكامل حسي, اخصائي نفسي)
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 whitespace-nowrap"
      title="أخصائي تأهيل وعلاج"
    >
      <Stethoscope className="w-3 h-3 text-emerald-400 shrink-0" />
      <span>{compact ? 'أخصائي' : clean || 'أخصائي تأهيل'}</span>
    </span>
  );
};
