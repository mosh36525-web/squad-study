'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AiCtx, Member, Profile } from '@/lib/types';
import { fileToDataUrl } from '@/lib/img';
import { tr, type K, type Lang } from '@/lib/i18n';
import { useLocal } from '@/lib/useLocal';
import { useRoom } from '@/lib/useRoom';
import { sendLocalWebPush, sendSquadWebPush, syncPushSubscription } from '@/lib/push';
import { SOUNDS, useAmbient } from '@/lib/ambient';
import { createSquad, getSquad, members as fetchMembers, pushProfile } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { effStreak, fmt, lvl, lvlBase, today, uid, ymd } from '@/lib/util';
import { Av, Card, Ring, Sheet } from './ui';
import RoomPanel from './RoomPanel';
import { AiPanel, Quiz } from './Ai';

type Data = {
  log: Record<string, number>;
  todos: Array<{ id: string; text: string; done: boolean }>;
  goals: Array<{ id: string; text: string; done?: boolean }>;
  session: { goal: string; subject: string };
  daily: { date: string; todos: number; quiz: boolean; claimed: string[] };
};
const INIT: Data = { log: {}, todos: [], goals: [], session: { goal: '', subject: '' }, daily: { date: '', todos: 0, quiz: false, claimed: [] } };
type PT = { mode: 'pomodoro' | 'stopwatch'; running: boolean; base: number; since: number; pomMin?: number };
type Panel = null | 'room' | 'ai' | 'shop' | 'settings' | 'quiz';
const INFINITE_TASK_POOL: Array<{ ar: string; en: string }> = [
  { ar: 'ذاكر فقرة واحدة بتركيز كامل لمدة 25 دقيقة', en: 'Study one topic with full focus for 25 minutes' },
  { ar: 'حل 5 أسئلة تدريبية دون فتح أي مصدر', en: 'Solve 5 practice questions without checking notes' },
  { ar: 'لخّص أهم 3 نقاط فهمتها في 4 أسطر', en: 'Summarize the top 3 key takeaways in 4 lines' },
  { ar: 'راجع الأخطاء اللي وقعت فيها آخر مرة', en: 'Review mistakes from your previous practice session' },
  { ar: 'اكتب تعريفات أو قوانين الدرس بخط يدك أو ملخص سريع', en: 'Write down key definitions or rules in your own words' },
  { ar: 'اشرح فكرة صعبة بصوت عالٍ كأنك بتشرحها لزميلك', en: 'Explain a tough concept out loud as if teaching a peer' },
  { ar: 'نظّم مكتبك أو شاشة المذاكرة وخلي قدامك المطلوب بس', en: 'Clear distractions and keep only active study materials open' },
  { ar: 'خد بريك قصير 5 دقايق وارجع لجولة تركيز جديدة', en: 'Take a short 5-minute break then start a fresh focus round' },
  { ar: 'حل سؤال تحدي واحد خارج النطاق المعتاد', en: 'Attempt one challenging question above your comfort level' },
  { ar: 'حدّد هدف الجلسة الجاية في جملة واحدة واضحة', en: 'Define the next session goal in one clear sentence' },
];

function pickNextInfiniteTask(existingTexts: string[], lang: string, seed: number): string {
  const normalizedExisting = new Set(existingTexts.map((t) => t.trim().toLowerCase()));
  for (let i = 0; i < INFINITE_TASK_POOL.length; i++) {
    const item = INFINITE_TASK_POOL[(seed + i) % INFINITE_TASK_POOL.length];
    const text = lang === 'ar' ? item.ar : item.en;
    if (!normalizedExisting.has(text.toLowerCase())) {
      return text;
    }
  }
  const fallbackItem = INFINITE_TASK_POOL[seed % INFINITE_TASK_POOL.length];
  const baseText = lang === 'ar' ? fallbackItem.ar : fallbackItem.en;
  return `${baseText} #${(seed % 90) + 2}`;
}

function replenishCompletedTodos(
  prevTodos: Array<{ id: string; text: string; done: boolean }>,
  nextTodos: Array<{ id: string; text: string; done: boolean }>,
  lang: string
): Array<{ id: string; text: string; done: boolean }> {
  let newlyCompleted = 0;
  for (const item of nextTodos) {
    const oldItem = prevTodos.find((x) => x.id === item.id);
    if (oldItem && !oldItem.done && item.done) {
      newlyCompleted += 1;
    }
  }
  if (newlyCompleted === 0) return nextTodos;

  const result = [...nextTodos];
  for (let k = 0; k < newlyCompleted; k++) {
    const activeTexts = result.filter((t) => !t.done).map((t) => t.text);
    const text = pickNextInfiniteTask(activeTexts, lang, Date.now() + result.length + k * 7);
    result.push({
      id: 'auto-' + Date.now() + '-' + k + '-' + Math.random().toString(36).slice(2, 6),
      text,
      done: false,
    });
  }
  return result;
}
function computeCurrentSeconds(pt: PT, nowMs: number): number {
  const base = typeof pt.base === "number" && Number.isFinite(pt.base) ? pt.base : 0;
  if (!pt.running || !pt.since) return Math.max(0, pt.mode === "pomodoro" ? base : base);
  const elapsed = Math.max(0, (nowMs - pt.since) / 1000);
  return pt.mode === "pomodoro" ? Math.max(0, base - elapsed) : Math.max(0, base + elapsed);
}

function loadSavedTimer(code: string): { pt: PT; pomMin: number } {
  const fallbackPom = 25;
  const fallbackPt: PT = { mode: 'pomodoro', running: false, base: fallbackPom * 60, since: 0, pomMin: fallbackPom };
  if (typeof window === 'undefined') return { pt: fallbackPt, pomMin: fallbackPom };
  try {
    const raw = window.localStorage.getItem('squad.timer.' + code);
    if (!raw) return { pt: fallbackPt, pomMin: fallbackPom };
    const parsed = JSON.parse(raw) as Partial<PT> & { savedAt?: number };
    const mode: PT['mode'] = parsed.mode === 'stopwatch' ? 'stopwatch' : 'pomodoro';
    const savedPomMin = typeof parsed.pomMin === 'number' && parsed.pomMin > 0 ? parsed.pomMin : fallbackPom;
    const rawBase = typeof parsed.base === 'number' && Number.isFinite(parsed.base) ? parsed.base : savedPomMin * 60;
    const wasRunning = Boolean(parsed.running);
    const since = typeof parsed.since === 'number' && parsed.since > 0 ? parsed.since : 0;
    const refTime = typeof parsed.savedAt === 'number' && parsed.savedAt > since ? parsed.savedAt : Date.now();
    const elapsed = wasRunning && since > 0 ? Math.max(0, (refTime - since) / 1000) : 0;
    const liveSec = wasRunning
      ? (mode === 'pomodoro' ? Math.max(0, rawBase - elapsed) : Math.max(0, rawBase + elapsed))
      : (mode === 'pomodoro' ? Math.max(0, rawBase - elapsed) : Math.max(0, rawBase + elapsed));
    const safeSec = mode === 'pomodoro' && !wasRunning && liveSec <= 0 ? savedPomMin * 60 : liveSec;
    const keepRunning = wasRunning && (mode === 'stopwatch' || liveSec > 0);
    return {
      pt: { mode, running: keepRunning, base: safeSec, since: keepRunning ? Date.now() : 0, pomMin: savedPomMin },
      pomMin: savedPomMin,
    };
  } catch {
    return { pt: fallbackPt, pomMin: fallbackPom };
  }
}

const TASK_COINS = 10;
const TASK_XP = 15;

function defaultPrivateTopic(code?: string): string {
  const clean = (code || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return clean ? `squad-study-${clean}` : 'squad-study-default';
}

const SHOP: Array<{ id: string; name: string; arName: string; price: number }> = [
  { id: "🦉", name: "Night Owl", arName: "بومة الليل", price: 50 },
  { id: "⚡", name: "Speedster", arName: "البرق", price: 80 },
  { id: "👑", name: "Scholar Crown", arName: "تاج المتفوقين", price: 150 },
  { id: "🚀", name: "Rocket Focus", arName: "صاروخ التركيز", price: 120 },
  { id: "💎", name: "Diamond Mind", arName: "عقل الألماس", price: 200 },
  { id: "🔥", name: "Streak Flame", arName: "شعلة الاستمرار", price: 100 },
];

const QUICK_AVATARS = ["🎓", "🧑‍💻", "🦉", "⚡", "🌟", "📚", "🎯", "🔥"];

export default function Home({ profile, setProfile, lang, setLang, onSignOut }: {
  profile: Profile; setProfile: (f: (p: Profile) => Profile) => void; lang: Lang; setLang: (l: Lang) => void; onSignOut: () => void;
}) {
  const T = (k: K) => tr(lang, k);
  const [data, setData] = useLocal<Data>('squad.data.' + profile.code, INIT);
  type StudyTask = { id: string; title: string; subject: string; done: boolean };
  const [tasks, setTasks] = useLocal<StudyTask[]>('squad.tasks.' + profile.code, []);
  const [notes, setNotes] = useLocal<Record<string, string>>('squad.notes.' + profile.code, {});
  const activeNoteKey = data.session.subject || profile.subjects[0] || 'general';
  const activeNote = notes[activeNoteKey] || '';
  const setActiveNote = (val: string) => setNotes((prev) => ({ ...prev, [activeNoteKey]: val }));
  type StudyMistake = { id: string; subject: string; prompt: string; reason: string; reps: number; nextReview: number };
  const [mistakes, setMistakes] = useLocal<StudyMistake[]>('squad.mistakes.' + profile.code, []);
  const [mistakePrompt, setMistakePrompt] = useState('');
  const [mistakeReason, setMistakeReason] = useState('concept');
  const [mistakeDueOnly, setMistakeDueOnly] = useState(true);

  const addMistake = () => {
    const prompt = mistakePrompt.trim();
    if (!prompt) return;
    const subject = (data.session.subject || profile.subjects[0] || 'general').trim();
    const item: StudyMistake = {
      id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6),
      subject,
      prompt,
      reason: mistakeReason,
      reps: 0,
      nextReview: Date.now(),
    };
    setMistakes((prev) => [item, ...prev]);
    setMistakePrompt('');
  };

  const reviewMistake = (id: string) => {
    const intervals = [1, 3, 7, 14];
    setMistakes((prev) => prev.map((m) => {
      if (m.id !== id) return m;
      const days = intervals[Math.min(m.reps, intervals.length - 1)];
      return { ...m, reps: m.reps + 1, nextReview: Date.now() + days * 86400000 };
    }));
  };

  const deleteMistake = (id: string) => {
    setMistakes((prev) => prev.filter((m) => m.id !== id));
  };

  const focusMistake = (m: StudyMistake) => {
    setData((d) => ({
      ...d,
      session: { ...d.session, subject: m.subject || d.session.subject, goal: m.prompt },
    }));
    notify((lang === 'ar' ? 'مراجعة: ' : 'Reviewing: ') + m.prompt);
  };

  const nowTs = Date.now();
  const dueMistakes = mistakes.filter((m) => !mistakeDueOnly || m.nextReview <= nowTs);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskFilter, setTaskFilter] = useState<'all' | 'open' | 'done'>('open');

  const addTask = () => {
    const title = taskTitle.trim();
    if (!title) return;
    const subject = (taskSubject || data.session.subject || profile.subjects[0] || '').trim();
    const item: StudyTask = {
      id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6),
      title,
      subject,
      done: false,
    };
    setTasks((prev) => [item, ...prev]);
    setTaskTitle('');
  };

  const toggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const startTask = (t: StudyTask) => {
    setData((d) => ({
      ...d,
      session: {
        ...d.session,
        subject: t.subject || d.session.subject,
        goal: t.title,
      },
    }));
    notify((lang === 'ar' ? 'بدأنا: ' : 'Focused on: ') + t.title);
  };

  const filteredTasks = tasks.filter((t) =>
    taskFilter === 'open' ? !t.done : taskFilter === 'done' ? t.done : true
  );
  const doneCount = tasks.filter((t) => t.done).length;
  const room = useRoom(profile);
  const amb = useAmbient();
  const [panel, setPanel] = useState<Panel>(null);
  const [menu, setMenu] = useState(false);
  const [zen, setZen] = useState(false);
  const [toast, setToast] = useState('');
  const [online, setOnline] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [tab, setTab] = useState<'room' | 'pomodoro' | 'stopwatch'>('pomodoro');
  const initialTimer = loadSavedTimer(profile.code);
  const [pomMin, setPomMin] = useState(initialTimer.pomMin);
  const [pt, setPt] = useState<PT>(initialTimer.pt);
  const [quizMin, setQuizMin] = useState(0);
  const [mem, setMem] = useState<Member[]>([]);
  const [todoIn, setTodoIn] = useState('');
  const [goalIn, setGoalIn] = useState('');
  const [sgIn, setSgIn] = useState('');
  const [sqName, setSqName] = useState('');
  const [sqCode, setSqCode] = useState('');
  const [nudgeBusy, setNudgeBusy] = useState(false);
  const doneRoom = useRef(0);
  const breakEndedAlerted = useRef(0);
  const autoProvisionRan = useRef(false);
  useEffect(() => {
    void syncPushSubscription({ userCode: profile.code, squadCode: sqCode || profile.code });
  }, [profile.code, sqCode]);

  const nudgeSquad = useCallback(
    async (customMessage?: string) => {
      const targetSquad = (profile.squadId || sqCode || profile.code || '').trim();
      if (!targetSquad) return false;
      return sendSquadWebPush({
        squadCode: targetSquad,
        title: lang === 'ar' ? `تنبيه من ${profile.name} · Squad Study` : `Nudge from ${profile.name} · Squad Study`,
        message:
          customMessage ||
          (lang === 'ar'
            ? `${profile.name} بيناديكم ترجعوا لجلسة المذاكرة دلوقتي!`
            : `${profile.name} is nudging the squad back to focus!`),
        tag: `squad-nudge-${targetSquad}`,
        url: '/',
        renotify: true,
        requireInteraction: true,
        excludeSelf: true,
      });
    },
    [profile.squadId, sqCode, profile.code, profile.name, lang]
  );
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const reminderTimeoutRef = useRef<number | null>(null);
  const dataRef = useRef(data);
  const ptRef = useRef(pt);
  useEffect(() => { dataRef.current = data; });
  useEffect(() => { ptRef.current = pt; });

  const notify = useCallback((s: string) => { setToast(s); setTimeout(() => setToast(''), 2800); }, []);
  const daily = data.daily.date === today() ? data.daily : { date: today(), todos: 0, quiz: false, claimed: [] as string[] };
  const ctx: AiCtx = { name: profile.name, age: profile.age, grade: profile.grade, curriculum: profile.curriculum, subject: data.session.subject, goal: data.session.goal, lang };



  const handleNudgeSquad = useCallback(async () => {
    if (nudgeBusy) return;
    setNudgeBusy(true);
    try {
      const ok = await nudgeSquad();
      notify(
        ok
          ? (lang === 'ar' ? 'تم إرسال تنبيه للسكواد ✅' : 'Squad nudge sent ✅')
          : (lang === 'ar' ? 'لا يوجد أعضاء مشتركين أو تعذر الإرسال' : 'No subscribers or failed')
      );
    } finally {
      setNudgeBusy(false);
    }
  }, [nudgeBusy, nudgeSquad, notify, lang]);


  const persistTimerSnapshot = useCallback((pauseIfRunning = false) => {
    try {
      const current = ptRef.current;
      const snapshotTime = Date.now();
      const computedSec = computeCurrentSeconds(current, snapshotTime);
      const payload = {
        mode: current.mode,
        running: pauseIfRunning ? false : current.running,
        base: pauseIfRunning ? computedSec : current.base,
        since: pauseIfRunning ? 0 : current.since,
        pomMin,
        savedAt: snapshotTime,
      };
      window.localStorage.setItem('squad.timer.' + profile.code, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [pomMin, profile.code]);

  useEffect(() => {
    const loaded = loadSavedTimer(profile.code);
    setPomMin(loaded.pomMin);
    setPt(loaded.pt);
  }, [profile.code]);

  useEffect(() => {
    persistTimerSnapshot(false);
  }, [pt, pomMin, persistTimerSnapshot]);

  useEffect(() => {
    const onPageHide = () => persistTimerSnapshot(false);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') persistTimerSnapshot(false);
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [persistTimerSnapshot]);

  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(i); }, []);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  // Debounced cloud sync; retried automatically when connection returns.
  useEffect(() => {
    if (!online) return;
    const t = setTimeout(() => { void pushProfile(profile); }, 1500);
    return () => clearTimeout(t);
  }, [profile, online]);
  useEffect(() => {
    if (!profile.squadId || !supabase) return;
    const load = () => { void fetchMembers(profile.squadId as string).then(setMem); };
    load();
    const i = setInterval(load, 30000);
    return () => clearInterval(i);
  }, [profile.squadId, online]);

  const scheduleBreakAlerts = useCallback((minutes: number) => {
    const safeMin = Math.max(1, Math.round(minutes));
    void safeMin;
  }, []);

  const finish = useCallback((min: number) => {
    const m = Math.round(min);
    if (m < 1) return;
    const t = today();
    setData((d) => ({ ...d, log: { ...d.log, [t]: (d.log[t] || 0) + m } }));
    setProfile((p) => {
      const streak = p.lastStudy === t ? p.streak : p.lastStudy === ymd(-1) ? p.streak + 1 : 1;
      return { ...p, xp: p.xp + m * 2, coins: p.coins + m, streak, lastStudy: t };
    });
    notify(`+${m * 2} XP · +${m} 🪙`);
    scheduleBreakAlerts(5);
    if (dataRef.current.session.goal.trim()) { setQuizMin(m); setPanel('quiz'); }
  }, [setData, setProfile, notify, scheduleBreakAlerts]);

  async function handleAvatarUpload(file: File) {
    try {
      const dataUrl = await fileToDataUrl(file, 256);
      setProfile((p) => ({ ...p, avatar: dataUrl }));
      notify(lang === 'ar' ? 'تم تحديث صورتك الشخصية' : 'Profile photo updated');
    } catch {
      notify(lang === 'ar' ? 'تعذّر قراءة الصورة' : 'Could not read image');
    }
  }

  // personal timer values
  const pv = computeCurrentSeconds(pt, now);
  const resetPt = (mode: PT['mode'], min = pomMin) => setPt({ mode, running: false, base: mode === 'pomodoro' ? min * 60 : 0, since: 0, pomMin: min });
  useEffect(() => {
    if (pt.running && pt.mode === 'pomodoro' && pv <= 0) { finish(pomMin); setPt((prev) => ({ ...prev, running: false, base: 0, since: 0 })); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);
  // room timer values
  const rLeft = room.timer ? room.timer.duration - (now - room.timer.startedAt) / 1000 : 0;
  useEffect(() => {
    if (room.timer && rLeft <= 0 && doneRoom.current !== room.timer.startedAt) {
      doneRoom.current = room.timer.startedAt;
      if (room.timer.kind === 'focus') {
        finish(room.timer.duration / 60);
      } else {
        notify('Break is over. Back to it!');
        if (breakEndedAlerted.current !== room.timer.startedAt) {
          breakEndedAlerted.current = room.timer.startedAt;
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const level = lvl(profile.xp);
  const pctXp = (profile.xp - lvlBase(level)) / (lvlBase(level + 1) - lvlBase(level));
  const streak = effStreak(profile.streak, profile.lastStudy);
  const peers = Object.values(room.peers);
  const scroll = (id: string) => { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); setMenu(false); };
  const week = Array.from({ length: 7 }, (_, i) => data.log[ymd(i - 6)] || 0);
  const heat = Array.from({ length: 28 }, (_, i) => ({ d: ymd(i - 27), m: data.log[ymd(i - 27)] || 0 }));
  const heatCls = (m: number) => (m === 0 ? 'bg-white/5' : m < 25 ? 'bg-emerald-500/40' : m < 60 ? 'bg-cyan-400/60' : m < 120 ? 'bg-violet-500/70' : 'bg-amber-400');
  const memAll = mem.length ? mem : [{ code: profile.code, name: profile.name, avatar: profile.avatar, xp: profile.xp, streak: profile.streak, lastStudy: profile.lastStudy }];
  const squadStreak = profile.squadId ? Math.min(...memAll.map((m) => effStreak(m.code === profile.code ? profile.streak : m.streak, m.code === profile.code ? profile.lastStudy : m.lastStudy))) : 0;
  const buddy = mem.find((m) => m.code === profile.buddy);

  const quests = [
    { id: 'focus', label: 'Focus for 25 minutes', goal: 25, val: data.log[today()] || 0, coins: 30, xp: 40 },
    { id: 'todo', label: 'Finish 3 tasks', goal: 3, val: daily.todos, coins: 20, xp: 30 },
    { id: 'quiz', label: 'Pass a mastery check', goal: 1, val: daily.quiz ? 1 : 0, coins: 40, xp: 50 },
  ];
  const claim = (q: (typeof quests)[number]) => {
    setData((d) => ({ ...d, daily: { ...(d.daily.date === today() ? d.daily : daily), claimed: [...daily.claimed, q.id] } }));
    setProfile((p) => ({ ...p, xp: p.xp + q.xp, coins: p.coins + q.coins }));
    notify(`Quest complete! +${q.xp} XP · +${q.coins} 🪙`);
  };
  const toggleTodo = (id: string) => {
    const target = data.todos.find((x) => x.id === id);
    if (!target) return;
    const completing = !target.done;
    setData((d) => {
      const updatedTodos = d.todos.map((x) => (x.id === id ? { ...x, done: !x.done } : x));
      const finalTodos = replenishCompletedTodos(d.todos, updatedTodos, lang);
      const baseDaily = d.daily.date === today() ? d.daily : daily;
      return {
        ...d,
        todos: finalTodos,
        daily: {
          ...baseDaily,
          todos: Math.max(0, (baseDaily.todos || 0) + (completing ? 1 : -1)),
        },
      };
    });
    setProfile((p) => ({
      ...p,
      coins: Math.max(0, p.coins + (completing ? TASK_COINS : -TASK_COINS)),
      xp: Math.max(0, p.xp + (completing ? TASK_XP : -TASK_XP)),
    }));
    if (completing) {
      notify(lang === 'ar' ? `أحسنت! +${TASK_COINS} 🪙 · +${TASK_XP} XP` : `Task done! +${TASK_COINS} 🪙 · +${TASK_XP} XP`);
    }
  };
  async function doCreateSquad() {
    if (!sqName.trim()) return;
    const code = await createSquad(sqName.trim());
    if (!code) { notify(supabase ? 'Could not create squad. Check your connection.' : 'Squads need Supabase. Add your keys to .env.local.'); return; }
    setProfile((p) => ({ ...p, squadId: code, squadName: sqName.trim() }));
    setSqName('');
  }
  async function doJoin() {
    const sq = await getSquad(sqCode.trim().toUpperCase());
    if (!sq) { notify('Squad code not found.'); return; }
    setProfile((p) => ({ ...p, squadId: sq.code, squadName: sq.name }));
    setSqCode('');
  }

  const NAV: { icon: string; label: string; act: () => void }[] = [
    { icon: '🏠', label: T('home'), act: () => { setPanel(null); window.scrollTo({ top: 0, behavior: 'smooth' }); setMenu(false); } },
    { icon: '🎓', label: T('room'), act: () => { setPanel('room'); setMenu(false); } },
    { icon: '✨', label: T('ai'), act: () => { setPanel('ai'); setMenu(false); } },
    { icon: '🤝', label: T('squad'), act: () => scroll('squad') },
    { icon: '🎯', label: T('quests'), act: () => scroll('quests') },
    { icon: '📈', label: T('stats'), act: () => scroll('stats') },
    { icon: '🛍️', label: T('shop'), act: () => { setPanel('shop'); setMenu(false); } },
    { icon: '🧘', label: T('zen'), act: () => { setZen(true); setMenu(false); } },
    { icon: '⚙️', label: T('settings'), act: () => { setPanel('settings'); setMenu(false); } },
  ];

  const roomIdle = !room.timer;
  const timerCard = (
    <Card title={T('focus')} icon="⏱️" id="timer" className={zen ? 'mx-auto w-full max-w-xl' : 'h-full'}
      right={zen ? <button className="btn-ghost" onClick={() => setZen(false)}>✕ {T('zen')}</button> : undefined}>
      <div className="mb-5 flex rounded-xl bg-white/5 p-1">
        {(['stopwatch', 'pomodoro', 'room'] as const).map((k) => (
          <button key={k} className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition sm:text-sm ${tab === k ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-ink' : 'text-slate-300 hover:bg-white/5'}`}
            onClick={() => { setTab(k); if (k !== 'room' && !pt.running) setPt((prev) => ({ ...prev, mode: k })); }}>
            {k === 'stopwatch' ? 'Stopwatch' : k === 'pomodoro' ? 'Pomodoro' : 'Room Pomodoro'}
          </button>
        ))}
      </div>
      <div className="flex flex-col items-center gap-5">
        {tab === 'room' ? (
          <Ring size={260} pct={room.timer ? 1 - rLeft / room.timer.duration : 0}>
            <span className="text-6xl font-bold tabular-nums">{fmt(room.timer ? Math.max(0, rLeft) : pomMin * 60)}</span>
            <span className="text-xs text-slate-400">{room.timer ? (room.timer.kind === 'focus' ? 'Everyone is focusing' : 'Break time') : `${peers.length + 1} in the room`}</span>
          </Ring>
        ) : (
          <Ring size={260} pct={pt.mode === 'pomodoro' ? 1 - pv / (pomMin * 60) : (pv % 3600) / 3600}>
            <span className="text-6xl font-bold tabular-nums">{fmt(pv)}</span>
            <span className="max-w-[10rem] truncate text-xs text-slate-400">{data.session.goal || T('goal')}</span>
          </Ring>
        )}
        {tab !== 'stopwatch' && (tab === 'room' ? roomIdle : !pt.running) && (
          <div className="flex gap-2">
            {[15, 25, 50].map((m) => (
              <button key={m} className={pomMin === m ? 'btn-jade' : 'btn-ghost'} onClick={() => { setPomMin(m); if (tab === 'pomodoro') resetPt('pomodoro', m); }}>{m}m</button>
            ))}
            <input
              type="number"
              min={1}
              max={240}
              value={pomMin}
              onChange={(e) => {
                const v = Math.max(1, Math.min(240, Number(e.target.value) || 1));
                setPomMin(v);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && tab === 'pomodoro') {
                  resetPt('pomodoro', pomMin);
                }
              }}
              aria-label="Custom minutes"
              className="w-16 rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-center font-mono text-xs text-white"
            />
            <button
              type="button"
              className="btn-ghost !px-2.5 !py-1 text-xs text-emerald-300"
              onClick={() => {
                if (tab === 'pomodoro') resetPt('pomodoro', pomMin);
              }}
            >
              {lang === 'ar' ? 'تطبيق' : 'Set'}
            </button>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {tab === 'room' ? (
            <>
              <button className="btn-jade !px-6" onClick={() => room.startTimer(pomMin, 'focus')}>{T('go')} {pomMin}m</button>
              <button
                className="btn-gold"
                onClick={() => {
                  room.startTimer(5, 'break');
                }}
              >
                5m break
              </button>
              {room.timer && <button className="btn-ghost" onClick={room.stopTimer}>{T('stop')}</button>}
            </>
          ) : (
            <>
              <button className="btn-jade !px-6" onClick={() => setPt(pt.running ? { ...pt, running: false, base: pv, since: 0 } : { ...pt, running: true, since: Date.now() })}>{pt.running ? T('pause') : T('go')}</button>
              {pt.mode === 'stopwatch' && pv >= 60 && <button className="btn-gold" onClick={() => { finish(pv / 60); resetPt('stopwatch'); }}>{T('finish')}</button>}
              <button className="btn-ghost" onClick={() => resetPt(pt.mode)}>{T('reset')}</button>
            </>
          )}
        </div>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        <select className="input" value={data.session.subject} onChange={(e) => setData((d) => ({ ...d, session: { ...d.session, subject: e.target.value } }))}>
          <option value="" className="bg-ink-2">Subject</option>
          {profile.subjects.map((x) => <option key={x} value={x} className="bg-ink-2">{x}</option>)}
        </select>
        <input className="input sm:col-span-2" value={data.session.goal} placeholder={`${T('goal')}: e.g. finish chapter 4 exercises`} onChange={(e) => setData((d) => ({ ...d, session: { ...d.session, goal: e.target.value } }))} />
      </div>
    </Card>
  );

  const everyone = [{ id: profile.code, name: `${profile.name} (you)`, avatar: profile.avatar, status: room.status, hand: room.hand, voice: room.voice }, ...peers];
  const liveCard = (
    <Card title="الشلة المباشرة" icon="🎙️" className="h-full" right={<span className="chip">{room.link === 'cloud' ? '🟢 Live' : '🟡 Local'}</span>}>
      <ul className="mb-3 max-h-64 space-y-2 overflow-y-auto">
        {everyone.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-xl bg-white/[.04] p-2">
            <Av src={p.avatar} size={34} />
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-slate-400">{p.status}</p></div>
            {p.hand && <span title="Hand raised">✋</span>}{p.voice && <span className="text-emerald-300" title="In voice">🎙️</span>}
          </li>
        ))}
        {peers.length === 0 && <li className="px-1 text-xs text-slate-500">Nobody else is here yet. Share the app link with your squad.</li>}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button className={room.voice ? 'btn-gold' : 'btn-jade'} onClick={async () => { const ok = await room.toggleVoice(); if (!ok) notify('Microphone blocked. Allow mic access in your browser.'); }}>{room.voice ? '📵 Leave' : '🎙️ Join voice'}</button>
        {room.voice && <button className="btn-ghost" onClick={room.toggleMute}>{room.muted ? '🔇 Unmute' : '🎤 Mute'}</button>}
        <button className={room.hand ? 'btn-gold' : 'btn-ghost'} onClick={room.toggleHand}>✋ {T('hand')}</button>
        <button className="btn-ghost" onClick={() => { peers.forEach((p) => room.nudge(p.id)); notify(peers.length ? 'Nudge sent' : 'Nobody to nudge yet'); }}>👋 Nudge</button>
        <button type="button" className="btn-gold min-h-[38px] px-3 text-xs" disabled={nudgeBusy} onClick={() => void handleNudgeSquad()}>{nudgeBusy ? (lang === 'ar' ? 'جاري...' : 'Sending...') : (lang === 'ar' ? '🔔 تنبيه السكواد' : '🔔 Nudge Squad')}</button>
      </div>
    </Card>
  );

  return (
    <div className="min-h-screen">
      {!zen && (
        <>
          {menu && <div className="fixed inset-0 z-30 bg-black/50" onClick={() => setMenu(false)} />}
          <aside className={`glass fixed inset-y-0 start-0 z-40 flex w-72 flex-col gap-1 rounded-none p-4 transition-transform bg-ink-2/95 ${menu ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full'}`}>
            <div className="mb-4 flex items-center gap-3">
              <Av src={profile.avatar} size={52} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{profile.name} {profile.badge}</p>
                <p className="text-xs text-slate-400">{profile.grade} · {profile.code}</p>
              </div>
            </div>
            <div className="mb-3 rounded-2xl bg-white/5 p-3">
              <div className="flex justify-between text-xs"><span className="text-emerald-300">{T('level')} {level}</span><span className="text-amber-300">{profile.xp} XP · 🪙 {profile.coins}</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-violet-500 transition-all" style={{ width: `${Math.round(pctXp * 100)}%` }} /></div>
            </div>
            {NAV.map((n) => (
              <button key={n.label} onClick={n.act} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm text-slate-300 transition hover:bg-white/8 hover:text-white hover:ps-4">
                <span className="text-lg">{n.icon}</span>{n.label}
              </button>
            ))}
            <p className="mt-auto text-xs text-slate-500">{room.link === 'cloud' ? '🟢 Live' : '🟡 Local'} · {supabase ? 'Cloud sync on' : 'Local only'}</p>
          </aside>
        </>
      )}

      <main className="mx-auto w-full max-w-7xl space-y-4 p-3 sm:p-5">
        {zen ? (
          <div className="grid min-h-[80vh] place-items-center">{timerCard}</div>
        ) : (
          <>
            {!online && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">?? {T('offline')}</p>}
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="order-2 lg:order-1 lg:col-span-7 lg:row-span-2">{timerCard}</div>
              <div className="order-1 lg:order-2 lg:col-span-5">{liveCard}</div>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Card title={T('squad')} icon="??" id="squad">
                {!profile.squadId ? (
                  <div className="space-y-2">
                    <div className="flex gap-2"><input className="input" value={sqName} onChange={(e) => setSqName(e.target.value)} placeholder="New squad name" /><button className="btn-jade" onClick={() => void doCreateSquad()}>{T('create')}</button></div>
                    <div className="flex gap-2"><input className="input" value={sqCode} onChange={(e) => setSqCode(e.target.value)} placeholder="SQ-XXXX" /><button className="btn-ghost" onClick={() => void doJoin()}>{T('join')}</button></div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between"><b>{profile.squadName}</b><button className="chip" onClick={() => { void navigator.clipboard.writeText(profile.squadId ?? ''); notify('Squad code copied'); }}>{profile.squadId} ??</button></div>
                    <p className="text-sm text-amber-300">?? Squad streak: {squadStreak} {T('streak')}</p>
                    <ul className="space-y-1.5">
                      {memAll.map((m) => (
                        <li key={m.code} className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-1.5 text-sm">
                          <span className="flex items-center gap-2"><Av src={m.avatar} size={24} />{m.name}</span>
                          <span className="text-xs text-slate-400">{m.xp} XP</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
              <Card title={T('quests')} icon="??" id="quests">
                <div className="space-y-2.5">
                  {quests.map((q) => (
                    <div key={q.id} className="rounded-xl bg-white/5 p-2.5 text-sm">
                      <div className="flex items-center justify-between gap-2"><span>{q.label}</span><span className="text-xs text-amber-300">+{q.xp} XP</span></div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400" style={{ width: `${Math.min(100, (q.val / q.goal) * 100)}%` }} /></div>
                    </div>
                  ))}
                </div>
              </Card>
              <Card title={lang === 'ar' ? 'قائمة المهام' : 'Task Queue'} icon="✅" id="tasks">
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      className="input flex-1"
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') addTask(); }}
                      placeholder={lang === 'ar' ? 'أضف مهمة مذاكرة…' : 'Add a study task…'}
                    />
                    <select
                      className="input w-28"
                      value={taskSubject || data.session.subject}
                      onChange={(e) => setTaskSubject(e.target.value)}
                    >
                      <option value="" className="bg-ink-2">{lang === 'ar' ? 'مادة' : 'Subject'}</option>
                      {profile.subjects.map((x) => <option key={x} value={x} className="bg-ink-2">{x}</option>)}
                    </select>
                    <button type="button" className="btn-jade" onClick={addTask}>+</button>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <div className="flex gap-1">
                      <button type="button" className={taskFilter === 'open' ? 'chip !border-emerald-400/50 text-emerald-300' : 'chip'} onClick={() => setTaskFilter('open')}>{lang === 'ar' ? 'المتبقية' : 'Open'}</button>
                      <button type="button" className={taskFilter === 'done' ? 'chip !border-emerald-400/50 text-emerald-300' : 'chip'} onClick={() => setTaskFilter('done')}>{lang === 'ar' ? 'المنجزة' : 'Done'}</button>
                      <button type="button" className={taskFilter === 'all' ? 'chip !border-emerald-400/50 text-emerald-300' : 'chip'} onClick={() => setTaskFilter('all')}>{lang === 'ar' ? 'الكل' : 'All'}</button>
                    </div>
                    <span>{doneCount}/{tasks.length}</span>
                  </div>
                  <ul className="max-h-52 space-y-1.5 overflow-y-auto">
                    {filteredTasks.length === 0 ? (
                      <li className="rounded-xl bg-white/5 px-3 py-2 text-xs text-slate-400">
                        {lang === 'ar' ? 'لا توجد مهام في هذا التبويب.' : 'No tasks in this view.'}
                      </li>
                    ) : filteredTasks.map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-1.5 text-sm">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                          <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} className="accent-emerald-400" />
                          <span className={t.done ? 'truncate text-slate-500 line-through' : 'truncate'}>{t.title}</span>
                          {t.subject && <span className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] text-cyan-200">{t.subject}</span>}
                        </label>
                        <div className="flex shrink-0 items-center gap-1">
                          {!t.done && (
                            <button type="button" className="chip !py-0.5 text-[11px]" onClick={() => startTask(t)}>
                              {lang === 'ar' ? 'ابدأ' : 'Focus'}
                            </button>
                          )}
                          <button type="button" className="chip !py-0.5 text-[11px] text-rose-300" onClick={() => deleteTask(t.id)}>×</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
              <Card title={lang === 'ar' ? 'ملاحظات الجلسة' : 'Session Scratchpad'} icon="📝" id="scratchpad">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="truncate text-cyan-200">{activeNoteKey}</span>
                    <div className="flex gap-1">
                      <button type="button" className="chip !py-0.5 text-[11px]" onClick={() => { void navigator.clipboard.writeText(activeNote); notify(lang === 'ar' ? 'تم النسخ' : 'Copied'); }}>{lang === 'ar' ? 'نسخ' : 'Copy'}</button>
                      <button type="button" className="chip !py-0.5 text-[11px] text-rose-300" onClick={() => setActiveNote('')}>{lang === 'ar' ? 'مسح' : 'Clear'}</button>
                    </div>
                  </div>
                  <textarea
                    className="input min-h-[110px] w-full resize-y text-sm"
                    value={activeNote}
                    onChange={(e) => setActiveNote(e.target.value)}
                    placeholder={lang === 'ar' ? 'اكتب قوانين، نقاط نسيان، أو ملخص سريع…' : 'Jot down formulas, doubts, or quick notes…'}
                  />
                  <div className="flex justify-end">
                    <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => setPanel('ai')}>✨ {T('ai')}</button>
                  </div>
                </div>
              </Card>
              <Card title={lang === 'ar' ? 'بنك الأخطاء والمراجعة' : 'Mistake Bank'} icon="🧠" id="mistakes">
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      className="input flex-1"
                      value={mistakePrompt}
                      onChange={(e) => setMistakePrompt(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') addMistake(); }}
                      placeholder={lang === 'ar' ? 'سؤال غلط أو قاعدة محتاجة مراجعة…' : 'Missed question or rule to review…'}
                    />
                    <select className="input w-28" value={mistakeReason} onChange={(e) => setMistakeReason(e.target.value)}>
                      <option value="concept" className="bg-ink-2">{lang === 'ar' ? 'فهم' : 'Concept'}</option>
                      <option value="rush" className="bg-ink-2">{lang === 'ar' ? 'تسرع' : 'Rush'}</option>
                      <option value="formula" className="bg-ink-2">{lang === 'ar' ? 'قانون' : 'Formula'}</option>
                    </select>
                    <button type="button" className="btn-jade" onClick={addMistake}>+</button>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <button type="button" className={mistakeDueOnly ? 'chip !border-amber-400/50 text-amber-300' : 'chip'} onClick={() => setMistakeDueOnly((v) => !v)}>
                      {lang === 'ar' ? (mistakeDueOnly ? 'مستحق للمراجعة' : 'عرض الكل') : (mistakeDueOnly ? 'Due only' : 'Show all')}
                    </button>
                    <span>{dueMistakes.length}/{mistakes.length}</span>
                  </div>
                  <ul className="max-h-52 space-y-1.5 overflow-y-auto">
                    {dueMistakes.length === 0 ? (
                      <li className="rounded-xl bg-white/5 px-3 py-2 text-xs text-slate-400">
                        {lang === 'ar' ? 'لا توجد أخطاء مستحقة للمراجعة حالياً.' : 'No mistakes due right now.'}
                      </li>
                    ) : dueMistakes.map((m) => (
                      <li key={m.id} className="space-y-1 rounded-xl bg-white/5 px-3 py-2 text-sm">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium">{m.prompt}</span>
                          <span className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] text-amber-200">{m.reason}</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>{m.subject || 'general'} · #{m.reps}</span>
                          <div className="flex gap-1">
                            <button type="button" className="chip !py-0.5" onClick={() => focusMistake(m)}>{lang === 'ar' ? 'ذاكرها' : 'Focus'}</button>
                            <button type="button" className="chip !py-0.5 text-emerald-300" onClick={() => reviewMistake(m.id)}>✓</button>
                            <button type="button" className="chip !py-0.5 text-rose-300" onClick={() => deleteMistake(m.id)}>×</button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
              <Card title={T('stats')} icon="??" id="stats" className="md:col-span-2 xl:col-span-1">
                <div className="mb-3 flex h-24 items-end gap-1.5">
                  {week.map((m, i) => (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1">
                      <div className="w-full rounded-t-lg bg-gradient-to-t from-emerald-500 to-cyan-400" style={{ height: `${Math.max(4, Math.min(100, (m / Math.max(60, ...week)) * 100))}%` }} title={`${m} min`} />
                      <span className="text-[10px] text-slate-500">{new Date(Date.now() + (i - 6) * 86400000).toLocaleDateString(lang, { weekday: 'narrow' })}</span>
                    </div>
                  ))}
                </div>
                <p className="mb-2 text-xs text-slate-400">{week.reduce((a, b) => a + b, 0)} min this week ? {data.log[today()] || 0} min {T('today')}</p>
                <div className="grid grid-cols-7 gap-1">{heat.map((h) => <div key={h.d} title={`${h.d}: ${h.m} min`} className={`aspect-square rounded-md ${heatCls(h.m)}`} />)}</div>
              </Card>
            </div>
          </>
        )}
      </main>


      {panel === 'room' && <Sheet title={`🎓 ${T('room')}`} onClose={() => setPanel(null)}><RoomPanel room={room} me={profile} notify={notify} /></Sheet>}
      {panel === 'ai' && <Sheet title={`✨ ${T('ai')}`} side onClose={() => setPanel(null)}><AiPanel ctx={ctx} /></Sheet>}
      {panel === 'quiz' && (
        <Sheet title={`🧠 ${T('mastery')}`} onClose={() => setPanel(null)}>
          <Quiz ctx={ctx} minutes={quizMin} onDone={(s, t) => {
            const xp = s * 10;
            setProfile((p) => ({ ...p, xp: p.xp + xp }));
            if (s / t >= 0.6) setData((d) => ({ ...d, daily: { ...(d.daily.date === today() ? d.daily : daily), quiz: true } }));
            notify(`+${xp} XP`);
          }} />
        </Sheet>
      )}
      {panel === 'shop' && (
        <Sheet title={`🛍️ ${T('shop')} · 🪙 ${profile.coins}`} onClose={() => setPanel(null)}>
          <div className="grid gap-3 sm:grid-cols-2">
            {SHOP.map((i) => {
              const owned = profile.owned.includes(i.id);
              const label = lang === 'ar' ? i.arName : i.name;
              return (
                <div key={i.id} className="glass flex items-center gap-3 rounded-2xl p-3">
                  <span className="text-3xl">{i.id}</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-amber-300">🪙 {i.price}</p>
                  </div>
                  {owned ? (
                    <button className={profile.badge === i.id ? 'btn-jade' : 'btn-ghost'} onClick={() => setProfile((p) => ({ ...p, badge: p.badge === i.id ? '' : i.id }))}>
                      {profile.badge === i.id ? (lang === 'ar' ? 'مفعّل' : 'Equipped') : (lang === 'ar' ? 'تفعيل' : 'Equip')}
                    </button>
                  ) : (
                    <button
                      className="btn-gold"
                      disabled={profile.coins < i.price}
                      onClick={() => {
                        setProfile((p) => ({ ...p, coins: p.coins - i.price, owned: [...p.owned, i.id], badge: i.id }));
                        notify(lang === 'ar' ? `تم فتح ${label}!` : `${label} unlocked!`);
                      }}
                    >
                      {lang === 'ar' ? 'شراء' : 'Buy'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </Sheet>
      )}
      {panel === 'settings' && (
        <Sheet title={`⚙️ ${T('settings')}`} onClose={() => setPanel(null)}>
          <div className="space-y-3">
            <p className="text-sm">Your Student Code: <button className="chip text-base text-cyan-300" onClick={() => { void navigator.clipboard.writeText(profile.code); notify('Code copied'); }}>{profile.code} 📋</button></p>
            <p className="text-xs text-slate-400">Use this code on any device to restore your profile.</p>
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/5 p-3">
              <Av src={profile.avatar} size={56} />
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <button type="button" className="btn-jade text-xs" onClick={() => avatarInputRef.current?.click()}>
                  🖼️ {lang === 'ar' ? 'تغيير الصورة من الجهاز' : 'Change Photo'}
                </button>
                <input
                  ref={avatarInputRef}
                  hidden
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleAvatarUpload(f);
                    e.currentTarget.value = '';
                  }}
                />
                {QUICK_AVATARS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`rounded-full border px-2.5 py-1 text-xs transition ${profile.avatar === em ? 'border-emerald-400 bg-emerald-400/20 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'}`}
                    onClick={() => setProfile((p) => ({ ...p, avatar: em }))}
                  >
                    {em.replace('emoji:', '')}
                  </button>
                ))}
              </div>
            </div>


            <div className="grid gap-2 sm:grid-cols-2">
              <input className="input" value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} placeholder={T('name')} />
              <input className="input" value={profile.grade} onChange={(e) => setProfile((p) => ({ ...p, grade: e.target.value }))} placeholder={T('grade')} />
              <input className="input" value={profile.curriculum} onChange={(e) => setProfile((p) => ({ ...p, curriculum: e.target.value }))} placeholder={T('curriculum')} />
              <input className="input" value={profile.subjects.join(', ')} onChange={(e) => setProfile((p) => ({ ...p, subjects: e.target.value.split(',').map((s) => s.trimStart()) }))} placeholder={T('subjects')} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>🌐 {T('language')}: {lang === 'en' ? 'English' : 'العربية'}</button>
              <button className="btn-ghost" onClick={onSignOut}>{T('switchAcc')}</button>
            </div>
          </div>
        </Sheet>
      )}
      {toast && <div className="pop fixed bottom-5 start-1/2 z-[60] -translate-x-1/2 rounded-full border border-white/15 bg-ink-2/95 px-4 py-2 text-sm shadow-xl">{toast}</div>}
    </div>
  );
}



