import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMsg: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMsg: error.message || 'خطأ غير متوقع' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#0A1020] text-white flex items-center justify-center p-4 font-sans"
        >
          <div className="max-w-md w-full bg-[#0F1E3A] border border-rose-500/40 rounded-3xl p-6 shadow-2xl space-y-4 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-black">حدث خطأ تقني مؤقت بالواجهة</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              لا تقلق، كافة بيانات المراكز والأخصائيين محفوظة بأمان محلياً وعلى السحابة.
            </p>
            <div className="text-[10px] font-mono bg-black/30 p-2 rounded-xl text-rose-300 break-all">
              {this.state.errorMsg}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full bg-[#E9B44C] text-[#0A1020] font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة تحميل النظام</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
