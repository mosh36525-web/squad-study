"use client";

import { useEffect, useState } from "react";

type ReportStatus = "pending" | "resolved" | "dismissed";

interface ModerationReport {
  id: string;
  target: string;
  reason: string;
  date: string;
  status: ReportStatus;
}

interface FeatureFlag {
  id: string;
  label: string;
  enabled: boolean;
}

const DEFAULT_REPORTS: ModerationReport[] = [
  { id: "r1", target: "منشور في Squad Alpha", reason: "محتوى خارج نطاق المذاكرة", date: "منذ 3 ساعات", status: "pending" },
  { id: "r2", target: "تعليق في غرفة الفيزياء", reason: "رابط غير موثوق", date: "منذ يوم", status: "pending" },
  { id: "r3", target: "مستخدم #4021", reason: "إزعاج متكرر في الصوت", date: "منذ يومين", status: "resolved" },
];

const DEFAULT_FLAGS: FeatureFlag[] = [
  { id: "voice", label: "غرف الصوت الجماعية (WebRTC)", enabled: true },
  { id: "ai_lab", label: "معمل الذكاء الاصطناعي (/api/ai)", enabled: true },
  { id: "social_posts", label: "منشورات السكواد المفتوحة", enabled: true },
  { id: "guest_mode", label: "دخول الضيف بدون حساب", enabled: false },
];

const REPORTS_KEY = "squad_study_admin_reports_v1";
const FLAGS_KEY = "squad_study_admin_flags_v1";

const STATUS_LABEL: Record<ReportStatus, string> = {
  pending: "قيد المراجعة",
  resolved: "تم الحل",
  dismissed: "مرفوض",
};

export function AdminModerationPanel() {
  const [reports, setReports] = useState<ModerationReport[]>(DEFAULT_REPORTS);
  const [flags, setFlags] = useState<FeatureFlag[]>(DEFAULT_FLAGS);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const rawReports = window.localStorage.getItem(REPORTS_KEY);
      if (rawReports) {
        const parsed = JSON.parse(rawReports);
        if (Array.isArray(parsed) && parsed.length > 0) setReports(parsed);
      }
      const rawFlags = window.localStorage.getItem(FLAGS_KEY);
      if (rawFlags) {
        const parsed = JSON.parse(rawFlags);
        if (Array.isArray(parsed) && parsed.length > 0) setFlags(parsed);
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, []);

  function updateReportStatus(id: string, status: ReportStatus) {
    const next = reports.map((r) => (r.id === id ? { ...r, status } : r));
    setReports(next);
    try {
      window.localStorage.setItem(REPORTS_KEY, JSON.stringify(next));
      setNotice(`تم تحديث حالة البلاغ إلى: ${STATUS_LABEL[status]}`);
    } catch {
      setNotice("تعذر حفظ التحديث محلياً");
    }
  }

  function toggleFlag(id: string) {
    const next = flags.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f));
    setFlags(next);
    try {
      window.localStorage.setItem(FLAGS_KEY, JSON.stringify(next));
      setNotice("تم تحديث إعداد الميزة");
    } catch {
      setNotice("تعذر حفظ إعداد الميزة محلياً");
    }
  }

  const pendingCount = reports.filter((r) => r.status === "pending").length;
  const enabledFlagsCount = flags.filter((f) => f.enabled).length;

  return (
    <section className="space-y-5 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">لوحة الإدارة والإشراف</h2>
          <p className="text-xs opacity-75">مراجعة البلاغات، التحكم في الميزات، ومؤشرات النشاط</p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="rounded-xl border px-3 py-1.5">بلاغات مفتوحة: {pendingCount}</span>
          <span className="rounded-xl border px-3 py-1.5">ميزات مفعّلة: {enabledFlagsCount}/{flags.length}</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2.5 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">البلاغات الواردة</h3>
          <div className="space-y-2">
            {reports.map((rep) => (
              <div key={rep.id} className="rounded-xl border p-3 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{rep.target}</span>
                  <span className="opacity-70">{STATUS_LABEL[rep.status]}</span>
                </div>
                <p className="opacity-80">{rep.reason} · {rep.date}</p>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateReportStatus(rep.id, "resolved")}
                    className="rounded-lg border px-2.5 py-1 text-[11px] hover:opacity-100 opacity-85"
                  >
                    تم الحل
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReportStatus(rep.id, "dismissed")}
                    className="rounded-lg border px-2.5 py-1 text-[11px] hover:opacity-100 opacity-75"
                  >
                    رفض
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReportStatus(rep.id, "pending")}
                    className="rounded-lg border px-2.5 py-1 text-[11px] hover:opacity-100 opacity-70"
                  >
                    إعادة فتح
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">مفاتيح الميزات (Feature Flags)</h3>
          <div className="space-y-2">
            {flags.map((flag) => (
              <button
                key={flag.id}
                type="button"
                onClick={() => toggleFlag(flag.id)}
                className="flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-xs"
              >
                <span className="font-medium">{flag.label}</span>
                <span className={`font-semibold ${flag.enabled ? "opacity-100" : "opacity-60"}`}>
                  {flag.enabled ? "مفعّل" : "متوقف"}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {notice && <p className="text-xs opacity-85">{notice}</p>}
    </section>
  );
}