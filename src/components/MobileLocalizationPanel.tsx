"use client";

import { useEffect, useState } from "react";

type LocaleCode = "ar" | "en";
type FontScale = "sm" | "md" | "lg";

interface MobilePrefs {
  locale: LocaleCode;
  fontScale: FontScale;
  reduceMotion: boolean;
  compactTouch: boolean;
}

const PREFS_KEY = "squad_study_mobile_prefs_v1";

const DEFAULT_PREFS: MobilePrefs = {
  locale: "ar",
  fontScale: "md",
  reduceMotion: false,
  compactTouch: true,
};

const FONT_LABEL: Record<FontScale, string> = {
  sm: "صغير (95%)",
  md: "قياسي (100%)",
  lg: "كبير (110%)",
};

export function MobileLocalizationPanel() {
  const [prefs, setPrefs] = useState<MobilePrefs>(DEFAULT_PREFS);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      setPrefs({
        locale: parsed?.locale === "en" ? "en" : "ar",
        fontScale: parsed?.fontScale === "sm" || parsed?.fontScale === "lg" ? parsed.fontScale : "md",
        reduceMotion: Boolean(parsed?.reduceMotion),
        compactTouch: parsed?.compactTouch !== false,
      });
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, []);

  function updatePrefs(patch: Partial<MobilePrefs>, msg: string) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      setNotice(msg);
    } catch {
      setNotice("تعذر حفظ الإعدادات محلياً");
    }
  }

  const dir = prefs.locale === "ar" ? "rtl" : "ltr";

  return (
    <section className="space-y-5 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">تجربة الهاتف واللغات</h2>
          <p className="text-xs opacity-75">إعدادات اللغة، اتجاه الواجهة، وحساسية اللمس لـ PWA</p>
        </div>
        <span className="rounded-xl border px-3.5 py-1.5 text-xs font-semibold">
          الاتجاه: {dir.toUpperCase()} · {prefs.locale === "ar" ? "العربية" : "English"}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2.5 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">اللغة والاتجاه</h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => updatePrefs({ locale: "ar" }, "تم ضبط اللغة على العربية (RTL)")}
              className={`rounded-xl border p-3 text-xs transition ${
                prefs.locale === "ar" ? "font-semibold opacity-100" : "opacity-75 hover:opacity-100"
              }`}
            >
              العربية (RTL)
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({ locale: "en" }, "Switched locale to English (LTR)")}
              className={`rounded-xl border p-3 text-xs transition ${
                prefs.locale === "en" ? "font-semibold opacity-100" : "opacity-75 hover:opacity-100"
              }`}
            >
              English (LTR)
            </button>
          </div>

          <div className="space-y-1.5 pt-2">
            <p className="text-xs font-semibold">حجم النص على الهاتف</p>
            <div className="grid grid-cols-3 gap-2">
              {(["sm", "md", "lg"] as FontScale[]).map((scale) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => updatePrefs({ fontScale: scale }, `تم تحديث حجم الخط: ${FONT_LABEL[scale]}`)}
                  className={`rounded-xl border px-2 py-2 text-[11px] transition ${
                    prefs.fontScale === scale ? "font-semibold opacity-100" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  {FONT_LABEL[scale]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">تحسينات اللمس والوصول</h3>
          <button
            type="button"
            onClick={() =>
              updatePrefs({ compactTouch: !prefs.compactTouch }, "تم تحديث أزرار اللمس السريعة")
            }
            className="flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-xs"
          >
            <span>أزرار لمس مريحة بإبهام واحد</span>
            <span className="font-semibold">{prefs.compactTouch ? "مفعّل" : "متوقف"}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              updatePrefs({ reduceMotion: !prefs.reduceMotion }, "تم تحديث إعداد تقليل الحركة")
            }
            className="flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-xs"
          >
            <span>تقليل الحركة والانتقالات</span>
            <span className="font-semibold">{prefs.reduceMotion ? "مفعّل" : "متوقف"}</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border p-4 text-xs space-y-1" dir={dir}>
        <p className="font-semibold">
          {prefs.locale === "ar" ? "معاينة فورية للواجهة" : "Live Interface Preview"}
        </p>
        <p className="opacity-80">
          {prefs.locale === "ar"
            ? `سيتم تطبيق تخطيط ${dir.toUpperCase()} مع مقياس خط ${FONT_LABEL[prefs.fontScale]} على جلسات المذاكرة.`
            : `Applying ${dir.toUpperCase()} layout with ${prefs.fontScale.toUpperCase()} scale for mobile study sessions.`}
        </p>
      </div>

      {notice && <p className="text-xs opacity-85">{notice}</p>}
    </section>
  );
}