import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { Center, QrShiftType, QrSessionRecord } from '../types';
import { RefreshCw, Maximize2, Minimize2, Printer, ShieldCheck, Sun, Moon, AlertTriangle, Clock } from 'lucide-react';
import { generateDynamicQrPayload } from '../utils/geo';

interface QrCodeTabProps {
  centers: Center[];
  initialCenterId?: string;
  lockCenterId?: string;
  onSaveQrSession?: (session: QrSessionRecord) => void;
}

export const QrCodeTab: React.FC<QrCodeTabProps> = ({
  centers,
  initialCenterId,
  lockCenterId,
  onSaveQrSession,
}) => {
  const [selectedCenterId, setSelectedCenterId] = useState<string>(
    lockCenterId || initialCenterId || centers[0]?.id || 'ABADEYA-005'
  );
  const [shiftType, setShiftType] = useState<QrShiftType>('morning');
  const [startTime, setStartTime] = useState<string>('08:00');
  const [endTime, setEndTime] = useState<string>('14:00');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [slotTick, setSlotTick] = useState<number>(() => Math.floor(Date.now() / 30000));
  const [countdown, setCountdown] = useState<number>(() => 30 - (Math.floor(Date.now() / 1000) % 30));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const effectiveCenterId = lockCenterId || selectedCenterId;

  const shiftWindowMinutes =
    shiftType === 'emergency' ? 60 : 360;

  const { payload, expiresAt } = generateDynamicQrPayload(
    effectiveCenterId,
    shiftType,
    shiftWindowMinutes
  );

  // Save QR session record to Firebase / state on shift or center change
  useEffect(() => {
    if (onSaveQrSession) {
      const now = new Date();
      const expiryDate = new Date(expiresAt * 1000);
      onSaveQrSession({
        id: `QR_${effectiveCenterId}_${shiftType}_${slotTick}`,
        centerId: effectiveCenterId,
        shiftType,
        token: payload,
        validFrom: `${now.toISOString().slice(0, 10)} ${startTime}`,
        validUntil: `${expiryDate.toISOString().slice(0, 10)} ${endTime}`,
        isActive: true,
        createdAt: now.toISOString(),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveCenterId, shiftType, slotTick]);

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(
        canvasRef.current,
        payload,
        {
          width: isFullscreen ? 360 : 260,
          margin: 2,
          color: {
            dark: '#0A1020',
            light: '#ffffff',
          },
        },
        (error) => {
          if (error) console.error(error);
        }
      );
    }
  }, [payload, isFullscreen]);

  // Synchronized 30-second countdown tick
  useEffect(() => {
    const interval = setInterval(() => {
      const sec = Math.floor(Date.now() / 1000);
      const rem = 30 - (sec % 30);
      setCountdown(rem);
      const currentSlot = Math.floor(sec / 30);
      setSlotTick((prev) => (prev !== currentSlot ? currentSlot : prev));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleManualRefresh = () => {
    setSlotTick(Math.floor(Date.now() / 30000) + Math.floor(Math.random() * 1));
    setCountdown(30 - (Math.floor(Date.now() / 1000) % 30));
  };

  const handleSelectShiftType = (type: QrShiftType) => {
    setShiftType(type);
    if (type === 'morning') {
      setStartTime('08:00');
      setEndTime('14:00');
    } else if (type === 'evening') {
      setStartTime('14:00');
      setEndTime('20:00');
    } else {
      const now = new Date();
      const later = new Date(now.getTime() + 60 * 60 * 1000);
      setStartTime(now.toTimeString().slice(0, 5));
      setEndTime(later.toTimeString().slice(0, 5));
    }
    handleManualRefresh();
  };

  const selectedCenter = centers.find((c) => c.id === effectiveCenterId) || centers[0];

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div
        className={`bg-theme-card border border-theme-main rounded-3xl p-6 shadow-2xl transition-all ${
          isFullscreen
            ? 'fixed inset-0 z-50 rounded-none bg-[#0A1020] flex flex-col items-center justify-center p-8'
            : ''
        }`}
      >
        <div className="text-center space-y-2 mb-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-theme-accent-light text-theme-accent border border-theme-accent/30 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>نظام الباركود الذكي المتغير كل 30 ثانية (مانع لقطة الشاشة)</span>
          </div>
          <h2 className="text-2xl font-black text-theme-primary">
            باركود الحضور المباشر (QR Code)
          </h2>
          <p className="text-xs text-theme-secondary">
            امسح الباركود بكاميرا الهاتف من شاشة المركز — يتغير تلقائياً كل 30 ثانية وينتهي بنهاية الفترة
          </p>
        </div>

        {/* Shift QR Type Selector: Morning / Evening / Emergency */}
        <div className="grid grid-cols-3 gap-2 mb-4 no-print text-xs font-black">
          <button
            type="button"
            onClick={() => handleSelectShiftType('morning')}
            className={`liquid-btn p-2.5 rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer transition ${
              shiftType === 'morning'
                ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow'
                : 'bg-theme-sub text-theme-secondary border-theme-main hover:border-theme-accent/40'
            }`}
          >
            <Sun className="w-4 h-4" />
            <span>كود الصباح</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectShiftType('evening')}
            className={`liquid-btn p-2.5 rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer transition ${
              shiftType === 'evening'
                ? 'bg-theme-accent text-theme-accent-contrast border-theme-accent shadow'
                : 'bg-theme-sub text-theme-secondary border-theme-main hover:border-theme-accent/40'
            }`}
          >
            <Moon className="w-4 h-4" />
            <span>كود المساء</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectShiftType('emergency')}
            className={`p-2.5 rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer transition ${
              shiftType === 'emergency'
                ? 'bg-rose-500 text-white border-rose-500 shadow'
                : 'bg-theme-sub text-theme-secondary border-theme-main hover:border-rose-500/40'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>كود الطوارئ</span>
          </button>
        </div>

        {/* Validity Window (Start & End Time) */}
        <div className="grid grid-cols-2 gap-2 mb-4 bg-theme-sub p-3 rounded-2xl border border-theme-main text-xs no-print">
          <div>
            <label className="text-[11px] font-bold text-theme-secondary flex items-center gap-1 mb-1">
              <Clock className="w-3 h-3 text-theme-accent" />
              <span>وقت البداية:</span>
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full bg-theme-card text-theme-primary font-mono font-bold p-2 rounded-xl border border-theme-main"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-theme-secondary flex items-center gap-1 mb-1">
              <Clock className="w-3 h-3 text-rose-400" />
              <span>وقت الانتهاء التلقائي:</span>
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full bg-theme-card text-theme-primary font-mono font-bold p-2 rounded-xl border border-theme-main"
            />
          </div>
        </div>

        {/* Center Selector and Controls */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-theme-sub p-3.5 rounded-2xl border border-theme-main mb-6 w-full no-print">
          <div className="w-full sm:w-auto flex-1">
            <label className="text-[11px] font-bold text-theme-secondary block mb-1">
              اختر مركز التأهيل / الفرع:
            </label>
            <select
              value={effectiveCenterId}
              disabled={Boolean(lockCenterId)}
              onChange={(e) => {
                setSelectedCenterId(e.target.value);
                handleManualRefresh();
              }}
              className="w-full bg-theme-card text-theme-primary font-bold text-xs p-2.5 rounded-xl border border-theme-main focus:outline-none focus:border-theme-accent disabled:opacity-75"
            >
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city}) - GPS: {c.lat.toFixed(3)}, {c.lng.toFixed(3)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              onClick={handleManualRefresh}
              className="p-2.5 bg-theme-card hover:opacity-85 text-theme-accent border border-theme-main rounded-xl transition text-xs flex items-center gap-1.5 font-bold cursor-pointer"
              title="تحديث الرمز الآن"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>تحديث ({countdown}ث)</span>
            </button>

            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="liquid-btn p-2.5 bg-theme-accent hover:opacity-90 text-theme-accent-contrast rounded-xl transition text-xs flex items-center gap-1.5 font-black shadow cursor-pointer"
              title="عرض الشاشة الكاملة"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{isFullscreen ? 'تصغير' : 'ملء الشاشة'}</span>
            </button>

            <button
              onClick={() => window.print()}
              className="p-2.5 bg-theme-card hover:opacity-85 text-theme-primary border border-theme-main rounded-xl transition text-xs flex items-center gap-1.5 cursor-pointer"
              title="طباعة لافتة الباركود"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">طباعة</span>
            </button>
          </div>
        </div>

        {/* QR Code Presentation Box */}
        <div className="bg-white p-6 rounded-3xl shadow-2xl flex flex-col items-center justify-center text-center max-w-sm mx-auto border-4 border-[#E9B44C]">
          <div className="border-b border-slate-200 pb-3 mb-4 w-full">
            <div className="flex items-center justify-between text-[10px] font-black text-[#0F1E3A] mb-1">
              <span className="text-[#D97706]">SANAD PRO SYSTEM</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                {shiftType === 'morning'
                  ? 'شيفت صباحي'
                  : shiftType === 'evening'
                  ? 'شيفت مسائي'
                  : 'باركود طوارئ'}
              </span>
            </div>
            <h3 className="text-lg font-black text-slate-900 mt-0.5">{selectedCenter?.name}</h3>
            <p className="text-[11px] text-slate-500 font-mono">
              صلاحية الفترة: {startTime} - {endTime} • GPS: {selectedCenter?.lat}, {selectedCenter?.lng}
            </p>
          </div>

          <div className="p-2 bg-slate-50 rounded-2xl border border-slate-200 shadow-inner">
            <canvas ref={canvasRef} className="rounded-xl" />
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 w-full text-slate-600 text-xs flex justify-between items-center font-bold">
            <span className="text-emerald-700 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>يتغير تلقائياً كل 30ث</span>
            </span>
            <span className="text-slate-500 font-mono text-[11px]">
              يتجدد بعد: <strong className="text-slate-800 font-black">{countdown}ث</strong>
            </span>
          </div>
        </div>

        <p className="text-center text-theme-muted text-xs mt-6 leading-relaxed">
          * يتم تشفير وتجديد الباركود كل 30 ثانية تلقائياً؛ ولا يقبل النظام أي باركود قديم أو صورة أو سكرين شوت.
        </p>
      </div>
    </div>
  );
};
