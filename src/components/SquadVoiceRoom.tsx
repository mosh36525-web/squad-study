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
};

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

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
  const [peers, setPeers] = useState<string[]>([]);

  const clientIdRef = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : `u-${Math.random().toString(36).slice(2, 8)}`
  );
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map());
  const channelRef = useRef<ReturnType<NonNullable<ReturnType<typeof getSupabaseBrowserClient>>["channel"]> | null>(null);

  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const cleanup = useCallback(() => {
    peersRef.current.forEach(({ pc, audioEl }: PeerEntry) => {
      pc.close();
      audioEl.srcObject = null;
      audioEl.remove();
    });
    peersRef.current.clear();

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (channelRef.current && supabase) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    setPeers([]);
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
      const existing = peersRef.current.get(remoteId) as PeerEntry | undefined;
      if (existing) return existing.pc;

      const pc = new RTCPeerConnection(ICE_SERVERS);
      const audioEl = document.createElement("audio");
      audioEl.autoplay = true;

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
          const entry = peersRef.current.get(remoteId) as PeerEntry | undefined;
          if (entry) {
            entry.pc.close();
            entry.audioEl.remove();
            peersRef.current.delete(remoteId);
          }
        }
      };

      peersRef.current.set(remoteId, { pc, audioEl });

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
    [sendSignal]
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
        setPeers(ids);

        ids.forEach((remoteId) => {
          if (remoteId !== clientIdRef.current && clientIdRef.current < remoteId) {
            getOrCreatePeer(remoteId, true);
          }
        });
      });

      channelRef.current = channel;
      setJoined(true);
      setStatus(`متصل بغرفة ${cleanRoom}`);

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
  }, [cleanup, displayName, getOrCreatePeer, room, sendSignal, supabase]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !muted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMuted(nextMuted);
  }, [muted]);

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
    </section>
  );
}