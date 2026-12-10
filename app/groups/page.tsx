'use client';

import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';
import { createClient } from '@/lib/supabase/client';
import {
  Users,
  Plus,
  Search,
  Loader2,
  UserPlus,
  MessageCircle,
  Check,
  Filter,
} from 'lucide-react';
import Link from 'next/link';

type Group = {
  id: string;
  name: string;
  description: string;
  subject: string;
  icon: string;
  members_count?: number;
};

const SUBJECTS = [
  'الرياضيات',
  'الفيزياء',
  'الكيمياء',
  'الأحياء',
  'اللغة الإنجليزية',
  'أخرى',
];

const ICONS = ['∑', '⚛', '文', '🧬', '⚡', '✦'];

const sample: Group[] = [
  {
    id: 'demo1',
    name: 'عباقرة الرياضيات',
    description: 'مساحة لحل المسائل ومشاركة طرق الحل والاستعداد للاختبارات.',
    subject: 'الرياضيات',
    icon: '∑',
    members_count: 128,
  },
  {
    id: 'demo2',
    name: 'رحلة الفيزياء',
    description: 'نفهم قوانين الطبيعة بالتجربة والنقاش وحل المسائل.',
    subject: 'الفيزياء',
    icon: '⚛',
    members_count: 86,
  },
  {
    id: 'demo3',
    name: 'نادي اللغة الإنجليزية',
    description: 'ممارسة يومية ومصادر وتحديات لتطوير اللغة.',
    subject: 'اللغة الإنجليزية',
    icon: '文',
    members_count: 214,
  },
];

export default function Groups() {
  const [groups, setGroups] = useState<Group[]>(sample);
  const [joined, setJoined] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('الكل');
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('الرياضيات');
  const [icon, setIcon] = useState('∑');
  const [description, setDescription] = useState('');
  const [show, setShow] = useState(false);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const db = createClient();

  useEffect(() => {
    (async () => {
      if (db) {
        const { data } = await db
          .from('study_groups')
          .select('*,group_members(count)')
          .order('created_at', { ascending: false });
        if (data?.length) {
          setGroups(
            data.map((g: any) => ({
              ...g,
              members_count: g.group_members?.[0]?.count || 0,
            }))
          );
        }
        const {
          data: { user },
        } = await db.auth.getUser();
        if (user) {
          const { data: m } = await db
            .from('group_members')
            .select('group_id')
            .eq('user_id', user.id);
          setJoined((m || []).map((x) => x.group_id));
        }
      }
      setLoading(false);
    })();
  }, []);

  async function join(id: string) {
    if (joined.includes(id)) return;
    if (!db) {
      setMessage('اربط Supabase لتفعيل الانضمام للمجموعات.');
      return;
    }
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) {
      setMessage('سجّل الدخول أولاً للانضمام.');
      return;
    }
    const { error } = await db
      .from('group_members')
      .insert({ group_id: id, user_id: user.id });
    if (error && error.code !== '23505') {
      setMessage(error.message);
    } else {
      setJoined((v) => [...v, id]);
      setGroups((v) =>
        v.map((g) =>
          g.id === id ? { ...g, members_count: (g.members_count || 0) + 1 } : g
        )
      );
      setMessage('تم الانضمام للمجموعة بنجاح!');
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || creating) return;
    if (!db) {
      setMessage('اربط Supabase لإنشاء المجموعات.');
      return;
    }
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) {
      setMessage('سجّل الدخول أولاً لإنشاء مجموعة.');
      return;
    }

    setCreating(true);
    setMessage('');
    const { data, error } = await db
      .from('study_groups')
      .insert({
        name: name.trim(),
        subject,
        description: description.trim(),
        icon,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) {
      setMessage(error.message);
      setCreating(false);
      return;
    }

    await db
      .from('group_members')
      .insert({ group_id: data.id, user_id: user.id, role: 'owner' });

    setGroups((v) => [{ ...data, members_count: 1 }, ...v]);
    setJoined((v) => [...v, data.id]);
    setShow(false);
    setName('');
    setDescription('');
    setCreating(false);
    setMessage('تم إنشاء مجموعتك والانضمام إليها بنجاح!');
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups.filter((g) => {
      if (subjectFilter !== 'الكل' && g.subject !== subjectFilter) return false;
      if (!q) return true;
      return `${g.name} ${g.subject} ${g.description}`.toLowerCase().includes(q);
    });
  }, [groups, search, subjectFilter]);

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-3 md:p-6 max-w-[1450px] mx-auto w-full pb-24 lg:pb-6">
        <Topbar />

        <div className="glass rounded-3xl p-5 md:p-6 mb-5 min-w-0">
          <div className="text-amber-200 text-xs mb-1.5">نتعلم أفضل معاً</div>
          <h1 className="text-2xl font-extrabold">المجتمع الدراسي</h1>
          <p className="muted text-sm mt-1.5">
            انضم إلى مجموعات تشاركك الشغف، أو أنشئ مجتمعك الخاص وابدأ النقاش.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 mt-5 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 muted"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن مجموعة أو مادة..."
                className="field pr-10 min-w-0"
              />
            </div>

            <label className="flex items-center gap-1.5 text-xs text-slate-300 shrink-0">
              <Filter size={14} className="text-amber-300" />
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="rounded-xl bg-[#0b1726] border border-white/10 px-3 py-3 text-xs outline-none"
              >
                <option value="الكل" className="bg-slate-900">
                  كل المواد
                </option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s} className="bg-slate-900">
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="gold-button rounded-xl px-5 py-3 text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus size={16} />
              <span>إنشاء مجموعة</span>
            </button>
          </div>
        </div>

        {show && (
          <form
            onSubmit={create}
            className="glass rounded-2xl p-5 mb-4 grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0"
          >
            <label className="text-xs">
              اسم المجموعة
              <input
                className="field mt-2"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: أبطال القدرات والرياضيات"
                required
              />
            </label>

            <label className="text-xs">
              المادة
              <select
                className="field mt-2"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                {SUBJECTS.map((s) => (
                  <option key={s} className="bg-slate-900">
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <div className="text-xs md:col-span-2">
              رمز المجموعة
              <div className="flex flex-wrap gap-2 mt-2">
                {ICONS.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => setIcon(sym)}
                    className={`w-10 h-10 rounded-xl grid place-items-center text-base border transition-colors ${
                      icon === sym
                        ? 'bg-amber-300/20 text-amber-200 border-amber-300/40 font-bold'
                        : 'bg-white/[0.03] text-slate-300 border-white/10 hover:bg-white/[0.06]'
                    }`}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>

            <label className="text-xs md:col-span-2">
              الوصف
              <textarea
                className="field mt-2"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="اكتب هدف المجموعة وطريقة التعاون..."
                rows={2}
              />
            </label>

            <button
              type="submit"
              disabled={creating}
              className="gold-button rounded-xl py-3 text-sm md:col-span-2"
            >
              {creating ? 'جارٍ الإنشاء...' : 'إنشاء المجموعة'}
            </button>
          </form>
        )}

        {message && <p className="text-xs text-amber-200 mb-3">{message}</p>}

        {loading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="animate-spin text-amber-300" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 min-w-0">
            {filtered.map((g) => {
              const isMember = joined.includes(g.id);
              return (
                <article
                  key={g.id}
                  className="glass rounded-2xl p-5 flex flex-col justify-between min-w-0"
                >
                  <div>
                    <div className="flex justify-between items-start gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-300/20 to-teal-300/10 border border-white/5 grid place-items-center text-xl text-amber-200 shrink-0">
                        {g.icon || '✦'}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isMember && (
                          <span className="text-[10px] rounded-full bg-emerald-400/15 text-emerald-200 px-2.5 py-1 inline-flex items-center gap-1 whitespace-nowrap">
                            <Check size={11} /> منضم
                          </span>
                        )}
                        <span className="text-[10px] rounded-full bg-teal-300/10 text-teal-200 px-3 py-1 whitespace-nowrap">
                          {g.subject}
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/groups/${g.id}`}
                      className="font-bold mt-4 block hover:text-amber-200 transition-colors truncate"
                    >
                      {g.name}
                    </Link>
                    <p className="text-xs muted leading-6 mt-2 min-h-12">{g.description}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-5 pt-4 border-t border-white/5">
                    <span className="text-[10px] muted flex items-center gap-1 tabular-nums whitespace-nowrap">
                      <Users size={13} />
                      {g.members_count || 0} عضو
                    </span>

                    {isMember ? (
                      <Link
                        href={`/groups/${g.id}`}
                        className="rounded-xl px-4 py-2 text-xs bg-teal-300/10 hover:bg-teal-300/15 text-teal-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <MessageCircle size={13} />
                        <span>افتح النقاش</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => join(g.id)}
                        className="gold-button rounded-xl px-4 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <UserPlus size={13} />
                        <span>انضم الآن</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {filtered.length === 0 && !loading && (
          <div className="text-center py-10 muted">لا توجد مجموعات تطابق بحثك أو الفلتر المحدد.</div>
        )}
      </main>
    </div>
  );
}