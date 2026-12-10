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
  { href: '/groups', label: 'المجتمع الدراسي', icon: Users },
  { href: '/leaderboard', label: 'لوحة الترتيب', icon: Trophy },
  { href: '/planner', label: 'المخطط الدراسي', icon: CalendarDays },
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
      <aside className="hidden lg:flex w-[228px] xl:w-[248px] shrink-0 flex-col p-3 xl:p-4 min-h-screen border-l border-white/5 bg-[#071321]/90 sticky top-0 h-screen overflow-y-auto">
        <Link href="/" className="flex flex-col items-center gap-2 px-3 py-3 mb-4 shrink-0">
          <div className="w-13 h-13 w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-100 to-amber-600 text-[#18202a] grid place-items-center shadow-lg shadow-amber-900/20 shrink-0">
            <BookOpen size={28} />
          </div>
          <div className="text-center">
            <div className="font-extrabold text-lg tracking-tight whitespace-nowrap">
              Squad <span className="gold-text">Study</span>
            </div>
            <div className="text-[10px] muted whitespace-nowrap">Study Together .. Grow Together</div>
          </div>
        </Link>

        <div className="text-[10px] text-slate-500 px-3 mb-2 shrink-0">مساحة التعلم</div>

        <nav className="space-y-1 shrink-0">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`nav-link flex items-center gap-2.5 min-w-0 ${path === href ? 'active' : ''}`}
            >
              <Icon size={18} className="shrink-0" />
              <span className="text-[13px] font-semibold truncate">{label}</span>
              {path === href && <span className="mr-auto w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />}
            </Link>
          ))}
        </nav>

        <Link
          href="/planner"
          className="mt-3 rounded-2xl p-3 border border-amber-300/15 bg-gradient-to-br from-amber-400/10 to-transparent shrink-0"
        >
          <div className="flex items-center gap-2 text-amber-200 text-xs font-bold whitespace-nowrap">
            <Crown size={15} className="shrink-0" />
            <span>حقق أهدافك</span>
          </div>
          <p className="text-[10px] leading-5 muted mt-1">كل جلسة تركيز تقربك من هدفك الكبير.</p>
        </Link>

        <div className="mt-auto pt-3 shrink-0">
          <div className="rounded-2xl overflow-hidden h-28 scene-banner relative">
            <div className="absolute inset-x-3 bottom-2.5">
              <div className="text-xs font-bold">مساحة هادئة لعقل مبدع</div>
              <div className="text-[10px] text-slate-300/70">ابدأ بخطوة صغيرة اليوم</div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="nav-link mt-2 w-full flex items-center gap-2 text-xs whitespace-nowrap"
          >
            <LogOut size={16} className="shrink-0" />
            <span>تسجيل الخروج</span>
          </button>

          <div className="text-[10px] muted text-center pt-2.5 whitespace-nowrap">© Squad Study v2.0</div>
        </div>
      </aside>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-[#081321]/95 backdrop-blur-xl border-t border-white/10 px-2 py-1.5 grid grid-cols-5 gap-1">
        {links.slice(0, 5).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-xl text-[9px] min-w-0 ${
              path === href ? 'text-amber-200 bg-amber-300/10' : 'text-slate-400'
            }`}
          >
            <Icon size={17} className="shrink-0" />
            <span className="truncate w-full text-center">{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}