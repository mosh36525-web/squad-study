'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Save,
  Volume2,
  VolumeX,
  Timer,
  Flame,
  Trophy,
  Sparkles,
  CheckCircle2,
  Coffee,
  Headphones,
} from 'lucide-react';
import type { DashboardData } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';

type Mode = 'pomodoro' | 'stopwatch';

const PRESETS = [
  { id: 'focus-25', label: 'تركيز 25 د', seconds: 25 * 60, mode: 'pomodoro' as Mode },
  { id: 'deep-50', label: 'جلسة عميقة 50 د', seconds: 50 * 60, mode: 'pomodoro' as Mode },
  { id: 'short-break', label: 'راحة 5 د', seconds: 5 * 60, mode: 'pomodoro' as Mode },
  { id: 'long-break', label: 'راحة 10 د', seconds: 10 * 60, mode: 'pomodoro' as Mode },
];

const SUBJECTS = [
  'الرياضيات',
  'الفيزياء',
  'الكيمياء',
  'اللغة الإنجليزية',
  'الأحياء',
  'أخرى',
];

export function StudyRoomPanel({ data }: { data: DashboardData }) {
  const [mode, setMode] = useState<Mode>('pomodoro');
  const [initialSeconds, setInitialSeconds] = useState(25 * 60);
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [ambientOn, setAmbientOn] = useState(false);
  const [completedFocusAlert, setCompletedFocusAlert] = useState(false);
  const [subject, setSubject] = useState('الرياضيات');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [todayMinutes, setTodayMinutes] = useState(data.todayMinutes);
  const [xp, setXp] = useState(data.profile.xp || 0);
  const [recentSessions, setRecentSessions] = useState<
    Array<{ id: string; rawSubject: string; label: string; duration_minutes: number; session_type: string }>
  >([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const ambientNodesRef = useRef<{ stop: () => void } | null>(null);

  function ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }

  function playGentleChime() {
    if (!soundEnabled) return;
    try {
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.35);

      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.7);
    } catch {
      // تجاهل أخطاء الصوت في المتصفحات المقيّدة
    }
  }

  useEffect(() => {
    if (!ambientOn) {
      if (ambientNodesRef.current) {
        ambientNodesRef.current.stop();
        ambientNodesRef.current = null;
      }
      return;
    }

    try {
      const ctx = ensureAudioContext();
      if (!ctx) return;
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 0.14;
      }

      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      const gain = ctx.createGain();
      gain.gain.value = 0.18;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      ambientNodesRef.current = {
        stop: () => {
          try {
            source.stop();
            source.disconnect();
          } catch {
            // تجاهل عند الإيقاف
          }
        },
      };
    } catch {
      setAmbientOn(false);
    }

    return () => {
      if (ambientNodesRef.current) {
        ambientNodesRef.current.stop();
        ambientNodesRef.current = null;
      }
    };
  }, [ambientOn]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((prev) => {
        if (mode === 'pomodoro' && prev <= 1) {
          setRunning(false);
          playGentleChime();
          const isBreak = initialSeconds <= 10 * 60;
          setCompletedFocusAlert(!isBreak);
          setStatusMsg(
            isBreak
              ? 'انتهت الاستراحة! يمكنك العودة لجلسة تركيز جديدة.'
              : 'انتهى وقت جلسة التركيز! احفظ نقاطك أو ابدأ استراحة قصيرة.'
          );
          return 0;
        }
        return mode === 'pomodoro' ? prev - 1 : prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, initialSeconds, soundEnabled]);

  function selectPreset(preset: (typeof PRESETS)[number]) {
    setRunning(false);
    setCompletedFocusAlert(false);
    setMode(preset.mode);
    setInitialSeconds(preset.seconds);
    setSeconds(preset.seconds);
    setStatusMsg('');
  }

  function switchToStopwatch() {
    setRunning(false);
    setCompletedFocusAlert(false);
    setMode('stopwatch');
    setInitialSeconds(0);
    setSeconds(0);
    setStatusMsg('');
  }

  function startRecommendedBreak() {
    const breakSeconds = initialSeconds >= 45 * 60 ? 10 * 60 : 5 * 60;
    setCompletedFocusAlert(false);
    setMode('pomodoro');
    setInitialSeconds(breakSeconds);
    setSeconds(breakSeconds);
    setRunning(true);
    setStatusMsg(`بدأت استراحة ${breakSeconds / 60} دقائق — خذ نفسًا هادئًا.`);
  }

  const fmt = (n: number) =>
    `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

  const progressPct =
    mode === 'pomodoro' && initialSeconds > 0
      ? Math.max(0, Math.min(100, ((initialSeconds - seconds) / initialSeconds) * 100))
      : Math.min(100, (seconds / 3600) * 100);

  async function handleSaveSession() {
    const elapsedSeconds = mode === 'pomodoro' ? Math.max(0, initialSeconds - seconds) : seconds;
    if (elapsedSeconds < 10) {
      setStatusMsg('شغّل المؤقت لثوانٍ أو دقائق أولاً قبل حفظ الجلسة.');
      return;
    }

    const minutes = Math.max(1, Math.round(elapsedSeconds / 60));
    const earnedXp = minutes * 2;
    setSaving(true);
    setStatusMsg('');

    const db = createClient();
    if (db) {
      const {
        data: { user },
      } = await db.auth.getUser();
      if (user) {
        const { error } = await db.from('study_sessions').insert({
          user_id: user.id,
          subject,
          duration_minutes: minutes,
          session_type: mode,
        });
        if (error) {
          setStatusMsg('تعذر حفظ الجلسة: ' + error.message);
          setSaving(false);
          return;
        }
        const nextXp = xp + earnedXp;
        await db.from('profiles').update({ xp: nextXp }).eq('id', user.id);
        setXp(nextXp);
      }
    }

    setTodayMinutes((m) => m + minutes);
    setRecentSessions((prev) => [
      {
        id: crypto.randomUUID(),
        rawSubject: subject,
        label: note.trim() ? `${subject} — ${note.trim()}` : subject,
        duration_minutes: minutes,
        session_type: mode,
      },
      ...prev.slice(0, 5),
    ]);
    setRunning(false);
    setSeconds(mode === 'pomodoro' ? initialSeconds : 0);
    setNote('');
    setSaving(false);
    setStatusMsg(`تم حفظ جلسة ${minutes} دقيقة وحصلت على +${earnedXp} XP!`);
  }

  const subjectTotals = recentSessions.reduce<Record<string, number>>((acc, item) => {
    acc[item.rawSubject] = (acc[item.rawSubject] || 0) + item.duration_minutes;
    return acc;
  }, {});

  return (
    <div className="space-y-4 min-w-0">
      <div className="grid grid-cols-1 xl:grid-cols-[1.65fr_1fr] gap-4 min-w-0">
        <section className="glass rounded-[22px] p-5 md:p-6 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => {
                const active = mode === 'pomodoro' && initialSeconds === preset.seconds;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectPreset(preset)}
                    className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-gradient-to-l from-amber-300 to-amber-500 text-slate-900 font-bold'
                        : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={switchToStopwatch}
                className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors ${
                  mode === 'stopwatch'
                    ? 'bg-gradient-to-l from-amber-300 to-amber-500 text-slate-900 font-bold'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                Stopwatch
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setAmbientOn((a) => !a)}
                className={`px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors border ${
                  ambientOn
                    ? 'bg-teal-400/15 text-teal-200 border-teal-300/30'
                    : 'soft-border text-slate-300'
                }`}
                aria-label="تبديل الصوت الهادئ للخلفية"
              >
                <Headphones size={14} />
                <span>{ambientOn ? 'صوت هادئ يعمل' : 'صوت خلفية'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className="px-3 py-1.5 rounded-full text-xs soft-border flex items-center gap-1.5 whitespace-nowrap"
                aria-label="تبديل صوت التنبيه"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 size={14} className="text-teal-300" />
                    <span>التنبيه مفعل</span>
                  </>
                ) : (
                  <>
                    <VolumeX size={14} className="text-slate-400" />
                    <span>مكتوم</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-center gap-6 md:gap-8">
            <div
              className="relative w-52 h-52 shrink-0 rounded-full p-[9px] orb"
              style={{
                background: `conic-gradient(#f0bd65 ${progressPct}%,#1b3444 ${progressPct}% 100%)`,
              }}
            >
              <div className="rounded-full w-full h-full bg-[#0b1725] flex flex-col items-center justify-center border border-white/5">
                <div className="text-xs text-emerald-300 mb-2">
                  {mode === 'pomodoro' ? 'عدّاد التركيز' : 'ساعة الإيقاف'}
                </div>
                <div className="text-[42px] font-extrabold tabular-nums leading-none">{fmt(seconds)}</div>
                <div className="text-[11px] muted mt-3">{subject}</div>
              </div>
            </div>

            <div className="flex-1 w-full min-w-0 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {[5, 10, 15].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setSeconds((s) => s + mins * 60);
                      if (mode === 'pomodoro') setInitialSeconds((prev) => prev + mins * 60);
                    }}
                    className="soft-border rounded-xl py-2.5 hover:border-amber-300/40 transition-colors"
                  >
                    <b className="text-sm tabular-nums">+{mins}</b>
                    <div className="text-[10px] muted">دقائق</div>
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="flex-1 rounded-xl gold-button py-3 flex items-center justify-center gap-2 text-sm whitespace-nowrap"
                >
                  {running ? <Pause size={16} /> : <Play size={16} />}
                  <span>{running ? 'إيقاف مؤقت' : 'ابدأ الجلسة'}</span>
                </button>
                <button
                  type="button"
                  aria-label="إعادة ضبط المؤقت"
                  onClick={() => {
                    setRunning(false);
                    setCompletedFocusAlert(false);
                    setSeconds(mode === 'pomodoro' ? initialSeconds : 0);
                  }}
                  className="px-3.5 rounded-xl soft-border shrink-0"
                >
                  <RotateCcw size={16} />
                </button>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveSession}
                className="w-full rounded-xl py-2.5 text-xs text-teal-200 border border-teal-300/25 bg-teal-300/10 hover:bg-teal-300/15 flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
              >
                <Save size={14} />
                <span>{saving ? 'جارٍ حفظ الجلسة...' : 'إنهاء الجلسة وحفظ النقاط'}</span>
              </button>

              {completedFocusAlert && (
                <button
                  type="button"
                  onClick={startRecommendedBreak}
                  className="w-full rounded-xl py-2.5 text-xs font-bold text-amber-200 border border-amber-300/30 bg-amber-300/15 hover:bg-amber-300/20 flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <Coffee size={14} />
                  <span>
                    ابدأ استراحة {initialSeconds >= 45 * 60 ? '10 دقائق' : '5 دقائق'} الآن
                  </span>
                </button>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <label className="rounded-xl muted-panel p-2.5 min-w-0">
                  <div className="text-[10px] muted">المادة الدراسية</div>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full bg-transparent text-xs mt-1 outline-none"
                  >
                    {SUBJECTS.map((sub) => (
                      <option key={sub} className="bg-slate-900">
                        {sub}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="rounded-xl muted-panel p-2.5 min-w-0">
                  <div className="text-[10px] muted">هدف أو موضوع الجلسة (اختياري)</div>
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="مثال: حل تمارين التفاضل"
                    className="w-full bg-transparent text-xs mt-1 outline-none"
                  />
                </label>
              </div>
            </div>
          </div>

          {statusMsg && (
            <div className="mt-4 rounded-xl bg-amber-300/10 border border-amber-300/20 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
              <Sparkles size={14} className="shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
        </section>

        <section className="glass rounded-[22px] p-5 flex flex-col justify-between gap-4 min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <b className="text-sm flex items-center gap-2">
                <Timer size={17} className="text-amber-300" />
                <span>ملخص الجلسات اليوم</span>
              </b>
              <span className="text-[11px] text-teal-300 tabular-nums">+2 XP / دقيقة</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 mb-4">
              <div className="rounded-2xl muted-panel p-3 text-center">
                <div className="text-lg font-extrabold tabular-nums">{todayMinutes} د</div>
                <div className="text-[10px] muted mt-0.5">مذاكرة اليوم</div>
              </div>
              <div className="rounded-2xl muted-panel p-3 text-center">
                <div className="text-lg font-extrabold tabular-nums flex items-center justify-center gap-1">
                  <Flame size={15} className="text-orange-400" />
                  {data.profile.streak}
                </div>
                <div className="text-[10px] muted mt-0.5">أيام متتالية</div>
              </div>
              <div className="rounded-2xl muted-panel p-3 text-center">
                <div className="text-lg font-extrabold tabular-nums flex items-center justify-center gap-1">
                  <Trophy size={15} className="text-amber-300" />
                  {xp.toLocaleString('ar')}
                </div>
                <div className="text-[10px] muted mt-0.5">نقاط XP</div>
              </div>
            </div>

            {Object.keys(subjectTotals).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {Object.entries(subjectTotals).map(([sub, mins]) => (
                  <span
                    key={sub}
                    className="px-2.5 py-1 rounded-full text-[10px] bg-teal-400/10 text-teal-200 border border-teal-300/15 tabular-nums"
                  >
                    {sub}: {mins} د
                  </span>
                ))}
              </div>
            )}

            <div className="text-xs font-bold text-slate-200 mb-2">الجلسات المحفوظة في هذه الجلسة</div>
            {recentSessions.length === 0 ? (
              <div className="rounded-2xl border border-white/5 bg-black/15 p-4 text-xs muted leading-6">
                لم تحفظ جلسات جديدة بعد. ابدأ مؤقت التركيز ثم اضغط «إنهاء الجلسة وحفظ النقاط» لإضافة دقائقك ونقاطك مباشرة.
              </div>
            ) : (
              <div className="space-y-2">
                {recentSessions.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                      <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="text-amber-200 font-bold tabular-nums whitespace-nowrap shrink-0">
                      {item.duration_minutes} د (+{item.duration_minutes * 2} XP)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-teal-400/10 to-transparent border border-teal-300/15 p-3.5 text-[11px] text-slate-300 leading-5">
            نصيحة: جلسات 25 أو 50 دقيقة مع استراحة قصيرة منتظمة تحافظ على صفاء الذهن وتراكم نقاط الـ XP بدون إرهاق.
          </div>
        </section>
      </div>
    </div>
  );
}