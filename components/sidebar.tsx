'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  House,
  Timer,
  Trophy,
  CalendarDays,
  Users,
  Settings,
  LogOut,
  Crown,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

const links = [
  { href: '/', label: 'الرئيسية', icon: House },
  { href: '/study-room', label: 'غرفة المذاكرة', icon: Timer },
  { href: '/planner', label: 'المساعد الذكي', icon: CalendarDays },
  { href: '/leaderboard', label: 'لوحة الترتيب', icon: Trophy },
  { href: '/groups', label: 'إدارة الجروب', icon: Users },
  { href: '/settings', label: 'الإعدادات', icon: Settings },
];

export function Sidebar() {
  const path = usePathname();

  async function logout() {
    const db = createClient();
    if (db) await db.auth.signOut();
    location.href = '/login';
  }

  return (
    <>
      <aside className="hidden lg:flex w-[190px] xl:w-[210px] shrink-0 flex-col p-3 xl:p-4 min-h-screen border-l border-white/[0.07] bg-[#090D18]/95 sticky top-0 h-screen overflow-y-auto">
        <Link href="/" prefetch={true} className="flex flex-col items-center gap-1.5 px-1 py-2 mb-3 shrink-0">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-[#68E4C8] to-[#398CBB] text-[#07131B] grid place-items-center shadow-lg shadow-amber-900/20 shrink-0">
            <BookOpen size={26} />
          </div>
          <div className="text-center">
            <div className="font-extrabold text-sm xl:text-base tracking-tight whitespace-nowrap">
              Squad <span className="gold-text">Study</span>
            </div>
            <div className="text-[8px] xl:text-[9px] muted whitespace-nowrap">Study Together, Grow Together</div>
          </div>
        </Link>

        <nav className="space-y-1 shrink-0">
          {links.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
            return (
              <Link
                key={href}
                href={href}
                prefetch={true}
                className={`nav-link flex items-center gap-1.5 min-w-0 ${active ? 'active' : ''}`}
              >
                <Icon size={17} className="shrink-0" />
                <span className="text-[10px] xl:text-[11px] font-semibold truncate">{label}</span>
              </Link>
            );
          })}
        </nav>

        <Link
          href="/planner"
          prefetch={true}
          className="mt-3 rounded-2xl p-3 border border-violet-300/10 bg-gradient-to-br from-violet-400/[0.09] to-transparent shrink-0"
        >
          <div className="flex items-center gap-2 text-violet-200 text-[10px] xl:text-xs font-bold whitespace-nowrap">
            <Crown size={15} className="shrink-0" />
            <span>معاً نحقق المزيد</span>
          </div>
          <p className="text-[9px] leading-4 muted mt-1">كل جلسة تركيز تقربك من هدفك الكبير.</p>
        </Link>

        <div className="mt-auto pt-3 shrink-0">
          <div className="rounded-2xl overflow-hidden h-20 scene-banner relative border border-white/[0.06]">
            <div className="absolute inset-x-3 bottom-2">
              <div className="text-[10px] xl:text-xs font-bold">مساحة هادئة لعقل مبدع</div>
              <div className="text-[9px] text-slate-300/70">ابدأ بخطوة صغيرة اليوم</div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="nav-link mt-2 w-full flex items-center gap-2 text-xs whitespace-nowrap"
          >
            <LogOut size={15} className="shrink-0" />
            <span>تسجيل الخروج</span>
          </button>

          <div className="text-[10px] muted text-center pt-2 whitespace-nowrap">Squad Study v2.0</div>
        </div>
      </aside>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-[#090D18]/95 backdrop-blur-xl border-t border-white/10 px-2 py-1.5 grid grid-cols-5 gap-1">
        {links.slice(0, 5).map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              prefetch={true}
              className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-xl text-[9px] min-w-0 ${
                active ? 'text-amber-200 bg-amber-300/10' : 'text-slate-400'
              }`}
            >
              <Icon size={17} className="shrink-0" />
              <span className="truncate w-full text-center">{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}