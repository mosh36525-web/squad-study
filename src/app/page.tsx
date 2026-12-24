"use client";

import {
  Activity, AlarmClock, ArrowLeft, ArrowUpLeft, Award, Bell, BookOpen, Brain,
  CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Clock3, Coffee, Command, Compass, Download, Flame, FolderOpen,
  GraduationCap, Headphones, Home, LayoutDashboard, ListTodo, Menu, MessageCircle,
  Mic2, Moon, MoreHorizontal, Music2, Plus, Search, Send, Settings, ShieldCheck,
  Sparkles, Star, Sun, Target, Timer, Trophy, Users, Video, X, Zap, FileText,
  Palette, BookMarked, Play, Pause, RotateCcw, Volume2, Upload, Paperclip,
  CalendarCheck, CircleDot, NotebookPen, ChevronUp, LogOut, Maximize2
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { pullStudyDataFromSupabase, syncNotesToSupabase, syncPrefsToSupabase, syncTasksToSupabase } from "../lib/studySync";
import AuthGate from "../components/AuthGate";
import { notifyStudent, requestNotificationPermission } from "../lib/notify";
import { supabase } from "../lib/supabase";

type Task = { id: number; title: string; subject: string; time: string; done: boolean; priority: "عالية"|"متوسطة"|"عادية" };
type Note = { id: number; title: string; body: string; color: string; date: string };
type Subject = { name: string; color: string; icon: string; progress: number; next: string };

const initialTasks: Task[] = [
  { id: 1, title: "مراجعة قوانين الحركة", subject: "الفيزياء", time: "10:30 ص", done: false, priority: "عالية" },
  { id: 2, title: "حل واجب التفاضل", subject: "الرياضيات", time: "12:00 م", done: false, priority: "متوسطة" },
  { id: 3, title: "قراءة الفصل الثالث", subject: "الأحياء", time: "02:30 م", done: true, priority: "عادية" },
];
const initialSubjects: Subject[] = [
  { name: "الرياضيات", color: "violet", icon: "∑", progress: 72, next: "التفاضل والتكامل" },
  { name: "الفيزياء", color: "cyan", icon: "⚛", progress: 48, next: "قوانين نيوتن" },
  { name: "الأحياء", color: "green", icon: "⌬", progress: 86, next: "الوراثة" },
  { name: "الإنجليزي", color: "orange", icon: "文", progress: 34, next: "Grammar — Unit 4" },
];
const navItems = [
  { id: "home", label: "الرئيسية", icon: Home },
  { id: "workspace", label: "مساحة المذاكرة", icon: BookOpen },
  { id: "tasks", label: "المهام والجدول", icon: ListTodo },
  { id: "focus", label: "وضع التركيز", icon: Timer },
  { id: "library", label: "مكتبتي", icon: FolderOpen },
  { id: "squad", label: "غرف الشلة", icon: Users },
  { id: "assistant", label: "مساعد الدراسة", icon: Brain },
  { id: "stats", label: "إنجازاتي", icon: Trophy },
];

export default function HomePage() {
  const [active, setActive] = useState("home");
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [notes, setNotes] = useState<Note[]>([
    { id: 1, title: "قوانين نيوتن", body: "القانون الأول: الجسم يظل على حالته ما لم تؤثر عليه قوة محصلة.", color: "purple", date: "اليوم" },
    { id: 2, title: "أفكار للمراجعة", body: "ابدأ بالمسائل الصعبة ثم راجع الملخصات.", color: "blue", date: "أمس" },
  ]);
  const [newTask, setNewTask] = useState("");
  const [newNote, setNewNote] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const [theme, setTheme] = useState("midnight");
  const [accent, setAccent] = useState("violet");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusMode, setFocusMode] = useState("تركيز");
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([{ from: "ai", text: "أهلًا! أنا مساعدك الدراسي ✨\nاسألني عن أي موضوع، أو اطلب مني أرتب لك خطة مذاكرة." }]);
  const [selectedSubject, setSelectedSubject] = useState("الرياضيات");
  const [toast, setToast] = useState("");
  const [showAllTasks, setShowAllTasks] = useState(false);
  const [roomJoined, setRoomJoined] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [prevRunning, setPrevRunning] = useState(false);

  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setAuthChecked(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
      setAuthChecked(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
      setAuthChecked(true);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    try {
      const savedTasks = localStorage.getItem("squad_study_tasks_v1");
      const savedNotes = localStorage.getItem("squad_study_notes_v1");
      const savedTheme = localStorage.getItem("squad_study_theme_v1");
      const savedAccent = localStorage.getItem("squad-study_accent_v1");
      const savedSubject = localStorage.getItem("squad_study_subject_v1");
      const savedChat = localStorage.getItem("squad_study_chat_v1");

      if (savedTasks) setTasks(JSON.parse(savedTasks));
      if (savedNotes) setNotes(JSON.parse(savedNotes));
      if (savedTheme) setTheme(savedTheme);
      if (savedAccent) setAccent(savedAccent);
      if (savedSubject) setSelectedSubject(savedSubject);
      if (savedChat) setChatMessages(JSON.parse(savedChat));
    } catch {
      // تجاهل أخطاء التخزين أو JSON التالف
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("squad_study_tasks_v1", JSON.stringify(tasks));
      localStorage.setItem("squad_study_notes_v1", JSON.stringify(notes));
      localStorage.setItem("squad_study_theme_v1", theme);
      localStorage.setItem("squad_study_accent_v1", accent);
      localStorage.setItem("squad_study_subject_v1", selectedSubject);
      localStorage.setItem("squad_study_chat_v1", JSON.stringify(chatMessages));
    } catch {
      // تجاهل امتلاء التخزين
    }
  }, [hydrated, tasks, notes, theme, accent, selectedSubject, chatMessages]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSecondsLeft(s => {
      if (s <= 1) { setRunning(false); setToast("أحسنت! انتهت جلسة التركيز 🎉"); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const completed = tasks.filter(t => t.done).length;
  const total = tasks.length;
  const progress = total ? Math.round(completed / total * 100) : 0;
  const timeLabel = `${String(Math.floor(secondsLeft / 60)).padStart(2,"0")}:${String(secondsLeft % 60).padStart(2,"0")}`;
  const pageTitle = navItems.find(n => n.id === active)?.label || "الرئيسية";
  const filteredTasks = tasks.filter(t => (t.title + t.subject).includes(search));

  function addTask() {
    if (!newTask.trim()) return;
    setTasks([{ id: Date.now(), title: newTask.trim(), subject: selectedSubject, time: "بدون موعد", done: false, priority: "متوسطة" }, ...tasks]);
    setNewTask(""); setShowTaskForm(false); setToast("تمت إضافة المهمة");
  }
  function addNote() {
    if (!noteTitle.trim() || !newNote.trim()) return;
    setNotes([{ id: Date.now(), title: noteTitle, body: newNote, color: "purple", date: "الآن" }, ...notes]);
    setNoteTitle(""); setNewNote(""); setShowNoteForm(false); setToast("تم حفظ الملاحظة");
  }
  async function sendChat() {
    if (!chatInput.trim() || chatLoading) return;
    const q = chatInput.trim();
    const nextMessages = [...chatMessages, { from: "user", text: q }];
    setChatMessages(nextMessages);
    setChatInput("");
    setChatLoading(true);

    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: q,
          subject: selectedSubject,
          messages: nextMessages.slice(-8),
        }),
      });

      const data = await res.json().catch(() => ({}));
      const reply =
        data?.reply ||
        data?.answer ||
        data?.text ||
        data?.message ||
        (typeof data?.data === "string" ? data.data : "");

      if (res.ok && reply) {
        setChatMessages(m => [...m, { from: "ai", text: String(reply) }]);
      } else {
        setChatMessages(m => [
          ...m,
          {
            from: "ai",
            text: `تعذّر الوصول لخدمة الذكاء الاصطناعي حالياً بخصوص (${selectedSubject}). جرّب تقسيم سؤالك لنقاط أو راجع ملاحظاتك في "مكتبتي".`,
          },
        ]);
      }
    } catch {
      setChatMessages(m => [
        ...m,
        {
          from: "ai",
          text: `مفيش اتصال بالخادم حالياً — تم حفظ سؤالك في السجل. جرّب تاني بعد التأكد من إعدادات /api/ai.`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  }
  function clearChat() {
    const welcome = [{ from: "ai", text: "أهلًا! أنا مساعدك الدراسي ✨\nاسألني عن أي موضوع، أو اطلب مني أرتب لك خطة مذاكرة." }];
    setChatMessages(welcome);
    try { localStorage.setItem("squad_study_chat_v1", JSON.stringify(welcome)); } catch {}
    setToast("تم مسح المحادثة");
  }
  function changeTimer(mins: number) { setRunning(false); setFocusMinutes(mins); setSecondsLeft(mins * 60); }

  const renderHome = () => (
    <>
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="live-dot" /> مساحتك جاهزة للإنجاز</div>
          <h1>أهلاً بعودتك، <span className="gradient-text">يا بطل!</span> 👋</h1>
          <p>كل خطوة صغيرة بتقربك من هدفك. يلا ننجز حاجة حلوة النهارده.</p>
        </div>
        <div className="date-chip"><CalendarDays size={16}/> الأربعاء، 24 ديسمبر 2026</div>
      </section>

      <section className="hero-grid">
        <div className="hero-card">
          <div className="hero-orb orb-one"></div><div className="hero-orb orb-two"></div>
          <div className="hero-content">
            <div className="hero-kicker"><Sparkles size={15}/> هدف اليوم</div>
            <h2>خلي تركيزك<br/><span>يصنع الفرق.</span></h2>
            <p>أنجز 3 مهام صغيرة اليوم، وقرّب خطوة من هدفك الكبير.</p>
            <button className="primary-btn" onClick={() => setActive("focus")}>ابدأ جلسة تركيز <ArrowLeft size={17}/></button>
          </div>
          <div className="hero-visual">
            <div className="planet-ring ring-a"></div><div className="planet-ring ring-b"></div>
            <div className="planet"><span>✦</span></div>
            <div className="floating-tag tag-top"><Zap size={14}/> +120 XP</div>
            <div className="floating-tag tag-bottom"><Flame size={14}/> 7 أيام متتالية</div>
          </div>
          <div className="hero-gridline"></div>
        </div>
        <div className="level-card panel">
          <div className="panel-head"><span>مستواك الحالي</span><MoreHorizontal size={19}/></div>
          <div className="level-top">
            <div className="level-emblem"><Trophy size={26}/></div>
            <div><div className="level-number">المستوى  <b>08</b></div><div className="muted tiny">باحث عن المعرفة</div></div>
          </div>
          <div className="xp-line"><span>680 XP</span><span>1000 XP</span></div>
          <div className="progress-track"><div className="progress-fill" style={{width:"68%"}}></div></div>
          <p className="level-hint"><Sparkles size={13}/> باقي 320 نقطة للمستوى التالي</p>
          <div className="level-stats"><div><Flame/><b>7</b><small>Streak</small></div><div><Star/><b>12</b><small>إنجاز</small></div><div><Target/><b>86%</b><small>التزام</small></div></div>
        </div>
      </section>

      <section className="stats-grid">
        <Stat icon={<Clock3/>} label="وقت المذاكرة" value="3س 25د" note="+18% عن أمس" tone="cyan"/>
        <Stat icon={<CheckCircle2/>} label="مهام مكتملة" value={`${completed}/${total}`} note="كمّل اللي بدأته" tone="green"/>
        <Stat icon={<Flame/>} label="سلسلة الإنجاز" value="7 أيام" note="استمر على نفس الحماس" tone="orange"/>
        <Stat icon={<Users/>} label="أصحابك أونلاين" value="4" note="2 في غرف مذاكرة" tone="violet"/>
      </section>

      <section className="content-grid">
        <div className="panel tasks-panel">
          <div className="section-head"><div><h3>مهام النهارده</h3><p>خطط بسيط، أنجز أكتر.</p></div><button className="text-btn" onClick={() => setActive("tasks")}>كل المهام <ArrowLeft size={14}/></button></div>
          <div className="task-progress"><div className="progress-track"><div className="progress-fill green-fill" style={{width:`${progress}%`}}></div></div><span>{progress}% مكتمل</span></div>
          <div className="task-list">
            {tasks.slice(0,3).map(t => <TaskRow key={t.id} task={t} onToggle={() => setTasks(tasks.map(x => x.id === t.id ? {...x, done: !x.done} : x))}/>)}
          </div>
          <button className="add-inline" onClick={() => setShowTaskForm(true)}><Plus size={16}/> أضف مهمة جديدة</button>
        </div>
        <div className="panel focus-mini">
          <div className="section-head"><div><h3>جلسة التركيز</h3><p>وقتك ملكك، استغله صح.</p></div><div className="mini-icon"><Timer size={18}/></div></div>
          <div className="mini-timer"><div className="timer-circle"><div><b>25:00</b><small>دقيقة تركيز</small></div></div></div>
          <div className="timer-presets"><span>25 دقيقة</span><span>•</span><span>5 دقائق راحة</span></div>
          <button className="primary-btn full-btn" onClick={() => setActive("focus")}>افتح المؤقت <ArrowLeft size={16}/></button>
        </div>
      </section>

      <section className="content-grid lower-grid">
        <div className="panel subjects-panel">
          <div className="section-head"><div><h3>مساحاتي الدراسية</h3><p>كل مادة في مكانها.</p></div><button className="icon-btn" onClick={() => setActive("workspace")}><ArrowLeft size={17}/></button></div>
          <div className="subjects-grid">{initialSubjects.map(s => <button className={`subject-card ${s.color}`} key={s.name} onClick={() => {setSelectedSubject(s.name);setActive("workspace")}}><div className="subject-symbol">{s.icon}</div><div className="subject-name">{s.name}</div><div className="subject-meta">{s.progress}% مكتمل</div><div className="progress-track"><div className="progress-fill" style={{width:`${s.progress}%`}}></div></div></button>)}</div>
        </div>
        <div className="panel squad-panel">
          <div className="section-head"><div><h3>الشلة أونلاين</h3><p>ذاكروا سوا، الإنجاز أحلى.</p></div><span className="online-count">4 متصلين</span></div>
          <div className="friends-list"><Friend initials="م" name="محمد" status="في جلسة تركيز" color="purple"/><Friend initials="س" name="سارة" status="بتراجع أحياء" color="pink"/><Friend initials="ع" name="عمر" status="متاح للمذاكرة" color="blue"/></div>
          <button className="outline-btn full-btn" onClick={() => setActive("squad")}><Users size={16}/> ادخل غرف الشلة</button>
        </div>
      </section>
    </>
  );

  const renderTasks = () => (
    <div className="page-stack">
      <div className="page-intro"><div><div className="eyebrow">خطط يومك بذكاء</div><h1>المهام والجدول <span className="gradient-text">📅</span></h1><p>رتّب أولوياتك وخلي كل حاجة في وقتها.</p></div><button className="primary-btn" onClick={() => setShowTaskForm(true)}><Plus size={17}/> مهمة جديدة</button></div>
      <div className="stats-grid"><Stat icon={<ListTodo/>} label="إجمالي المهام" value={String(total)} note="في قائمتك" tone="violet"/><Stat icon={<CheckCircle2/>} label="تم إنجازها" value={String(completed)} note="أحسنت!" tone="green"/><Stat icon={<CircleDot/>} label="متبقية" value={String(total-completed)} note="تقدر تخلصها" tone="orange"/></div>
      <div className="panel"><div className="section-head"><div><h3>قائمة المهام</h3><p>اضغط على الدائرة لتحديد المهمة كمكتملة.</p></div><div className="search-box"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث عن مهمة..."/></div></div>
      <div className="task-list large">{filteredTasks.map(t=><TaskRow key={t.id} task={t} onToggle={()=>setTasks(tasks.map(x=>x.id===t.id?{...x,done:!x.done}:x))}/>)}</div>
      {filteredTasks.length===0 && <div className="empty-state">مفيش مهام مطابقة للبحث.</div>}</div>
      <div className="panel"><div className="section-head"><div><h3>نظرة الأسبوع</h3><p>وزّع مجهودك على مدار الأسبوع.</p></div></div><div className="week-grid">{["السبت","الأحد","الإثنين","الثلاثاء","الأربعاء","الخميس","الجمعة"].map((d,i)=><div className={`week-day ${i===4?"today":""}`} key={d}><span>{d}</span><b>{[2,3,1,4,2,0,0][i]}</b><small>مهام</small><i style={{height:`${[38,55,24,78,45,8,8][i]}px`}}/></div>)}</div></div>
    </div>
  );

  const renderFocus = () => (
    <div className="focus-page">
      <div className="page-intro"><div><div className="eyebrow">اقفل المشتتات وافتح تركيزك</div><h1>وضع التركيز <span className="gradient-text">◉</span></h1><p>جلسة واحدة بتركيز كامل أحسن من ساعات بتشتت.</p></div></div>
      <div className="focus-layout">
        <div className="panel focus-main">
          <div className="focus-tabs">{["تركيز","راحة قصيرة","راحة طويلة"].map((x,i)=><button className={focusMode===x?"selected":""} key={x} onClick={()=>{setFocusMode(x);changeTimer(i===0?25:i===1?5:15)}}>{x}</button>)}</div>
          <div className="big-timer-wrap"><div className="big-timer"><svg viewBox="0 0 280 280"><circle cx="140" cy="140" r="126" className="timer-bg"/><circle cx="140" cy="140" r="126" className="timer-progress" style={{strokeDashoffset: 792*(1-secondsLeft/(focusMinutes*60))}}/></svg><div className="timer-readout"><strong>{timeLabel}</strong><span>{running?"أنت في قمة التركيز":"جاهز تبدأ؟"}</span></div></div></div>
          <div className="timer-actions"><button className="primary-btn start-btn" onClick={()=>{if(secondsLeft===0)changeTimer(focusMinutes);setRunning(!running)}}>{running?<Pause size={18}/>:<Play size={18}/>} {running?"إيقاف مؤقت":"ابدأ التركيز"}</button><button className="icon-btn" title="إعادة ضبط" onClick={()=>{setRunning(false);changeTimer(focusMinutes)}}><RotateCcw size={18}/></button></div>
          <div className="timer-custom"><span>مدة الجلسة</span>{[15,25,45,60].map(n=><button className={focusMinutes===n?"active":""} key={n} onClick={()=>changeTimer(n)}>{n} د</button>)}</div>
        </div>
        <div className="focus-side">
          <div className="panel"><div className="section-head"><div><h3>هدف الجلسة</h3><p>حدد هتنجز إيه دلوقتي.</p></div><Target size={19}/></div><select className="select-field" value={selectedSubject} onChange={e=>setSelectedSubject(e.target.value)}>{initialSubjects.map(s=><option key={s.name}>{s.name}</option>)}</select><div className="focus-goal"><BookOpen/><div><b>مذاكرة {selectedSubject}</b><small>جلسة تركيز شخصية</small></div></div></div>
          <div className="panel ambience"><div className="section-head"><div><h3>أجواء التركيز</h3><p>اختار الصوت المناسب ليك.</p></div><Headphones size={19}/></div><div className="sound-options"><button><Coffee/>مقهى هادئ</button><button><Music2/>موسيقى هادئة</button><button><Volume2/>أصوات المطر</button></div><small className="muted">الأصوات تتطلب إضافة ملفات صوتية للمشروع.</small></div>
          <div className="focus-tip"><Sparkles/><div><b>نصيحة صغيرة</b><p>حط الموبايل بعيد، وجهّز مية جنبك، وابدأ بأصعب جزء.</p></div></div>
        </div>
      </div>
    </div>
  );

  const renderWorkspace = () => (
    <div className="page-stack">
      <div className="page-intro"><div><div className="eyebrow">كل مادة لها مساحتها</div><h1>مساحة المذاكرة <span className="gradient-text">📚</span></h1><p>ملخصاتك وملاحظاتك وتقدمك في مكان واحد.</p></div><button className="primary-btn" onClick={()=>setShowNoteForm(true)}><Plus size={17}/> ملاحظة جديدة</button></div>
      <div className="subject-tabs">{initialSubjects.map(s=><button key={s.name} className={selectedSubject===s.name?"active":""} onClick={()=>setSelectedSubject(s.name)}>{s.icon} {s.name}</button>)}</div>
      <div className="workspace-overview panel"><div className="workspace-symbol">{initialSubjects.find(s=>s.name===selectedSubject)?.icon}</div><div className="workspace-info"><h2>{selectedSubject}</h2><p>مساحتك الخاصة للمذاكرة والتنظيم.</p><div className="progress-track"><div className="progress-fill" style={{width:`${initialSubjects.find(s=>s.name===selectedSubject)?.progress}%`}}/></div></div><div className="workspace-percent">{initialSubjects.find(s=>s.name===selectedSubject)?.progress}%<small>تقدم المادة</small></div></div>
      <div className="content-grid"><div className="panel"><div className="section-head"><div><h3>ملاحظاتي</h3><p>أفكارك ومعلوماتك المهمة.</p></div><button className="icon-btn" onClick={()=>setShowNoteForm(true)}><Plus/></button></div><div className="notes-grid">{notes.map(n=><div className={`note-card ${n.color}`} key={n.id}><div className="note-top"><NotebookPen size={17}/><button onClick={()=>setNotes(notes.filter(x=>x.id!==n.id))}><X size={15}/></button></div><b>{n.title}</b><p>{n.body}</p><small>{n.date}</small></div>)}</div></div>
      <div className="panel tools-panel"><div className="section-head"><div><h3>أدوات المادة</h3><p>أدوات تساعدك تذاكر أسرع.</p></div></div><ToolItem icon={<FileText/>} title="ملخصات المادة" desc="اجمع أهم النقاط"/><ToolItem icon={<Brain/>} title="بطاقات المراجعة" desc="اختبر ذاكرتك"/><ToolItem icon={<Target/>} title="اختبار سريع" desc="قِس فهمك"/><ToolItem icon={<Upload/>} title="رفع ملف" desc="PDF أو صور أو مستندات" onClick={()=>setToast("ميزة رفع الملفات تحتاج ربط التخزين")}/></div></div>
    </div>
  );

  const renderSquad = () => (
    <div className="page-stack"><div className="page-intro"><div><div className="eyebrow">المذاكرة أحلى مع أصحابك</div><h1>غرف الشلة <span className="gradient-text">👥</span></h1><p>ذاكروا مع بعض، شجعوا بعض، واحتفلوا بالإنجاز.</p></div><button className="primary-btn" onClick={()=>setToast("تم إنشاء غرفة تجريبية — اربط Supabase لتفعيل الدعوات") }><Plus size={17}/> إنشاء غرفة</button></div>
      <div className="squad-banner"><div><span className="live-dot"/> 4 أصحاب متصلين دلوقتي</div><h2>مش لازم تذاكر لوحدك.</h2><p>انضم لغرفة وابدأوا جلسة مذاكرة جماعية.</p></div>
      <div className="rooms-grid"><div className="room-card"><div className="room-art purple-art"><Users size={34}/><span>● ● ●</span></div><div className="room-info"><div className="room-label">غرفة عامة · نشطة</div><h3>ليلة إنجاز ✨</h3><p>مذاكرة متنوعة وتركيز جماعي.</p><div className="room-members"><Avatar text="م"/><Avatar text="س"/><Avatar text="ع"/><span>+2</span><small>5/8 أعضاء</small></div><button className="primary-btn full-btn" onClick={()=>{setRoomJoined(true);setToast("انضممت للغرفة التجريبية")}}>{roomJoined?"أنت داخل الغرفة":"انضم للغرفة"} <ArrowLeft size={15}/></button></div></div>
      <div className="room-card"><div className="room-art blue-art"><BookOpen size={34}/><span>FOCUS TOGETHER</span></div><div className="room-info"><div className="room-label">غرفة خاصة · بدعوة</div><h3>فريق الفيزياء</h3><p>حل مسائل ومراجعة قبل الاختبار.</p><div className="room-members"><Avatar text="ن"/><Avatar text="ي"/><Avatar text="ك"/><small>3/6 أعضاء</small></div><button className="outline-btn full-btn" onClick={()=>setToast("اطلب كود الدعوة من صاحب الغرفة")}>إدخال كود الدعوة</button></div></div>
      <div className="room-card create-room"><div className="create-icon"><Plus size={28}/></div><h3>اعمل غرفتك الخاصة</h3><p>اختار المادة وادعي أصحابك وابدأوا سوا.</p><button className="outline-btn" onClick={()=>setToast("إنشاء الغرف يحتاج ربط Supabase Realtime")}>إنشاء غرفة جديدة</button></div></div>
      <div className="panel"><div className="section-head"><div><h3>أصحابك</h3><p>تابع مين متاح للمذاكرة.</p></div></div><div className="friends-grid"><Friend initials="م" name="محمد" status="متاح" color="purple"/><Friend initials="س" name="سارة" status="في جلسة تركيز" color="pink"/><Friend initials="ع" name="عمر" status="متاح" color="blue"/><Friend initials="ن" name="نور" status="مشغول" color="green"/></div></div>
    </div>
  );

  const renderAssistant = () => (
    <div className="page-stack"><div className="page-intro"><div><div className="eyebrow">رفيقك في رحلة المذاكرة</div><h1>مساعد الدراسة <span className="gradient-text">✦</span></h1><p>اسأل، افهم، لخّص، وراجع بطريقة تناسبك.</p></div></div>
      <div className="assistant-layout"><div className="panel chat-panel"><div className="chat-head"><div className="ai-avatar"><Sparkles/></div><div><b>Squad AI</b><small><span className="live-dot"/> مساعدك الدراسي</small></div><button className="beta-tag" onClick={clearChat} title="مسح المحادثة" style={{ cursor: "pointer", border: "none" }}>مسح المحادثة</button></div><div className="chat-body">{chatMessages.map((m,i)=><div className={`chat-message ${m.from}`} key={i}>{m.from==="ai"&&<div className="chat-mini-avatar"><Sparkles size={14}/></div>}<div>{m.from === "ai" ? <ReactMarkdown>{m.text}</ReactMarkdown> : m.text}</div></div>)}</div><div className="chat-input"><button className="attach-btn" title="إرفاق ملف" onClick={()=>setToast("إرفاق الملفات يحتاج تفعيل التخزين") }><Paperclip/></button><input value={chatInput} onChange={e=>setChatInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendChat()} placeholder="اكتب سؤالك هنا..."/><button className="send-btn" onClick={sendChat} disabled={chatLoading}><Send size={17}/></button></div><small className="chat-disclaimer">المحادثة الحالية تجريبية. اربط مزود ذكاء اصطناعي لتفعيل الإجابات الفعلية.</small></div>
      <div className="assistant-side"><div className="panel"><h3>تقدر تطلب مني</h3><div className="prompt-list">{["اشرح لي درس بطريقة بسيطة","لخّص ملف المحاضرة","اعمل لي أسئلة على الدرس","حوّل الملخص لبطاقات مراجعة","رتّب لي خطة مذاكرة","ساعدني أفهم مسألة"].map((x,i)=><button key={i} onClick={()=>setChatInput(x)}><Sparkles size={15}/>{x}<ChevronLeft size={15}/></button>)}</div></div><div className="panel"><h3>أدوات ذكية</h3><div className="ai-tools"><ToolItem icon={<Brain/>} title="شرح وتبسيط" desc="افهم الفكرة خطوة بخطوة"/><ToolItem icon={<FileText/>} title="تلخيص الملفات" desc="استخرج أهم المعلومات"/><ToolItem icon={<BookMarked/>} title="بطاقات ذكية" desc="راجع بطريقة متباعدة"/></div></div></div></div>
    </div>
  );

  const renderLibrary = () => (
    <div className="page-stack"><div className="page-intro"><div><div className="eyebrow">كل مصادر مذاكرتك</div><h1>مكتبتي <span className="gradient-text">🗂️</span></h1><p>ملفاتك وملخصاتك ومصادرك الدراسية في مكان واحد.</p></div><button className="primary-btn" onClick={()=>setToast("اختيار الملفات يتطلب ربط التخزين") }><Upload size={17}/> رفع ملف</button></div>
      <div className="stats-grid"><Stat icon={<FolderOpen/>} label="إجمالي الملفات" value="24" note="في مكتبتك" tone="violet"/><Stat icon={<FileText/>} label="ملفات PDF" value="12" note="ملفات وملخصات" tone="orange"/><Stat icon={<BookOpen/>} label="ملاحظات" value={String(notes.length)} note="ملاحظاتك المحفوظة" tone="cyan"/></div>
      <div className="panel"><div className="section-head"><div><h3>ملفاتك الأخيرة</h3><p>آخر المصادر اللي اشتغلت عليها.</p></div><div className="search-box"><Search size={16}/><input placeholder="ابحث في المكتبة..."/></div></div><div className="file-list"><FileRow icon="PDF" name="ملخص قوانين الحركة.pdf" meta="الفيزياء · 2.4 MB" date="منذ ساعتين"/><FileRow icon="DOC" name="ملاحظات التفاضل.docx" meta="الرياضيات · 840 KB" date="أمس"/><FileRow icon="PDF" name="محاضرة الوراثة.pdf" meta="الأحياء · 5.1 MB" date="منذ 3 أيام"/><FileRow icon="IMG" name="جدول المراجعة.png" meta="شخصي · 1.2 MB" date="منذ أسبوع"/></div></div>
    </div>
  );

  const renderStats = () => (
    <div className="page-stack"><div className="page-intro"><div><div className="eyebrow">كل دقيقة بتفرق</div><h1>إنجازاتي <span className="gradient-text">🏆</span></h1><p>شوف تطورك واحتفل بكل خطوة عملتها.</p></div><span className="date-chip">آخر 7 أيام <ChevronDown size={15}/></span></div>
      <div className="stats-grid"><Stat icon={<Clock3/>} label="ساعات المذاكرة" value="18.5" note="+12% عن الأسبوع السابق" tone="cyan"/><Stat icon={<Zap/>} label="نقاط الخبرة" value="680 XP" note="مستواك 8" tone="violet"/><Stat icon={<Flame/>} label="أطول سلسلة" value="12 يوم" note="رقمك القياسي" tone="orange"/><Stat icon={<Target/>} label="معدل الالتزام" value="86%" note="أداء ممتاز" tone="green"/></div>
      <div className="content-grid"><div className="panel"><div className="section-head"><div><h3>وقت المذاكرة الأسبوعي</h3><p>ساعات التركيز يوم بيوم.</p></div></div><div className="chart"><div className="chart-y"><span>5س</span><span>4س</span><span>3س</span><span>2س</span><span>1س</span></div><div className="chart-bars">{["س","ح","ن","ث","ر","خ","ج"].map((d,i)=><div key={d}><i style={{height:[44,72,55,91,63,35,20][i]+"%"}}/><span>{d}</span></div>)}</div></div></div><div className="panel"><div className="section-head"><div><h3>إنجازاتك</h3><p>الحاجات اللي تستاهل تفتخر بيها.</p></div></div><div className="achievement"><div className="achievement-icon gold"><Flame/></div><div><b>أسبوع من الالتزام</b><small>ذاكرت 7 أيام متتالية</small></div><CheckCircle2/></div><div className="achievement"><div className="achievement-icon violet"><BookOpen/></div><div><b>أول 10 ساعات</b><small>وصلت لعشر ساعات مذاكرة</small></div><CheckCircle2/></div><div className="achievement"><div className="achievement-icon cyan"><Users/></div><div><b>روح الفريق</b><small>شاركت في غرفة جماعية</small></div><CheckCircle2/></div></div></div>
    </div>
  );

  if (authChecked && supabase && !userEmail) {
    return (
      <AuthGate
        onAuthed={() => {
          void requestNotificationPermission();
          void pullStudyDataFromSupabase().then((remote) => {
            if (!remote) return;
            if (remote.tasks?.length) setTasks(remote.tasks as Task[]);
            if (remote.notes?.length) setNotes(remote.notes as Note[]);
            if (remote.prefs) {
              if (remote.prefs.theme) setTheme(remote.prefs.theme);
              if (remote.prefs.accent) setAccent(remote.prefs.accent);
              if (remote.prefs.selectedSubject) setSelectedSubject(remote.prefs.selectedSubject);
            }
          });
        }}
      />
    );
  }

  return (
    <main className={`app-shell theme-${theme} accent-${accent}`}>
      <aside className={`sidebar ${mobileMenu?"mobile-open":""}`}>
        <div className="brand"><div className="brand-mark"><GraduationCap size={23}/></div><div><b>Squad<span>Study</span></b><small>YOUR STUDY UNIVERSE</small></div><button className="mobile-close" onClick={()=>setMobileMenu(false)}><X/></button></div>
        <div className="profile-card"><div className="profile-avatar">م<span className="avatar-status"/></div><div className="profile-info"><b>محمد شريف</b><small>المستوى 08 · باحث</small></div><ChevronDown size={15}/></div>
        <div className="nav-label">القائمة الرئيسية</div>
        <nav>{navItems.map(n=>{const Icon=n.icon;return <button key={n.id} className={`nav-item ${active===n.id?"active":""}`} onClick={()=>{setActive(n.id);setMobileMenu(false)}}><Icon size={18}/><span>{n.label}</span>{n.id==="squad"&&<i className="nav-count">4</i>}</button>})}</nav>
        <div className="sidebar-spacer"/>
        <div className="sidebar-streak"><div className="streak-icon"><Flame size={19}/></div><div><b>7 أيام متتالية!</b><small>حافظ على حماسك 🔥</small></div></div>
        <button className="nav-item" onClick={()=>setShowTheme(true)}><Palette size={18}/><span>تخصيص المظهر</span></button>
        <button className="nav-item" onClick={()=>setToast("الإعدادات العامة قيد التجهيز")}><Settings size={18}/><span>الإعدادات</span></button>
        <div className="sidebar-footer"><span>Squad Study v2.0</span><span>صُنع للمذاكرة ♡</span></div>
      </aside>
      {mobileMenu&&<div className="mobile-overlay" onClick={()=>setMobileMenu(false)}/>}
      <div className="main-area">
        <header className="topbar"><div className="topbar-right"><button className="mobile-menu-btn" onClick={()=>setMobileMenu(true)}><Menu/></button><div className="breadcrumb"><span>Squad Study</span><ChevronLeft size={14}/><b>{pageTitle}</b></div></div><div className="topbar-actions"><div className="top-search"><Search size={16}/><input placeholder="دور على حاجة..." /></div><button className="top-icon" title="المساعدة" onClick={()=>setToast("أهلاً بيك في Squad Study!") }><CircleHelp/></button><button className="top-icon notification" title="الإشعارات" onClick={()=>setToast("مفيش إشعارات جديدة") }><Bell/><i/></button><div className="top-avatar">م</div></div></header>
        <div className="page-content">
          {active==="home"&&renderHome()}
          {active==="tasks"&&renderTasks()}
          {active==="focus"&&renderFocus()}
          {active==="workspace"&&renderWorkspace()}
          {active==="squad"&&renderSquad()}
          {active==="assistant"&&renderAssistant()}
          {active==="library"&&renderLibrary()}
          {active==="stats"&&renderStats()}
        </div>
      </div>

      {showTaskForm&&<Modal title="مهمة جديدة" onClose={()=>setShowTaskForm(false)}><label>اسم المهمة</label><input className="modal-input" value={newTask} onChange={e=>setNewTask(e.target.value)} placeholder="مثلاً: مراجعة الفصل الأول"/><label>المادة</label><select className="modal-input" value={selectedSubject} onChange={e=>setSelectedSubject(e.target.value)}>{initialSubjects.map(s=><option key={s.name}>{s.name}</option>)}</select><button className="primary-btn full-btn" onClick={addTask}>حفظ المهمة <Check size={16}/></button></Modal>}
      {showNoteForm&&<Modal title="ملاحظة جديدة" onClose={()=>setShowNoteForm(false)}><label>عنوان الملاحظة</label><input className="modal-input" value={noteTitle} onChange={e=>setNoteTitle(e.target.value)} placeholder="عنوان بسيط"/><label>المحتوى</label><textarea className="modal-input" rows={4} value={newNote} onChange={e=>setNewNote(e.target.value)} placeholder="اكتب أفكارك هنا..."/><button className="primary-btn full-btn" onClick={addNote}>حفظ الملاحظة <Check size={16}/></button></Modal>}
      {showTheme&&<Modal title="خصص شكل مساحتك" onClose={()=>setShowTheme(false)}><label>لون الصفحة</label><div className="theme-choices"><button className={theme==="midnight"?"chosen":""} onClick={()=>setTheme("midnight")}><i className="swatch midnight-swatch"/> Midnight</button><button className={theme==="deep"?"chosen":""} onClick={()=>setTheme("deep")}><i className="swatch deep-swatch"/> Deep Ocean</button><button className={theme==="light"?"chosen":""} onClick={()=>setTheme("light")}><i className="swatch light-swatch"/> Light</button></div><label>اللون الأساسي</label><div className="accent-choices">{["violet","cyan","blue","green","rose","amber"].map(c=><button key={c} className={`accent-dot ${c} ${accent===c?"chosen":""}`} onClick={()=>setAccent(c)} title={c}/>)}</div><button className="primary-btn full-btn" onClick={()=>setShowTheme(false)}>تطبيق المظهر <Check size={16}/></button></Modal>}
      {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
    </main>
  );
}

function Stat({icon,label,value,note,tone}:{icon:React.ReactNode,label:string,value:string,note:string,tone:string}){return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-copy"><span>{label}</span><b>{value}</b><small>{note}</small></div><div className={`stat-spark ${tone}`}>↗</div></div>}
function TaskRow({task,onToggle}:{task:Task,onToggle:()=>void}){return <div className={`task-row ${task.done?"is-done":""}`}><button className={`task-check ${task.done?"checked":""}`} onClick={onToggle}>{task.done&&<Check size={13}/>}</button><div className="task-copy"><b>{task.title}</b><small>{task.subject} <span>·</span> {task.time}</small></div><span className={`priority ${task.priority==="عالية"?"high":task.priority==="متوسطة"?"medium":"low"}`}>{task.priority}</span><button className="more-task"><MoreHorizontal size={17}/></button></div>}
function Friend({initials,name,status,color}:{initials:string,name:string,status:string,color:string}){return <div className="friend-row"><div className={`friend-avatar ${color}`}>{initials}<i/></div><div><b>{name}</b><small>{status}</small></div><button className="friend-action" title="إرسال رسالة"><MessageCircle size={16}/></button></div>}
function Avatar({text}:{text:string}){return <span className="tiny-avatar">{text}</span>}
function ToolItem({icon,title,desc,onClick}:{icon:React.ReactNode,title:string,desc:string,onClick?:()=>void}){return <button className="tool-item" onClick={onClick}><span className="tool-icon">{icon}</span><span><b>{title}</b><small>{desc}</small></span><ChevronLeft size={16}/></button>}
function FileRow({icon,name,meta,date}:{icon:string,name:string,meta:string,date:string}){return <div className="file-row"><div className={`file-icon ${icon.toLowerCase()}`}>{icon}</div><div className="file-copy"><b>{name}</b><small>{meta}</small></div><span className="file-date">{date}</span><button className="more-task"><MoreHorizontal size={18}/></button></div>}
function Modal({title,children,onClose}:{title:string,children:React.ReactNode,onClose:()=>void}){return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><h3>{title}</h3><button onClick={onClose}><X/></button></div>{children}</div></div>}







