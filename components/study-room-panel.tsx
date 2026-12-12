'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AudioLines, CheckCircle2, Headphones, Loader2, MessageCircle,
  Mic, MicOff, Send, Signal, SignalHigh, Users, Volume2, VolumeX,
} from 'lucide-react';
import type { DashboardData } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';

type ChatMessage = { id: string; user_id: string; name: string; content: string; created_at: string };
type RoomMember = { [key: string]: unknown; id: string; name: string; status: 'focus' | 'ready' | 'leader'; voice?: boolean; online_at: string };
type PeerSignal = { from: string; to: string; description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
type RemotePeer = { connection: RTCPeerConnection; stream: MediaStream };
type MessageRow = { id: string; user_id: string; content: string; created_at: string; profiles?: { full_name?: string | null } | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function timeLabel(value: string): string {
  return new Intl.DateTimeFormat('ar', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

export function StudyRoomPanel({ data }: { data: DashboardData }) {
  const db = useMemo(() => createClient(), []);
  const groupId = data.groups[0]?.id ?? null;
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState(data.profile.full_name || 'لاعب');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [micOn, setMicOn] = useState(false);
  const [voiceState, setVoiceState] = useState('الميكروفون مغلق');
  const [voiceError, setVoiceError] = useState('');
  const [chatStatus, setChatStatus] = useState('جارٍ الاتصال بالغرفة...');
  const [sending, setSending] = useState(false);
  const [remoteIds, setRemoteIds] = useState<string[]>([]);
  const channelRef = useRef<ReturnType<NonNullable<typeof db>['channel']> | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RemotePeer>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const userIdRef = useRef('');

  const attachAudio = useCallback((peerId: string, element: HTMLAudioElement | null) => {
    if (element) {
      audioElementsRef.current.set(peerId, element);
      const peer = peersRef.current.get(peerId);
      if (peer) element.srcObject = peer.stream;
    } else {
      audioElementsRef.current.delete(peerId);
    }
  }, []);

  const sendSignal = useCallback(async (payload: PeerSignal) => {
    const channel = channelRef.current;
    if (channel) await channel.send({ type: 'broadcast', event: 'webrtc-signal', payload });
  }, []);

  const createPeer = useCallback((peerId: string): RTCPeerConnection => {
    const existing = peersRef.current.get(peerId);
    if (existing) return existing.connection;
    const connection = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    const stream = new MediaStream();
    const localStream = localStreamRef.current;
    if (localStream) localStream.getTracks().forEach((track) => connection.addTrack(track, localStream));
    connection.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => stream.addTrack(track));
      const audio = audioElementsRef.current.get(peerId);
      if (audio) audio.srcObject = stream;
    };
    connection.onicecandidate = (event) => {
      if (event.candidate && userIdRef.current) {
        void sendSignal({ from: userIdRef.current, to: peerId, candidate: event.candidate.toJSON() });
      }
    };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'connected') setVoiceState('متصل صوتيًا مع أعضاء الغرفة');
      if (connection.connectionState === 'failed' || connection.connectionState === 'closed') {
        setRemoteIds((current) => current.filter((id) => id !== peerId));
      }
    };
    peersRef.current.set(peerId, { connection, stream });
    setRemoteIds((current) => current.includes(peerId) ? current : [...current, peerId]);
    return connection;
  }, [sendSignal]);

  const closePeer = useCallback((peerId: string) => {
    const peer = peersRef.current.get(peerId);
    if (peer) { peer.connection.ontrack = null; peer.connection.onicecandidate = null; peer.connection.close(); }
    peersRef.current.delete(peerId);
    setRemoteIds((current) => current.filter((id) => id !== peerId));
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!db) {
      setChatStatus('وضع تجريبي محلي — سجّل الدخول لتفعيل الحفظ والمزامنة.');
      return;
    }
    let channel: ReturnType<typeof db.channel> | null = null;
    void db.auth.getUser().then(async ({ data: auth }) => {
      if (!mounted) return;
      const user = auth.user;
      if (!user) { setChatStatus('أنت في وضع الضيف — الرسائل فورية داخل هذه الجلسة فقط.'); return; }
      setUserId(user.id); userIdRef.current = user.id;
      const metadataName = user.user_metadata.full_name;
      if (typeof metadataName === 'string' && metadataName.trim()) setUserName(metadataName);
      if (groupId) {
        const { data: rows } = await db.from('group_messages').select('id,user_id,content,created_at,profiles(full_name)').eq('group_id', groupId).order('created_at', { ascending: true }).limit(80);
        if (mounted && rows) {
          const typedRows = rows as unknown as MessageRow[];
          setMessages(typedRows.map((row) => ({ id: row.id, user_id: row.user_id, name: row.profiles?.full_name || 'عضو الشلة', content: row.content, created_at: row.created_at })));
        }
      }
      channel = db.channel(`study-room:${groupId ?? 'lobby'}`, { config: { presence: { key: user.id }, broadcast: { self: false } } });
      channel.on('presence', { event: 'sync' }, () => {
        if (!channel) return;
        const state = channel.presenceState<RoomMember>();
        const online = Object.values(state).flat().filter((member) => member.id !== user.id);
        setMembers(online);
        if (localStreamRef.current) {
          online.forEach((member) => {
            if (member.voice !== true) { closePeer(member.id); return; }
            if (localStreamRef.current && user.id.localeCompare(member.id) < 0 && !peersRef.current.has(member.id)) {
              const peer = createPeer(member.id);
              void peer.createOffer().then((offer) => peer.setLocalDescription(offer)).then(() => {
                const description = peer.localDescription;
                if (description) return sendSignal({ from: user.id, to: member.id, description: description.toJSON() });
                return undefined;
              }).catch(() => setVoiceError('تعذر بدء الاتصال بأحد أعضاء الغرفة.'));
            }
          });
        }
      }).on('broadcast', { event: 'chat-message' }, ({ payload }) => {
        if (!isRecord(payload) || typeof payload.id !== 'string' || typeof payload.content !== 'string' || typeof payload.created_at !== 'string') return;
        const incoming: ChatMessage = { id: payload.id, user_id: typeof payload.user_id === 'string' ? payload.user_id : '', name: typeof payload.name === 'string' ? payload.name : 'عضو الشلة', content: payload.content, created_at: payload.created_at };
        setMessages((current) => current.some((message) => message.id === incoming.id) ? current : [...current, incoming].slice(-100));
      }).on('broadcast', { event: 'webrtc-signal' }, ({ payload }) => {
        if (!isRecord(payload) || payload.to !== user.id || typeof payload.from !== 'string') return;
        const signal = payload as unknown as PeerSignal;
        const peer = createPeer(signal.from);
        if (signal.description) {
          void peer.setRemoteDescription(new RTCSessionDescription(signal.description)).then(async () => {
            if (signal.description?.type === 'offer') {
              const answer = await peer.createAnswer(); await peer.setLocalDescription(answer);
              const description = peer.localDescription;
              if (description) await sendSignal({ from: user.id, to: signal.from, description: description.toJSON() });
            }
          }).catch(() => setVoiceError('تعذر إتمام تفاوض الاتصال الصوتي.'));
        }
        if (signal.candidate) void peer.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => undefined);
      }).subscribe(async (status) => {
        if (status === 'SUBSCRIBED' && channel) {
          await channel.track({ id: user.id, name: metadataName || data.profile.full_name || 'عضو الشلة', status: 'ready', online_at: new Date().toISOString() } satisfies RoomMember);
          setChatStatus(groupId ? 'متصل بالغرفة — الرسائل تُحفظ في المجموعة.' : 'متصل بغرفة عامة — الرسائل متزامنة لحظيًا دون سجل مجموعة.');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setChatStatus('تعذر الاتصال الفوري. تحقق من إعدادات Supabase Realtime.');
      });
      channelRef.current = channel;
    });
    return () => {
      mounted = false;
      if (channel) void db.removeChannel(channel);
      peersRef.current.forEach((peer) => peer.connection.close()); peersRef.current.clear();
      localStreamRef.current?.getTracks().forEach((track) => track.stop()); localStreamRef.current = null;
    };
  }, [db, groupId, data.profile.full_name, createPeer, closePeer, sendSignal]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages]);

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const content = draft.trim(); if (!content || sending) return;
    setSending(true);
    const createdAt = new Date().toISOString();
    const localMessage: ChatMessage = { id: crypto.randomUUID(), user_id: userId, name: userName, content, created_at: createdAt };
    let saved = false;
    if (db && userId && groupId) {
      const { data: inserted, error } = await db.from('group_messages').insert({ group_id: groupId, user_id: userId, content }).select('id,created_at').single();
      if (!error && inserted) { localMessage.id = inserted.id; localMessage.created_at = inserted.created_at; saved = true; }
    }
    setMessages((current) => [...current, localMessage].slice(-100));
    const channel = channelRef.current;
    if (channel) await channel.send({ type: 'broadcast', event: 'chat-message', payload: localMessage });
    setDraft(''); setSending(false);
    if (db && userId && groupId && !saved) setChatStatus('أُرسلت الرسالة لحظيًا، لكن تعذر حفظها. تحقق من عضويتك وسياسات RLS.');
  }

  async function toggleMicrophone() {
    setVoiceError('');
    if (micOn) {
      localStreamRef.current?.getTracks().forEach((track) => track.stop()); localStreamRef.current = null;
      Array.from(peersRef.current.keys()).forEach(closePeer);
      const activeChannel = channelRef.current;
      if (activeChannel && userId) await activeChannel.track({ id: userId, name: userName, status: 'ready', voice: false, online_at: new Date().toISOString() } satisfies RoomMember);
      setMicOn(false); setVoiceState('الميكروفون مغلق'); return;
    }
    if (!navigator.mediaDevices?.getUserMedia) { setVoiceError('المتصفح لا يدعم الوصول إلى الميكروفون. استخدم اتصال HTTPS أو localhost.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      localStreamRef.current = stream;
      const activeChannel = channelRef.current;
      if (activeChannel && userId) await activeChannel.track({ id: userId, name: userName, status: 'ready', voice: true, online_at: new Date().toISOString() } satisfies RoomMember);
      peersRef.current.forEach((peer) => stream.getTracks().forEach((track) => peer.connection.addTrack(track, stream)));
      setMicOn(true); setVoiceState('الميكروفون يعمل — جارٍ ربط أعضاء الغرفة');
      const channel = channelRef.current;
      if (channel) {
        const state = channel.presenceState<RoomMember>();
        Object.values(state).flat().filter((member) => member.id !== userId && member.voice === true).forEach((member) => {
          if (userId.localeCompare(member.id) < 0) {
            const peer = createPeer(member.id);
            void peer.createOffer().then((offer) => peer.setLocalDescription(offer)).then(async () => {
              const description = peer.localDescription;
              if (description) await sendSignal({ from: userId, to: member.id, description: description.toJSON() });
            }).catch(() => setVoiceError('تعذر إنشاء اتصال صوتي مع أحد الأعضاء.'));
          } else createPeer(member.id);
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تم رفض إذن الميكروفون.';
      setVoiceError(message.includes('Permission') || message.includes('NotAllowed') ? 'لم يُسمح باستخدام الميكروفون. فعّل الإذن من إعدادات المتصفح.' : `تعذر تشغيل الميكروفون: ${message}`);
      setMicOn(false); setVoiceState('الميكروفون غير متاح');
    }
  }

  return (
    <div dir="rtl" className="grid min-w-0 gap-4 xl:grid-cols-[1fr_1.2fr]">
      <section className="glass min-w-0 rounded-3xl border border-white/[0.08] p-4 md:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 font-extrabold"><Headphones size={18} className="text-teal-300" /> الصوت المباشر</h2><p className="mt-1 text-[10px] text-slate-400">تواصل صوتيًا مع أعضاء الغرفة عبر WebRTC.</p></div><span className="rounded-full bg-emerald-400/10 px-3 py-1 text-[10px] text-emerald-200"><span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />{members.length + 1} متصل</span></div>
        <div className="rounded-2xl border border-teal-300/15 bg-gradient-to-bl from-teal-300/10 to-transparent p-4"><div className="mx-auto grid h-24 w-24 place-items-center rounded-full border border-teal-200/20 bg-teal-300/10">{micOn ? <AudioLines size={34} className="text-teal-200" /> : <MicOff size={32} className="text-slate-400" />}</div><div className="mt-3 text-center text-sm font-bold">{voiceState}</div><p className="mt-1 text-center text-[10px] leading-5 text-slate-400">سيطلب المتصفح إذن استخدام الميكروفون عند تشغيله. الصوت لا يُسجّل.</p><button onClick={() => void toggleMicrophone()} className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-black ${micOn ? 'border border-rose-300/20 bg-rose-400/10 text-rose-200' : 'bg-gradient-to-l from-teal-300 to-emerald-400 text-slate-950'}`}><Mic size={15} />{micOn ? 'إغلاق المايك' : 'تشغيل المايك والسماح بالصوت'}</button></div>
        {voiceError && <div role="alert" className="mt-3 rounded-xl border border-rose-300/20 bg-rose-400/10 p-3 text-xs leading-5 text-rose-200">{voiceError}</div>}
        <div className="mt-4"><div className="mb-2 flex items-center gap-2 text-xs font-bold"><Users size={14} className="text-teal-300" /> أعضاء الروم صوتيًا</div>{micOn && remoteIds.length > 0 ? <div className="space-y-2">{remoteIds.map((id) => <div key={id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs"><span>{members.find((member) => member.id === id)?.name ?? 'عضو في الغرفة'}</span><span className="flex items-center gap-1 text-emerald-200"><SignalHigh size={13} /> متصل صوتيًا</span><audio ref={(element) => attachAudio(id, element)} autoPlay playsInline /></div>)}</div> : <div className="rounded-xl border border-dashed border-white/10 p-3 text-[10px] leading-5 text-slate-500">{micOn ? 'الميكروفون يعمل. ستظهر هنا أسماء الأعضاء عند اكتمال اتصالهم.' : 'شغّل المايك للانضمام إلى المحادثة الصوتية.'}</div>}</div>
        <div className="mt-4 border-t border-white/10 pt-3"><div className="mb-2 flex items-center gap-2 text-xs font-bold"><Activity size={14} className="text-emerald-300" /> المتواجدون الآن</div>{members.length ? <div className="flex flex-wrap gap-2">{members.map((member) => <span key={member.id} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px]">🟢 {member.name}</span>)}</div> : <p className="text-[10px] text-slate-500">أنت أول الموجودين هنا — ادعُ الشلة للانضمام.</p>}</div>
      </section>

      <section className="glass flex min-h-[520px] min-w-0 flex-col rounded-3xl border border-white/[0.08] p-4 md:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 font-extrabold"><MessageCircle size={18} className="text-amber-300" /> شات الشلة المباشر</h2><p className="mt-1 text-[10px] text-slate-400">شارك سؤالًا أو تحديثًا مع زملائك.</p></div><span className="flex items-center gap-1 rounded-full bg-emerald-400/10 px-3 py-1 text-[10px] text-emerald-200"><Signal size={12} /> مباشر</span></div>
        <div className="mb-3 rounded-lg bg-white/[0.035] px-3 py-2 text-[10px] text-slate-400" role="status">{chatStatus}</div>
        <div className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-white/[0.06] bg-black/15 p-3" aria-live="polite">
          {messages.length === 0 ? <div className="grid min-h-64 place-items-center text-center"><div><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-teal-300/10 text-teal-200"><MessageCircle size={22} /></div><p className="mt-3 text-xs font-bold">ابدأ أول محادثة في الروم</p><p className="mt-1 text-[10px] text-slate-500">اكتب هدفك أو شارك سؤالًا مع الشلة.</p></div></div> : messages.map((message) => <article key={message.id} className={`max-w-[90%] rounded-2xl border p-3 ${message.user_id === userId ? 'mr-auto border-teal-300/15 bg-teal-300/[0.08]' : 'ml-auto border-white/10 bg-white/[0.04]'}`}><div className="mb-1 flex items-center justify-between gap-4"><span className="text-[10px] font-extrabold text-teal-100">{message.user_id === userId ? 'أنت' : message.name}</span><time className="text-[9px] tabular-nums text-slate-500">{timeLabel(message.created_at)}</time></div><p className="whitespace-pre-wrap break-words text-xs leading-6 text-slate-200">{message.content}</p></article>)}<div ref={messagesEndRef} /></div>
        <form onSubmit={(event) => void sendMessage(event)} className="mt-3 flex items-end gap-2"><label className="sr-only" htmlFor="room-message">اكتب رسالة للشلة</label><textarea id="room-message" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} rows={2} maxLength={4000} placeholder="اكتب رسالتك... (Enter للإرسال)" className="min-h-11 flex-1 resize-none rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-xs outline-none focus:border-teal-300/30" /><button type="submit" disabled={!draft.trim() || sending} title="إرسال الرسالة إلى أعضاء الغرفة" className="grid h-11 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-l from-teal-300 to-emerald-400 text-slate-950 disabled:opacity-40">{sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}</button></form>
        <p className="mt-2 text-[9px] text-slate-600">{groupId ? 'رسائل المجموعة تُحفظ في Supabase عند نجاح صلاحيات العضوية.' : 'لا توجد مجموعة مرتبطة بحسابك؛ تعمل الرسائل بالبث اللحظي فقط ولا تُحفظ كسجل.'}</p>
      </section>
    </div>
  );
}
