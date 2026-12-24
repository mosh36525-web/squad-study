"use client";

import { useEffect, useState } from "react";

interface StudyNote {
  id: string;
  text: string;
  done: boolean;
}

interface StudyResource {
  id: string;
  title: string;
  url: string;
}

const NOTES_KEY = "squad_study_extra_notes_v1";
const RESOURCES_KEY = "squad_study_extra_resources_v1";

export function ExtraStudyToolsPanel() {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [noteInput, setNoteInput] = useState("");
  const [resources, setResources] = useState<StudyResource[]>([]);
  const [resTitle, setResTitle] = useState("");
  const [resUrl, setResUrl] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    try {
      const rawNotes = window.localStorage.getItem(NOTES_KEY);
      if (rawNotes) {
        const parsed = JSON.parse(rawNotes);
        if (Array.isArray(parsed)) setNotes(parsed);
      }
      const rawRes = window.localStorage.getItem(RESOURCES_KEY);
      if (rawRes) {
        const parsed = JSON.parse(rawRes);
        if (Array.isArray(parsed)) setResources(parsed);
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, []);

  function saveNotes(next: StudyNote[]) {
    setNotes(next);
    try {
      window.localStorage.setItem(NOTES_KEY, JSON.stringify(next));
    } catch {
      setStatus("تعذر حفظ الملاحظات محلياً");
    }
  }

  function saveResources(next: StudyResource[]) {
    setResources(next);
    try {
      window.localStorage.setItem(RESOURCES_KEY, JSON.stringify(next));
    } catch {
      setStatus("تعذر حفظ المكتبة محلياً");
    }
  }

  function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    const item: StudyNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: trimmed,
      done: false,
    };
    saveNotes([item, ...notes]);
    setNoteInput("");
    setStatus("تمت إضافة الملاحظة");
  }

  function toggleNote(id: string) {
    saveNotes(notes.map((n) => (n.id === id ? { ...n, done: !n.done } : n)));
  }

  function deleteNote(id: string) {
    saveNotes(notes.filter((n) => n.id !== id));
  }

  function handleAddResource(e: React.FormEvent) {
    e.preventDefault();
    const title = resTitle.trim();
    const url = resUrl.trim();
    if (!title || !url) return;
    const safeUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const item: StudyResource = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      url: safeUrl,
    };
    saveResources([item, ...resources]);
    setResTitle("");
    setResUrl("");
    setStatus("تمت إضافة المرجع إلى المكتبة");
  }

  function deleteResource(id: string) {
    saveResources(resources.filter((r) => r.id !== id));
  }

  const reviewedCount = notes.filter((n) => n.done).length;

  return (
    <section className="space-y-5 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">أدوات الدراسة الإضافية</h2>
          <p className="text-xs opacity-75">ملاحظات سريعة، مكتبة مراجع، وملخص جاهز للمراجعة</p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="rounded-xl border px-3 py-1.5">
            الملاحظات: {reviewedCount}/{notes.length}
          </span>
          <span className="rounded-xl border px-3 py-1.5">
            المراجع: {resources.length}
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">دفتر الملاحظات السريعة</h3>
          <form onSubmit={handleAddNote} className="flex gap-2">
            <input
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="اكتب نقطة مهمة أو قانون للمراجعة..."
              className="flex-1 rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
            />
            <button
              type="submit"
              className="rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
            >
              إضافة
            </button>
          </form>

          {notes.length === 0 ? (
            <p className="text-xs opacity-70">لا توجد ملاحظات محفوظة بعد.</p>
          ) : (
            <ul className="space-y-2">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => toggleNote(n.id)}
                    className={`flex-1 text-right ${n.done ? "line-through opacity-60" : ""}`}
                  >
                    {n.text}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(n.id)}
                    className="rounded-lg border px-2 py-1 opacity-75 hover:opacity-100"
                  >
                    حذف
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">مكتبة الملفات والروابط</h3>
          <form onSubmit={handleAddResource} className="space-y-2">
            <input
              value={resTitle}
              onChange={(e) => setResTitle(e.target.value)}
              placeholder="عنوان الملف أو الملخص"
              className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
            />
            <div className="flex gap-2">
              <input
                value={resUrl}
                onChange={(e) => setResUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
              />
              <button
                type="submit"
                className="rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
              >
                حفظ
              </button>
            </div>
          </form>

          {resources.length === 0 ? (
            <p className="text-xs opacity-70">لا توجد مراجع مضافة بعد.</p>
          ) : (
            <ul className="space-y-2">
              {resources.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                >
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate font-medium underline underline-offset-4"
                  >
                    {r.title}
                  </a>
                  <button
                    type="button"
                    onClick={() => deleteResource(r.id)}
                    className="rounded-lg border px-2 py-1 opacity-75 hover:opacity-100"
                  >
                    حذف
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {status && <p className="text-xs opacity-85">{status}</p>}
    </section>
  );
}