"use client";

import { useEffect, useState } from "react";

interface AvatarOption {
  id: string;
  name: string;
  badge: string;
}

interface RoomTheme {
  id: string;
  label: string;
  desc: string;
}

interface ShopItem {
  id: string;
  title: string;
  cost: number;
}

const AVATARS: AvatarOption[] = [
  { id: "nova", name: "نوفا التقني", badge: "⚡" },
  { id: "scholar", name: "باحث الليل", badge: "📘" },
  { id: "falcon", name: "صقر القدرات", badge: "🦅" },
  { id: "architect", name: "مهندس النظم", badge: "🛠️" },
];

const THEMES: RoomTheme[] = [
  { id: "obsidian", label: "مكتب ليلي هادئ", desc: "إضاءة خافتة مثالية لجلسات التركيز الطويلة." },
  { id: "studio", label: "استوديو المذاكرة", desc: "تنظيم واضح مع مساحة للملاحظات السريعة." },
  { id: "cyber", label: "مختبر Squad", desc: "طابع تقني منظم للفرق والمشاريع." },
];

const SHOP_ITEMS: ShopItem[] = [
  { id: "lamp", title: "مصباح تركيز ذهبي", cost: 200 },
  { id: "poster", title: "لوحة قوانين الفيزياء", cost: 350 },
  { id: "crown", title: "وسام قائد السكواد", cost: 500 },
];

const STATE_KEY = "squad_study_universe_v1";

export function SquadUniversePanel() {
  const [avatarId, setAvatarId] = useState("nova");
  const [themeId, setThemeId] = useState("obsidian");
  const [xpBalance, setXpBalance] = useState(1150);
  const [ownedIds, setOwnedIds] = useState<string[]>(["lamp"]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STATE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.avatarId) setAvatarId(String(parsed.avatarId));
      if (parsed?.themeId) setThemeId(String(parsed.themeId));
      if (typeof parsed?.xpBalance === "number") setXpBalance(parsed.xpBalance);
      if (Array.isArray(parsed?.ownedIds)) setOwnedIds(parsed.ownedIds);
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, []);

  function persist(next: {
    avatarId?: string;
    themeId?: string;
    xpBalance?: number;
    ownedIds?: string[];
  }) {
    const payload = {
      avatarId: next.avatarId ?? avatarId,
      themeId: next.themeId ?? themeId,
      xpBalance: next.xpBalance ?? xpBalance,
      ownedIds: next.ownedIds ?? ownedIds,
    };
    try {
      window.localStorage.setItem(STATE_KEY, JSON.stringify(payload));
    } catch {
      setNotice("تعذر حفظ تخصيص الغرفة محلياً");
    }
  }

  function handleSelectAvatar(id: string) {
    setAvatarId(id);
    persist({ avatarId: id });
    setNotice("تم تحديث الشخصية الافتراضية");
  }

  function handleSelectTheme(id: string) {
    setThemeId(id);
    persist({ themeId: id });
    setNotice("تم تغيير ثيم الغرفة الشخصية");
  }

  function handleBuy(item: ShopItem) {
    if (ownedIds.includes(item.id)) {
      setNotice("هذا العنصر مملوك بالفعل");
      return;
    }
    if (xpBalance < item.cost) {
      setNotice("رصيد XP غير كافٍ لشراء هذا العنصر");
      return;
    }
    const nextXp = xpBalance - item.cost;
    const nextOwned = [...ownedIds, item.id];
    setXpBalance(nextXp);
    setOwnedIds(nextOwned);
    persist({ xpBalance: nextXp, ownedIds: nextOwned });
    setNotice(`تم شراء: ${item.title}`);
  }

  const activeAvatar = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
  const activeTheme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];

  return (
    <section className="space-y-5 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">عالم Squad الافتراضي</h2>
          <p className="text-xs opacity-75">تخصيص الشخصية، الغرفة الشخصية، ومتجر المكافآت</p>
        </div>
        <span className="rounded-xl border px-3.5 py-1.5 text-xs font-semibold">
          الرصيد: {xpBalance.toLocaleString()} XP
        </span>
      </div>

      <div className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border text-xl">
            {activeAvatar.badge}
          </span>
          <div>
            <p className="text-sm font-semibold">{activeAvatar.name}</p>
            <p className="text-xs opacity-75">
              الغرفة: {activeTheme.label} · العناصر المملوكة: {ownedIds.length}
            </p>
          </div>
        </div>
        <span className="text-xs opacity-75">{activeTheme.desc}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2.5 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">اختيار الشخصية</h3>
          <div className="grid grid-cols-2 gap-2">
            {AVATARS.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => handleSelectAvatar(av.id)}
                className={`flex items-center gap-2 rounded-xl border p-3 text-right text-xs transition ${
                  av.id === avatarId ? "font-semibold opacity-100" : "opacity-75 hover:opacity-100"
                }`}
              >
                <span className="text-base">{av.badge}</span>
                <span>{av.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">ثيم الغرفة الشخصية</h3>
          <div className="space-y-2">
            {THEMES.map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => handleSelectTheme(th.id)}
                className={`w-full rounded-xl border p-3 text-right text-xs transition ${
                  th.id === themeId ? "font-semibold opacity-100" : "opacity-75 hover:opacity-100"
                }`}
              >
                <p>{th.label}</p>
                <p className="text-[11px] opacity-70">{th.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2.5 rounded-xl border p-4">
        <h3 className="text-sm font-semibold">متجر المكافآت</h3>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {SHOP_ITEMS.map((item) => {
            const owned = ownedIds.includes(item.id);
            return (
              <div key={item.id} className="rounded-xl border p-3 text-xs space-y-2">
                <p className="font-semibold">{item.title}</p>
                <p className="opacity-75">{item.cost} XP</p>
                <button
                  type="button"
                  onClick={() => handleBuy(item)}
                  className="w-full rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition hover:opacity-90"
                >
                  {owned ? "مملوك ✓" : "شراء"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {notice && <p className="text-xs opacity-85">{notice}</p>}
    </section>
  );
}