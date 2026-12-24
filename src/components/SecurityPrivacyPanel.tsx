"use client";

import { useEffect, useState } from "react";

interface PrivacyPrefs {
  hideOnlineStatus: boolean;
  privateSquadInvites: boolean;
  localAnalyticsOnly: boolean;
}

const PRIVACY_KEY = "squad_study_privacy_prefs_v1";

const DEFAULT_PRIVACY: PrivacyPrefs = {
  hideOnlineStatus: false,
  privateSquadInvites: true,
  localAnalyticsOnly: true,
};

export function SecurityPrivacyPanel() {
  const [prefs, setPrefs] = useState<PrivacyPrefs>(DEFAULT_PRIVACY);
  const [localKeysCount, setLocalKeysCount] = useState<number>(0);
  const [notice, setNotice] = useState("");

  function refreshKeyCount() {
    try {
      let count = 0;
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith("squad_study_")) count += 1;
      }
      setLocalKeysCount(count);
    } catch {
      setLocalKeysCount(0);
    }
  }

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PRIVACY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setPrefs({
          hideOnlineStatus: Boolean(parsed?.hideOnlineStatus),
          privateSquadInvites: parsed?.privateSquadInvites !== false,
          localAnalyticsOnly: parsed?.localAnalyticsOnly !== false,
        });
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
    refreshKeyCount();
  }, []);

  function togglePref(key: keyof PrivacyPrefs, label: string) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      window.localStorage.setItem(PRIVACY_KEY, JSON.stringify(next));
      refreshKeyCount();
      setNotice(`تم تحديث إعداد: ${label}`);
    } catch {
      setNotice("تعذر حفظ إعداد الخصوصية محلياً");
    }
  }

  function handleExportLocalData() {
    try {
      const dump: Record<string, string | null> = {};
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith("squad_study_")) {
          dump[k] = window.localStorage.getItem(k);
        }
      }
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "squad-study-backup.json";
      a.click();
      URL.revokeObjectURL(url);
      setNotice("تم تصدير نسخة احتياطية من بياناتك المحلية");
    } catch {
      setNotice("تعذر تصدير البيانات المحلية");
    }
  }

  function handleClearLocalData() {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith("squad_study_")) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
      setPrefs(DEFAULT_PRIVACY);
      refreshKeyCount();
      setNotice(`تم مسح ${keysToRemove.length} مفاتيح بيانات محلية`);
    } catch {
      setNotice("تعذر مسح البيانات المحلية");
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">الأمان والخصوصية</h2>
          <p className="text-xs opacity-75">التحكم في الظهور، الدعوات، والبيانات المحفوظة على جهازك</p>
        </div>
        <span className="rounded-xl border px-3.5 py-1.5 text-xs font-semibold">
          مفاتيح التخزين المحلي: {localKeysCount}
        </span>
      </div>

      <div className="space-y-2.5 rounded-xl border p-4">
        <h3 className="text-sm font-semibold">إعدادات الخصوصية</h3>
        <button
          type="button"
          onClick={() => togglePref("hideOnlineStatus", "إخفاء الحالة النشطة")}
          className="flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-xs"
        >
          <span>إخفاء حالة الاتصال عن أعضاء السكواد</span>
          <span className="font-semibold">{prefs.hideOnlineStatus ? "مفعّل" : "متوقف"}</span>
        </button>
        <button
          type="button"
          onClick={() => togglePref("privateSquadInvites", "تقييد دعوات السكواد")}
          className="flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-xs"
        >
          <span>السماح بدعوات الانضمام من الأصدقاء فقط</span>
          <span className="font-semibold">{prefs.privateSquadInvites ? "مفعّل" : "متوقف"}</span>
        </button>
        <button
          type="button"
          onClick={() => togglePref("localAnalyticsOnly", "البيانات التحليلية المحلية فقط")}
          className="flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-xs"
        >
          <span>الاحتفاظ بالملاحظات والإحصائيات محلياً دون إرسال خارجي</span>
          <span className="font-semibold">{prefs.localAnalyticsOnly ? "مفعّل" : "متوقف"}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-xs">
        <div>
          <p className="font-semibold">إدارة بيانات المتصفح</p>
          <p className="opacity-75">صدّر نسخة JSON قبل المسح إذا أردت الاحتفاظ بملاحظاتك.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportLocalData}
            className="rounded-xl border px-3.5 py-2 font-semibold hover:opacity-90"
          >
            تصدير JSON
          </button>
          <button
            type="button"
            onClick={handleClearLocalData}
            className="rounded-xl border px-3.5 py-2 font-semibold opacity-85 hover:opacity-100"
          >
            مسح البيانات المحلية
          </button>
        </div>
      </div>

      {notice && <p className="text-xs opacity-85">{notice}</p>}
    </section>
  );
}