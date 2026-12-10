'use client';

import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';
import { createClient } from '@/lib/supabase/client';
import {
  Plus,
  CalendarDays,
  CheckCircle2,
  Trash2,
  Clock3,
  Loader2,
  Sparkles,
  AlertTriangle,
  Filter,
  ArrowUpDown,
} from 'lucide-react';

type Task = {
  id: string;
  title: string;
  subject: string | null;
  due_date: string | null;
  completed: boolean;
};

type StatusFilter = 'all' | 'pending' | 'completed' | 'overdue';
type SortMode = 'newest' | 'due_soon';

const SUBJECTS = [
  'الرياضيات',
  'الفيزياء',
  'الكيمياء',
  'الأحياء',
  'اللغة الإنجليزية',
  'أخرى',
];

function isOverdue(task: Task): boolean {
  if (task.completed || !task.due_date) return false;
  const parsed = new Date(task.due_date).getTime();
  return !Number.isNaN(parsed) && parsed < Date.now();
}

function isDueToday(task: Task): boolean {
  if (!task.due_date) return false;
  const d = new Date(task.due_date);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function extractPlanItems(rawText: string): string[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^[\s•\-*–—]+/, '')
        .replace(/^\d+[.)\-:]\s*/, '')
        .replace(/\*\*/g, '')
        .trim()
    )
    .filter((line) => line.length >= 4 && line.length <= 120);

  return Array.from(new Set(lines)).slice(0, 6);
}

export default function Planner() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('الرياضيات');
  const [due, setDue] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [subjectFilter, setSubjectFilter] = useState('الكل');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [aiPlan, setAiPlan] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [importingPlan, setImportingPlan] = useState(false);

  const db = createClient();

  useEffect(() => {
    (async () => {
      if (db) {
        const {
          data: { user },
        } = await db.auth.getUser();
        if (user) {
          const { data, error: fetchError } = await db
            .from('tasks')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });
          if (fetchError) setError(fetchError.message);
          else setTasks(data || []);
        }
      }
      setLoading(false);
    })();
  }, []);

  async function insertTaskRecord(taskTitle: string, taskSubject: string, taskDue: string | null) {
    if (!db) {
      setError('أضف إعدادات Supabase لحفظ المهام.');
      return null;
    }
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) {
      setError('سجّل الدخول أولاً لحفظ مهامك.');
      return null;
    }
    const { data, error: insertError } = await db
      .from('tasks')
      .insert({
        user_id: user.id,
        title: taskTitle.trim(),
        subject: taskSubject,
        due_date: taskDue,
      })
      .select()
      .single();

    if (insertError) {
      setError(insertError.message);
      return null;
    }
    return data as Task;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError('');
    const created = await insertTaskRecord(title, subject, due || null);
    if (created) {
      setTasks((v) => [created, ...v]);
      setTitle('');
      setDue('');
    }
  }

  async function addSinglePlanItem(itemTitle: string) {
    setError('');
    const created = await insertTaskRecord(itemTitle, subject, null);
    if (created) {
      setTasks((v) => [created, ...v]);
    }
  }

  async function addAllPlanItems(items: string[]) {
    if (!items.length || importingPlan) return;
    setImportingPlan(true);
    setError('');
    const added: Task[] = [];
    for (const item of items) {
      const created = await insertTaskRecord(item, subject, null);
      if (created) added.push(created);
    }
    if (added.length > 0) {
      setTasks((v) => [...added.reverse(), ...v]);
    }
    setImportingPlan(false);
  }

  async function toggle(t: Task) {
    if (!db) return;
    const { error: updateError } = await db
      .from('tasks')
      .update({ completed: !t.completed })
      .eq('id', t.id);
    if (!updateError) {
      setTasks((v) => v.map((x) => (x.id === t.id ? { ...x, completed: !x.completed } : x)));
    }
  }

  async function remove(id: string) {
    if (!db) return;
    const { error: deleteError } = await db.from('tasks').delete().eq('id', id);
    if (!deleteError) {
      setTasks((v) => v.filter((t) => t.id !== id));
    }
  }

  async function generateSmartPlan() {
    setAiLoading(true);
    setAiPlan('');
    const pendingTitles = tasks
      .filter((t) => !t.completed)
      .slice(0, 8)
      .map((t) => `- ${t.title} (${t.subject || 'عام'})`)
      .join('\n');

    const prompt = pendingTitles
      ? `رتب لي خطة مذاكرة مركزة وسريعة في نقاط واضحة باللغة العربية للمهام التالية:\n${pendingTitles}`
      : `اقترح خطة مذاكرة يومية مختصرة في نقاط واضحة باللغة العربية لمادة ${subject}.`;

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt }),
      });
      const json = await res.json();
      setAiPlan(json.answer || json.error || 'تعذر توليد الخطة حالياً.');
    } catch {
      setAiPlan('تعذر الاتصال بالمساعد الذكي حالياً.');
    } finally {
      setAiLoading(false);
    }
  }

  const completedCount = tasks.filter((t) => t.completed).length;
  const remainingCount = tasks.filter((t) => !t.completed).length;
  const overdueCount = tasks.filter((t) => isOverdue(t)).length;
  const todayCount = tasks.filter((t) => !t.completed && isDueToday(t)).length;
  const extractedPlanItems = useMemo(() => (aiPlan ? extractPlanItems(aiPlan) : []), [aiPlan]);

  const availableSubjects = useMemo(() => {
    const set = new Set<string>(['الكل', ...SUBJECTS]);
    for (const t of tasks) {
      if (t.subject) set.add(t.subject);
    }
    return Array.from(set);
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const list = tasks.filter((t) => {
      if (subjectFilter !== 'الكل' && (t.subject || 'أخرى') !== subjectFilter) return false;
      if (statusFilter === 'completed' && !t.completed) return false;
      if (statusFilter === 'pending' && t.completed) return false;
      if (statusFilter === 'overdue' && !isOverdue(t)) return false;
      return true;
    });

    if (sortMode === 'due_soon') {
      return [...list].sort((a, b) => {
        const ta = a.due_date ? new Date(a.due_date).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.due_date ? new Date(b.due_date).getTime() : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
    }

    return list;
  }, [tasks, subjectFilter, statusFilter, sortMode]);

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-3 md:p-6 max-w-[1450px] mx-auto w-full pb-24 lg:pb-6">
        <Topbar />

        <div className="glass rounded-3xl p-5 md:p-6 mb-5 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-amber-200 text-xs mb-1.5">خطط بذكاء، أنجز بثقة</div>
              <h1 className="text-2xl font-extrabold">المخطط الدراسي الذكي</h1>
              <p className="muted text-sm mt-1.5">
                رتّب مهامك حسب المادة والموعد، وتابع المتأخر منها، وحوّل خطط المساعد إلى مهام بضغطة واحدة.
              </p>
            </div>

            <button
              type="button"
              disabled={aiLoading}
              onClick={generateSmartPlan}
              className="rounded-xl px-4 py-2.5 text-xs font-bold text-teal-200 border border-teal-300/25 bg-teal-300/10 hover:bg-teal-300/15 flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              {aiLoading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              <span>{aiLoading ? 'جارٍ توليد الخطة...' : 'توليد خطة ذكية بالمساعد'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-4 mt-5 text-xs tabular-nums">
            <span>
              <b className="text-emerald-300">{completedCount}</b> مكتملة
            </span>
            <span>
              <b>{remainingCount}</b> متبقية
            </span>
            <span>
              <b className="text-amber-200">{todayCount}</b> مستحقة اليوم
            </span>
            <span>
              <b className={overdueCount > 0 ? 'text-rose-300' : 'text-slate-300'}>{overdueCount}</b> متأخرة
            </span>
          </div>

          {aiPlan && (
            <div className="mt-4 rounded-2xl bg-[#0b1726]/90 border border-teal-300/20 p-4 text-xs leading-6 text-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-teal-300 flex items-center gap-1.5">
                  <Sparkles size={14} />
                  <span>خطة المذاكرة المقترحة</span>
                </div>
                {extractedPlanItems.length > 0 && (
                  <button
                    type="button"
                    disabled={importingPlan}
                    onClick={() => addAllPlanItems(extractedPlanItems)}
                    className="rounded-xl px-3 py-1.5 text-[11px] font-bold bg-amber-300/15 text-amber-200 border border-amber-300/30 hover:bg-amber-300/20 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {importingPlan ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                    <span>إضافة كل البنود ({extractedPlanItems.length})</span>
                  </button>
                )}
              </div>

              <div className="whitespace-pre-wrap">{aiPlan}</div>

              {extractedPlanItems.length > 0 && (
                <div className="pt-2 border-t border-white/5 flex flex-wrap gap-1.5">
                  {extractedPlanItems.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => addSinglePlanItem(item)}
                      className="text-[11px] px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-200 inline-flex items-center gap-1.5 max-w-full"
                    >
                      <Plus size={12} className="text-teal-300 shrink-0" />
                      <span className="truncate">{item}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[.85fr_1.5fr] gap-4 min-w-0">
          <section className="glass rounded-2xl p-5 h-fit min-w-0">
            <h2 className="font-bold flex items-center gap-2 mb-4 text-sm">
              <Plus size={17} className="text-amber-300 shrink-0" />
              <span>إضافة مهمة جديدة</span>
            </h2>

            <form onSubmit={add} className="space-y-3">
              <label className="block text-xs">
                اسم المهمة
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="field mt-2"
                  placeholder="مثال: حل مسائل الفصل الثالث"
                  required
                />
              </label>

              <label className="block text-xs">
                المادة
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="field mt-2"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} className="bg-slate-900">
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                موعد التسليم (اختياري)
                <input
                  type="datetime-local"
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                  className="field mt-2"
                />
              </label>

              <button type="submit" className="gold-button rounded-xl w-full py-3 text-sm">
                إضافة إلى خطتي
              </button>
            </form>

            {error && <p className="text-xs text-rose-300 mt-3">{error}</p>}
          </section>

          <section className="glass rounded-2xl p-5 min-w-0">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
              <h2 className="font-bold flex items-center gap-2 text-sm">
                <CalendarDays size={17} className="text-amber-300 shrink-0" />
                <span>قائمة المهام</span>
              </h2>
              <span className="text-[11px] muted tabular-nums">
                عرض {filteredTasks.length} من {tasks.length} مهمة
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-white/5">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'all', label: 'الكل' },
                  { key: 'pending', label: 'المتبقية' },
                  { key: 'completed', label: 'المكتملة' },
                  { key: 'overdue', label: `المتأخرة (${overdueCount})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key as StatusFilter)}
                    className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors ${
                      statusFilter === tab.key
                        ? 'bg-amber-300/20 text-amber-200 border border-amber-300/30 font-bold'
                        : 'bg-white/[0.03] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-slate-300 shrink-0">
                  <Filter size={13} className="text-amber-300" />
                  <select
                    value={subjectFilter}
                    onChange={(e) => setSubjectFilter(e.target.value)}
                    className="rounded-xl bg-[#0b1726] border border-white/10 px-2.5 py-1.5 text-xs outline-none"
                  >
                    {availableSubjects.map((sub) => (
                      <option key={sub} value={sub} className="bg-slate-900">
                        {sub}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setSortMode((m) => (m === 'newest' ? 'due_soon' : 'newest'))}
                  className="rounded-xl bg-[#0b1726] border border-white/10 px-2.5 py-1.5 text-xs text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ArrowUpDown size={12} className="text-amber-300" />
                  <span>{sortMode === 'due_soon' ? 'الأقرب تسليمًا' : 'الأحدث إضافة'}</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="animate-spin text-amber-300" />
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className="text-center py-12 muted">
                <CalendarDays size={34} className="mx-auto mb-3 opacity-40" />
                <p className="text-sm">لا توجد مهام مطابقة للفلاتر الحالية.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredTasks.map((t) => {
                  const late = isOverdue(t);
                  const today = !t.completed && isDueToday(t);
                  return (
                    <div
                      key={t.id}
                      className={`rounded-xl p-3 flex items-center gap-3 border transition-colors ${
                        late
                          ? 'bg-rose-500/[0.06] border-rose-400/25'
                          : 'muted-panel border-white/5'
                      }`}
                    >
                      <button
                        type="button"
                        aria-label={t.completed ? 'إلغاء إكمال المهمة' : 'إكمال المهمة'}
                        onClick={() => toggle(t)}
                        className="shrink-0"
                      >
                        <CheckCircle2
                          size={19}
                          className={t.completed ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'}
                        />
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-sm font-medium truncate ${t.completed ? 'line-through muted' : ''}`}>
                            {t.title}
                          </span>
                          {late && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-200 whitespace-nowrap">
                              <AlertTriangle size={11} /> متأخرة
                            </span>
                          )}
                          {!late && today && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-amber-400/15 text-amber-200 whitespace-nowrap">
                              اليوم
                            </span>
                          )}
                        </div>

                        <div className="text-[10px] muted mt-1 flex flex-wrap items-center gap-2 tabular-nums">
                          <span>{t.subject || 'بدون مادة'}</span>
                          {t.due_date && (
                            <span className="inline-flex items-center gap-1">
                              <Clock3 size={12} />
                              {new Date(t.due_date).toLocaleString('ar')}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => remove(t.id)}
                        aria-label="حذف المهمة"
                        className="text-slate-500 hover:text-rose-300 shrink-0 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}