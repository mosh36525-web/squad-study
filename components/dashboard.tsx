'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity, ArrowLeft, AudioLines, BookOpen, Check, ChevronLeft, CircleHelp,
  Coffee, Flame, Headphones, MessageCircle, Pause, Play, Plus, RotateCcw,
  Send, Sparkles, Star, Target, Timer, Trophy, Users, Volume2, VolumeX,
  Zap, Loader2, Copy, Trash2, Save, Crown,
} from 'lucide-react';
import type { DashboardData } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';

type AiTab = 'explain' | 'summary' | 'quiz';
type PresencePlayer = { [key: string]: unknown; id: string; name: string; status: 'focus' | 'ready' | 'leader'; online_at: string };
type LocalSession = { subject: string; minutes: number; earned: number; completedAt: string };

function isLocalSession(value: unknown): value is LocalSession {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  return typeof row.subject === 'string' && typeof row.minutes === 'number' && typeof row.earned === 'number' && typeof row.completedAt === 'string';
}

const SUBJECTS = ['الرياضيات', 'الفيزياء', 'الكيمياء', 'اللغة الإنجليزية', 'الأحياء', 'أخرى'];
const XP_PER_LEVEL = 500;
const formatTime = (seconds: number): string => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`glass relative min-w-0 overflow-hidden rounded-3xl border border-white/[0.08] p-4 md:p-5 ${className}`}>{children}</section>;
}

function ProgressBar({ value, color = 'from-teal-300 to-emerald-400' }: { value: number; color?: string }) {
  return <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full bg-gradient-to-l ${color} transition-all duration-500`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

export function Dashboard({ data }: { data: DashboardData }) {
  const db = useMemo(() => createClient(), []);
  const [seconds, setSeconds] = useState(25 * 60);
  const [duration, setDuration] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState<'pomodoro' | 'stopwatch'>('pomodoro');
  const [subject, setSubject] = useState('الرياضيات');
  const [goal, setGoal] = useState('إنهاء الجزء المحدد من الدرس');
  const [todayMinutes, setTodayMinutes] = useState(data.todayMinutes);
  const [xp, setXp] = useState(data.profile.xp ?? 0);
  const [streak, setStreak] = useState(data.profile.streak ?? 0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [players, setPlayers] = useState<PresencePlayer[]>([]);
  const [cheer, setCheer] = useState('');
  const [aiTab, setAiTab] = useState<AiTab>('explain');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [questMinutes] = useState(120);
  const audioRef = useRef<AudioContext | null>(null);
  const ambientRef = useRef<{ stop: () => void } | null>(null);

  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const levelProgress = (xp % XP_PER_LEVEL) / XP_PER_LEVEL * 100;
  const dailyProgress = Math.min(100, todayMinutes / 120 * 100);
  const questProgress = Math.min(100, todayMinutes / questMinutes * 100);
  const roomId = data.groups[0]?.id ?? 'lobby';

  const playChime = useCallback(() => {
    if (!soundOn || typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext;
      const ctx = audioRef.current ?? new Ctx();
      audioRef.current = ctx;
      if (ctx.state === 'suspended') void ctx.resume();
      [523.25, 659.25, 783.99].forEach((frequency, index) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + index * 0.16;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.055, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
        oscillator.connect(gain); gain.connect(ctx.destination);
        oscillator.start(start); oscillator.stop(start + 0.44);
      });
    } catch { /* الصوت اختياري وقد تمنعه إعدادات المتصفح */ }
  }, [soundOn]);

  useEffect(() => {
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem('squad-study-local-sessions') ?? '[]');
      if (!Array.isArray(parsed)) return;
      const today = new Date().toDateString();
      const localRows = (parsed as unknown[]).filter(isLocalSession).filter((row) => new Date(row.completedAt).toDateString() === today);
      const localMinutes = localRows.reduce((total, row) => total + row.minutes, 0);
      const localXp = localRows.reduce((total, row) => total + row.earned, 0);
      if (localMinutes > 0) setTodayMinutes((current) => current + localMinutes);
      if (localXp > 0) setXp((current) => current + localXp);
    } catch { /* تجاهل بيانات محلية تالفة أو تخزينًا غير متاح */ }
  }, []);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setSeconds((current) => {
        if (mode === 'pomodoro' && current <= 1) {
          setRunning(false);
          playChime();
          setNotice('انتهت جولة التركيز! احفظ جلستك ثم خذ استراحة.');
          return 0;
        }
        return mode === 'pomodoro' ? current - 1 : current + 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running, mode, playChime]);

  useEffect(() => {
    let channel: ReturnType<NonNullable<typeof db>['channel']> | null = null;
    let active = true;
    if (!db) return;
    void db.auth.getUser().then(({ data: auth }) => {
      if (!active) return;
      const user = auth.user;
      if (!user) return;
      channel = db.channel(`study-room:${roomId}`, { config: { presence: { key: user.id }, broadcast: { self: true } } });
      channel.on('presence', { event: 'sync' }, () => {
        if (!channel) return;
        const state = channel.presenceState<PresencePlayer>();
        const all = Object.values(state).flat().filter((p) => p.id !== user.id);
        setPlayers(all);
      }).on('broadcast', { event: 'cheer' }, ({ payload }) => {
        const item = payload as { text?: string; name?: string };
        if (item.text) setCheer(`${item.name ?? 'أحد أفراد الشلة'}: ${item.text}`);
      });
      void channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          setNotice('متصل بنبض الشلة المباشر.');
        }
      });
    });
    return () => { active = false; if (channel) void db.removeChannel(channel); };
  }, [db, roomId]);



  useEffect(() => {
    if (!ambientOn) {
      ambientRef.current?.stop(); ambientRef.current = null; return;
    }
    try {
      const ctx = audioRef.current ?? new AudioContext(); audioRef.current = ctx;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      let previous = 0;
      for (let i = 0; i < samples.length; i += 1) { const white = Math.random() * 2 - 1; previous = (previous + 0.025 * white) / 1.025; samples[i] = previous * 0.13; }
      const source = ctx.createBufferSource(); source.buffer = buffer; source.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 380;
      const gain = ctx.createGain(); gain.gain.value = 0.12;
      source.connect(filter); filter.connect(gain); gain.connect(ctx.destination); source.start();
      ambientRef.current = { stop: () => { source.stop(); source.disconnect(); filter.disconnect(); gain.disconnect(); } };
    } catch { setAmbientOn(false); }
    return () => { ambientRef.current?.stop(); ambientRef.current = null; };
  }, [ambientOn]);

  useEffect(() => () => { ambientRef.current?.stop(); if (audioRef.current) void audioRef.current.close(); }, []);

  async function saveSession() {
    const elapsed = mode === 'pomodoro' ? duration - seconds : seconds;
    const minutes = Math.floor(elapsed / 60);
    if (minutes < 1) { setNotice('أكمل دقيقة واحدة على الأقل قبل حفظ الجولة.'); return; }
    setSaving(true); setNotice('');
    const earned = minutes * 2;
    let persisted = false;
    if (db) {
      const { data: auth } = await db.auth.getUser();
      if (auth.user) {
        const { error } = await db.from('study_sessions').insert({ user_id: auth.user.id, subject, duration_minutes: minutes, session_type: mode });
        if (!error) {
          persisted = true;
          const { data: profile } = await db.from('profiles').select('xp,streak').eq('id', auth.user.id).maybeSingle();
          if (profile) { setXp(Number(profile.xp) || xp + earned); setStreak(Number(profile.streak) || streak); }
        } else { setNotice(`تعذر الحفظ على الخادم: ${error.message}. تم الاحتفاظ بالجلسة محليًا.`); }
      }
    }
    if (!persisted) {
      const nextXp = xp + earned; setXp(nextXp);
      try {
        const key = 'squad-study-local-sessions';
        const previous: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]');
        const rows = Array.isArray(previous) ? previous : [];
        window.localStorage.setItem(key, JSON.stringify([...rows, { subject, minutes, earned, completedAt: new Date().toISOString() }]));
      } catch { /* التخزين المحلي قد يكون معطلاً */ }
    }
    setTodayMinutes((value) => value + minutes);
    setRunning(false); setSeconds(mode === 'pomodoro' ? duration : 0);
    setNotice(`تم حفظ ${minutes} دقيقة وإضافة ${earned} XP${persisted ? ' في حسابك' : ' محليًا'}.`);
    setSaving(false);
    window.dispatchEvent(new CustomEvent('squad-stats-updated', { detail: { xp: xp + earned } }));
  }

  async function sendCheer(text: string) {
    setCheer(`أنت: ${text}`);
    if (db) {
      const channel = db.channel(`study-room:${roomId}`);
      await channel.send({ type: 'broadcast', event: 'cheer', payload: { text, name: data.profile.full_name || 'لاعب' } });
      void db.removeChannel(channel);
    }
  }

  async function askAI(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!aiPrompt.trim()) return;
    setAiLoading(true); setAiAnswer('');
    const prefix = aiTab === 'explain' ? 'اشرح شرحًا مبسطًا مع مثال: ' : aiTab === 'summary' ? 'اكتب ملخصًا منظمًا لأهم الأفكار: ' : 'أنشئ اختبارًا قصيرًا مع الإجابات في النهاية: ';
    try {
      const response = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `${prefix}${aiPrompt} — المادة: ${subject}` }) });
      const result: { answer?: string; error?: string } = await response.json();
      setAiAnswer(result.answer ?? result.error ?? 'لم تصل إجابة من المساعد.');
    } catch { setAiAnswer('تعذر الاتصال بالمساعد حاليًا.'); }
    finally { setAiLoading(false); }
  }

  async function copyAnswer() { if (aiAnswer) { try { await navigator.clipboard.writeText(aiAnswer); setNotice('تم نسخ إجابة المساعد.'); } catch { setNotice('تعذر النسخ من المتصفح.'); } } }

  const playersShown = players.slice(0, 5);
  const memberCount = players.length;

  return (
    <div dir="rtl" className="dashboard-shell min-w-0 text-slate-100">
      <section className="dashboard-hero relative overflow-hidden rounded-3xl border border-teal-300/15 bg-gradient-to-l from-[#123444] via-[#102536] to-[#111b2b] p-4 md:p-5">
        <div className="pointer-events-none absolute -left-12 -top-16 h-56 w-56 rounded-full bg-teal-300/10 blur-3xl" />
        <div className="relative grid gap-4 md:grid-cols-[1.3fr_1fr] md:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-teal-200"><Sparkles size={15} /> ساحة الشلة — العب وتعلّم مع فريقك</div>
            <h1 className="text-xl font-black md:text-2xl">كل جولة تقرّبكم من القمة <span className="text-amber-300">✦</span></h1>
            <p className="mt-1 max-w-xl text-xs leading-6 text-slate-300">اجمعوا دقائق التركيز، شجّعوا بعض، وافتحوا مستويات جديدة مع كل إنجاز.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-lg font-black text-slate-950">{level}</div>
                <div><div className="text-[10px] text-slate-400">مستواك الحالي</div><div className="font-extrabold">المستوى {level}</div><div className="mt-0.5 text-[10px] text-amber-200">{xp.toLocaleString('ar')} XP</div></div>
              </div>
              <div className="text-left"><div className="flex items-center justify-end gap-1 text-sm font-black tabular-nums"><Flame size={15} className="text-orange-400" /> {streak}</div><div className="text-[10px] text-slate-400">يوم متواصل</div></div>
            </div>
            <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400"><span>التقدم للمستوى {level + 1}</span><span className="tabular-nums">{xp % XP_PER_LEVEL} / {XP_PER_LEVEL} XP</span></div>
            <div className="mt-1.5"><ProgressBar value={levelProgress} color="from-amber-300 to-orange-400" /></div>
          </div>
        </div>
      </section>

      <Panel className="dashboard-party !p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><div className="flex items-center gap-2 font-extrabold"><Users size={17} className="text-teal-300" /> الشلة أونلاين الآن</div><p className="mt-1 text-[10px] text-slate-400">حالة الفريق تتحدث تلقائيًا عند الاتصال بالغرفة.</p></div>
          <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-bold text-emerald-200"><span className="ml-1 inline-block h-2 w-2 rounded-full bg-emerald-400" /> {memberCount} في الروم الآن</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex -space-x-2 space-x-reverse">
            <div className="grid h-10 w-10 place-items-center rounded-full border-2 border-[#152636] bg-teal-400/20 text-xs font-black text-teal-100" title="أنت">أنت</div>
            {playersShown.map((player) => <div key={player.id} title={player.name} className="grid h-10 w-10 place-items-center rounded-full border-2 border-[#152636] bg-indigo-400/20 text-sm font-bold">{player.name.slice(0, 1)}</div>)}
          </div>
          <div className="min-w-0 flex-1 text-xs text-slate-300">{playersShown.length ? playersShown.map((p) => <span key={p.id} className="ml-2 inline-flex items-center gap-1"><span className={`h-1.5 w-1.5 rounded-full ${p.status === 'focus' ? 'bg-amber-300' : p.status === 'leader' ? 'bg-violet-300' : 'bg-emerald-400'}`} />{p.name}<span className="text-slate-500">{p.status === 'focus' ? 'في جولة تركيز' : p.status === 'leader' ? 'متصدر' : 'جاهز'}</span></span>) : 'بانتظار انضمام بقية أفراد الشلة...'}</div>
          <Link href="/study-room" title="افتح غرفة الشلة للشات والمايك" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-teal-300 to-emerald-400 px-4 py-3 text-xs font-black text-slate-950 transition hover:brightness-110 sm:w-auto"><Headphones size={15} /> دخول الروم مع الشلة: شات + مايك <ArrowLeft size={14} /></Link>
        </div>
      </Panel>

      <div className="dashboard-main-grid grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Panel className="dashboard-focus space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="flex items-center gap-2 font-extrabold"><Timer size={17} className="text-amber-300" /> ساحة التركيز الجماعي</div><p className="mt-1 text-[10px] text-slate-400">ابدأ جولتك وسجّل إنجازك لتحصل على نقاط الخبرة.</p></div><div className="flex rounded-xl border border-white/10 bg-black/20 p-1 text-[10px]"><button title="جلسة بوقت محدد" onClick={() => { setMode('pomodoro'); setDuration(25 * 60); setSeconds(25 * 60); setRunning(false); }} className={`rounded-lg px-3 py-1.5 ${mode === 'pomodoro' ? 'bg-amber-300/20 text-amber-200' : 'text-slate-400'}`}>Pomodoro</button><button title="عدّ الوقت بدون حد زمني" onClick={() => { setMode('stopwatch'); setSeconds(0); setRunning(false); }} className={`rounded-lg px-3 py-1.5 ${mode === 'stopwatch' ? 'bg-amber-300/20 text-amber-200' : 'text-slate-400'}`}>Stopwatch</button></div></div>
          <div className="grid items-center gap-4 md:grid-cols-[1fr_auto]">
            <div className="order-2 space-y-3 md:order-1">
              <div className="grid grid-cols-3 gap-2">{[5, 10, 15].map((n) => <button key={n} title={`إضافة ${n} دقائق إلى المؤقت`} onClick={() => { setDuration((v) => v + n * 60); setSeconds((v) => v + n * 60); }} className="rounded-xl border border-white/10 bg-white/[0.035] py-2 text-xs font-bold transition hover:border-amber-300/40"><Plus size={12} className="ml-1 inline" />{n} دقائق</button>)}</div>
              <div className="flex flex-wrap gap-2"><label className="min-w-[140px] flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-[10px] text-slate-400">المادة<select value={subject} onChange={(e) => setSubject(e.target.value)} className="mt-1 block w-full bg-transparent text-xs font-bold text-slate-100 outline-none">{SUBJECTS.map((s) => <option key={s} value={s} className="bg-slate-900">{s}</option>)}</select></label><label className="min-w-[170px] flex-[2] rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-[10px] text-slate-400">هدف الجولة<input value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={120} placeholder="مثال: حل 10 مسائل" className="mt-1 block w-full bg-transparent text-xs font-semibold text-slate-100 outline-none placeholder:text-slate-600" /></label></div>
              <div className="flex flex-wrap gap-2"><button onClick={() => setRunning((v) => !v)} className="flex min-w-[145px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-amber-300 to-orange-400 px-4 py-3 text-xs font-black text-slate-950">{running ? <Pause size={15} /> : <Play size={15} />}{running ? 'إيقاف مؤقت' : 'ابدأ جولة التركيز'}</button><button title="إعادة المؤقت إلى البداية" onClick={() => { setRunning(false); setSeconds(mode === 'pomodoro' ? duration : 0); }} className="rounded-xl border border-white/10 px-3 text-slate-300 hover:bg-white/5"><RotateCcw size={16} /></button><button disabled={saving} onClick={() => void saveSession()} title="حفظ دقائق الجولة وإضافة XP" className="inline-flex items-center gap-2 rounded-xl border border-teal-300/20 bg-teal-300/10 px-4 text-xs font-bold text-teal-100 disabled:opacity-50"><Save size={15} />{saving ? 'جارٍ الحفظ' : 'حفظ الجلسة'}</button></div>
              <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-400"><button onClick={() => setAmbientOn((v) => !v)} title="تشغيل أو إيقاف صوت خلفية هادئ" className="inline-flex items-center gap-1.5">{ambientOn ? <Volume2 size={14} className="text-teal-300" /> : <VolumeX size={14} />} صوت الخلفية {ambientOn ? 'مفعّل' : 'متوقف'}</button><button onClick={() => setSoundOn((v) => !v)} title="تشغيل أو كتم تنبيه نهاية الجولة" className="inline-flex items-center gap-1.5">{soundOn ? <AudioLines size={14} /> : <VolumeX size={14} />} تنبيه النهاية {soundOn ? 'مفعّل' : 'مكتوم'}</button></div>
            </div>
            <div className="order-1 mx-auto md:order-2"><div className="relative grid h-44 w-44 place-items-center rounded-full p-2" style={{ background: `conic-gradient(#f6c66b ${mode === 'pomodoro' ? (duration - seconds) / Math.max(duration, 1) * 100 : seconds / 3600 * 100}%, #26394a 0)` }}><div className="grid h-full w-full place-items-center rounded-full border border-white/10 bg-[#0b1927]"><div className="text-center"><div className="text-4xl font-black tabular-nums tracking-tight">{formatTime(seconds)}</div><div className="mt-2 text-[10px] font-bold text-amber-200">{mode === 'pomodoro' ? 'وقت التركيز' : 'ساعة الإيقاف'}</div><div className="mt-1 text-[9px] text-slate-500">{running ? '● الجولة نشطة' : 'جاهز للانطلاق'}</div></div></div></div></div>
          </div>
          {notice && <div role="status" className="rounded-xl border border-teal-300/15 bg-teal-300/10 px-3 py-2 text-xs text-teal-100">{notice}</div>}
          <div className="border-t border-white/10 pt-3"><div className="mb-2 flex items-center justify-between text-xs"><span className="flex items-center gap-2 font-bold"><Target size={14} className="text-teal-300" /> هدفك اليومي</span><span className="tabular-nums text-slate-300">{todayMinutes} / 120 دقيقة</span></div><ProgressBar value={dailyProgress} /><div className="mt-2 flex justify-between text-[10px] text-slate-500"><span>كل دقيقة تقرّبك من هدفك</span><span>{Math.round(dailyProgress)}%</span></div></div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/15 bg-amber-300/[0.06] p-3"><div className="flex items-center gap-2 text-xs"><Coffee size={16} className="text-amber-300" /><span>أنهيت الجولة؟ خذ استراحة قصيرة.</span></div><button onClick={() => { setMode('pomodoro'); setDuration(5 * 60); setSeconds(5 * 60); setRunning(true); setNotice('بدأت استراحة 5 دقائق.'); }} className="rounded-lg border border-amber-300/20 px-3 py-1.5 text-[10px] font-bold text-amber-100">ابدأ استراحة 5 دقائق</button></div>
        </Panel>

        <div className="dashboard-side space-y-4">
          <Panel className="dashboard-cheers">
            <div className="flex items-center justify-between"><div className="flex items-center gap-2 font-extrabold"><Zap size={17} className="text-amber-300" /> نبض الشلة السريع</div><span className="text-[10px] text-slate-500">تفاعل لحظي</span></div>
            <div className="mt-3 grid grid-cols-3 gap-2">{[{ label: 'يلا نبدأ!', icon: '🚀' }, { label: 'كفو عليك!', icon: '👏' }, { label: 'جولة جديدة؟', icon: '⚡' }].map((item) => <button key={item.label} onClick={() => void sendCheer(item.label)} title={`إرسال تشجيع للشلة: ${item.label}`} className="rounded-xl border border-white/10 bg-white/[0.035] px-2 py-3 text-center transition hover:border-teal-300/30 hover:bg-teal-300/10"><span className="block text-xl">{item.icon}</span><span className="mt-1 block text-[10px] font-bold">{item.label}</span></button>)}</div>
            {cheer && <div role="status" className="mt-3 rounded-lg bg-teal-300/10 px-3 py-2 text-xs text-teal-100">{cheer}</div>}
          </Panel>
          <Panel className="dashboard-quest">
            <div className="flex items-center gap-2 font-extrabold"><Trophy size={17} className="text-amber-300" /> مهمة الشلة المشتركة</div>
            <div className="mt-3 rounded-2xl border border-amber-300/15 bg-gradient-to-bl from-amber-300/10 to-transparent p-3"><div className="flex items-start justify-between gap-2"><div><div className="text-xs font-black">تحدي الـ 120 دقيقة</div><p className="mt-1 text-[10px] leading-5 text-slate-400">اجمعوا ساعتين تركيز اليوم لفتح مكافأة الفريق.</p></div><div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-300/15 text-amber-200"><Crown size={18} /></div></div><div className="mt-3 flex justify-between text-[10px] text-slate-400"><span>تقدمك المسجل</span><b className="tabular-nums text-amber-100">{todayMinutes} / {questMinutes} د</b></div><div className="mt-1.5"><ProgressBar value={questProgress} color="from-amber-300 to-orange-400" /></div><div className="mt-2 text-[10px] text-amber-200">المكافأة: +50 XP عند إكمال التحدي</div></div>
          </Panel>
          <Panel className="dashboard-ai">
            <div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2 font-extrabold"><Sparkles size={17} className="text-violet-300" /> مساعد AI السريع</div><span className="text-[10px] text-slate-500">رفيق المذاكرة</span></div>
            <div className="mb-3 flex rounded-xl border border-white/10 bg-black/20 p-1">{([{ id: 'explain', label: 'شرح' }, { id: 'summary', label: 'ملخص' }, { id: 'quiz', label: 'اختبار' }] as const).map((tab) => <button key={tab.id} onClick={() => setAiTab(tab.id)} className={`flex-1 rounded-lg py-2 text-[10px] font-bold ${aiTab === tab.id ? 'bg-violet-400/15 text-violet-200' : 'text-slate-400'}`}>{tab.label}</button>)}</div>
            <form onSubmit={(e) => void askAI(e)} className="space-y-2"><textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} rows={2} placeholder={aiTab === 'explain' ? 'ما الموضوع الذي تريد شرحه؟' : aiTab === 'summary' ? 'ما الدرس الذي تريد تلخيصه؟' : 'ما الموضوع الذي تريد الاختبار فيه؟'} className="w-full resize-y rounded-xl border border-white/10 bg-black/20 p-3 text-xs outline-none focus:border-violet-300/40" /><button disabled={aiLoading || !aiPrompt.trim()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-400/15 py-2.5 text-xs font-bold text-violet-100 disabled:opacity-50">{aiLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} {aiLoading ? 'جارٍ إعداد الإجابة...' : 'اطلب من المساعد'}</button></form>
            {aiAnswer && <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3"><div className="max-h-52 overflow-y-auto whitespace-pre-wrap text-xs leading-6 text-slate-200">{aiAnswer}</div><div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-2"><button onClick={() => { setGoal(aiAnswer.slice(0, 120)); setNotice('تمت إضافة بداية الإجابة إلى هدف الجولة.'); }} className="rounded-lg bg-teal-300/10 px-2.5 py-1.5 text-[10px] text-teal-100">إضافة للهدف</button><button onClick={() => void copyAnswer()} className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-[10px]"><Copy size={11} /> نسخ</button><button onClick={() => setAiAnswer('')} className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-[10px]"><Trash2 size={11} /> مسح</button></div></div>}
          </Panel>
        </div>
      </div>
      <div className="dashboard-footer flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-slate-500"><span className="flex items-center gap-1"><Star size={12} className="text-amber-300" /> {xp.toLocaleString('ar')} XP مكتسبة</span><Link href="/study-room" className="inline-flex items-center gap-1 text-teal-200 hover:text-teal-100">افتح غرفة الشلة كاملة <ChevronLeft size={13} /></Link></div>
    </div>
  );
}
