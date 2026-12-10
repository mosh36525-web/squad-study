'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Timer,
  Target,
  ArrowLeft,
  Play,
  Pause,
  CalendarDays,
  Trophy,
  Flame,
  Send,
  Sparkles,
  BookOpen,
  FileText,
  HelpCircle,
  RotateCcw,
  Bot,
  Loader2,
  Save,
  BarChart3,
  MessageSquarePlus,
  Clock,
} from 'lucide-react';
import type { DashboardData } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';
type AiTab = 'explain' | 'summary' | 'quiz';
const WEEK_DAYS = [
  { day: 'السبت', num: '6', state: 'break' },
  { day: 'الأحد', num: '7', state: 'break' },
  { day: 'الاثنين', num: '8', state: 'break' },
  { day: 'الثلاثاء', num: '9', state: 'break' },
  { day: 'الأربعاء', num: '10', state: 'study' },
  { day: 'الخميس', num: '11', state: 'study' },
  { day: 'الجمعة', num: '12', state: 'study' },
];
function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`glass relative isolate overflow-hidden rounded-[18px] p-2.5 md:p-3 min-w-0 ${className}`}>
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[26px] z-0">
                <img
                  src="/images/navy-safe-area.png"
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full object-cover opacity-35 mix-blend-screen"
                />
                <img
                  src="/images/teal-edge-light.png"
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full object-cover opacity-45 mix-blend-screen"
                />
              </div>{children}</section>;
}
export function Dashboard({ data }: { data: DashboardData }) {
  const initialMinutes = data.todayMinutes > 0 && data.todayMinutes < 120 ? data.todayMinutes : 90;
  const [seconds, setSeconds] = useState(1500);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState<'pomodoro' | 'stopwatch'>('pomodoro');
  const [subject, setSubject] = useState('الرياضيات');
  const [summaryNote, setSummaryNote] = useState('');
  const [aiTab, setAiTab] = useState<AiTab>('explain');
  const [message, setMessage] = useState('');
  const [answer, setAnswer] = useState('');
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [showGoalBanner, setShowGoalBanner] = useState(true);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('squad_show_goal_banner');
      if (saved === '0' || saved === '1') {
        setShowGoalBanner(saved === '1');
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('squad_show_goal_banner', showGoalBanner ? '1' : '0');
    } catch {}
  }, [showGoalBanner]);
  const [copiedAnswer, setCopiedAnswer] = useState(false);

  useEffect(() => {
    try {
      const savedPrefs = window.localStorage.getItem('squad_study_session_prefs');
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as { subject?: string; summaryNote?: string };
        if (parsed.subject) setSubject(parsed.subject);
        if (typeof parsed.summaryNote === 'string') setSummaryNote(parsed.summaryNote);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'squad_study_session_prefs',
        JSON.stringify({ subject, summaryNote })
      );
    } catch {
      // Ignore storage write errors
    }
  }, [subject, summaryNote]);

  const [addedToSummary, setAddedToSummary] = useState(false);

  function handleUseAnswerInSummary() {
    if (!answer.trim()) return;
    const compact = answer.replace(/\s+/g, ' ').trim().slice(0, 120);
    setSummaryNote(compact);
    setAddedToSummary(true);
    window.setTimeout(() => setAddedToSummary(false), 2000);
  }

  async function handleCopyAnswer() {
    if (!answer) return;
    try {
      await navigator.clipboard.writeText(answer);
      setCopiedAnswer(true);
      window.setTimeout(() => setCopiedAnswer(false), 2000);
    } catch {
      setCopiedAnswer(false);
    }
  }
  const [todayMinutes, setTodayMinutes] = useState(initialMinutes);
  const [xp, setXp] = useState(data.profile.xp || 2850);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((s) => {
        if (mode === 'pomodoro' && s <= 1) {
          setRunning(false);
          try {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(660, ctx.currentTime);
              gain.gain.setValueAtTime(0.06, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.46);
            }
          } catch {}
          return 0;
        }
        return mode === 'pomodoro' ? s - 1 : s + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);
  const fmt = (n: number) =>
    `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  const timerPct =
    mode === 'pomodoro'
      ? Math.max(0, Math.min(100, ((1500 - seconds) / 1500) * 100))
      : Math.min(100, (seconds / 3600) * 100);
  const dailyPct = Math.min(100, Math.round((todayMinutes / 120) * 100));
  async function saveSession() {
    const minutes = Math.max(1, Math.floor((mode === 'pomodoro' ? 1500 - seconds : seconds) / 60));
    if (mode === 'pomodoro' && seconds === 1500) {
      setNotice('ابدأ الجلسة أولاً قبل الحفظ.');
      return;
    }
    setSaving(true);
    setNotice('');
    let nextXp = xp + minutes * 2;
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
          setNotice('تعذر حفظ الجلسة: ' + error.message);
          setSaving(false);
          return;
        }
        const { data: currentProfile } = await db
          .from('profiles')
          .select('xp')
          .eq('id', user.id)
          .maybeSingle();
        nextXp = (Number(currentProfile?.xp) || xp) + minutes * 2;
        await db.from('profiles').update({ xp: nextXp }).eq('id', user.id);
      }
    }
    setXp(nextXp);
    setTodayMinutes((v) => Math.min(120, v + minutes));
    setNotice(`تم حفظ جلسة ${minutes} دقيقة وإضافة +${minutes * 2} XP!`);
    setRunning(false);
    setSeconds(mode === 'pomodoro' ? 1500 : 0);
    setSaving(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('squad-stats-updated', { detail: { xp: nextXp } }));
    }
  }
  async function askAI(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setAsking(true);
    setAnswer('');
    const prefix =
      aiTab === 'explain'
        ? 'اشرح بأسلوب واضح ومبسط: '
        : aiTab === 'summary'
        ? 'لخص أهم القوانين والنقاط الرئيسية: '
        : 'ضع أسئلة اختبار تفاعلية قصيرة: ';
    try {
      const r = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `${prefix}${message.trim()} (${subject})` }),
      });
      const j = await r.json();
      setAnswer(j.answer || j.error || 'لم أتمكن من إنشاء إجابة.');
    } catch {
      setAnswer('تعذر الاتصال بالمساعد حالياً.');
    } finally {
      setAsking(false);
    }
  }
  const aiPrompts = [
    { label: 'اشرح لي هذا الموضوع', prompt: `اشرح لي درساً أساسياً في ${subject} بأمثلة واضحة` },
    { label: 'لخص لي أهم النقاط', prompt: `لخص لي أهم القوانين والأفكار في ${subject}` },
    { label: 'اختبر معلوماتي', prompt: `اختبر معلوماتي في ${subject} بثلاثة أسئلة قصيرة` },
  ];
  const studyHours = Math.max(18.5, Number((todayMinutes / 60).toFixed(1)));
  const topSubject = data.tasks[0]?.subject || subject;
  const topLeaders = data.leaderboard.slice(0, 3);
  return (
    <div dir="rtl" className="space-y-3 min-w-0 dashboard-layout">
      {/* شريط العبارة التحفيزية وهدف اليوم */}
      <div className="scene-banner mobile-motto rounded-[18px] border border-white/10 px-4 py-2.5 md:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 relative overflow-hidden">
        <div className="absolute inset-0 grid-glow opacity-40 pointer-events-none" />
        <div className="relative flex items-center gap-2 min-w-0 mobile-motto-goal">
          <div
            className="w-11 h-11 rounded-full p-[3px] shrink-0"
            style={{
              background: `conic-gradient(#38e8d6 0 ${dailyPct}%,#223648 ${dailyPct}% 100%)`,
            }}
          >
            <div className="w-full h-full rounded-full bg-[#0b1826] grid place-items-center text-[10px] font-extrabold tabular-nums text-teal-200">
              {dailyPct}%
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] muted whitespace-nowrap">هدفك اليومي</div>
            <div className="text-sm font-extrabold tabular-nums whitespace-nowrap leading-tight">
              120 <span className="text-[11px] muted font-normal">دقيقة</span>
            </div>
          </div>
        </div>
        <div className="relative flex items-center gap-2 min-w-0 text-center bg-gradient-to-l mobile-motto-text from-amber-300/12 via-teal-400/10 to-slate-900/70 border border-amber-300/20 shadow-[0_0_24px_rgba(56,232,214,0.08)]">
          <img
            src="/images/motto-banner-bg.png"
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <Sparkles size={16} className="text-amber-300 shrink-0" />
          <span className="font-bold text-xs md:text-sm text-slate-100 truncate">
            &ldquo;كل دقيقة مذاكرة .. تقربك من أهدافك&rdquo;
          </span>
        </div>
        <div className="hidden sm:block w-24 shrink-0" />
      </div>
      {/* الصف الرئيسي: غرفتك الدراسية + مساعد AI */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-3 min-w-0 items-stretch dashboard-main-grid">
        <Panel className="flex flex-col justify-between relative overflow-hidden border-amber-300/25 shadow-[0_12px_36px_rgba(0,0,0,0.45)] transition-all duration-200">
          <div className="pointer-events-none absolute inset-0 z-0">
            <img
              src="/images/study-room-art.png"
              alt=""
              className="h-full w-full object-cover object-left opacity-25"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-l from-[#091523]/95 via-[#091523]/85 to-[#091523]/60" />
          </div>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] shrink-0" />
                <b className="relative z-10 text-sm text-white font-extrabold whitespace-nowrap drop-shadow">غرفتك الدراسية</b>
              </div>
              <div className="flex rounded-full bg-black/35 p-1 text-[10px] shrink-0 border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setMode('pomodoro');
                    setSeconds(1500);
                    setRunning(false);
                  }}
                  className={`px-3 py-1 rounded-full whitespace-nowrap transition-colors ${
                    mode === 'pomodoro'
                      ? 'bg-amber-400/20 text-amber-200 border border-amber-300/30 font-bold'
                      : 'text-slate-300'
                  }`}
                >
                  🏆 Pomodoro
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('stopwatch');
                    setSeconds(0);
                    setRunning(false);
                  }}
                  className={`px-3 py-1 rounded-full whitespace-nowrap transition-colors ${
                    mode === 'stopwatch'
                      ? 'bg-amber-400/20 text-amber-200 border border-amber-300/30 font-bold'
                      : 'text-slate-300'
                  }`}
                >
                  ⏱ Stopwatch
                </button>
              </div>
            </div>
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              {/* أزرار الدقائق وزر التحكم */}
              <div className="flex-1 w-full min-w-0 space-y-2.5 order-2 md:order-1">
                <div className="grid grid-cols-3 gap-2 min-w-0">
                  {[5, 10, 15].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSeconds((s) => Math.max(0, s + n * 60))}
                      className="relative z-10 rounded-xl bg-[#071320] border border-white/20 py-2.5 text-white hover:border-amber-300/60 hover:bg-[#0c1d30] transition-colors shadow-sm"
                    >
                      <b className="text-xs tabular-nums text-slate-100">+{n}</b>
                      <div className="text-[10px] muted whitespace-nowrap tracking-tight">دقائق</div>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRunning(!running)}
                    className="relative z-10 flex-1 rounded-xl py-2.5 px-4 flex items-center justify-center gap-2 text-xs font-extrabold whitespace-nowrap bg-gradient-to-r from-[#f7d58b] via-[#e8b45a] to-[#cfa047] text-slate-950 border border-amber-200/80 shadow-[0_6px_22px_rgba(232,180,90,0.35)] hover:brightness-105 transition-all"
                  >
                    {running ? <Pause size={14} className="shrink-0" /> : <Play size={14} className="shrink-0" />}
                    <span>{running ? 'إيقاف مؤقت' : 'ابدأ التركيز'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="إعادة ضبط" onClick={() => {
                      setRunning(false);
                      setSeconds(mode === 'pomodoro' ? 1500 : 0);
                    }}
                    className="p-2.5 rounded-xl soft-border shrink-0"
                  >
                    <RotateCcw size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={saveSession}
                    className="px-3 py-2.5 rounded-xl text-[11px] text-teal-200 border border-teal-300/25 bg-teal-300/10 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Save size={13} />
                    <span>{saving ? 'حفظ...' : 'حفظ'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 min-w-0">
                  <label className="relative z-10 rounded-xl bg-[#071320] border border-white/20 p-2.5 min-w-0 text-white shadow-sm">
                    <div className="text-[9px] muted">المادة</div>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full bg-[#071320] text-white text-[11px] mt-0.5 outline-none font-bold"
                    >
                      <option className="bg-slate-900">الرياضيات</option>
                      <option className="bg-slate-900">الفيزياء</option>
                      <option className="bg-slate-900">الكيمياء</option>
                      <option className="bg-slate-900">اللغة الإنجليزية</option>
                      <option className="bg-slate-900">الأحياء</option>
                      <option className="bg-slate-900">أخرى</option>
                    </select>
                  </label>
                  <div className="relative z-10 rounded-xl bg-[#071320] border border-white/20 p-2.5 min-w-0 text-white shadow-sm">
                    <div className="text-[9px] muted">الحالة</div>
                    <div className="text-[11px] mt-0.5 flex gap-1.5 items-center min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          running ? 'bg-emerald-400 animate-pulse' : 'bg-emerald-400'
                        }`}
                      />
                      <span className="truncate font-semibold">أذاكر بتركيز</span>
                    </div>
                  </div>
                  <label className="relative z-10 rounded-xl bg-[#071320] border border-white/20 p-2.5 min-w-0 text-white shadow-sm">
                    <div className="text-[9px] muted">الملخص</div>
                    <input
                      value={summaryNote}
                      onChange={(e) => setSummaryNote(e.target.value)}
                      placeholder="اختياري"
                      className="w-full bg-[#071320] text-white placeholder:text-slate-400 text-[11px] mt-0.5 outline-none font-medium"
                    />
                  </label>
                </div>
              </div>
              {/* المؤقت الدائري الذهبي في المنتصف/اليمين */}
              <div className="flex flex-col items-center shrink-0 order-1 md:order-2">
                <div
                  className="relative w-36 h-36 xl:w-44 xl:h-44 rounded-full p-[8px] orb"
                  style={{
                    background: `conic-gradient(#f0bd65 ${timerPct}%,#182d3f ${timerPct}% 100%)`,
                  }}
                >
                  <div className="rounded-full w-full h-full bg-[#091523] flex flex-col items-center justify-center border border-white/5">
                    <div className="text-[32px] xl:text-[38px] font-extrabold tabular-nums leading-none text-slate-100">
                      {fmt(seconds)}
                    </div>
                    <div className="text-[10px] text-rose-400 mt-2 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 inline-block" />
                      <span>{mode === 'pomodoro' ? 'Pomodoro' : 'Stopwatch'}</span>
                    </div>
                  </div>
                  <div className="absolute top-2.5 right-1/2 translate-x-1/2 w-6 h-6 rounded-full bg-amber-300 text-slate-950 grid place-items-center shadow">
                    {running ? <Pause size={11} /> : <Timer size={11} />}
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* شريط تقدمك اليوم */}
          <div className="mt-3.5 pt-2.5 border-t border-white/5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-1.5 font-bold shrink-0">
                <Target size={14} className="text-amber-300" />
                <span>تقدمك اليوم</span>
              </span>
              <div className="flex-1 h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-teal-300 to-emerald-500 transition-all"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
              <b className="tabular-nums shrink-0">{dailyPct}%</b>
            </div>
            <div className="text-[10px] muted mt-1 tabular-nums flex items-center justify-between">
              <span>أنجزت {todayMinutes} من 120 دقيقة · {xp.toLocaleString('ar')} XP</span>
              {notice && <span className="text-amber-200">{notice}</span>}
            </div>
          </div>
        </Panel>
        {/* مساعد AI */}
        <Panel className="relative overflow-hidden flex flex-col justify-between border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.42)] transition-all duration-200">
          <div>
            <div className="flex flex-wrap justify-between items-center gap-1.5 mb-2">
              <b className="flex gap-1.5 items-center text-sm whitespace-nowrap">
                <Sparkles size={15} className="text-amber-300 shrink-0" />
                <span>مساعد AI</span>
              </b>
              <div className="flex gap-1 text-[10px] shrink-0">
                {[
                  { id: 'explain', label: 'شرح', icon: BookOpen },
                  { id: 'summary', label: 'قوانين/ملخص', icon: FileText },
                  { id: 'quiz', label: 'اختبار تفاعلي', icon: HelpCircle },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAiTab(id as AiTab)}
                    className={`px-2 py-0.5 rounded-lg inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      aiTab === id
                        ? 'bg-amber-400/15 text-amber-200 border border-amber-300/25'
                        : 'text-slate-400 hover:text-slate-200 border border-white/5'
                    }`}
                  >
                    <Icon size={10} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-2xl bg-[#0e1d2f] border border-white/10 p-2.5 relative overflow-hidden">
              <div className="flex gap-2.5 items-center min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#091523] border border-amber-300/25 overflow-hidden grid place-items-center shadow-lg shrink-0">
                  <img
                    src="/images/ai-study-bot.png"
                    alt="مساعد AI"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <b className="text-xs">مرحباً بك يا صديقي! ✨</b>
                  <p className="text-[11px] text-slate-300 leading-4 mt-0.5">
                    كيف يمكنني مساعدتك اليوم؟
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-1.5 my-2">
              {aiPrompts.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setMessage(item.prompt)}
                  className="w-full text-right text-[11px] rounded-xl bg-[#0b1827]/85 border border-white/10 px-3 py-1.5 hover:border-amber-300/45 text-slate-200 truncate block transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <form onSubmit={askAI} className="flex gap-2 min-w-0">
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="اكتب سؤالك هنا..."
                className="min-w-0 flex-1 min-h-[38px] rounded-xl bg-[#071320] border border-white/20 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-300/60 transition-colors"
              />
              <button
                type="submit"
                disabled={asking}
                aria-label="إرسال"
                className="w-10 min-h-[38px] shrink-0 rounded-xl bg-gradient-to-r from-[#f7d58b] via-[#e8b45a] to-[#cfa047] text-slate-950 border border-amber-200/80 shadow-[0_4px_16px_rgba(232,180,90,0.3)] hover:brightness-105 transition-all grid place-items-center"
              >
                {asking ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
              </button>
            </form>
            {answer && (
              <div className="mt-2 p-2.5 rounded-xl bg-[#071320]/95 border border-white/15 text-xs text-slate-100 leading-5 max-h-28 overflow-auto">
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5 pb-1 border-b border-white/10">
                  <span className="text-[10px] text-amber-200/90 font-bold">رد المساعد</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleUseAnswerInSummary}
                      className="rounded-lg bg-amber-300/10 hover:bg-amber-300/20 border border-amber-300/30 px-2.5 py-1 text-[10px] font-bold text-amber-200 transition-colors min-h-[28px]"
                    >
                      {addedToSummary ? 'أُضيف للملخص ✓' : 'إضافة للملخص'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyAnswer}
                      className="rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 px-2.5 py-1 text-[10px] font-bold text-slate-100 transition-colors min-h-[28px]"
                    >
                      {copiedAnswer ? 'تم النسخ ✓' : 'نسخ'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnswer('')}
                      className="rounded-lg bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/30 px-2.5 py-1 text-[10px] font-bold text-slate-300 hover:text-rose-200 transition-colors min-h-[28px]"
                    >
                      مسح
                    </button>
                  </div>
                </div>
                <div className="whitespace-pre-wrap">{answer}</div>
              </div>
            )}
          </div>
        </Panel>
      </div>
      {/* الصف السفلي: لوحة الترتيب + أسئلة الشلة (SOS) + المخطط الدراسي + تحليلاتك */}
      <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 min-w-0 mt-1 items-stretch rounded-2xl overflow-hidden dashboard-bottom-grid">
          <div className="pointer-events-none absolute inset-0 z-0">
            <img
              src="/images/bottom-row-bg.png"
              alt=""
              className="h-full w-full object-cover opacity-20"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#091523]/92 via-[#091523]/75 to-[#091523]/85" />
          </div>
        {/* لوحة الترتيب */}
        <Panel className="flex flex-col justify-between border-white/15 hover:border-amber-300/25 shadow-[0_10px_28px_rgba(0,0,0,0.38)] transition-all duration-200">
          <div>
            <div className="flex justify-between items-center gap-2 mb-2.5">
              <b className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
                <Trophy size={14} className="text-amber-300 shrink-0" />
                <span>لوحة الترتيب</span>
              </b>
              <Link href="/leaderboard" prefetch={true} className="text-[10px] text-amber-200 whitespace-nowrap shrink-0 inline-flex items-center gap-0.5">
                <span>الأسبوع الحالي</span>
                <ArrowLeft size={10} />
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center items-end pt-1">
              {topLeaders.map((u, idx) => {
                const isFirst = idx === 0;
                return (
                <div
                  key={u.id}
                  className={`rounded-xl p-2 border min-w-0 ${
                    idx === 0
                      ? 'relative bg-amber-300/10 border-amber-300/30 -mt-1'
                      : 'bg-white/[0.02] border-white/5'
                  }`}
                >
                  <div
                    className={`w-9 h-9 mx-auto rounded-full overflow-hidden grid place-items-center text-xs font-bold relative ${
                      idx === 0 ? 'bg-amber-300/25 text-amber-200 ring-1 ring-amber-300/50' : 'bg-slate-700/80 text-slate-200'
                    }`}
                  >
                    <span className="pointer-events-none">{u.avatar}</span>
                    <img
                      src={
                        idx === 0
                          ? '/images/avatar-1.png'
                          : idx === 1
                            ? '/images/avatar-2.png'
                            : '/images/avatar-3.png'
                      }
                      alt={u.name}
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                    {isFirst && (
                      <img
                        src="/images/leaderboard-crown.png"
                        alt=""
                        className="w-4 h-4 mx-auto mb-0.5 object-contain"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    )}
                  </div>
                  <div className="text-[11px] font-bold truncate mt-1.5">{u.name}</div>
                  <div className="text-[10px] gold-text font-extrabold tabular-nums truncate">
                    {(u.xp / 1000).toFixed(1)}K XP
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </Panel>
        {/* أسئلة الشلة (SOS) */}
        <Panel className="flex flex-col justify-between border-white/15 hover:border-amber-300/25 shadow-[0_10px_28px_rgba(0,0,0,0.38)] transition-all duration-200">
          <div>
            <div className="flex justify-between items-center gap-2 mb-2">
              <b className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
                <MessageSquarePlus size={14} className="text-amber-300 shrink-0" />
                <span>أسئلة الشلة (SOS)</span>
              </b>
              <Link href="/groups" prefetch={true} className="text-[10px] text-amber-200 whitespace-nowrap shrink-0">
                عرض الكل
              </Link>
            </div>
            <div className="space-y-1.5">
              <div className="rounded-xl bg-[#071320]/90 border border-white/15 p-2 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold truncate">ممكن شرح قاعدة المشتقات؟</span>
                  <span className="text-[10px] text-teal-300 shrink-0">2 رد</span>
                </div>
                <div className="text-[9px] muted mt-0.5">رياضيات · منذ 12 دقيقة</div>
              </div>
              <div className="rounded-xl bg-[#071320]/90 border border-white/15 p-2 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold truncate">أي المراجع أفضل للمذاكرة؟</span>
                  <span className="text-[10px] text-teal-300 shrink-0">3 ردود</span>
                </div>
                <div className="text-[9px] muted mt-0.5">فيزياء · منذ 12 دقيقة</div>
              </div>
            </div>
          </div>
          <Link
            href="/groups"
            prefetch={true}
            className="mt-2 block text-center rounded-xl py-2 px-3 text-[11px] font-extrabold whitespace-nowrap bg-gradient-to-r from-[#f7d58b] via-[#e8b45a] to-[#cfa047] text-slate-950 border border-amber-200/80 shadow-[0_4px_16px_rgba(232,180,90,0.3)] hover:brightness-105 transition-all"
          >
            + اطرح سؤالاً جديداً
          </Link>
        </Panel>
        {/* المخطط الدراسي */}
        <Panel className="flex flex-col justify-between border-white/15 hover:border-amber-300/25 shadow-[0_10px_28px_rgba(0,0,0,0.38)] transition-all duration-200">
          <div>
            <div className="flex justify-between items-center gap-2 mb-2">
              <b className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
                <CalendarDays size={14} className="text-amber-300 shrink-0" />
                <span>المخطط الدراسي</span>
              </b>
              <Link href="/planner" prefetch={true} className="text-[10px] muted whitespace-nowrap shrink-0">
                ديسمبر 2026
              </Link>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEK_DAYS.map((d) => (
                <div key={d.day} className="rounded-lg bg-[#071320]/85 hover:bg-[#0d1f33] border border-white/10 hover:border-amber-300/35 py-1 px-0.5 transition-colors tabular-nums">
                  <div className="text-[9px] muted truncate">{d.day}</div>
                  <div
                    className={`w-5 h-5 rounded-full mx-auto mt-1 grid place-items-center text-[10px] font-bold tabular-nums ${
                      d.state === 'study'
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-white/[0.05] text-slate-300'
                    }`}
                  >
                    {d.num}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between text-[10px] muted px-1 pt-2 border-t border-white/5">
            <span className="inline-flex items-center gap-1">
              <i className="w-2 h-2 rounded-full bg-amber-300 inline-block" /> مذاكرة
            </span>
            <span className="inline-flex items-center gap-1">
              <i className="w-2 h-2 rounded-full bg-teal-300 inline-block" /> استراحة
            </span>
          </div>
        </Panel>
        {/* تحليلاتك */}
        <Panel className="flex flex-col justify-between border-white/15 hover:border-amber-300/25 shadow-[0_10px_28px_rgba(0,0,0,0.38)] transition-all duration-200">
          <div className="flex justify-between items-center gap-2 mb-2">
            <b className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
              <BarChart3 size={14} className="text-amber-300 shrink-0" />
              <span>تحليلاتك</span>
            </b>
            <Link href="/planner" prefetch={true} className="text-[10px] text-amber-200/90 hover:text-amber-200 whitespace-nowrap transition-colors">هذا الأسبوع ←</Link>
          </div>
          <div className="flex items-center gap-3">
            <div
              className="w-14 h-14 rounded-full p-[4px] shrink-0 shadow-[0_0_20px_rgba(56,232,214,0.18)]"
              style={{
                background: 'conic-gradient(#38e8d6 0 85%,#1e3345 85% 100%)',
              }}
            >
              <div className="w-full h-full rounded-full bg-[#0a1624] flex flex-col items-center justify-center">
                <span className="text-xs font-extrabold tabular-nums text-teal-200">85%</span>
                <span className="text-[8px] muted">الالتزام</span>
              </div>
            </div>
            <div className="flex-1 min-w-0 space-y-1 text-[10px]">
              <div className="flex items-center justify-between gap-1">
                <span className="muted inline-flex items-center gap-1 truncate">
                  <Clock size={11} className="text-teal-300 shrink-0" /> ساعات المذاكرة
                </span>
                <b className="tabular-nums text-slate-100 shrink-0">{studyHours} h</b>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="muted truncate">المادة الأكثر مذاكرة</span>
                <b className="text-amber-200 truncate">{topSubject}</b>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="muted inline-flex items-center gap-1 truncate">
                  <Flame size={11} className="text-orange-400 shrink-0" /> أيام متتالية
                </span>
                <b className="tabular-nums text-slate-100 shrink-0">{data.profile.streak} أيام</b>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
