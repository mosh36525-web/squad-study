"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

type SignalPayload = {
  from: string;
  to: string;
  type: "offer" | "answer" | "ice";
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

type PeerEntry = {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  audioCtx: AudioContext | null;
  rafId: number | null;
};

type PeerInfo = {
  id: string;
  name: string;
  speaking: boolean;
};

function buildIceServers(): RTCConfiguration {
  const servers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

  const rawUrls = process.env.NEXT_PUBLIC_TURN_URLS || "";
  const urls = rawUrls
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);

  if (urls.length > 0) {
    const username = process.env.NEXT_PUBLIC_TURN_USERNAME || "";
    const credential = process.env.NEXT_PUBLIC_TURN_CREDENTIAL || "";
    const turnServer: RTCIceServer = { urls };
    if (username) turnServer.username = username;
    if (credential) turnServer.credential = credential;
    servers.push(turnServer);
  }

  return { iceServers: servers };
}

function getSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey);
}

export function SquadVoiceRoom({ defaultRoom = "squad-main" }: { defaultRoom?: string }) {
  const [room, setRoom] = useState(defaultRoom);
  const [displayName, setDisplayName] = useState("طالب");
  const [joined, setJoined] = useState(false);
  const [muted, setMuted] = useState(false);
  const [status, setStatus] = useState("جاهز للاتصال");
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});

  const clientIdRef = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : `u-${Math.random().toString(36).slice(2, 8)}`
  );
  const localStreamRef = useRef<MediaStream | null>(null);
  const localMeterRef = useRef<{ ctx: AudioContext | null; rafId: number | null }>({
    ctx: null,
    rafId: null,
  });
  const peersRef = useRef(new Map());
  const channelRef = useRef<ReturnType<
    NonNullable<ReturnType<typeof getSupabaseBrowserClient>>["channel"]
  > | null>(null);
  const namesRef = useRef<Record<string, string>>({});

  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const iceConfig = useMemo(() => buildIceServers(), []);

  const setSpeakerState = useCallback((id: string, isSpeaking: boolean) => {
    setSpeakingMap((prev) => {
      if (prev[id] === isSpeaking) return prev;
      return { ...prev, [id]: isSpeaking };
    });
  }, []);

  const startStreamMeter = useCallback(
    (id: string, stream: MediaStream, onMeter: (ctx: AudioContext | null, rafId: number | null) => void) => {
      if (typeof window === "undefined") return;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        let rafId = 0;

        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          setSpeakerState(id, avg > 18);
          rafId = window.requestAnimationFrame(tick);
          onMeter(ctx, rafId);
        };

        rafId = window.requestAnimationFrame(tick);
        onMeter(ctx, rafId);
      } catch {
        // تجاهل قياس الصوت إذا منعه المتصفح
      }
    },
    [setSpeakerState]
  );

  const cleanup = useCallback(() => {
    const map = peersRef.current;
    map.forEach((rawEntry: unknown) => {
      const entry = rawEntry as PeerEntry;
      if (entry.rafId && typeof window !== "undefined") {
        window.cancelAnimationFrame(entry.rafId);
      }
      if (entry.audioCtx) {
        entry.audioCtx.close().catch(() => {});
      }
      entry.pc.close();
      entry.audioEl.srcObject = null;
      entry.audioEl.remove();
    });
    map.clear();

    if (localMeterRef.current.rafId && typeof window !== "undefined") {
      window.cancelAnimationFrame(localMeterRef.current.rafId);
    }
    if (localMeterRef.current.ctx) {
      localMeterRef.current.ctx.close().catch(() => {});
    }
    localMeterRef.current = { ctx: null, rafId: null };

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (channelRef.current && supabase) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    namesRef.current = {};
    setPeers([]);
    setSpeakingMap({});
    setMuted(false);
    setJoined(false);
    setStatus("تم الخروج من الغرفة");
  }, [supabase]);

  const sendSignal = useCallback((payload: SignalPayload) => {
    if (!channelRef.current) return;
    channelRef.current.send({
      type: "broadcast",
      event: "webrtc-signal",
      payload,
    });
  }, []);

  const getOrCreatePeer = useCallback(
    (remoteId: string, isInitiator: boolean) => {
      const map = peersRef.current;
      const existing = map.get(remoteId) as PeerEntry | undefined;
      if (existing) return existing.pc;

      const pc = new RTCPeerConnection(iceConfig);
      const audioEl = document.createElement("audio");
      audioEl.autoplay = true;

      const entry: PeerEntry = { pc, audioEl, audioCtx: null, rafId: null };

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) {
          audioEl.srcObject = stream;
          audioEl.play().catch(() => {});
          startStreamMeter(remoteId, stream, (ctx, rafId) => {
            entry.audioCtx = ctx;
            entry.rafId = rafId;
          });
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({
            from: clientIdRef.current,
            to: remoteId,
            type: "ice",
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          const current = map.get(remoteId) as PeerEntry | undefined;
          if (current) {
            if (current.rafId && typeof window !== "undefined") {
              window.cancelAnimationFrame(current.rafId);
            }
            if (current.audioCtx) {
              current.audioCtx.close().catch(() => {});
            }
            current.pc.close();
            current.audioEl.remove();
            map.delete(remoteId);
          }
          setSpeakerState(remoteId, false);
        }
      };

      map.set(remoteId, entry);

      if (isInitiator) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            sendSignal({
              from: clientIdRef.current,
              to: remoteId,
              type: "offer",
              sdp: offer,
            });
          })
          .catch(() => setStatus("تعذر إنشاء عرض الصوت"));
      }

      return pc;
    },
    [iceConfig, sendSignal, setSpeakerState, startStreamMeter]
  );

  const joinRoom = useCallback(async () => {
    if (!supabase) {
      setStatus("مفاتيح Supabase غير مضبوطة في .env.local");
      return;
    }

    try {
      setStatus("جاري طلب إذن الميكروفون...");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      localStreamRef.current = stream;

      startStreamMeter(clientIdRef.current, stream, (ctx, rafId) => {
        localMeterRef.current = { ctx, rafId };
      });

      const cleanRoom = room.trim() || "squad-main";
      const channel = supabase.channel(`voice:${cleanRoom}`, {
        config: { presence: { key: clientIdRef.current } },
      });

      channel.on("broadcast", { event: "webrtc-signal" }, async ({ payload }) => {
        const msg = payload as SignalPayload;
        if (!msg || msg.to !== clientIdRef.current) return;

        const pc = getOrCreatePeer(msg.from, false);

        if (msg.type === "offer" && msg.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({
            from: clientIdRef.current,
            to: msg.from,
            type: "answer",
            sdp: answer,
          });
        } else if (msg.type === "answer" && msg.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        } else if (msg.type === "ice" && msg.candidate) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
          } catch {
            // تجاهل مرشح ICE متأخر بعد إعادة التهيئة
          }
        }
      });

      channel.on("presence", { event: "sync" }, () => {
        const state = channel.presenceState() as Record<string, Array<{ name?: string }>>;
        const ids = Object.keys(state);
        const roster: PeerInfo[] = ids.map((id) => {
          const metaName = state[id]?.[0]?.name?.trim();
          const name = metaName || (id === clientIdRef.current ? displayName.trim() || "طالب" : id);
          namesRef.current[id] = name;
          return { id, name, speaking: false };
        });
        setPeers(roster);

        ids.forEach((remoteId) => {
          if (remoteId !== clientIdRef.current && clientIdRef.current < remoteId) {
            getOrCreatePeer(remoteId, true);
          }
        });
      });

      channelRef.current = channel;
      setJoined(true);
      const turnEnabled = iceConfig.iceServers && iceConfig.iceServers.length > 1;
      setStatus(`متصل بغرفة ${cleanRoom}${turnEnabled ? " (TURN مفعّل)" : " (STUN فقط)"}`);

      await channel.subscribe(async (chStatus) => {
        if (chStatus === "SUBSCRIBED") {
          await channel.track({
            name: displayName.trim() || "طالب",
            joinedAt: Date.now(),
          });
        }
      });
    } catch {
      cleanup();
      setStatus("تم رفض الميكروفون أو فشل الاتصال");
    }
  }, [cleanup, displayName, getOrCreatePeer, iceConfig.iceServers, room, sendSignal, startStreamMeter, supabase]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !muted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    if (nextMuted) {
      setSpeakerState(clientIdRef.current, false);
    }
    setMuted(nextMuted);
  }, [muted, setSpeakerState]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return (
    <section className="space-y-4 rounded-2xl border p-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">غرفة الصوت الجماعية (WebRTC)</h2>
          <p className="text-xs opacity-75">{status}</p>
        </div>
        <span className="rounded-lg border px-2.5 py-1 text-xs">
          المتصلون: {peers.length}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs">
          <span className="opacity-75">اسم الغرفة</span>
          <input
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            disabled={joined}
            className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
            placeholder="squad-main"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="opacity-75">الاسم الظاهر</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            disabled={joined}
            className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
            placeholder="طالب"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        {!joined ? (
          <button
            type="button"
            onClick={joinRoom}
            className="rounded-xl border px-4 py-2 text-xs font-semibold transition hover:opacity-90"
          >
            دخول الغرفة الصوتية
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={toggleMute}
              className="rounded-xl border px-4 py-2 text-xs font-semibold transition hover:opacity-90"
            >
              {muted ? "تشغيل الميكروفون" : "كتم الصوت"}
            </button>
            <button
              type="button"
              onClick={cleanup}
              className="rounded-xl border px-4 py-2 text-xs font-semibold transition hover:opacity-90"
            >
              مغادرة الغرفة
            </button>
          </>
        )}
      </div>

      {peers.length > 0 && (
        <ul className="flex flex-wrap gap-2 pt-1 text-xs">
          {peers.map((p) => {
            const isSpeaking = Boolean(speakingMap[p.id]);
            const isSelf = p.id === clientIdRef.current;
            return (
              <li
                key={p.id}
                className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 ${
                  isSpeaking ? "border-emerald-400/80 bg-emerald-500/10" : "opacity-85"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isSpeaking ? "bg-emerald-400" : "bg-current opacity-40"
                  }`}
                />
                <span>{p.name}</span>
                {isSelf && <span className="opacity-60">(أنت)</span>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}