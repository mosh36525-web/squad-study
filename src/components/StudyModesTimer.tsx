'use client';

import React, { useEffect, useMemo, useState } from 'react';

export type StudyMode = 'deep-focus' | 'cram' | 'revise' | 'study-together';
export type TimerKind = 'analog-clock' | 'countdown';

const MODE_PRESETS: Record<
  StudyMode,
  { label: string; desc: string; focusMinutes: number; breakMinutes: number }
> = {
  'deep-focus': {
    label: 'Deep Focus',
    desc: 'جلسة عميقة طويلة بدون مقاطعات',
    focusMinutes: 50,
    breakMinutes: 10,
  },
  cram: {
    label: 'Cram',
    desc: 'مراجعة سريعة مكثفة قبل الامتحان',
    focusMinutes: 35,
    breakMinutes: 5,
  },
  revise: {
    label: 'Revise',
    desc: 'تثبيت المفاهيم وتلخيص الفصول',
    focusMinutes: 25,
    breakMinutes: 5,
  },
  'study-together': {
    label: 'Study Together',
    desc: 'مزامنة هادئة مع الشلة',
    focusMinutes: 45,
    breakMinutes: 10,
  },
};

interface StudyModesTimerProps {
  onModeChange?: (mode: StudyMode, preset: { focusMinutes: number; breakMinutes: number }) => void;
}

export default function StudyModesTimer({ onModeChange }: StudyModesTimerProps) {
  const [mode, setMode] = useState<StudyMode>('deep-focus');
  const [timerKind, setTimerKind] = useState<TimerKind>('countdown');
  const [customMinutes, setCustomMinutes] = useState<number>(50);
  const [secondsLeft, setSecondsLeft] = useState<number>(50 * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());

  // Live clock for Analog Study Clock
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Countdown tick
  useEffect(() => {
    if (!running || timerKind !== 'countdown') return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, timerKind]);

  const selectMode = (nextMode: StudyMode) => {
    const preset = MODE_PRESETS[nextMode];
    setMode(nextMode);
    setCustomMinutes(preset.focusMinutes);
    setSecondsLeft(preset.focusMinutes * 60);
    setRunning(false);
    onModeChange?.(nextMode, preset);
  };

  const applyCustomMinutes = (mins: number) => {
    const safe = Math.max(1, Math.min(240, Number.isFinite(mins) ? mins : 25));
    setCustomMinutes(safe);
    setSecondsLeft(safe * 60);
    setRunning(false);
  };

  const formattedCountdown = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [secondsLeft]);

  const clockAngles = useMemo(() => {
    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    return {
      secondDeg: sec * 6,
      minuteDeg: min * 6,
      hourDeg: hr * 30,
    };
  }, [now]);

  return (
    <section
      dir="rtl"
      className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-slate-100 shadow-lg space-y-4"
    >
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">أوضاع التركيز (StudyClock Modes)</h3>
          <p className="text-xs text-slate-400">{MODE_PRESETS[mode].desc}</p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-slate-950/70 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setTimerKind('countdown')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
              timerKind === 'countdown'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Countdown
          </button>
          <button
            type="button"
            onClick={() => setTimerKind('analog-clock')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
              timerKind === 'analog-clock'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Study Clock
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(Object.keys(MODE_PRESETS) as StudyMode[]).map((key) => {
          const item = MODE_PRESETS[key];
          const active = mode === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => selectMode(key)}
              className={`rounded-xl border px-3 py-2 text-right transition ${
                active
                  ? 'border-amber-400/80 bg-amber-400/15 text-amber-200'
                  : 'border-white/10 bg-slate-950/50 text-slate-300 hover:border-white/25'
              }`}
            >
              <div className="text-xs font-bold">{item.label}</div>
              <div className="text-[11px] opacity-75">
                {item.focusMinutes}د / {item.breakMinutes}د راحة
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Timer Display */}
      {timerKind === 'countdown' ? (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl bg-slate-950/70 p-4 border border-white/10">
          <div className="text-center sm:text-right">
            <div className="text-4xl font-mono font-bold tracking-wider text-white">
              {formattedCountdown}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              الوضع الحالي: {MODE_PRESETS[mode].label}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
            >
              {running ? 'إيقاف مؤقت' : 'ابدأ'}
            </button>
            <button
              type="button"
              onClick={() => applyCustomMinutes(customMinutes)}
              className="rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-200 hover:bg-white/10 transition"
            >
              إعادة ضبط
            </button>
            <label className="flex items-center gap-1.5 text-xs text-slate-300">
              <span>دقائق:</span>
              <input
                type="number"
                min={1}
                max={240}
                value={customMinutes}
                onChange={(e) => applyCustomMinutes(Number(e.target.value))}
                className="w-16 rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-center text-white"
              />
            </label>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 rounded-xl bg-slate-950/70 p-4 border border-white/10">
          <svg viewBox="0 0 120 120" className="h-32 w-32">
            <circle cx="60" cy="60" r="55" fill="#0f172a" stroke="#fbbf24" strokeWidth="3" />
            <line
              x1="60"
              y1="60"
              x2="60"
              y2="30"
              stroke="#f8fafc"
              strokeWidth="4"
              strokeLinecap="round"
              transform={`rotate(${clockAngles.hourDeg} 60 60)`}
            />
            <line
              x1="60"
              y1="60"
              x2="60"
              y2="18"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeLinecap="round"
              transform={`rotate(${clockAngles.minuteDeg} 60 60)`}
            />
            <line
              x1="60"
              y1="66"
              x2="60"
              y2="12"
              stroke="#f59e0b"
              strokeWidth="1.5"
              strokeLinecap="round"
              transform={`rotate(${clockAngles.secondDeg} 60 60)`}
            />
            <circle cx="60" cy="60" r="4" fill="#fbbf24" />
          </svg>
          <div className="text-center sm:text-right space-y-1">
            <div className="text-xs text-amber-300 font-semibold">Analog Study Clock</div>
            <div className="text-2xl font-mono font-bold text-white">
              {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
            <div className="text-xs text-slate-400">مناسبة للمذاكرة المستمرة بدون ضغط العدّ التنازلي</div>
          </div>
        </div>
      )}
    </section>
  );
}