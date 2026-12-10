'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';
import { createClient } from '@/lib/supabase/client';
import { Send, Users, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import Link from 'next/link';

type Message = {
  id: string;
  group_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: { full_name: string } | null;
};

const QUICK_PROMPTS = [
  'يلا نبدأ جلسة تركيز 25 دقيقة؟',
  'مين عنده ملخص أو حل مسائل اليوم؟',
  'أنهيت الجلسة وحفظت النقاط 💪',
];

export default function GroupRoom() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const db = createClient();

  const [group, setGroup] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [userId, setUserId] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let channel: any;
    (async () => {
      if (!db) {
        setError('Supabase غير مهيأ.');
        setLoading(false);
        return;
      }
      const {
        data: { user },
      } = await db.auth.getUser();
      if (!user) {
        setError('سجّل الدخول لعرض محادثة المجموعة.');
        setLoading(false);
        return;
      }
      setUserId(user.id);

      const [{ data: g, error: ge }, { data: m, error: me }] = await Promise.all([
        db.from('study_groups').select('*').eq('id', id).single(),
        db
          .from('group_messages')
          .select('*,profiles(full_name)')
          .eq('group_id', id)
          .order('created_at', { ascending: true })
          .limit(100),
      ]);

      if (ge) setError(ge.message);
      else setGroup(g);

      if (me) setError(me.message);
      else setMessages((m || []) as Message[]);

      channel = db
        .channel('group-' + id)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'group_messages',
            filter: `group_id=eq.${id}`,
          },
          async (payload: any) => {
            const row = payload.new as Message;
            const { data: p } = await db
              .from('profiles')
              .select('full_name')
              .eq('id', row.user_id)
              .maybeSingle();
            setMessages((v) =>
              v.some((x) => x.id === row.id) ? v : [...v, { ...row, profiles: p }]
            );
          }
        )
        .subscribe();

      setLoading(false);
    })();

    return () => {
      if (channel) db?.removeChannel(channel);
    };
  }, [id]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || !db || sending) return;
    setSending(true);
    setError('');
    const { error: insertError } = await db.from('group_messages').insert({
      group_id: id,
      user_id: userId,
      content: text.trim(),
    });
    if (insertError) setError(insertError.message);
    else setText('');
    setSending(false);
  }

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-3 md:p-6 max-w-[1400px] mx-auto w-full pb-24 lg:pb-6">
        <Topbar />

        <Link
          href="/groups"
          className="text-xs muted inline-flex items-center gap-2 mb-4 hover:text-slate-200 transition-colors"
        >
          <ArrowRight size={14} /> العودة للمجموعات
        </Link>

        <section className="glass rounded-2xl overflow-hidden min-h-[70vh] flex flex-col min-w-0">
          <header className="p-4 border-b border-white/10 flex items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-amber-300/10 text-amber-200 grid place-items-center shrink-0">
                <Users />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold truncate">{group?.name || 'غرفة المجموعة'}</h1>
                <p className="text-[10px] muted truncate tabular-nums">
                  {group?.subject || 'مجتمع دراسي'} · نقاش وتعاون
                  {typeof group?.members_count === 'number' ? ` · ${group.members_count} عضو` : ''}
                </p>
              </div>
            </div>
          </header>

          <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[56vh] min-w-0">
            {loading ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="animate-spin text-amber-300" />
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-14 muted">
                <Users size={32} className="mx-auto mb-3 opacity-40" />
                <p className="text-sm">ابدأ النقاش وشارك أول رسالة مع مجموعتك.</p>
              </div>
            ) : (
              messages.map((m) => {
                const isMine = m.user_id === userId;
                return (
                  <div key={m.id} className={`max-w-[85%] min-w-0 ${isMine ? 'mr-auto' : ''}`}>
                    <div className="text-[10px] muted mb-1 tabular-nums truncate">
                      {isMine ? 'أنت' : m.profiles?.full_name || 'طالب'} ·{' '}
                      {new Date(m.created_at).toLocaleTimeString('ar', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    <div
                      className={`rounded-2xl p-3 text-sm leading-6 break-words ${
                        isMine
                          ? 'bg-teal-400/10 border border-teal-300/15'
                          : 'muted-panel'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottom} />
          </div>

          {error && <p className="px-4 pb-2 text-xs text-rose-300">{error}</p>}

          <div className="px-3 pt-2 flex flex-wrap gap-1.5 border-t border-white/5 bg-black/10">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setText(q)}
                className="text-[10px] px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <Sparkles size={11} className="text-amber-300 shrink-0" />
                <span>{q}</span>
              </button>
            ))}
          </div>

          <form onSubmit={send} className="p-3 flex gap-2 min-w-0">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="اكتب رسالة للمجموعة..."
              className="field text-sm min-w-0 flex-1"
            />
            <button
              type="submit"
              disabled={sending}
              className="gold-button rounded-xl w-12 shrink-0 grid place-items-center"
              aria-label="إرسال"
            >
              {sending ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}