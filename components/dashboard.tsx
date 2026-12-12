'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Pause,
  RotateCcw,
  Save,
  Sparkles,
  Flame,
  Trophy,
  Timer,
  BookOpen,
  FileText,
  HelpCircle,
  Send,
  Loader2,
  Target,
  MessageSquarePlus,
  Users,
  Zap,
  ArrowLeft,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getDashboardData } from '@/lib/api';

type AiTab = 'explain' | 'summary' | 'quiz';

const QUICK_CHEERS = [
  '🔥 يلا بينا نكمل جولة تركيز!',
  '⚡ كفو! مستواك في تقدم مستمر',
  '🎯 مين جاهز لـ 25 دقيقة تركيز؟',
];

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={`glass relative isolate overflow-hidden rounded-[22px] p-3.5 md:p-4 ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 overlay-grad opacity-65" />
      <div className="relative z-10 h-full flex flex-col justify-between">{children}</div>
    </section>
  );
}

type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

export function Dashboard({ data }: { data: DashboardData }) {
  const initialMinutes = data.todayMinutes > 0 && data.todayMinutes < 600 ? data.todayMinutes : 45;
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
  const [cheerFeed, setCheerFeed] = useState<string[]>([
    '⚡ الفريق أونلاين الآن — ابدأ جلسة تركيز واجمع XP مع الشلة',
  ]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('squad_show_goal_banner');
      if (saved === 'false') setShowGoalBanner(false);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      const savedPrefs = window.localStorage.getItem('squad_study_session_prefs');
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as { subject?: string; mode?: 'pomodoro' | 'stopwatch' };
        if (parsed.subject) setSubject(parsed.subject);
        if (parsed.mode === 'pomodoro' || parsed.mode === 'stopwatch') {
          setMode(parsed.mode);
          setSeconds(parsed.mode === 'pomodoro' ? 1500 : 0);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'squad_study_session_prefs',
        JSON.stringify({ subject, mode })
      );
    } catch {
      // ignore storage errors
    }
  }, [subject, mode]);

  const [copiedAnswer, setCopiedAnswer] = useState(false);
  const [addedToSummary, setAddedToSummary] = useState(false);

  function handleUseAnswerInSummary() {
    const compact = answer.replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!compact) return;
    setSummaryNote(compact);
    setAddedToSummary(true);
    window.setTimeout(() => setAddedToSummary(false), 1800);
  }

  async function handleCopyAnswer() {
    if (!answer) return;
    try {
      await navigator.clipboard.writeText(answer);
      setCopiedAnswer(true);
      window.setTimeout(() => setCopiedAnswer(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  const [todayMinutes, setTodayMinutes] = useState(initialMinutes);
  const [xp, setXp] = useState(data.profile.xp || 2850);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((s) => {
        if (mode === 'pomodoro') {
          if (s <= 1) {
            setRunning(false);
            try {
              const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
              if (AudioCtx) {
                const ctx = new AudioCtx();
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.frequency.value = 880;
                gain.gain.value = 0.08;
                osc.start();
                osc.stop(ctx.currentTime + 0.35);
              }
            } catch {
              // ignore audio errors
            }
            return 0;
          }
          return s - 1;
        }
        return s + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);

  const fmt = (n: number) =>
    `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

  const timerPct =
    mode === 'pomodoro'
      ? Math.max(0, Math.min(100, Math.round(((1500 - seconds) / 1500) * 100)))
      : Math.min(100, Math.round((seconds % 1500) / 15));

  const dailyPct = Math.min(100, Math.round((todayMinutes / 120) * 100));

  async function saveSession() {
    const minutes = Math.max(1, Math.floor((mode === 'pomodoro' ? 1500 - seconds : seconds) / 60) || 25);
    setSaving(true);
    setNotice('');
    try {
      const db = createClient();
      let savedRemote = false;
      if (db) {
        const {
          data: { user },
        } = await db.auth.getUser();
        if (user) {
          const { error } = await db.from('study_sessions').insert({
            user_id: user.id,
            subject,
            minutes,
            xp_earned: minutes * 10,
            notes: summaryNote || null,
          });
          if (!error) {
            savedRemote = true;
            const { data: currentProfile } = await db
              .from('profiles')
              .select('xp')
              .eq('id', user.id)
              .single();
            if (currentProfile) {
              await db
                .from('profiles')
                .update({ xp: (currentProfile.xp || 0) + minutes * 10 })
                .eq('id', user.id);
            }
          }
        }
      }
      setTodayMinutes((m) => m + minutes);
      setXp((x) => x + minutes * 10);
      setCheerFeed((prev) => [
        `🏆 ${(data.profile as { full_name?: string; username?: string }).full_name || (data.profile as { username?: string }).username || 'عضو الفريق'} أضاف +${minutes * 10} XP في ${subject}`,
        ...prev.slice(0, 3),
      ]);
      setNotice(savedRemote ? `تم تسجيل +${minutes * 10} XP للفريق ✓` : `تمت إضافة +${minutes * 10} XP ✓`);
    } catch {
      setNotice('تعذر الحفظ الآن');
    } finally {
      setSaving(false);
    }
  }

  async function askAI(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim() || asking) return;
    setAsking(true);
    setAnswer('');
    const prefix =
      aiTab === 'summary'
        ? 'لخّص القوانين والنقاط الأساسية باختصار: '
        : aiTab === 'quiz'
          ? 'اعطني سؤالاً سريعاً لاختبار الفهم مع الحل: '
          : 'اشرح ببساطة ووضوح: ';
    try {
      const r = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: `${prefix}${message.trim()}`, subject }),
      });
      const j = await r.json();
      setAnswer(j.reply || j.error || 'لا يوجد رد حاليًا.');
    } catch {
      setAnswer('تعذر الاتصال بالمساعد الآن.');
    } finally {
      setAsking(false);
    }
  }

  function sendQuickCheer(text: string) {
    setCheerFeed((prev) => [text, ...prev.slice(0, 3)]);
  }

  const aiPrompts = [
    { label: 'اشرح قاعدة أو مسألة صعبة بسرعة', prompt: `اشرح أهم قاعدة في ${subject} بأسلوب مبسط مع مثال` },
    { label: 'اختبرني بسؤال سريع الآن', prompt: `اعطني سؤال اختبار قصير في ${subject} مع الحل بعده` },
  ];

  const topLeaders = data.leaderboard.slice(0, 4);

  return (
    <div className="space-y-3 min-w-0 dashboard-root">
      {showGoalBanner && (
        <div className="scene-banner mobile-motto rounded-[18px] border border-amber-300/20 px-4 py-2.5 flex items-center justify-between gap-3 relative overflow-hidden">
          <img
            src="/images/motto-banner-bg.png"
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div className="relative z-10 flex items-center gap-2 min-w-0">
            <Users size={16} className="text-amber-300 shrink-0" />
            <span className="font-bold text-xs md:text-sm text-slate-100 truncate">
              وضع الفريق أونلاين: ذاكر مع الشلة، اجمع XP، وارفع مستواك سوا
            </span>
          </div>
          <div className="relative z-10 flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-300/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 tabular-nums">
              <Flame size={12} className="text-orange-400" />
              {data.profile.streak} أيام متتالية
            </span>
            <button
              type="button"
              onClick={() => {
                setShowGoalBanner(false);
                try {
                  window.localStorage.setItem('squad_show_goal_banner', 'false');
                } catch {
                  // ignore storage errors
                }
              }}
              className="text-[10px] text-slate-300 hover:text-white px-1.5 py-0.5"
              aria-label="إخفاء الشريط"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* شريط الشلة الأونلاين والتشجيع الفوري */}
      <Panel className="border-amber-300/20">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 mb-2">
              <b className="flex items-center gap-1.5 text-xs md:text-sm font-extrabold text-white">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>الشلة أونلاين الآن</span>
              </b>
              <Link
                href="/leaderboard"
                prefetch={true}
                className="text-[11px] text-amber-200 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Trophy size={13} />
                <span>ترتيب الفريق</span>
                <ArrowLeft size={11} />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {topLeaders.map((u, idx) => (
                <div
                  key={u.id}
                  className="rounded-xl bg-[#071320]/90 border border-white/10 px-2.5 py-2 flex items-center gap-2 min-w-0"
                >
                  <div className="relative w-8 h-8 rounded-full bg-amber-300/15 border border-amber-300/30 grid place-items-center text-xs font-bold text-amber-200 shrink-0">
                    {u.avatar}
                    <span className="w-2 h-2 rounded-full bg-emerald-400 absolute -bottom-0.5 -right-0.5 ring-2 ring-[#071320]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold text-slate-100 truncate">
                      {idx === 0 ? `👑 ${u.name}` : u.name}
                    </div>
                    <div className="text-[10px] text-teal-300 tabular-nums truncate">
                      {(u.xp / 1000).toFixed(1)}K XP · نشط
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:w-80 shrink-0 rounded-2xl bg-[#071320]/90 border border-white/10 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-amber-200 inline-flex items-center gap-1">
                <Zap size={13} />
                <span>نبض الشلة السريع</span>
              </span>
              <div className="flex items-center gap-1">
                {QUICK_CHEERS.map((c, idx) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => sendQuickCheer(c)}
                    className="rounded-lg bg-amber-300/10 hover:bg-amber-300/20 border border-amber-300/25 px-2 py-0.5 text-[10px] font-bold text-amber-200 transition-colors"
                  >
                    {idx === 0 ? '🔥 تحفيز: يلا' : idx === 1 ? '⚡ تشجيع: كفو' : '🎯 دعوة جولة'}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1 max-h-16 overflow-y-auto text-[11px] text-slate-200">
              {cheerFeed.map((item, i) => (
                <div key={`${item}-${i}`} className="rounded-lg bg-white/[0.03] px-2 py-1 truncate">
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </Panel>

      {/* الصف الرئيسي: غرفة التركيز الجماعية + مساعد AI السريع */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-3 min-w-0 items-stretch dashboard-main-grid">
        <Panel className="border-amber-300/25 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
          <div className="pointer-events-none absolute inset-0 z-0">
            <img
              src="/images/study-room-art.png"
              alt=""
              className="h-full w-full object-cover object-left opacity-20"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-l from-[#091523]/95 via-[#091523]/85 to-[#091523]/65" />
          </div>
          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] shrink-0" />
                <b className="text-sm text-white font-extrabold whitespace-nowrap">غرفة التركيز الجماعية</b>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-300/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 tabular-nums whitespace-nowrap">
                  <Users size={11} />
                  <span>{Math.max(1, Math.min(topLeaders.length, 3))} في الروم الآن</span>
                </span>
                <Link
                  href="/study-room"
                  prefetch={true}
                  className="rounded-full bg-amber-300/15 hover:bg-amber-300/25 border border-amber-300/35 px-3 py-0.5 text-[10px] font-extrabold text-amber-200 whitespace-nowrap transition-colors"
                >
                  دخول الروم مع الشلة ←
                </Link>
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
              <div className="flex-1 w-full min-w-0 space-y-2.5 order-2 md:order-1">
                <div className="grid grid-cols-3 gap-2 min-w-0">
                  {[5, 10, 15].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSeconds((s) => Math.max(0, s + n * 60))}
                      className="rounded-xl bg-[#071320] border border-white/20 py-2 text-white hover:border-amber-300/60 hover:bg-[#0c1d30] transition-colors"
                    >
                      <b className="text-xs tabular-nums text-slate-100">+{n}</b>
                      <div className="text-[10px] muted">دقائق</div>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRunning(!running)}
                    className="flex-1 rounded-xl py-2.5 px-4 flex items-center justify-center gap-2 text-xs font-extrabold whitespace-nowrap bg-gradient-to-r from-[#f7d58b] via-[#e8b45a] to-[#cfa047] text-slate-950 border border-amber-200/80 shadow-[0_6px_22px_rgba(232,180,90,0.35)] hover:brightness-105 transition-all"
                  >
                    {running ? <Pause size={14} className="shrink-0" /> : <Play size={14} className="shrink-0" />}
                    <span>{running ? 'إيقاف عدّاد الجولة' : 'بدء عدّاد الجولة'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="إعادة ضبط الوقت للوضع المختار" title="إعادة ضبط الوقت للوضع المختار"
                    onClick={() => {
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
                    className="px-3 py-2.5 rounded-xl text-[11px] font-bold text-teal-200 border border-teal-300/25 bg-teal-300/10 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Save size={13} />
                    <span>{saving ? 'جاري الحفظ...' : 'حفظ الوقت وكسب XP'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 min-w-0">
                  <label className="rounded-xl bg-[#071320] border border-white/20 p-2 min-w-0 text-white">
                    <div className="text-[9px] muted">المادة الحالية</div>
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
                  <label className="rounded-xl bg-[#071320] border border-white/20 p-2 min-w-0 text-white">
                    <div className="text-[9px] muted">هدف الجولة (اختياري)</div>
                    <input
                      value={summaryNote}
                      onChange={(e) => setSummaryNote(e.target.value)}
                      placeholder="مثال: حل 10 مسائل SAT"
                      className="w-full bg-[#071320] text-white placeholder:text-slate-400 text-[11px] mt-0.5 outline-none"
                    />
                  </label>
                </div>
              </div>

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
                      <span>{running ? 'جولة نشطة' : mode === 'pomodoro' ? 'Pomodoro' : 'Stopwatch'}</span>
                    </div>
                  </div>
                  <div className="absolute top-2.5 right-1/2 translate-x-1/2 w-6 h-6 rounded-full bg-amber-300 text-slate-950 grid place-items-center shadow">
                    {running ? <Pause size={11} /> : <Timer size={11} />}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-3.5 pt-2.5 border-t border-white/5">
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
            <div className="text-[10px] muted mt-1 tabular-nums flex items-center justify-between gap-2">
              <span>
                أنجزت {todayMinutes} من 120 دقيقة · {xp.toLocaleString('ar')} XP
              </span>
              {notice && <span className="text-amber-200 font-bold">{notice}</span>}
            </div>
          </div>
        </Panel>

        <Panel className="border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.42)]">
          <div>
            <div className="flex flex-wrap justify-between items-center gap-1.5 mb-2">
              <b className="flex gap-1.5 items-center text-sm whitespace-nowrap">
                <Sparkles size={15} className="text-amber-300 shrink-0" />
                <span>مساعد AI السريع</span>
              </b>
              <div className="flex gap-1 text-[10px] shrink-0">
                {[
                  { id: 'explain', label: 'شرح', icon: BookOpen },
                  { id: 'summary', label: 'ملخص', icon: FileText },
                  { id: 'quiz', label: 'اختبار', icon: HelpCircle },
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

            <div className="space-y-1.5 my-2">
              {aiPrompts.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setMessage(item.prompt)}
                  className="w-full text-right text-[11px] rounded-xl bg-[#0b1827]/85 border border-white/10 px-3 py-2 hover:border-amber-300/45 text-slate-200 truncate block transition-colors"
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
                placeholder="اسأل عن مسألة أو قاعدة..."
                className="min-w-0 flex-1 min-h-[38px] rounded-xl bg-[#071320] border border-white/20 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-300/60 transition-colors"
              />
              <button
                type="submit"
                disabled={asking}
                aria-label="إرسال السؤال للمساعد الذكي" title="إرسال السؤال للمساعد الذكي"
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
                      className="rounded-lg bg-amber-300/10 hover:bg-amber-300/20 border border-amber-300/30 px-2 py-0.5 text-[10px] font-bold text-amber-200"
                    >
                      {addedToSummary ? 'أُضيف ✓' : 'للهدف'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyAnswer}
                      className="rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 px-2 py-0.5 text-[10px] font-bold text-slate-100"
                    >
                      {copiedAnswer ? 'نُسخ ✓' : 'نسخ'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnswer('')}
                      className="rounded-lg bg-white/5 hover:bg-rose-500/15 border border-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-300"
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

      {/* أسئلة الشلة (SOS) للطلب السريع من الفريق */}
      <Panel className="border-white/15">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <b className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
            <MessageSquarePlus size={14} className="text-amber-300 shrink-0" />
            <span>مساعدة الشلة (SOS)</span>
          </b>
          <Link
            href="/groups"
            prefetch={true}
            className="rounded-xl py-1.5 px-3 text-[11px] font-extrabold whitespace-nowrap bg-gradient-to-r from-[#f7d58b] via-[#e8b45a] to-[#cfa047] text-slate-950"
          >
            + اطلب مساعدة الفريق
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#071320]/90 border border-white/15 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold truncate">ممكن شرح قاعدة المشتقات؟</span>
              <span className="text-[10px] text-teal-300 shrink-0">2 رد</span>
            </div>
            <div className="text-[9px] muted mt-0.5">رياضيات · منذ 12 دقيقة</div>
          </div>
          <div className="rounded-xl bg-[#071320]/90 border border-white/15 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold truncate">أي المراجع أفضل للمذاكرة؟</span>
              <span className="text-[10px] text-teal-300 shrink-0">3 ردود</span>
            </div>
            <div className="text-[9px] muted mt-0.5">فيزياء · منذ 12 دقيقة</div>
          </div>
        </div>
      </Panel>
    </div>
  );
}