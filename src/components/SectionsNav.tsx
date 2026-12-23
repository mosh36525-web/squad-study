"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SQUAD_SECTIONS } from "@/config/sections";

const STATUS_BADGE: Record<string, string> = {
  ready: "جاهز",
  "in-progress": "قيد التطوير",
  planned: "مخطط",
};

export function SectionsNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();

  return (
    <div className="space-y-2" dir="rtl">
      {!compact && (
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold opacity-80">أقسام المنصة (1–11)</span>
          <span className="text-[11px] opacity-60">الترتيب الكامل</span>
        </div>
      )}
      <nav className="grid gap-1.5">
        {SQUAD_SECTIONS.map((sec) => {
          const isActive = pathname === sec.route;
          return (
            <Link
              key={sec.slug}
              href={sec.route}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition ${
                isActive
                  ? "font-bold opacity-100 ring-1 ring-current"
                  : "opacity-85 hover:opacity-100"
              }`}
            >
              <span className="truncate">
                {sec.id}. {sec.titleAr}
              </span>
              <span className="mr-2 shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] opacity-75">
                {STATUS_BADGE[sec.status] ?? sec.status}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}