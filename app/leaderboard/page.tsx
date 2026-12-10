import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';
import { createClient } from '@/lib/supabase/server';
import { Trophy, Medal, Flame, Star, Sparkles } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function Leaderboard() {
  const db = await createClient();
  let users: any[] = [];

  if (db) {
    const { data } = await db
      .from('profiles')
      .select('id,full_name,xp,streak,avatar_url')
      .order('xp', { ascending: false })
      .limit(50);
    users = data || [];
  }

  if (!users.length) {
    users = [
      { id: '1', full_name: 'أحمد محمد', xp: 12500, streak: 18 },
      { id: '2', full_name: 'علي حسن', xp: 11200, streak: 14 },
      { id: '3', full_name: 'محمد خالد', xp: 10800, streak: 12 },
      { id: '4', full_name: 'سارة أحمد', xp: 9200, streak: 10 },
      { id: '5', full_name: 'نور محمود', xp: 8400, streak: 8 },
    ];
  }

  const topXp = Math.max(...users.map((u) => Number(u.xp) || 0), 0);
  const topStreak = Math.max(...users.map((u) => Number(u.streak) || 0), 0);

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-3 md:p-6 max-w-[1450px] mx-auto w-full pb-24 lg:pb-6">
        <Topbar />

        <div className="glass rounded-3xl p-5 md:p-6 mb-5 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-amber-300/10 text-amber-200 grid place-items-center mb-3">
                <Trophy size={24} />
              </div>
              <h1 className="text-2xl font-extrabold">لوحة الترتيب</h1>
              <p className="muted text-sm mt-1.5">
                كل دقيقة تركيز تصنع فرقاً. اجمع XP وتقدم نحو القمة.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 text-xs tabular-nums shrink-0">
              <div className="rounded-2xl muted-panel px-3.5 py-2.5">
                <div className="text-[10px] muted">أعلى نقاط XP</div>
                <div className="font-extrabold gold-text mt-0.5 whitespace-nowrap">
                  {topXp.toLocaleString('ar')} XP
                </div>
              </div>
              <div className="rounded-2xl muted-panel px-3.5 py-2.5">
                <div className="text-[10px] muted">أطول استمرارية</div>
                <div className="font-extrabold text-orange-300 mt-0.5 whitespace-nowrap">
                  {topStreak} يوم
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4 min-w-0">
          {users.slice(0, 3).map((u, i) => (
            <div
              key={u.id}
              className={`glass rounded-2xl p-5 text-center min-w-0 ${
                i === 0 ? 'border-amber-300/30 md:-translate-y-2' : ''
              }`}
            >
              <div
                className={`w-14 h-14 mx-auto rounded-full grid place-items-center text-xl font-extrabold ${
                  i === 0 ? 'bg-amber-300/20 text-amber-200' : 'bg-slate-700'
                }`}
              >
                {(u.full_name || 'ط').slice(0, 1)}
              </div>
              <div className="mt-3 text-xs muted tabular-nums">المركز {i + 1}</div>
              <div className="font-bold mt-1 truncate">{u.full_name}</div>
              <div className="gold-text font-extrabold mt-2 tabular-nums whitespace-nowrap">
                {(u.xp || 0).toLocaleString('ar')} XP
              </div>
              <div className="text-[10px] muted mt-2 tabular-nums whitespace-nowrap">
                <Flame size={12} className="inline text-orange-400" /> {u.streak || 0} يوم متواصل
              </div>
            </div>
          ))}
        </div>

        <div className="glass rounded-2xl p-5 min-w-0">
          <h2 className="font-bold mb-4 flex items-center gap-2 text-sm">
            <Sparkles size={16} className="text-amber-300" />
            <span>أفضل الطلاب هذا الأسبوع</span>
          </h2>
          <div className="space-y-2">
            {users.map((u, i) => {
              const level = Math.floor((Number(u.xp) || 0) / 1000);
              return (
                <div key={u.id} className="muted-panel rounded-xl p-3 flex items-center gap-3 min-w-0">
                  <div className="w-8 text-center text-sm font-bold tabular-nums shrink-0">
                    {i < 3 ? (
                      <Medal
                        size={18}
                        className={`mx-auto ${
                          i === 0 ? 'text-amber-300' : i === 1 ? 'text-slate-300' : 'text-orange-400'
                        }`}
                      />
                    ) : (
                      i + 1
                    )}
                  </div>
                  <div className="w-9 h-9 rounded-full bg-slate-700 grid place-items-center font-bold shrink-0">
                    {(u.full_name || 'ط').slice(0, 1)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{u.full_name}</div>
                    <div className="text-[10px] muted tabular-nums">المستوى {level}</div>
                  </div>
                  <div className="text-xs gold-text font-bold tabular-nums whitespace-nowrap shrink-0">
                    <Star size={12} className="inline" /> {(u.xp || 0).toLocaleString('ar')} XP
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}