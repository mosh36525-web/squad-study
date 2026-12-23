'use client';

import React, { useEffect, useState } from 'react';

export type DeskToolId = 'tasks' | 'chapters' | 'focus-test';

interface TaskItem {
  id: string;
  text: string;
  done: boolean;
}

interface ChapterItem {
  id: string;
  title: string;
  progress: number;
}

const STORAGE_KEY = 'squad_study_desk_v1';

export default function MyDeskTools() {
  const [activeTool, setActiveTool] = useState<DeskToolId>('tasks');
  const [tasks, setTasks] = useState<TaskItem[]>([
    { id: '1', text: 'حل 20 سؤال قدرات / SAT', done: false },
    { id: '2', text: 'مراجعة ملخص الفصل الحالي', done: true },
  ]);
  const [newTask, setNewTask] = useState('');

  const [chapters, setChapters] = useState<ChapterItem[]>([
    { id: 'c1', title: 'Chapter 1 - Foundations', progress: 75 },
    { id: 'c2', title: 'Chapter 2 - Practice Set', progress: 30 },
  ]);

  const [focusScore, setFocusScore] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.activeTool) setActiveTool(parsed.activeTool);
      if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
      if (Array.isArray(parsed.chapters)) setChapters(parsed.chapters);
      if (typeof parsed.focusScore === 'string') setFocusScore(parsed.focusScore);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ activeTool, tasks, chapters, focusScore })
      );
    } catch {
      // ignore storage errors
    }
  }, [activeTool, tasks, chapters, focusScore]);

  const addTask = () => {
    const trimmed = newTask.trim();
    if (!trimmed) return;
    setTasks((prev) => [...prev, { id: String(Date.now()), text: trimmed, done: false }]);
    setNewTask('');
  };

  const toggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const bumpChapter = (id: string) => {
    setChapters((prev) =>
      prev.map((c) => (c.id === id ? { ...c, progress: c.progress >= 100 ? 0 : Math.min(100, c.progress + 25) } : c))
    );
  };

  return (
    <section
      dir="rtl"
      className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-slate-100 shadow-lg space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">My Desk — أدوات المكتب</h3>
        <div className="flex items-center gap-1.5">
          {[
            { id: 'tasks', label: 'Study Tasks' },
            { id: 'chapters', label: 'Chapter Tracker' },
            { id: 'focus-test', label: 'Focus Test' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTool(tab.id as DeskToolId)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                activeTool === tab.id
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-slate-950/60 text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTool === 'tasks' && (
        <div className="space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addTask()}
              placeholder="أضف مهمة مذاكرة..."
              className="flex-1 rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
            />
            <button
              type="button"
              onClick={addTask}
              className="rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              إضافة
            </button>
          </div>
          <ul className="space-y-1.5">
            {tasks.map((task) => (
              <li
                key={task.id}
                onClick={() => toggleTask(task.id)}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs hover:border-white/25"
              >
                <span className={task.done ? 'line-through text-slate-400' : 'text-slate-100'}>
                  {task.text}
                </span>
                <span className="text-[11px] text-emerald-400">{task.done ? 'مكتمل' : 'قيد التنفيذ'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {activeTool === 'chapters' && (
        <div className="space-y-2">
          {chapters.map((ch) => (
            <div
              key={ch.id}
              className="rounded-xl border border-white/10 bg-slate-950/50 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{ch.title}</span>
                <button
                  type="button"
                  onClick={() => bumpChapter(ch.id)}
                  className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] text-sky-300 hover:bg-white/20"
                >
                  +25%
                </button>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${ch.progress}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTool === 'focus-test' && (
        <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3 space-y-2.5 text-xs">
          <div className="text-slate-300">اختبار سريع: إيه أكتر نظام بيريّحك النهاردة؟</div>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'جلسات 50/10 عميقة', result: 'Deep Focus (50/10)' },
              { label: 'مراجعة سريعة 25/5', result: 'Sprint Pomodoro (25/5)' },
              { label: 'ساعة مفتوحة مع الشلة', result: 'Study Clock + Squad' },
            ].map((opt) => (
              <button
                key={opt.result}
                type="button"
                onClick={() => setFocusScore(opt.result)}
                className="rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-slate-200 hover:border-amber-400"
              >
                {opt.label}
              </button>
            ))}
          </div>
          {focusScore && (
            <div className="text-amber-300 font-semibold">النمط الأنسب ليك: {focusScore}</div>
          )}
        </div>
      )}
    </section>
  );
}