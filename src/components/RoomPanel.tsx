'use client';
import { useState } from 'react';
import type { Room } from '@/lib/useRoom';
import type { Profile } from '@/lib/types';
import { Av } from './ui';

const STATUSES = ['studying', 'break', 'stuck', 'reviewing'];
const REACTS = ['👏', '🔥', '💡', '☕', '💪'];

export default function RoomPanel({ room, me, notify }: { room: Room; me: Profile; notify: (s: string) => void }) {
  const [msg, setMsg] = useState('');
  const peers = Object.values(room.peers);
  return (
    <div className="grid gap-4 md:grid-cols-5">
      <div className="space-y-3 md:col-span-2">
        <div className="flex flex-wrap gap-2">
          <button className={room.voice ? 'btn-gold' : 'btn-jade'} onClick={async () => { const ok = await room.toggleVoice(); if (!ok) notify('Microphone blocked. Allow mic access in your browser.'); }}>
            {room.voice ? '📞 خروج من الصوت' : '🎙️ دخول الصوت'}
          </button>
          {room.voice && <button className="btn-ghost" onClick={room.toggleMute}>{room.muted ? '🔇 Unmute' : '🎤 Mute'}</button>}
          <button className={room.hand ? 'btn-gold' : 'btn-ghost'} onClick={room.toggleHand}>✋</button>
          <select className="input !w-auto" value={room.status} onChange={(e) => room.setStatus(e.target.value)}>
            {STATUSES.map((s) => <option key={s} value={s} className="bg-ink-2">{s}</option>)}
          </select>
        </div>
        <p className="text-xs text-slate-400">{room.link === 'cloud' ? '🟢 Live via Supabase Realtime' : '🟡 Local mode: only tabs on this device can see each other'}</p>
        <ul className="space-y-2">
          <li className="glass flex items-center gap-3 rounded-2xl p-2.5"><Av src={me.avatar} size={36} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{me.name} <span className="text-slate-500">(you)</span></p><p className="text-xs text-slate-400">{room.status}{room.hand ? ' ✋' : ''}{room.voice ? ' 🎙️' : ''}</p></div></li>
          {peers.map((p) => (
            <li key={p.id} className="glass flex items-center gap-3 rounded-2xl p-2.5">
              <Av src={p.avatar} size={36} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-slate-400">{p.status}{p.hand ? ' ✋' : ''}{p.voice ? ' 🎙️' : ''}</p></div>
              <button className="btn-ghost !px-2 !py-1" onClick={() => { room.nudge(p.id); notify('تم إرسال وخزة تذكير'); }} title='تنبيه العضو'>👋</button>
            </li>
          ))}
          {peers.length === 0 && <li className="text-sm text-slate-500">Nobody else is here yet. Share the app link with your squad.</li>}
        </ul>
        <div>
          <p className="mb-1 text-xs text-slate-400">Shared scratchpad</p>
          <textarea className="input h-28 resize-none" value={room.pad} onChange={(e) => room.setPad(e.target.value)} placeholder="Formulas, links, quick notes…" />
        </div>
      </div>
      <div className="flex min-h-[22rem] flex-col md:col-span-3">
        <div className="glass flex-1 space-y-1.5 overflow-y-auto rounded-2xl p-3 text-sm">
          {room.chat.length === 0 && <p className="text-slate-500">No messages yet. Say hi 👋</p>}
          {room.chat.map((c) => (
            <p key={c.id} className={c.kind === 'chat' ? '' : 'text-amber-200'}>
              <b className={c.from === me.code ? 'text-emerald-300' : 'text-cyan-300'}>{c.from === me.code ? 'You' : c.name}</b>{' '}{c.text}
            </p>
          ))}
        </div>
        <div className="mt-2 flex gap-1.5">{REACTS.map((r) => <button key={r} className="btn-ghost !px-2.5" onClick={() => room.react(r)}>{r}</button>)}</div>
        <div className="mt-2 flex gap-2">
          <input className="input" value={msg} placeholder="Message the room" onChange={(e) => setMsg(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { room.sendChat(msg); setMsg(''); } }} />
          <button className="btn-violet" onClick={() => { room.sendChat(msg); setMsg(''); }}>Send</button>
        </div>
      </div>
    </div>
  );
}