'use client';

import { useEffect, useState } from 'react';
import { Bell, Search, Flame, Star, ChevronDown, Users } from 'lucide-react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

export function Topbar() {
  const [xp, setXp] = useState(2850);
  const [streak, setStreak] = useState(12);
  const [members, setMembers] = useState(28);
  const [name, setName] = useState('م');

  useEffect(() => {
    const db = createClient();
    if (!db) return;
    let active = true;
    (async () => {
      const { data: { user } } = await db.auth.getUser();
      if (!user || !active) return;
      const [{ data: p }, { count }] = await Promise.all([
        db.from('profiles').select('full_name,xp,streak').eq('id', user.id).maybeSingle(),
        db.from('group_members').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      ]);
      if (!active) return;
      if (p) {
        setXp(p.xp || 0);
        setStreak(p.streak || 0);
        setName((p.full_name || 'م').trim().slice(0, 1) || 'م');
      }
      if (typeof count === 'number') setMembers(count);
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="flex items-center justify-between gap-2 sm:gap-4 py-2 mb-4 min-w-0">
      <div className="relative flex-1 min-w-0 max-w-md">
        <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 shrink-0" size={16} />
        <input
          placeholder="ابحث عن أي شيء في رحلتك الدراسية..."
          className="w-full min-w-0 rounded-full bg-[#0b1726]/90 border border-white/10 py-2.5 pr-10 pl-4 text-xs outline-none focus:border-teal-400/50 transition-colors"
        />
      </div>

      <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
        <button
          type="button"
          aria-label="الإشعارات"
          className="relative p-2 rounded-full text-slate-300 hover:bg-white/5 shrink-0 transition-colors"
        >
          <Bell size={18} />
          <i className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
        </button>

        <div className="hidden sm:flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-full bg-white/[0.03] border border-white/5">
          <Star size={15} className="text-amber-300 shrink-0" />
          <b className="tabular-nums">{xp.toLocaleString('ar')} XP</b>
        </div>

        <div className="hidden md:flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-full bg-white/[0.03] border border-white/5">
          <Flame size={16} className="text-orange-400 shrink-0" />
          <b className="tabular-nums">{streak} يوم</b>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-full bg-white/[0.03] border border-white/5">
          <Users size={16} className="text-teal-300 shrink-0" />
          <b className="tabular-nums">{members} مجموعة</b>
        </div>

        <Link href="/settings" className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-100 to-orange-500 text-slate-900 font-bold grid place-items-center shrink-0">
            {name}
          </div>
          <ChevronDown size={14} className="text-slate-400 shrink-0" />
        </Link>
      </div>
    </header>
  );
}