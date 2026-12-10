'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Timer,
  Target,
  ArrowUpLeft,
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
  Brain,
  Loader2,
  Save,
  BarChart3,
  MessageSquarePlus,
} from 'lucide-react';
import type { DashboardData } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';

type AiTab = 'explain' | 'summary' | 'quiz';

const WEEK_DAYS = [
  { day: 'السبت', state: 'study' },
  { day: 'الأحد', state: 'study' },
  { day: 'الاثنين', state: 'break' },
  { day: 'الثلاثاء', state: 'study' },
  { day: 'الأربعاء', state: 'study' },
  { day: 'الخميس', state: 'study' },
  { day: 'الجمعة', state: 'break' },
];

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`glass rounded-[20px] p-4 min-w-0 ${className}`}>{children}</section>;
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
  const [todayMinutes, setTodayMinutes] = useState(initialMinutes);
  const [xp, setXp] = useState(data.profile.xp || 2850);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((s) => {
        if (mode === 'pomodoro' && s <= 1) {
          setRunning(false);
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

  const studyHours = Math.max(1, Number((todayMinutes / 60).toFixed(1)));
  const topSubject = data.tasks[0]?.subject || subject;

  return (
    <div dir="rtl" className="space-y-3.5 min-w-0">
      {/* شريط العبارة التحفيزية وهدف اليوم */}
      <div className="scene-banner rounded-[18px] border border-white/10 px-4 py-3 md:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 relative overflow-hidden">
        <div className="absolute inset-0 grid-glow opacity-45 pointer-events-none" />

        <div className="hidden sm:block w-28 shrink-0" />

        <div className="relative flex items-center gap-2 min-w-0 text-center">
          <Sparkles size={16} className="text-amber-300 shrink-0" />
          <span className="font-bold text-sm text-slate-100 truncate">
            &ldquo;كل دقيقة مذاكرة .. تقربك من أهدافك&rdquo;
          </span>
        </div>

        <div className="relative flex items-center gap-2.5 shrink-0">
          <div className="text-right">
            <div className="text-[10px] muted whitespace-nowrap">هدفك اليومي</div>
            <div className="text-base font-extrabold tabular-nums whitespace-nowrap leading-tight">
              120 <span className="text-[11px] muted font-normal">دقيقة</span>
            </div>
          </div>
          <div
            className="w-11 h-11 rounded-full p-[3.5px] shrink-0"
            style={{
              background: `conic-gradient(#35d6b6 0 ${dailyPct}%,#24384a ${dailyPct}% 100%)`,
            }}
          >
            <div className="w-full h-full rounded-full bg-[#0c1a29] grid place-items-center text-[10px] font-bold tabular-nums">
              {dailyPct}%
            </div>
          </div>
        </div>
      </div>

      {/* الصف الرئيسي: غرفتك الدراسية + مساعد AI جنباً إلى جنب على الديسكتوب */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.48fr_1fr] gap-3.5 min-w-0 items-stretch">
        <Panel className="flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] shrink-0" />
                <b className="text-sm whitespace-nowrap">غرفتك الدراسية</b>
              </div>

              <div className="flex rounded-full bg-black/30 p-1 text-[10px] shrink-0 border border-white/5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('pomodoro');
                    setSeconds(1500);
                    setRunning(false);
                  }}
                  className={`px-3 py-1 rounded-full whitespace-nowrap transition-colors ${
                    mode === 'pomodoro'
                      ? 'bg-gradient-to-l from-amber-300 to-amber-500 text-slate-900 font-bold'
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
                      ? 'bg-gradient-to-l from-amber-300 to-amber-500 text-slate-900 font-bold'
                      : 'text-slate-300'
                  }`}
                >
                  ⏱ Stopwatch
                </button>
              </div>
            </div>

            <div className="flex flex-col md:flex-row items-center gap-4 md:gap-5">
              {/* المؤقت الدائري */}
              <div
                className="relative w-44 h-44 xl:w-48 xl:h-48 shrink-0 rounded-full p-[7px] orb"
                style={{
                  background: `conic-gradient(#f0bd65 ${timerPct}%,#1b3444 ${timerPct}% 100%)`,
                }}
              >
                <div className="rounded-full w-full h-full bg-[#0b1725] flex flex-col items-center justify-center border border-white/5">
                  <div className="text-[11px] text-emerald-300 mb-1">
                    {mode === 'pomodoro' ? 'جلسة تركيز' : 'ساعة الإيقاف'}
                  </div>
                  <div className="text-[34px] xl:text-[38px] font-extrabold tabular-nums leading-none">
                    {fmt(seconds)}
                  </div>
                  <div className="text-[10px] muted mt-2">
                    {mode === 'pomodoro' ? '● Pomodoro' : '● Stopwatch'}
                  </div>
                </div>
                <div className="absolute top-3.5 right-1/2 translate-x-1/2 w-5 h-5 rounded-full bg-amber-300 text-slate-900 grid place-items-center">
                  {running ? <Pause size={10} /> : <Timer size={10} />}
                </div>
              </div>

              {/* أزرار الدقائق والتحكم والحقول */}
              <div className="flex-1 w-full min-w-0 space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  {[5, 10, 15].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSeconds((s) => Math.max(0, s + n * 60))}
                      className="soft-border rounded-xl py-1.5 hover:border-amber-300/40 transition-colors"
                    >
                      <b className="text-xs tabular-nums">+{n}</b>
                      <div className="text-[10px] muted">دقائق</div>
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRunning(!running)}
                    className="flex-1 rounded-xl gold-button py-2.5 flex items-center justify-center gap-2 text-xs font-bold whitespace-nowrap"
                  >
                    {running ? <Pause size={14} className="shrink-0" /> : <Play size={14} className="shrink-0" />}
                    <span>{running ? 'إيقاف مؤقت' : 'ابدأ التركيز'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="إعادة ضبط"
                    onClick={() => {
                      setRunning(false);
                      setSeconds(mode === 'pomodoro' ? 1500 : 0);
                    }}
                    className="px-2.5 rounded-xl soft-border shrink-0"
                  >
                    <RotateCcw size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={saveSession}
                    className="px-3 rounded-xl text-[11px] text-teal-200 border border-teal-300/20 bg-teal-300/10 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Save size={13} />
                    <span>{saving ? 'حفظ...' : 'حفظ'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="rounded-xl muted-panel p-2 min-w-0">
                    <div className="text-[9px] muted">المادة</div>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full bg-transparent text-[11px] mt-0.5 outline-none"
                    >
                      <option className="bg-slate-900">الرياضيات</option>
                      <option className="bg-slate-900">الفيزياء</option>
                      <option className="bg-slate-900">الكيمياء</option>
                      <option className="bg-slate-900">اللغة الإنجليزية</option>
                      <option className="bg-slate-900">الأحياء</option>
                      <option className="bg-slate-900">أخرى</option>
                    </select>
                  </label>

                  <div className="rounded-xl muted-panel p-2 min-w-0">
                    <div className="text-[9px] muted">الحالة</div>
                    <div className="text-[11px] mt-0.5 flex gap-1.5 items-center min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          running ? 'bg-emerald-400 animate-pulse' : 'bg-teal-400'
                        }`}
                      />
                      <span className="truncate">أذاكر بتركيز</span>
                    </div>
                  </div>

                  <label className="rounded-xl muted-panel p-2 min-w-0">
                    <div className="text-[9px] muted">الملخص · اختياري</div>
                    <input
                      value={summaryNote}
                      onChange={(e) => setSummaryNote(e.target.value)}
                      placeholder="اختياري..."
                      className="w-full bg-transparent text-[11px] mt-0.5 outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3.5 pt-3 border-t border-white/5">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="flex items-center gap-1.5">
                <Target size={14} className="text-amber-300 shrink-0" />
                <span>تقدمك اليوم</span>
              </span>
              <b className="tabular-nums">{dailyPct}%</b>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-teal-300 to-emerald-500 transition-all"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
            <div className="text-[10px] muted mt-1 tabular-nums">
              أنجزت {todayMinutes} من 120 دقيقة · {xp.toLocaleString('ar')} XP
            </div>
            {notice && <div className="mt-1.5 text-xs text-amber-200">{notice}</div>}
          </div>
        </Panel>

        {/* مساعد AI */}
        <Panel className="relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap justify-between items-center gap-1.5 mb-2.5">
              <b className="flex gap-1.5 items-center text-sm whitespace-nowrap">
                <Sparkles size={16} className="text-amber-300 shrink-0" />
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
                    className={`px-2 py-1 rounded-lg inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      aiTab === id
                        ? 'bg-white/10 text-amber-200 border border-white/15'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon size={11} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#101f31] border border-white/5 p-2.5 relative overflow-hidden">
              <div className="flex gap-2.5 items-center min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-200 to-blue-700 grid place-items-center text-slate-950 shadow-lg shrink-0">
                  <Brain size={20} />
                </div>
                <div className="min-w-0">
                  <b className="text-xs">مرحباً بك يا صديقي! ✨</b>
                  <p className="text-[11px] text-slate-300 leading-5">
                    كيف يمكنني مساعدتك اليوم؟
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 my-2.5">
              {aiPrompts.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setMessage(item.prompt)}
                  className="w-full text-right text-[11px] rounded-xl soft-border px-3 py-1.5 hover:border-amber-300/40 text-slate-200 truncate block transition-colors"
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
                className="min-w-0 flex-1 rounded-xl bg-black/25 border border-white/10 px-3 py-2 text-xs outline-none focus:border-teal-400/50"
              />
              <button
                type="submit"
                disabled={asking}
                aria-label="إرسال"
                className="w-10 shrink-0 rounded-xl gold-button grid place-items-center"
              >
                {asking ? <Loader2 size={15} className="animate-spin" /> : <Send size={14} />}
              </button>
            </form>

            {answer && (
              <div className="mt-2 p-2.5 rounded-xl muted-panel text-xs leading-5 whitespace-pre-wrap max-h-32 overflow-auto">
                {answer}
              </div>
            )}
          </div>
        </Panel>
      </div>

      {/* الصف السفلي: لوحة الترتيب + أسئلة الشلة (SOS) + المخطط الدراسي والتحليلات */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 min-w-0">
        <Panel>
          <div className="flex justify-between items-center gap-2 mb-3">
            <b className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
              <Trophy size={15} className="text-amber-300 shrink-0" />
              <span>لوحة الترتيب</span>
            </b>
            <Link href="/leaderboard" prefetch={true} className="text-[10px] text-amber-200 whitespace-nowrap shrink-0">
              الأسبوع الحالي <ArrowUpLeft size={11} className="inline" />
            </Link>
          </div>
          <div className="space-y-2">
            {data.leaderboard.slice(0, 3).map((u, i) => (
              <div key={u.id} className="flex items-center gap-2.5 min-w-0 rounded-xl bg-white/[0.02] p-1.5">
                <span className="text-[11px] muted w-4 tabular-nums shrink-0">{u.rank}</span>
                <div
                  className={`w-8 h-8 rounded-full grid place-items-center text-xs font-bold shrink-0 ${
                    i === 0 ? 'bg-amber-300/20 text-amber-200' : 'bg-slate-700'
                  }`}
                >
                  {u.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate">{u.name}</div>
                  <div className="text-[10px] muted tabular-nums">المستوى {Math.floor(u.xp / 1000)}</div>
                </div>
                <b className="text-xs gold-text tabular-nums whitespace-nowrap shrink-0">
                  {u.xp.toLocaleString('ar')} XP
                </b>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center gap-2 mb-2.5">
              <b className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
                <MessageSquarePlus size={15} className="text-amber-300 shrink-0" />
                <span>أسئلة الشلة (SOS)</span>
              </b>
              <Link href="/groups" prefetch={true} className="text-[10px] text-amber-200 whitespace-nowrap shrink-0">
                عرض الكل
              </Link>
            </div>

            <div className="space-y-2">
              <div className="rounded-xl muted-panel p-2.5">
                <div className="text-xs font-semibold truncate">ممكن شرح قاعدة المشتقات؟</div>
                <div className="text-[10px] muted mt-0.5 flex items-center justify-between gap-2">
                  <span>رياضيات · منذ 12 دقيقة</span>
                  <span className="text-teal-300">2 رد</span>
                </div>
              </div>
              <div className="rounded-xl muted-panel p-2.5">
                <div className="text-xs font-semibold truncate">أي المراجع أفضل للمذاكرة؟</div>
                <div className="text-[10px] muted mt-0.5 flex items-center justify-between gap-2">
                  <span>فيزياء · منذ 12 دقيقة</span>
                  <span className="text-teal-300">3 ردود</span>
                </div>
              </div>
            </div>
          </div>

          <Link
            href="/groups"
            prefetch={true}
            className="mt-2.5 block text-center rounded-xl gold-button py-2 text-xs whitespace-nowrap"
          >
            + اطرح سؤالاً جديداً
          </Link>
        </Panel>

        <Panel className="flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center gap-2 mb-2.5">
              <b className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
                <CalendarDays size={15} className="text-amber-300 shrink-0" />
                <span>المخطط الدراسي</span>
              </b>
              <Link href="/planner" prefetch={true} className="text-[10px] text-teal-300 whitespace-nowrap shrink-0">
                85% التزام
              </Link>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {WEEK_DAYS.map((d) => (
                <div key={d.day} className="rounded-lg bg-white/[0.03] py-1 px-0.5">
                  <div className="text-[9px] muted truncate">{d.day}</div>
                  <div
                    className={`w-2 h-2 rounded-full mx-auto mt-1 ${
                      d.state === 'study' ? 'bg-teal-300' : 'bg-amber-300'
                    }`}
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-[10px] muted px-1 mb-2.5">
              <span className="inline-flex items-center gap-1">
                <i className="w-2 h-2 rounded-full bg-teal-300 inline-block" /> مذاكرة
              </span>
              <span className="inline-flex items-center gap-1">
                <i className="w-2 h-2 rounded-full bg-amber-300 inline-block" /> استراحة
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-black/20 border border-white/5 p-2.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="muted flex items-center gap-1.5">
                <BarChart3 size={12} className="text-teal-300" /> ساعات المذاكرة
              </span>
              <b className="tabular-nums">{studyHours} h</b>
            </div>
            <div className="flex items-center justify-between">
              <span className="muted">المادة الأكثر مذاكرة</span>
              <b className="text-amber-200 truncate max-w-[120px]">{topSubject}</b>
            </div>
            <div className="flex items-center justify-between">
              <span className="muted flex items-center gap-1">
                <Flame size={12} className="text-orange-400" /> أيام متتالية
              </span>
              <b className="tabular-nums">{data.profile.streak} أيام</b>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}