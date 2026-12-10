'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Search,
  Flame,
  Star,
  ChevronDown,
  Users,
  ArrowUpLeft,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

type QuickResult = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  badge: string;
};

const QUICK_ROUTES: QuickResult[] = [
  { id: 'r-home', title: 'الرئيسية', subtitle: 'لوحة التحكم والمؤقت السريع', href: '/', badge: 'صفحة' },
  { id: 'r-room', title: 'غرفة المذاكرة', subtitle: 'مؤقت التركيز والاستراحة وحفظ النقاط', href: '/study-room', badge: 'صفحة' },
  { id: 'r-planner', title: 'المخطط الدراسي', subtitle: 'إدارة المهام والمواعيد والخطة الذكية', href: '/planner', badge: 'صفحة' },
  { id: 'r-groups', title: 'المجتمع الدراسي', subtitle: 'المجموعات الدراسية والنقاش', href: '/groups', badge: 'صفحة' },
  { id: 'r-board', title: 'لوحة الترتيب', subtitle: 'منافسة النقاط XP والاستمرارية', href: '/leaderboard', badge: 'صفحة' },
  { id: 'r-settings', title: 'الإعدادات', subtitle: 'بيانات الحساب والملف الشخصي', href: '/settings', badge: 'صفحة' },
];

export function Topbar() {
  const router = useRouter();
  const [xp, setXp] = useState(2850);
  const [avatarUrl, setAvatarUrl] = useState<string>('/images/user-avatar.png');
  const [streak, setStreak] = useState(12);
  const [members, setMembers] = useState(28);
  const [name, setName] = useState('م');
  const [query, setQuery] = useState('');
  const [openSearch, setOpenSearch] = useState(false);
  const [dynamicItems, setDynamicItems] = useState<QuickResult[]>([]);

  async function syncProfileStats() {
    const db = createClient();
    if (!db) return;
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) return;

    const [{ data: p }, { count }, { data: tasksData }, { data: groupsData }] = await Promise.all([
      db.from('profiles').select('full_name,xp,streak,avatar_url').eq('id', user.id).maybeSingle(),
      db.from('group_members').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      db.from('tasks').select('id,title,subject').eq('user_id', user.id).limit(20),
      db.from('study_groups').select('id,name,subject').limit(20),
    ]);

    if (p) {
      if (typeof p.xp === 'number') setXp(p.xp);
          if (typeof p.avatar_url === 'string' && p.avatar_url.trim()) setAvatarUrl(p.avatar_url.trim());
      if (typeof p.streak === 'number') setStreak(p.streak);
      if (p.full_name) setName((p.full_name || 'م').trim().slice(0, 1) || 'م');
    }
    if (typeof count === 'number') setMembers(count);

    const items: QuickResult[] = [];
    for (const t of tasksData || []) {
      items.push({
        id: `t-${t.id}`,
        title: t.title,
        subtitle: t.subject || 'مهمة دراسية',
        href: '/planner',
        badge: 'مهمة',
      });
    }
    for (const g of groupsData || []) {
      items.push({
        id: `g-${g.id}`,
        title: g.name,
        subtitle: g.subject || 'مجموعة دراسية',
        href: `/groups/${g.id}`,
        badge: 'مجموعة',
      });
    }
    setDynamicItems(items);
  }

  useEffect(() => {
    syncProfileStats();
    const onStatsUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ xp?: number; streak?: number; fullName?: string }>).detail;
      if (detail) {
        if (typeof detail.xp === 'number') setXp(detail.xp);
        if (typeof detail.streak === 'number') setStreak(detail.streak);
        if (detail.fullName) setName(detail.fullName.trim().slice(0, 1) || 'م');
      }
      syncProfileStats();
    };
    window.addEventListener('squad-stats-updated', onStatsUpdate);
    return () => window.removeEventListener('squad-stats-updated', onStatsUpdate);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = [...QUICK_ROUTES, ...dynamicItems];
    if (!q) return QUICK_ROUTES.slice(0, 5);
    return pool
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.badge.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [query, dynamicItems]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (results.length > 0) {
      setOpenSearch(false);
      router.push(results[0].href);
    }
  }

  return (
    <header className="flex items-center justify-between gap-2 sm:gap-4 py-2 mb-3 min-w-0 relative z-30">
      <div className="relative flex-1 min-w-0 max-w-md">
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 shrink-0"
            size={16}
          />
          <input
            value={query}
            onFocus={() => setOpenSearch(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpenSearch(true);
            }}
            placeholder="ابحث عن أي شيء..."
            className="w-full min-w-0 rounded-full bg-[#0b1726]/90 border border-white/10 py-2.5 pr-10 pl-9 text-xs outline-none focus:border-teal-400/50 transition-colors"
          />
          {query && (
            <button
              type="button"
              aria-label="مسح البحث"
              onClick={() => {
                setQuery('');
                setOpenSearch(false);
              }}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              <X size={14} />
            </button>
          )}
        </form>

        {openSearch && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setOpenSearch(false)} />
            <div className="absolute right-0 left-0 mt-2 rounded-2xl bg-[#0b1726] border border-white/10 shadow-2xl p-2 z-30 space-y-1">
              {results.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs muted">لا توجد نتائج مطابقة لبحثك.</div>
              ) : (
                results.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={true}
                    onClick={() => setOpenSearch(false)}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-white/[0.05] transition-colors min-w-0"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">{item.title}</div>
                      <div className="text-[10px] muted truncate">{item.subtitle}</div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-300/10 text-amber-200 whitespace-nowrap shrink-0 shrink-0 inline-flex items-center gap-1">
                      {item.badge}
                      <ArrowUpLeft size={11} />
                    </span>
                  </Link>
                ))
              )}
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          aria-label="الإشعارات"
          className="relative p-2 rounded-full text-slate-300 hover:bg-white/5 shrink-0 transition-colors"
        >
          <Bell size={18} />
          <i className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
        </button>

        <div className="hidden sm:flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 shrink-0 px-2.5 py-1.5 rounded-full bg-white/[0.03] border border-white/5">
          <Star size={15} className="text-amber-300 shrink-0" />
          <b className="tabular-nums">{xp.toLocaleString('ar')} XP</b>
        </div>

        <div className="hidden md:flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 shrink-0 px-2.5 py-1.5 rounded-full bg-white/[0.03] border border-white/5">
          <Flame size={16} className="text-orange-400 shrink-0" />
          <b className="tabular-nums">{streak} يوم</b>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 shrink-0 px-2.5 py-1.5 rounded-full bg-white/[0.03] border border-white/5">
          <Users size={16} className="text-teal-300 shrink-0" />
          <b className="tabular-nums">{members} عضو</b>
        </div>

        <Link href="/settings" prefetch={true} className="flex items-center gap-1.5 shrink-0 whitespace-nowrap shrink-0">
          <div className="relative overflow-hidden w-9 h-9 rounded-full bg-gradient-to-br from-amber-100 to-orange-500 text-slate-900 font-bold grid place-items-center shrink-0"><span className="pointer-events-none">{name}</span><img src={avatarUrl || "/images/user-avatar.png"} alt="صورة الحساب" className="absolute inset-0 w-full h-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} /></div>
          <ChevronDown size={14} className="text-slate-400 shrink-0" />
        </Link>
      </div>
      <div className="mobile-stat-strip sm:hidden" dir="rtl">
        <div><Star size={13} className="text-amber-300" /><b>{xp.toLocaleString('ar')} XP</b></div>
        <div><Flame size={13} className="text-orange-400" /><b>{streak} يوم متواصل</b></div>
        <div><Users size={13} className="text-teal-300" /><b>{members} عضو</b></div>
      </div>
    </header>
  );
}