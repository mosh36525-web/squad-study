'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Timer,
  Target,
  ArrowUpLeft,
  Play,
  Pause,
  Plus,
  CalendarDays,
  Trophy,
  Flame,
  CheckCircle2,
  Send,
  Sparkles,
  Clock3,
  Users,
  RotateCcw,
  Brain,
  Loader2,
  Save,
} from 'lucide-react';
import type { DashboardData } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`glass rounded-[20px] p-4 md:p-5 min-w-0 ${className}`}>{children}</section>;
}

export function Dashboard({ data }: { data: DashboardData }) {
  const [seconds, setSeconds] = useState(1500);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState<'pomodoro' | 'stopwatch'>('pomodoro');
  const [subject, setSubject] = useState('الرياضيات');
  const [message, setMessage] = useState('');
  const [answer, setAnswer] = useState('');
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [tasks, setTasks] = useState(data.tasks);
  const [newTask, setNewTask] = useState('');
  const [showTask, setShowTask] = useState(false);
  const [todayMinutes, setTodayMinutes] = useState(data.todayMinutes);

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

  const completed = tasks.filter((t) => t.completed).length;
  const dailyPct = Math.min(100, Math.round((todayMinutes / 120) * 100));

  async function saveSession() {
    const minutes = Math.max(1, Math.floor((mode === 'pomodoro' ? 1500 - seconds : seconds) / 60));
    if (mode === 'pomodoro' && seconds === 1500) {
      setNotice('ابدأ الجلسة أولاً قبل الحفظ.');
      return;
    }
    setSaving(true);
    const db = createClient();
    if (db) {
      const { data: { user } } = await db.auth.getUser();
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
        await db.from('profiles').update({ xp: (data.profile.xp || 0) + minutes * 2 }).eq('id', user.id);
      }
    }
    setTodayMinutes((v) => v + minutes);
    setNotice(`تم حفظ جلسة ${minutes} دقيقة وإضافة نقاط الخبرة!`);
    setRunning(false);
    setSeconds(mode === 'pomodoro' ? 1500 : 0);
    setSaving(false);
  }

  async function askAI(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setAsking(true);
    setAnswer('');
    try {
      const r = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const j = await r.json();
      setAnswer(j.answer || j.error || 'لم أتمكن من إنشاء إجابة.');
    } catch {
      setAnswer('تعذر الاتصال بالمساعد حالياً.');
    } finally {
      setAsking(false);
    }
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTask.trim()) return;
    const db = createClient();
    let task: any = { id: crypto.randomUUID(), title: newTask, subject, completed: false };
    if (db) {
      const { data: { user } } = await db.auth.getUser();
      if (user) {
        const { data: created, error } = await db
          .from('tasks')
          .insert({ user_id: user.id, title: newTask, subject })
          .select()
          .single();
        if (error) {
          setNotice('تعذرت إضافة المهمة.');
          return;
        }
        task = created;
      }
    }
    setTasks((v) => [task, ...v]);
    setNewTask('');
    setShowTask(false);
  }

  async function toggleTask(id: string, checked: boolean) {
    const db = createClient();
    if (db) {
      const { data: { user } } = await db.auth.getUser();
      if (user) await db.from('tasks').update({ completed: checked }).eq('id', id).eq('user_id', user.id);
    }
    setTasks((v) => v.map((t) => (t.id === id ? { ...t, completed: checked } : t)));
  }

  const suggestions = [
    'اشرح لي هذا الموضوع ببساطة',
    'لخص أهم النقاط',
    'اختبر معلوماتي',
    'أنشئ خطة مذاكرة',
  ];

  return (
    <div className="space-y-4 min-w-0">
      <div className="scene-banner rounded-[20px] border border-white/10 p-4 md:p-5 flex flex-col md:flex-row items-center justify-between gap-4 min-h-[92px] relative overflow-hidden">
        <div className="absolute inset-0 grid-glow opacity-50 pointer-events-none" />
        <div className="relative flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-amber-300/15 border border-amber-200/20 grid place-items-center text-amber-200 shrink-0">
            <Sparkles size={19} />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm">كل دقيقة مذاكرة.. تقرّبك من أهدافك</div>
            <div className="text-[10px] text-slate-300/70 mt-1">استمر، أنت تبني عادة تصنع الفرق 🌿</div>
          </div>
        </div>

        <div className="relative flex items-center gap-3 shrink-0">
          <div className="text-left">
            <div className="text-[10px] muted whitespace-nowrap">هدفك اليومي</div>
            <div className="text-xl font-extrabold tabular-nums whitespace-nowrap">
              120 <span className="text-xs muted font-normal">دقيقة</span>
            </div>
          </div>
          <div
            className="w-14 h-14 rounded-full p-[4px] shrink-0"
            style={{ background: 'conic-gradient(#35d6b6 0 75%,#24384a 75% 100%)' }}
          >
            <div className="w-full h-full rounded-full bg-[#0c1a29] grid place-items-center text-xs font-bold tabular-nums">
              75%
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.75fr_1fr] gap-4 min-w-0">
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] shrink-0" />
              <b className="text-sm whitespace-nowrap">غرفتك الدراسية</b>
            </div>
            <div className="flex rounded-full bg-black/25 p-1 text-[10px] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMode('pomodoro');
                  setSeconds(1500);
                  setRunning(false);
                }}
                className={`px-3 py-2 rounded-full whitespace-nowrap transition-colors ${
                  mode === 'pomodoro'
                    ? 'bg-gradient-to-l from-amber-300 to-amber-500 text-slate-900 font-bold'
                    : ''
                }`}
              >
                ◷ Pomodoro
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('stopwatch');
                  setSeconds(0);
                  setRunning(false);
                }}
                className={`px-3 py-2 rounded-full whitespace-nowrap transition-colors ${
                  mode === 'stopwatch'
                    ? 'bg-gradient-to-l from-amber-300 to-amber-500 text-slate-900 font-bold'
                    : ''
                }`}
              >
                Stopwatch
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-center gap-5 md:gap-7">
            <div
              className="relative w-48 h-48 shrink-0 rounded-full p-[8px] orb"
              style={{
                background: `conic-gradient(#f0bd65 ${timerPct}%,#1b3444 ${timerPct}% 100%)`,
              }}
            >
              <div className="rounded-full w-full h-full bg-[#0b1725] flex flex-col items-center justify-center border border-white/5">
                <div className="text-[11px] text-emerald-300 mb-2">
                  {mode === 'pomodoro' ? 'جلسة تركيز' : 'ساعة الإيقاف'}
                </div>
                <div className="text-[38px] font-extrabold tabular-nums leading-none">{fmt(seconds)}</div>
                <div className="text-[10px] muted mt-3">
                  {mode === 'pomodoro' ? '🍅 Pomodoro' : '⏱ Stopwatch'}
                </div>
              </div>
              <div className="absolute top-5 right-1/2 translate-x-1/2 w-5 h-5 rounded-full bg-amber-300 text-slate-900 grid place-items-center">
                {running ? <Pause size={10} /> : <Timer size={10} />}
              </div>
            </div>

            <div className="flex-1 w-full min-w-0">
              <div className="grid grid-cols-3 gap-2 mb-4">
                {[5, 10, 15].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSeconds((s) => Math.max(0, s + n * 60))}
                    className="soft-border rounded-xl py-2.5 hover:border-amber-300/40 transition-colors"
                  >
                    <b className="text-sm tabular-nums">+{n}</b>
                    <div className="text-[10px] muted">دقائق</div>
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRunning(!running)}
                  className="flex-1 rounded-xl gold-button py-3 flex items-center justify-center gap-2 text-sm whitespace-nowrap"
                >
                  {running ? <Pause size={16} className="shrink-0" /> : <Play size={16} className="shrink-0" />}
                  <span>{running ? 'إيقاف مؤقت' : 'ابدأ التركيز'}</span>
                </button>
                <button
                  type="button"
                  aria-label="إعادة ضبط"
                  onClick={() => {
                    setRunning(false);
                    setSeconds(mode === 'pomodoro' ? 1500 : 0);
                  }}
                  className="px-3 rounded-xl soft-border shrink-0"
                >
                  <RotateCcw size={16} />
                </button>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={saveSession}
                className="w-full mt-2 rounded-xl py-2.5 text-xs text-teal-200 border border-teal-300/20 bg-teal-300/5 flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Save size={14} className="shrink-0" />
                <span>{saving ? 'جارٍ الحفظ...' : 'إنهاء الجلسة وحفظها'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2 mt-3">
                <label className="rounded-xl muted-panel p-2.5 min-w-0">
                  <div className="text-[10px] muted">المادة</div>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full bg-transparent text-xs mt-1 outline-none"
                  >
                    <option className="bg-slate-900">الرياضيات</option>
                    <option className="bg-slate-900">الفيزياء</option>
                    <option className="bg-slate-900">الكيمياء</option>
                    <option className="bg-slate-900">اللغة الإنجليزية</option>
                    <option className="bg-slate-900">الأحياء</option>
                    <option className="bg-slate-900">أخرى</option>
                  </select>
                </label>

                <div className="rounded-xl muted-panel p-2.5 min-w-0">
                  <div className="text-[10px] muted">الحالة</div>
                  <div className="text-xs mt-1 flex gap-2 items-center min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        running ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                      }`}
                    />
                    <span className="truncate">{running ? 'في جلسة تركيز' : 'جاهز للتركيز'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/5">
            <div className="flex justify-between text-xs mb-2">
              <span className="flex items-center gap-2">
                <Target size={15} className="text-amber-300 shrink-0" />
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
            <div className="text-[10px] muted mt-2 tabular-nums">أنجزت {todayMinutes} من 120 دقيقة</div>
          </div>

          {notice && <div className="mt-3 text-xs text-amber-200">{notice}</div>}
        </Panel>

        <Panel className="relative overflow-hidden">
          <div className="flex justify-between items-center gap-2 mb-4">
            <b className="flex gap-2 items-center text-sm whitespace-nowrap">
              <Sparkles size={17} className="text-amber-300 shrink-0" />
              <span>مساعد AI</span>
            </b>
            <span className="text-[10px] text-teal-300 whitespace-nowrap">مساعدك الدراسي</span>
          </div>

          <div className="rounded-2xl bg-[#101f31] border border-white/5 p-3 min-h-28 relative overflow-hidden">
            <div className="absolute -left-5 -bottom-8 w-28 h-28 rounded-full bg-cyan-400/10 blur-2xl pointer-events-none" />
            <div className="flex gap-3 relative min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-200 to-blue-700 grid place-items-center text-slate-950 shadow-lg shrink-0">
                <Brain size={23} />
              </div>
              <div className="min-w-0">
                <b className="text-xs">مرحباً بك يا صديقي! ✨</b>
                <p className="text-[11px] text-slate-300 leading-6 mt-1">
                  أنا هنا لمساعدتك على الفهم والتخطيط والاستعداد للاختبارات.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 my-3">
            {suggestions.map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setMessage(x)}
                className="text-[10px] rounded-xl soft-border p-2 hover:border-amber-300/40 text-slate-300 truncate"
              >
                {x}
              </button>
            ))}
          </div>

          <form onSubmit={askAI} className="flex gap-2 min-w-0">
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="اكتب سؤالك هنا..."
              className="min-w-0 flex-1 rounded-xl bg-black/20 border border-white/10 px-3 py-3 text-xs outline-none focus:border-teal-400/50"
            />
            <button
              type="submit"
              disabled={asking}
              aria-label="إرسال"
              className="w-11 shrink-0 rounded-xl gold-button grid place-items-center"
            >
              {asking ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>

          {answer && (
            <div className="mt-3 p-3 rounded-xl muted-panel text-xs leading-6 whitespace-pre-wrap max-h-48 overflow-auto">
              {answer}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-w-0">
        <Panel>
          <div className="flex justify-between items-center gap-2 mb-4">
            <b className="flex items-center gap-2 text-sm whitespace-nowrap">
              <Trophy size={17} className="text-amber-300 shrink-0" />
              <span>لوحة الترتيب</span>
            </b>
            <Link href="/leaderboard" className="text-[10px] text-amber-200 whitespace-nowrap shrink-0">
              عرض الكل <ArrowUpLeft size={12} className="inline" />
            </Link>
          </div>
          <div className="space-y-3">
            {data.leaderboard.slice(0, 3).map((u, i) => (
              <div key={u.id} className="flex items-center gap-3 min-w-0">
                <span className="text-xs muted w-4 tabular-nums shrink-0">{u.rank}</span>
                <div
                  className={`w-9 h-9 rounded-full grid place-items-center font-bold shrink-0 ${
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

        <Panel>
          <div className="flex justify-between items-center gap-2 mb-4">
            <b className="flex items-center gap-2 text-sm whitespace-nowrap">
              <CalendarDays size={17} className="text-amber-300 shrink-0" />
              <span>مهام اليوم</span>
            </b>
            <button
              type="button"
              onClick={() => setShowTask((v) => !v)}
              className="text-[10px] text-amber-200 whitespace-nowrap shrink-0"
            >
              <Plus size={13} className="inline" /> إضافة مهمة
            </button>
          </div>

          {showTask && (
            <form onSubmit={addTask} className="flex gap-2 mb-3 min-w-0">
              <input
                autoFocus
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                placeholder="اكتب المهمة..."
                className="field text-xs min-w-0 flex-1"
              />
              <button type="submit" className="gold-button rounded-xl px-3 text-xs whitespace-nowrap shrink-0">
                إضافة
              </button>
            </form>
          )}

          <div className="space-y-3">
            {tasks.slice(0, 5).map((t) => (
              <label key={t.id} className="flex gap-2 items-start cursor-pointer min-w-0">
                <input
                  type="checkbox"
                  checked={t.completed}
                  onChange={(e) => toggleTask(t.id, e.target.checked)}
                  className="mt-1 accent-emerald-400 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className={`text-xs truncate ${t.completed ? 'line-through muted' : ''}`}>{t.title}</div>
                  <div className="text-[10px] muted mt-1 truncate">{t.subject || 'بدون مادة'}</div>
                </div>
              </label>
            ))}
          </div>

          <div className="mt-3 text-[10px] muted tabular-nums">
            أنجزت {completed} من {tasks.length} مهام
          </div>
        </Panel>

        <Panel>
          <div className="flex justify-between items-center gap-2 mb-4">
            <b className="flex items-center gap-2 text-sm whitespace-nowrap">
              <Users size={17} className="text-amber-300 shrink-0" />
              <span>مجموعاتك</span>
            </b>
            <Link href="/groups" className="text-[10px] text-amber-200 whitespace-nowrap shrink-0">
              اكتشف المزيد
            </Link>
          </div>

          {data.groups.slice(0, 3).map((g) => (
            <div key={g.id} className="flex items-center gap-3 mb-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-300/10 text-amber-200 grid place-items-center shrink-0">
                {g.icon || '✦'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate">{g.name}</div>
                <div className="text-[10px] muted truncate tabular-nums">
                  {g.members_count || 0} عضو · {g.subject}
                </div>
              </div>
            </div>
          ))}

          <Link
            href="/groups"
            className="block text-center rounded-xl soft-border py-2 text-xs mt-2 whitespace-nowrap"
          >
            <Plus size={13} className="inline" /> انضم لمجموعة
          </Link>
        </Panel>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 min-w-0">
        {[
          { label: 'وقت المذاكرة اليوم', value: `${todayMinutes} د`, icon: Clock3 },
          { label: 'سلسلة الاستمرارية', value: `${data.profile.streak} يوم`, icon: Flame },
          { label: 'نقاط الخبرة', value: data.profile.xp.toLocaleString('ar'), icon: Trophy },
          { label: 'المهام المكتملة', value: `${completed}/${tasks.length}`, icon: CheckCircle2 },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="glass rounded-2xl p-4 min-w-0">
            <Icon size={17} className="text-amber-300 mb-3 shrink-0" />
            <div className="text-xl font-extrabold tabular-nums truncate">{value}</div>
            <div className="text-[10px] muted mt-1 truncate">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}