"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { SQUAD_SECTIONS } from "@/config/sections";

interface DashboardShellProps {
  children: ReactNode;
  userName?: string;
  level?: number;
  xp?: number;
  streak?: number;
}

export function DashboardShell({
  children,
  userName = "محمد شريف",
  level = 1,
  xp = 0,
  streak = 0,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");

  const filteredSections = SQUAD_SECTIONS.filter((sec) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return sec.titleAr.toLowerCase().includes(q) || sec.slug.toLowerCase().includes(q);
  });

  return (
    <div
      dir="rtl"
      className="min-h-screen text-slate-100"
      style={{
        background:
          "radial-gradient(circle at 15% 10%, rgba(124,92,255,0.18), transparent 40%), radial-gradient(circle at 85% 0%, rgba(0,229,195,0.14), transparent 38%), var(--ss-navy-deep, #070b1a)",
      }}
    >
      <div className="mx-auto flex max-w-[1440px] gap-4 p-3 md:p-5">
        <aside className="hidden w-64 shrink-0 flex-col justify-between rounded-2xl border border-white/10 bg-[#0e152b]/90 p-4 lg:flex">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-sm font-bold text-[#00e5c3]">SQUAD STUDY</p>
                <p className="text-[11px] text-slate-400">منصة المذاكرة الجماعية</p>
              </div>
              <span className="rounded-lg bg-[#7c5cff]/20 px-2 py-1 text-[11px] text-violet-200">
                11/11
              </span>
            </div>

            <nav className="space-y-1">
              <Link
                href="/"
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                  pathname === "/"
                    ? "bg-[#00e5c3]/15 font-semibold text-[#00e5c3]"
                    : "text-slate-300 hover:bg-white/5"
                }`}
              >
                <span>الرئيسية</span>
                <span>/</span>
              </Link>

              {filteredSections.map((sec) => {
                const href = sec.slug === "study-core" ? "/" : `/sections/${sec.slug}`;
                const active = pathname === href;
                return (
                  <Link
                    key={sec.slug}
                    href={href}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                      active
                        ? "bg-[#7c5cff]/25 font-semibold text-white"
                        : "text-slate-300 hover:bg-white/5"
                    }`}
                  >
                    <span className="truncate">{sec.titleAr}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
            <p className="font-semibold text-white">{userName}</p>
            <p className="mt-1 text-[11px] text-slate-300">
              المستوى {level} · {xp} XP · {streak} يوم
            </p>
          </div>
        </aside>

        <div className="min-w-0 flex-1 space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0e152b]/85 px-4 py-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في الأقسام..."
              className="w-full max-w-sm rounded-xl border border-white/10 bg-[#070b1a]/80 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-[#00e5c3] focus:outline-none"
            />
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-xl border border-[#00e5c3]/30 bg-[#00e5c3]/10 px-3 py-1.5 text-[#00e5c3]">
                {xp} XP
              </span>
              <span className="rounded-xl border border-[#7c5cff]/40 bg-[#7c5cff]/15 px-3 py-1.5 text-violet-200">
                🔥 {streak}
              </span>
            </div>
          </header>

          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}