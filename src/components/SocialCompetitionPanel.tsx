"use client";

import { useEffect, useState } from "react";

type BoardTab = "weekly" | "all-time";

interface LeaderRow {
  rank: number;
  name: string;
  squad: string;
  xp: number;
  level: number;
}

interface Challenge {
  id: string;
  title: string;
  reward: string;
  progress: string;
}

interface SquadPost {
  id: string;
  author: string;
  content: string;
  time: string;
}

const LEADERBOARD: Record<BoardTab, LeaderRow[]> = {
  weekly: [
    { rank: 1, name: "أحمد خالد", squad: "نسور الفيزياء", xp: 1420, level: 12 },
    { rank: 2, name: "سارة محمد", squad: "فريق القدرات", xp: 1280, level: 11 },
    { rank: 3, name: "أنت", squad: "Squad Alpha", xp: 1150, level: 10 },
    { rank: 4, name: "يوسف علي", squad: "أبطال الرياضيات", xp: 980, level: 9 },
  ],
  "all-time": [
    { rank: 1, name: "سارة محمد", squad: "فريق القدرات", xp: 18450, level: 24 },
    { rank: 2, name: "أحمد خالد", squad: "نسور الفيزياء", xp: 17120, level: 23 },
    { rank: 3, name: "يوسف علي", squad: "أبطال الرياضيات", xp: 15900, level: 21 },
    { rank: 4, name: "أنت", squad: "Squad Alpha", xp: 14300, level: 19 },
  ],
};

const CHALLENGES: Challenge[] = [
  { id: "c1", title: "سلسلة 7 أيام مذاكرة متواصلة", reward: "+500 XP", progress: "5 / 7 أيام" },
  { id: "c2", title: "إنجاز 10 جلسات بومودورو مع السكواد", reward: "+350 XP", progress: "6 / 10 جلسات" },
  { id: "c3", title: "حل اختبارين في معمل الذكاء الاصطناعي", reward: "+250 XP", progress: "1 / 2 اختبار" },
];

const JOINED_KEY = "squad_study_joined_challenges_v1";
const POSTS_KEY = "squad_study_social_posts_v1";

export function SocialCompetitionPanel() {
  const [boardTab, setBoardTab] = useState<BoardTab>("weekly");
  const [joinedIds, setJoinedIds] = useState<string[]>(["c1"]);
  const [posts, setPosts] = useState<SquadPost[]>([
    { id: "p0", author: "أحمد خالد", content: "أنهيت فصل الميكانيكا اليوم! من يريد مراجعة المسائل؟", time: "منذ ساعتين" },
  ]);
  const [postInput, setPostInput] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const rawJoined = window.localStorage.getItem(JOINED_KEY);
      if (rawJoined) {
        const parsed = JSON.parse(rawJoined);
        if (Array.isArray(parsed)) setJoinedIds(parsed);
      }
      const rawPosts = window.localStorage.getItem(POSTS_KEY);
      if (rawPosts) {
        const parsed = JSON.parse(rawPosts);
        if (Array.isArray(parsed) && parsed.length > 0) setPosts(parsed);
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, []);

  function toggleChallenge(id: string) {
    const next = joinedIds.includes(id)
      ? joinedIds.filter((item) => item !== id)
      : [...joinedIds, id];
    setJoinedIds(next);
    try {
      window.localStorage.setItem(JOINED_KEY, JSON.stringify(next));
      setNotice(next.includes(id) ? "تم الانضمام للتحدي" : "تم إلغاء الانضمام للتحدي");
    } catch {
      setNotice("تعذر حفظ حالة التحدي محلياً");
    }
  }

  function handleAddPost(e: React.FormEvent) {
    e.preventDefault();
    const content = postInput.trim();
    if (!content) return;
    const item: SquadPost = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      author: "أنت",
      content,
      time: "الآن",
    };
    const next = [item, ...posts];
    setPosts(next);
    setPostInput("");
    try {
      window.localStorage.setItem(POSTS_KEY, JSON.stringify(next));
      setNotice("تم نشر تحديثك في السكواد");
    } catch {
      setNotice("تعذر حفظ المنشور محلياً");
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">المجتمع والمنافسة</h2>
          <p className="text-xs opacity-75">ترتيب الطلاب، التحديات النشطة، ومنشورات السكواد</p>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setBoardTab("weekly")}
            className={`rounded-xl border px-3 py-1.5 text-xs ${boardTab === "weekly" ? "font-semibold" : "opacity-70"}`}
          >
            الترتيب الأسبوعي
          </button>
          <button
            type="button"
            onClick={() => setBoardTab("all-time")}
            className={`rounded-xl border px-3 py-1.5 text-xs ${boardTab === "all-time" ? "font-semibold" : "opacity-70"}`}
          >
            الترتيب العام
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2.5 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">لوحة المتصدرين</h3>
          <div className="space-y-2">
            {LEADERBOARD[boardTab].map((row) => (
              <div
                key={`${boardTab}-${row.rank}`}
                className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-bold opacity-80">#{row.rank}</span>
                  <div>
                    <p className="font-semibold">{row.name}</p>
                    <p className="text-[11px] opacity-70">{row.squad} · مستوى {row.level}</p>
                  </div>
                </div>
                <span className="font-semibold">{row.xp.toLocaleString()} XP</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border p-4">
          <h3 className="text-sm font-semibold">تحديات الأسبوع</h3>
          <div className="space-y-2">
            {CHALLENGES.map((ch) => {
              const joined = joinedIds.includes(ch.id);
              return (
                <div
                  key={ch.id}
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold">{ch.title}</p>
                    <p className="text-[11px] opacity-70">{ch.progress} · {ch.reward}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleChallenge(ch.id)}
                    className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition ${
                      joined ? "opacity-100" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    {joined ? "مشترك ✓" : "انضمام"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border p-4">
        <h3 className="text-sm font-semibold">منشورات السكواد</h3>
        <form onSubmit={handleAddPost} className="flex gap-2">
          <input
            value={postInput}
            onChange={(e) => setPostInput(e.target.value)}
            placeholder="شارك إنجازك اليوم أو اطلب شريك مذاكرة..."
            className="flex-1 rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
          />
          <button
            type="submit"
            className="rounded-xl border px-4 py-2 text-xs font-semibold transition hover:opacity-90"
          >
            نشر
          </button>
        </form>
        <div className="space-y-2">
          {posts.map((post) => (
            <div key={post.id} className="rounded-xl border px-3 py-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between opacity-75">
                <span className="font-semibold">{post.author}</span>
                <span>{post.time}</span>
              </div>
              <p className="leading-relaxed">{post.content}</p>
            </div>
          ))}
        </div>
      </div>

      {notice && <p className="text-xs opacity-85">{notice}</p>}
    </section>
  );
}