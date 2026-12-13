'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import type { Profile } from './types';
import { uid } from './util';

export type Peer = { id: string; name: string; avatar: string; status: string; hand: boolean; voice: boolean; seen: number };
export type ChatMsg = { id: string; from: string; name: string; text: string; kind: 'chat' | 'react' | 'nudge' };
export type RoomTimer = { startedAt: number; duration: number; kind: 'focus' | 'break' };
export type SGoal = { id: string; text: string; by: string; done: boolean };
type Msg = { t: string; from: string; to?: string; p: Record<string, unknown> };

/** One shared room. Uses Supabase Realtime Broadcast when configured, otherwise a same-device BroadcastChannel. */
export function useRoom(me: Profile) {
  const [peers, setPeers] = useState<Record<string, Peer>>({});
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [timer, setTimerS] = useState<RoomTimer | null>(null);
  const [pad, setPadS] = useState('');
  const [goals, setGoalsS] = useState<SGoal[]>([]);
  const [status, setStatus] = useState('studying');
  const [hand, setHand] = useState(false);
  const [voice, setVoice] = useState(false);
  const [muted, setMuted] = useState(false);
  const [link, setLink] = useState<'cloud' | 'local'>('local');
  const sendRef = useRef<(m: Msg) => void>(() => undefined);
  const live = useRef({ timer, pad, goals, status, hand, voice });
  const pcs = useRef(new Map<string, RTCPeerConnection>());
  const mic = useRef<MediaStream | null>(null);

  useEffect(() => { live.current = { timer, pad, goals, status, hand, voice }; });

  const send = useCallback((t: string, p: Record<string, unknown> = {}, to?: string) => {
    sendRef.current({ t, from: me.code, to, p });
  }, [me.code]);

  const hello = useCallback((first = false) => {
    const l = live.current;
    send('hello', { name: me.name, avatar: me.avatar.length < 300 ? me.avatar : 'emoji:🙂', status: l.status, hand: l.hand, voice: l.voice, first });
  }, [send, me.name, me.avatar]);

  useEffect(() => { hello(); }, [status, hand, voice, hello]);

  useEffect(() => {
    const closePc = (id: string) => {
      pcs.current.get(id)?.close();
      pcs.current.delete(id);
      document.getElementById('a-' + id)?.remove();
    };
    const mkPc = (id: string): RTCPeerConnection => {
      const ex = pcs.current.get(id);
      if (ex) return ex;
      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      const stream = mic.current;
      if (stream) stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
      pc.onicecandidate = (e) => {
        if (e.candidate) sendRef.current({ t: 'ice', from: me.code, to: id, p: { c: e.candidate.toJSON() } });
      };
      pc.ontrack = (e) => {
        let a = document.getElementById('a-' + id) as HTMLAudioElement | null;
        if (!a) { a = document.createElement('audio'); a.id = 'a-' + id; a.autoplay = true; document.body.appendChild(a); }
        a.srcObject = e.streams[0];
      };
      pcs.current.set(id, pc);
      return pc;
    };
    const onMsg = (m: Msg) => {
      if (m.from === me.code || (m.to && m.to !== me.code)) return;
      const p = m.p;
      const str = (k: string) => (typeof p[k] === 'string' ? (p[k] as string) : '');
      switch (m.t) {
        case 'hello':
          setPeers((s) => ({ ...s, [m.from]: { id: m.from, name: str('name'), avatar: str('avatar') || 'emoji:🙂', status: str('status'), hand: p.hand === true, voice: p.voice === true, seen: Date.now() } }));
          if (p.first === true) {
            const l = live.current;
            sendRef.current({ t: 'sync', from: me.code, to: m.from, p: { timer: l.timer, pad: l.pad, goals: l.goals } });
          }
          break;
        case 'sync':
          if (p.timer) setTimerS(p.timer as RoomTimer);
          if (typeof p.pad === 'string' && p.pad) setPadS(p.pad);
          if (Array.isArray(p.goals) && p.goals.length) setGoalsS(p.goals as SGoal[]);
          break;
        case 'bye':
          setPeers((s) => { const o = { ...s }; delete o[m.from]; return o; });
          closePc(m.from);
          break;
        case 'chat': case 'react': case 'nudge':
          setChat((c) => [...c.slice(-60), { id: uid(), from: m.from, name: str('name'), text: str('text'), kind: m.t as ChatMsg['kind'] }]);
          break;
        case 'timer': setTimerS(p.timer ? (p.timer as RoomTimer) : null); break;
        case 'pad': setPadS(str('text')); break;
        case 'goals': setGoalsS(Array.isArray(p.goals) ? (p.goals as SGoal[]) : []); break;
        case 'vjoin':
          if (mic.current) {
            void (async () => {
              const pc = mkPc(m.from);
              const o = await pc.createOffer();
              await pc.setLocalDescription(o);
              sendRef.current({ t: 'offer', from: me.code, to: m.from, p: { sdp: o.sdp } });
            })();
          }
          break;
        case 'offer':
          if (mic.current) {
            void (async () => {
              const pc = mkPc(m.from);
              await pc.setRemoteDescription({ type: 'offer', sdp: str('sdp') });
              const a = await pc.createAnswer();
              await pc.setLocalDescription(a);
              sendRef.current({ t: 'answer', from: me.code, to: m.from, p: { sdp: a.sdp } });
            })();
          }
          break;
        case 'answer': void pcs.current.get(m.from)?.setRemoteDescription({ type: 'answer', sdp: str('sdp') }); break;
        case 'ice': void pcs.current.get(m.from)?.addIceCandidate(p.c as RTCIceCandidateInit); break;
        case 'vleave': closePc(m.from); break;
      }
    };

    let close: () => void = () => undefined;
    const sb = supabase;
    if (sb) {
      const ch = sb.channel('squad-room');
      ch.on('broadcast', { event: 'm' }, (e) => onMsg(e.payload as Msg)).subscribe((st) => {
        if (st === 'SUBSCRIBED') {
          sendRef.current = (m) => { void ch.send({ type: 'broadcast', event: 'm', payload: m }); };
          setLink('cloud');
          hello(true);
        }
      });
      close = () => { void sb.removeChannel(ch); };
    } else {
      const bc = new BroadcastChannel('squad-room');
      bc.onmessage = (e) => onMsg(e.data as Msg);
      sendRef.current = (m) => { try { bc.postMessage(m); } catch {} };
      setLink('local');
      hello(true);
      close = () => { try { bc.close(); } catch {} };
    }
    const iv = setInterval(() => {
      hello();
      setPeers((s) => {
        const o: Record<string, Peer> = {};
        for (const [k, v] of Object.entries(s)) if (Date.now() - v.seen < 14000) o[k] = v;
        return o;
      });
    }, 4000);
    const pcMap = pcs.current;
    return () => {
      clearInterval(iv);
      sendRef.current({ t: 'bye', from: me.code, p: {} });
      close();
      pcMap.forEach((_, k) => closePc(k));
      mic.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.code]);

  const addChat = (kind: ChatMsg['kind'], text: string) => {
    setChat((c) => [...c.slice(-60), { id: uid(), from: me.code, name: me.name, text, kind }]);
    send(kind, { name: me.name, text });
  };
  const sendChat = (text: string) => { if (text.trim()) addChat('chat', text.trim()); };
  const react = (emoji: string) => addChat('react', emoji);
  const nudge = (id: string) => send('nudge', { name: me.name, text: '👋 nudge!' }, id);
  const startTimer = (minutes: number, kind: 'focus' | 'break') => {
    const t: RoomTimer = { startedAt: Date.now(), duration: minutes * 60, kind };
    setTimerS(t);
    send('timer', { timer: t });
  };
  const stopTimer = () => { setTimerS(null); send('timer', { timer: null }); };
  const setPad = (text: string) => { setPadS(text); send('pad', { text }); };
  const setGoals = (g: SGoal[]) => { setGoalsS(g); send('goals', { goals: g }); };
  const toggleHand = () => setHand((h) => !h);
  const toggleMute = () => {
    mic.current?.getAudioTracks().forEach((t) => { t.enabled = muted; });
    setMuted(!muted);
  };
  const toggleVoice = async (): Promise<boolean> => {
    if (voice) {
      mic.current?.getTracks().forEach((t) => t.stop());
      mic.current = null;
      pcs.current.forEach((pc, id) => { pc.close(); document.getElementById('a-' + id)?.remove(); });
      pcs.current.clear();
      setVoice(false);
      setMuted(false);
      send('vleave');
      return true;
    }
    try {
      mic.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      setVoice(true);
      send('vjoin');
      return true;
    } catch { return false; }
  };

  return { peers, chat, timer, pad, goals, status, hand, voice, muted, link, setStatus, sendChat, react, nudge, startTimer, stopTimer, setPad, setGoals, toggleHand, toggleVoice, toggleMute };
}
export type Room = ReturnType<typeof useRoom>;


