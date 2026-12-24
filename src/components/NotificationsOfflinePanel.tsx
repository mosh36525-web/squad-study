"use client";

import { useEffect, useState } from "react";

export function NotificationsOfflinePanel() {
  const [online, setOnline] = useState(true);
  const [permission, setPermission] = useState<string>("default");
  const [squadTitle, setSquadTitle] = useState("تذكير جلسة مذاكرة");
  const [squadBody, setSquadBody] = useState("السكواد بدأ جلسة جديدة الآن.");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setOnline(navigator.onLine);
    if ("Notification" in window) {
      setPermission(Notification.permission);
    }

    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  async function enablePush() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setStatus("المتصفح لا يدعم الإشعارات");
      return;
    }

    setBusy(true);
    setStatus("");
    try {
      const resPerm = await Notification.requestPermission();
      setPermission(resPerm);
      if (resPerm !== "granted") {
        setStatus("لم يتم منح إذن الإشعارات");
        return;
      }

      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
      const sub = reg?.pushManager ? await reg.pushManager.getSubscription() : null;

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub ? sub.toJSON() : { permission: resPerm } }),
      });

      if (!res.ok) {
        setStatus("تعذر تسجيل الاشتراك في /api/push/subscribe");
        return;
      }
      setStatus("تم تفعيل الإشعارات وتسجيل الاشتراك");
    } catch {
      setStatus("حدث خطأ أثناء تفعيل الإشعارات");
    } finally {
      setBusy(false);
    }
  }

  async function sendSquadAlert(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/push/squad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: squadTitle.trim(), body: squadBody.trim() }),
      });
      if (!res.ok) {
        setStatus("تعذر إرسال تنبيه السكواد");
        return;
      }
      setStatus("تم إرسال تنبيه السكواد عبر /api/push/squad");
    } catch {
      setStatus("حدث خطأ أثناء إرسال التنبيه");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">الإشعارات ووضع Offline</h2>
          <p className="text-xs opacity-75">
            حالة الشبكة: {online ? "متصل" : "غير متصل (Offline)"} · إذن الإشعارات: {permission}
          </p>
        </div>
        <button
          type="button"
          onClick={enablePush}
          disabled={busy}
          className="rounded-xl border px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
        >
          تفعيل إشعارات Push
        </button>
      </div>

      <form onSubmit={sendSquadAlert} className="grid gap-3 sm:grid-cols-2">
        <input
          value={squadTitle}
          onChange={(e) => setSquadTitle(e.target.value)}
          placeholder="عنوان التنبيه"
          className="rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
        />
        <input
          value={squadBody}
          onChange={(e) => setSquadBody(e.target.value)}
          placeholder="نص التنبيه للسكواد"
          className="rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
        />
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl border px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
          >
            إرسال تنبيه للسكواد
          </button>
        </div>
      </form>

      {status && <p className="text-xs opacity-85">{status}</p>}
    </section>
  );
}