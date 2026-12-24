"use client";

import { useState } from "react";

type AiMode = "tutor" | "summary" | "quiz" | "flashcards";

const MODE_LABELS: Record<AiMode, string> = {
  tutor: "المدرس الذكي",
  summary: "ملخص سريع",
  quiz: "اختبار تدريبي",
  flashcards: "بطاقات مراجعة",
};

export function AiLabPanel() {
  const [mode, setMode] = useState<AiMode>("tutor");
  const [prompt, setPrompt] = useState("");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleRun(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, prompt: trimmed }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.error === "string" ? data.error : "تعذر الحصول على رد من الخادم");
        return;
      }

      const text =
        data?.reply ||
        data?.text ||
        data?.result ||
        data?.message ||
        JSON.stringify(data, null, 2);
      setOutput(String(text));
    } catch {
      setError("حدث خطأ في الاتصال بـ /api/ai");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">معمل الذكاء الاصطناعي</h2>
          <p className="text-xs opacity-75">متصل مباشرة بـ /api/ai</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(MODE_LABELS) as AiMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-xl border px-3 py-1.5 text-xs ${
                mode === m ? "font-semibold opacity-100" : "opacity-70"
              }`}
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleRun} className="space-y-3">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={4}
          placeholder="اكتب الدرس أو السؤال أو النص المطلوب شرحه أو تلخيصه..."
          className="w-full rounded-xl border bg-transparent p-3 text-sm outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl border px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "جاري التوليد..." : `تشغيل ${MODE_LABELS[mode]}`}
        </button>
      </form>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {output && (
        <pre className="whitespace-pre-wrap rounded-xl border p-4 text-xs leading-6">
          {output}
        </pre>
      )}
    </section>
  );
}