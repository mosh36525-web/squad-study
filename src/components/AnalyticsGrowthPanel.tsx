"use client";

import { useEffect, useState } from "react";

type RangeKey = "7d" | "30d";

interface SubjectMetric {
  subject: string;
  hours: number;
  accuracy: number;
  note: string;
}

const METRICS_BY_RANGE: Record<RangeKey, { hours: string; sessions: number; streak: number; subjects: SubjectMetric[] }> = {
  "7d": {
    hours: "14.5h",
    sessions: 19,
    streak: 6,
    subjects: [
      { subject: "الرياضيات / القدرات", hours: 5.2, accuracy: 86, note: "تحسن واضح في الجبر؛ راجع الهندسة." },
      { subject: "الفيزياء", hours: 4.1, accuracy: 74, note: "أقل دقة هذا الأسبوع؛ أضف مسائل تطبيقية." },
      { subject: "اللغة الإنجليزية", hours: 3.0, accuracy: 91, note: "ثبات ممتاز في القراءة والمفردات." },
      { subject: "الحاسب والبرمجة", hours: 2.2, accuracy: 89, note: "إنجاز جيد في المشاريع العملية." },
    ],
  },
  "30d": {
    hours: "58.0h",
    sessions: 74,
    streak: 14,
    subjects: [
      { subject: "الرياضيات / القدرات", hours: 21.0, accuracy: 84, note: "أعلى حجم مذاكرة شهري." },
      { subject: "الفيزياء", hours: 15.5, accuracy: 76, note: "تحتاج جلسة مراجعة أسبوعية ثابتة." },
      { subject: "اللغة الإنجليزية", hours: 12.0, accuracy: 90, note: "أداء مستقر فوق 85%." },
      { subject: "الحاسب والبرمجة", hours: 9.5, accuracy: 88, note: "تقدم مستمر في التطبيق." },
    ],
  },
};

const HEATMAP_7D = [65, 80, 45, 90, 70, 55, 85];
const STORAGE_KEY = "squad_study_daily_goal_hours";

export function AnalyticsGrowthPanel() {
  const [range, setRange] = useState<RangeKey>("7d");
  const [dailyGoal, setDailyGoal] = useState<number>(3);
  const [savedNotice, setSavedNotice] = useState<string>("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? Number(raw) : NaN;
      if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 12) {
        setDailyGoal(parsed);
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, []);

  function handleSaveGoal(nextGoal: number) {
    const clamped = Math.min(12, Math.max(1, nextGoal));
    setDailyGoal(clamped);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(clamped));
      setSavedNotice(`تم حفظ الهدف اليومي: ${clamped} ساعات`);
    } catch {
      setSavedNotice("تعذر حفظ الهدف محلياً");
    }
  }

  const data = METRICS_BY_RANGE[range];
  const weakest = [...data.subjects].sort((a, b) => a.accuracy - b.accuracy)[0];

  return (
    <section className="space-y-5 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">لوحة التحليلات والتطور</h2>
          <p className="text-xs opacity-75">ملخص الأداء، خريطة النشاط، ونقاط الضعف المقترحة</p>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setRange("7d")}
            className={`rounded-xl border px-3 py-1.5 text-xs ${range === "7d" ? "font-semibold" : "opacity-70"}`}
          >
            آخر 7 أيام
          </button>
          <button
            type="button"
            onClick={() => setRange("30d")}
            className={`rounded-xl border px-3 py-1.5 text-xs ${range === "30d" ? "font-semibold" : "opacity-70"}`}
          >
            آخر 30 يوماً
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border p-4">
          <p className="text-xs opacity-70">إجمالي المذاكرة</p>
          <p className="mt-1 text-xl font-bold">{data.hours}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs opacity-70">الجلسات المكتملة</p>
          <p className="mt-1 text-xl font-bold">{data.sessions}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs opacity-70">سلسلة الالتزام</p>
          <p className="mt-1 text-xl font-bold">{data.streak} أيام</p>
        </div>
      </div>

      <div className="space-y-2 rounded-xl border p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold">خريطة النشاط اليومي</span>
          <span className="opacity-70">السبت → الجمعة</span>
        </div>
        <div className="grid grid-cols-7 gap-2 pt-1">
          {HEATMAP_7D.map((level, idx) => (
            <div key={idx} className="space-y-1 text-center">
              <div className="h-10 rounded-lg border" style={{ opacity: Math.max(0.25, level / 100) }} />
              <span className="text-[11px] opacity-75">{level}%</span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <h3 className="text-sm font-semibold">توزيع المواد والدقة</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.subjects.map((item) => (
            <div key={item.subject} className="rounded-xl border p-4 space-y-1.5">
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>{item.subject}</span>
                <span>{item.accuracy}%</span>
              </div>
              <p className="text-xs opacity-75">{item.hours} ساعة · {item.note}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-xs">
        <div>
          <p className="font-semibold">توصية ذكية: ركّز على {weakest.subject}</p>
          <p className="opacity-75">{weakest.note}</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="daily-goal-input" className="opacity-80">الهدف اليومي (ساعات):</label>
          <input
            id="daily-goal-input"
            type="number"
            min={1}
            max={12}
            value={dailyGoal}
            onChange={(e) => handleSaveGoal(Number(e.target.value))}
            className="w-16 rounded-lg border bg-transparent px-2 py-1 text-center text-sm"
          />
        </div>
      </div>

      {savedNotice && <p className="text-xs opacity-85">{savedNotice}</p>}
    </section>
  );
}