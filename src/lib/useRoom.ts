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

function getIceServers(): RTCIceServer[] {
  const fallback: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  const raw = process.env.NEXT_PUBLIC_ICE_SERVERS;
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as RTCIceServer[];
  } catch {
    // ignore invalid env JSON and use fallback STUN
  }
  return fallback;
}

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
  const pendingIce = useRef(new Map<string, RTCIceCandidateInit[]>());
  const mic = useRef<MediaStream | null>(null);
  const negotiatePeerRef = useRef<(peerId: string) => Promise<void>>(async () => undefined);
  const attachMicRef = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    live.current = { timer, pad, goals, status, hand, voice };
  });

  const send = useCallback((t: string, p: Record<string, unknown> = {}, to?: string) => {
    sendRef.current({ t, from: me.code, to, p });
  }, [me.code]);

  const hello = useCallback((first = false) => {
    const l = live.current;
    send('hello', {
      name: me.name,
      avatar: me.avatar.length < 300 ? me.avatar : 'emoji:🙂',
      status: l.status,
      hand: l.hand,
      voice: l.voice,
      first,
    });
  }, [send, me.name, me.avatar]);

  useEffect(() => {
    hello();
  }, [status, hand, voice, hello]);

  useEffect(() => {
    const iceServers = getIceServers();

    const playExistingAudioElements = () => {
      document.querySelectorAll<HTMLAudioElement>('audio[id^="a-"]').forEach((el) => {
        void el.play().catch(() => undefined);
      });
    };

    const flushPendingIce = async (id: string, pc: RTCPeerConnection) => {
      if (!pc.remoteDescription) return;
      const queued = pendingIce.current.get(id);
      if (!queued || queued.length === 0) return;
      pendingIce.current.delete(id);
      for (const cand of queued) {
        try {
          await pc.addIceCandidate(cand);
        } catch {
          // ignore stale candidate errors
        }
      }
    };

    const closePc = (id: string) => {
      pcs.current.get(id)?.close();
      pcs.current.delete(id);
      pendingIce.current.delete(id);
      document.getElementById('a-' + id)?.remove();
    };

    const mkPc = (id: string): RTCPeerConnection => {
      const ex = pcs.current.get(id);
      if (ex && ex.signalingState !== 'closed') return ex;

      const pc = new RTCPeerConnection({ iceServers });
      const stream = mic.current;
      if (stream) {
        const existingSenders = new Set(pc.getSenders().map((s) => s.track?.id).filter(Boolean));
        stream.getTracks().forEach((tr) => {
          if (!existingSenders.has(tr.id)) pc.addTrack(tr, stream);
        });
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendRef.current({ t: 'ice', from: me.code, to: id, p: { c: e.candidate.toJSON() } });
        }
      };

      pc.ontrack = (e) => {
        let a = document.getElementById('a-' + id) as (HTMLAudioElement & { playsInline?: boolean }) | null;
        if (!a) {
          a = document.createElement('audio');
          a.id = 'a-' + id;
          a.autoplay = true;
          a.playsInline = true;
          document.body.appendChild(a);
        }
        const remoteStream = e.streams[0] || new MediaStream([e.track]);
        a.srcObject = remoteStream;
        void a.play().catch(() => undefined);
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePc(id);
        }
      };

      pcs.current.set(id, pc);
      return pc;
    };

    const createAndSendOffer = async (peerId: string) => {
      const pc = mkPc(peerId);
      if (pc.signalingState !== 'stable') return;
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      if (pc.localDescription?.sdp) {
        sendRef.current({ t: 'offer', from: me.code, to: peerId, p: { sdp: pc.localDescription.sdp } });
      }
    };

    negotiatePeerRef.current = createAndSendOffer;

    attachMicRef.current = async () => {
      playExistingAudioElements();
      const stream = mic.current;
      if (!stream) return;

      for (const [peerId, pc] of pcs.current.entries()) {
        if (pc.signalingState === 'closed') continue;
        const currentTrackIds = new Set(pc.getSenders().map((s) => s.track?.id).filter(Boolean));
        let added = false;
        stream.getTracks().forEach((tr) => {
          if (!currentTrackIds.has(tr.id)) {
            pc.addTrack(tr, stream);
            added = true;
          }
        });
        if (added && pc.signalingState === 'stable') {
          try {
            await createAndSendOffer(peerId);
          } catch {
            // ignore renegotiation error
          }
        }
      }
    };

    const onMsg = (m: Msg) => {
      if (m.from === me.code || (m.to && m.to !== me.code)) return;
      const p = m.p || {};
      const str = (k: string) => (typeof p[k] === 'string' ? (p[k] as string) : '');

      switch (m.t) {
        case 'hello':
          setPeers((s) => ({
            ...s,
            [m.from]: {
              id: m.from,
              name: str('name'),
              avatar: str('avatar') || 'emoji:🙂',
              status: str('status'),
              hand: p.hand === true,
              voice: p.voice === true,
              seen: Date.now(),
            },
          }));
          if (p.first === true) {
            const l = live.current;
            sendRef.current({ t: 'sync', from: me.code, to: m.from, p: { timer: l.timer, pad: l.pad, goals: l.goals } });
          }
          if (p.voice === true && live.current.voice) {
            void createAndSendOffer(m.from);
          }
          break;

        case 'sync':
          if (p.timer) setTimerS(p.timer as RoomTimer);
          if (typeof p.pad === 'string' && p.pad) setPadS(p.pad);
          if (Array.isArray(p.goals) && p.goals.length) setGoalsS(p.goals as SGoal[]);
          break;

        case 'bye':
          setPeers((s) => {
            const o = { ...s };
            delete o[m.from];
            return o;
          });
          closePc(m.from);
          break;

        case 'chat':
        case 'react':
        case 'nudge':
          setChat((c) => [...c.slice(-60), { id: uid(), from: m.from, name: str('name'), text: str('text'), kind: m.t as ChatMsg['kind'] }]);
          break;

        case 'timer':
          setTimerS(p.timer ? (p.timer as RoomTimer) : null);
          break;

        case 'pad':
          setPadS(str('text'));
          break;

        case 'goals':
          setGoalsS(Array.isArray(p.goals) ? (p.goals as SGoal[]) : []);
          break;

        case 'vjoin':
          void (async () => {
            try {
              await createAndSendOffer(m.from);
            } catch {
              // ignore offer creation failure
            }
          })();
          break;

        case 'offer':
          void (async () => {
            const sdp = str('sdp');
            if (!sdp) return;
            try {
              const pc = mkPc(m.from);
              if (pc.signalingState !== 'stable') {
                await Promise.all([
                  pc.setLocalDescription({ type: 'rollback' }),
                  pc.setRemoteDescription({ type: 'offer', sdp }),
                ]);
              } else {
                await pc.setRemoteDescription({ type: 'offer', sdp });
              }
              await flushPendingIce(m.from, pc);
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              if (pc.localDescription?.sdp) {
                sendRef.current({ t: 'answer', from: me.code, to: m.from, p: { sdp: pc.localDescription.sdp } });
              }
            } catch {
              // ignore signaling error
            }
          })();
          break;

        case 'answer':
          void (async () => {
            const sdp = str('sdp');
            const pc = pcs.current.get(m.from);
            if (!sdp || !pc) return;
            try {
              if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription({ type: 'answer', sdp });
                await flushPendingIce(m.from, pc);
              }
            } catch {
              // ignore remote answer error
            }
          })();
          break;

        case 'ice':
          void (async () => {
            const cand = p.c as RTCIceCandidateInit | undefined;
            if (!cand) return;
            const pc = pcs.current.get(m.from);
            if (pc && pc.remoteDescription) {
              try {
                await pc.addIceCandidate(cand);
              } catch {
                // ignore candidate error
              }
            } else {
              const list = pendingIce.current.get(m.from) ?? [];
              list.push(cand);
              pendingIce.current.set(m.from, list);
            }
          })();
          break;

        case 'vleave':
          closePc(m.from);
          break;
      }
    };

    let close: () => void = () => undefined;
    const sb = supabase;
    if (sb) {
      const ch = sb.channel('squad-room');
      ch.on('broadcast', { event: 'm' }, (e) => onMsg(e.payload as Msg)).subscribe((st) => {
        if (st === 'SUBSCRIBED') {
          sendRef.current = (m) => {
            void ch.send({ type: 'broadcast', event: 'm', payload: m });
          };
          setLink('cloud');
          hello(true);
          if (live.current.voice) {
            sendRef.current({ t: 'vjoin', from: me.code, p: {} });
          }
        }
      });
      close = () => {
        void sb.removeChannel(ch);
      };
    } else {
      const bc = new BroadcastChannel('squad-room');
      bc.onmessage = (e) => onMsg(e.data as Msg);
      sendRef.current = (m) => {
        try {
          bc.postMessage(m);
        } catch {
          // ignore postMessage error
        }
      };
      setLink('local');
      hello(true);
      close = () => {
        try {
          bc.close();
        } catch {
          // ignore close error
        }
      };
    }

    const iv = setInterval(() => {
      hello();
      setPeers((s) => {
        const o: Record<string, Peer> = {};
        for (const [k, v] of Object.entries(s)) {
          if (Date.now() - v.seen < 14000) o[k] = v;
        }
        return o;
      });
    }, 4000);

    const pcMap = pcs.current;
    const iceMap = pendingIce.current;
    return () => {
      clearInterval(iv);
      sendRef.current({ t: 'bye', from: me.code, p: {} });
      close();
      pcMap.forEach((_, k) => closePc(k));
      iceMap.clear();
      mic.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.code]);

  const addChat = (kind: ChatMsg['kind'], text: string) => {
    setChat((c) => [...c.slice(-60), { id: uid(), from: me.code, name: me.name, text, kind }]);
    send(kind, { name: me.name, text });
  };

  const sendChat = (text: string) => {
    if (text.trim()) addChat('chat', text.trim());
  };

  const react = (emoji: string) => addChat('react', emoji);
  const nudge = (id: string) => send('nudge', { name: me.name, text: '👋 nudge!' }, id);

  const startTimer = (minutes: number, kind: 'focus' | 'break') => {
    const t: RoomTimer = { startedAt: Date.now(), duration: minutes * 60, kind };
    setTimerS(t);
    send('timer', { timer: t });
  };

  const stopTimer = () => {
    setTimerS(null);
    send('timer', { timer: null });
  };

  const setPad = (text: string) => {
    setPadS(text);
    send('pad', { text });
  };

  const setGoals = (g: SGoal[]) => {
    setGoalsS(g);
    send('goals', { goals: g });
  };

  const toggleHand = () => setHand((h) => !h);

  const toggleMute = () => {
    const nextMuted = !muted;
    mic.current?.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMuted(nextMuted);
  };

  const toggleVoice = async (): Promise<boolean> => {
    if (voice) {
      mic.current?.getTracks().forEach((t) => t.stop());
      mic.current = null;
      pcs.current.forEach((pc, id) => {
        pc.close();
        document.getElementById('a-' + id)?.remove();
      });
      pcs.current.clear();
      pendingIce.current.clear();
      setVoice(false);
      setMuted(false);
      send('vleave');
      return true;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mic.current = stream;
      setVoice(true);
      setMuted(false);
      send('vjoin');
      await attachMicRef.current();
      for (const peerId of Object.keys(peers)) {
        if (peerId !== me.code) {
          void negotiatePeerRef.current(peerId).catch(() => undefined);
        }
      }
      return true;
    } catch (err) {
      console.warn("[voice] getUserMedia failed:", err);
      return false;
    }
  };

  return {
    peers,
    chat,
    timer,
    pad,
    goals,
    status,
    hand,
    voice,
    muted,
    link,
    setStatus,
    sendChat,
    react,
    nudge,
    startTimer,
    stopTimer,
    setPad,
    setGoals,
    toggleHand,
    toggleVoice,
    toggleMute,
  };
}

export type Room = ReturnType<typeof useRoom>;