'use client';

import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';
import { createClient } from '@/lib/supabase/client';
import {
  UserRound,
  Save,
  ShieldCheck,
  LogOut,
  Loader2,
  Award,
  Copy,
  Check,
  Flame,
  Star,
  CheckCircle2,
} from 'lucide-react';

type BadgeItem = {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
  progressText: string;
};

export default function Settings() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [completedTasks, setCompletedTasks] = useState(0);
  const [totalTasks, setTotalTasks] = useState(0);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const db = createClient();

  useEffect(() => {
    (async () => {
      if (db) {
        const {
          data: { user },
        } = await db.auth.getUser();
        if (user) {
          setEmail(user.email || '');
          const [{ data: profile }, { data: tasksRows }] = await Promise.all([
            db.from('profiles').select('full_name,xp,streak').eq('id', user.id).maybeSingle(),
            db.from('tasks').select('completed').eq('user_id', user.id),
          ]);

          setName(profile?.full_name || user.user_metadata?.full_name || '');
          setXp(Number(profile?.xp) || 0);
          setStreak(Number(profile?.streak) || 0);

          const all = tasksRows || [];
          setTotalTasks(all.length);
          setCompletedTasks(all.filter((t) => Boolean(t.completed)).length);
        }
      }
      setLoading(false);
    })();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!db) {
      setMessage('أضف إعدادات Supabase أولاً.');
      return;
    }
    setBusy(true);
    setMessage('');
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) {
      setMessage('سجّل الدخول لتعديل الملف الشخصي.');
      setBusy(false);
      return;
    }
    const { error } = await db
      .from('profiles')
      .upsert({ id: user.id, full_name: name.trim() });
    setMessage(error ? error.message : 'تم حفظ بيانات الملف الشخصي.');
    setBusy(false);
  }

  async function logout() {
    if (db) await db.auth.signOut();
    location.href = '/login';
  }

  const badges = useMemo<BadgeItem[]>(() => {
    return [
      {
        id: 'starter-xp',
        title: 'بداية واعدة',
        desc: 'جمع 500 نقطة XP على الأقل في رحلة المذاكرة.',
        unlocked: xp >= 500,
        progressText: `${xp.toLocaleString('ar')} / 500 XP`,
      },
      {
        id: 'xp-champion',
        title: 'بطل النقاط',
        desc: 'الوصول إلى 3,000 نقطة XP أو أكثر.',
        unlocked: xp >= 3000,
        progressText: `${xp.toLocaleString('ar')} / 3,000 XP`,
      },
      {
        id: 'streak-7',
        title: 'مثابرة أسبوعية',
        desc: 'الاستمرار في المذاكرة لمدة 7 أيام متتالية.',
        unlocked: streak >= 7,
        progressText: `${streak} / 7 أيام`,
      },
      {
        id: 'task-finisher',
        title: 'منجز المهام',
        desc: 'إتمام 5 مهام دراسية بنجاح في المخطط.',
        unlocked: completedTasks >= 5,
        progressText: `${completedTasks} / 5 مهام`,
      },
    ];
  }, [xp, streak, completedTasks]);

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  async function copySummary() {
    const displayName = name.trim() || 'طالب Squad Study';
    const summaryLines = [
      `ملخص إنجازي في Squad Study — ${displayName}`,
      `• نقاط XP: ${xp.toLocaleString('ar')}`,
      `• الاستمرارية: ${streak} يوم متواصل`,
      `• المهام المكتملة: ${completedTasks} من ${totalTasks}`,
      `• الشارات المفتوحة: ${unlockedCount} من ${badges.length}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summaryLines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setMessage('تعذر النسخ تلقائيًا؛ يمكنك تحديد النص ونسخه يدويًا.');
    }
  }

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-3 md:p-6 max-w-[1300px] mx-auto w-full pb-24 lg:pb-6">
        <Topbar />

        <div className="glass rounded-3xl p-5 md:p-6 mb-5 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold">الإعدادات والإنجازات</h1>
              <p className="muted text-sm mt-1.5">
                إدارة حسابك، متابعة شارات إنجازك، ونسخ ملخص سريع لتقدّمك.
              </p>
            </div>

            <button
              type="button"
              onClick={copySummary}
              className="rounded-xl px-4 py-2.5 text-xs font-bold text-teal-200 border border-teal-300/25 bg-teal-300/10 hover:bg-teal-300/15 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              {copied ? <Check size={14} className="text-emerald-300" /> : <Copy size={14} />}
              <span>{copied ? 'تم نسخ الملخص' : 'نسخ ملخص الإنجاز'}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mt-5 max-w-lg tabular-nums">
            <div className="rounded-2xl muted-panel p-3 text-center">
              <div className="text-sm font-extrabold gold-text flex items-center justify-center gap-1">
                <Star size={14} /> {xp.toLocaleString('ar')}
              </div>
              <div className="text-[10px] muted mt-0.5">نقاط XP</div>
            </div>
            <div className="rounded-2xl muted-panel p-3 text-center">
              <div className="text-sm font-extrabold text-orange-300 flex items-center justify-center gap-1">
                <Flame size={14} /> {streak}
              </div>
              <div className="text-[10px] muted mt-0.5">أيام متتالية</div>
            </div>
            <div className="rounded-2xl muted-panel p-3 text-center">
              <div className="text-sm font-extrabold text-emerald-300 flex items-center justify-center gap-1">
                <CheckCircle2 size={14} /> {completedTasks}/{totalTasks}
              </div>
              <div className="text-[10px] muted mt-0.5">مهام مكتملة</div>
            </div>
          </div>
        </div>

        <section className="glass rounded-2xl p-5 mb-4 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-bold flex items-center gap-2 text-sm">
              <Award size={18} className="text-amber-300 shrink-0" />
              <span>شارات الإنجاز</span>
            </h2>
            <span className="text-[11px] muted tabular-nums">
              {unlockedCount} من {badges.length} مفتوحة
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {badges.map((b) => (
              <div
                key={b.id}
                className={`rounded-2xl p-4 border transition-colors min-w-0 ${
                  b.unlocked
                    ? 'bg-amber-300/[0.07] border-amber-300/30'
                    : 'muted-panel border-white/5 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-slate-100 truncate">{b.title}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                      b.unlocked
                        ? 'bg-emerald-400/15 text-emerald-200'
                        : 'bg-white/[0.05] text-slate-400'
                    }`}
                  >
                    {b.unlocked ? 'مفتوحة' : 'مقفلة'}
                  </span>
                </div>
                <p className="text-[11px] muted leading-5">{b.desc}</p>
                <div className="text-[10px] text-amber-200 font-semibold mt-3 tabular-nums">
                  {b.progressText}
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
          <form onSubmit={save} className="glass rounded-2xl p-5 min-w-0">
            <h2 className="font-bold flex items-center gap-2 mb-5 text-sm">
              <UserRound size={18} className="text-amber-300 shrink-0" />
              <span>الملف الشخصي</span>
            </h2>
            {loading ? (
              <Loader2 className="animate-spin text-amber-300" />
            ) : (
              <div className="space-y-4">
                <label className="block text-xs">
                  الاسم الظاهر
                  <input
                    className="field mt-2"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="اسمك"
                  />
                </label>
                <label className="block text-xs">
                  البريد الإلكتروني
                  <input className="field mt-2 opacity-60" value={email} readOnly />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="gold-button rounded-xl px-5 py-3 text-xs inline-flex items-center gap-2"
                >
                  <Save size={14} />
                  <span>{busy ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</span>
                </button>
                {message && <p className="text-xs text-teal-200">{message}</p>}
              </div>
            )}
          </form>

          <section className="glass rounded-2xl p-5 min-w-0">
            <h2 className="font-bold flex items-center gap-2 mb-4 text-sm">
              <ShieldCheck size={18} className="text-teal-300 shrink-0" />
              <span>الحساب والأمان</span>
            </h2>
            <p className="text-xs muted leading-6">
              يتم تأمين بياناتك من خلال Supabase Auth وسياسات الوصول (RLS). لا تشارك مفاتيح الخدمة السرية مع أي شخص ولا تضعها في متغيرات NEXT_PUBLIC.
            </p>
            <button
              type="button"
              onClick={logout}
              className="mt-5 rounded-xl border border-rose-300/20 text-rose-200 hover:bg-rose-500/10 px-4 py-3 text-xs inline-flex items-center gap-2 transition-colors"
            >
              <LogOut size={14} />
              <span>تسجيل الخروج</span>
            </button>
          </section>
        </div>
      </main>
    </div>
  );
}